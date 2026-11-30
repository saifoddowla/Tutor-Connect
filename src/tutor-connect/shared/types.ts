import type { UserRole } from '../../types';
import type { TutorClassGrade, TutorCurriculum } from './taxonomy';

export type { TutorClassGrade, TutorCurriculum };

export type TutorMode = 'Home' | 'Online' | 'Both';
export type TutorVerificationLevel = 'basic' | 'pending_docs' | 'verified' | 'rejected';
export type TuitionPostStatus =
  | 'open'
  | 'shortlisting'
  | 'assigned'
  | 'closed'
  | 'moderated_removed';
export type FeaturedPostStatus = 'none' | 'pending_verification' | 'active';
export type ApplicationStatus =
  | 'applied'
  | 'shortlisted'
  | 'demo_scheduled'
  | 'hired'
  | 'declined'
  | 'withdrawn';
export type VerificationDocType =
  | 'institutional_student_id'
  | 'academic_certificate'
  | 'nid_last4_or_redacted';
export type FeeCategory =
  | 'tutor_verification'
  | 'featured_post'
  | 'placement_commission';
export type TutorPaymentStatus =
  | 'pending_verification'
  | 'manual_review_required'
  | 'approved'
  | 'rejected'
  | 'refund_requested'
  | 'refunded';

export interface TutorLocation {
  division: string;
  district: string;
  upazila: string;
  localArea: string;
}

export interface TutorProfile {
  id: string;
  jogbiogUserId: string;
  userRole: UserRole;
  activationSource: 'tutor_role' | 'teacher_opt_in';
  fullName: string;
  headline: string;
  bio: string;
  institution: string;
  highestQualification: string;
  experienceYears: number;
  subjects: string[];
  classes: TutorClassGrade[];
  curriculums: TutorCurriculum[];
  location: TutorLocation;
  preferredAreas: string[];
  mode: TutorMode;
  gender: 'Male' | 'Female';
  monthlyRateMin: number;
  monthlyRateMax: number;
  verificationLevel: TutorVerificationLevel;
  verificationDocId?: string;
  verificationNote?: string;
  isAvailable: boolean;
  rating: number;
  completedTuitions: number;
  contactPhoneMasked?: string;
  contactPhone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GuardianConsentRecord {
  id: string;
  minorStudentUid: string;
  guardianUid?: string;
  guardianName: string;
  guardianPhone: string;
  postId: string;
  consentTextVersion: string;
  consentedAt: string;
  verificationMethod: 'guardian_sso_session' | 'guardian_consent_declaration';
  status: 'active' | 'revoked';
}

export interface TuitionPost {
  id: string;
  creatorUserId: string;
  forStudentUserId?: string;
  isMinorStudentPost: boolean;
  guardianConsentId?: string;
  guardianName: string;
  creatorRole: UserRole;
  title: string;
  classGrade: TutorClassGrade;
  subjects: string[];
  curriculum: TutorCurriculum;
  location: TutorLocation;
  area: string;
  mode: TutorMode;
  daysPerWeek: number;
  salaryBdt: number;
  preferredGender: 'Any' | 'Male' | 'Female';
  requirements: string;
  status: TuitionPostStatus;
  featuredStatus: FeaturedPostStatus;
  featuredExpiresAt?: string;
  applicantCount: number;
  contactPhone?: string;
  contactPhoneMasked?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TuitionApplication {
  id: string;
  tuitionPostId: string;
  postTitle: string;
  tutorProfileId: string;
  tutorUserId: string;
  tutorName: string;
  tutorQualification: string;
  tutorArea: string;
  proposedSalaryBdt: number;
  coverNote: string;
  status: ApplicationStatus;
  demoDateTime?: string;
  demoNote?: string;
  guardianContactUnlocked: boolean;
  tutorContactUnlocked: boolean;
  guardianPhone?: string;
  tutorPhone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VerificationDocumentMeta {
  id: string;
  tutorProfileId: string;
  userId: string;
  docType: VerificationDocType;
  maskedReference?: string;
  originalFilename?: string;
  mimeType?: string;
  sizeBytes?: number;
  hasStoredFile: boolean;
  sha256: string;
  purposeJustification: string;
  status: 'submitted' | 'under_review' | 'approved' | 'rejected' | 'purged';
  reviewReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  retentionExpiresAt?: string;
  purgedAt?: string;
  viewedByAuditIds: string[];
  createdAt: string;
}

export interface TutorPaymentChannelConfig {
  channelAuthorized: boolean;
  channelProviderLabel: string;
  channelAccountNumber: string;
  verificationFeeBdt: number;
  featuredPostFeeBdt: number;
  placementCommissionPct: number;
  refundPolicyBn: string;
  updatedAt: string;
  updatedBy: string;
}

export interface TutorPaymentClaim {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  feeCategory: FeeCategory;
  targetId: string;
  targetTitle: string;
  amountBdt: number;
  channelStatusAtSubmission: 'manual_unverified' | 'gateway_pending';
  senderReference?: string;
  transactionId?: string;
  refundPolicyAccepted: boolean;
  status: TutorPaymentStatus;
  adminNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface TutorAuditEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface TutorCapabilities {
  canManageTutorProfile: boolean;
  canOptInTeacherAsTutor: boolean;
  canApplyToPosts: boolean;
  canCreateTuitionPost: boolean;
  requiresGuardianConsentForPost: boolean;
  canAccessCoachingTeacherPortal: boolean;
  canModeratePosts: boolean;
}

export interface TutorDashboardPayload {
  user: {
    uid: string;
    name: string;
    email: string;
    phone: string;
    role: UserRole;
  };
  capabilities: TutorCapabilities;
  paymentConfig: TutorPaymentChannelConfig;
  myTutorProfile: TutorProfile | null;
  myVerificationDocs: VerificationDocumentMeta[];
  myGuardianConsents: GuardianConsentRecord[];
  myPosts: TuitionPost[];
  incomingApplications: TuitionApplication[];
  myApplications: TuitionApplication[];
  myPayments: TutorPaymentClaim[];
  stats: {
    activePostsCount: number;
    incomingApplicantsCount: number;
    myApplicationsCount: number;
    shortlistedOrDemoCount: number;
    hiredCount: number;
  };
}

export interface TutorAdminOverview {
  metrics: {
    totalTutors: number;
    verifiedTutors: number;
    pendingVerificationTutors: number;
    totalPosts: number;
    openPosts: number;
    totalApplications: number;
    hiredMatches: number;
    pendingPayments: number;
    approvedRevenueBdt: number;
    activeDocsInVault: number;
    minorConsentCount: number;
  };
  paymentConfig: TutorPaymentChannelConfig;
  tutors: TutorProfile[];
  posts: TuitionPost[];
  applications: TuitionApplication[];
  payments: TutorPaymentClaim[];
  verificationDocs: VerificationDocumentMeta[];
  guardianConsents: GuardianConsentRecord[];
  auditLogs: TutorAuditEntry[];
}
