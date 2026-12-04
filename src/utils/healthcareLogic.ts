import type {
  AppSection,
  Appointment,
  CurrencyCode,
  DoctorProfile,
  HospitalRecord,
  MedicalReport,
  MedicineReminder,
  NotificationItem,
  PatientProfile,
  SupportedCountry,
  UILanguage,
  UserAccount,
  UserRole,
} from '../types/healthcare';

/**
 * Returns default currency, symbol, timezone, phone prefix, and emergency number for a supported country.
 */
export function getCountryDefaults(country?: SupportedCountry | string): {
  country: SupportedCountry;
  currency: CurrencyCode;
  symbol: string;
  timezone: string;
  phonePrefix: string;
  emergencyNumber: string;
} {
  if (country === 'Bangladesh') {
    return {
      country: 'Bangladesh',
      currency: 'BDT',
      symbol: '৳',
      timezone: 'Asia/Dhaka',
      phonePrefix: '+880',
      emergencyNumber: '999',
    };
  }
  if (country === 'Canada') {
    return {
      country: 'Canada',
      currency: 'CAD',
      symbol: 'CA$',
      timezone: 'America/Toronto',
      phonePrefix: '+1',
      emergencyNumber: '911',
    };
  }
  return {
    country: 'United States',
    currency: 'USD',
    symbol: '$',
    timezone: 'America/New_York',
    phonePrefix: '+1',
    emergencyNumber: '911',
  };
}

/**
 * Formats consultation fees in country-specific currency (BDT ৳, CAD CA$, or USD $).
 */
export function formatCurrency(
  amount: number,
  currency?: CurrencyCode | string,
  country?: SupportedCountry | string
): string {
  const resolvedCurrency: CurrencyCode =
    currency === 'BDT' || currency === 'CAD' || currency === 'USD'
      ? currency
      : getCountryDefaults(country).currency;

  const numeric = Number.isFinite(amount) ? amount : 0;
  const formattedNumber = numeric.toLocaleString('en-US', {
    maximumFractionDigits: 0,
  });

  if (resolvedCurrency === 'BDT') {
    return `৳${formattedNumber} BDT`;
  }
  if (resolvedCurrency === 'CAD') {
    return `CA$${formattedNumber} CAD`;
  }
  return `$${formattedNumber} USD`;
}

/**
 * Formats a date or current timestamp in the specified IANA timezone (e.g. Asia/Dhaka for Bangladesh).
 */
export function formatTimeInTimezone(
  dateInput?: string | Date,
  timezone: string = 'Asia/Dhaka',
  language: UILanguage = 'en'
): string {
  try {
    const dateObj = dateInput ? new Date(dateInput) : new Date();
    const validDate = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;
    const locale = language === 'bn' ? 'bn-BD' : 'en-US';
    const formatted = new Intl.DateTimeFormat(locale, {
      timeZone: timezone,
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(validDate);
    const tzLabel =
      timezone === 'Asia/Dhaka'
        ? 'BST (Asia/Dhaka, UTC+6)'
        : timezone === 'America/Toronto'
          ? 'ET (America/Toronto)'
          : 'ET (America/New_York)';
    return `${formatted} · ${tzLabel}`;
  } catch {
    return `${new Date().toISOString().slice(0, 16)} · ${timezone}`;
  }
}

/**
 * Validates phone number format for Bangladesh (+880) or USA/Canada (+1).
 */
export function validatePhoneForCountry(
  phone: string,
  country: SupportedCountry
): { valid: boolean; normalized: string; errorEn?: string; errorBn?: string } {
  const trimmed = (phone || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      normalized: '',
      errorEn: 'Contact phone number is required.',
      errorBn: 'যোগাযোগের ফোন নম্বর প্রদান করা আবশ্যক।',
    };
  }

  if (country === 'Bangladesh') {
    const cleaned = trimmed.replace(/[\s\-()]/g, '');
    const bdRegex = /^(\+8801[3-9]\d{8}|8801[3-9]\d{8}|01[3-9]\d{8}|\+880\d{8,11})$/;
    if (!bdRegex.test(cleaned)) {
      return {
        valid: false,
        normalized: trimmed,
        errorEn: 'Please enter a valid Bangladesh phone number starting with +880 (e.g., +880 1712-345678).',
        errorBn: 'অনুগ্রহ করে +880 দিয়ে শুরু হওয়া সঠিক বাংলাদেশি ফোন নম্বর লিখুন (যেমন: +880 1712-345678)।',
      };
    }
    let normalized = cleaned;
    if (normalized.startsWith('01')) {
      normalized = `+88${normalized}`;
    } else if (normalized.startsWith('880')) {
      normalized = `+${normalized}`;
    }
    return { valid: true, normalized };
  }

  // USA / Canada validation
  const cleanedNorthAmerica = trimmed.replace(/[\s\-().]/g, '');
  if (!/^(\+?1)?\d{10}$/.test(cleanedNorthAmerica)) {
    return {
      valid: false,
      normalized: trimmed,
      errorEn: `Please enter a valid ${country} phone number (e.g., +1 555-014-2890).`,
      errorBn: `অনুগ্রহ করে সঠিক ${country} ফোন নম্বর লিখুন (যেমন: +1 555-014-2890)।`,
    };
  }
  return { valid: true, normalized: trimmed };
}

/**
 * Filters doctors by selected country (preventing cross-country mixing unless globalSearch is enabled)
 * and cascading location / specialization / hospital / fee criteria.
 */
export function filterDoctorsByCountryAndCriteria(
  doctors: DoctorProfile[],
  criteria: {
    selectedCountry: SupportedCountry;
    globalSearch?: boolean;
    onlyVerified?: boolean;
    excludeDemoDoctors?: boolean;
    searchQuery?: string;
    specialization?: string;
    division?: string;
    district?: string;
    areaOrPostal?: string;
    hospital?: string;
    maxFee?: number | null;
  }
): DoctorProfile[] {
  const {
    selectedCountry,
    globalSearch = false,
    onlyVerified = true,
    excludeDemoDoctors = false,
    searchQuery = '',
    specialization = 'All',
    division = 'All',
    district = 'All',
    areaOrPostal = '',
    hospital = 'All',
    maxFee = null,
  } = criteria;

  const q = searchQuery.trim().toLowerCase();
  const areaQuery = areaOrPostal.trim().toLowerCase();

  const filtered = doctors.filter((doc) => {
    const docCountry: SupportedCountry = doc.country || 'United States';
    if (onlyVerified && !doc.verified) return false;
    if (excludeDemoDoctors && doc.isDemo) return false;
    if (!globalSearch && docCountry !== selectedCountry) return false;

    if (specialization && specialization !== 'All') {
      const specMatch =
        doc.specialization.toLowerCase() === specialization.toLowerCase() ||
        doc.specialization.toLowerCase().includes(specialization.toLowerCase());
      if (!specMatch) return false;
    }

    if (division && division !== 'All') {
      const divMatch =
        (doc.division || '').toLowerCase() === division.toLowerCase() ||
        doc.location.toLowerCase().includes(division.toLowerCase());
      if (!divMatch) return false;
    }

    if (district && district !== 'All') {
      const distMatch =
        (doc.district || '').toLowerCase() === district.toLowerCase() ||
        doc.location.toLowerCase().includes(district.toLowerCase());
      if (!distMatch) return false;
    }

    if (areaQuery) {
      const areaTarget = `${doc.area || ''} ${doc.postalCode || ''} ${doc.location} ${doc.district || ''} ${doc.division || ''}`.toLowerCase();
      if (!areaTarget.includes(areaQuery)) return false;
    }

    if (hospital && hospital !== 'All') {
      if (!doc.hospital.toLowerCase().includes(hospital.toLowerCase())) return false;
    }

    if (typeof maxFee === 'number' && maxFee > 0) {
      if (doc.consultationFee > maxFee) return false;
    }

    if (q) {
      const searchable = `${doc.fullName} ${doc.specialization} ${doc.qualifications} ${doc.hospital} ${doc.location} ${doc.division || ''} ${doc.district || ''} ${doc.area || ''} ${doc.postalCode || ''} ${doc.bmdcNumber || ''}`.toLowerCase();
      if (!searchable.includes(q)) return false;
    }

    return true;
  });

  // Prioritize selectedCountry first when globalSearch is enabled
  return filtered.sort((a, b) => {
    const aCountry = a.country || 'United States';
    const bCountry = b.country || 'United States';
    if (aCountry === selectedCountry && bCountry !== selectedCountry) return -1;
    if (bCountry === selectedCountry && aCountry !== selectedCountry) return 1;
    return a.fullName.localeCompare(b.fullName);
  });
}

/**
 * Filters hospitals by country and cascading division, district, area/postal code, specialty, emergency availability, and verification source category.
 */
export function filterHospitalsByCountryAndCriteria(
  hospitals: HospitalRecord[],
  criteria: {
    selectedCountry: SupportedCountry;
    globalSearch?: boolean;
    searchQuery?: string;
    division?: string;
    district?: string;
    areaOrPostal?: string;
    specialty?: string;
    emergencyOnly?: boolean;
    sourceCategory?: 'all' | 'verified' | 'pending' | 'demo';
  }
): HospitalRecord[] {
  const {
    selectedCountry,
    globalSearch = false,
    searchQuery = '',
    division = 'All',
    district = 'All',
    areaOrPostal = '',
    specialty = 'All',
    emergencyOnly = false,
    sourceCategory = 'all',
  } = criteria;

  const q = searchQuery.trim().toLowerCase();
  const areaQ = areaOrPostal.trim().toLowerCase();

  return hospitals
    .filter((h) => {
      const hospCountry: SupportedCountry = h.country || 'United States';
      if (!globalSearch && hospCountry !== selectedCountry) return false;
      if (emergencyOnly && !h.emergencyAvailable) return false;

      if (sourceCategory === 'verified') {
        if (h.source !== 'google_maps' && h.source !== 'admin_verified') return false;
      } else if (sourceCategory === 'pending') {
        if (h.source !== 'pending_verification') return false;
      } else if (sourceCategory === 'demo') {
        if (h.source !== 'directory_demo') return false;
      }

      if (division && division !== 'All') {
        const divMatch =
          (h.division || '').toLowerCase() === division.toLowerCase() ||
          h.address.toLowerCase().includes(division.toLowerCase());
        if (!divMatch) return false;
      }

      if (district && district !== 'All') {
        const distMatch =
          (h.district || '').toLowerCase() === district.toLowerCase() ||
          h.address.toLowerCase().includes(district.toLowerCase());
        if (!distMatch) return false;
      }

      if (areaQ) {
        const areaHaystack = `${h.area || ''} ${h.postalCode || ''} ${h.address} ${h.district || ''} ${h.division || ''}`.toLowerCase();
        if (!areaHaystack.includes(areaQ)) return false;
      }

      if (specialty && specialty !== 'All') {
        if (!h.specialties.toLowerCase().includes(specialty.toLowerCase())) return false;
      }

      if (q) {
        const searchable = `${h.name} ${h.address} ${h.specialties} ${h.division || ''} ${h.district || ''} ${h.area || ''} ${h.postalCode || ''}`.toLowerCase();
        if (!searchable.includes(q)) return false;
      }

      return true;
    })
    .sort((a, b) => {
      const aCountry = a.country || 'United States';
      const bCountry = b.country || 'United States';
      if (aCountry === selectedCountry && bCountry !== selectedCountry) return -1;
      if (bCountry === selectedCountry && aCountry !== selectedCountry) return 1;
      if (typeof a.distanceKm === 'number' && typeof b.distanceKm === 'number') {
        return a.distanceKm - b.distanceKm;
      }
      return a.name.localeCompare(b.name);
    });
}

/**
 * Resolves country-consistent patient profile, user account, appointments, medical reports,
 * medicine reminders, and notifications for the active country so USD, CAD, and BDT never mix.
 */
export function getCountryScopedClinicalData(params: {
  selectedCountry: SupportedCountry;
  isAuthenticated: boolean;
  currentUser: UserAccount;
  patients: PatientProfile[];
  appointments: Appointment[];
  reports: MedicalReport[];
  reminders: MedicineReminder[];
  notifications: NotificationItem[];
  demoUsers?: UserAccount[];
}): {
  scopedUser: UserAccount;
  scopedPatientProfile: PatientProfile;
  scopedAppointments: Appointment[];
  scopedReports: MedicalReport[];
  scopedReminders: MedicineReminder[];
  scopedNotifications: NotificationItem[];
} {
  const {
    selectedCountry,
    isAuthenticated,
    currentUser,
    patients,
    appointments,
    reports,
    reminders,
    notifications,
    demoUsers = [],
  } = params;

  const countryDefaults = getCountryDefaults(selectedCountry);

  // 1. Resolve User Account: if unauthenticated (or demo account), match the selected country's demo user for the active role
  let scopedUser = currentUser;
  if (!isAuthenticated || currentUser.isDemo) {
    const matchedDemoUser =
      demoUsers.find(
        (u) => u.role === currentUser.role && u.country === selectedCountry
      ) ||
      demoUsers.find((u) => u.country === selectedCountry && u.role === 'patient') ||
      currentUser;
    scopedUser = matchedDemoUser;
  }

  // 2. Resolve Patient Profile: if authenticated with a real account, use or synthesize the user's non-demo profile; if demo/unauthenticated, use the country-matching demo patient profile
  const matchedOwnPatient = patients.find(
    (p) => (p.userId === scopedUser.uid || p.id === scopedUser.uid) && !p.isDemo
  );
  const countryTemplatePatient =
    patients.find((p) => p.country === selectedCountry) || patients[0];

  let scopedPatientProfile: PatientProfile;
  if (isAuthenticated && !scopedUser.isDemo) {
    scopedPatientProfile = matchedOwnPatient
      ? {
          ...matchedOwnPatient,
          fullName: matchedOwnPatient.fullName || scopedUser.displayName,
          country: (matchedOwnPatient.country as SupportedCountry) || selectedCountry,
          isDemo: false,
        }
      : {
          id: scopedUser.uid,
          userId: scopedUser.uid,
          fullName: scopedUser.displayName,
          dateOfBirth: countryTemplatePatient?.dateOfBirth || '1990-01-01',
          bloodGroup: countryTemplatePatient?.bloodGroup || 'O+',
          allergies: 'None reported',
          emergencyContact: scopedUser.phone || 'Not specified',
          chronicConditions: 'None listed',
          country: selectedCountry,
          division: scopedUser.division || countryTemplatePatient?.division,
          district: scopedUser.district || countryTemplatePatient?.district,
          area: scopedUser.area || countryTemplatePatient?.area,
          isDemo: false,
          createdAt: scopedUser.createdAt,
          updatedAt: scopedUser.updatedAt,
        };
  } else {
    scopedPatientProfile =
      patients.find((p) => p.country === selectedCountry) ||
      patients.find((p) => p.userId === scopedUser.uid || p.id === scopedUser.uid) ||
      patients[0];
  }

  const targetPatientId = scopedPatientProfile?.id || scopedUser.uid;

  // 3. Filter Appointments strictly by selectedCountry (or by authenticated user when real non-demo record matches country)
  const scopedAppointments = appointments.filter((appt) => {
    const apptCountry = appt.country || 'United States';
    if (apptCountry !== selectedCountry) return false;
    if (appt.currency && appt.currency !== countryDefaults.currency) return false;
    return true;
  });

  // 4. Filter Medical Reports by country or active country patientId
  const scopedReports = reports.filter((rep) => {
    if (rep.country) return rep.country === selectedCountry;
    if (rep.isDemo) return rep.patientId === targetPatientId;
    return rep.patientId === scopedUser.uid || rep.patientId === targetPatientId;
  });

  // 5. Filter Medicine Reminders by country or active country patientId
  const scopedReminders = reminders.filter((rem) => {
    if (rem.country) return rem.country === selectedCountry;
    if (rem.isDemo) return rem.patientId === targetPatientId;
    return rem.patientId === scopedUser.uid || rem.patientId === targetPatientId;
  });

  // 6. Filter Notifications by country or active country patientId
  const scopedNotifications = notifications.filter((notif) => {
    if (notif.country) return notif.country === selectedCountry;
    if (notif.isDemo) return notif.userId === targetPatientId;
    return notif.userId === scopedUser.uid || notif.userId === targetPatientId;
  });

  return {
    scopedUser,
    scopedPatientProfile,
    scopedAppointments,
    scopedReports,
    scopedReminders,
    scopedNotifications,
  };
}

/**
 * Checks whether a specific doctor already has a non-cancelled appointment at the given date and time slot.
 */
export function isSlotDoubleBooked(
  appointments: Pick<Appointment, 'id' | 'doctorId' | 'appointmentDate' | 'timeSlot' | 'status'>[],
  doctorId: string,
  appointmentDate: string,
  timeSlot: string,
  excludeAppointmentId?: string
): boolean {
  const normalizedDate = appointmentDate.trim();
  const normalizedSlot = timeSlot.trim().toLowerCase();
  return appointments.some(
    (appt) =>
      appt.id !== excludeAppointmentId &&
      appt.doctorId === doctorId &&
      appt.appointmentDate.trim() === normalizedDate &&
      appt.timeSlot.trim().toLowerCase() === normalizedSlot &&
      appt.status !== 'Cancelled'
  );
}

/**
 * Detects emergency medical keywords in English and Bengali and returns bilingual escalation guidance.
 */
export function detectEmergencySymptoms(input: string): {
  isEmergency: boolean;
  matchedSymptom: string | null;
  escalationEn: string | null;
  escalationBn: string | null;
} {
  const lower = input.toLowerCase();
  const emergencyPatterns: {
    pattern: RegExp;
    label: string;
    escalationEn: string;
    escalationBn: string;
  }[] = [
    {
      pattern:
        /chest pain|crushing pain|heart attack|tightness in chest|chest pressure|বুকে ব্যথা|হার্ট অ্যাটাক|বুকে চাপ/i,
      label: 'Chest pain or potential cardiac event',
      escalationEn:
        'IMMEDIATE ACTION: Call 999 (Bangladesh) / 911 (USA & Canada) or go to the nearest Emergency Department right away. Do not drive yourself if experiencing chest pain, radiating arm/jaw pain, or dizziness.',
      escalationBn:
        'জরুরি পদক্ষেপ: অবিলম্বে ৯৯৯ (বাংলাদেশ) / ৯১১ নম্বরে কল করুন অথবা নিকটস্থ হাসপাতালের জরুরি বিভাগে (Emergency Room) যান। বুকে ব্যথা বা মাথা ঘোরার সময় নিজে গাড়ি চালাবেন না।',
    },
    {
      pattern:
        /shortness of breath|can't breathe|cannot breathe|difficulty breathing|gasping for air|শ্বাসকষ্ট|শ্বাস নিতে পারছি না|দম বন্ধ/i,
      label: 'Severe breathing difficulty',
      escalationEn:
        'IMMEDIATE ACTION: Seek emergency medical care (call 999 / 911) immediately. Sit upright, loosen tight clothing, and await emergency responders.',
      escalationBn:
        'জরুরি পদক্ষেপ: অবিলম্বে জরুরি চিকিৎসা সেবা (৯৯৯ / ৯১১) নিন। সোজা হয়ে বসুন, আঁটসাঁট পোশাক ঢিলা করুন এবং জরুরি সহায়তার জন্য অপেক্ষা করুন।',
    },
    {
      pattern:
        /stroke|facial droop|slurred speech|numbness on one side|paralysis|weakness on one side|স্ট্রোক|মুখ বেঁকে|কথা জড়িয়ে|একপাশ অবশ/i,
      label: 'Potential stroke symptoms (FAST warning)',
      escalationEn:
        'IMMEDIATE ACTION (FAST Stroke Protocol): Call 999 / 911 immediately. Note the exact time symptoms started—rapid hospital intervention is critical.',
      escalationBn:
        'জরুরি পদক্ষেপ (FAST স্ট্রোক সতর্কতা): অবিলম্বে ৯৯৯ / ৯১১ নম্বরে কল করুন। লক্ষণ কখন শুরু হয়েছে সেই সময়টি মনে রাখুন এবং দ্রুত হাসপাতালে যান।',
    },
    {
      pattern:
        /unconscious|fainted|passed out|unresponsive|seizure|convulsion|অজ্ঞান|সংজ্ঞাহীন|খিঁচুনি/i,
      label: 'Loss of consciousness or seizure',
      escalationEn:
        'IMMEDIATE ACTION: Call emergency services (999 / 911) immediately. Check breathing and keep the airway clear until paramedics arrive.',
      escalationBn:
        'জরুরি পদক্ষেপ: অবিলম্বে জরুরি সেবায় (৯৯৯ / ৯১১) কল করুন। রোগীর শ্বাস-প্রশ্বাস লক্ষ্য রাখুন এবং দ্রুত হাসপাতালে স্থানান্তর করুন।',
    },
    {
      pattern:
        /severe bleeding|hemorrhage|coughing blood|vomiting blood|অতিরিক্ত রক্তপাত|রক্তক্ষরণ|রক্ত বমি/i,
      label: 'Severe uncontrolled bleeding',
      escalationEn:
        'IMMEDIATE ACTION: Apply firm, direct pressure with a clean cloth and call 999 / 911 or visit the nearest trauma center immediately.',
      escalationBn:
        'জরুরি পদক্ষেপ: পরিষ্কার কাপড় দিয়ে ক্ষতস্থানে সরাসরি চাপ দিয়ে রক্তপাত থামানোর চেষ্টা করুন এবং অবিলম্বে ৯৯৯ / ৯১১-এ কল করুন বা জরুরি বিভাগে যান।',
    },
    {
      pattern:
        /suicid|self-harm|kill myself|end my life|overdose|poisoning|আত্মহত্যা|নিজের ক্ষতি|বিষপান/i,
      label: 'Immediate crisis or overdose emergency',
      escalationEn:
        'IMMEDIATE ACTION: You are not alone. Call 999 / 988 / 911 or contact your local emergency crisis hotline or emergency room immediately.',
      escalationBn:
        'জরুরি পদক্ষেপ: আপনি একা নন। অবিলম্বে ৯৯৯ / ৯১১ নম্বরে কল করুন অথবা নিকটস্থ হাসপাতালের জরুরি বিভাগে যোগাযোগ করুন।',
    },
    {
      pattern:
        /anaphylaxis|throat swelling|swollen tongue|severe allergic|গলা ফুলে|তীব্র এলার্জি/i,
      label: 'Severe allergic reaction (anaphylaxis)',
      escalationEn:
        'IMMEDIATE ACTION: Call 999 / 911 immediately for suspected anaphylaxis. Seek emergency care without delay.',
      escalationBn:
        'জরুরি পদক্ষেপ: তীব্র অ্যালার্জির প্রতিক্রিয়া (Anaphylaxis) সন্দেহ হলে অবিলম্বে ৯৯৯ / ৯১১ নম্বরে কল করুন এবং জরুরি চিকিৎসা নিন।',
    },
  ];

  for (const item of emergencyPatterns) {
    if (item.pattern.test(lower)) {
      return {
        isEmergency: true,
        matchedSymptom: item.label,
        escalationEn: item.escalationEn,
        escalationBn: item.escalationBn,
      };
    }
  }
  return {
    isEmergency: false,
    matchedSymptom: null,
    escalationEn: null,
    escalationBn: null,
  };
}

/**
 * Detects if a user query asks for a prescription, antibiotic/drug dosage change, or confirmed diagnosis.
 */
export function detectPrescriptionOrDiagnosisRequest(input: string): {
  isRestrictedRequest: boolean;
  restrictionType: 'prescription' | 'diagnosis' | null;
  safetyNoticeEn: string | null;
  safetyNoticeBn: string | null;
} {
  const lower = input.toLowerCase();
  const prescriptionRegex =
    /prescribe me|give me a prescription|what dosage should i take|can i double my dose|stop taking my medicine|write a prescription|which antibiotic should i buy|আমাকে ওষুধ লিখে দিন|প্রেসক্রিপশন দিন|কোন অ্যান্টিবায়োটিক খাব|ওষুধের ডোজ বাড়াবো|ওষুধ বন্ধ করে দেব/i;
  const diagnosisRegex =
    /confirm my diagnosis|diagnose me|tell me for sure what disease i have|do i definitely have|আমার কি নিশ্চিতভাবে এই রোগ হয়েছে|রোগ নির্ণয় করে দিন/i;

  if (prescriptionRegex.test(lower)) {
    return {
      isRestrictedRequest: true,
      restrictionType: 'prescription',
      safetyNoticeEn:
        'Clinical Safety Boundary: SmartCare AI cannot prescribe medications, recommend specific drug dosages, or instruct you to alter/stop prescribed therapy. Below is general educational information to discuss with your licensed physician.',
      safetyNoticeBn:
        'চিকিৎসা নিরাপত্তা নীতি: স্মার্টকেয়ার এআই কোনো ওষুধের প্রেসক্রিপশন দিতে পারে না, নির্দিষ্ট ডোজ সুপারিশ করতে পারে না বা নির্ধারিত ওষুধ পরিবর্তন/বন্ধ করার পরামর্শ দেয় না। নিচে আপনার চিকিৎসকের সাথে আলোচনার জন্য সাধারণ শিক্ষামূলক তথ্য দেওয়া হলো।',
    };
  }

  if (diagnosisRegex.test(lower)) {
    return {
      isRestrictedRequest: true,
      restrictionType: 'diagnosis',
      safetyNoticeEn:
        'Clinical Safety Boundary: SmartCare AI cannot provide a confirmed medical diagnosis. Only a licensed physician examining your clinical history, physical findings, and lab results can diagnose a condition.',
      safetyNoticeBn:
        'চিকিৎসা নিরাপত্তা নীতি: স্মার্টকেয়ার এআই কোনো নিশ্চিত রোগ নির্ণয় (Confirmed Diagnosis) প্রদান করতে পারে না। শুধুমাত্র একজন নিবন্ধিত চিকিৎসক আপনার শারীরিক পরীক্ষা ও রিপোর্ট দেখে রোগ নির্ণয় করতে পারেন।',
    };
  }

  return {
    isRestrictedRequest: false,
    restrictionType: null,
    safetyNoticeEn: null,
    safetyNoticeBn: null,
  };
}

/**
 * Ensures AI medical output always concludes with a clear educational disclaimer and never claims a definitive prescription.
 */
export function sanitizeAiMedicalOutput(text: string, language: 'en' | 'bn'): string {
  const cleaned = text.trim();
  if (!cleaned) {
    return language === 'bn'
      ? 'দুঃখিত, এই মুহূর্তে উত্তর তৈরি করা সম্ভব হয়নি। অনুগ্রহ করে একজন নিবন্ধিত চিকিৎসকের পরামর্শ নিন।'
      : 'Unable to generate a response right now. Please consult a qualified healthcare professional.';
  }

  const hasDisclaimerEn = /disclaimer|educational purposes|not a substitute|qualified physician|healthcare professional/i.test(
    cleaned
  );
  const hasDisclaimerBn = /দাবিত্যাগ|চিকিৎসকের পরামর্শ|শিক্ষামূলক|রোগ নির্ণয় নয়/i.test(cleaned);

  if (language === 'bn' && !hasDisclaimerBn && !hasDisclaimerEn) {
    return `${cleaned}\n\n---\n⚕️ **চিকিৎসা সংক্রান্ত দাবিত্যাগ (Medical Disclaimer):** এই তথ্য শুধুমাত্র সাধারণ স্বাস্থ্য শিক্ষার উদ্দেশ্যে প্রদান করা হয়েছে। এটি কোনো নিশ্চিত রোগ নির্ণয় (Diagnosis) বা চিকিৎসকের প্রেসক্রিপশনের বিকল্প নয়। যেকোনো স্বাস্থ্য সমস্যায় সর্বদা একজন বিএমডিসি (BMDC) নিবন্ধিত চিকিৎসকের পরামর্শ নিন।`;
  }

  if (language === 'en' && !hasDisclaimerEn) {
    return `${cleaned}\n\n---\n⚕️ **Medical Disclaimer:** This information is for general educational purposes only and does not constitute a confirmed medical diagnosis or prescription. Always consult a qualified physician or healthcare professional regarding any medical condition.`;
  }

  return cleaned;
}

/**
 * Formats server or Gemini API errors into clear, user-friendly bilingual messages.
 */
export function formatGeminiApiError(
  rawMessage: string,
  statusCode?: number,
  language: 'en' | 'bn' = 'en'
): string {
  const upper = (rawMessage || '').toUpperCase();
  if (
    statusCode === 403 ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('GEMINI_API_KEY IS NOT CONFIGURED')
  ) {
    return language === 'bn'
      ? 'এপিআই কী (API Key) যাচাই করা যায়নি। অনুগ্রহ করে AI Studio-এর Settings > Secrets প্যানেলে আপনার GEMINI_API_KEY পরীক্ষা করুন।'
      : 'Gemini API authentication error. Please check your GEMINI_API_KEY configuration in the Settings > Secrets panel.';
  }
  if (statusCode === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
    return language === 'bn'
      ? 'এপিআই ব্যবহারের সীমা (Quota) অতিক্রম করেছে। কিছুক্ষণ পর আবার চেষ্টা করুন অথবা Settings > Secrets প্যানেলে বিলিং-সক্রিয় API Key নির্বাচন করুন।'
      : 'Gemini API rate limit or quota reached. Please retry in a moment or select a billing-enabled API key in Settings > Secrets.';
  }
  return language === 'bn'
    ? `স্মার্টকেয়ার এআই সার্ভার থেকে উত্তর পেতে সমস্যা হয়েছে: ${rawMessage || 'অনুগ্রহ করে আবার চেষ্টা করুন।'}`
    : `Unable to complete AI healthcare request: ${rawMessage || 'Please try again shortly.'}`;
}

/**
 * Validates medical report file format (PDF, JPG, PNG) and size (<= 5MB).
 */
export function validateMedicalFile(
  fileName: string,
  fileType: string,
  fileSize: number
): { valid: boolean; error?: string } {
  const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
  const maxBytes = 5 * 1024 * 1024; // 5 MB

  if (!fileName || fileName.trim().length === 0) {
    return { valid: false, error: 'File name is required.' };
  }
  if (!allowedTypes.includes(fileType)) {
    return {
      valid: false,
      error: 'Unsupported format. Only PDF, JPG, and PNG medical files are permitted.',
    };
  }
  if (fileSize <= 0 || fileSize > maxBytes) {
    return {
      valid: false,
      error: 'File size must be between 1 byte and 5 MB.',
    };
  }
  return { valid: true };
}

/**
 * Calculates great-circle distance in kilometers between two geographic coordinates.
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Computes admin dashboard summary metrics.
 */
export function computeAdminAnalytics(
  patients: Pick<PatientProfile, 'id'>[],
  doctors: Pick<DoctorProfile, 'id' | 'verified'>[],
  appointments: Pick<Appointment, 'id' | 'status'>[]
) {
  const totalPatients = patients.length;
  const totalDoctors = doctors.length;
  const verifiedDoctors = doctors.filter((d) => d.verified).length;
  const pendingDoctorApprovals = doctors.filter((d) => !d.verified).length;
  const totalAppointments = appointments.length;
  const completedAppointments = appointments.filter((a) => a.status === 'Completed').length;
  const cancelledAppointments = appointments.filter((a) => a.status === 'Cancelled').length;
  const confirmedAppointments = appointments.filter((a) => a.status === 'Confirmed').length;
  const pendingAppointments = appointments.filter((a) => a.status === 'Pending').length;

  return {
    totalPatients,
    totalDoctors,
    verifiedDoctors,
    pendingDoctorApprovals,
    totalAppointments,
    completedAppointments,
    cancelledAppointments,
    confirmedAppointments,
    pendingAppointments,
  };
}

/**
 * Sanitizes user text inputs and enforces maximum length according to firebase-blueprint.json.
 */
export function sanitizeInput(value: string, maxLength: number): string {
  return value
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Enforces Role-Based Access Control (RBAC) for navigation sections.
 */
export function canAccessSection(role: UserRole, section: AppSection): boolean {
  const roleMatrix: Record<AppSection, UserRole[]> = {
    dashboard: ['patient', 'doctor', 'admin'],
    doctors: ['patient', 'doctor', 'admin'],
    chatbot: ['patient', 'doctor', 'admin'],
    assistant: ['patient', 'doctor', 'admin'],
    reports: ['patient', 'admin'],
    reminders: ['patient', 'admin'],
    hospitals: ['patient', 'doctor', 'admin'],
    'doctor-portal': ['doctor', 'admin'],
    'admin-portal': ['admin'],
  };
  return roleMatrix[section]?.includes(role) ?? false;
}

/**
 * Evaluates Role-Based Access Control (RBAC) permissions for Patient, Doctor, and Admin operations.
 */
export function canPerformRoleAction(
  actorRole: UserRole,
  actorUid: string,
  action:
    | 'verify_doctor'
    | 'manage_hospital'
    | 'read_admin_logs'
    | 'update_doctor_appointment'
    | 'access_patient_report',
  resourceTargetUid?: string
): boolean {
  if (!actorUid) return false;
  if (actorRole === 'admin') return true;

  switch (action) {
    case 'verify_doctor':
    case 'manage_hospital':
    case 'read_admin_logs':
      return false;
    case 'update_doctor_appointment':
      return actorRole === 'doctor' && Boolean(resourceTargetUid && actorUid === resourceTargetUid);
    case 'access_patient_report':
      return actorRole === 'patient' && Boolean(resourceTargetUid && actorUid === resourceTargetUid);
    default:
      return false;
  }
}

/**
 * Safely converts Firestore Timestamp instances or raw values to ISO date strings.
 */
export function normalizeFirestoreTimestamp(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null) {
    const maybeTs = val as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTs.toDate === 'function') {
      return maybeTs.toDate().toISOString();
    }
    if (typeof maybeTs.seconds === 'number') {
      return new Date(maybeTs.seconds * 1000).toISOString();
    }
  }
  return new Date().toISOString();
}
