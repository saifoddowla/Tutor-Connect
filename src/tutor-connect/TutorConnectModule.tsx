import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Eye,
  FileLock2,
  FileText,
  GraduationCap,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Megaphone,
  MessageSquare,
  Phone,
  PlusCircle,
  RefreshCw,
  School,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { MasterAdminSettings, UserProfile } from '../types';
import { LOCAL_DEFAULT_LOGO, resolveSiteLogoUrl } from '../utils/mediaAssets';
import {
  BANGLADESH_DIVISIONS,
  formatTutorLocation,
  getDistrictBnLabel,
  getDistrictsForDivision,
  getUpazilasForDistrict,
} from './shared/bangladeshLocations';
import {
  DOC_RETENTION_DAYS,
  getTutorClassLabelBn,
  getTutorCurriculumLabelBn,
  MINOR_CONSENT_TEXT_VERSION,
  TUTOR_CLASS_OPTIONS,
  TUTOR_CURRICULUM_OPTIONS,
  TUTOR_SUBJECT_SUGGESTIONS,
} from './shared/taxonomy';
import {
  FeeCategory,
  TuitionPost,
  TutorClassGrade,
  TutorCurriculum,
  TutorDashboardPayload,
  TutorMode,
  TutorProfile,
  VerificationDocType,
} from './shared/types';
import { tutorApi } from './services/tutorApi';

interface TutorConnectModuleProps {
  mode: 'public' | 'dashboard';
  currentUser: UserProfile | null;
  settings: MasterAdminSettings;
  onSelectPage: (page: string) => void;
  onRequireAuth: (reason?: string, initialMode?: 'login' | 'register') => void;
  onLogout: () => void;
  onOpenInbox?: () => void;
  unreadMessagesCount?: number;
  urgentNoticesCount?: number;
}

const MODE_LABELS: Record<TutorMode, string> = {
  Home: 'হোম টিউশন',
  Online: 'অনলাইন',
  Both: 'হোম + অনলাইন',
};

const APP_STATUS_LABELS: Record<string, string> = {
  applied: 'আবেদনকৃত',
  shortlisted: 'শর্টলিস্টেড (নম্বর উন্মুক্ত)',
  demo_scheduled: 'ডেমো ক্লাস নির্ধারিত',
  hired: 'নিযুক্ত (Hired)',
  declined: 'প্রত্যাখ্যাত',
  withdrawn: 'প্রত্যাহারকৃত',
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending_verification: 'যাচাই অপেক্ষমাণ (Pending Verification)',
  manual_review_required: 'ম্যানুয়াল রিভিউ প্রয়োজন',
  approved: 'অনুমোদিত (Approved)',
  rejected: 'বাতিলকৃত (Rejected)',
  refund_requested: 'রিফান্ড প্রক্রিয়াধীন',
  refunded: 'রিফান্ড সম্পন্ন',
};

const VERIFICATION_LABELS: Record<string, string> = {
  basic: 'বেসিক (লেভেল ১)',
  pending_docs: 'নথি রিভিউ অপেক্ষমাণ',
  verified: 'ভেরিফায়েড টিউটর',
  rejected: 'পুনরায় যাচাই প্রয়োজন',
};

export const TutorConnectModule: React.FC<TutorConnectModuleProps> = ({
  mode,
  currentUser,
  settings,
  onSelectPage,
  onRequireAuth,
  onLogout,
  onOpenInbox,
  unreadMessagesCount = 0,
  urgentNoticesCount = 0,
}) => {
  // Public marketplace state
  const [headerDropdown, setHeaderDropdown] = useState<'services' | 'user' | null>(null);
  const headerRef = React.useRef<HTMLElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setHeaderDropdown(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHeaderDropdown(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const [publicTab, setPublicTab] = useState<'tutors' | 'posts'>('tutors');
  const [tutors, setTutors] = useState<TutorProfile[]>([]);
  const [posts, setPosts] = useState<TuitionPost[]>([]);
  const [publicLoading, setPublicLoading] = useState(true);
  const [publicError, setPublicError] = useState<string | null>(null);

  // Filters (Nationwide 8 Divisions -> District -> Upazila + Class 1-11 + 4 Curriculums)
  const [searchQ, setSearchQ] = useState('');
  const [filterDivision, setFilterDivision] = useState('');
  const [filterDistrict, setFilterDistrict] = useState('');
  const [filterUpazila, setFilterUpazila] = useState('');
  const [filterMode, setFilterMode] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterCurriculum, setFilterCurriculum] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  // Apply modal
  const [applyTargetPost, setApplyTargetPost] = useState<TuitionPost | null>(null);
  const [applySalary, setApplySalary] = useState('');
  const [applyCoverNote, setApplyCoverNote] = useState('');
  const [applyBusy, setApplyBusy] = useState(false);

  // Dashboard state
  const [dashTab, setDashTab] = useState<
    'overview' | 'profile' | 'privacy_docs' | 'post_tuition' | 'applications' | 'payments' | 'moderation'
  >('overview');
  const [dashboard, setDashboard] = useState<TutorDashboardPayload | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [dashError, setDashError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  // Tutor Profile Form
  const [pfFullName, setPfFullName] = useState('');
  const [pfHeadline, setPfHeadline] = useState('');
  const [pfBio, setPfBio] = useState('');
  const [pfInstitution, setPfInstitution] = useState('');
  const [pfQualification, setPfQualification] = useState('');
  const [pfExperience, setPfExperience] = useState('2');
  const [pfSubjects, setPfSubjects] = useState<string[]>(['গণিত', 'বিজ্ঞান']);
  const [pfClasses, setPfClasses] = useState<TutorClassGrade[]>(['Class 6', 'Class 7', 'Class 8']);
  const [pfCurriculums, setPfCurriculums] = useState<TutorCurriculum[]>(['Bangla Medium (NCTB)']);
  const [pfDivision, setPfDivision] = useState('Rajshahi');
  const [pfDistrict, setPfDistrict] = useState('Bogura');
  const [pfUpazila, setPfUpazila] = useState('বগুড়া সদর (জলেশ্বরীতলা/সাতমাথা/কলোনি)');
  const [pfLocalArea, setPfLocalArea] = useState('জলেশ্বরীতলা');
  const [pfMode, setPfMode] = useState<TutorMode>('Both');
  const [pfGender, setPfGender] = useState<'Male' | 'Female'>('Male');
  const [pfMinRate, setPfMinRate] = useState('4000');
  const [pfMaxRate, setPfMaxRate] = useState('6500');
  const [pfPhone, setPfPhone] = useState('');
  const [pfAvailable, setPfAvailable] = useState(true);
  const [pfBusy, setPfBusy] = useState(false);

  // Opt-In Level 2 Private Verification Document Form
  const [docType, setDocType] = useState<VerificationDocType>('institutional_student_id');
  const [docMaskedRef, setDocMaskedRef] = useState('');
  const [docFileDataUrl, setDocFileDataUrl] = useState<string | undefined>(undefined);
  const [docOriginalName, setDocOriginalName] = useState('');
  const [docMimeType, setDocMimeType] = useState('');
  const [docBusy, setDocBusy] = useState(false);

  // Create Tuition Post Form (Guardian / Minor Student w/ Consent)
  const [postTitle, setPostTitle] = useState('');
  const [postClass, setPostClass] = useState<TutorClassGrade>('Class 8');
  const [postCurriculum, setPostCurriculum] = useState<TutorCurriculum>('Bangla Medium (NCTB)');
  const [postDivision, setPostDivision] = useState('Rajshahi');
  const [postDistrict, setPostDistrict] = useState('Bogura');
  const [postUpazila, setPostUpazila] = useState('বগুড়া সদর (জলেশ্বরীতলা/সাতমাথা/কলোনি)');
  const [postLocalArea, setPostLocalArea] = useState('');
  const [postMode, setPostMode] = useState<TutorMode>('Home');
  const [postDays, setPostDays] = useState('4');
  const [postSalary, setPostSalary] = useState('5000');
  const [postPreferredGender, setPostPreferredGender] = useState<'Any' | 'Male' | 'Female'>('Any');
  const [postSubjectsText, setPostSubjectsText] = useState('গণিত, বিজ্ঞান');
  const [postRequirements, setPostRequirements] = useState('');
  const [postPhone, setPostPhone] = useState('');
  // Minor Student Guardian Consent fields
  const [consentGuardianName, setConsentGuardianName] = useState('');
  const [consentGuardianPhone, setConsentGuardianPhone] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [postBusy, setPostBusy] = useState(false);

  // Payment Submission Form (Strict Channel-Authorized Check)
  const [payCategory, setPayCategory] = useState<FeeCategory>('tutor_verification');
  const [payTargetId, setPayTargetId] = useState('');
  const [paySenderRef, setPaySenderRef] = useState('');
  const [payTrxId, setPayTrxId] = useState('');
  const [payAmount, setPayAmount] = useState('0');
  const [payRefundAccepted, setPayRefundAccepted] = useState(false);
  const [payBusy, setPayBusy] = useState(false);

  // Moderation list (for section_admin_tutor / super_admin / master_super_admin)
  const [modPosts, setModPosts] = useState<TuitionPost[]>([]);

  const loadPublic = useCallback(async () => {
    setPublicLoading(true);
    setPublicError(null);
    try {
      const [tutRes, postRes] = await Promise.all([
        tutorApi.getTutors({
          q: searchQ,
          mode: filterMode,
          classGrade: filterClass,
          curriculum: filterCurriculum,
          division: filterDivision,
          district: filterDistrict,
          upazila: filterUpazila,
          verifiedOnly,
        }),
        tutorApi.getPosts({
          q: searchQ,
          mode: filterMode,
          classGrade: filterClass,
          curriculum: filterCurriculum,
          division: filterDivision,
          district: filterDistrict,
          upazila: filterUpazila,
        }),
      ]);
      setTutors(tutRes.tutors);
      setPosts(postRes.posts);
    } catch (err) {
      setPublicError(err instanceof Error ? err.message : 'তথ্য লোড করতে সমস্যা হয়েছে।');
    } finally {
      setPublicLoading(false);
    }
  }, [
    searchQ,
    filterMode,
    filterClass,
    filterCurriculum,
    filterDivision,
    filterDistrict,
    filterUpazila,
    verifiedOnly,
  ]);

  const loadDashboard = useCallback(async () => {
    if (!currentUser) {
      setDashboard(null);
      return;
    }
    setDashLoading(true);
    setDashError(null);
    try {
      const data = await tutorApi.getDashboard();
      setDashboard(data);
      const p = data.myTutorProfile;
      if (p) {
        setPfFullName(p.fullName);
        setPfHeadline(p.headline);
        setPfBio(p.bio);
        setPfInstitution(p.institution);
        setPfQualification(p.highestQualification);
        setPfExperience(String(p.experienceYears));
        setPfSubjects(p.subjects);
        setPfClasses(p.classes);
        setPfCurriculums(p.curriculums);
        if (p.location) {
          setPfDivision(p.location.division);
          setPfDistrict(p.location.district);
          setPfUpazila(p.location.upazila);
          setPfLocalArea(p.location.localArea);
        }
        setPfMode(p.mode);
        setPfGender(p.gender);
        setPfMinRate(String(p.monthlyRateMin));
        setPfMaxRate(String(p.monthlyRateMax));
        setPfPhone(p.contactPhone || data.user.phone || '');
        setPfAvailable(p.isAvailable);
        setPayTargetId(p.id);
      } else {
        setPfFullName(data.user.name);
        setPfPhone(data.user.phone);
      }
      setPostPhone(data.user.phone);
      setPaySenderRef(data.user.phone);
      setPayAmount(String(data.paymentConfig.verificationFeeBdt || 0));

      if (data.capabilities.canModeratePosts) {
        const mod = await tutorApi.getAdminOverview().catch(() => null);
        if (mod) setModPosts(mod.posts);
      }
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'ড্যাশবোর্ড লোড ব্যর্থ হয়েছে।');
    } finally {
      setDashLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (mode === 'public') {
      void loadPublic();
    } else {
      void loadDashboard();
    }
  }, [mode, loadPublic, loadDashboard]);

  const ensureCentralLogin = async (): Promise<boolean> => {
    if (!currentUser) {
      onRequireAuth('লগইন করুন', 'login');
      return false;
    }
    return true;
  };

  const handleOpenApplyModal = async (post: TuitionPost) => {
    if (!(await ensureCentralLogin())) return;
    if (
      currentUser?.role !== 'tutor' &&
      currentUser?.role !== 'teacher' &&
      currentUser?.role !== 'section_admin_tutor' &&
      currentUser?.role !== 'super_admin' &&
      currentUser?.role !== 'master_super_admin'
    ) {
      onSelectPage('tutorconnect-dashboard');
      setActionBanner('টিউশনে আবেদন করতে অনুগ্রহ করে টিউটর অ্যাকাউন্ট অথবা শিক্ষক প্রোফাইল ব্যবহার করুন।');
      return;
    }
    setApplyTargetPost(post);
    setApplySalary(String(post.salaryBdt));
    setApplyCoverNote('');
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyTargetPost) return;
    setApplyBusy(true);
    setPublicError(null);
    try {
      await tutorApi.applyToPost(applyTargetPost.id, {
        proposedSalaryBdt: Number(applySalary) || applyTargetPost.salaryBdt,
        coverNote: applyCoverNote,
      });
      setApplyTargetPost(null);
      setActionBanner('আপনার টিউশন আবেদন সফলভাবে জমা হয়েছে! ড্যাশবোর্ড থেকে অবস্থা দেখতে পারবেন।');
      await loadPublic();
    } catch (err) {
      setPublicError(err instanceof Error ? err.message : 'আবেদন ব্যর্থ হয়েছে।');
    } finally {
      setApplyBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setPfBusy(true);
    setDashError(null);
    setActionBanner(null);
    try {
      await tutorApi.saveTutorProfile({
        fullName: pfFullName,
        headline: pfHeadline,
        bio: pfBio,
        institution: pfInstitution,
        highestQualification: pfQualification,
        experienceYears: Number(pfExperience) || 1,
        subjects: pfSubjects,
        classes: pfClasses,
        curriculums: pfCurriculums,
        location: {
          division: pfDivision,
          district: pfDistrict,
          upazila: pfUpazila,
          localArea: pfLocalArea,
        },
        mode: pfMode,
        gender: pfGender,
        monthlyRateMin: Number(pfMinRate) || 3500,
        monthlyRateMax: Number(pfMaxRate) || 6000,
        contactPhone: pfPhone,
        isAvailable: pfAvailable,
      });
      setActionBanner('আপনার Class 1–11 টিউটর প্রোফাইল সফলভাবে সংরক্ষিত হয়েছে!');
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'প্রোফাইল সংরক্ষণ ব্যর্থ হয়েছে।');
    } finally {
      setPfBusy(false);
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setDashError('নিরাপত্তা সীমা: অনুগ্রহ করে সর্বোচ্চ ২ MB আকারের JPG, PNG অথবা PDF নির্বাচন করুন।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDocFileDataUrl(String(reader.result || ''));
      setDocOriginalName(file.name);
      setDocMimeType(file.type);
      setDashError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitVerificationDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setDocBusy(true);
    setDashError(null);
    try {
      await tutorApi.submitVerificationDoc({
        docType,
        maskedReference: docMaskedRef,
        fileDataUrl: docFileDataUrl,
        originalFilename: docOriginalName || undefined,
        mimeType: docMimeType || undefined,
      });
      setDocMaskedRef('');
      setDocFileDataUrl(undefined);
      setDocOriginalName('');
      setActionBanner('অপ্ট-ইন নথি এনক্রিপ্টেড প্রাইভেট ভল্টে জমা হয়েছে এবং ভেরিফিকেশন রিভিউ শুরু হয়েছে।');
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'নথি জমা ব্যর্থ হয়েছে।');
    } finally {
      setDocBusy(false);
    }
  };

  const handleEraseDoc = async (docId: string) => {
    setDashError(null);
    try {
      const res = await tutorApi.eraseVerificationDoc(docId);
      setActionBanner(res.message);
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'নথি মুছতে ব্যর্থ হয়েছে।');
    }
  };

  const handleEraseFullProfile = async () => {
    setDashError(null);
    try {
      const res = await tutorApi.eraseMyProfile();
      setActionBanner(res.message);
      await loadDashboard();
      setDashTab('overview');
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'প্রোফাইল স্থায়ীভাবে মুছতে ব্যর্থ হয়েছে।');
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setPostBusy(true);
    setDashError(null);
    setActionBanner(null);
    try {
      await tutorApi.createTuitionPost({
        title: postTitle,
        classGrade: postClass,
        curriculum: postCurriculum,
        location: {
          division: postDivision,
          district: postDistrict,
          upazila: postUpazila,
          localArea: postLocalArea,
        },
        mode: postMode,
        daysPerWeek: Number(postDays) || 4,
        salaryBdt: Number(postSalary) || 4000,
        preferredGender: postPreferredGender,
        subjects: postSubjectsText.split(',').map((s) => s.trim()).filter(Boolean),
        requirements: postRequirements,
        contactPhone: postPhone,
        guardianName: consentGuardianName,
        guardianPhone: consentGuardianPhone,
        guardianConsentAccepted: consentAccepted,
      });
      setPostTitle('');
      setPostRequirements('');
      setConsentAccepted(false);
      setActionBanner('নতুন Class 1–11 টিউশন সার্কুলার সফলভাবে প্রকাশিত হয়েছে!');
      await loadDashboard();
      setDashTab('overview');
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'টিউশন সার্কুলার তৈরি ব্যর্থ হয়েছে।');
    } finally {
      setPostBusy(false);
    }
  };

  const handleAppDecision = async (
    appId: string,
    status: 'shortlisted' | 'demo_scheduled' | 'hired' | 'declined' | 'withdrawn'
  ) => {
    setDashError(null);
    try {
      await tutorApi.updateApplicationStatus(appId, {
        status,
        demoDateTime: status === 'demo_scheduled' ? 'আগামীকাল বিকাল ৫:০০ ঘটিকা' : undefined,
        demoNote:
          status === 'demo_scheduled'
            ? 'উভয় পক্ষের যোগাযোগ নম্বর শর্টলিস্টের মাধ্যমে উন্মুক্ত করা হয়েছে।'
            : undefined,
      });
      setActionBanner(`আবেদনের অবস্থা "${APP_STATUS_LABELS[status] || status}" হিসেবে আপডেট হয়েছে।`);
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'স্ট্যাটাস আপডেট ব্যর্থ হয়েছে।');
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayBusy(true);
    setDashError(null);
    try {
      await tutorApi.submitPaymentClaim({
        feeCategory: payCategory,
        targetId:
          payCategory === 'tutor_verification'
            ? dashboard?.myTutorProfile?.id || currentUser?.id || 'profile'
            : payTargetId || dashboard?.myPosts[0]?.id || 'post',
        senderReference: paySenderRef,
        transactionId: payTrxId,
        amountBdt: Number(payAmount) || 0,
        refundPolicyAccepted: payRefundAccepted,
      });
      setPayTrxId('');
      setPayRefundAccepted(false);
      setActionBanner(
        'পেমেন্ট তথ্য "Pending Verification (যাচাই অপেক্ষমাণ)" হিসেবে জমা হয়েছে। মাস্টার সুপার অ্যাডমিন অনুমোদনের পূর্বে পেমেন্ট সফল হিসেবে গণ্য হবে না।'
      );
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'পেমেন্ট তথ্য জমা ব্যর্থ হয়েছে।');
    } finally {
      setPayBusy(false);
    }
  };

  const renderStandaloneHeader = () => (
    <header
      ref={headerRef}
      className="no-print sticky top-0 z-40 bg-blue-950 text-white border-b-4 border-orange-500 shadow-md max-w-full"
    >
      <div className="max-w-7xl mx-auto px-1.5 sm:px-4 py-1.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-1 lg:gap-1.5">
        {/* 1. Left: Back to Main Site + TutorConnect Brand */}
        <div className="order-1 flex items-center gap-1 sm:gap-1.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => {
              setHeaderDropdown(null);
              onSelectPage('home');
            }}
            className="nav-fit-text inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg bg-blue-900 hover:bg-orange-600 text-white border border-blue-700 text-[10px] sm:text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors"
            title="মূল সাইটে ফিরে যান"
          >
            <img
              src={resolveSiteLogoUrl(settings?.officialLogoUrl)}
              alt="যোগ বিয়োগ লোগো"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLImageElement).src = LOCAL_DEFAULT_LOGO;
              }}
              className="w-4 h-4 rounded-full bg-white p-0.5 object-contain shrink-0"
            />
            <ArrowLeft className="w-3 h-3 shrink-0" />
            <span>মূল সাইট</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setHeaderDropdown(null);
              onSelectPage('tutorconnect');
            }}
            className="nav-fit-text text-[11px] sm:text-xs font-black tracking-tight text-orange-400 hover:text-orange-300 whitespace-nowrap cursor-pointer"
          >
            টিউটর কানেক্ট
          </button>
        </div>

        {/* 2. Center on PC (Line 2 on Mobile): Strictly Single-Line & Always Inside Screen */}
        <nav
          aria-label="টিউটর কানেক্ট মেনু"
          className="order-3 lg:order-2 relative w-full lg:w-auto pt-1 lg:pt-0 border-t border-blue-800/80 lg:border-t-0 flex flex-nowrap items-center justify-between lg:justify-center gap-0.5 sm:gap-1 min-w-0"
        >
          <button
            type="button"
            onClick={() => {
              setHeaderDropdown(null);
              setPublicTab('tutors');
              if (mode !== 'public') onSelectPage('tutorconnect');
            }}
            className={`nav-fit-text inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
              mode === 'public' && publicTab === 'tutors'
                ? 'bg-orange-600 text-white shadow-xs'
                : 'bg-blue-900/90 text-blue-100 hover:bg-blue-800 border border-blue-800'
            }`}
          >
            <Users className="w-3 h-3 hidden xl:inline shrink-0" />
            <span className="sm:hidden">টিউটর</span>
            <span className="hidden sm:inline">টিউটর তালিকা</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setHeaderDropdown(null);
              setPublicTab('posts');
              if (mode !== 'public') onSelectPage('tutorconnect');
            }}
            className={`nav-fit-text inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
              mode === 'public' && publicTab === 'posts'
                ? 'bg-orange-600 text-white shadow-xs'
                : 'bg-blue-900/90 text-blue-100 hover:bg-blue-800 border border-blue-800'
            }`}
          >
            <GraduationCap className="w-3 h-3 hidden xl:inline shrink-0" />
            <span className="sm:hidden">টিউশন</span>
            <span className="hidden sm:inline">টিউশন বোর্ড</span>
          </button>

          {/* Grouped Dropdown: সেবা ও মাধ্যম */}
          <div className="sm:relative">
            <button
              type="button"
              onClick={() =>
                setHeaderDropdown((prev) => (prev === 'services' ? null : 'services'))
              }
              className={`nav-fit-text inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer border ${
                headerDropdown === 'services'
                  ? 'bg-orange-600 text-white border-orange-400'
                  : 'bg-blue-900 hover:bg-blue-800 text-blue-100 border-blue-700'
              }`}
            >
              <span className="sm:hidden">সেবা</span>
              <span className="hidden sm:inline">সেবা ও গাইড</span>
              <ChevronDown className="w-3 h-3 shrink-0 opacity-85" />
            </button>
            {headerDropdown === 'services' && (
              <div className="absolute left-0 right-0 sm:right-auto top-full mt-1.5 w-full sm:w-60 max-w-[calc(100vw-1rem)] bg-white text-slate-800 border-2 border-blue-700 rounded-xl shadow-2xl p-1.5 z-50 space-y-1 text-xs max-h-[75vh] overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setHeaderDropdown(null);
                    if (!currentUser) {
                      onRequireAuth('লগইন করুন', 'login');
                    } else {
                      setDashTab('post_tuition');
                      onSelectPage('tutorconnect-dashboard');
                    }
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg font-bold text-blue-950 hover:bg-blue-50 flex items-center gap-2 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                  <span>টিউশন সার্কুলার দিন</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHeaderDropdown(null);
                    if (!currentUser) {
                      onRequireAuth('লগইন করুন', 'login');
                    } else {
                      setDashTab('profile');
                      onSelectPage('tutorconnect-dashboard');
                    }
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg font-bold text-blue-950 hover:bg-blue-50 flex items-center gap-2 cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                  <span>টিউটর প্রোফাইল ও যাচাই</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHeaderDropdown(null);
                    if (!currentUser) {
                      onRequireAuth('লগইন করুন', 'login');
                    } else {
                      setDashTab('applications');
                      onSelectPage('tutorconnect-dashboard');
                    }
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg font-bold text-blue-950 hover:bg-blue-50 flex items-center gap-2 cursor-pointer"
                >
                  <Briefcase className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                  <span>আবেদন ও ডেমো ক্লাস</span>
                </button>
                <div className="pt-1 mt-1 border-t border-slate-100 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderDropdown(null);
                      onSelectPage('govt-admission');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg font-bold text-blue-950 hover:bg-blue-50 flex items-center gap-2 cursor-pointer"
                  >
                    <School className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                    <span>সরকারি ভর্তি গাইড</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderDropdown(null);
                      onSelectPage('zila-vm-corner');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg font-bold text-blue-950 hover:bg-blue-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                    <span>জিলা-ভিএম কর্ণার</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setHeaderDropdown(null);
              onSelectPage('tutorconnect-dashboard');
            }}
            className={`nav-fit-text inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer border ${
              mode === 'dashboard'
                ? 'bg-orange-600 text-white border-orange-400 shadow-xs'
                : 'bg-blue-900 hover:bg-blue-800 text-blue-100 border-blue-700'
            }`}
          >
            <Briefcase className="w-3 h-3 hidden xl:inline shrink-0" />
            <span>ড্যাশবোর্ড</span>
          </button>

          {/* Direct Highlighted Question Studio Button on TutorConnect Single-Line Bar */}
          <button
            type="button"
            onClick={() => {
              setHeaderDropdown(null);
              onSelectPage('question-studio');
            }}
            className="nav-fit-text inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg bg-gradient-to-r from-orange-600 to-orange-500 hover:from-orange-700 hover:to-orange-600 border border-orange-400 text-[10px] sm:text-[11px] font-extrabold text-white whitespace-nowrap shadow-xs cursor-pointer"
            title="প্রশ্নপত্র স্টুডিওতে যান"
          >
            <FileText className="w-3 h-3 hidden sm:inline shrink-0" />
            <span>প্রশ্ন তৈরি করুন</span>
          </button>
        </nav>

        {/* 3. Right: Compact Actions (Urgent, Inbox, Login/Register or User) */}
        <div className="order-2 lg:order-3 flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setHeaderDropdown(null);
              onSelectPage('urgent-notices');
            }}
            className="nav-fit-text px-1.5 sm:px-2 py-1 rounded-full font-black text-[10px] sm:text-[11px] flex items-center gap-1 cursor-pointer transition-all bg-orange-600 hover:bg-orange-500 text-white ring-1 ring-orange-300 whitespace-nowrap"
            title="জরুরি নোটিশ"
          >
            <Megaphone className="w-3 h-3 shrink-0" />
            <span className="hidden sm:inline lg:hidden 2xl:inline">জরুরি</span>
            {urgentNoticesCount > 0 && (
              <span className="px-1 rounded-full bg-blue-950 text-orange-300 text-[9px] sm:text-[10px] font-mono">
                {urgentNoticesCount}
              </span>
            )}
          </button>

          {onOpenInbox && (
            <button
              type="button"
              onClick={() => {
                setHeaderDropdown(null);
                onOpenInbox();
              }}
              className="nav-fit-text relative flex items-center gap-1 p-1 sm:px-2 sm:py-1 rounded-lg text-[11px] bg-blue-900 hover:bg-blue-800 text-white border border-blue-700 font-bold cursor-pointer"
              title="ইনবক্স"
            >
              <MessageSquare className="w-3.5 h-3.5 text-orange-400 shrink-0" />
              <span className="hidden 2xl:inline">ইনবক্স</span>
              {unreadMessagesCount > 0 && (
                <span className="px-1 rounded-full bg-orange-600 text-white text-[9px] font-mono">
                  {unreadMessagesCount}
                </span>
              )}
            </button>
          )}

          {currentUser ? (
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setHeaderDropdown((prev) => (prev === 'user' ? null : 'user'))
                }
                className="nav-fit-text flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg bg-blue-900 border border-blue-700 hover:border-orange-400 text-white text-[10px] sm:text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                <span className="truncate max-w-[65px] sm:max-w-[100px]">{currentUser.name}</span>
                <ChevronDown className="w-3 h-3 text-orange-300 shrink-0" />
              </button>
              {headerDropdown === 'user' && (
                <div className="absolute right-0 top-full mt-1.5 w-52 max-w-[calc(100vw-1rem)] bg-white text-slate-800 border-2 border-blue-700 rounded-xl shadow-2xl p-1.5 z-50 space-y-1 text-xs max-h-[75vh] overflow-y-auto">
                  <div className="px-2.5 py-1.5 border-b border-slate-100">
                    <div className="font-bold text-blue-950 truncate">{currentUser.name}</div>
                    <div className="text-[11px] text-slate-500 font-mono truncate">
                      {currentUser.phone || currentUser.email}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderDropdown(null);
                      onSelectPage('tutorconnect-dashboard');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-blue-50 font-bold text-blue-950 cursor-pointer"
                  >
                    টিউটর কানেক্ট ড্যাশবোর্ড
                  </button>
                  {currentUser.role !== 'tutor' && currentUser.role !== 'section_admin_tutor' && (
                    <button
                      type="button"
                      onClick={() => {
                        setHeaderDropdown(null);
                        onSelectPage('dashboard');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-blue-50 font-bold text-slate-700 cursor-pointer"
                    >
                      মূল ড্যাশবোর্ড
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderDropdown(null);
                      onLogout();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-red-50 font-bold text-red-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>লগআউট করুন</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setHeaderDropdown(null);
                  onRequireAuth('লগইন করুন', 'login');
                }}
                className="nav-fit-text inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[10px] sm:text-[11px] font-bold whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-3 h-3 shrink-0" />
                <span className="sm:hidden">লগইন</span>
                <span className="hidden sm:inline">লগইন করুন</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setHeaderDropdown(null);
                  onRequireAuth('রেজিস্ট্রেশন করুন', 'register');
                }}
                className="nav-fit-text hidden 2xl:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-900 hover:bg-blue-800 border border-blue-700 text-white text-[10px] sm:text-[11px] font-bold whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-3 h-3 shrink-0 text-orange-300" />
                <span>রেজিস্ট্রেশন করুন</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );

  // DASHBOARD MODE (ISOLATED WORKSPACE: /tutorconnect/dashboard)
  if (mode === 'dashboard') {
    if (!currentUser) {
      return (
        <div className="min-h-screen bg-slate-50 flex flex-col">
          {renderStandaloneHeader()}
          <div className="flex-1 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-5">
              <div className="w-14 h-14 mx-auto rounded-xl bg-blue-50 text-blue-800 flex items-center justify-center border border-blue-200">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-black text-blue-950">লগইন করুন</h2>
              </div>
              <div className="flex flex-wrap gap-3 justify-center">
                <button
                  type="button"
                  onClick={() => onRequireAuth('লগইন করুন', 'login')}
                  className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  লগইন করুন
                </button>
                <button
                  type="button"
                  onClick={() => onRequireAuth('রেজিস্ট্রেশন করুন', 'register')}
                  className="px-5 py-2.5 bg-blue-950 hover:bg-blue-900 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  রেজিস্ট্রেশন করুন
                </button>
                <button
                  type="button"
                  onClick={() => onSelectPage('tutorconnect')}
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
                >
                  মার্কেটপ্লেসে ফিরুন
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    const caps = dashboard?.capabilities;
    const payConf = dashboard?.paymentConfig;
    const isMinorStudent = caps?.requiresGuardianConsentForPost;

    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        {renderStandaloneHeader()}

        <div className="flex-1 flex flex-col lg:flex-row max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 gap-6">
          {/* Left Navigation Sidebar (260px on Desktop, Horizontal Tab Strip on Mobile) */}
          <aside className="lg:w-64 shrink-0">
            <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
              {[
                { id: 'overview', label: 'ওভারভিউ ও স্ট্যাটাস' },
                ...(caps?.canManageTutorProfile
                  ? [
                      {
                        id: 'profile',
                        label: dashboard?.myTutorProfile
                          ? 'আমার টিউটর প্রোফাইল'
                          : 'টিউটর প্রোফাইল সক্রিয় করুন',
                      },
                      { id: 'privacy_docs', label: 'ভেরিফিকেশন ও প্রাইভেসি' },
                    ]
                  : []),
                {
                  id: 'post_tuition',
                  label: isMinorStudent ? 'নতুন সার্কুলার (অভিভাবক কনসেন্ট)' : 'টিউশন সার্কুলার দিন',
                },
                { id: 'applications', label: 'আবেদন, শর্টলিস্ট ও ডেমো' },
                { id: 'payments', label: 'ফি নীতি ও যাচাই স্ট্যাটাস' },
                ...(caps?.canModeratePosts ? [{ id: 'moderation', label: 'মডারেশন কনসোল' }] : []),
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDashTab(item.id as typeof dashTab)}
                  className={`px-3.5 py-2.5 rounded-xl text-left text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    dashTab === item.id
                      ? 'bg-blue-950 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </aside>

          {/* Main Content Panel */}
          <main className="flex-1 min-w-0 space-y-5">
            {/* Teacher Single-Account Multi-Profile Opt-In Notice */}
            {caps?.canOptInTeacherAsTutor && (
              <div className="bg-white border border-blue-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-black text-blue-950">
                    শিক্ষক অ্যাকাউন্ট থেকে প্রাইভেট টিউটর প্রোফাইল সক্রিয় করুন
                  </div>
                  <p className="text-xs text-slate-600">
                    দ্বিতীয় কোনো লগইন বা নিবন্ধন ছাড়াই আপনার বিদ্যমান Coaching Teacher অ্যাকাউন্টে TutorConnect প্রোফাইল যুক্ত করতে পারেন।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDashTab('profile')}
                  className="px-4 py-2.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-xl shrink-0 cursor-pointer"
                >
                  টিউটর প্রোফাইল সক্রিয় করুন
                </button>
              </div>
            )}

            {/* Privilege Isolation Disclosure for pure 'tutor' accounts */}
            {currentUser.role === 'tutor' && (
              <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-600 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />
                <span>
                  নিরাপত্তা সীমানা: আপনার টিউটর অ্যাকাউন্টটি শুধুমাত্র Class 1–11 টিউটর কানেক্ট ওয়ার্কস্পেসের জন্য সংরক্ষিত; কোচিং ERP শিক্ষক পোর্টাল এর আওতাভুক্ত নয়।
                </span>
              </div>
            )}

            {actionBanner && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{actionBanner}</span>
              </div>
            )}

            {dashError && (
              <div className="p-3.5 bg-red-50 border border-red-300 rounded-xl text-xs text-red-900 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-red-700 shrink-0" />
                <span>{dashError}</span>
              </div>
            )}

            {dashLoading && !dashboard ? (
              <div className="p-10 text-center bg-white border border-slate-200 rounded-2xl text-xs text-slate-500">
                লোড হচ্ছে...
              </div>
            ) : (
              <>
                {/* TAB: OVERVIEW */}
                {dashTab === 'overview' && dashboard && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
                        <span className="text-[11px] font-bold text-slate-500">আমার টিউশন পোস্ট</span>
                        <div className="text-2xl font-black text-blue-950 tabular-nums">
                          {dashboard.stats.activePostsCount}
                        </div>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
                        <span className="text-[11px] font-bold text-slate-500">প্রাপ্ত আবেদন</span>
                        <div className="text-2xl font-black text-blue-950 tabular-nums">
                          {dashboard.stats.incomingApplicantsCount}
                        </div>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
                        <span className="text-[11px] font-bold text-slate-500">আমার টিউটর আবেদন</span>
                        <div className="text-2xl font-black text-blue-950 tabular-nums">
                          {dashboard.stats.myApplicationsCount}
                        </div>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
                        <span className="text-[11px] font-bold text-slate-500">সফল হায়ার / ম্যাচ</span>
                        <div className="text-2xl font-black text-emerald-700 tabular-nums">
                          {dashboard.stats.hiredCount}
                        </div>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
                      <h3 className="text-sm font-black text-blue-950">প্রোফাইল ও নিরাপত্তা সারসংক্ষেপ</h3>
                      {dashboard.myTutorProfile ? (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 pt-3">
                          <div className="space-y-1">
                            <div className="text-sm font-bold text-blue-950">
                              {dashboard.myTutorProfile.fullName}
                            </div>
                            <div className="text-xs text-slate-600">
                              {VERIFICATION_LABELS[dashboard.myTutorProfile.verificationLevel]} ·{' '}
                              {formatTutorLocation(dashboard.myTutorProfile.location)} ·{' '}
                              {dashboard.myTutorProfile.classes.join(', ')}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDashTab('profile')}
                            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl cursor-pointer shrink-0"
                          >
                            প্রোফাইল সম্পাদনা
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-600">
                          {caps?.canManageTutorProfile
                            ? 'আপনি এখনো টিউটর প্রোফাইল তৈরি করেননি। শিক্ষক বা টিউটর হিসেবে বাম মেনু থেকে প্রোফাইল তৈরি করুন।'
                            : 'টিউশন সার্কুলার তৈরি ও শর্টলিস্টের জন্য "টিউশন সার্কুলার দিন" ট্যাব ব্যবহার করুন।'}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB: TUTOR PROFILE FORM */}
                {dashTab === 'profile' && caps?.canManageTutorProfile && (
                  <form
                    onSubmit={handleSaveProfile}
                    className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
                  >
                    <div className="border-b border-slate-100 pb-3">
                      <h3 className="text-base font-black text-blue-950">
                        টিউটর প্রোফাইল (Class 1–11 ও ৮ বিভাগ ভিত্তিক)
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        বেসিক তালিকাভুক্তির জন্য কোনো এনআইডি বা নথি বাধ্যতামূলক নয়। কেবল Class 1 থেকে Class 11 পর্যন্ত অনুমোদিত।
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="space-y-1">
                        <label className="font-bold text-slate-700">সম্পূর্ণ নাম *</label>
                        <input
                          type="text"
                          required
                          value={pfFullName}
                          onChange={(e) => setPfFullName(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold text-slate-700">যোগাযোগের মোবাইল নম্বর *</label>
                        <input
                          type="text"
                          required
                          value={pfPhone}
                          onChange={(e) => setPfPhone(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                        />
                      </div>
                      <div className="space-y-1 md:col-span-2">
                        <label className="font-bold text-slate-700">প্রোফাইল শিরোনাম *</label>
                        <input
                          type="text"
                          required
                          placeholder="যেমন: গণিত ও পদার্থবিজ্ঞান টিউটর • সরকারি আজিজুল হক কলেজ"
                          value={pfHeadline}
                          onChange={(e) => setPfHeadline(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold text-slate-700">শিক্ষাপ্রতিষ্ঠান *</label>
                        <input
                          type="text"
                          required
                          value={pfInstitution}
                          onChange={(e) => setPfInstitution(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold text-slate-700">সর্বোচ্চ ডিগ্রি / যোগ্যতা *</label>
                        <input
                          type="text"
                          required
                          value={pfQualification}
                          onChange={(e) => setPfQualification(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                        />
                      </div>
                    </div>

                    {/* Cascading 8 Divisions -> 64 Districts -> Upazila */}
                    <div className="space-y-2 border-t border-slate-100 pt-4">
                      <div className="text-xs font-black text-blue-950">
                        অবস্থান নির্বাচন (বাংলাদেশের ৮ বিভাগ → জেলা → উপজেলা/থানা → এলাকা)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                        <select
                          value={pfDivision}
                          onChange={(e) => {
                            const div = e.target.value;
                            setPfDivision(div);
                            const dists = getDistrictsForDivision(div);
                            const firstDist = dists[0]?.district || '';
                            setPfDistrict(firstDist);
                            setPfUpazila(getUpazilasForDistrict(div, firstDist)[0] || '');
                          }}
                          className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                        >
                          {BANGLADESH_DIVISIONS.map((d) => (
                            <option key={d.division} value={d.division}>
                              {d.bnLabel}
                            </option>
                          ))}
                        </select>

                        <select
                          value={pfDistrict}
                          onChange={(e) => {
                            const dist = e.target.value;
                            setPfDistrict(dist);
                            setPfUpazila(getUpazilasForDistrict(pfDivision, dist)[0] || '');
                          }}
                          className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                        >
                          {getDistrictsForDivision(pfDivision).map((dist) => (
                            <option key={dist.district} value={dist.district}>
                              {dist.bnLabel}
                            </option>
                          ))}
                        </select>

                        <select
                          value={pfUpazila}
                          onChange={(e) => setPfUpazila(e.target.value)}
                          className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                        >
                          {getUpazilasForDistrict(pfDivision, pfDistrict).map((up) => (
                            <option key={up} value={up}>
                              {up}
                            </option>
                          ))}
                        </select>

                        <input
                          type="text"
                          placeholder="স্থানীয় এলাকা (যেমন: জলেশ্বরীতলা)"
                          value={pfLocalArea}
                          onChange={(e) => setPfLocalArea(e.target.value)}
                          className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                        />
                      </div>
                    </div>

                    {/* Strict Class 1-11 Selector */}
                    <div className="space-y-2 border-t border-slate-100 pt-4">
                      <label className="text-xs font-black text-blue-950 block">
                        পাঠদানের শ্রেণি (শুধুমাত্র Class 1 থেকে Class 11 অনুমোদিত) *
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {TUTOR_CLASS_OPTIONS.map((cls) => {
                          const active = pfClasses.includes(cls.value);
                          return (
                            <button
                              key={cls.value}
                              type="button"
                              onClick={() =>
                                setPfClasses((prev) =>
                                  prev.includes(cls.value)
                                    ? prev.filter((x) => x !== cls.value)
                                    : [...prev, cls.value]
                                )
                              }
                              className={`px-3 py-2 rounded-lg text-xs font-bold text-left cursor-pointer border ${
                                active
                                  ? 'bg-blue-950 text-white border-blue-950'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {cls.bnLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 4 Curriculums */}
                    <div className="space-y-2 border-t border-slate-100 pt-4">
                      <label className="text-xs font-black text-blue-950 block">
                        সমর্থিত মাধ্যম / কারিকুলাম (৪টি নির্ধারিত মাধ্যম) *
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {TUTOR_CURRICULUM_OPTIONS.map((cur) => {
                          const active = pfCurriculums.includes(cur.value);
                          return (
                            <button
                              key={cur.value}
                              type="button"
                              onClick={() =>
                                setPfCurriculums((prev) =>
                                  prev.includes(cur.value)
                                    ? prev.filter((x) => x !== cur.value)
                                    : [...prev, cur.value]
                                )
                              }
                              className={`px-3 py-2 rounded-lg text-xs font-bold text-left cursor-pointer border ${
                                active
                                  ? 'bg-orange-600 text-white border-orange-600'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {cur.bnLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Subjects */}
                    <div className="space-y-2 border-t border-slate-100 pt-4">
                      <label className="text-xs font-black text-blue-950 block">পাঠদানের বিষয়সমূহ</label>
                      <div className="flex flex-wrap gap-2">
                        {TUTOR_SUBJECT_SUGGESTIONS.map((sub) => {
                          const active = pfSubjects.includes(sub);
                          return (
                            <button
                              key={sub}
                              type="button"
                              onClick={() =>
                                setPfSubjects((prev) =>
                                  prev.includes(sub) ? prev.filter((x) => x !== sub) : [...prev, sub]
                                )
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer border ${
                                active
                                  ? 'bg-blue-800 text-white border-blue-800'
                                  : 'bg-slate-50 text-slate-700 border-slate-200'
                              }`}
                            >
                              {sub}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-t border-slate-100 pt-4">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">পদ্ধতি</label>
                        <select
                          value={pfMode}
                          onChange={(e) => setPfMode(e.target.value as TutorMode)}
                          className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                        >
                          <option value="Both">হোম + অনলাইন</option>
                          <option value="Home">শুধু হোম</option>
                          <option value="Online">শুধু অনলাইন</option>
                        </select>
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">লিঙ্গ</label>
                        <select
                          value={pfGender}
                          onChange={(e) => setPfGender(e.target.value as 'Male' | 'Female')}
                          className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                        >
                          <option value="Male">পুরুষ</option>
                          <option value="Female">মহিলা</option>
                        </select>
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">ন্যূনতম সম্মানী (৳)</label>
                        <input
                          type="number"
                          min={1000}
                          value={pfMinRate}
                          onChange={(e) => setPfMinRate(e.target.value)}
                          className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">সর্বোচ্চ সম্মানী (৳)</label>
                        <input
                          type="number"
                          min={1000}
                          value={pfMaxRate}
                          onChange={(e) => setPfMaxRate(e.target.value)}
                          className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl tabular-nums"
                        />
                      </div>
                    </div>

                    <textarea
                      rows={3}
                      placeholder="আপনার পড়ানোর অভিজ্ঞতা ও পদ্ধতি লিখুন..."
                      value={pfBio}
                      onChange={(e) => setPfBio(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                    />

                    <button
                      type="submit"
                      disabled={pfBusy}
                      className="px-6 py-3 bg-blue-950 hover:bg-blue-900 disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer"
                    >
                      {pfBusy ? 'সংরক্ষণ হচ্ছে...' : 'Class 1–11 টিউটর প্রোফাইল সংরক্ষণ করুন'}
                    </button>
                  </form>
                )}

                {/* TAB: VERIFICATION DOCS & PRIVACY (Data Minimization + Private Vault + Right-to-Erase) */}
                {dashTab === 'privacy_docs' && caps?.canManageTutorProfile && (
                  <div className="space-y-5">
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                      <div className="space-y-1">
                        <h3 className="text-base font-black text-blue-950 flex items-center gap-2">
                          <FileLock2 className="w-5 h-5 text-blue-800" />
                          <span>অপ্ট-ইন নথি ভেরিফিকেশন ও প্রাইভেসি নিয়ন্ত্রণ</span>
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          বেসিক তালিকাভুক্তির জন্য কোনো এনআইডি বা ব্যক্তিগত নথির প্রয়োজন নেই। আপনি চাইলে Verified Badge-এর জন্য কেবল <strong>প্রাতিষ্ঠানিক আইডি</strong>, <strong>সর্বশেষ সনদ</strong> অথবা <strong>মাস্কড রেফারেন্স</strong> জমা দিতে পারেন। প্রতিটি ফাইল AES-256-GCM এনক্রিপ্টেড প্রাইভেট ভল্টে সংরক্ষিত থাকে এবং রিভিউ সম্পন্ন হওয়ার <strong>{DOC_RETENTION_DAYS} দিন পর স্বয়ংক্রিয়ভাবে মুছে যায়</strong>।
                        </p>
                      </div>

                      <form onSubmit={handleSubmitVerificationDoc} className="space-y-3 border-t border-slate-100 pt-4 text-xs">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">নথির ধরন (Data Minimization)</label>
                            <select
                              value={docType}
                              onChange={(e) => setDocType(e.target.value as VerificationDocType)}
                              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                            >
                              <option value="institutional_student_id">প্রাতিষ্ঠানিক স্টুডেন্ট / শিক্ষক আইডি</option>
                              <option value="academic_certificate">সর্বশেষ অ্যাকাডেমিক সনদ</option>
                              <option value="nid_last4_or_redacted">মাস্কড এনআইডি রেফারেন্স (শেষ ৪ ডিজিট)</option>
                            </select>
                          </div>
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">রেফারেন্স নম্বর (ঐচ্ছিক)</label>
                            <input
                              type="text"
                              placeholder="যেমন: DU-2022-XXXX বা লালিত শেষ ৪ সংখ্যা"
                              value={docMaskedRef}
                              onChange={(e) => setDocMaskedRef(e.target.value)}
                              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="font-bold text-slate-700 block mb-1">
                            নথি আপলোড (JPG / PNG / PDF, সর্বোচ্চ ২ MB — পাবলিক URL তৈরি হবে না)
                          </label>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,application/pdf"
                            onChange={handleFilePick}
                            className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-900 hover:file:bg-blue-100"
                          />
                          {docOriginalName && (
                            <p className="text-[11px] text-emerald-700 mt-1">
                              নির্বাচিত ফাইল: {docOriginalName}
                            </p>
                          )}
                        </div>

                        <button
                          type="submit"
                          disabled={docBusy}
                          className="px-5 py-2.5 bg-blue-950 hover:bg-blue-900 disabled:opacity-50 text-white font-bold rounded-xl cursor-pointer"
                        >
                          {docBusy ? 'ভল্টে সংরক্ষণ হচ্ছে...' : 'প্রাইভেট ভল্টে নথি জমা দিন'}
                        </button>
                      </form>
                    </div>

                    {/* Submitted Docs + Right-to-Erase */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h4 className="text-sm font-black text-blue-950">আমার জমাকৃত ভেরিফিকেশন নথি</h4>
                        {dashboard?.myTutorProfile && (
                          <button
                            type="button"
                            onClick={() => void handleEraseFullProfile()}
                            className="px-3.5 py-2 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>টিউটর প্রোফাইল ও নথি স্থায়ীভাবে মুছুন (Right to Erase)</span>
                          </button>
                        )}
                      </div>

                      {!dashboard?.myVerificationDocs.length ? (
                        <p className="text-xs text-slate-500">কোনো নথি ভল্টে জমা নেই।</p>
                      ) : (
                        <div className="divide-y divide-slate-100 text-xs">
                          {dashboard.myVerificationDocs.map((d) => (
                            <div key={d.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                              <div className="space-y-0.5">
                                <div className="font-bold text-slate-900">
                                  {d.docType} · {d.status}
                                </div>
                                <div className="text-[11px] text-slate-500 font-mono">
                                  SHA-256: {d.sha256.slice(0, 16)}… · রেফারেন্স: {d.maskedReference || 'ফাইল ভল্ট'}
                                  {d.retentionExpiresAt ? ` · অটো-পার্জ: ${d.retentionExpiresAt.slice(0, 10)}` : ''}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {d.hasStoredFile && d.status !== 'purged' && (
                                  <a
                                    href={`/tutorconnect/api/verification/documents/${d.id}/view`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg inline-flex items-center gap-1"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>নথি দেখুন</span>
                                  </a>
                                )}
                                {d.status !== 'purged' && (
                                  <button
                                    type="button"
                                    onClick={() => void handleEraseDoc(d.id)}
                                    className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>মুছে ফেলুন</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB: POST TUITION CIRCULAR (With Minor Student Guardian Consent Gate) */}
                {dashTab === 'post_tuition' && (
                  <form
                    onSubmit={handleCreatePost}
                    className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
                  >
                    <div className="border-b border-slate-100 pb-3">
                      <h3 className="text-base font-black text-blue-950">
                        নতুন টিউশন সার্কুলার প্রকাশ করুন (Class 1–11)
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        বাংলাদেশের ৮ বিভাগ–৬৪ জেলার যেকোনো এলাকায় বাংলা/ইংলিশ ভার্সন/ইংলিশ মিডিয়াম বা মাদ্রাসার জন্য টিউটর খুঁজুন।
                      </p>
                    </div>

                    {isMinorStudent && (
                      <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl space-y-3 text-xs">
                        <div className="font-black text-amber-950">
                          অপ্রাপ্তবয়স্ক (Class 1–11) শিক্ষার্থী সুরক্ষা ও অভিভাবকের সম্মতি বাধ্যতামূলক
                        </div>
                        <p className="text-amber-900 leading-relaxed">
                          শিক্ষার্থীর নিরাপত্তার জন্য আপনার ব্যক্তিগত মোবাইল নম্বর কখনোই প্রকাশিত হবে না। নিচে আপনার অভিভাবকের নাম, সচল মোবাইল নম্বর ও স্পষ্ট সম্মতি দিন ({MINOR_CONSENT_TEXT_VERSION})।
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            required
                            placeholder="অভিভাবকের সম্পূর্ণ নাম *"
                            value={consentGuardianName}
                            onChange={(e) => setConsentGuardianName(e.target.value)}
                            className="px-3 py-2 bg-white border border-amber-300 rounded-lg"
                          />
                          <input
                            type="text"
                            required
                            placeholder="অভিভাবকের ১১ ডিজিটের মোবাইল (01XXXXXXXXX) *"
                            value={consentGuardianPhone}
                            onChange={(e) => setConsentGuardianPhone(e.target.value)}
                            className="px-3 py-2 bg-white border border-amber-300 rounded-lg font-mono"
                          />
                        </div>
                        <label className="flex items-start gap-2 font-semibold text-amber-950 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={consentAccepted}
                            onChange={(e) => setConsentAccepted(e.target.checked)}
                            className="mt-0.5"
                          />
                          <span>
                            আমি নিশ্চিত করছি যে এই টিউশন অনুরোধটি আমার অভিভাবকের জ্ঞাতসারে ও পূর্ণ সম্মতিতে তৈরি করা হচ্ছে এবং শর্টলিস্টের পর কেবল অভিভাবকের নম্বরেই যোগাযোগ করা হবে।
                          </span>
                        </label>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="md:col-span-2 space-y-1">
                        <label className="font-bold text-slate-700">সার্কুলার শিরোনাম *</label>
                        <input
                          type="text"
                          required
                          placeholder="যেমন: ৮ম শ্রেণির গণিত ও বিজ্ঞানের জন্য অভিজ্ঞ হোম টিউটর প্রয়োজন"
                          value={postTitle}
                          onChange={(e) => setPostTitle(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="font-bold text-slate-700">শ্রেণি (Class 1–11) *</label>
                        <select
                          value={postClass}
                          onChange={(e) => setPostClass(e.target.value as TutorClassGrade)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                        >
                          {TUTOR_CLASS_OPTIONS.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.bnLabel}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="font-bold text-slate-700">মাধ্যম (Curriculum) *</label>
                        <select
                          value={postCurriculum}
                          onChange={(e) => setPostCurriculum(e.target.value as TutorCurriculum)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                        >
                          {TUTOR_CURRICULUM_OPTIONS.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.bnLabel}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Nationwide Geo */}
                      <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <select
                          value={postDivision}
                          onChange={(e) => {
                            const div = e.target.value;
                            setPostDivision(div);
                            const dist = getDistrictsForDivision(div)[0]?.district || '';
                            setPostDistrict(dist);
                            setPostUpazila(getUpazilasForDistrict(div, dist)[0] || '');
                          }}
                          className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                        >
                          {BANGLADESH_DIVISIONS.map((d) => (
                            <option key={d.division} value={d.division}>
                              {d.bnLabel}
                            </option>
                          ))}
                        </select>
                        <select
                          value={postDistrict}
                          onChange={(e) => {
                            const dist = e.target.value;
                            setPostDistrict(dist);
                            setPostUpazila(getUpazilasForDistrict(postDivision, dist)[0] || '');
                          }}
                          className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                        >
                          {getDistrictsForDivision(postDivision).map((dist) => (
                            <option key={dist.district} value={dist.district}>
                              {dist.bnLabel}
                            </option>
                          ))}
                        </select>
                        <select
                          value={postUpazila}
                          onChange={(e) => setPostUpazila(e.target.value)}
                          className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                        >
                          {getUpazilasForDistrict(postDivision, postDistrict).map((up) => (
                            <option key={up} value={up}>
                              {up}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="নির্দিষ্ট এলাকা (যেমন: জলেশ্বরীতলা)"
                          value={postLocalArea}
                          onChange={(e) => setPostLocalArea(e.target.value)}
                          className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="font-bold text-slate-700">বিষয়সমূহ (কমা দিয়ে)</label>
                        <input
                          type="text"
                          value={postSubjectsText}
                          onChange={(e) => setPostSubjectsText(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">পদ্ধতি</label>
                          <select
                            value={postMode}
                            onChange={(e) => setPostMode(e.target.value as TutorMode)}
                            className="w-full px-2.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                          >
                            <option value="Home">হোম</option>
                            <option value="Online">অনলাইন</option>
                            <option value="Both">উভয়</option>
                          </select>
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">দিন/সপ্তাহ</label>
                          <input
                            type="number"
                            min={1}
                            max={7}
                            value={postDays}
                            onChange={(e) => setPostDays(e.target.value)}
                            className="w-full px-2.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">সম্মানী (৳)</label>
                          <input
                            type="number"
                            min={500}
                            value={postSalary}
                            onChange={(e) => setPostSalary(e.target.value)}
                            className="w-full px-2.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl tabular-nums"
                          />
                        </div>
                      </div>

                      {!isMinorStudent && (
                        <div className="space-y-1">
                          <label className="font-bold text-slate-700">অভিভাবক যোগাযোগ নম্বর</label>
                          <input
                            type="text"
                            value={postPhone}
                            onChange={(e) => setPostPhone(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                          />
                        </div>
                      )}

                      <div className="space-y-1">
                        <label className="font-bold text-slate-700">পছন্দের টিউটর</label>
                        <select
                          value={postPreferredGender}
                          onChange={(e) => setPostPreferredGender(e.target.value as 'Any' | 'Male' | 'Female')}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                        >
                          <option value="Any">যেকোনো</option>
                          <option value="Female">মহিলা অগ্রাধিকার</option>
                          <option value="Male">পুরুষ অগ্রাধিকার</option>
                        </select>
                      </div>

                      <div className="md:col-span-2">
                        <textarea
                          rows={3}
                          placeholder="বিস্তারিত চাহিদা ও সময়সূচি লিখুন..."
                          value={postRequirements}
                          onChange={(e) => setPostRequirements(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={postBusy}
                      className="px-6 py-3 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer"
                    >
                      {postBusy ? 'প্রকাশ হচ্ছে...' : 'টিউশন সার্কুলার প্রকাশ করুন'}
                    </button>
                  </form>
                )}

                {/* TAB: APPLICATIONS & DEMO FLOW */}
                {dashTab === 'applications' && dashboard && (
                  <div className="space-y-5">
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                      <h3 className="text-sm font-black text-blue-950">
                        আমার পোস্টে প্রাপ্ত আবেদনসমূহ ({dashboard.incomingApplications.length})
                      </h3>
                      {dashboard.incomingApplications.length === 0 ? (
                        <p className="text-xs text-slate-500">এখনো কোনো আবেদন আসেনি।</p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {dashboard.incomingApplications.map((app) => (
                            <div key={app.id} className="py-4 space-y-2 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="font-bold text-blue-950 text-sm">{app.tutorName}</span>
                                  <span className="text-slate-500">
                                    {' '}· {app.tutorQualification} · প্রস্তাবিত ৳{app.proposedSalaryBdt.toLocaleString('bn-BD')}
                                  </span>
                                </div>
                                <span className="font-bold text-blue-800">{APP_STATUS_LABELS[app.status]}</span>
                              </div>
                              <p className="text-slate-600">{app.coverNote}</p>
                              <div className="text-[11px] text-slate-500 font-mono">
                                টিউটরের নম্বর: {app.tutorPhone}
                              </div>
                              <div className="flex flex-wrap gap-2 pt-1">
                                {app.status === 'applied' && (
                                  <button
                                    type="button"
                                    onClick={() => void handleAppDecision(app.id, 'shortlisted')}
                                    className="px-3 py-1.5 bg-blue-950 text-white font-bold rounded-lg cursor-pointer"
                                  >
                                    শর্টলিস্ট (নম্বর দেখুন)
                                  </button>
                                )}
                                {(app.status === 'applied' || app.status === 'shortlisted') && (
                                  <button
                                    type="button"
                                    onClick={() => void handleAppDecision(app.id, 'demo_scheduled')}
                                    className="px-3 py-1.5 bg-orange-600 text-white font-bold rounded-lg cursor-pointer"
                                  >
                                    ডেমো নির্ধারণ করুন
                                  </button>
                                )}
                                {app.status !== 'hired' && app.status !== 'declined' && (
                                  <button
                                    type="button"
                                    onClick={() => void handleAppDecision(app.id, 'hired')}
                                    className="px-3 py-1.5 bg-emerald-600 text-white font-bold rounded-lg cursor-pointer"
                                  >
                                    হায়ার নিশ্চিত করুন
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                      <h3 className="text-sm font-black text-blue-950">
                        টিউটর হিসেবে আমার আবেদনসমূহ ({dashboard.myApplications.length})
                      </h3>
                      {dashboard.myApplications.length === 0 ? (
                        <p className="text-xs text-slate-500">আপনি এখনো কোনো সার্কুলারে আবেদন করেননি।</p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {dashboard.myApplications.map((app) => (
                            <div key={app.id} className="py-3.5 space-y-1.5 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-blue-950">{app.postTitle}</span>
                                <span className="font-bold text-orange-700">{APP_STATUS_LABELS[app.status]}</span>
                              </div>
                              <div className="text-[11px] text-slate-600 font-mono">
                                অভিভাবক যোগাযোগ: {app.guardianPhone}
                                {app.demoDateTime ? ` · ডেমো: ${app.demoDateTime}` : ''}
                              </div>
                              {app.status === 'applied' && (
                                <button
                                  type="button"
                                  onClick={() => void handleAppDecision(app.id, 'withdrawn')}
                                  className="px-3 py-1 bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 rounded-lg font-bold cursor-pointer"
                                >
                                  আবেদন প্রত্যাহার
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB: PAYMENTS & HONEST VERIFICATION GATE (NO UNAUTHORIZED HARDCODED NUMBER!) */}
                {dashTab === 'payments' && dashboard && payConf && (
                  <div className="space-y-5">
                    {!payConf.channelAuthorized ? (
                      <div className="bg-white border border-amber-300 rounded-2xl p-6 space-y-3">
                        <div className="flex items-center gap-2 text-amber-900 font-black text-sm">
                          <Lock className="w-5 h-5" />
                          <span>পেমেন্ট চ্যানেল মাস্টার অ্যাডমিন কর্তৃক অনুমোদনের অপেক্ষায়</span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          প্রাতিষ্ঠানিক মালিকানা ও গেটওয়ে নীতিমালা যাচাই চূড়ান্ত না হওয়া পর্যন্ত টিউটর কানেক্টে কোনো অর্থ গ্রহণ বা বিকাশ নম্বর সক্রিয় করা হয়নি। বর্তমানে বেসিক প্রোফাইল এবং Class 1–11 টিউশন সার্কুলার <strong>সম্পূর্ণ বিনামূল্যে</strong> সচল রয়েছে।
                        </p>
                        <div className="text-[11px] text-slate-500 border-t border-slate-100 pt-2">
                          রিফান্ড ও যাচাই নীতি: {payConf.refundPolicyBn}
                        </div>
                      </div>
                    ) : (
                      <form
                        onSubmit={handleSubmitPayment}
                        className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 text-xs"
                      >
                        <div className="space-y-1">
                          <h3 className="text-sm font-black text-blue-950 flex items-center gap-2">
                            <CreditCard className="w-4 h-4 text-orange-600" />
                            <span>অনুমোদিত চ্যানেল ({payConf.channelProviderLabel}: {payConf.channelAccountNumber})</span>
                          </h3>
                          <p className="text-slate-600">
                            যাচাই নীতি: ট্রানজেকশন আইডি (TrxID) জমা দিলে তা <strong>Pending Verification</strong> হিসেবে থাকবে; মাস্টার সুপার অ্যাডমিন ম্যানুয়ালি যাচাই ও অনুমোদন না করা পর্যন্ত পেমেন্ট সফল হিসেবে গণ্য হবে না।
                          </p>
                          <p className="text-[11px] text-slate-500">
                            রিফান্ড নীতি: {payConf.refundPolicyBn}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <select
                            value={payCategory}
                            onChange={(e) => {
                              const cat = e.target.value as FeeCategory;
                              setPayCategory(cat);
                              setPayAmount(
                                String(
                                  cat === 'tutor_verification'
                                    ? payConf.verificationFeeBdt
                                    : payConf.featuredPostFeeBdt
                                )
                              );
                            }}
                            className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                          >
                            <option value="tutor_verification">
                              টিউটর ভেরিফিকেশন রিভিউ ফি (৳{payConf.verificationFeeBdt})
                            </option>
                            <option value="featured_post">
                              ফিচারড টিউশন সার্কুলার ফি (৳{payConf.featuredPostFeeBdt})
                            </option>
                          </select>
                          <input
                            type="number"
                            min={1}
                            value={payAmount}
                            onChange={(e) => setPayAmount(e.target.value)}
                            placeholder="পরিমাণ (BDT)"
                            className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono tabular-nums"
                          />
                          <input
                            type="text"
                            required
                            placeholder="প্রেরকের নম্বর / রেফারেন্স"
                            value={paySenderRef}
                            onChange={(e) => setPaySenderRef(e.target.value)}
                            className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                          />
                          <input
                            type="text"
                            required
                            placeholder="ট্রানজেকশন আইডি (TrxID)"
                            value={payTrxId}
                            onChange={(e) => setPayTrxId(e.target.value)}
                            className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase"
                          />
                        </div>

                        <label className="flex items-start gap-2 font-semibold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={payRefundAccepted}
                            onChange={(e) => setPayRefundAccepted(e.target.checked)}
                            className="mt-0.5"
                          />
                          <span>
                            আমি রিফান্ড নীতি এবং ম্যানুয়াল ভেরিফিকেশন প্রক্রিয়া পড়ে সম্মতি দিচ্ছি।
                          </span>
                        </label>

                        <button
                          type="submit"
                          disabled={payBusy}
                          className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl cursor-pointer"
                        >
                          {payBusy ? 'জমা হচ্ছে...' : 'যাচাইয়ের জন্য TrxID জমা দিন'}
                        </button>
                      </form>
                    )}

                    {/* Payment Claims History */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
                      <h4 className="text-sm font-black text-blue-950">পেমেন্ট ভেরিফিকেশন ইতিহাস</h4>
                      {dashboard.myPayments.length === 0 ? (
                        <p className="text-xs text-slate-500">কোনো পেমেন্ট আবেদন জমা দেওয়া হয়নি।</p>
                      ) : (
                        <div className="divide-y divide-slate-100 text-xs">
                          {dashboard.myPayments.map((pay) => (
                            <div key={pay.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="font-bold text-slate-900">{pay.targetTitle}</div>
                                <div className="font-mono text-[11px] text-slate-500">
                                  TrxID: {pay.transactionId || '—'} · ৳{pay.amountBdt.toLocaleString('bn-BD')}
                                </div>
                              </div>
                              <span className="font-bold text-blue-900">
                                {PAYMENT_STATUS_LABELS[pay.status] || pay.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB: SCOPED MODERATION CONSOLE (section_admin_tutor / super_admin / master_super_admin) */}
                {dashTab === 'moderation' && caps?.canModeratePosts && (
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                    <div className="space-y-1">
                      <h3 className="text-sm font-black text-blue-950">
                        টিউটর কানেক্ট পোস্ট মডারেশন (সীমিত সেকশন অ্যাডমিন স্কোপ)
                      </h3>
                      <p className="text-xs text-slate-500">
                        আপনি সন্দেহজনক বা নীতিমালা বহির্ভূত টিউশন সার্কুলার বন্ধ বা অপসারণ করতে পারবেন। আর্থিক কনফিগ ও সিস্টেম সিক্রেট কেবল `/master-root`-এ সংরক্ষিত।
                      </p>
                    </div>
                    <div className="divide-y divide-slate-100 text-xs">
                      {modPosts.map((p) => (
                        <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="font-bold text-slate-900">{p.title}</div>
                            <div className="text-slate-500">
                              {getTutorClassLabelBn(p.classGrade)} · {getTutorCurriculumLabelBn(p.curriculum)} · {p.area} · {p.status}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            {p.status !== 'moderated_removed' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void tutorApi
                                    .moderatePost(p.id, { status: 'moderated_removed' })
                                    .then(loadDashboard)
                                }
                                className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 font-bold rounded-lg cursor-pointer"
                              >
                                অপসারণ
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>
    );
  }

  // PUBLIC MARKETPLACE (/tutorconnect)
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {renderStandaloneHeader()}
      <div className="py-8 sm:py-10 flex-1">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Focused Single-Anchor Header Card */}
        <section className="bg-blue-950 text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border border-blue-900">
          <div className="space-y-2 max-w-3xl">
            <div className="text-xs font-bold text-orange-400">
              যোগ বিয়োগ টিউটর কানেক্ট · ১ম–১১শ শ্রেণি · ৮ বিভাগ ও ৬৪ জেলা · ৪ মাধ্যম
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              যোগ্য প্রাইভেট টিউটর খুঁজুন কিংবা আপনার টিউশন সার্কুলার দিন
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
              বাংলা মাধ্যম (NCTB), ইংলিশ ভার্সন, ইংলিশ মিডিয়াম এবং মাদ্রাসার ১ম থেকে একাদশ শ্রেণির টিউটর অনুসন্ধান করুন। অভিভাবকের অনুমতি ও নম্বর-সুরক্ষাসহ নিরাপদ টিউশন ম্যাচিং।
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onSelectPage('tutorconnect-dashboard')}
              className="px-5 py-3 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Briefcase className="w-4 h-4" />
              <span>টিউটর কানেক্ট ড্যাশবোর্ড</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!currentUser) {
                  onRequireAuth('লগইন করুন', 'login');
                } else {
                  setDashTab('post_tuition');
                  onSelectPage('tutorconnect-dashboard');
                }
              }}
              className="px-5 py-3 bg-white text-blue-950 hover:bg-blue-50 text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4 text-orange-600" />
              <span>টিউশন সার্কুলার পোস্ট</span>
            </button>
          </div>
        </section>

        {actionBanner && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionBanner}</span>
          </div>
        )}
        {publicError && (
          <div className="p-3.5 bg-red-50 border border-red-300 rounded-xl text-xs text-red-900 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{publicError}</span>
          </div>
        )}

        {/* Segmented Directory Tabs + Cascading BD Geo / Class 1-11 / 4 Curriculum Filters */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex bg-slate-100 p-1 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setPublicTab('tutors')}
                className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 tabular-nums ${
                  publicTab === 'tutors' ? 'bg-blue-950 text-white' : 'text-slate-700 hover:text-blue-950'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>টিউটর ডিরেক্টরি ({tutors.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setPublicTab('posts')}
                className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 tabular-nums ${
                  publicTab === 'posts' ? 'bg-blue-950 text-white' : 'text-slate-700 hover:text-blue-950'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>টিউশন সার্কুলার ({posts.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadPublic()}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${publicLoading ? 'animate-spin' : ''}`} />
              <span>রিফ্রেশ</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="নাম, বিষয়, এলাকা বা প্রতিষ্ঠান..."
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <select
              value={filterDivision}
              onChange={(e) => {
                setFilterDivision(e.target.value);
                setFilterDistrict('');
                setFilterUpazila('');
              }}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium"
            >
              <option value="">সকল বিভাগ (৮টি)</option>
              {BANGLADESH_DIVISIONS.map((d) => (
                <option key={d.division} value={d.division}>
                  {d.bnLabel}
                </option>
              ))}
            </select>

            <select
              value={filterDistrict}
              onChange={(e) => {
                setFilterDistrict(e.target.value);
                setFilterUpazila('');
              }}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium"
            >
              <option value="">সকল জেলা (৬৪টি)</option>
              {(filterDivision
                ? getDistrictsForDivision(filterDivision)
                : BANGLADESH_DIVISIONS.flatMap((d) => d.districts)
              ).map((dist) => (
                <option key={dist.district} value={dist.district}>
                  {dist.bnLabel}
                </option>
              ))}
            </select>

            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium"
            >
              <option value="">সকল শ্রেণি (Class 1–11)</option>
              {TUTOR_CLASS_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.bnLabel}
                </option>
              ))}
            </select>

            <select
              value={filterCurriculum}
              onChange={(e) => setFilterCurriculum(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium"
            >
              <option value="">সকল মাধ্যম (৪টি)</option>
              {TUTOR_CURRICULUM_OPTIONS.map((cur) => (
                <option key={cur.value} value={cur.value}>
                  {cur.bnLabel}
                </option>
              ))}
            </select>

            <select
              value={filterMode}
              onChange={(e) => setFilterMode(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium"
            >
              <option value="">হোম ও অনলাইন উভয়</option>
              <option value="Home">শুধু হোম টিউশন</option>
              <option value="Online">শুধু অনলাইন</option>
            </select>

            {publicTab === 'tutors' && (
              <label className="flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(e) => setVerifiedOnly(e.target.checked)}
                />
                <span>শুধু ভেরিফায়েড টিউটর</span>
              </label>
            )}
          </div>
        </section>

        {/* Tutors List */}
        {publicTab === 'tutors' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {tutors.length === 0 ? (
              <div className="md:col-span-2 bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
                নির্বাচিত ফিল্টারে কোনো টিউটর পাওয়া যায়নি।
              </div>
            ) : (
              tutors.map((t) => (
                <article
                  key={t.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-black text-blue-950 flex items-center gap-1.5">
                          <span>{t.fullName}</span>
                          {t.verificationLevel === 'verified' && (
                            <BadgeCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                        </h3>
                        <p className="text-xs font-semibold text-slate-600">{t.headline}</p>
                      </div>
                      <span className="text-xs font-black text-blue-950 tabular-nums whitespace-nowrap">
                        ৳{t.monthlyRateMin.toLocaleString('bn-BD')}–{t.monthlyRateMax.toLocaleString('bn-BD')}
                      </span>
                    </div>

                    {/* Zero-pill typographic metadata separator */}
                    <div className="text-xs text-slate-500">
                      {MODE_LABELS[t.mode]} · {t.curriculums.map(getTutorCurriculumLabelBn).join(' / ')} ·{' '}
                      {getDistrictBnLabel(t.location?.division || '', t.location?.district || '')}
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed">{t.bio}</p>

                    <div className="text-xs text-slate-600 space-y-0.5 pt-1">
                      <div>
                        <span className="font-bold text-slate-800">বিষয়:</span> {t.subjects.join(', ')}
                      </div>
                      <div>
                        <span className="font-bold text-slate-800">শ্রেণি:</span> {t.classes.join(', ')}
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{formatTutorLocation(t.location)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-mono">
                      <Phone className="w-3 h-3 inline mr-1" />
                      {t.contactPhone || t.contactPhoneMasked}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPublicTab('posts');
                        setActionBanner('নিরাপত্তার স্বার্থে শর্টলিস্ট বা ডেমো নির্ধারণের পর ফোন নম্বর স্বয়ংক্রিয়ভাবে উন্মুক্ত হয়।');
                      }}
                      className="font-bold text-orange-700 hover:underline cursor-pointer"
                    >
                      টিউশন সার্কুলারের মাধ্যমে আমন্ত্রণ করুন
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        )}

        {/* Tuition Posts Board */}
        {publicTab === 'posts' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {posts.length === 0 ? (
              <div className="md:col-span-2 bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
                কোনো সক্রিয় টিউশন সার্কুলার পাওয়া যায়নি।
              </div>
            ) : (
              posts.map((p) => (
                <article
                  key={p.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold text-orange-700">
                          {getTutorClassLabelBn(p.classGrade)} · {getTutorCurriculumLabelBn(p.curriculum)}
                          {p.featuredStatus === 'active' ? ' · অগ্রাধিকার সার্কুলার' : ''}
                        </div>
                        <h3 className="text-base font-black text-blue-950 mt-0.5">{p.title}</h3>
                      </div>
                      <div className="text-sm font-black text-emerald-700 tabular-nums whitespace-nowrap">
                        ৳{p.salaryBdt.toLocaleString('bn-BD')}/মাস
                      </div>
                    </div>

                    <div className="text-xs text-slate-500">
                      {MODE_LABELS[p.mode]} · সপ্তাহে {p.daysPerWeek} দিন · {p.area}
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed">{p.requirements}</p>

                    <div className="text-xs text-slate-600">
                      <span className="font-bold">বিষয়:</span> {p.subjects.join(', ')}
                      {p.isMinorStudentPost && (
                        <span className="text-blue-800 font-semibold"> · অভিভাবকের তত্ত্বাবধানে অনুমোদিত</span>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-3 flex items-center justify-between gap-3 text-xs">
                    <span className="text-slate-500 tabular-nums">
                      আবেদনকারী: {p.applicantCount} জন · যোগাযোগ: {p.contactPhone || p.contactPhoneMasked}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleOpenApplyModal(p)}
                      className="px-4 py-2 bg-blue-950 hover:bg-blue-900 text-white font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>আবেদন করুন</span>
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        )}
      </div>
      </div>

      {/* Apply Modal */}
      {applyTargetPost && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleApplySubmit}
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 text-xs"
          >
            <div className="space-y-1">
              <h3 className="text-sm font-black text-blue-950">টিউশনে আবেদন জমা দিন</h3>
              <p className="text-slate-600">{applyTargetPost.title}</p>
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">প্রস্তাবিত মাসিক সম্মানী (৳)</label>
              <input
                type="number"
                min={500}
                required
                value={applySalary}
                onChange={(e) => setApplySalary(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">আপনার অভিজ্ঞতা ও পাঠদান কৌশল *</label>
              <textarea
                rows={4}
                required
                placeholder="কমপক্ষে ৮ অক্ষরে আপনার যোগ্যতা লিখুন..."
                value={applyCoverNote}
                onChange={(e) => setApplyCoverNote(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApplyTargetPost(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={applyBusy}
                className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl cursor-pointer inline-flex items-center gap-1"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>{applyBusy ? 'জমা হচ্ছে...' : 'আবেদন নিশ্চিত করুন'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
