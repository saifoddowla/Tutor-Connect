import fs from 'fs';
import path from 'path';
import {
  formatTutorLocation,
} from '../shared/bangladeshLocations';
import {
  normalizeTutorClassGrade,
  normalizeTutorCurriculum,
  TutorClassGrade,
  TutorCurriculum,
} from '../shared/taxonomy';
import {
  GuardianConsentRecord,
  TuitionApplication,
  TuitionPost,
  TutorAuditEntry,
  TutorPaymentChannelConfig,
  TutorPaymentClaim,
  TutorProfile,
  VerificationDocumentMeta,
} from '../shared/types';
import { deleteVaultDocPayload } from './docVault';

export interface TutorConnectDbState {
  schemaVersion: number;
  tutors: TutorProfile[];
  posts: TuitionPost[];
  applications: TuitionApplication[];
  guardianConsents: GuardianConsentRecord[];
  verificationDocs: VerificationDocumentMeta[];
  paymentConfig: TutorPaymentChannelConfig;
  payments: TutorPaymentClaim[];
  auditLogs: TutorAuditEntry[];
}

export const TUTOR_DB_FILE = path.resolve(process.cwd(), './data/tutor-connect/db.json');
const TUTOR_DB_BAK = `${TUTOR_DB_FILE}.bak`;

function defaultPaymentChannelConfig(): TutorPaymentChannelConfig {
  return {
    channelAuthorized: false,
    channelProviderLabel: '',
    channelAccountNumber: '',
    verificationFeeBdt: 0,
    featuredPostFeeBdt: 0,
    placementCommissionPct: 0,
    refundPolicyBn:
      'মাস্টার সুপার অ্যাডমিন কর্তৃক চ্যানেল অনুমোদিত হওয়ার পর রিভিউ শুরু হওয়ার পূর্বেই বাতিল বা ডুপ্লিকেট লেনদেন প্রমাণিত হলে ১০০% রিফান্ডযোগ্য; রিভিউ সম্পন্ন হওয়ার পর অফেরতযোগ্য।',
    updatedAt: '2026-11-22T00:00:00.000Z',
    updatedBy: 'System Security Policy',
  };
}

function buildSeedState(): TutorConnectDbState {
  const now = '2026-11-20T09:00:00.000Z';
  return {
    schemaVersion: 2,
    paymentConfig: defaultPaymentChannelConfig(),
    tutors: [
      {
        id: 'tut_001',
        jogbiogUserId: 'user-tutor-001',
        userRole: 'tutor',
        activationSource: 'tutor_role',
        fullName: 'নাফিসা তাসনিম',
        headline: 'গণিত ও পদার্থবিজ্ঞান বিশেষজ্ঞ • সরকারি আজিজুল হক কলেজ',
        bio: 'বিগত ৫ বছর ধরে ৬ষ্ঠ থেকে একাদশ শ্রেণির (বাংলা মাধ্যম ও ইংলিশ ভার্সন) শিক্ষার্থীদের গণিত, উচ্চতর গণিত ও পদার্থবিজ্ঞানে বোর্ড ও বৃত্তি প্রস্তুতিতে পাঠদান করছি।',
        institution: 'সরকারি আজিজুল হক কলেজ, বগুড়া (বিএসসি সম্মান, গণিত)',
        highestQualification: 'B.Sc (Hons) in Mathematics',
        experienceYears: 5,
        subjects: ['গণিত', 'উচ্চতর গণিত', 'পদার্থবিজ্ঞান'],
        classes: ['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11'],
        curriculums: ['Bangla Medium (NCTB)', 'English Version'],
        location: {
          division: 'Rajshahi',
          district: 'Bogura',
          upazila: 'বগুড়া সদর (জলেশ্বরীতলা/সাতমাথা/কলোনি)',
          localArea: 'জলেশ্বরীতলা',
        },
        preferredAreas: ['জলেশ্বরীতলা, বগুড়া', 'সাতমাথা, বগুড়া'],
        mode: 'Both',
        gender: 'Female',
        monthlyRateMin: 4000,
        monthlyRateMax: 6500,
        verificationLevel: 'verified',
        verificationNote: 'প্রাতিষ্ঠানিক পরিচয়পত্র ও সনদ যাচাইকৃত',
        isAvailable: true,
        rating: 4.9,
        completedTuitions: 14,
        contactPhone: '01733445566',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tut_002',
        jogbiogUserId: 'user-teacher-001',
        userRole: 'teacher',
        activationSource: 'teacher_opt_in',
        fullName: 'তানভীর আহমেদ',
        headline: 'সিনিয়র গণিত ও ভর্তি মেন্টর • যোগ বিয়োগ একাডেমি',
        bio: 'জিলা-ভিএম ভর্তি প্রস্তুতি এবং ১ম থেকে ১১শ শ্রেণির গণিত ও ICT বিষয়ে অভিজ্ঞ। নিয়মিত অধ্যায়ভিত্তিক মূল্যায়নসহ পাঠদান করি।',
        institution: 'যোগ বিয়োগ একাডেমি / রাজশাহী বিশ্ববিদ্যালয়',
        highestQualification: 'M.Sc in Applied Mathematics',
        experienceYears: 7,
        subjects: ['গণিত', 'বিজ্ঞান', 'ICT'],
        classes: ['Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11'],
        curriculums: ['Bangla Medium (NCTB)', 'English Version'],
        location: {
          division: 'Rajshahi',
          district: 'Bogura',
          upazila: 'বগুড়া সদর (জলেশ্বরীতলা/সাতমাথা/কলোনি)',
          localArea: 'মালতীনগর',
        },
        preferredAreas: ['জলেশ্বরীতলা, বগুড়া', 'মালতীনগর, বগুড়া'],
        mode: 'Both',
        gender: 'Male',
        monthlyRateMin: 5000,
        monthlyRateMax: 8000,
        verificationLevel: 'verified',
        verificationNote: 'যোগ বিয়োগ নিবন্ধিত শিক্ষক ও যাচাইকৃত প্রোফাইল',
        isAvailable: true,
        rating: 5.0,
        completedTuitions: 28,
        contactPhone: '01911334455',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tut_003',
        jogbiogUserId: 'tut_ext_003',
        userRole: 'tutor',
        activationSource: 'tutor_role',
        fullName: 'রাফিউল করিম',
        headline: 'English Medium (Grade 1–11) Physics, Chemistry & Math Tutor',
        bio: 'ধানমন্ডি ও মিরপুর এলাকায় ইংলিশ মিডিয়াম ও ইংলিশ ভার্সন শিক্ষার্থীদের Class 1–11 পর্যন্ত বিজ্ঞান ও গণিত পড়াই।',
        institution: 'ঢাকা বিশ্ববিদ্যালয় / BUET Affiliate Study Group',
        highestQualification: 'B.Sc in Chemical Engineering',
        experienceYears: 4,
        subjects: ['পদার্থবিজ্ঞান', 'রসায়ন', 'গণিত'],
        classes: ['Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11'],
        curriculums: ['English Medium', 'English Version'],
        location: {
          division: 'Dhaka',
          district: 'Dhaka',
          upazila: 'ধানমন্ডি',
          localArea: 'সাতমসজিদ রোড',
        },
        preferredAreas: ['সাতমসজিদ রোড, ধানমন্ডি, ঢাকা', 'মিরপুর, ঢাকা'],
        mode: 'Both',
        gender: 'Male',
        monthlyRateMin: 6000,
        monthlyRateMax: 9500,
        verificationLevel: 'pending_docs',
        verificationNote: 'প্রাতিষ্ঠানিক আইডি কার্ড রিভিউ অপেক্ষমাণ',
        isAvailable: true,
        rating: 4.8,
        completedTuitions: 9,
        contactPhone: '01744556677',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tut_004',
        jogbiogUserId: 'tut_ext_004',
        userRole: 'tutor',
        activationSource: 'tutor_role',
        fullName: 'সুমাইয়া ইসলাম',
        headline: 'প্রাথমিক (Class 1–5) ও মাদ্রাসা আলিম ১ম বর্ষ পর্যন্ত সকল বিষয়',
        bio: 'ইবতেদায়ী–দাখিল ও বাংলা মাধ্যম Class 1–8 এর আরবি, কুরআন, বাংলা, ইংরেজি ও গণিত যত্নসহকারে পড়ানো হয়।',
        institution: 'চট্টগ্রাম বিশ্ববিদ্যালয় (আরবি ও ইসলামিক স্টাডিজ)',
        highestQualification: 'M.A in Arabic & Islamic Studies',
        experienceYears: 3,
        subjects: ['আরবি ও কুরআন', 'বাংলা', 'ইংরেজি', 'সকল বিষয়'],
        classes: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8'],
        curriculums: ['Madrasa', 'Bangla Medium (NCTB)'],
        location: {
          division: 'Chattogram',
          district: 'Chattogram',
          upazila: 'পাঁচলাইশ',
          localArea: 'মুরাদপুর',
        },
        preferredAreas: ['মুরাদপুর, পাঁচলাইশ, চট্টগ্রাম'],
        mode: 'Both',
        gender: 'Female',
        monthlyRateMin: 3500,
        monthlyRateMax: 5500,
        verificationLevel: 'verified',
        verificationNote: 'অ্যাকাডেমিক সনদ যাচাইকৃত',
        isAvailable: true,
        rating: 4.9,
        completedTuitions: 11,
        contactPhone: '01822334455',
        createdAt: now,
        updatedAt: now,
      },
    ],
    posts: [
      {
        id: 'tp_101',
        creatorUserId: 'user-guardian-001',
        isMinorStudentPost: false,
        guardianName: 'সালমান রহমান (অভিভাবক)',
        creatorRole: 'guardian',
        title: '৮ম শ্রেণির শিক্ষার্থীর জন্য গণিত ও বিজ্ঞান অভিজ্ঞ হোম টিউটর প্রয়োজন',
        classGrade: 'Class 8',
        subjects: ['গণিত', 'বিজ্ঞান'],
        curriculum: 'Bangla Medium (NCTB)',
        location: {
          division: 'Rajshahi',
          district: 'Bogura',
          upazila: 'বগুড়া সদর (জলেশ্বরীতলা/সাতমাথা/কলোনি)',
          localArea: 'কলোনি',
        },
        area: 'কলোনি, বগুড়া সদর (জলেশ্বরীতলা/সাতমাথা/কলোনি), বগুড়া',
        mode: 'Home',
        daysPerWeek: 4,
        salaryBdt: 5000,
        preferredGender: 'Any',
        requirements:
          'স্কুল সিলেবাস ও বৃত্তি প্রস্তুতির সমন্বয়ে নিয়মিত অধ্যায়ভিত্তিক পরীক্ষা নিয়ে পড়াতে সক্ষম টিউটর প্রয়োজন।',
        status: 'open',
        featuredStatus: 'active',
        applicantCount: 1,
        contactPhone: '01712998877',
        createdAt: '2026-11-19T10:30:00.000Z',
        updatedAt: '2026-11-19T10:30:00.000Z',
      },
      {
        id: 'tp_102',
        creatorUserId: 'grd_demo_102',
        isMinorStudentPost: false,
        guardianName: 'মিসেস তাহমিনা আক্তার',
        creatorRole: 'guardian',
        title: 'Class 11 (HSC 1st Year) Physics & Higher Math Tutor (English Version)',
        classGrade: 'Class 11',
        subjects: ['পদার্থবিজ্ঞান', 'উচ্চতর গণিত', 'রসায়ন'],
        curriculum: 'English Version',
        location: {
          division: 'Dhaka',
          district: 'Dhaka',
          upazila: 'উত্তরা',
          localArea: 'সেক্টর ৭',
        },
        area: 'সেক্টর ৭, উত্তরা, ঢাকা',
        mode: 'Home',
        daysPerWeek: 4,
        salaryBdt: 7500,
        preferredGender: 'Female',
        requirements: 'ইংলিশ ভার্সনের একাদশ শ্রেণির পদার্থবিজ্ঞান ও উচ্চতর গণিতে অভিজ্ঞ ফিমেল টিউটর অগ্রাধিকার পাবেন।',
        status: 'shortlisting',
        featuredStatus: 'none',
        applicantCount: 1,
        contactPhone: '01788112233',
        createdAt: '2026-11-19T14:00:00.000Z',
        updatedAt: '2026-11-20T09:00:00.000Z',
      },
      {
        id: 'tp_103',
        creatorUserId: 'user-student-001',
        forStudentUserId: 'user-student-001',
        isMinorStudentPost: true,
        guardianConsentId: 'gcons_001',
        guardianName: 'সালমান রহমান (সম্মতিপ্রদানকারী অভিভাবক)',
        creatorRole: 'student',
        title: '৫ম শ্রেণির বৃত্তি ও ভর্তি প্রস্তুতির জন্য অভিভাবক-অনুমোদিত টিউশন',
        classGrade: 'Class 5',
        subjects: ['বাংলা', 'ইংরেজি', 'গণিত'],
        curriculum: 'Bangla Medium (NCTB)',
        location: {
          division: 'Rajshahi',
          district: 'Bogura',
          upazila: 'বগুড়া সদর (জলেশ্বরীতলা/সাতমাথা/কলোনি)',
          localArea: 'জলেশ্বরীতলা',
        },
        area: 'জলেশ্বরীতলা, বগুড়া সদর (জলেশ্বরীতলা/সাতমাথা/কলোনি), বগুড়া',
        mode: 'Both',
        daysPerWeek: 5,
        salaryBdt: 4000,
        preferredGender: 'Any',
        requirements: 'সাপ্তাহিক মডেল টেস্ট ও পাঠ্যবইয়ের অনুশীলন করাতে হবে। (যোগাযোগ কেবল অভিভাবকের মাধ্যমে)',
        status: 'open',
        featuredStatus: 'none',
        applicantCount: 0,
        contactPhone: '01712998877', // Guardian phone, NEVER minor student's own phone
        createdAt: '2026-11-20T08:15:00.000Z',
        updatedAt: '2026-11-20T08:15:00.000Z',
      },
    ],
    guardianConsents: [
      {
        id: 'gcons_001',
        minorStudentUid: 'user-student-001',
        guardianUid: 'user-guardian-001',
        guardianName: 'সালমান রহমান',
        guardianPhone: '01712998877',
        postId: 'tp_103',
        consentTextVersion: 'JB-MINOR-GUARDIAN-CONSENT-v2.0',
        consentedAt: '2026-11-20T08:10:00.000Z',
        verificationMethod: 'guardian_sso_session',
        status: 'active',
      },
    ],
    verificationDocs: [],
    applications: [
      {
        id: 'app_201',
        tuitionPostId: 'tp_101',
        postTitle: '৮ম শ্রেণির শিক্ষার্থীর জন্য গণিত ও বিজ্ঞান অভিজ্ঞ হোম টিউটর প্রয়োজন',
        tutorProfileId: 'tut_001',
        tutorUserId: 'user-tutor-001',
        tutorName: 'নাফিসা তাসনিম',
        tutorQualification: 'B.Sc (Hons) in Mathematics (৫ বছরের অভিজ্ঞতা)',
        tutorArea: 'জলেশ্বরীতলা, বগুড়া',
        proposedSalaryBdt: 5000,
        coverNote: 'অধ্যায়ভিত্তিক হ্যান্ডনোট ও সাপ্তাহিক মূল্যায়নসহ গণিত ও বিজ্ঞান পড়াতে আগ্রহী।',
        status: 'shortlisted',
        guardianContactUnlocked: true,
        tutorContactUnlocked: true,
        createdAt: '2026-11-20T11:00:00.000Z',
        updatedAt: '2026-11-20T15:20:00.000Z',
      },
      {
        id: 'app_202',
        tuitionPostId: 'tp_102',
        postTitle: 'Class 11 (HSC 1st Year) Physics & Higher Math Tutor (English Version)',
        tutorProfileId: 'tut_003',
        tutorUserId: 'tut_ext_003',
        tutorName: 'রাফিউল করিম',
        tutorQualification: 'B.Sc in Chemical Engineering',
        tutorArea: 'ধানমন্ডি, ঢাকা',
        proposedSalaryBdt: 7500,
        coverNote: 'একাদশ শ্রেণির ইংলিশ ভার্সন পদার্থ ও গণিতে নিয়মিত সলভ ক্লাস ও মডেল টেস্ট নিতে সক্ষম।',
        status: 'demo_scheduled',
        demoDateTime: '2026-11-23 17:00',
        demoNote: 'বিকাল ৫টায় অনলাইন/বাসায় ১ দিনের ডেমো ক্লাস নির্ধারিত।',
        guardianContactUnlocked: true,
        tutorContactUnlocked: true,
        createdAt: '2026-11-19T16:10:00.000Z',
        updatedAt: '2026-11-20T10:30:00.000Z',
      },
    ],
    payments: [],
    auditLogs: [
      {
        id: 'taud_01',
        actorId: 'user-root-001',
        actorName: 'মুহাম্মদ কেফায়েত উল্লাহ',
        actorRole: 'master_super_admin',
        action: 'POLICY_INITIALIZED',
        targetId: 'tutorconnect_v2',
        details: 'Class 1–11 নীতিমালা ও অনুমোদন-নির্ভর পেমেন্ট গেট ইনিশিয়ালাইজড।',
        createdAt: now,
      },
    ],
  };
}

function validateStateShape(state: TutorConnectDbState): void {
  if (
    !state ||
    typeof state !== 'object' ||
    !Array.isArray(state.tutors) ||
    !Array.isArray(state.posts) ||
    !Array.isArray(state.applications) ||
    !Array.isArray(state.guardianConsents) ||
    !Array.isArray(state.verificationDocs) ||
    !Array.isArray(state.payments) ||
    !Array.isArray(state.auditLogs) ||
    !state.paymentConfig
  ) {
    throw new Error('TutorConnect database structural integrity validation failed.');
  }
}

function migrateLegacyState(raw: any): TutorConnectDbState {
  if (raw && raw.schemaVersion === 2 && Array.isArray(raw.guardianConsents) && raw.paymentConfig) {
    return raw as TutorConnectDbState;
  }

  const base = buildSeedState();
  const tutors: TutorProfile[] = Array.isArray(raw?.tutors)
    ? raw.tutors.map((t: any): TutorProfile => {
        const classes = Array.isArray(t.classes)
          ? t.classes
              .map((c: string) => normalizeTutorClassGrade(c))
              .filter((c: TutorClassGrade | null): c is TutorClassGrade => Boolean(c))
          : ['Class 6', 'Class 7', 'Class 8'];
        const curriculums = Array.isArray(t.curriculums)
          ? t.curriculums
              .map((cur: string) => normalizeTutorCurriculum(cur))
              .filter((cur: TutorCurriculum | null): cur is TutorCurriculum => Boolean(cur))
          : ['Bangla Medium (NCTB)'];
        const loc = t.location || {
          division: 'Rajshahi',
          district: 'Bogura',
          upazila: 'বগুড়া সদর (জলেশ্বরীতলা/সাতমাথা/কলোনি)',
          localArea: (Array.isArray(t.preferredAreas) && t.preferredAreas[0]) || 'জলেশ্বরীতলা',
        };
        const legacyStatus = t.verificationStatus || t.verificationLevel || 'basic';
        const verificationLevel =
          legacyStatus === 'verified'
            ? 'verified'
            : legacyStatus === 'pending_review' || legacyStatus === 'pending_docs'
              ? 'pending_docs'
              : legacyStatus === 'rejected'
                ? 'rejected'
                : 'basic';
        return {
          id: String(t.id),
          jogbiogUserId: String(t.jogbiogUserId),
          userRole: t.userRole || 'tutor',
          activationSource: t.userRole === 'teacher' ? 'teacher_opt_in' : 'tutor_role',
          fullName: String(t.fullName || ''),
          headline: String(t.headline || ''),
          bio: String(t.bio || ''),
          institution: String(t.institution || ''),
          highestQualification: String(t.highestQualification || t.qualification || ''),
          experienceYears: Number(t.experienceYears) || 1,
          subjects: Array.isArray(t.subjects) ? t.subjects : ['গণিত'],
          classes: classes.length > 0 ? classes : ['Class 6'],
          curriculums: curriculums.length > 0 ? curriculums : ['Bangla Medium (NCTB)'],
          location: loc,
          preferredAreas: Array.isArray(t.preferredAreas) ? t.preferredAreas : [formatTutorLocation(loc)],
          mode: ['Home', 'Online', 'Both'].includes(t.mode) ? t.mode : 'Both',
          gender: t.gender === 'Female' ? 'Female' : 'Male',
          monthlyRateMin: Number(t.monthlyRateMin) || 3000,
          monthlyRateMax: Number(t.monthlyRateMax) || 5000,
          verificationLevel,
          verificationNote: t.verificationNote,
          isAvailable: t.isAvailable !== false,
          rating: Number(t.rating) || 5,
          completedTuitions: Number(t.completedTuitions) || 0,
          contactPhone: t.contactPhone,
          createdAt: t.createdAt || new Date().toISOString(),
          updatedAt: t.updatedAt || new Date().toISOString(),
        };
      })
    : base.tutors;

  const posts: TuitionPost[] = Array.isArray(raw?.posts)
    ? raw.posts
        .map((p: any): TuitionPost | null => {
          const grade = normalizeTutorClassGrade(p.classGrade);
          if (!grade) return null;
          const curriculum = normalizeTutorCurriculum(p.curriculum) || 'Bangla Medium (NCTB)';
          const loc = p.location || {
            division: 'Rajshahi',
            district: 'Bogura',
            upazila: 'বগুড়া সদর (জলেশ্বরীতলা/সাতমাথা/কলোনি)',
            localArea: p.area || 'বগুড়া সদর',
          };
          return {
            id: String(p.id),
            creatorUserId: String(p.creatorUserId || p.guardianUserId || ''),
            forStudentUserId: p.forStudentUserId,
            isMinorStudentPost: Boolean(p.isMinorStudentPost || p.guardianRole === 'student'),
            guardianConsentId: p.guardianConsentId,
            guardianName: String(p.guardianName || ''),
            creatorRole: p.creatorRole || p.guardianRole || 'guardian',
            title: String(p.title || ''),
            classGrade: grade,
            subjects: Array.isArray(p.subjects) ? p.subjects : ['গণিত'],
            curriculum,
            location: loc,
            area: p.area || formatTutorLocation(loc),
            mode: ['Home', 'Online', 'Both'].includes(p.mode) ? p.mode : 'Home',
            daysPerWeek: Number(p.daysPerWeek) || 4,
            salaryBdt: Number(p.salaryBdt) || 3000,
            preferredGender: ['Any', 'Male', 'Female'].includes(p.preferredGender) ? p.preferredGender : 'Any',
            requirements: String(p.requirements || ''),
            status: p.status === 'removed' ? 'moderated_removed' : p.status || 'open',
            featuredStatus: p.isFeatured ? 'active' : 'none',
            applicantCount: Number(p.applicantCount) || 0,
            contactPhone: p.contactPhone,
            createdAt: p.createdAt || new Date().toISOString(),
            updatedAt: p.updatedAt || new Date().toISOString(),
          };
        })
        .filter((p: TuitionPost | null): p is TuitionPost => Boolean(p))
    : base.posts;

  const applications: TuitionApplication[] = Array.isArray(raw?.applications)
    ? raw.applications.map((a: any) => ({
        ...a,
        guardianContactUnlocked: ['shortlisted', 'demo_scheduled', 'hired'].includes(a.status),
        tutorContactUnlocked: ['shortlisted', 'demo_scheduled', 'hired'].includes(a.status),
      }))
    : base.applications;

  return {
    schemaVersion: 2,
    paymentConfig: defaultPaymentChannelConfig(),
    tutors,
    posts,
    applications,
    guardianConsents: base.guardianConsents,
    verificationDocs: [],
    payments: [], // Remove un-authorized legacy seeded payment claims
    auditLogs: Array.isArray(raw?.auditLogs) ? raw.auditLogs : base.auditLogs,
  };
}

let cachedState: TutorConnectDbState | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

function persistAtomicWithFsync(nextState: TutorConnectDbState): void {
  validateStateShape(nextState);
  const dir = path.dirname(TUTOR_DB_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  if (fs.existsSync(TUTOR_DB_FILE)) {
    try {
      fs.copyFileSync(TUTOR_DB_FILE, TUTOR_DB_BAK);
    } catch {
      // ignore backup copy glitch
    }
  }

  const serialized = JSON.stringify(nextState, null, 2);
  const tmp = `${TUTOR_DB_FILE}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeSync(fd, serialized, 0, 'utf-8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, TUTOR_DB_FILE);
  cachedState = nextState;
}

export function purgeExpiredVerificationDocs(state?: TutorConnectDbState): number {
  const target = state || readTutorDb();
  const nowMs = Date.now();
  let purgedCount = 0;

  const nextDocs = target.verificationDocs.map((doc) => {
    if (
      doc.status !== 'purged' &&
      doc.retentionExpiresAt &&
      Date.parse(doc.retentionExpiresAt) <= nowMs
    ) {
      deleteVaultDocPayload((doc as any).storageRef);
      purgedCount += 1;
      return {
        ...doc,
        hasStoredFile: false,
        status: 'purged' as const,
        purgedAt: new Date(nowMs).toISOString(),
        maskedReference: undefined,
      };
    }
    return doc;
  });

  if (purgedCount > 0 && !state) {
    writeTutorDb((draft) => {
      draft.verificationDocs = nextDocs;
      draft.auditLogs.unshift({
        id: `taud_purge_${Date.now()}`,
        actorId: 'system-retention-policy',
        actorName: 'Automated 30-Day Retention Policy',
        actorRole: 'master_super_admin',
        action: 'DOC_PURGED',
        targetId: 'retention_sweep',
        details: `মেয়াদোত্তীর্ণ ${purgedCount}টি ভেরিফিকেশন নথি স্বয়ংক্রিয়ভাবে পার্জ করা হয়েছে।`,
        createdAt: new Date(nowMs).toISOString(),
      });
    });
  }
  return purgedCount;
}

export function readTutorDb(): TutorConnectDbState {
  if (cachedState) return cachedState;
  const dir = path.dirname(TUTOR_DB_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(TUTOR_DB_FILE)) {
    const seeded = buildSeedState();
    persistAtomicWithFsync(seeded);
    return seeded;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(TUTOR_DB_FILE, 'utf-8'));
    const migrated = migrateLegacyState(parsed);
    validateStateShape(migrated);
    if (parsed.schemaVersion !== 2) {
      persistAtomicWithFsync(migrated);
    } else {
      cachedState = migrated;
    }
    return cachedState || migrated;
  } catch {
    if (fs.existsSync(TUTOR_DB_BAK)) {
      try {
        const recovered = JSON.parse(fs.readFileSync(TUTOR_DB_BAK, 'utf-8'));
        const migrated = migrateLegacyState(recovered);
        persistAtomicWithFsync(migrated);
        return migrated;
      } catch {
        // fall through to clean seed
      }
    }
    const seeded = buildSeedState();
    persistAtomicWithFsync(seeded);
    return seeded;
  }
}

export function writeTutorDb(mutator: (draft: TutorConnectDbState) => void): TutorConnectDbState {
  const current = readTutorDb();
  const draft: TutorConnectDbState = structuredClone(current);
  mutator(draft);
  persistAtomicWithFsync(draft);
  return draft;
}

/** Async Mutex Write Queue serializing concurrent writes safely without race conditions */
export function enqueueTutorWrite<T>(
  mutator: (draft: TutorConnectDbState) => T
): Promise<{ state: TutorConnectDbState; result: T }> {
  const task = writeQueue.then(() => {
    const current = readTutorDb();
    const draft: TutorConnectDbState = structuredClone(current);
    const result = mutator(draft);
    persistAtomicWithFsync(draft);
    return { state: draft, result };
  });
  writeQueue = task.catch(() => undefined);
  return task;
}

/** Atomic full-state replacement used strictly by Master Super Admin validated restore */
export function replaceTutorDbSnapshot(nextSnapshot: TutorConnectDbState): TutorConnectDbState {
  const normalized = migrateLegacyState(nextSnapshot);
  validateStateShape(normalized);
  persistAtomicWithFsync(normalized);
  return normalized;
}
