import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bot,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  HeartPulse,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Pill,
  Search,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { CLINICAL_HERO_IMAGE } from '../data/demoData';
import type {
  AppSection,
  Appointment,
  DoctorProfile,
  HospitalRecord,
  MedicalReport,
  MedicineReminder,
  PatientProfile,
  SupportedCountry,
  UILanguage,
  UserAccount,
  UserRole,
} from '../types/healthcare';
import {
  filterDoctorsByCountryAndCriteria,
  filterHospitalsByCountryAndCriteria,
  formatCurrency,
  formatTimeInTimezone,
  getCountryDefaults,
} from '../utils/healthcareLogic';

interface PatientDashboardProps {
  currentUser: UserAccount;
  patientProfile: PatientProfile;
  appointments: Appointment[];
  reports: MedicalReport[];
  reminders: MedicineReminder[];
  doctors: DoctorProfile[];
  hospitals: HospitalRecord[];
  isAuthenticated: boolean;
  selectedCountry: SupportedCountry;
  onSelectCountry: (country: SupportedCountry) => void;
  uiLanguage: UILanguage;
  onNavigate: (section: AppSection) => void;
  onQuickSearchDoctor: (query: string) => void;
  onMarkMedicineTaken: (reminderId: string) => void;
  onOpenProfileModal: () => void;
  onDirectGmailSignIn?: (
    desiredRole: UserRole,
    email: string,
    displayName?: string
  ) => Promise<UserAccount>;
  onGoogleSignIn?: (
    desiredRole: UserRole,
    customAccount?: { email?: string; displayName?: string }
  ) => Promise<unknown>;
  onSwitchRole?: (role: UserRole) => void;
  onSignOut?: () => void;
}

export const PatientDashboard: React.FC<PatientDashboardProps> = ({
  currentUser,
  patientProfile,
  appointments,
  reports,
  reminders,
  doctors,
  hospitals,
  isAuthenticated,
  selectedCountry,
  onSelectCountry,
  uiLanguage,
  onNavigate,
  onQuickSearchDoctor,
  onMarkMedicineTaken,
  onOpenProfileModal,
  onDirectGmailSignIn,
  onGoogleSignIn,
  onSwitchRole,
  onSignOut,
}) => {
  const [quickQuery, setQuickQuery] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [inlineEmail, setInlineEmail] = useState('');
  const [inlineName, setInlineName] = useState('');
  const [inlineRole, setInlineRole] = useState<UserRole>('patient');
  const [inlineError, setInlineError] = useState<string | null>(null);

  const isBn = uiLanguage === 'bn';
  const countryDefaults = getCountryDefaults(selectedCountry);
  const currentLocalTime = formatTimeInTimezone(new Date(), countryDefaults.timezone, uiLanguage);
  const isDemoPatientRecord = Boolean(!isAuthenticated || patientProfile.isDemo || currentUser.isDemo);
  const cleanPatientName = (
    !isDemoPatientRecord ? currentUser.displayName || patientProfile.fullName : patientProfile.fullName
  )
    .replace(' (Fictional Demo Record)', '')
    .replace(' (Fictional Demo Patient)', '');

  const countryDoctors = filterDoctorsByCountryAndCriteria(doctors, {
    selectedCountry,
    globalSearch: false,
    onlyVerified: true,
  });

  const countryHospitals = filterHospitalsByCountryAndCriteria(hospitals, {
    selectedCountry,
    globalSearch: false,
  });

  const upcomingAppointments = appointments.filter(
    (a) => a.status === 'Confirmed' || a.status === 'Pending'
  );
  const activeReminders = reminders.filter((r) => r.active);
  const totalDosesLogged = reminders.reduce((acc, r) => acc + r.takenCount, 0);

  // 7-Day Medication Adherence & Resting Blood Pressure Trend Data
  const weeklyActivity = [
    { day: isBn ? 'সোম' : 'Mon', adherence: 100, systolicBp: 118, widthClass: 'w-full' },
    { day: isBn ? 'মঙ্গল' : 'Tue', adherence: 100, systolicBp: 116, widthClass: 'w-full' },
    { day: isBn ? 'বুধ' : 'Wed', adherence: 90, systolicBp: 121, widthClass: 'w-[90%]' },
    { day: isBn ? 'বৃহঃ' : 'Thu', adherence: 100, systolicBp: 117, widthClass: 'w-full' },
    { day: isBn ? 'শুক্র' : 'Fri', adherence: 100, systolicBp: 115, widthClass: 'w-full' },
    { day: isBn ? 'শনি' : 'Sat', adherence: 95, systolicBp: 119, widthClass: 'w-[95%]' },
    { day: isBn ? 'রবি' : 'Sun', adherence: 100, systolicBp: 116, widthClass: 'w-full' },
  ];

  const avgAdherence = Math.round(
    weeklyActivity.reduce((sum, d) => sum + d.adherence, 0) / weeklyActivity.length
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onQuickSearchDoctor(quickQuery);
    onNavigate('doctors');
  };

  const handleInlineGmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setInlineError(null);
    const trimmed = inlineEmail.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@') || !trimmed.includes('.')) {
      setInlineError(
        isBn
          ? 'অনুগ্রহ করে আপনার Gmail বা Google ইমেইল লিখুন (যেমন: yourname@gmail.com)'
          : 'Please enter your Gmail or Google email address (e.g. yourname@gmail.com)'
      );
      return;
    }
    try {
      if (onDirectGmailSignIn) {
        await onDirectGmailSignIn(inlineRole, trimmed, inlineName);
      } else if (onGoogleSignIn) {
        await onGoogleSignIn(inlineRole, { email: trimmed, displayName: inlineName });
      }
      setInlineEmail('');
      setInlineName('');
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : 'Sign-in failed.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Direct 1-Step Google / Gmail Sign-In Card when in Demo Mode, or Verified Account Bar when Signed In */}
      {isDemoPatientRecord ? (
        <div
          role="status"
          className="bg-amber-50/90 border border-amber-200 rounded-xl p-4 space-y-3 text-xs text-amber-950"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start sm:items-center gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <span className="font-bold">
                  {isBn
                    ? 'কাল্পনিক ডেমো মোড চালু আছে — আপনার নিজস্ব Gmail দিয়ে সরাসরি লগইন করুন: '
                    : 'Fictional Demo Patient Record — Sign in directly with your Gmail / Google Account below: '}
                </span>
                <span>
                  {isBn
                    ? `বর্তমানে স্যাম্পল ডেমো প্রোফাইল (${cleanPatientName}, ${selectedCountry}) দেখানো হচ্ছে। নিচের বক্সে আপনার যেকোনো Gmail লিখে ১-ক্লিকে নিজের প্রোফাইলে লগইন করুন।`
                    : `Currently previewing sample profile (${cleanPatientName}, ${selectedCountry}). Enter any Gmail address below to sign in immediately.`}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenProfileModal}
              className="px-3 py-1.5 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg font-semibold transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              {isBn ? 'সকল লগইন অপশন' : 'More Sign-In Options'}
            </button>
          </div>

          <form
            onSubmit={handleInlineGmailLogin}
            className="pt-2.5 border-t border-amber-200/80 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
          >
            <div className="sm:col-span-4">
              <input
                type="email"
                value={inlineEmail}
                onChange={(e) => setInlineEmail(e.target.value)}
                placeholder={isBn ? 'আপনার Gmail লিখুন (yourname@gmail.com)' : 'Enter your Gmail (yourname@gmail.com)'}
                aria-label="Your Gmail or Google Account email"
                className="w-full px-3 py-2 text-xs bg-white text-slate-900 border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
              />
            </div>
            <div className="sm:col-span-3">
              <input
                type="text"
                value={inlineName}
                onChange={(e) => setInlineName(e.target.value)}
                placeholder={isBn ? 'আপনার নাম (ঐচ্ছিক)' : 'Your Full Name (optional)'}
                aria-label="Your full name"
                className="w-full px-3 py-2 text-xs bg-white text-slate-900 border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
              />
            </div>
            <div className="sm:col-span-2">
              <select
                value={inlineRole}
                onChange={(e) => setInlineRole(e.target.value as UserRole)}
                aria-label="Select sign-in role"
                className="w-full px-2.5 py-2 text-xs font-semibold bg-white text-slate-900 border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
              >
                <option value="patient">{isBn ? 'রোল: Patient' : 'Role: Patient'}</option>
                <option value="doctor">{isBn ? 'রোল: Doctor' : 'Role: Doctor'}</option>
                <option value="admin">{isBn ? 'রোল: Admin' : 'Role: Admin'}</option>
              </select>
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full py-2 px-3.5 bg-[#1769AA] hover:bg-[#12558a] text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>{isBn ? 'Gmail দিয়ে লগইন করুন' : 'Continue with Gmail'}</span>
              </button>
            </div>
          </form>

          {inlineError && (
            <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5">
              {inlineError}
            </p>
          )}
        </div>
      ) : (
        <div
          role="status"
          className="bg-emerald-50/90 border border-emerald-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-950"
        >
          <div className="flex items-center gap-2.5 flex-wrap">
            <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              <strong className="font-bold">
                {isBn ? 'সাইন-ইন করা Google / Gmail অ্যাকাউন্ট: ' : 'Signed In Google / Gmail Account: '}
              </strong>
              <span className="font-semibold">{currentUser.displayName}</span>{' '}
              <span className="text-emerald-800">({currentUser.email})</span> ·{' '}
              <span className="uppercase font-bold text-[#1769AA]">{currentUser.role}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {onSwitchRole && (
              <div className="inline-flex items-center gap-1 bg-white border border-emerald-200 rounded-lg p-0.5">
                {(['patient', 'doctor', 'admin'] as UserRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onSwitchRole(r)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded capitalize transition-colors ${
                      currentUser.role === r
                        ? 'bg-[#1769AA] text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={onOpenProfileModal}
              className="px-3 py-1.5 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-lg font-semibold transition-colors whitespace-nowrap"
            >
              {isBn ? 'প্রোফাইল এডিট' : 'Edit Profile'}
            </button>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="px-3 py-1.5 bg-white hover:bg-red-50 text-red-700 border border-red-200 rounded-lg font-semibold transition-colors inline-flex items-center gap-1 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isBn ? 'লগআউট' : 'Sign Out'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Hero Split Banner: Welcome Message + Quick Doctor Search + Clinical Facility Visual */}
      <section
        aria-label="Patient Clinical Overview Hero"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#1769AA] font-semibold mb-2.5">
                <span className="inline-flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5" />
                  <span>
                    {selectedCountry === 'Bangladesh'
                      ? isBn
                        ? 'বাংলাদেশ হেলথকেয়ার নেটওয়ার্ক (BDT ৳)'
                        : 'Bangladesh Healthcare Network (BDT ৳)'
                      : selectedCountry === 'Canada'
                        ? isBn
                          ? 'কানাডা হেলথকেয়ার নেটওয়ার্ক (CAD CA$)'
                          : 'Canada Healthcare Network (CAD CA$)'
                        : isBn
                          ? 'যুক্তরাষ্ট্র হেলথকেয়ার নেটওয়ার্ক (USD $)'
                          : 'United States Healthcare Network (USD $)'}
                  </span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-slate-600">{currentLocalTime}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {isBn ? 'রক্তের গ্রুপ' : 'Blood Group'} {patientProfile.bloodGroup}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  {isBn ? `স্বাগতম, ${cleanPatientName}` : `Welcome back, ${cleanPatientName}`}
                </h1>
                {isDemoPatientRecord ? (
                  <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-md">
                    {isBn ? 'কাল্পনিক ডেমো প্রোফাইল' : 'Fictional Demo Patient'}
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{currentUser.email}</span>
                  </span>
                )}
              </div>

              <p className="mt-2 text-sm text-slate-600 max-w-2xl leading-relaxed">
                {isBn
                  ? 'আপনার বিশেষজ্ঞ চিকিৎসকের অ্যাপয়েন্টমেন্ট পরিচালনা করুন, সহজ বাংলায় মেডিকেল রিপোর্টের এআই ব্যাখ্যা দেখুন এবং দৈনিক ওষুধের রিমাইন্ডার ট্র্যাক করুন।'
                  : 'Manage your upcoming specialist appointments, review plain-language AI explanations of your diagnostic reports, and stay on track with daily medication reminders.'}
              </p>

              {/* Country-Consistent Patient Location & Contact Bar */}
              <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-600 bg-[#F8FBFE] border border-slate-200/80 rounded-lg px-3.5 py-2">
                <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                  <MapPin className="w-3.5 h-3.5 text-[#1769AA]" />
                  <span>
                    {patientProfile.area ? `${patientProfile.area}, ` : ''}
                    {patientProfile.district ? `${patientProfile.district}, ` : ''}
                    {patientProfile.division ? `${patientProfile.division}, ` : ''}
                    {patientProfile.country || selectedCountry}
                    {patientProfile.postalCode ? ` (${patientProfile.postalCode})` : ''}
                  </span>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  |
                </span>
                <span className="inline-flex items-center gap-1 font-mono-tabular text-slate-700">
                  <Phone className="w-3.5 h-3.5 text-[#16A6A1]" />
                  <span>
                    {currentUser.phone ||
                      (selectedCountry === 'Bangladesh'
                        ? '+880 1712-000111'
                        : selectedCountry === 'Canada'
                          ? '+1 (416) 555-0142'
                          : '+1 (555) 014-2890')}
                  </span>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  |
                </span>
                <span className="font-mono-tabular text-slate-600">
                  {isBn ? 'মুদ্রা:' : 'Currency:'} {countryDefaults.currency} ({countryDefaults.symbol})
                </span>
              </div>

              {/* Quick Country Selector Buttons inside Hero */}
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-600">
                  {isBn ? 'সক্রিয় দেশ নির্বাচন:' : 'Active Country:'}
                </span>
                {(['Bangladesh', 'United States', 'Canada'] as SupportedCountry[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onSelectCountry(c)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg font-semibold transition-colors ${
                      selectedCountry === c
                        ? 'bg-[#1769AA] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {c === 'Bangladesh'
                      ? isBn
                        ? 'বাংলাদেশ (BDT ৳)'
                        : 'Bangladesh (BDT ৳)'
                      : c === 'Canada'
                        ? isBn
                          ? 'কানাডা (CAD CA$)'
                          : 'Canada (CAD CA$)'
                        : isBn
                          ? 'যুক্তরাষ্ট্র (USD $)'
                          : 'United States (USD $)'}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Doctor Search Form */}
            <form onSubmit={handleSearchSubmit} className="mt-6">
              <label
                htmlFor="quick-doctor-search"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                {isBn
                  ? `${selectedCountry === 'Bangladesh' ? 'বাংলাদেশ' : selectedCountry}-এর বিশেষজ্ঞ চিকিৎসক খুঁজুন`
                  : `Quick Doctor & Specialist Search (${selectedCountry})`}
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="quick-doctor-search"
                    type="text"
                    value={quickQuery}
                    onChange={(e) => setQuickQuery(e.target.value)}
                    placeholder={
                      selectedCountry === 'Bangladesh'
                        ? isBn
                          ? 'ডাক্তারের নাম, কার্ডিওলজিস্ট, ধানমন্ডি, গুলশান, চট্টগ্রাম বা বিএমডিসি নং লিখুন...'
                          : 'Search Bangladesh doctors by name, Cardiologist, Dhanmondi, Gulshan, Chattogram...'
                        : 'Search by doctor name, Cardiology, Neurology, Pediatrics...'
                    }
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#F8FBFE] focus:bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1769AA] transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2.5 bg-[#1769AA] hover:bg-[#12558a] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {isBn ? 'চিকিৎসক খুঁজুন' : 'Find Doctors'}
                </button>
              </div>
            </form>

            {/* AI Health Assistant & Chatbot Shortcuts */}
            <div className="mt-6 pt-5 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#16A6A1] hover:bg-[#128a86] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {isBn
                    ? 'এআই হেলথ অ্যাসিস্ট্যান্ট ও রিপোর্ট ব্যাখ্যা'
                    : 'Open AI Health Assistant & Report Explainer'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('chatbot')}
                className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                <Bot className="w-4 h-4 text-[#1769AA] shrink-0" />
                <span>
                  {isBn
                    ? 'এআই স্বাস্থ্য চ্যাটবট (বাংলা / English)'
                    : 'Ask AI Healthcare Chatbot (EN / বাংলা)'}
                </span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[260px] bg-slate-900">
            {!heroImgFailed ? (
              <img
                src={CLINICAL_HERO_IMAGE}
                alt="SmartCare AI Modern Digital Clinic Consultation Room"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#1769AA] to-[#16A6A1] flex items-center justify-center p-6 text-white">
                <HeartPulse className="w-12 h-12 opacity-80" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/60 to-slate-950/20 flex flex-col justify-end p-6 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-sky-200 font-mono-tabular">
                  {isBn ? 'রোগীর ক্লিনিক্যাল সারসংক্ষেপ' : 'Patient Profile Summary'} · DOB{' '}
                  {patientProfile.dateOfBirth}
                </p>
                {isDemoPatientRecord && (
                  <span className="text-[11px] font-mono-tabular text-amber-300">
                    {isBn ? 'ডেমো রেকর্ড' : 'Demo Record'}
                  </span>
                )}
              </div>
              <p className="text-sm font-bold text-white mt-1">
                {cleanPatientName} · {patientProfile.area ? `${patientProfile.area}, ` : ''}
                {patientProfile.division || patientProfile.country || selectedCountry}
              </p>
              <p className="text-xs text-slate-200 mt-1">
                <strong className="text-white">{isBn ? 'অ্যালার্জি:' : 'Allergies:'}</strong>{' '}
                {patientProfile.allergies || 'None reported'}
              </p>
              <p className="text-xs text-slate-200 mt-0.5">
                <strong className="text-white">{isBn ? 'দীর্ঘমেয়াদী রোগ:' : 'Conditions:'}</strong>{' '}
                {patientProfile.chronicConditions || 'None listed'}
              </p>
              <p className="text-xs text-slate-200 mt-0.5 font-mono-tabular">
                <strong className="text-white">{isBn ? 'জরুরি যোগাযোগ:' : 'Emergency Contact:'}</strong>{' '}
                {patientProfile.emergencyContact || 'Not specified'}
              </p>
              <button
                type="button"
                onClick={onOpenProfileModal}
                className="mt-3 self-start text-xs font-semibold text-teal-300 hover:text-teal-200 underline underline-offset-4 transition-colors"
              >
                {isBn
                  ? 'রোগীর প্রোফাইল ও দেশ/অবস্থান পরিবর্তন করুন'
                  : 'Edit Patient Profile & Country/Location'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column KPI Strip Below Hero */}
      <section aria-label="Key Clinical Metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>{isBn ? 'আসন্ন অ্যাপয়েন্টমেন্ট' : 'Upcoming Appointments'}</span>
            <Calendar className="w-4 h-4 text-[#1769AA]" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-slate-900 font-mono-tabular">
            {upcomingAppointments.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono-tabular">
            {upcomingAppointments[0]
              ? `${isBn ? 'পরবর্তী:' : 'Next:'} ${upcomingAppointments[0].appointmentDate} · ${upcomingAppointments[0].timeSlot}`
              : isBn
                ? 'কোনো আসন্ন অ্যাপয়েন্টমেন্ট নেই'
                : 'No upcoming visits scheduled'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>{isBn ? 'সংরক্ষিত মেডিকেল রিপোর্ট' : 'Medical Reports Stored'}</span>
            <FileText className="w-4 h-4 text-[#16A6A1]" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-slate-900 font-mono-tabular">
            {reports.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {isBn
              ? 'নিরাপদ রিপোর্ট ও সহজ ভাষায় এআই সারসংক্ষেপ'
              : 'Encrypted metadata & plain-language AI insights'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>{isBn ? 'সক্রিয় ওষুধের রিমাইন্ডার' : 'Active Medicine Schedules'}</span>
            <Pill className="w-4 h-4 text-[#1769AA]" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-slate-900 font-mono-tabular">
            {activeReminders.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono-tabular">
            {isBn
              ? `মোট ${totalDosesLogged} বার ওষুধ গ্রহণ রেকর্ড করা হয়েছে`
              : `${totalDosesLogged} total doses marked as taken`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>
              {isBn
                ? `${selectedCountry === 'Bangladesh' ? 'বাংলাদেশের' : selectedCountry} বিশেষজ্ঞ`
                : `${selectedCountry} Specialists`}
            </span>
            <Stethoscope className="w-4 h-4 text-[#16A6A1]" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-slate-900 font-mono-tabular">
            {countryDoctors.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {isBn
              ? `${countryHospitals.length}টি হাসপাতাল ও ক্লিনিক (${countryDefaults.currency} ${countryDefaults.symbol})`
              : `Across ${countryHospitals.length} centers (${countryDefaults.currency} ${countryDefaults.symbol})`}
          </p>
        </div>
      </section>

      {/* 2-Column Main Workspace Grid: Upcoming Appointments & Medicine Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 7 cols: Upcoming Appointments */}
        <section
          aria-label="Upcoming Appointments List"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/80 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {isBn ? 'আসন্ন অ্যাপয়েন্টমেন্ট তালিকা' : 'Upcoming Appointments'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isBn
                    ? `স্থানীয় সময় অঞ্চল: ${countryDefaults.timezone} · মুদ্রা: ${countryDefaults.currency} (${countryDefaults.symbol})`
                    : `Local Timezone: ${countryDefaults.timezone} · Currency: ${countryDefaults.currency} (${countryDefaults.symbol})`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('doctors')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769AA] hover:underline whitespace-nowrap shrink-0"
              >
                <span>{isBn ? 'নতুন অ্যাপয়েন্টমেন্ট' : 'Book New Visit'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {upcomingAppointments.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl bg-[#F8FBFE]">
                <p className="text-sm font-semibold text-slate-700">
                  {isBn ? 'কোনো আসন্ন অ্যাপয়েন্টমেন্ট নেই' : 'No upcoming appointments'}
                </p>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  {isBn
                    ? 'বিশেষজ্ঞ চিকিৎসকদের তালিকা দেখে আপনার সুবিধাজনক সময় বুক করুন।'
                    : 'Browse verified specialists to book a consultation time slot.'}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('doctors')}
                  className="px-4 py-2 bg-[#1769AA] hover:bg-[#12558a] text-white text-xs font-semibold rounded-lg transition-colors"
                >
                  {isBn ? 'চিকিৎসক ডিরেক্টরি দেখুন' : 'Explore Doctor Directory'}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {upcomingAppointments.map((appt) => (
                  <div
                    key={appt.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono-tabular font-semibold text-slate-900">
                          {appt.appointmentDate} · {appt.timeSlot} (
                          {appt.timezone === 'Asia/Dhaka' || appt.country === 'Bangladesh'
                            ? 'BST'
                            : 'ET'}
                          )
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#1769AA]">{appt.specialization}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-teal-800">
                          {appt.consultationType ||
                            (isBn ? 'চেম্বার পরামর্শ' : 'In-Person Chamber')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular font-semibold text-slate-800">
                          {formatCurrency(
                            appt.consultationFee,
                            appt.currency || countryDefaults.currency,
                            appt.country || selectedCountry
                          )}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            appt.status === 'Confirmed'
                              ? 'text-emerald-700 font-semibold'
                              : 'text-amber-700 font-semibold'
                          }
                        >
                          {isBn ? 'অবস্থা:' : 'Status:'} {appt.status}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 mt-1">{appt.doctorName}</h3>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        {appt.hospital}
                        {appt.area ? ` (${appt.area}, ${appt.district || appt.division || ''})` : ''}{' '}
                        · {isBn ? 'কারণ:' : 'Reason:'} {appt.reason}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onNavigate('doctors')}
                        className="min-h-[36px] px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                      >
                        {isBn ? 'বুকিং পরিচালনা' : 'Manage Slot'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right 5 cols: Daily Medicine Reminders */}
        <section
          aria-label="Daily Medicine Reminders"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/80 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {isBn ? 'ওষুধের রিমাইন্ডার' : 'Medicine Reminders'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isBn
                    ? 'দৈনিক ওষুধের ডোজ রেকর্ড ও সময়সূচি অনুসরণ করুন'
                    : 'Log doses and track daily schedule adherence'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reminders')}
                className="text-xs font-semibold text-[#1769AA] hover:underline whitespace-nowrap shrink-0"
              >
                {isBn ? 'সব দেখুন' : 'Manage All'}
              </button>
            </div>

            {activeReminders.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl bg-[#F8FBFE]">
                <p className="text-sm font-semibold text-slate-700">
                  {isBn ? 'কোনো সক্রিয় ওষুধের রিমাইন্ডার নেই' : 'No active medicine reminders'}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('reminders')}
                  className="mt-3 px-4 py-2 bg-[#1769AA] hover:bg-[#12558a] text-white text-xs font-semibold rounded-lg transition-colors"
                >
                  {isBn ? 'রিমাইন্ডার যোগ করুন' : 'Add Reminder'}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {activeReminders.map((rem) => (
                  <div
                    key={rem.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <Clock className="w-3.5 h-3.5 text-[#16A6A1] shrink-0" />
                        <span className="font-mono-tabular font-semibold text-slate-900">
                          {rem.reminderTime}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{rem.frequency}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {isBn ? `${rem.takenCount} বার গৃহীত` : `Taken ${rem.takenCount}x`}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900 truncate mt-0.5">
                        {rem.medicineName}
                      </p>
                      <p className="text-xs text-slate-600 truncate">{rem.dosage}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onMarkMedicineTaken(rem.id)}
                      aria-label={`Mark ${rem.medicineName} as taken`}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isBn ? 'গৃহীত' : 'Mark Taken'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Bottom 3-Column Row: Recent Medical Reports + Country-Scoped Nearby Hospitals + Health Activity Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Recent Medical Reports (5 cols) */}
        <section
          aria-label="Recent Medical Reports"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6"
        >
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/80 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isBn ? 'সাম্প্রতিক মেডিকেল রিপোর্ট' : 'Recent Medical Reports'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isBn
                  ? 'ব্যক্তিগত ডায়াগনস্টিক রেকর্ড ও এআই ব্যাখ্যা'
                  : 'Private diagnostic records & AI summaries'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-[#1769AA] hover:underline whitespace-nowrap shrink-0"
            >
              {isBn ? 'আপলোড / সব দেখুন' : 'Upload / View All'}
            </button>
          </div>
          {reports.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              {isBn ? 'এখনও কোনো রিপোর্ট আপলোড করা হয়নি।' : 'No reports uploaded yet.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {reports.slice(0, 3).map((rep) => (
                <div key={rep.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#1769AA]">{rep.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{rep.reportDate}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {Math.round(rep.fileSize / 1024)} KB
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-1">{rep.title}</p>
                  {rep.aiSummary && (
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                      {rep.aiSummary}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Nearby Hospitals Preview Scoped to Active Country (4 cols) */}
        <section
          aria-label="Nearby Hospitals Preview"
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6"
        >
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/80 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isBn
                  ? `হাসপাতাল ডিরেক্টরি (${selectedCountry === 'Bangladesh' ? 'বাংলাদেশ' : selectedCountry})`
                  : `Hospitals (${selectedCountry})`}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isBn ? 'জরুরি ও বিশেষায়িত হাসপাতাল' : 'Emergency & specialist centers'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('hospitals')}
              className="text-xs font-semibold text-[#1769AA] hover:underline whitespace-nowrap shrink-0"
            >
              {isBn ? 'ম্যাপে খুঁজুন' : 'Open Map Finder'}
            </button>
          </div>
          <div className="divide-y divide-slate-200">
            {countryHospitals.slice(0, 3).map((h) => (
              <div key={h.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <MapPin className="w-3.5 h-3.5 text-[#1769AA] shrink-0" />
                  <span className="font-medium text-emerald-700">
                    {h.emergencyAvailable
                      ? isBn
                        ? '২৪/৭ জরুরি বিভাগ'
                        : '24/7 Emergency Ready'
                      : isBn
                        ? 'আউটপেশেন্ট ক্লিনিক'
                        : 'Outpatient Clinic'}
                  </span>
                  {h.division && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {h.area ? `${h.area}, ` : ''}
                        {h.district || h.division}
                      </span>
                    </>
                  )}
                </div>
                <p className="text-sm font-bold text-slate-900 mt-1">{h.name}</p>
                <p className="text-xs text-slate-600 mt-0.5">{h.address}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Health Activity & Medication Adherence Overview Chart (3 cols) */}
        <section
          aria-label="Health Activity and Medication Adherence Analytics"
          className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 mb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {isBn ? 'স্বাস্থ্য কার্যক্রম' : 'Health Activity'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isBn
                    ? '৭ দিনের ওষুধ গ্রহণ ও স্বাস্থ্য সচেতনতা হার'
                    : '7-Day Medication & Preventive Care Adherence'}
                </p>
              </div>
              <Activity className="w-4 h-4 text-[#16A6A1] shrink-0" />
            </div>

            {/* SVG Clinical Vitals & Adherence Sparkline Chart (Zero inline styles) */}
            <div className="mb-4 p-3 bg-[#F8FBFE] rounded-lg">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-slate-500">
                  {isBn ? 'সাপ্তাহিক গড় হার' : 'Weekly Mean Adherence'}
                </span>
                <strong className="font-mono-tabular text-[#1769AA]">{avgAdherence}%</strong>
              </div>
              <svg
                viewBox="0 0 240 64"
                role="img"
                aria-label="7-day medication adherence and blood pressure stability trend chart"
                className="w-full h-14 overflow-visible"
              >
                <title>7-Day Medication Adherence Trend</title>
                <line x1="0" y1="12" x2="240" y2="12" stroke="#E2E8F0" strokeDasharray="3 3" />
                <line x1="0" y1="36" x2="240" y2="36" stroke="#E2E8F0" strokeDasharray="3 3" />
                <line x1="0" y1="58" x2="240" y2="58" stroke="#CBD5E1" />
                <polyline
                  fill="none"
                  stroke="#1769AA"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points="14,14 50,14 86,24 122,14 158,14 194,19 230,14"
                />
                {[
                  { cx: 14, cy: 14 },
                  { cx: 50, cy: 14 },
                  { cx: 86, cy: 24 },
                  { cx: 122, cy: 14 },
                  { cx: 158, cy: 14 },
                  { cx: 194, cy: 19 },
                  { cx: 230, cy: 14 },
                ].map((pt, idx) => (
                  <circle
                    key={idx}
                    cx={pt.cx}
                    cy={pt.cy}
                    r="3.2"
                    fill="#FFFFFF"
                    stroke="#16A6A1"
                    strokeWidth="2"
                  />
                ))}
              </svg>
            </div>

            <div className="space-y-2.5">
              {weeklyActivity.map((item) => (
                <div key={item.day} className="flex items-center gap-3 text-xs">
                  <span className="w-10 font-mono-tabular text-slate-600 font-medium">
                    {item.day}
                  </span>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full bg-[#16A6A1] rounded-full ${item.widthClass}`} />
                  </div>
                  <span className="w-10 text-right font-mono-tabular font-semibold text-slate-800">
                    {item.adherence}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
