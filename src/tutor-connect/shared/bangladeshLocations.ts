export interface DistrictLocationNode {
  district: string;
  bnLabel: string;
  upazilas: string[];
}

export interface DivisionLocationNode {
  division: string;
  bnLabel: string;
  districts: DistrictLocationNode[];
}

export const BANGLADESH_DIVISIONS: DivisionLocationNode[] = [
  {
    division: 'Dhaka',
    bnLabel: 'ঢাকা বিভাগ',
    districts: [
      {
        district: 'Dhaka',
        bnLabel: 'ঢাকা',
        upazilas: ['ধানমন্ডি', 'মিরপুর', 'উত্তরা', 'গুলশান', 'বনানী', 'মোহাম্মদপুর', 'মতিঝিল', 'বাড্ডা', 'রামপুরা', 'খিলগাঁও', 'সাভার', 'কেরানীগঞ্জ', 'ধামরাই', 'দোহার', 'নবাবগঞ্জ'],
      },
      { district: 'Gazipur', bnLabel: 'গাজীপুর', upazilas: ['গাজীপুর সদর', 'টঙ্গী', 'কালিয়াকৈর', 'কাপাসিয়া', 'কালীগঞ্জ', 'শ্রীপুর'] },
      { district: 'Narayanganj', bnLabel: 'নারায়ণগঞ্জ', upazilas: ['নারায়ণগঞ্জ সদর', 'ফতুল্লা', 'সিদ্ধিরগঞ্জ', 'বন্দর', 'রূপগঞ্জ', 'সোনারগাঁও', 'আড়াইহাজার'] },
      { district: 'Narsingdi', bnLabel: 'নরসিংদী', upazilas: ['নরসিংদী সদর', 'পলাশ', 'শিবপুর', 'মনোহরদী', 'বেলাবো', 'রায়পুরা'] },
      { district: 'Tangail', bnLabel: 'টাঙ্গাইল', upazilas: ['টাঙ্গাইল সদর', 'মির্জাপুর', 'সখিপুর', 'কালিহাতী', 'ঘাটাইল', 'মধুপুর', 'ভূঞাপুর', 'গোপালপুর'] },
      { district: 'Manikganj', bnLabel: 'মানিকগঞ্জ', upazilas: ['মানিকগঞ্জ সদর', 'সিংগাইর', 'সাটুরিয়া', 'শিবালয়', 'ঘিওর', 'হরিরামপুর', 'দৌলতপুর'] },
      { district: 'Munshiganj', bnLabel: 'মুন্সীগঞ্জ', upazilas: ['মুন্সীগঞ্জ সদর', 'টঙ্গীবাড়ী', 'শ্রীনগর', 'সিরাজদিখান', 'লৌহজং', 'গজারিয়া'] },
      { district: 'Kishoreganj', bnLabel: 'কিশোরগঞ্জ', upazilas: ['কিশোরগঞ্জ সদর', 'ভৈরব', 'বাজিতপুর', 'করিমগঞ্জ', 'পাকুন্দিয়া', 'কটিয়াদী', 'তাড়াইল'] },
      { district: 'Faridpur', bnLabel: 'ফরিদপুর', upazilas: ['ফরিদপুর সদর', 'ভাঙ্গা', 'বোয়ালমারী', 'আলফাডাঙ্গা', 'মধুখালী', 'নগরকান্দা', 'সদরপুর'] },
      { district: 'Gopalganj', bnLabel: 'গোপালগঞ্জ', upazilas: ['গোপালগঞ্জ সদর', 'টুঙ্গিপাড়া', 'কোটালীপাড়া', 'মুকসুদপুর', 'কাশিয়ানী'] },
      { district: 'Madaripur', bnLabel: 'মাদারীপুর', upazilas: ['মাদারীপুর সদর', 'শিবচর', 'কালকিনি', 'রাজৈর', 'ডাসার'] },
      { district: 'Rajbari', bnLabel: 'রাজবাড়ী', upazilas: ['রাজবাড়ী সদর', 'পাংশা', 'গোয়ালন্দ', 'বালিয়াকান্দি', 'কালুখালী'] },
      { district: 'Shariatpur', bnLabel: 'শরীয়তপুর', upazilas: ['শরীয়তপুর সদর', 'জাজিরা', 'নড়িয়া', 'ভেদরগঞ্জ', 'ডামুড্যা', 'গোসাইরহাট'] },
    ],
  },
  {
    division: 'Chattogram',
    bnLabel: 'চট্টগ্রাম বিভাগ',
    districts: [
      {
        district: 'Chattogram',
        bnLabel: 'চট্টগ্রাম',
        upazilas: ['কোতোয়ালী', 'পাঁচলাইশ', 'হালিশহর', 'পাহাড়তলী', 'আগ্রাবাদ / ডবলমুরিং', 'বায়েজিদ', 'চান্দগাঁও', 'পটিয়া', 'হাটহাজারী', 'সীতাকুণ্ড', 'মিরসরাই', 'আনোয়ারা'],
      },
      { district: "Cox's Bazar", bnLabel: 'কক্সবাজার', upazilas: ['কক্সবাজার সদর', 'চকরিয়া', 'রামু', 'উখিয়া', 'টেকনাফ', 'মহেশখালী', 'পেকুয়া', 'কুতুবদিয়া'] },
      { district: 'Cumilla', bnLabel: 'কুমিল্লা', upazilas: ['কুমিল্লা সদর', 'চৌদ্দগ্রাম', 'দাউদকান্দি', 'লাকসাম', 'দেবিদ্বার', 'বুড়িচং', 'মুরাদনগর', 'চান্দিনা'] },
      { district: 'Brahmanbaria', bnLabel: 'ব্রাহ্মণবাড়িয়া', upazilas: ['ব্রাহ্মণবাড়িয়া সদর', 'আশুগঞ্জ', 'কসবা', 'নবীনগর', 'সরাইল', 'বাঞ্ছারামপুর'] },
      { district: 'Chandpur', bnLabel: 'চাঁদপুর', upazilas: ['চাঁদপুর সদর', 'হাজীগঞ্জ', 'মতলব উত্তর', 'মতলব দক্ষিণ', 'ফরিদগঞ্জ', 'কচুয়া', 'শাহরাস্তি'] },
      { district: 'Feni', bnLabel: 'ফেনী', upazilas: ['ফেনী সদর', 'ছাগলনাইয়া', 'দাগনভূঞা', 'সোনাগাজী', 'পরশুরাম', 'ফুলগাজী'] },
      { district: 'Noakhali', bnLabel: 'নোয়াখালী', upazilas: ['নোয়াখালী সদর (মাইজদী)', 'বেগমগঞ্জ', 'চাটখিল', 'কোম্পানীগঞ্জ', 'সেনবাগ', 'হাতিয়া', 'সুবর্ণচর'] },
      { district: 'Lakshmipur', bnLabel: 'লক্ষ্মীপুর', upazilas: ['লক্ষ্মীপুর সদর', 'রায়পুর', 'রামগঞ্জ', 'রামগতি', 'কমলনগর'] },
      { district: 'Rangamati', bnLabel: 'রাঙ্গামাটি', upazilas: ['রাঙ্গামাটি সদর', 'কাপ্তাই', 'বাঘাইছড়ি', 'লংগদু', 'নানিয়ারচর', 'রাজস্থলী'] },
      { district: 'Khagrachhari', bnLabel: 'খাগড়াছড়ি', upazilas: ['খাগড়াছড়ি সদর', 'দীঘিনালা', 'পানছড়ি', 'মাটিরাঙ্গা', 'রামগড়', 'মানিকছড়ি'] },
      { district: 'Bandarban', bnLabel: 'বান্দরবান', upazilas: ['বান্দরবান সদর', 'লামা', 'থানচি', 'রুমা', 'রোয়াংছড়ি', 'আলীকদম', 'নাইক্ষ্যংছড়ি'] },
    ],
  },
  {
    division: 'Rajshahi',
    bnLabel: 'রাজশাহী বিভাগ',
    districts: [
      {
        district: 'Bogura',
        bnLabel: 'বগুড়া',
        upazilas: [
          'বগুড়া সদর (জলেশ্বরীতলা/সাতমাথা/কলোনি)',
          'শাজাহানপুর',
          'শেরপুর',
          'শিবগঞ্জ',
          'কাহালু',
          'নন্দীগ্রাম',
          'দুপচাঁচিয়া',
          'আদমদীঘি (সান্তাহার)',
          'গাবতলী',
          'সারিয়াকান্দি',
          'সোনাতলা',
          'ধুনট',
        ],
      },
      { district: 'Rajshahi', bnLabel: 'রাজশাহী', upazilas: ['বোয়ালিয়া / রাজশাহী সদর', 'মতিহার', 'শাহ মখদুম', 'রাজপাড়া', 'পবা', 'গোদাগাড়ী', 'তানোর', 'বাঘা', 'পুঠিয়া', 'চারঘাট'] },
      { district: 'Natore', bnLabel: 'নাটোর', upazilas: ['নাটোর সদর', 'সিংড়া', 'গুরুদাসপুর', 'বড়াইগ্রাম', 'লালপুর', 'বাগাতিপাড়া', 'নলডাঙ্গা'] },
      { district: 'Naogaon', bnLabel: 'নওগাঁ', upazilas: ['নওগাঁ সদর', 'মহাদেবপুর', 'পত্নীতলা', 'রাণীনগর', 'আত্রাই', 'মান্দা', 'বদলগাছী', 'সাপাহার'] },
      { district: 'Chapainawabganj', bnLabel: 'চাঁপাইনবাবগঞ্জ', upazilas: ['চাঁপাইনবাবগঞ্জ সদর', 'শিবগঞ্জ', 'গোমস্তাপুর', 'নাচোল', 'ভোলাহাট'] },
      { district: 'Pabna', bnLabel: 'পাবনা', upazilas: ['পাবনা সদর', 'ঈশ্বরদী', 'বেড়া', 'সাঁথিয়া', 'সুজানগর', 'চাটমোহর', 'ভাঙ্গুড়া', 'ফরিদপুর'] },
      { district: 'Sirajganj', bnLabel: 'সিরাজগঞ্জ', upazilas: ['সিরাজগঞ্জ সদর', 'উল্লাপাড়া', 'শাহজাদপুর', 'বেলকুচি', 'কাজিপুর', 'রায়গঞ্জ', 'তাড়াশ'] },
      { district: 'Joypurhat', bnLabel: 'জয়পুরহাট', upazilas: ['জয়পুরহাট সদর', 'পাঁচবিবি', 'আক্কেলপুর', 'কালাই', 'ক্ষেতলাল'] },
    ],
  },
  {
    division: 'Khulna',
    bnLabel: 'খুলনা বিভাগ',
    districts: [
      { district: 'Khulna', bnLabel: 'খুলনা', upazilas: ['সোনাডাঙ্গা', 'খালিশপুর', 'খুলনা সদর / কোতোয়ালী', 'দৌলতপুর', 'খান জাহান আলী', 'রূপসা', 'ডুমুরিয়া', 'ফুলতলা'] },
      { district: 'Jashore', bnLabel: 'যশোর', upazilas: ['যশোর সদর', 'ঝিকরগাছা', 'শার্শা (বেনাপোল)', 'মনিরামপুর', 'অভয়নগর', 'কেশবপুর', 'চৌগাছা', 'বাঘারপাড়া'] },
      { district: 'Satkhira', bnLabel: 'সাতক্ষীরা', upazilas: ['সাতক্ষীরা সদর', 'তালা', 'কলারোয়া', 'কালিগঞ্জ', 'শ্যামনগর', 'আশাশুনি', 'দেবহাটা'] },
      { district: 'Bagerhat', bnLabel: 'বাগেরহাট', upazilas: ['বাগেরহাট সদর', 'মোংলা', 'ফকিরহাট', 'মোল্লাহাট', 'চিতলমারী', 'রামপাল', 'শরণখোলা'] },
      { district: 'Kushtia', bnLabel: 'কুষ্টিয়া', upazilas: ['কুষ্টিয়া সদর', 'কুমারখালী', 'ভেড়ামারা', 'মিরপুর', 'খোকসা', 'দৌলতপুর'] },
      { district: 'Jhenaidah', bnLabel: 'ঝিনাইদহ', upazilas: ['ঝিনাইদহ সদর', 'শৈলকুপা', 'কালীগঞ্জ', 'কোটচাঁদপুর', 'মহেশপুর', 'হরিণাকুণ্ডু'] },
      { district: 'Magura', bnLabel: 'মাগুরা', upazilas: ['মাগুরা সদর', 'শ্রীপুর', 'শালিখা', 'মহম্মদপুর'] },
      { district: 'Narail', bnLabel: 'নড়াইল', upazilas: ['নড়াইল সদর', 'লোহাগড়া', 'কালিয়া'] },
      { district: 'Chuadanga', bnLabel: 'চুয়াডাঙ্গা', upazilas: ['চুয়াডাঙ্গা সদর', 'আলমডাঙ্গা', 'দামুড়হুদা', 'জীবননগর'] },
      { district: 'Meherpur', bnLabel: 'মেহেরপুর', upazilas: ['মেহেরপুর সদর', 'গাংনী', 'মুজিবনগর'] },
    ],
  },
  {
    division: 'Barishal',
    bnLabel: 'বরিশাল বিভাগ',
    districts: [
      { district: 'Barishal', bnLabel: 'বরিশাল', upazilas: ['বরিশাল সদর / কোতোয়ালী', 'বাকেরগঞ্জ', 'বাবুগঞ্জ', 'উজিরপুর', 'বানারীপাড়া', 'গৌরনদী', 'আগৈলঝাড়া', 'মেহেন্দিগঞ্জ'] },
      { district: 'Patuakhali', bnLabel: 'পটুয়াখালী', upazilas: ['পটুয়াখালী সদর', 'কলাপাড়া', 'গলাচিপা', 'বাউফল', 'দশমিনা', 'মির্জাগঞ্জ', 'দুমকি'] },
      { district: 'Bhola', bnLabel: 'ভোলা', upazilas: ['ভোলা সদর', 'দৌলতখান', 'বোরহানউদ্দিন', 'লালমোহন', 'চরফ্যাশন', 'তজুমদ্দিন', 'মনপুরা'] },
      { district: 'Pirojpur', bnLabel: 'পিরোজপুর', upazilas: ['পিরোজপুর সদর', 'মঠবাড়িয়া', 'ভান্ডারিয়া', 'কাউখালী', 'নেছারাবাদ', 'নাজিরপুর'] },
      { district: 'Jhalokathi', bnLabel: 'ঝালকাঠি', upazilas: ['ঝালকাঠি সদর', 'নলছিটি', 'রাজাপুর', 'কাঁঠালিয়া'] },
      { district: 'Barguna', bnLabel: 'বরগুনা', upazilas: ['বরগুনা সদর', 'আমতলী', 'পাথরঘাটা', 'বেতাগী', 'বামনা', 'তালতলী'] },
    ],
  },
  {
    division: 'Sylhet',
    bnLabel: 'সিলেট বিভাগ',
    districts: [
      { district: 'Sylhet', bnLabel: 'সিলেট', upazilas: ['সিলেট সদর (জিন্দাবাজার/আম্বরখানা)', 'দক্ষিণ সুরমা', 'শাহপরান', 'জালালাবাদ', 'বিয়ানীবাজার', 'গোলাপগঞ্জ', 'বিশ্বনাথ', 'জৈন্তাপুর'] },
      { district: 'Moulvibazar', bnLabel: 'মৌলভীবাজার', upazilas: ['মৌলভীবাজার সদর', 'শ্রীমঙ্গল', 'কমলগঞ্জ', 'কুলাউড়া', 'বড়লেখা', 'রাজনগর', 'জুড়ী'] },
      { district: 'Habiganj', bnLabel: 'হবিগঞ্জ', upazilas: ['হবিগঞ্জ সদর', 'মাধবপুর', 'চুনারুঘাট', 'নবীগঞ্জ', 'বাহুবল', 'বানিয়াচং', 'শায়েস্তাগঞ্জ'] },
      { district: 'Sunamganj', bnLabel: 'সুনামগঞ্জ', upazilas: ['সুনামগঞ্জ সদর', 'ছাতক', 'জগন্নাথপুর', 'দিরাই', 'তাহিরপুর', 'বিশ্বম্ভরপুর', 'ধর্মপাশা'] },
    ],
  },
  {
    division: 'Rangpur',
    bnLabel: 'রংপুর বিভাগ',
    districts: [
      { district: 'Rangpur', bnLabel: 'রংপুর', upazilas: ['রংপুর সদর / সিটি', 'বদরগঞ্জ', 'মিঠাপুকুর', 'পীরগঞ্জ', 'গংগাচড়া', 'কাউনিয়া', 'পীরগাছা', 'তারাগঞ্জ'] },
      { district: 'Dinajpur', bnLabel: 'দিনাজপুর', upazilas: ['দিনাজপুর সদর', 'পার্বতীপুর', 'বীরগঞ্জ', 'ফুলবাড়ী', 'বিরামপুর', 'হাকিমপুর', 'বোচাগঞ্জ', 'চিরিরবন্দর'] },
      { district: 'Kurigram', bnLabel: 'কুড়িগ্রাম', upazilas: ['কুড়িগ্রাম সদর', 'নাগেশ্বরী', 'উলিপুর', 'চিলমারী', 'রাজারহাট', 'ভুরুঙ্গামারী'] },
      { district: 'Gaibandha', bnLabel: 'গাইবান্ধা', upazilas: ['গাইবান্ধা সদর', 'গোবিন্দগঞ্জ', 'পলাশবাড়ী', 'সাদুল্লাপুর', 'সুন্দরগঞ্জ', 'সাঘাটা'] },
      { district: 'Nilphamari', bnLabel: 'নীলফামারী', upazilas: ['নীলফামারী সদর', 'সৈয়দপুর', 'ডোমার', 'ডিমলা', 'জলঢাকা', 'কিশোরগঞ্জ'] },
      { district: 'Lalmonirhat', bnLabel: 'লালমনিরহাট', upazilas: ['লালমনিরহাট সদর', 'পাটগ্রাম', 'হাতীবান্ধা', 'কালীগঞ্জ', 'আদিতমারী'] },
      { district: 'Thakurgaon', bnLabel: 'ঠাকুরগাঁও', upazilas: ['ঠাকুরগাঁও সদর', 'পীরগঞ্জ', 'রানীশংকৈল', 'বালিয়াডাঙ্গী', 'হরিপুর'] },
      { district: 'Panchagarh', bnLabel: 'পঞ্চগড়', upazilas: ['পঞ্চগড় সদর', 'তেঁতুলিয়া', 'বোদা', 'দেবীগঞ্জ', 'আটোয়ারী'] },
    ],
  },
  {
    division: 'Mymensingh',
    bnLabel: 'ময়মনসিংহ বিভাগ',
    districts: [
      { district: 'Mymensingh', bnLabel: 'ময়মনসিংহ', upazilas: ['ময়মনসিংহ সদর', 'ত্রিশাল', 'ভালুকা', 'মুক্তাগাছা', 'ফুলবাড়িয়া', 'গৌরীপুর', 'ঈশ্বরগঞ্জ', 'গফরগাঁও'] },
      { district: 'Jamalpur', bnLabel: 'জামালপুর', upazilas: ['জামালপুর সদর', 'সরিষাবাড়ী', 'মেলান্দহ', 'ইসলামপুর', 'দেওয়ানগঞ্জ', 'মাদারগঞ্জ'] },
      { district: 'Netrokona', bnLabel: 'নেত্রকোণা', upazilas: ['নেত্রকোণা সদর', 'মোহনগঞ্জ', 'কেন্দুয়া', 'দুর্গাপুর', 'পূর্বধলা', 'কলমাকান্দা'] },
      { district: 'Sherpur', bnLabel: 'শেরপুর', upazilas: ['শেরপুর সদর', 'নালিতাবাড়ী', 'নকলা', 'শ্রীবরদী', 'ঝিনাইগাতী'] },
    ],
  },
];

export function isValidDivision(division: string): boolean {
  return BANGLADESH_DIVISIONS.some((d) => d.division === division || d.bnLabel === division);
}

export function normalizeDivision(raw: string): string | null {
  const clean = String(raw || '').trim();
  const hit = BANGLADESH_DIVISIONS.find(
    (d) => d.division.toLowerCase() === clean.toLowerCase() || d.bnLabel === clean
  );
  return hit ? hit.division : null;
}

export function getDistrictsForDivision(division: string): DistrictLocationNode[] {
  const norm = normalizeDivision(division);
  const found = BANGLADESH_DIVISIONS.find((d) => d.division === norm);
  return found ? found.districts : [];
}

export function normalizeDistrictInDivision(division: string, rawDistrict: string): string | null {
  const clean = String(rawDistrict || '').trim();
  const list = getDistrictsForDivision(division);
  const hit = list.find(
    (d) => d.district.toLowerCase() === clean.toLowerCase() || d.bnLabel === clean
  );
  return hit ? hit.district : null;
}

export function getUpazilasForDistrict(division: string, district: string): string[] {
  const list = getDistrictsForDivision(division);
  const hit = list.find((d) => d.district === district || d.bnLabel === district);
  return hit ? hit.upazilas : [];
}

export function getDistrictBnLabel(division: string, district: string): string {
  const list = getDistrictsForDivision(division);
  const hit = list.find((d) => d.district === district || d.bnLabel === district);
  return hit ? hit.bnLabel : district;
}

export function getDivisionBnLabel(division: string): string {
  const hit = BANGLADESH_DIVISIONS.find((d) => d.division === division || d.bnLabel === division);
  return hit ? hit.bnLabel : division;
}

export function formatTutorLocation(loc?: {
  division?: string;
  district?: string;
  upazila?: string;
  localArea?: string;
}): string {
  if (!loc) return 'বাংলাদেশ';
  const parts = [
    loc.localArea?.trim(),
    loc.upazila?.trim(),
    loc.district ? getDistrictBnLabel(loc.division || '', loc.district) : '',
  ].filter(Boolean);
  return parts.join(', ') || 'বাংলাদেশ';
}
