import { DivisionLocationNode } from '../shared/bangladeshLocations';
import {
  ApplicationStatus,
  FeeCategory,
  GuardianConsentRecord,
  TuitionApplication,
  TuitionPost,
  TutorAdminOverview,
  TutorClassGrade,
  TutorCurriculum,
  TutorDashboardPayload,
  TutorLocation,
  TutorMode,
  TutorPaymentChannelConfig,
  TutorPaymentClaim,
  TutorProfile,
  TutorVerificationLevel,
  VerificationDocType,
  VerificationDocumentMeta,
} from '../shared/types';

function getCentralBearerHeaders(): Record<string, string> {
  try {
    const token =
      typeof sessionStorage !== 'undefined'
        ? sessionStorage.getItem('jb_central_token')
        : null;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function tutorRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/tutorconnect/api${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...getCentralBearerHeaders(),
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const tutorApi = {
  getMetaLocations() {
    return tutorRequest<{
      divisions: DivisionLocationNode[];
      classes: { value: TutorClassGrade; bnLabel: string }[];
      curriculums: { value: TutorCurriculum; bnLabel: string }[];
    }>('/meta/locations');
  },

  getTutors(filters?: {
    q?: string;
    mode?: string;
    classGrade?: string;
    curriculum?: string;
    division?: string;
    district?: string;
    upazila?: string;
    verifiedOnly?: boolean;
  }) {
    const sp = new URLSearchParams();
    if (filters?.q) sp.set('q', filters.q);
    if (filters?.mode) sp.set('mode', filters.mode);
    if (filters?.classGrade) sp.set('classGrade', filters.classGrade);
    if (filters?.curriculum) sp.set('curriculum', filters.curriculum);
    if (filters?.division) sp.set('division', filters.division);
    if (filters?.district) sp.set('district', filters.district);
    if (filters?.upazila) sp.set('upazila', filters.upazila);
    if (filters?.verifiedOnly) sp.set('verifiedOnly', 'true');
    const qs = sp.toString();
    return tutorRequest<{ tutors: TutorProfile[] }>(`/tutors${qs ? `?${qs}` : ''}`);
  },

  getPosts(filters?: {
    q?: string;
    mode?: string;
    classGrade?: string;
    curriculum?: string;
    division?: string;
    district?: string;
    upazila?: string;
  }) {
    const sp = new URLSearchParams();
    if (filters?.q) sp.set('q', filters.q);
    if (filters?.mode) sp.set('mode', filters.mode);
    if (filters?.classGrade) sp.set('classGrade', filters.classGrade);
    if (filters?.curriculum) sp.set('curriculum', filters.curriculum);
    if (filters?.division) sp.set('division', filters.division);
    if (filters?.district) sp.set('district', filters.district);
    if (filters?.upazila) sp.set('upazila', filters.upazila);
    const qs = sp.toString();
    return tutorRequest<{ posts: TuitionPost[] }>(`/posts${qs ? `?${qs}` : ''}`);
  },

  getDashboard() {
    return tutorRequest<TutorDashboardPayload>('/dashboard');
  },

  saveTutorProfile(payload: {
    fullName?: string;
    headline: string;
    bio: string;
    institution: string;
    highestQualification: string;
    experienceYears: number;
    subjects: string[];
    classes: TutorClassGrade[];
    curriculums: TutorCurriculum[];
    location: TutorLocation;
    preferredAreas?: string[];
    mode: TutorMode;
    gender: 'Male' | 'Female';
    monthlyRateMin: number;
    monthlyRateMax: number;
    contactPhone?: string;
    isAvailable?: boolean;
  }) {
    return tutorRequest<{ profile: TutorProfile }>('/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  createTuitionPost(payload: {
    title: string;
    classGrade: TutorClassGrade;
    subjects: string[];
    curriculum: TutorCurriculum;
    location: TutorLocation;
    mode: TutorMode;
    daysPerWeek: number;
    salaryBdt: number;
    preferredGender: 'Any' | 'Male' | 'Female';
    requirements: string;
    contactPhone?: string;
    guardianName?: string;
    guardianPhone?: string;
    guardianConsentAccepted?: boolean;
  }) {
    return tutorRequest<{ post: TuitionPost; guardianConsent?: GuardianConsentRecord }>('/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updatePost(postId: string, payload: { status?: TuitionPost['status']; salaryBdt?: number }) {
    return tutorRequest<{ post: TuitionPost }>(`/posts/${postId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  applyToPost(postId: string, payload: { proposedSalaryBdt: number; coverNote: string }) {
    return tutorRequest<{ application: TuitionApplication }>(`/posts/${postId}/apply`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateApplicationStatus(
    appId: string,
    payload: { status: ApplicationStatus; demoDateTime?: string; demoNote?: string }
  ) {
    return tutorRequest<{ application: TuitionApplication }>(`/applications/${appId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  submitVerificationDoc(payload: {
    docType: VerificationDocType;
    maskedReference?: string;
    fileDataUrl?: string;
    originalFilename?: string;
    mimeType?: string;
    purposeJustification?: string;
  }) {
    return tutorRequest<{ document: VerificationDocumentMeta }>('/verification/documents', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  eraseVerificationDoc(docId: string) {
    return tutorRequest<{ ok: boolean; message: string }>(
      `/verification/documents/${encodeURIComponent(docId)}`,
      { method: 'DELETE' }
    );
  },

  eraseMyProfile() {
    return tutorRequest<{ ok: boolean; message: string }>('/profile/erase', {
      method: 'DELETE',
    });
  },

  submitPaymentClaim(payload: {
    feeCategory: FeeCategory;
    targetId: string;
    senderReference: string;
    transactionId: string;
    amountBdt: number;
    refundPolicyAccepted: boolean;
  }) {
    return tutorRequest<{ payment: TutorPaymentClaim }>('/payments/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAdminOverview() {
    return tutorRequest<TutorAdminOverview>('/admin/overview');
  },

  updatePaymentChannelConfig(payload: {
    channelAuthorized: boolean;
    channelProviderLabel: string;
    channelAccountNumber: string;
    verificationFeeBdt: number;
    featuredPostFeeBdt: number;
    placementCommissionPct: number;
    refundPolicyBn: string;
  }) {
    return tutorRequest<{ paymentConfig: TutorPaymentChannelConfig }>('/admin/payment-config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  verifyTutor(tutorId: string, verificationLevel: TutorVerificationLevel, note?: string) {
    return tutorRequest<{ tutor: TutorProfile }>(`/admin/tutors/${tutorId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verificationLevel, note }),
    });
  },

  moderatePost(
    postId: string,
    payload: {
      featuredStatus?: TuitionPost['featuredStatus'];
      status?: TuitionPost['status'];
    }
  ) {
    return tutorRequest<{ post: TuitionPost }>(`/admin/posts/${postId}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  reviewPayment(
    paymentId: string,
    decision: 'approved' | 'rejected' | 'refund_requested' | 'refunded',
    adminNote?: string
  ) {
    return tutorRequest<{ payment: TutorPaymentClaim }>(`/admin/payments/${paymentId}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, adminNote }),
    });
  },

  purgeExpiredDocs() {
    return tutorRequest<{ ok: boolean; purgedCount: number }>('/admin/docs/purge-expired', {
      method: 'POST',
    });
  },
};
