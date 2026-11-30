export const TUTOR_CLASS_GRADES = [
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
] as const;

export type TutorClassGrade = (typeof TUTOR_CLASS_GRADES)[number];

export const TUTOR_CLASS_OPTIONS: { value: TutorClassGrade; bnLabel: string }[] = [
  { value: 'Class 1', bnLabel: '১ম শ্রেণি (Class 1)' },
  { value: 'Class 2', bnLabel: '২য় শ্রেণি (Class 2)' },
  { value: 'Class 3', bnLabel: '৩য় শ্রেণি (Class 3)' },
  { value: 'Class 4', bnLabel: '৪র্থ শ্রেণি (Class 4)' },
  { value: 'Class 5', bnLabel: '৫ম শ্রেণি (Class 5)' },
  { value: 'Class 6', bnLabel: '৬ষ্ঠ শ্রেণি (Class 6)' },
  { value: 'Class 7', bnLabel: '৭ম শ্রেণি (Class 7)' },
  { value: 'Class 8', bnLabel: '৮ম শ্রেণি (Class 8)' },
  { value: 'Class 9', bnLabel: '৯ম শ্রেণি (Class 9)' },
  { value: 'Class 10', bnLabel: '১০ম শ্রেণি / SSC (Class 10)' },
  { value: 'Class 11', bnLabel: 'একাদশ / HSC ১ম বর্ষ (Class 11)' },
];

export const TUTOR_CURRICULUMS = [
  'Bangla Medium (NCTB)',
  'English Version',
  'English Medium',
  'Madrasa',
] as const;

export type TutorCurriculum = (typeof TUTOR_CURRICULUMS)[number];

export const TUTOR_CURRICULUM_OPTIONS: { value: TutorCurriculum; bnLabel: string }[] = [
  { value: 'Bangla Medium (NCTB)', bnLabel: 'বাংলা মাধ্যম (NCTB)' },
  { value: 'English Version', bnLabel: 'ইংলিশ ভার্সন (English Version)' },
  { value: 'English Medium', bnLabel: 'ইংলিশ মিডিয়াম (O-Level / Class 1–11)' },
  { value: 'Madrasa', bnLabel: 'মাদ্রাসা (ইবতেদায়ী–আলিম ১ম বর্ষ)' },
];

const LEGACY_CLASS_MAP: Record<string, TutorClassGrade> = {
  'class one': 'Class 1',
  'class 1': 'Class 1',
  '1': 'Class 1',
  'class two': 'Class 2',
  'class 2': 'Class 2',
  '2': 'Class 2',
  'class three': 'Class 3',
  'class 3': 'Class 3',
  '3': 'Class 3',
  'class four': 'Class 4',
  'class 4': 'Class 4',
  '4': 'Class 4',
  'class five': 'Class 5',
  'class 5': 'Class 5',
  '5': 'Class 5',
  'class six': 'Class 6',
  'class 6': 'Class 6',
  '6': 'Class 6',
  'class seven': 'Class 7',
  'class 7': 'Class 7',
  '7': 'Class 7',
  'class eight': 'Class 8',
  'class 8': 'Class 8',
  '8': 'Class 8',
  'class nine': 'Class 9',
  'class 9': 'Class 9',
  '9': 'Class 9',
  'class ten': 'Class 10',
  'class 10': 'Class 10',
  '10': 'Class 10',
  ssc: 'Class 10',
  'class eleven': 'Class 11',
  'class 11': 'Class 11',
  '11': 'Class 11',
  'hsc 1st year': 'Class 11',
};

const FORBIDDEN_ACADEMIC_REGEX =
  /\b(12|twelve|hsc\s*2|hsc\s*second|university|honours|masters|bachelor|bcs|du|buet|medical\s*admission|engineering\s*admission|ielts|gre|job\s*prep)\b|দ্বাদশ|এইচএসসি\s*২য়|বিশ্ববিদ্যালয়|অনার্স|মাস্টার্স|বিসিএস|ভর্তি\s*যুদ্ধ/i;

export function isForbiddenUpperAcademicInput(raw: string): boolean {
  return FORBIDDEN_ACADEMIC_REGEX.test(String(raw || '').trim());
}

export function normalizeTutorClassGrade(raw: string): TutorClassGrade | null {
  const clean = String(raw || '').trim();
  if (!clean || isForbiddenUpperAcademicInput(clean)) return null;
  const hit = LEGACY_CLASS_MAP[clean.toLowerCase()];
  if (hit) return hit;
  return (TUTOR_CLASS_GRADES as readonly string[]).includes(clean)
    ? (clean as TutorClassGrade)
    : null;
}

export function normalizeTutorCurriculum(raw: string): TutorCurriculum | null {
  const clean = String(raw || '').trim();
  if (!clean) return null;
  if ((TUTOR_CURRICULUMS as readonly string[]).includes(clean)) {
    return clean as TutorCurriculum;
  }
  const lower = clean.toLowerCase();
  if (lower.includes('nctb') || lower.includes('বাংলা')) return 'Bangla Medium (NCTB)';
  if (lower.includes('version') || lower.includes('ভার্সন')) return 'English Version';
  if (lower.includes('english medium') || lower.includes('ইংরেজি মাধ্যম') || lower.includes('o/a')) {
    return 'English Medium';
  }
  if (lower.includes('madrasa') || lower.includes('মাদ্রাসা')) return 'Madrasa';
  return null;
}

export function getTutorClassLabelBn(grade: TutorClassGrade | string): string {
  const hit = TUTOR_CLASS_OPTIONS.find((c) => c.value === grade);
  return hit ? hit.bnLabel : grade;
}

export function getTutorCurriculumLabelBn(cur: TutorCurriculum | string): string {
  const hit = TUTOR_CURRICULUM_OPTIONS.find((c) => c.value === cur);
  return hit ? hit.bnLabel : cur;
}

export const TUTOR_SUBJECT_SUGGESTIONS = [
  'বাংলা',
  'ইংরেজি',
  'গণিত',
  'উচ্চতর গণিত',
  'বিজ্ঞান',
  'পদার্থবিজ্ঞান',
  'রসায়ন',
  'জীববিজ্ঞান',
  'ICT',
  'হিসাববিজ্ঞান',
  'আরবি ও কুরআন',
  'সকল বিষয়',
] as const;

export const DOC_RETENTION_DAYS = 30;
export const MINOR_CONSENT_TEXT_VERSION = 'JB-MINOR-GUARDIAN-CONSENT-v2.0';
