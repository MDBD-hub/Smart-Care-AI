import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isSlotDoubleBooked,
  detectEmergencySymptoms,
  detectPrescriptionOrDiagnosisRequest,
  sanitizeAiMedicalOutput,
  formatGeminiApiError,
  validateMedicalFile,
  calculateDistanceKm,
  computeAdminAnalytics,
  sanitizeInput,
  canAccessSection,
  canPerformRoleAction,
  normalizeFirestoreTimestamp,
  getCountryDefaults,
  formatCurrency,
  formatTimeInTimezone,
  validatePhoneForCountry,
  filterDoctorsByCountryAndCriteria,
  filterHospitalsByCountryAndCriteria,
  getCountryScopedClinicalData,
} from './healthcareLogic';
import {
  DEMO_APPOINTMENTS,
  DEMO_DOCTORS,
  DEMO_HOSPITALS,
  DEMO_NOTIFICATIONS,
  DEMO_PATIENTS,
  DEMO_REMINDERS,
  DEMO_REPORTS,
  DEMO_USERS,
} from '../data/demoData';

test('isSlotDoubleBooked prevents duplicate bookings on active slots and allows cancelled slots', () => {
  const existing = [
    {
      id: 'appt-1',
      doctorId: 'doc-1',
      appointmentDate: '2026-12-05',
      timeSlot: '10:30 AM',
      status: 'Confirmed' as const,
    },
    {
      id: 'appt-2',
      doctorId: 'doc-1',
      appointmentDate: '2026-12-05',
      timeSlot: '02:00 PM',
      status: 'Cancelled' as const,
    },
  ];

  assert.equal(isSlotDoubleBooked(existing, 'doc-1', '2026-12-05', '10:30 AM'), true);
  assert.equal(isSlotDoubleBooked(existing, 'doc-1', '2026-12-05', '10:30 AM', 'appt-1'), false);
  assert.equal(isSlotDoubleBooked(existing, 'doc-1', '2026-12-05', '02:00 PM'), false);
  assert.equal(isSlotDoubleBooked(existing, 'doc-2', '2026-12-05', '10:30 AM'), false);
});

test('detectEmergencySymptoms detects critical symptoms in English and Bengali with escalation guidance', () => {
  const resEn = detectEmergencySymptoms('I am experiencing severe chest pain and shortness of breath');
  assert.equal(resEn.isEmergency, true);
  assert.ok(resEn.escalationEn?.includes('999'));

  const resBn = detectEmergencySymptoms('আমার তীব্র বুকে ব্যথা এবং শ্বাসকষ্ট হচ্ছে');
  assert.equal(resBn.isEmergency, true);
  assert.ok(resBn.escalationBn?.includes('৯৯৯'));

  const resNormal = detectEmergencySymptoms('What foods are rich in Vitamin D?');
  assert.equal(resNormal.isEmergency, false);
  assert.equal(resNormal.escalationEn, null);
});

test('detectPrescriptionOrDiagnosisRequest flags prescription and confirmed diagnosis requests in English and Bengali', () => {
  const rxEn = detectPrescriptionOrDiagnosisRequest('Please prescribe me an antibiotic and tell me what dosage should I take');
  assert.equal(rxEn.isRestrictedRequest, true);
  assert.equal(rxEn.restrictionType, 'prescription');
  assert.ok(rxEn.safetyNoticeEn?.includes('cannot prescribe medications'));

  const rxBn = detectPrescriptionOrDiagnosisRequest('আমাকে ওষুধ লিখে দিন এবং প্রেসক্রিপশন দিন');
  assert.equal(rxBn.isRestrictedRequest, true);
  assert.equal(rxBn.restrictionType, 'prescription');
  assert.ok(rxBn.safetyNoticeBn?.includes('প্রেসক্রিপশন দিতে পারে না'));

  const dxEn = detectPrescriptionOrDiagnosisRequest('Can you confirm my diagnosis and diagnose me?');
  assert.equal(dxEn.isRestrictedRequest, true);
  assert.equal(dxEn.restrictionType, 'diagnosis');

  const safeQuery = detectPrescriptionOrDiagnosisRequest('What is the general role of dietary fiber in heart health?');
  assert.equal(safeQuery.isRestrictedRequest, false);
});

test('sanitizeAiMedicalOutput appends bilingual medical disclaimer if missing', () => {
  const outEn = sanitizeAiMedicalOutput('Drink plenty of water and rest.', 'en');
  assert.ok(outEn.includes('Medical Disclaimer'));

  const outBn = sanitizeAiMedicalOutput('পর্যাপ্ত পানি পান করুন এবং বিশ্রাম নিন।', 'bn');
  assert.ok(outBn.includes('চিকিৎসা সংক্রান্ত দাবিত্যাগ'));
});

test('formatGeminiApiError produces clear bilingual guidance for API key and quota errors', () => {
  const errKeyEn = formatGeminiApiError('API_KEY_INVALID', 403, 'en');
  assert.ok(errKeyEn.includes('Settings > Secrets'));

  const errQuotaBn = formatGeminiApiError('RESOURCE_EXHAUSTED', 429, 'bn');
  assert.ok(errQuotaBn.includes('Quota'));
});

test('validateMedicalFile enforces PDF/JPG/PNG and 5MB cap', () => {
  assert.equal(validateMedicalFile('blood_panel.pdf', 'application/pdf', 400000).valid, true);
  assert.equal(validateMedicalFile('xray.png', 'image/png', 1200000).valid, true);
  assert.equal(validateMedicalFile('script.exe', 'application/x-msdownload', 1000).valid, false);
  assert.equal(validateMedicalFile('huge.pdf', 'application/pdf', 9 * 1024 * 1024).valid, false);
});

test('calculateDistanceKm computes Haversine distance accurately', () => {
  const dist = calculateDistanceKm(40.7128, -74.006, 40.758, -73.9855);
  assert.ok(dist > 4 && dist < 6);
});

test('computeAdminAnalytics summarizes counts accurately', () => {
  const stats = computeAdminAnalytics(
    [{ id: 'p1' }, { id: 'p2' }],
    [
      { id: 'd1', verified: true },
      { id: 'd2', verified: false },
    ],
    [
      { id: 'a1', status: 'Confirmed' },
      { id: 'a2', status: 'Completed' },
      { id: 'a3', status: 'Cancelled' },
    ]
  );

  assert.equal(stats.totalPatients, 2);
  assert.equal(stats.totalDoctors, 2);
  assert.equal(stats.verifiedDoctors, 1);
  assert.equal(stats.pendingDoctorApprovals, 1);
  assert.equal(stats.totalAppointments, 3);
  assert.equal(stats.completedAppointments, 1);
  assert.equal(stats.cancelledAppointments, 1);
});

test('sanitizeInput strips angle brackets and truncates to maxLength', () => {
  assert.equal(sanitizeInput('<script>Hello</script>', 10), 'scriptHell');
});

test('canAccessSection and canPerformRoleAction enforce Patient, Doctor, and Admin RBAC boundaries', () => {
  assert.equal(canAccessSection('patient', 'dashboard'), true);
  assert.equal(canAccessSection('patient', 'reports'), true);
  assert.equal(canAccessSection('patient', 'doctor-portal'), false);
  assert.equal(canAccessSection('patient', 'admin-portal'), false);

  assert.equal(canAccessSection('doctor', 'doctor-portal'), true);
  assert.equal(canAccessSection('doctor', 'reports'), false);
  assert.equal(canAccessSection('doctor', 'admin-portal'), false);

  assert.equal(canAccessSection('admin', 'admin-portal'), true);
  assert.equal(canAccessSection('admin', 'doctor-portal'), true);
  assert.equal(canAccessSection('admin', 'reports'), true);

  assert.equal(canPerformRoleAction('patient', 'pat-1', 'verify_doctor'), false);
  assert.equal(canPerformRoleAction('doctor', 'doc-1', 'verify_doctor'), false);
  assert.equal(canPerformRoleAction('admin', 'adm-1', 'verify_doctor'), true);

  assert.equal(canPerformRoleAction('patient', 'pat-1', 'access_patient_report', 'pat-1'), true);
  assert.equal(canPerformRoleAction('patient', 'pat-1', 'access_patient_report', 'pat-2'), false);
  assert.equal(canPerformRoleAction('doctor', 'doc-1', 'access_patient_report', 'pat-1'), false);

  assert.equal(canPerformRoleAction('doctor', 'doc-1', 'update_doctor_appointment', 'doc-1'), true);
  assert.equal(canPerformRoleAction('doctor', 'doc-1', 'update_doctor_appointment', 'doc-2'), false);
});

test('normalizeFirestoreTimestamp converts Firestore Timestamps and strings safely', () => {
  assert.equal(normalizeFirestoreTimestamp('2026-11-30T00:00:00.000Z'), '2026-11-30T00:00:00.000Z');
  const fakeTs = { toDate: () => new Date('2026-11-30T10:15:00.000Z') };
  assert.equal(normalizeFirestoreTimestamp(fakeTs), '2026-11-30T10:15:00.000Z');
});

test('Bangladesh currency (BDT ৳), timezone (Asia/Dhaka), and phone (+880) helpers work accurately', () => {
  const bdDefaults = getCountryDefaults('Bangladesh');
  assert.equal(bdDefaults.currency, 'BDT');
  assert.equal(bdDefaults.symbol, '৳');
  assert.equal(bdDefaults.timezone, 'Asia/Dhaka');
  assert.equal(bdDefaults.phonePrefix, '+880');

  assert.equal(formatCurrency(1500, 'BDT'), '৳1,500 BDT');
  assert.equal(formatCurrency(160, 'USD'), '$160 USD');
  assert.equal(formatCurrency(195, 'CAD'), 'CA$195 CAD');

  const dhakaTime = formatTimeInTimezone('2026-12-06T11:00:00Z', 'Asia/Dhaka', 'en');
  assert.ok(dhakaTime.includes('Asia/Dhaka'));

  const validBdPhone = validatePhoneForCountry('+880 1712-345678', 'Bangladesh');
  assert.equal(validBdPhone.valid, true);
  assert.equal(validBdPhone.normalized, '+8801712345678');

  const validLocalBd = validatePhoneForCountry('01819123456', 'Bangladesh');
  assert.equal(validLocalBd.valid, true);
  assert.equal(validLocalBd.normalized, '+8801819123456');

  const invalidBdPhone = validatePhoneForCountry('12345', 'Bangladesh');
  assert.equal(invalidBdPhone.valid, false);
});

test('filterDoctorsByCountryAndCriteria isolates countries by default, filters Bangladesh divisions/districts/areas, and supports excludeDemoDoctors', () => {
  // When Bangladesh is selected and globalSearch is false, only verified Bangladesh doctors are returned
  const bdDoctors = filterDoctorsByCountryAndCriteria(DEMO_DOCTORS, {
    selectedCountry: 'Bangladesh',
    globalSearch: false,
    onlyVerified: true,
  });
  assert.ok(bdDoctors.length >= 10);
  assert.ok(bdDoctors.every((d) => d.country === 'Bangladesh' && d.verified));

  // Filter Bangladesh doctors by Division = Dhaka and Area = Dhanmondi
  const dhanmondiDocs = filterDoctorsByCountryAndCriteria(DEMO_DOCTORS, {
    selectedCountry: 'Bangladesh',
    division: 'Dhaka',
    district: 'Dhaka',
    areaOrPostal: 'Dhanmondi',
  });
  assert.ok(dhanmondiDocs.length >= 1);
  assert.ok(dhanmondiDocs.every((d) => d.area === 'Dhanmondi'));

  // When excludeDemoDoctors is true, fictional demo doctors are hidden and only real non-demo verified doctors appear
  const nonDemoDocs = filterDoctorsByCountryAndCriteria(
    [
      ...DEMO_DOCTORS,
      {
        ...DEMO_DOCTORS[0],
        id: 'real-verified-bd-doc',
        fullName: 'Dr. Real Clinician',
        isDemo: false,
        verified: true,
      },
    ],
    {
      selectedCountry: 'Bangladesh',
      excludeDemoDoctors: true,
    }
  );
  assert.equal(nonDemoDocs.length, 1);
  assert.equal(nonDemoDocs[0].id, 'real-verified-bd-doc');

  // When United States is selected, only USA doctors are returned
  const usDoctors = filterDoctorsByCountryAndCriteria(DEMO_DOCTORS, {
    selectedCountry: 'United States',
    globalSearch: false,
  });
  assert.ok(usDoctors.length >= 4);
  assert.ok(usDoctors.every((d) => (d.country || 'United States') === 'United States'));

  // When globalSearch is true, all verified doctors across Bangladesh, USA, and Canada are returned, with selectedCountry prioritized first
  const globalDoctors = filterDoctorsByCountryAndCriteria(DEMO_DOCTORS, {
    selectedCountry: 'Bangladesh',
    globalSearch: true,
  });
  assert.ok(globalDoctors.length > bdDoctors.length);
  assert.equal(globalDoctors[0].country, 'Bangladesh');
});

test('filterHospitalsByCountryAndCriteria isolates countries and separates verified, pending, and demo hospitals', () => {
  const bdHospitals = filterHospitalsByCountryAndCriteria(DEMO_HOSPITALS, {
    selectedCountry: 'Bangladesh',
    globalSearch: false,
  });
  assert.ok(bdHospitals.length >= 8);
  assert.ok(bdHospitals.every((h) => h.country === 'Bangladesh'));

  const pendingBdHospitals = filterHospitalsByCountryAndCriteria(DEMO_HOSPITALS, {
    selectedCountry: 'Bangladesh',
    sourceCategory: 'pending',
  });
  assert.equal(pendingBdHospitals.length, 1);
  assert.equal(pendingBdHospitals[0].source, 'pending_verification');

  const demoBdHospitals = filterHospitalsByCountryAndCriteria(DEMO_HOSPITALS, {
    selectedCountry: 'Bangladesh',
    sourceCategory: 'demo',
  });
  assert.ok(demoBdHospitals.length >= 7);
  assert.ok(demoBdHospitals.every((h) => h.source === 'directory_demo'));

  const chattogramHospitals = filterHospitalsByCountryAndCriteria(DEMO_HOSPITALS, {
    selectedCountry: 'Bangladesh',
    division: 'Chattogram',
    district: 'Chattogram',
  });
  assert.equal(chattogramHospitals.length, 1);
  assert.equal(chattogramHospitals[0].area, 'Panchlaish');
});

test('getCountryScopedClinicalData eliminates cross-country mixing of patients, appointments, currencies, reports, and reminders', () => {
  const bdScoped = getCountryScopedClinicalData({
    selectedCountry: 'Bangladesh',
    isAuthenticated: false,
    currentUser: DEMO_USERS[0],
    patients: DEMO_PATIENTS,
    appointments: DEMO_APPOINTMENTS,
    reports: DEMO_REPORTS,
    reminders: DEMO_REMINDERS,
    notifications: DEMO_NOTIFICATIONS,
    demoUsers: DEMO_USERS,
  });

  assert.equal(bdScoped.scopedUser.country, 'Bangladesh');
  assert.ok(bdScoped.scopedUser.phone?.startsWith('+880'));
  assert.equal(bdScoped.scopedPatientProfile.country, 'Bangladesh');
  assert.ok(bdScoped.scopedPatientProfile.fullName.includes('Tariqul Islam'));
  assert.ok(bdScoped.scopedAppointments.length >= 2);
  assert.ok(
    bdScoped.scopedAppointments.every(
      (a) => a.country === 'Bangladesh' && a.currency === 'BDT' && a.timezone === 'Asia/Dhaka'
    )
  );
  assert.ok(bdScoped.scopedReports.length >= 2);
  assert.ok(bdScoped.scopedReports.every((r) => r.country === 'Bangladesh'));
  assert.ok(bdScoped.scopedReminders.length >= 3);
  assert.ok(bdScoped.scopedReminders.every((r) => r.country === 'Bangladesh'));
  assert.ok(bdScoped.scopedNotifications.every((n) => n.country === 'Bangladesh'));

  const usScoped = getCountryScopedClinicalData({
    selectedCountry: 'United States',
    isAuthenticated: false,
    currentUser: DEMO_USERS[0],
    patients: DEMO_PATIENTS,
    appointments: DEMO_APPOINTMENTS,
    reports: DEMO_REPORTS,
    reminders: DEMO_REMINDERS,
    notifications: DEMO_NOTIFICATIONS,
    demoUsers: DEMO_USERS,
  });

  assert.equal(usScoped.scopedUser.country, 'United States');
  assert.ok(usScoped.scopedPatientProfile.fullName.includes('Ariana Mercer'));
  assert.ok(
    usScoped.scopedAppointments.every(
      (a) => a.country === 'United States' && a.currency === 'USD'
    )
  );

  const caScoped = getCountryScopedClinicalData({
    selectedCountry: 'Canada',
    isAuthenticated: false,
    currentUser: DEMO_USERS[0],
    patients: DEMO_PATIENTS,
    appointments: DEMO_APPOINTMENTS,
    reports: DEMO_REPORTS,
    reminders: DEMO_REMINDERS,
    notifications: DEMO_NOTIFICATIONS,
    demoUsers: DEMO_USERS,
  });

  assert.equal(caScoped.scopedUser.country, 'Canada');
  assert.ok(caScoped.scopedPatientProfile.fullName.includes('Clara Lindqvist'));
  assert.ok(
    caScoped.scopedAppointments.every(
      (a) => a.country === 'Canada' && a.currency === 'CAD'
    )
  );

  // Verify that when any user signs in with their own real Gmail account (isAuthenticated: true, isDemo: false),
  // getCountryScopedClinicalData resolves their real Gmail account and a non-demo PatientProfile
  const customGmailScoped = getCountryScopedClinicalData({
    selectedCountry: 'Bangladesh',
    isAuthenticated: true,
    currentUser: {
      uid: 'gmail-tanvir-ahmed-gmail-com',
      email: 'tanvir.ahmed@gmail.com',
      displayName: 'Tanvir Ahmed',
      role: 'patient',
      phone: '+880 1711-223344',
      consentAccepted: true,
      country: 'Bangladesh',
      division: 'Dhaka',
      district: 'Dhaka',
      area: 'Dhanmondi',
      isDemo: false,
      createdAt: '2026-04-01T00:00:00.000Z',
      updatedAt: '2026-04-01T00:00:00.000Z',
    },
    patients: DEMO_PATIENTS,
    appointments: DEMO_APPOINTMENTS,
    reports: DEMO_REPORTS,
    reminders: DEMO_REMINDERS,
    notifications: DEMO_NOTIFICATIONS,
    demoUsers: DEMO_USERS,
  });

  assert.equal(customGmailScoped.scopedUser.email, 'tanvir.ahmed@gmail.com');
  assert.equal(customGmailScoped.scopedUser.displayName, 'Tanvir Ahmed');
  assert.equal(customGmailScoped.scopedUser.isDemo, false);
  assert.equal(customGmailScoped.scopedPatientProfile.fullName, 'Tanvir Ahmed');
  assert.equal(customGmailScoped.scopedPatientProfile.isDemo, false);
});
