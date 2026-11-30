import crypto from 'crypto';
import { NextFunction, Request, Response, Router } from 'express';
import { rateLimit } from '../../question-studio/server/middleware/auth';
import {
  CentralSessionPayload,
  findCentralAccountById,
  JogbiogRole,
  verifyCentralSessionCookie,
} from '../../question-studio/server/modules/authentication/centralSsoDirectory';
import {
  BANGLADESH_DIVISIONS,
  formatTutorLocation,
  normalizeDistrictInDivision,
  normalizeDivision,
} from '../shared/bangladeshLocations';
import {
  DOC_RETENTION_DAYS,
  MINOR_CONSENT_TEXT_VERSION,
  normalizeTutorClassGrade,
  normalizeTutorCurriculum,
  TUTOR_CLASS_OPTIONS,
  TUTOR_CURRICULUM_OPTIONS,
} from '../shared/taxonomy';
import {
  ApplicationStatus,
  FeeCategory,
  GuardianConsentRecord,
  TuitionPost,
  TutorClassGrade,
  TutorCurriculum,
  TutorLocation,
  TutorMode,
  TutorPaymentClaim,
  TutorProfile,
  TutorVerificationLevel,
  VerificationDocType,
  VerificationDocumentMeta,
} from '../shared/types';
import {
  deleteVaultDocPayload,
  readDecryptedDocPayload,
  saveEncryptedDocPayload,
} from './docVault';
import {
  enqueueTutorWrite,
  purgeExpiredVerificationDocs,
  readTutorDb,
  writeTutorDb,
} from './store';

interface TutorAuthRequest extends Request {
  centralUser?: CentralSessionPayload;
}

function maskPhone(phone?: string): string {
  const clean = String(phone || '').trim();
  if (clean.length < 7) return '০১৭** *** ***';
  return `${clean.slice(0, 3)}*****${clean.slice(-3)}`;
}

function isValidBdPhone(phone: string): boolean {
  const digits = phone.replace(/[\s\-+]/g, '').replace(/^88/, '');
  return /^01[3-9]\d{8}$/.test(digits);
}

function normalizePhoneDigits(phone: string): string {
  const digits = String(phone || '').replace(/[\s\-+]/g, '');
  if (digits.startsWith('88')) return digits.slice(2);
  return digits;
}

function validateAndNormalizeLocation(raw: any): TutorLocation | null {
  if (!raw || typeof raw !== 'object') return null;
  const division = normalizeDivision(String(raw.division || ''));
  if (!division) return null;
  const district = normalizeDistrictInDivision(division, String(raw.district || ''));
  if (!district) return null;
  const upazila = String(raw.upazila || '').trim();
  if (!upazila) return null;
  const localArea = String(raw.localArea || '').trim();
  return { division, district, upazila, localArea };
}

function requireCentralAuth(req: TutorAuthRequest, res: Response, next: NextFunction): void {
  const session = verifyCentralSessionCookie(req.headers.cookie, req.headers.authorization);
  if (!session) {
    res.status(401).json({
      error: 'এই কার্যক্রমের জন্য অনুগ্রহ করে যোগ বিয়োগ কেন্দ্রীয় অ্যাকাউন্টে লগইন করুন।',
    });
    return;
  }
  const account = findCentralAccountById(session.uid);
  if (account && !account.isActive) {
    res.status(403).json({ error: 'আপনার অ্যাকাউন্টটি নিষ্ক্রিয় রয়েছে।' });
    return;
  }
  req.centralUser = session;
  next();
}

function requireCentralRoles(...allowed: JogbiogRole[]) {
  return (req: TutorAuthRequest, res: Response, next: NextFunction): void => {
    if (!req.centralUser) {
      res.status(401).json({ error: 'লগইন প্রয়োজন।' });
      return;
    }
    if (!allowed.includes(req.centralUser.role)) {
      res.status(403).json({
        error: 'আপনার বর্তমান অ্যাকাউন্ট রোলের জন্য এই অনুমতি সংরক্ষিত নয়।',
      });
      return;
    }
    next();
  };
}

function requireMasterRootOnly(req: TutorAuthRequest, res: Response, next: NextFunction): void {
  if (!req.centralUser) {
    res.status(401).json({ error: 'লগইন প্রয়োজন।' });
    return;
  }
  if (req.centralUser.role !== 'master_super_admin' || Boolean(req.centralUser.impersonatedBy)) {
    res.status(403).json({
      error: 'প্রবেশাধিকার সংরক্ষিত: শুধুমাত্র মূল মাস্টার সুপার অ্যাডমিন (/master-root) এই কাজটি করতে পারবেন।',
    });
    return;
  }
  next();
}

async function appendAuditAsync(
  actor: CentralSessionPayload,
  action: string,
  targetId: string,
  details: string
): Promise<string> {
  const auditId = `taud_${crypto.randomBytes(5).toString('hex')}`;
  await enqueueTutorWrite((draft) => {
    draft.auditLogs.unshift({
      id: auditId,
      actorId: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      targetId,
      details,
      createdAt: new Date().toISOString(),
    });
    draft.auditLogs = draft.auditLogs.slice(0, 300);
  });
  return auditId;
}

export const tutorConnectRouter = Router();

// 0. Public Location & Taxonomy Meta (Bangladesh 8 Divisions -> 64 Districts -> Upazilas)
tutorConnectRouter.get('/meta/locations', rateLimit(120, 60_000), (_req, res) => {
  res.json({
    divisions: BANGLADESH_DIVISIONS,
    classes: TUTOR_CLASS_OPTIONS,
    curriculums: TUTOR_CURRICULUM_OPTIONS,
  });
});

// 1. Public Discovery: Tutor Directory (contact phone & private doc details strictly hidden)
tutorConnectRouter.get('/tutors', rateLimit(120, 60_000), (req, res) => {
  const session = verifyCentralSessionCookie(req.headers.cookie, req.headers.authorization);
  const q = String(req.query.q || '').trim().toLowerCase();
  const mode = String(req.query.mode || '').trim();
  const classGrade = String(req.query.classGrade || '').trim();
  const curriculum = String(req.query.curriculum || '').trim();
  const division = String(req.query.division || '').trim();
  const district = String(req.query.district || '').trim();
  const upazila = String(req.query.upazila || '').trim();
  const verifiedOnly = String(req.query.verifiedOnly || '') === 'true';

  const state = readTutorDb();
  const isAdmin =
    session?.role === 'master_super_admin' ||
    session?.role === 'super_admin' ||
    session?.role === 'section_admin_tutor';

  let list = state.tutors.filter(
    (t) => t.isAvailable || t.jogbiogUserId === session?.uid || isAdmin
  );
  if (verifiedOnly) {
    list = list.filter((t) => t.verificationLevel === 'verified');
  }
  if (mode && ['Home', 'Online', 'Both'].includes(mode)) {
    list = list.filter((t) => t.mode === mode || t.mode === 'Both');
  }
  if (classGrade) {
    const normClass = normalizeTutorClassGrade(classGrade);
    list = normClass ? list.filter((t) => t.classes.includes(normClass)) : [];
  }
  if (curriculum) {
    const normCur = normalizeTutorCurriculum(curriculum);
    list = normCur ? list.filter((t) => t.curriculums.includes(normCur)) : [];
  }
  if (division) {
    const normDiv = normalizeDivision(division);
    if (normDiv) list = list.filter((t) => t.location?.division === normDiv);
  }
  if (district) {
    list = list.filter(
      (t) =>
        t.location?.district.toLowerCase() === district.toLowerCase() ||
        t.preferredAreas.some((a) => a.toLowerCase().includes(district.toLowerCase()))
    );
  }
  if (upazila) {
    list = list.filter(
      (t) =>
        t.location?.upazila.toLowerCase().includes(upazila.toLowerCase()) ||
        t.preferredAreas.some((a) => a.toLowerCase().includes(upazila.toLowerCase()))
    );
  }
  if (q) {
    list = list.filter(
      (t) =>
        t.fullName.toLowerCase().includes(q) ||
        t.headline.toLowerCase().includes(q) ||
        t.institution.toLowerCase().includes(q) ||
        t.subjects.some((s) => s.toLowerCase().includes(q)) ||
        t.preferredAreas.some((a) => a.toLowerCase().includes(q)) ||
        t.location?.localArea.toLowerCase().includes(q) ||
        t.location?.upazila.toLowerCase().includes(q) ||
        t.location?.district.toLowerCase().includes(q)
    );
  }

  const sanitized = list.map((t) => ({
    ...t,
    contactPhone:
      session?.role === 'master_super_admin' || t.jogbiogUserId === session?.uid
        ? t.contactPhone
        : undefined,
    contactPhoneMasked: maskPhone(t.contactPhone),
    verificationDocId:
      session?.role === 'master_super_admin' || t.jogbiogUserId === session?.uid
        ? t.verificationDocId
        : undefined,
  }));

  res.json({ tutors: sanitized });
});

// 2. Public Discovery: Active Tuition Posts
tutorConnectRouter.get('/posts', rateLimit(120, 60_000), (req, res) => {
  const session = verifyCentralSessionCookie(req.headers.cookie, req.headers.authorization);
  const q = String(req.query.q || '').trim().toLowerCase();
  const mode = String(req.query.mode || '').trim();
  const classGrade = String(req.query.classGrade || '').trim();
  const curriculum = String(req.query.curriculum || '').trim();
  const division = String(req.query.division || '').trim();
  const district = String(req.query.district || '').trim();
  const upazila = String(req.query.upazila || '').trim();

  const state = readTutorDb();
  const isRoot = session?.role === 'master_super_admin';

  let list = state.posts.filter((p) => p.status !== 'moderated_removed');
  if (mode && ['Home', 'Online', 'Both'].includes(mode)) {
    list = list.filter((p) => p.mode === mode || p.mode === 'Both');
  }
  if (classGrade) {
    const normClass = normalizeTutorClassGrade(classGrade);
    list = normClass ? list.filter((p) => p.classGrade === normClass) : [];
  }
  if (curriculum) {
    const normCur = normalizeTutorCurriculum(curriculum);
    list = normCur ? list.filter((p) => p.curriculum === normCur) : [];
  }
  if (division) {
    const normDiv = normalizeDivision(division);
    if (normDiv) list = list.filter((p) => p.location?.division === normDiv);
  }
  if (district) {
    list = list.filter((p) => p.location?.district.toLowerCase() === district.toLowerCase());
  }
  if (upazila) {
    list = list.filter((p) => p.location?.upazila.toLowerCase().includes(upazila.toLowerCase()));
  }
  if (q) {
    list = list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.area.toLowerCase().includes(q) ||
        p.subjects.some((s) => s.toLowerCase().includes(q)) ||
        p.location?.localArea.toLowerCase().includes(q) ||
        p.location?.upazila.toLowerCase().includes(q)
    );
  }

  const ordered = [...list].sort((a, b) => {
    const aFeat = a.featuredStatus === 'active' ? 1 : 0;
    const bFeat = b.featuredStatus === 'active' ? 1 : 0;
    if (aFeat !== bFeat) return bFeat - aFeat;
    return b.createdAt.localeCompare(a.createdAt);
  });

  const sanitized = ordered.map((p) => ({
    ...p,
    contactPhone: isRoot || p.creatorUserId === session?.uid ? p.contactPhone : undefined,
    contactPhoneMasked: maskPhone(p.contactPhone),
  }));

  res.json({ posts: sanitized });
});

// 3. Authenticated Isolated TutorConnect Dashboard State
tutorConnectRouter.get('/dashboard', requireCentralAuth, (req: TutorAuthRequest, res) => {
  purgeExpiredVerificationDocs();
  const u = req.centralUser!;
  const state = readTutorDb();

  const myTutorProfile = state.tutors.find((t) => t.jogbiogUserId === u.uid) || null;
  const canManageTutorProfile = [
    'tutor',
    'teacher',
    'section_admin_tutor',
    'super_admin',
    'master_super_admin',
  ].includes(u.role);
  const canOptInTeacherAsTutor = u.role === 'teacher' && !myTutorProfile;
  const canApplyToPosts = canManageTutorProfile;
  const canCreateTuitionPost = [
    'guardian',
    'student',
    'teacher',
    'tutor',
    'accountant',
    'affiliate',
    'section_admin_tutor',
    'super_admin',
    'master_super_admin',
  ].includes(u.role);
  const requiresGuardianConsentForPost = u.role === 'student';
  // Privilege separation: Having TutorProfile NEVER grants Coaching Teacher Portal access
  const canAccessCoachingTeacherPortal =
    u.role === 'teacher' || u.role === 'super_admin' || u.role === 'master_super_admin';
  const canModeratePosts = ['master_super_admin', 'super_admin', 'section_admin_tutor'].includes(
    u.role
  );

  const myPosts = state.posts
    .filter((p) => p.creatorUserId === u.uid && p.status !== 'moderated_removed')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const myPostIds = new Set(myPosts.map((p) => p.id));
  const incomingApplications = state.applications
    .filter((a) => myPostIds.has(a.tuitionPostId))
    .map((app) => {
      const tutor = state.tutors.find((t) => t.id === app.tutorProfileId);
      const revealTutorPhone = ['shortlisted', 'demo_scheduled', 'hired'].includes(app.status);
      return {
        ...app,
        tutorPhone: revealTutorPhone ? tutor?.contactPhone : maskPhone(tutor?.contactPhone),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const myApplications = state.applications
    .filter((a) => a.tutorUserId === u.uid)
    .map((app) => {
      const post = state.posts.find((p) => p.id === app.tuitionPostId);
      const revealGuardianPhone = ['shortlisted', 'demo_scheduled', 'hired'].includes(app.status);
      // Minor safety: if post is minor student post, always look up linked guardian consent phone
      const consent = post?.guardianConsentId
        ? state.guardianConsents.find((c) => c.id === post.guardianConsentId)
        : undefined;
      const safeContactPhone = post?.isMinorStudentPost
        ? consent?.guardianPhone || post.contactPhone
        : post?.contactPhone;
      return {
        ...app,
        guardianPhone: revealGuardianPhone ? safeContactPhone : maskPhone(safeContactPhone),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const myPayments = state.payments
    .filter((p) => p.userId === u.uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const myVerificationDocs = state.verificationDocs
    .filter((d) => d.userId === u.uid)
    .map(({ ...doc }) => {
      delete (doc as any).storageRef;
      return doc;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const myGuardianConsents = state.guardianConsents
    .filter((c) => c.minorStudentUid === u.uid || c.guardianUid === u.uid)
    .sort((a, b) => b.consentedAt.localeCompare(a.consentedAt));

  res.json({
    user: {
      uid: u.uid,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
    },
    capabilities: {
      canManageTutorProfile,
      canOptInTeacherAsTutor,
      canApplyToPosts,
      canCreateTuitionPost,
      requiresGuardianConsentForPost,
      canAccessCoachingTeacherPortal,
      canModeratePosts,
    },
    paymentConfig: state.paymentConfig,
    myTutorProfile,
    myVerificationDocs,
    myGuardianConsents,
    myPosts,
    incomingApplications,
    myApplications,
    myPayments,
    stats: {
      activePostsCount: myPosts.filter((p) => p.status === 'open' || p.status === 'shortlisting')
        .length,
      incomingApplicantsCount: incomingApplications.filter((a) => a.status !== 'withdrawn').length,
      myApplicationsCount: myApplications.filter((a) => a.status !== 'withdrawn').length,
      shortlistedOrDemoCount: myApplications.filter(
        (a) => a.status === 'shortlisted' || a.status === 'demo_scheduled'
      ).length,
      hiredCount: [...incomingApplications, ...myApplications].filter((a) => a.status === 'hired')
        .length,
    },
  });
});

// 4. Create / Update Tutor Profile (Single-Account Multi-Profile Opt-In for teacher; Class 1-11 Strict)
tutorConnectRouter.put(
  '/profile',
  requireCentralAuth,
  requireCentralRoles('tutor', 'teacher', 'section_admin_tutor', 'super_admin', 'master_super_admin'),
  async (req: TutorAuthRequest, res) => {
    const u = req.centralUser!;
    const body = req.body || {};

    const headline = String(body.headline || '').trim();
    const institution = String(body.institution || '').trim();
    const highestQualification = String(
      body.highestQualification || body.qualification || ''
    ).trim();
    if (headline.length < 4 || institution.length < 3 || highestQualification.length < 2) {
      res.status(400).json({ error: 'শিরোনাম, শিক্ষাপ্রতিষ্ঠান ও সর্বোচ্চ যোগ্যতা সঠিকভাবে লিখুন।' });
      return;
    }

    const rawClasses = Array.isArray(body.classes) ? body.classes : [];
    if (rawClasses.length === 0) {
      res.status(400).json({ error: 'কমপক্ষে ১টি শ্রেণি (Class 1–Class 11) নির্বাচন করুন।' });
      return;
    }
    const normalizedClasses: TutorClassGrade[] = [];
    for (const rc of rawClasses) {
      const nc = normalizeTutorClassGrade(String(rc));
      if (!nc) {
        res.status(400).json({
          error: `অবৈধ শ্রেণি নির্বাচন ("${String(rc)}")! টিউটর কানেক্টে শুধুমাত্র Class 1 থেকে Class 11 পর্যন্ত অনুমোদিত; Class 12 বা University Level সমর্থিত নয়।`,
        });
        return;
      }
      if (!normalizedClasses.includes(nc)) normalizedClasses.push(nc);
    }

    const rawCurriculums = Array.isArray(body.curriculums) ? body.curriculums : [];
    if (rawCurriculums.length === 0) {
      res.status(400).json({ error: 'কমপক্ষে ১টি মাধ্যম (Curriculum) নির্বাচন করুন।' });
      return;
    }
    const normalizedCurriculums: TutorCurriculum[] = [];
    for (const rCur of rawCurriculums) {
      const nCur = normalizeTutorCurriculum(String(rCur));
      if (!nCur) {
        res.status(400).json({
          error: `অবৈধ মাধ্যম ("${String(rCur)}")! শুধুমাত্র Bangla Medium (NCTB), English Version, English Medium এবং Madrasa সমর্থিত।`,
        });
        return;
      }
      if (!normalizedCurriculums.includes(nCur)) normalizedCurriculums.push(nCur);
    }

    const location = validateAndNormalizeLocation(body.location);
    if (!location) {
      res.status(400).json({
        error: 'সঠিক বিভাগ, জেলা ও উপজেলা/থানা নির্বাচন করুন (বাংলাদেশের ৮ বিভাগ–৬৪ জেলা সমর্থিত)।',
      });
      return;
    }

    const subjects = Array.isArray(body.subjects)
      ? body.subjects.map((s: unknown) => String(s).trim()).filter(Boolean)
      : ['গণিত', 'বিজ্ঞান'];
    const preferredAreas = Array.isArray(body.preferredAreas) && body.preferredAreas.length > 0
      ? body.preferredAreas.map((a: unknown) => String(a).trim()).filter(Boolean)
      : [formatTutorLocation(location)];
    const mode: TutorMode = ['Home', 'Online', 'Both'].includes(body.mode) ? body.mode : 'Both';
    const gender: 'Male' | 'Female' = body.gender === 'Female' ? 'Female' : 'Male';
    const monthlyRateMin = Math.max(1000, Number(body.monthlyRateMin) || 3500);
    const monthlyRateMax = Math.max(monthlyRateMin, Number(body.monthlyRateMax) || 6000);
    const experienceYears = Math.max(0, Number(body.experienceYears) || 1);

    const now = new Date().toISOString();
    let isFirstOptIn = false;

    const { result: savedProfile } = await enqueueTutorWrite<TutorProfile>((draft) => {
      const existing = draft.tutors.find((t) => t.jogbiogUserId === u.uid);
      if (existing) {
        existing.fullName = String(body.fullName || u.name).trim();
        existing.headline = headline;
        existing.bio = String(body.bio || existing.bio || '').trim();
        existing.institution = institution;
        existing.highestQualification = highestQualification;
        existing.experienceYears = experienceYears;
        existing.subjects = subjects.length > 0 ? subjects : existing.subjects;
        existing.classes = normalizedClasses;
        existing.curriculums = normalizedCurriculums;
        existing.location = location;
        existing.preferredAreas = preferredAreas;
        existing.mode = mode;
        existing.gender = gender;
        existing.monthlyRateMin = monthlyRateMin;
        existing.monthlyRateMax = monthlyRateMax;
        existing.isAvailable = body.isAvailable !== false;
        existing.contactPhone = String(body.contactPhone || u.phone || existing.contactPhone || '').trim();
        existing.updatedAt = now;
        return existing;
      }

      isFirstOptIn = true;
      const created: TutorProfile = {
        id: `tut_${crypto.randomBytes(5).toString('hex')}`,
        jogbiogUserId: u.uid,
        userRole: u.role,
        activationSource: u.role === 'teacher' ? 'teacher_opt_in' : 'tutor_role',
        fullName: String(body.fullName || u.name).trim(),
        headline,
        bio: String(body.bio || '').trim(),
        institution,
        highestQualification,
        experienceYears,
        subjects: subjects.length > 0 ? subjects : ['গণিত', 'বিজ্ঞান'],
        classes: normalizedClasses,
        curriculums: normalizedCurriculums,
        location,
        preferredAreas,
        mode,
        gender,
        monthlyRateMin,
        monthlyRateMax,
        verificationLevel: 'basic', // Data minimization: basic listing needs zero NID/docs
        isAvailable: body.isAvailable !== false,
        rating: 5.0,
        completedTuitions: 0,
        contactPhone: String(body.contactPhone || u.phone || '').trim(),
        createdAt: now,
        updatedAt: now,
      };
      draft.tutors.unshift(created);
      return created;
    });

    await appendAuditAsync(
      u,
      isFirstOptIn && u.role === 'teacher' ? 'PROFILE_OPT_IN' : 'TUTOR_PROFILE_SAVED',
      savedProfile.id,
      `${savedProfile.fullName} (source=${savedProfile.activationSource}) Class 1–11 প্রোফাইল সংরক্ষণ করেছেন।`
    );
    res.json({ profile: savedProfile });
  }
);

// 5. Create Tuition Post (Enforces Class 1-11, 4 Curriculums, BD Geo, and Minor Student Guardian Consent)
tutorConnectRouter.post('/posts', requireCentralAuth, async (req: TutorAuthRequest, res) => {
  const u = req.centralUser!;
  const body = req.body || {};

  const title = String(body.title || '').trim();
  const classGrade = normalizeTutorClassGrade(String(body.classGrade || ''));
  if (!classGrade) {
    res.status(400).json({
      error:
        'অবৈধ শ্রেণি! টিউটর কানেক্ট শুধুমাত্র Class 1 থেকে Class 11 পর্যন্ত সীমাবদ্ধ। Class 12 বা University Level অনুমোদিত নয়।',
    });
    return;
  }

  const curriculum = normalizeTutorCurriculum(String(body.curriculum || ''));
  if (!curriculum) {
    res.status(400).json({
      error:
        'সঠিক মাধ্যম নির্বাচন করুন: Bangla Medium (NCTB), English Version, English Medium অথবা Madrasa।',
    });
    return;
  }

  const location = validateAndNormalizeLocation(body.location);
  if (!location) {
    res.status(400).json({ error: 'সঠিক বিভাগ, জেলা ও উপজেলা/থানা নির্বাচন করুন।' });
    return;
  }

  const salaryBdt = Number(body.salaryBdt) || 0;
  if (title.length < 6 || salaryBdt < 500) {
    res.status(400).json({ error: 'শিরোনাম (ন্যূনতম ৬ অক্ষর) ও সম্মানী (ন্যূনতম ৫০০ ৳) পূরণ করুন।' });
    return;
  }

  // Minor Student Safety Check (Class 1–11 Student accounts CANNOT bypass Guardian Consent)
  const isMinorAccount = u.role === 'student';
  let guardianDisplayName = String(body.guardianName || u.name).trim();
  let contactPhone = String(body.contactPhone || u.phone || '').trim();
  let newConsentRecord: GuardianConsentRecord | undefined;

  if (isMinorAccount) {
    const consentAccepted = body.guardianConsentAccepted === true;
    const guardianName = String(body.guardianName || '').trim();
    const guardianPhoneRaw = String(body.guardianPhone || '').trim();
    if (!consentAccepted || guardianName.length < 3 || !isValidBdPhone(guardianPhoneRaw)) {
      res.status(403).json({
        error:
          'অপ্রাপ্তবয়স্ক (Class 1–11) শিক্ষার্থী নিরাপত্তা নীতি: সরাসরি নিজের নম্বরে টিউশন পোস্ট করা নিষিদ্ধ। অনুগ্রহ করে অভিভাবকের নাম, সঠিক ১১-ডিজিটের মোবাইল নম্বর এবং স্পষ্ট সম্মতি প্রদান করুন।',
      });
      return;
    }
    const cleanGuardianPhone = normalizePhoneDigits(guardianPhoneRaw);
    guardianDisplayName = `${guardianName} (অভিভাবকের সম্মতিসহ)`;
    contactPhone = cleanGuardianPhone; // ONLY Guardian's phone stored; minor student's phone never exposed
  }

  const subjects = Array.isArray(body.subjects)
    ? body.subjects.map((s: unknown) => String(s).trim()).filter(Boolean)
    : ['গণিত', 'ইংরেজি'];

  const now = new Date().toISOString();
  const postId = `tp_${crypto.randomBytes(5).toString('hex')}`;
  const consentId = isMinorAccount ? `gcons_${crypto.randomBytes(5).toString('hex')}` : undefined;

  if (isMinorAccount && consentId) {
    newConsentRecord = {
      id: consentId,
      minorStudentUid: u.uid,
      guardianName: String(body.guardianName).trim(),
      guardianPhone: contactPhone,
      postId,
      consentTextVersion: MINOR_CONSENT_TEXT_VERSION,
      consentedAt: now,
      verificationMethod: 'guardian_consent_declaration',
      status: 'active',
    };
  }

  const newPost: TuitionPost = {
    id: postId,
    creatorUserId: u.uid,
    forStudentUserId: isMinorAccount ? u.uid : undefined,
    isMinorStudentPost: isMinorAccount,
    guardianConsentId: consentId,
    guardianName: guardianDisplayName,
    creatorRole: u.role,
    title,
    classGrade,
    subjects: subjects.length > 0 ? subjects : ['সকল বিষয়'],
    curriculum,
    location,
    area: formatTutorLocation(location),
    mode: ['Home', 'Online', 'Both'].includes(body.mode) ? body.mode : 'Home',
    daysPerWeek: Math.min(7, Math.max(1, Number(body.daysPerWeek) || 4)),
    salaryBdt,
    preferredGender: ['Any', 'Male', 'Female'].includes(body.preferredGender)
      ? body.preferredGender
      : 'Any',
    requirements: String(
      body.requirements || 'নিয়মিত পাঠদান ও অধ্যায়ভিত্তিক মূল্যায়ন।'
    ).trim(),
    status: 'open',
    featuredStatus: 'none',
    applicantCount: 0,
    contactPhone,
    createdAt: now,
    updatedAt: now,
  };

  await enqueueTutorWrite((draft) => {
    draft.posts.unshift(newPost);
    if (newConsentRecord) {
      draft.guardianConsents.unshift(newConsentRecord);
    }
  });

  if (newConsentRecord) {
    await appendAuditAsync(
      u,
      'MINOR_CONSENT_RECORDED',
      postId,
      `Minor student post (${newConsentRecord.consentTextVersion}) verified with guardian phone ${maskPhone(newConsentRecord.guardianPhone)}`
    );
  } else {
    await appendAuditAsync(u, 'TUITION_POST_CREATED', newPost.id, `নতুন টিউশন সার্কুলার: ${newPost.title}`);
  }
  res.status(201).json({ post: newPost, guardianConsent: newConsentRecord });
});

// 6. Update / Close Own Tuition Post
tutorConnectRouter.patch('/posts/:id', requireCentralAuth, async (req: TutorAuthRequest, res) => {
  const u = req.centralUser!;
  const state = readTutorDb();
  const target = state.posts.find((p) => p.id === req.params.id);
  const isAdmin =
    u.role === 'master_super_admin' ||
    u.role === 'super_admin' ||
    u.role === 'section_admin_tutor';

  if (!target || target.status === 'moderated_removed') {
    res.status(404).json({ error: 'টিউশন সার্কুলার পাওয়া যায়নি।' });
    return;
  }
  if (target.creatorUserId !== u.uid && !isAdmin) {
    res.status(403).json({ error: 'শুধুমাত্র পোস্টদাতা বা অনুমোদিত মডারেটর পরিবর্তন করতে পারবেন।' });
    return;
  }

  const { result: updatedPost } = await enqueueTutorWrite((draft) => {
    const p = draft.posts.find((x) => x.id === req.params.id);
    if (!p) return undefined;
    if (req.body?.status && ['open', 'shortlisting', 'assigned', 'closed'].includes(req.body.status)) {
      p.status = req.body.status;
    }
    if (req.body?.salaryBdt && Number(req.body.salaryBdt) >= 500) {
      p.salaryBdt = Number(req.body.salaryBdt);
    }
    p.updatedAt = new Date().toISOString();
    return p;
  });

  res.json({ post: updatedPost });
});

// 7. Apply to Tuition Post
tutorConnectRouter.post(
  '/posts/:id/apply',
  requireCentralAuth,
  requireCentralRoles('tutor', 'teacher', 'section_admin_tutor', 'super_admin', 'master_super_admin'),
  async (req: TutorAuthRequest, res) => {
    const u = req.centralUser!;
    const state = readTutorDb();
    const post = state.posts.find((p) => p.id === req.params.id);

    if (
      !post ||
      post.status === 'moderated_removed' ||
      post.status === 'closed' ||
      post.status === 'assigned'
    ) {
      res.status(400).json({ error: 'এই টিউশন সার্কুলারটি এখন আবেদনের জন্য উন্মুক্ত নয়।' });
      return;
    }
    if (post.creatorUserId === u.uid) {
      res.status(400).json({ error: 'নিজের পোস্ট করা টিউশনে আবেদন করা যাবে না।' });
      return;
    }

    const tutorProfile = state.tutors.find((t) => t.jogbiogUserId === u.uid);
    if (!tutorProfile) {
      res.status(400).json({
        error: 'আবেদন করার আগে অনুগ্রহ করে টিউটর কানেক্ট ড্যাশবোর্ড থেকে আপনার টিউটর প্রোফাইল সম্পূর্ণ করুন।',
      });
      return;
    }

    const duplicate = state.applications.find(
      (a) => a.tuitionPostId === post.id && a.tutorUserId === u.uid && a.status !== 'withdrawn'
    );
    if (duplicate) {
      res.status(409).json({ error: 'আপনি ইতিমধ্যে এই টিউশন সার্কুলারে আবেদন করেছেন।' });
      return;
    }

    const proposedSalaryBdt = Number(req.body?.proposedSalaryBdt) || post.salaryBdt;
    const coverNote = String(req.body?.coverNote || '').trim();
    if (coverNote.length < 8) {
      res.status(400).json({ error: 'অনুগ্রহ করে সংক্ষিপ্ত পরিচিতি ও অভিজ্ঞতা (কমপক্ষে ৮ অক্ষর) লিখুন।' });
      return;
    }

    const now = new Date().toISOString();
    const createdAppId = `app_${crypto.randomBytes(5).toString('hex')}`;
    const { result: created } = await enqueueTutorWrite((draft) => {
      const appObj = {
        id: createdAppId,
        tuitionPostId: post.id,
        postTitle: post.title,
        tutorProfileId: tutorProfile.id,
        tutorUserId: u.uid,
        tutorName: tutorProfile.fullName,
        tutorQualification: `${tutorProfile.highestQualification} (${tutorProfile.experienceYears} বছর অভিজ্ঞতা)`,
        tutorArea: formatTutorLocation(tutorProfile.location),
        proposedSalaryBdt,
        coverNote,
        status: 'applied' as ApplicationStatus,
        guardianContactUnlocked: false,
        tutorContactUnlocked: false,
        createdAt: now,
        updatedAt: now,
      };
      draft.applications.unshift(appObj);
      const targetPost = draft.posts.find((x) => x.id === post.id);
      if (targetPost) {
        targetPost.applicantCount += 1;
        targetPost.updatedAt = now;
      }
      return appObj;
    });

    await appendAuditAsync(u, 'TUITION_APPLIED', post.id, `${tutorProfile.fullName} টিউশন সার্কুলারে আবেদন করেছেন।`);
    res.status(201).json({ application: created });
  }
);

// 8. Update Application Status (Shortlist / Demo / Hire / Decline / Withdraw)
tutorConnectRouter.patch('/applications/:id/status', requireCentralAuth, async (req: TutorAuthRequest, res) => {
  const u = req.centralUser!;
  const state = readTutorDb();
  const app = state.applications.find((a) => a.id === req.params.id);
  if (!app) {
    res.status(404).json({ error: 'আবেদনটি পাওয়া যায়নি।' });
    return;
  }

  const post = state.posts.find((p) => p.id === app.tuitionPostId);
  const isPostOwner = post?.creatorUserId === u.uid;
  const isApplicant = app.tutorUserId === u.uid;
  const isAdmin = u.role === 'master_super_admin' || u.role === 'super_admin';

  const nextStatus = String(req.body?.status || '') as ApplicationStatus;
  if (nextStatus === 'withdrawn') {
    if (!isApplicant && !isAdmin) {
      res.status(403).json({ error: 'শুধুমাত্র আবেদনকারী আবেদন প্রত্যাহার করতে পারবেন।' });
      return;
    }
  } else if (['shortlisted', 'demo_scheduled', 'hired', 'declined'].includes(nextStatus)) {
    if (!isPostOwner && !isAdmin) {
      res.status(403).json({ error: 'শুধুমাত্র পোস্টদাতা বা অ্যাডমিন এই সিদ্ধান্ত নিতে পারবেন।' });
      return;
    }
  } else {
    res.status(400).json({ error: 'অবৈধ আবেদন স্ট্যাটাস।' });
    return;
  }

  const now = new Date().toISOString();
  const unlockContacts = ['shortlisted', 'demo_scheduled', 'hired'].includes(nextStatus);
  const { result: updated } = await enqueueTutorWrite((draft) => {
    const targetApp = draft.applications.find((a) => a.id === app.id);
    if (!targetApp) return undefined;
    targetApp.status = nextStatus;
    if (unlockContacts) {
      targetApp.guardianContactUnlocked = true;
      targetApp.tutorContactUnlocked = true;
    }
    if (req.body?.demoDateTime) targetApp.demoDateTime = String(req.body.demoDateTime).trim();
    if (req.body?.demoNote) targetApp.demoNote = String(req.body.demoNote).trim();
    targetApp.updatedAt = now;

    const targetPost = draft.posts.find((p) => p.id === targetApp.tuitionPostId);
    if (targetPost) {
      if (nextStatus === 'shortlisted' || nextStatus === 'demo_scheduled') {
        if (targetPost.status === 'open') targetPost.status = 'shortlisting';
      } else if (nextStatus === 'hired') {
        targetPost.status = 'assigned';
        const tutor = draft.tutors.find((t) => t.id === targetApp.tutorProfileId);
        if (tutor) tutor.completedTuitions += 1;
      }
      targetPost.updatedAt = now;
    }
    return targetApp;
  });

  await appendAuditAsync(u, 'TUITION_APPLICATION_STATUS', app.id, `আবেদনের স্ট্যাটাস: ${nextStatus}`);
  res.json({ application: updated });
});

// 9. Private Opt-In Level 2 Verification Documents (AES-256-GCM Encrypted Private Vault + Right-to-Erase)
tutorConnectRouter.post(
  '/verification/documents',
  requireCentralAuth,
  requireCentralRoles('tutor', 'teacher', 'section_admin_tutor', 'super_admin', 'master_super_admin'),
  async (req: TutorAuthRequest, res) => {
    const u = req.centralUser!;
    const body = req.body || {};
    const docType = body.docType as VerificationDocType;
    if (!['institutional_student_id', 'academic_certificate', 'nid_last4_or_redacted'].includes(docType)) {
      res.status(400).json({
        error:
          'সঠিক নথির ধরন নির্বাচন করুন: প্রাতিষ্ঠানিক আইডি, অ্যাকাডেমিক সনদ অথবা মাস্কড এনআইডি রেফারেন্স।',
      });
      return;
    }

    const state = readTutorDb();
    const myProfile = state.tutors.find((t) => t.jogbiogUserId === u.uid);
    if (!myProfile) {
      res.status(400).json({ error: 'নথি জমার পূর্বে আপনার টিউটর প্রোফাইল তৈরি করুন।' });
      return;
    }

    const docId = `tdoc_${crypto.randomBytes(6).toString('hex')}`;
    const maskedReference = body.maskedReference ? String(body.maskedReference).trim().slice(0, 60) : undefined;
    const purposeJustification = String(
      body.purposeJustification || 'টিউটর কানেক্ট Verified Badge প্রদানের লক্ষ্যে শিক্ষাগত/প্রাতিষ্ঠানিক যাচাই'
    ).trim();

    let storageRef: string | undefined;
    let mimeType: string | undefined;
    let sizeBytes: number | undefined;
    let sha256 = crypto
      .createHash('sha256')
      .update(`${docId}:${u.uid}:${maskedReference || 'meta'}`)
      .digest('hex');

    if (typeof body.fileDataUrl === 'string' && body.fileDataUrl.trim().length > 20) {
      try {
        const stored = saveEncryptedDocPayload(docId, body.fileDataUrl, body.mimeType);
        storageRef = stored.storageRef;
        mimeType = stored.mimeType;
        sizeBytes = stored.sizeBytes;
        sha256 = stored.sha256;
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'ফাইল আপলোড ত্রুটি।' });
        return;
      }
    } else if (!maskedReference || maskedReference.length < 4) {
      res.status(400).json({
        error: 'অন্তত প্রাতিষ্ঠানিক রেফারেন্স নম্বর অথবা একটি বৈধ নথি ফাইল (JPG/PNG/PDF, সর্বোচ্চ ২ MB) দিন।',
      });
      return;
    }

    const now = new Date().toISOString();
    const meta: VerificationDocumentMeta & { storageRef?: string } = {
      id: docId,
      tutorProfileId: myProfile.id,
      userId: u.uid,
      docType,
      maskedReference,
      originalFilename: body.originalFilename ? String(body.originalFilename).slice(0, 120) : undefined,
      mimeType,
      sizeBytes,
      hasStoredFile: Boolean(storageRef),
      storageRef,
      sha256,
      purposeJustification,
      status: 'submitted',
      viewedByAuditIds: [],
      createdAt: now,
    };

    await enqueueTutorWrite((draft) => {
      draft.verificationDocs.unshift(meta);
      const profile = draft.tutors.find((t) => t.id === myProfile.id);
      if (profile) {
        profile.verificationDocId = docId;
        if (profile.verificationLevel !== 'verified') {
          profile.verificationLevel = 'pending_docs';
          profile.verificationNote = 'অপ্ট-ইন নথি রিভিউয়ের জন্য জমা হয়েছে (প্রাইভেট এনক্রিপ্টেড ভল্ট)';
        }
        profile.updatedAt = now;
      }
    });

    await appendAuditAsync(
      u,
      'DOC_SUBMITTED',
      docId,
      `Opt-in doc (${docType}, sha256=${sha256.slice(0, 12)}) stored in private vault.`
    );

    const { storageRef: _omit, ...safeMeta } = meta;
    res.status(201).json({ document: safeMeta });
  }
);

// View Encrypted Document (Strictly Authenticated Owner OR Master Super Admin + Audit Logged)
tutorConnectRouter.get('/verification/documents/:id/view', requireCentralAuth, async (req: TutorAuthRequest, res) => {
  purgeExpiredVerificationDocs();
  const u = req.centralUser!;
  const state = readTutorDb();
  const doc = state.verificationDocs.find((d) => d.id === req.params.id) as
    | (VerificationDocumentMeta & { storageRef?: string })
    | undefined;

  if (!doc) {
    res.status(404).json({ error: 'নথি খুঁজে পাওয়া যায়নি।' });
    return;
  }
  const isOwner = doc.userId === u.uid;
  const isRoot = u.role === 'master_super_admin' && !u.impersonatedBy;
  if (!isOwner && !isRoot) {
    res.status(403).json({
      error: 'প্রবেশাধিকার সংরক্ষিত: শুধুমাত্র মালিক অথবা মাস্টার সুপার অ্যাডমিন নথি দেখতে পারবেন।',
    });
    return;
  }
  if (doc.status === 'purged' || !doc.hasStoredFile || !doc.storageRef) {
    res.status(410).json({ error: 'নথিটির মূল ফাইল রিটেনশন মেয়াদ শেষে অথবা Right-to-Erase দ্বারা মুছে ফেলা হয়েছে।' });
    return;
  }

  const buffer = readDecryptedDocPayload(doc.storageRef);
  if (!buffer) {
    res.status(404).json({ error: 'প্রাইভেট ভল্টে নথিটি পাওয়া যায়নি।' });
    return;
  }

  const auditId = await appendAuditAsync(
    u,
    'DOC_VIEWED',
    doc.id,
    `Private doc (${doc.docType}) viewed by ${u.name} (${u.role})`
  );
  await enqueueTutorWrite((draft) => {
    const targetDoc = draft.verificationDocs.find((d) => d.id === doc.id);
    if (targetDoc) {
      targetDoc.viewedByAuditIds.push(auditId);
    }
  });

  res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(buffer);
});

// Right-to-Erase: Delete a specific verification document immediately
tutorConnectRouter.delete('/verification/documents/:id', requireCentralAuth, async (req: TutorAuthRequest, res) => {
  const u = req.centralUser!;
  const state = readTutorDb();
  const doc = state.verificationDocs.find((d) => d.id === req.params.id) as
    | (VerificationDocumentMeta & { storageRef?: string })
    | undefined;

  if (!doc) {
    res.status(404).json({ error: 'নথি পাওয়া যায়নি।' });
    return;
  }
  const isRoot = u.role === 'master_super_admin' && !u.impersonatedBy;
  if (doc.userId !== u.uid && !isRoot) {
    res.status(403).json({ error: 'অন্য ব্যবহারকারীর নথি মুছতে পারবেন না।' });
    return;
  }

  // Check active fraud / payment dispute hold
  const activeHold = state.payments.find(
    (p) =>
      p.userId === doc.userId &&
      ['pending_verification', 'manual_review_required', 'refund_requested'].includes(p.status)
  );
  if (activeHold) {
    res.status(409).json({
      error:
        'আপনার অ্যাকাউন্টে একটি পেমেন্ট/রিফান্ড রিভিউ চলমান থাকায় তা নিষ্পত্তি না হওয়া পর্যন্ত Right-to-Erase অস্থায়ীভাবে হোল্ড রয়েছে।',
    });
    return;
  }

  deleteVaultDocPayload(doc.storageRef);
  await enqueueTutorWrite((draft) => {
    const d = draft.verificationDocs.find((x) => x.id === doc.id) as any;
    if (d) {
      delete d.storageRef;
      d.hasStoredFile = false;
      d.maskedReference = undefined;
      d.status = 'purged';
      d.purgedAt = new Date().toISOString();
    }
  });

  await appendAuditAsync(u, 'DOC_PURGED', doc.id, 'Right-to-Erase অনুরোধে নথি ভল্ট থেকে স্থায়ীভাবে মুছে ফেলা হয়েছে।');
  res.json({ ok: true, message: 'নথিটি প্রাইভেট ভল্ট থেকে স্থায়ীভাবে মুছে ফেলা হয়েছে।' });
});

// Right-to-Erase: Erase TutorProfile & associated private docs
tutorConnectRouter.delete('/profile/erase', requireCentralAuth, async (req: TutorAuthRequest, res) => {
  const u = req.centralUser!;
  const state = readTutorDb();
  const activeHold = state.payments.find(
    (p) =>
      p.userId === u.uid &&
      ['pending_verification', 'manual_review_required', 'refund_requested'].includes(p.status)
  );
  if (activeHold) {
    res.status(409).json({
      error:
        'চলমান পেমেন্ট বা রিফান্ড ডিস্পিউট নিষ্পত্তি না হওয়া পর্যন্ত প্রোফাইল স্থায়ী ডিলিট সাময়িকভাবে স্থগিত রয়েছে।',
    });
    return;
  }

  const userDocs = state.verificationDocs.filter((d) => d.userId === u.uid) as Array<
    VerificationDocumentMeta & { storageRef?: string }
  >;
  for (const d of userDocs) {
    deleteVaultDocPayload(d.storageRef);
  }

  await enqueueTutorWrite((draft) => {
    draft.tutors = draft.tutors.filter((t) => t.jogbiogUserId !== u.uid);
    draft.verificationDocs = draft.verificationDocs.map((d: any) =>
      d.userId === u.uid
        ? {
            ...d,
            storageRef: undefined,
            hasStoredFile: false,
            maskedReference: undefined,
            status: 'purged',
            purgedAt: new Date().toISOString(),
          }
        : d
    );
  });

  await appendAuditAsync(u, 'PROFILE_ERASED', u.uid, 'Right-to-Erase: ব্যবহারকারী নিজ টিউটর প্রোফাইল ও নথি মুছে দিয়েছেন।');
  res.json({ ok: true, message: 'আপনার টিউটর প্রোফাইল ও সকল ব্যক্তিগত নথি স্থায়ীভাবে মুছে ফেলা হয়েছে।' });
});

// 10. Payment Config & Channel-Locked Manual Review Submission
tutorConnectRouter.get('/payments/config', requireCentralAuth, (_req, res) => {
  res.json({ paymentConfig: readTutorDb().paymentConfig });
});

tutorConnectRouter.post('/payments/submit', requireCentralAuth, async (req: TutorAuthRequest, res) => {
  const u = req.centralUser!;
  const state = readTutorDb();

  // STRICT POLICY GATE: Never allow payment claim submission unless Master Super Admin authorized channel
  if (!state.paymentConfig.channelAuthorized) {
    res.status(403).json({
      error:
        'পেমেন্ট চ্যানেল অনুমোদন অপেক্ষমাণ: মাস্টার সুপার অ্যাডমিন (/master-root) কর্তৃক পেমেন্ট চ্যানেলের মালিকানা অনুমোদিত না হওয়া পর্যন্ত কোনো পেমেন্ট গ্রহণ করা হচ্ছে না।',
    });
    return;
  }

  const body = req.body || {};
  const feeCategory: FeeCategory = ['tutor_verification', 'featured_post', 'placement_commission'].includes(
    body.feeCategory
  )
    ? body.feeCategory
    : 'tutor_verification';
  const refundPolicyAccepted = body.refundPolicyAccepted === true;
  const senderReference = String(body.senderReference || body.senderPhone || '').trim();
  const transactionId = String(body.transactionId || '').trim().toUpperCase();
  const targetId = String(body.targetId || '').trim();
  const amountBdt = Number(body.amountBdt) || 0;

  if (!refundPolicyAccepted) {
    res.status(400).json({ error: 'পেমেন্ট জমার পূর্বে রিফান্ড ও যাচাই নীতিমালায় সম্মতি দিন।' });
    return;
  }
  if (senderReference.length < 6 || transactionId.length < 5 || !targetId || amountBdt <= 0) {
    res.status(400).json({ error: 'সঠিক প্রেরক তথ্য, ট্রানজেকশন আইডি (TrxID), টার্গেট ও পরিমাণ দিন।' });
    return;
  }

  const targetTitle =
    feeCategory === 'tutor_verification'
      ? `ভেরিফায়েড টিউটর ব্যাজ রিভিউ (${u.name})`
      : state.posts.find((p) => p.id === targetId)?.title || 'টিউশন সার্কুলার ফি';

  const payId = `tpay_${crypto.randomBytes(5).toString('hex')}`;
  const { result: created } = await enqueueTutorWrite((draft) => {
    const claim: TutorPaymentClaim = {
      id: payId,
      userId: u.uid,
      userName: u.name,
      userPhone: u.phone,
      feeCategory,
      targetId,
      targetTitle,
      amountBdt,
      channelStatusAtSubmission: 'manual_unverified',
      senderReference,
      transactionId,
      refundPolicyAccepted: true,
      // STRICT HONEST RULE: Never "Paid" or "Approved" automatically!
      status: 'pending_verification',
      createdAt: new Date().toISOString(),
    };
    draft.payments.unshift(claim);
    if (feeCategory === 'featured_post') {
      const post = draft.posts.find((p) => p.id === targetId && p.creatorUserId === u.uid);
      if (post) {
        post.featuredStatus = 'pending_verification';
        post.updatedAt = new Date().toISOString();
      }
    }
    return claim;
  });

  await appendAuditAsync(
    u,
    'PAYMENT_MARKED_PENDING',
    payId,
    `${feeCategory} TrxID ${transactionId} (${amountBdt} ৳) -> pending_verification`
  );
  res.status(201).json({ payment: created });
});

// 11. Governance & Scoped Moderation Routes
tutorConnectRouter.get(
  '/admin/overview',
  requireCentralAuth,
  requireCentralRoles('master_super_admin', 'super_admin', 'section_admin_tutor'),
  (_req: TutorAuthRequest, res) => {
    purgeExpiredVerificationDocs();
    const state = readTutorDb();
    const approvedPayments = state.payments.filter((p) => p.status === 'approved');
    res.json({
      metrics: {
        totalTutors: state.tutors.length,
        verifiedTutors: state.tutors.filter((t) => t.verificationLevel === 'verified').length,
        pendingVerificationTutors: state.tutors.filter(
          (t) => t.verificationLevel === 'pending_docs'
        ).length,
        totalPosts: state.posts.filter((p) => p.status !== 'moderated_removed').length,
        openPosts: state.posts.filter((p) => p.status === 'open' || p.status === 'shortlisting')
          .length,
        totalApplications: state.applications.length,
        hiredMatches: state.applications.filter((a) => a.status === 'hired').length,
        pendingPayments: state.payments.filter(
          (p) => p.status === 'pending_verification' || p.status === 'manual_review_required'
        ).length,
        approvedRevenueBdt: approvedPayments.reduce((s, p) => s + p.amountBdt, 0),
        activeDocsInVault: state.verificationDocs.filter((d) => d.hasStoredFile && d.status !== 'purged')
          .length,
        minorConsentCount: state.guardianConsents.filter((c) => c.status === 'active').length,
      },
      paymentConfig: state.paymentConfig,
      tutors: state.tutors,
      posts: state.posts,
      applications: state.applications,
      payments: state.payments,
      verificationDocs: state.verificationDocs.map(({ ...doc }) => {
        delete (doc as any).storageRef;
        return doc;
      }),
      guardianConsents: state.guardianConsents,
      auditLogs: state.auditLogs.slice(0, 80),
    });
  }
);

// Master Super Admin Exclusive: Authorize / Configure TutorConnect Payment Channel
tutorConnectRouter.put(
  '/admin/payment-config',
  requireCentralAuth,
  requireMasterRootOnly,
  async (req: TutorAuthRequest, res) => {
    const body = req.body || {};
    const channelAuthorized = body.channelAuthorized === true;
    const channelProviderLabel = String(body.channelProviderLabel || '').trim().slice(0, 80);
    const channelAccountNumber = String(body.channelAccountNumber || '').trim().slice(0, 40);

    if (channelAuthorized && (!channelProviderLabel || channelAccountNumber.length < 6)) {
      res.status(400).json({
        error: 'পেমেন্ট চ্যানেল সক্রিয় করতে প্রোভাইডার নাম এবং বৈধ মালিকানাধীন অ্যাকাউন্ট নম্বর প্রদান করুন।',
      });
      return;
    }

    const now = new Date().toISOString();
    const { result: updatedConfig } = await enqueueTutorWrite((draft) => {
      draft.paymentConfig = {
        channelAuthorized,
        channelProviderLabel: channelAuthorized ? channelProviderLabel : '',
        channelAccountNumber: channelAuthorized ? channelAccountNumber : '',
        verificationFeeBdt: Math.max(0, Number(body.verificationFeeBdt) || 0),
        featuredPostFeeBdt: Math.max(0, Number(body.featuredPostFeeBdt) || 0),
        placementCommissionPct: Math.min(25, Math.max(0, Number(body.placementCommissionPct) || 0)),
        refundPolicyBn: String(
          body.refundPolicyBn || draft.paymentConfig.refundPolicyBn
        ).trim(),
        updatedAt: now,
        updatedBy: req.centralUser!.name,
      };
      return draft.paymentConfig;
    });

    await appendAuditAsync(
      req.centralUser!,
      'PAYMENT_CHANNEL_UPDATED',
      'payment_config',
      `channelAuthorized=${updatedConfig.channelAuthorized}, provider=${updatedConfig.channelProviderLabel || 'NONE'}`
    );
    res.json({ paymentConfig: updatedConfig });
  }
);

tutorConnectRouter.patch(
  '/admin/tutors/:id/verify',
  requireCentralAuth,
  requireCentralRoles('master_super_admin', 'super_admin'),
  async (req: TutorAuthRequest, res) => {
    const level = req.body?.verificationLevel as TutorVerificationLevel;
    if (!['verified', 'rejected', 'pending_docs', 'basic'].includes(level)) {
      res.status(400).json({ error: 'অবৈধ ভেরিফিকেশন লেভেল।' });
      return;
    }
    const state = readTutorDb();
    const exists = state.tutors.find((t) => t.id === req.params.id);
    if (!exists) {
      res.status(404).json({ error: 'টিউটর প্রোফাইল পাওয়া যায়নি।' });
      return;
    }

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + DOC_RETENTION_DAYS * 24 * 60 * 60 * 1000
    ).toISOString();

    const { result: updated } = await enqueueTutorWrite((draft) => {
      const t = draft.tutors.find((x) => x.id === req.params.id);
      if (!t) return undefined;
      t.verificationLevel = level;
      t.verificationNote = String(
        req.body?.note ||
          (level === 'verified'
            ? 'মাস্টার অ্যাডমিন কর্তৃক নথি যাচাইকৃত'
            : 'অতিরিক্ত যাচাই প্রয়োজন বা নথি বাতিল')
      ).trim();
      t.updatedAt = now.toISOString();

      // Enforce 30-day post-review retention policy on linked docs
      if (level === 'verified' || level === 'rejected') {
        draft.verificationDocs.forEach((doc) => {
          if (doc.tutorProfileId === t.id && doc.status !== 'purged') {
            doc.status = level === 'verified' ? 'approved' : 'rejected';
            doc.reviewedBy = req.centralUser!.name;
            doc.reviewedAt = now.toISOString();
            doc.reviewReason = t.verificationNote;
            doc.retentionExpiresAt = expiresAt;
          }
        });
      }
      return t;
    });

    await appendAuditAsync(
      req.centralUser!,
      'ADMIN_TUTOR_VERIFIED',
      updated!.id,
      `${updated!.fullName} -> ${level} (30-day retention scheduled)`
    );
    res.json({ tutor: updated });
  }
);

// Manual retention sweep trigger for Master Super Admin
tutorConnectRouter.post(
  '/admin/docs/purge-expired',
  requireCentralAuth,
  requireMasterRootOnly,
  (_req, res) => {
    const purgedCount = purgeExpiredVerificationDocs();
    res.json({ ok: true, purgedCount });
  }
);

// Scoped post moderation allowed for section_admin_tutor + super_admin + master_super_admin
tutorConnectRouter.patch(
  '/admin/posts/:id/moderate',
  requireCentralAuth,
  requireCentralRoles('master_super_admin', 'super_admin', 'section_admin_tutor'),
  async (req: TutorAuthRequest, res) => {
    const state = readTutorDb();
    const exists = state.posts.find((p) => p.id === req.params.id);
    if (!exists) {
      res.status(404).json({ error: 'টিউশন সার্কুলার পাওয়া যায়নি।' });
      return;
    }

    const { result: updated } = await enqueueTutorWrite((draft) => {
      const p = draft.posts.find((x) => x.id === req.params.id);
      if (!p) return undefined;
      if (
        req.body?.featuredStatus &&
        ['none', 'pending_verification', 'active'].includes(req.body.featuredStatus) &&
        req.centralUser!.role === 'master_super_admin'
      ) {
        p.featuredStatus = req.body.featuredStatus;
      }
      if (
        req.body?.status &&
        ['open', 'shortlisting', 'assigned', 'closed', 'moderated_removed'].includes(req.body.status)
      ) {
        p.status = req.body.status;
      }
      p.updatedAt = new Date().toISOString();
      return p;
    });

    await appendAuditAsync(
      req.centralUser!,
      'ADMIN_POST_MODERATED',
      updated!.id,
      `Post "${updated!.title}" -> status=${updated!.status}`
    );
    res.json({ post: updated });
  }
);

// Final Financial Approval / Rejection / Refund Review — Master Super Admin Exclusive
tutorConnectRouter.patch(
  '/admin/payments/:id/review',
  requireCentralAuth,
  requireMasterRootOnly,
  async (req: TutorAuthRequest, res) => {
    const decision = req.body?.decision;
    if (!['approved', 'rejected', 'refund_requested', 'refunded'].includes(decision)) {
      res.status(400).json({ error: 'সঠিক সিদ্ধান্ত দিন (approved / rejected / refunded)।' });
      return;
    }

    const state = readTutorDb();
    const pay = state.payments.find((p) => p.id === req.params.id);
    if (!pay) {
      res.status(404).json({ error: 'পেমেন্ট রেকর্ড পাওয়া যায়নি।' });
      return;
    }

    const now = new Date().toISOString();
    const { result: updated } = await enqueueTutorWrite((draft) => {
      const target = draft.payments.find((p) => p.id === pay.id);
      if (!target) return undefined;
      target.status = decision;
      target.reviewedBy = req.centralUser!.name;
      target.reviewedAt = now;
      target.adminNote = String(
        req.body?.adminNote ||
          (decision === 'approved'
            ? 'মাস্টার অ্যাডমিন কর্তৃক TrxID যাচাইকৃত ও অনুমোদিত'
            : decision === 'refunded'
              ? 'রিফান্ড নীতি অনুযায়ী ফেরত সম্পন্ন'
              : 'যাচাইয়ে অসামঞ্জস্য থাকায় বাতিল')
      ).trim();

      if (decision === 'approved') {
        if (target.feeCategory === 'tutor_verification') {
          const tutor = draft.tutors.find(
            (t) => t.id === target.targetId || t.jogbiogUserId === target.userId
          );
          if (tutor) {
            tutor.verificationLevel = 'verified';
            tutor.verificationNote = `পেমেন্ট (${target.transactionId}) যাচাইপূর্বক ভেরিফায়েড`;
            tutor.updatedAt = now;
          }
        } else if (target.feeCategory === 'featured_post') {
          const post = draft.posts.find((p) => p.id === target.targetId);
          if (post) {
            post.featuredStatus = 'active';
            post.featuredExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
            post.updatedAt = now;
          }
        }
      } else if (decision === 'refunded' && target.feeCategory === 'featured_post') {
        const post = draft.posts.find((p) => p.id === target.targetId);
        if (post) {
          post.featuredStatus = 'none';
          post.updatedAt = now;
        }
      }
      return target;
    });

    await appendAuditAsync(
      req.centralUser!,
      decision === 'refunded' ? 'PAYMENT_REFUNDED' : 'PAYMENT_APPROVED',
      pay.id,
      `TrxID ${pay.transactionId || 'N/A'} (${pay.amountBdt} ৳) -> ${decision}`
    );
    res.json({ payment: updated });
  }
);

tutorConnectRouter.get(
  '/admin/export',
  requireCentralAuth,
  requireMasterRootOnly,
  (_req, res) => {
    const state = readTutorDb();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="jogbiog-tutorconnect-backup.json"');
    res.send(JSON.stringify(state, null, 2));
  }
);
