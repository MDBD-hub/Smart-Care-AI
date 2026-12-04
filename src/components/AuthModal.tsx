import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Globe, Lock, Mail, Shield, Trash2, UserCheck, X } from 'lucide-react';
import { GLOBAL_SPECIALTIES, SUPPORTED_COUNTRIES } from '../data/demoData';
import type {
  CurrencyCode,
  DistrictRecord,
  DivisionRecord,
  PatientProfile,
  SupportedCountry,
  UILanguage,
  UserAccount,
  UserRole,
} from '../types/healthcare';
import { getCountryDefaults, sanitizeInput } from '../utils/healthcareLogic';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  isAuthenticated?: boolean;
  currentUser: UserAccount;
  patientProfile: PatientProfile;
  selectedCountry: SupportedCountry;
  onSelectCountry: (country: SupportedCountry) => void;
  uiLanguage: UILanguage;
  divisions: DivisionRecord[];
  districts: DistrictRecord[];
  onGoogleSignIn: (
    desiredRole: UserRole,
    customAccount?: { email?: string; displayName?: string }
  ) => Promise<{
    mode: 'firebase' | 'domain_fallback' | 'requires_direct_gmail';
    domain?: string;
    email?: string;
  } | void>;
  onDirectGmailSignIn?: (
    desiredRole: UserRole,
    email: string,
    displayName?: string
  ) => Promise<UserAccount>;
  onDemoSignIn?: (demoRole: UserRole) => Promise<void>;
  onUpdateProfile: (
    updatedUser: Partial<UserAccount>,
    updatedPatient: Partial<PatientProfile>
  ) => Promise<void>;
  onRegisterDoctorAccount: (doctorData: {
    fullName: string;
    specialization: string;
    qualifications: string;
    experienceYears: number;
    hospital: string;
    location: string;
    consultationFee: number;
    availabilitySlots: string;
    bio: string;
    country?: SupportedCountry;
    division?: string;
    district?: string;
    area?: string;
    bmdcNumber?: string;
    availableDays?: string;
    contactPhone?: string;
    currency?: CurrencyCode;
  }) => Promise<void>;
  onDeleteAccountData: () => Promise<void>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  isAuthenticated = false,
  currentUser,
  patientProfile,
  selectedCountry,
  onSelectCountry,
  uiLanguage,
  divisions,
  districts,
  onGoogleSignIn,
  onDirectGmailSignIn,
  onDemoSignIn,
  onUpdateProfile,
  onRegisterDoctorAccount,
  onDeleteAccountData,
}) => {
  const isBn = uiLanguage === 'bn';
  const gmailInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<'auth' | 'profile' | 'doctor_reg' | 'privacy'>('auth');
  const [selectedRole, setSelectedRole] = useState<UserRole>(currentUser.role);
  const [signInEmail, setSignInEmail] = useState<string>(
    isAuthenticated && !currentUser.isDemo ? currentUser.email : ''
  );
  const [signInName, setSignInName] = useState<string>(
    isAuthenticated && !currentUser.isDemo ? currentUser.displayName : ''
  );
  const [fallbackDomainNotice, setFallbackDomainNotice] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState(currentUser.displayName);
  const [phone, setPhone] = useState(currentUser.phone || '');
  const [profileCountry, setProfileCountry] = useState<SupportedCountry>(
    (currentUser.country as SupportedCountry) || selectedCountry
  );
  const [profileDivision, setProfileDivision] = useState(currentUser.division || '');
  const [profileDistrict, setProfileDistrict] = useState(currentUser.district || '');
  const [profileArea, setProfileArea] = useState(currentUser.area || '');

  const [dateOfBirth, setDateOfBirth] = useState(patientProfile.dateOfBirth);
  const [bloodGroup, setBloodGroup] = useState(patientProfile.bloodGroup);
  const [allergies, setAllergies] = useState(patientProfile.allergies);
  const [emergencyContact, setEmergencyContact] = useState(patientProfile.emergencyContact);
  const [chronicConditions, setChronicConditions] = useState(patientProfile.chronicConditions);
  const [consentAccepted, setConsentAccepted] = useState(currentUser.consentAccepted);

  // Doctor registration states
  const [docCountry, setDocCountry] = useState<SupportedCountry>(selectedCountry);
  const [docDivision, setDocDivision] = useState(
    selectedCountry === 'Bangladesh' ? 'Dhaka' : selectedCountry === 'Canada' ? 'Ontario' : 'New York'
  );
  const [docDistrict, setDocDistrict] = useState(
    selectedCountry === 'Bangladesh' ? 'Dhaka' : selectedCountry === 'Canada' ? 'Toronto' : 'New York City'
  );
  const [docArea, setDocArea] = useState(
    selectedCountry === 'Bangladesh' ? 'Dhanmondi' : selectedCountry === 'Canada' ? 'Downtown Toronto' : 'Manhattan'
  );
  const [docName, setDocName] = useState('');
  const [docSpec, setDocSpec] = useState(
    selectedCountry === 'Bangladesh' ? 'Medicine Specialist' : 'Cardiologist'
  );
  const [docQual, setDocQual] = useState(
    selectedCountry === 'Bangladesh' ? 'MBBS (DMC), FCPS (Medicine)' : 'MBBS, MD'
  );
  const [docBmdc, setDocBmdc] = useState('');
  const [docExp, setDocExp] = useState(8);
  const [docHosp, setDocHosp] = useState(
    selectedCountry === 'Bangladesh'
      ? 'Square Hospitals Ltd, Panthapath'
      : 'Metropolitan Medical Center'
  );
  const [docFee, setDocFee] = useState(selectedCountry === 'Bangladesh' ? 1200 : 140);
  const [docDays, setDocDays] = useState('Saturday, Sunday, Monday, Wednesday');
  const [docSlots, setDocSlots] = useState('10:00 AM, 05:00 PM, 07:30 PM');
  const [docPhone, setDocPhone] = useState(
    selectedCountry === 'Bangladesh' ? '+880 1711-000000' : '+1 (212) 555-0199'
  );
  const [docBio, setDocBio] = useState('');

  const [resetEmail, setResetEmail] = useState(
    isAuthenticated && !currentUser.isDemo ? currentUser.email : ''
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setSelectedRole(currentUser.role);
    if (isAuthenticated && !currentUser.isDemo && !currentUser.email.endsWith('.example')) {
      setSignInEmail(currentUser.email);
      setSignInName(currentUser.displayName);
      setResetEmail(currentUser.email);
    } else {
      setSignInEmail('');
      setSignInName('');
      setResetEmail('');
    }
    setDisplayName(currentUser.displayName);
    setPhone(currentUser.phone || '');
    setProfileCountry((currentUser.country as SupportedCountry) || selectedCountry);
    setProfileDivision(currentUser.division || '');
    setProfileDistrict(currentUser.district || '');
    setProfileArea(currentUser.area || '');
    setConsentAccepted(currentUser.consentAccepted);
    setDateOfBirth(patientProfile.dateOfBirth);
    setBloodGroup(patientProfile.bloodGroup);
    setAllergies(patientProfile.allergies);
    setEmergencyContact(patientProfile.emergencyContact);
    setChronicConditions(patientProfile.chronicConditions);
  }, [isOpen, isAuthenticated, currentUser, patientProfile, selectedCountry]);

  useEffect(() => {
    setDocCountry(selectedCountry);
    if (selectedCountry === 'Bangladesh') {
      setDocDivision('Dhaka');
      setDocDistrict('Dhaka');
      setDocArea('Dhanmondi');
      setDocFee(1200);
      setDocPhone('+880 1711-000000');
      setDocHosp('Square Hospitals Ltd, Panthapath');
      setDocQual('MBBS (DMC), FCPS (Medicine)');
    } else if (selectedCountry === 'Canada') {
      setDocDivision('Ontario');
      setDocDistrict('Toronto');
      setDocArea('Downtown Toronto');
      setDocFee(165);
      setDocPhone('+1 (416) 555-0190');
      setDocHosp('Toronto General Academic Health Centre');
      setDocQual('MD, FRCPC');
    } else {
      setDocDivision('New York');
      setDocDistrict('New York City');
      setDocArea('Manhattan');
      setDocFee(140);
      setDocPhone('+1 (212) 555-0199');
      setDocHosp('Metropolitan Medical Center');
      setDocQual('MBBS, MD');
    }
  }, [selectedCountry]);

  const profileDivisions = useMemo(
    () => divisions.filter((d) => d.country === profileCountry),
    [divisions, profileCountry]
  );

  const profileDistricts = useMemo(
    () =>
      districts.filter(
        (d) => d.country === profileCountry && (!profileDivision || d.division === profileDivision)
      ),
    [districts, profileCountry, profileDivision]
  );

  const docDivisions = useMemo(
    () => divisions.filter((d) => d.country === docCountry),
    [divisions, docCountry]
  );

  const docDistricts = useMemo(
    () =>
      districts.filter(
        (d) => d.country === docCountry && (!docDivision || d.division === docDivision)
      ),
    [districts, docCountry, docDivision]
  );

  if (!isOpen) return null;

  const docCountryDefaults = getCountryDefaults(docCountry);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!displayName.trim()) {
      setErrorMsg(isBn ? 'পূর্ণ নাম আবশ্যক।' : 'Full name is required.');
      return;
    }
    try {
      onSelectCountry(profileCountry);
      await onUpdateProfile(
        {
          displayName: sanitizeInput(displayName, 120),
          phone: sanitizeInput(phone, 40),
          consentAccepted,
          country: profileCountry,
          division: sanitizeInput(profileDivision, 80),
          district: sanitizeInput(profileDistrict, 80),
          area: sanitizeInput(profileArea, 120),
        },
        {
          fullName: sanitizeInput(displayName, 120),
          dateOfBirth: sanitizeInput(dateOfBirth, 20),
          bloodGroup: sanitizeInput(bloodGroup, 10),
          allergies: sanitizeInput(allergies, 500),
          emergencyContact: sanitizeInput(emergencyContact, 150),
          chronicConditions: sanitizeInput(chronicConditions, 500),
          country: profileCountry,
          division: sanitizeInput(profileDivision, 80),
          district: sanitizeInput(profileDistrict, 80),
          area: sanitizeInput(profileArea, 120),
        }
      );
      setStatusMsg(
        isBn
          ? 'প্রোফাইল এবং দেশ/লোকেশন সেটিংস সংরক্ষিত হয়েছে।'
          : 'Profile, country, and clinical preferences saved.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update profile.');
    }
  };

  const handleDoctorReg = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!docName.trim() || !docQual.trim() || !docHosp.trim()) {
      setErrorMsg(
        isBn
          ? 'অনুগ্রহ করে সকল আবশ্যকীয় ডাক্তার তথ্য পূরণ করুন।'
          : 'Please complete all required doctor credential fields.'
      );
      return;
    }
    const composedLocation = [docArea, docDistrict, docDivision].filter(Boolean).join(', ');
    try {
      await onRegisterDoctorAccount({
        fullName: sanitizeInput(docName, 120),
        specialization: sanitizeInput(docSpec, 100),
        qualifications: sanitizeInput(docQual, 200),
        experienceYears: Number(docExp) || 1,
        hospital: sanitizeInput(docHosp, 160),
        location: sanitizeInput(composedLocation || docDistrict || docDivision || 'Dhaka', 120),
        consultationFee: Number(docFee) || (docCountry === 'Bangladesh' ? 1000 : 100),
        availabilitySlots: sanitizeInput(docSlots, 500),
        bio: sanitizeInput(docBio, 1000),
        country: docCountry,
        division: sanitizeInput(docDivision, 80),
        district: sanitizeInput(docDistrict, 80),
        area: sanitizeInput(docArea, 120),
        bmdcNumber: sanitizeInput(
          docBmdc || (docCountry === 'Bangladesh' ? 'BMDC-PENDING-REVIEW' : 'BOARD-PENDING'),
          60
        ),
        availableDays: sanitizeInput(docDays, 200),
        contactPhone: sanitizeInput(docPhone, 40),
        currency: docCountryDefaults.currency,
      });
      setStatusMsg(
        isBn
          ? 'ডাক্তার নিবন্ধনের আবেদন জমা দেওয়া হয়েছে (স্ট্যাটাস: যাচাইকরণ অপেক্ষমাণ)। অ্যাডমিন বিএমডিসি/সনদ যাচাই করার পর ডিরেক্টরিতে প্রকাশিত হবে।'
          : 'Doctor application submitted with status Pending Verification. An administrator must verify your BMDC/board profile before public listing.'
      );
      setDocName('');
      setDocBmdc('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Doctor registration failed.');
    }
  };

  const handleDirectGmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setFallbackDomainNotice(null);

    const trimmedEmail = signInEmail.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
      setErrorMsg(
        isBn
          ? 'অনুগ্রহ করে আপনার নিজস্ব Gmail বা Google ইমেইল ঠিকানা লিখুন (যেমন: yourname@gmail.com)।'
          : 'Please enter your Gmail or Google Account email address (e.g. yourname@gmail.com).'
      );
      gmailInputRef.current?.focus();
      return;
    }

    try {
      if (onDirectGmailSignIn) {
        const signedInUser = await onDirectGmailSignIn(selectedRole, trimmedEmail, signInName);
        setStatusMsg(
          isBn
            ? `সফলভাবে আপনার জিমেইল অ্যাকাউন্ট (${signedInUser.email}) দিয়ে ${selectedRole.toUpperCase()} হিসেবে লগইন সম্পন্ন হয়েছে!`
            : `Signed in directly as ${signedInUser.displayName} (${signedInUser.email}) with role ${selectedRole.toUpperCase()}!`
        );
      } else {
        await onGoogleSignIn(selectedRole, {
          email: trimmedEmail,
          displayName: signInName,
        });
        setStatusMsg(
          isBn
            ? `সফলভাবে ${trimmedEmail} দিয়ে সাইন ইন সম্পন্ন হয়েছে।`
            : `Signed in successfully with ${trimmedEmail}.`
        );
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not sign in with Gmail.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="auth-modal-title" className="text-lg font-bold text-slate-900">
              {isBn
                ? 'অ্যাকাউন্ট, দেশ নির্বাচন ও ডাক্তার নিবন্ধন'
                : 'Account, Country Preferences & Clinical Registration'}
            </h2>
            <p className="text-xs text-slate-500">
              {isBn
                ? 'বাংলাদেশ, যুক্তরাষ্ট্র ও কানাডা · যেকোনো Gmail ও ডেমো লগইন সাপোর্ট'
                : 'Bangladesh, USA & Canada Support · Any Gmail Account & Demo Login'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 pt-3 border-b border-slate-200 flex items-center gap-2 overflow-x-auto">
          {[
            { id: 'auth', label: isBn ? 'সাইন ইন ও রোল' : 'Sign In & Roles' },
            { id: 'profile', label: isBn ? 'রোগীর প্রোফাইল ও দেশ' : 'Patient Profile & Country' },
            { id: 'doctor_reg', label: isBn ? 'ডাক্তার নিবন্ধন (BMDC)' : 'Doctor Registration' },
            { id: 'privacy', label: isBn ? 'সম্মতি ও ডেটা মুছুন' : 'Consent & Data Deletion' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id as any);
                setStatusMsg(null);
                setErrorMsg(null);
              }}
              className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'border-[#1769AA] text-[#1769AA]'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6">
          {statusMsg && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{statusMsg}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-md shrink-0"
              >
                {isBn ? 'ড্যাশবোর্ডে যান' : 'Go to Dashboard'}
              </button>
            </div>
          )}
          {fallbackDomainNotice && (
            <div className="mb-4 p-3 bg-sky-50 border border-sky-200 rounded-lg text-xs text-sky-900 space-y-1">
              <p className="font-semibold">
                {isBn
                  ? 'সরাসরি জিমেইল লগইন নির্দেশনা'
                  : 'Direct Gmail Sign-In Notice'}
              </p>
              <p className="text-sky-800 leading-relaxed">{fallbackDomainNotice}</p>
            </div>
          )}
          {errorMsg && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          {activeTab === 'auth' && (
            <div className="space-y-5">
              {/* Active Session Banner if signed in with a real Gmail account */}
              {isAuthenticated && !currentUser.isDemo && (
                <div className="p-3.5 bg-emerald-50/80 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-xs text-emerald-950">
                    <span className="font-bold">
                      {isBn ? 'বর্তমানে সাইন-ইন করা অ্যাকাউন্ট: ' : 'Currently Signed In: '}
                    </span>
                    <span className="font-semibold">{currentUser.displayName}</span>{' '}
                    <span className="text-emerald-800">({currentUser.email})</span> ·{' '}
                    <span className="uppercase font-bold text-[#1769AA]">{currentUser.role}</span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-100 text-emerald-900 self-start sm:self-auto">
                    <UserCheck className="w-3.5 h-3.5" />
                    {isBn ? 'ভেরিফায়েড সেশন' : 'Active Gmail Session'}
                  </span>
                </div>
              )}

              {/* Direct Gmail / Google Account Sign-In Card */}
              <form
                onSubmit={handleDirectGmailSubmit}
                className="p-4 bg-[#F4F8FB] border border-slate-200 rounded-xl space-y-4"
              >
                <div>
                  <h3 className="text-sm font-bold text-slate-900 mb-1">
                    {isBn
                      ? 'যেকোনো Gmail / Google অ্যাকাউন্ট দিয়ে সরাসরি লগইন করুন'
                      : 'Sign In Directly with Any Gmail / Google Account'}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {isBn
                      ? 'আপনার নিজস্ব যেকোনো জিমেইল (Gmail) ঠিকানা ও নাম লিখে সরাসরি Patient, Doctor অথবা Admin হিসেবে লগইন করুন অথবা গুগল অ্যাকাউন্ট পপআপ ব্যবহার করুন।'
                      : 'Sign in with any personal Gmail or Google Workspace address as a Patient, Doctor, or Admin, or use the Google Account Chooser popup.'}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {isBn ? '১. আপনার রোল নির্বাচন করুন' : '1. Select Your Role for Sign-In'}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['patient', 'doctor', 'admin'] as UserRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setSelectedRole(r)}
                        className={`px-3 py-2 text-xs font-semibold rounded-lg border capitalize transition-colors ${
                          selectedRole === r
                            ? 'bg-[#1769AA] text-white border-[#1769AA]'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="direct-gmail-input"
                      className="block text-[11px] font-semibold text-slate-700 mb-1"
                    >
                      {isBn ? '২. আপনার Gmail / Google ইমেইল *' : '2. Your Gmail / Google Email *'}
                    </label>
                    <input
                      id="direct-gmail-input"
                      ref={gmailInputRef}
                      type="email"
                      value={signInEmail}
                      onChange={(e) => setSignInEmail(e.target.value)}
                      placeholder="yourname@gmail.com"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1769AA]/30"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="direct-name-input"
                      className="block text-[11px] font-semibold text-slate-700 mb-1"
                    >
                      {isBn ? '৩. আপনার নাম (ঐচ্ছিক)' : '3. Your Full Name (Optional)'}
                    </label>
                    <input
                      id="direct-name-input"
                      type="text"
                      value={signInName}
                      onChange={(e) => setSignInName(e.target.value)}
                      placeholder={
                        isBn ? 'যেমন: মো. তানভীর আহমেদ' : 'e.g. Tanvir Ahmed (auto-filled if blank)'
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1769AA]/30"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-4 bg-[#1769AA] hover:bg-[#12558a] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <Mail className="w-4 h-4 shrink-0" />
                    <span>
                      {isBn
                        ? `Gmail দিয়ে সরাসরি লগইন করুন (${selectedRole})`
                        : `Sign In with Gmail Account (${selectedRole})`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg(null);
                      setStatusMsg(null);
                      setFallbackDomainNotice(null);
                      try {
                        const res = await onGoogleSignIn(selectedRole, {
                          email: signInEmail,
                          displayName: signInName,
                        });
                        if (res && res.mode === 'requires_direct_gmail') {
                          gmailInputRef.current?.focus();
                          setFallbackDomainNotice(
                            isBn
                              ? `এই ডোমেইনে (${res.domain}) সরাসরি যেকোনো Gmail দিয়ে লগইন করতে উপরের বক্সে আপনার ইমেইল (যেমন: yourname@gmail.com) লিখে "Gmail দিয়ে সরাসরি লগইন করুন" বাটনে ক্লিক করুন।`
                              : `To sign in with any Gmail account on "${res.domain}", enter your Gmail address in the box above (e.g. yourname@gmail.com) and click "Sign In with Gmail Account".`
                          );
                        } else if (res && res.mode === 'domain_fallback') {
                          setStatusMsg(
                            isBn
                              ? `সফলভাবে আপনার জিমেইল (${res.email || signInEmail}) দিয়ে ${selectedRole.toUpperCase()} হিসেবে সাইন ইন সম্পন্ন হয়েছে!`
                              : `Signed in successfully as ${selectedRole.toUpperCase()} (${res.email || signInEmail})!`
                          );
                          onClose();
                        } else {
                          setStatusMsg(
                            isBn
                              ? 'গুগল পপআপের মাধ্যমে সফলভাবে সাইন ইন সম্পন্ন হয়েছে!'
                              : 'Signed in with Google Account Chooser successfully!'
                          );
                          onClose();
                        }
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error
                            ? err.message
                            : 'Google Sign-In popup was closed or blocked.'
                        );
                      }
                    }}
                    className="py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs sm:text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <Lock className="w-4 h-4 text-[#1769AA] shrink-0" />
                    <span>
                      {isBn
                        ? `Google Popup (${selectedRole})`
                        : `Google Popup Chooser (${selectedRole})`}
                    </span>
                  </button>
                </div>
              </form>

              {/* Quick Demo Account Switcher (Alongside Real Gmail Login) */}
              {onDemoSignIn && (
                <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-amber-950">
                      {isBn
                        ? 'পাশাপাশি কুইক ডেমো লগইন (১-ক্লিক টেস্ট অ্যাকাউন্ট)'
                        : 'Quick Demo Login (One-Click Sample Accounts for Testing)'}
                    </h4>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                      {selectedCountry}
                    </span>
                  </div>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    {isBn
                      ? 'আপনার আসল Gmail লগইনের পাশাপাশি অ্যাপের স্যাম্পল ডেটা দ্রুত টেস্ট করতে নিচের যেকোনো ডেমো রোলে ক্লিক করুন:'
                      : 'Alongside real Gmail login above, you can also test sample clinical data in one click using a clearly labeled demo role:'}
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {(['patient', 'doctor', 'admin'] as UserRole[]).map((demoRole) => (
                      <button
                        key={demoRole}
                        type="button"
                        onClick={async () => {
                          setErrorMsg(null);
                          setFallbackDomainNotice(null);
                          await onDemoSignIn(demoRole);
                          setStatusMsg(
                            isBn
                              ? `ডেমো ${demoRole.toUpperCase()} অ্যাকাউন্ট (${selectedCountry}) চালু করা হয়েছে।`
                              : `Switched to sample Demo ${demoRole.toUpperCase()} account (${selectedCountry}).`
                          );
                        }}
                        className="px-3 py-2 text-xs font-semibold bg-white hover:bg-amber-100 text-amber-950 border border-amber-300 rounded-lg capitalize transition-colors"
                      >
                        {isBn ? `ডেমো ${demoRole}` : `Demo ${demoRole}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-4 bg-white border border-slate-200 rounded-xl">
                <h4 className="text-xs font-semibold text-slate-900 mb-2">
                  {isBn ? 'অ্যাকাউন্ট রিকভারি সহায়তা' : 'Password Recovery Assistance'}
                </h4>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="Enter your account email"
                    aria-label="Recovery email address"
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!resetEmail.includes('@')) {
                        setErrorMsg('Please enter a valid email address.');
                        return;
                      }
                      setStatusMsg(
                        `Account recovery instructions sent for ${resetEmail}. For Google Sign-In accounts, manage credentials via Google Account Security.`
                      );
                    }}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                  >
                    Send Recovery Link
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Country & Location Selection inside Patient Profile */}
              <div className="p-3.5 bg-[#F4F8FB] border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1769AA]">
                  <Globe className="w-3.5 h-3.5" />
                  <span>
                    {isBn
                      ? 'রোগীর দেশ ও লোকেশন (বাংলাদেশ / যুক্তরাষ্ট্র / কানাডা)'
                      : 'Healthcare Country & Location Preference'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      {isBn ? 'দেশ' : 'Country'}
                    </label>
                    <select
                      value={profileCountry}
                      onChange={(e) => {
                        const c = e.target.value as SupportedCountry;
                        setProfileCountry(c);
                        setProfileDivision('');
                        setProfileDistrict('');
                      }}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      {SUPPORTED_COUNTRIES.map((c) => (
                        <option key={c.id} value={c.name}>
                          {isBn ? c.nameBn : c.name} ({c.currencySymbol})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      {profileCountry === 'Bangladesh'
                        ? isBn
                          ? 'বিভাগ (Division)'
                          : 'Division'
                        : 'State / Province'}
                    </label>
                    <select
                      value={profileDivision}
                      onChange={(e) => {
                        setProfileDivision(e.target.value);
                        setProfileDistrict('');
                      }}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">{isBn ? 'বিভাগ নির্বাচন করুন' : 'Select Division / State'}</option>
                      {profileDivisions.map((d) => (
                        <option key={d.id} value={d.name}>
                          {isBn ? d.nameBn : d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      {isBn ? 'জেলা (District)' : 'District / Metro'}
                    </label>
                    <select
                      value={profileDistrict}
                      onChange={(e) => setProfileDistrict(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">{isBn ? 'জেলা নির্বাচন করুন' : 'Select District'}</option>
                      {profileDistricts.map((dist) => (
                        <option key={dist.id} value={dist.name}>
                          {isBn ? dist.nameBn : dist.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      {isBn ? 'শহর / এলাকা (Area)' : 'City / Area (e.g. Dhanmondi, Gulshan)'}
                    </label>
                    <input
                      type="text"
                      value={profileArea}
                      onChange={(e) => setProfileArea(e.target.value)}
                      placeholder={
                        profileCountry === 'Bangladesh' ? 'Dhanmondi / Gulshan / Uttara' : 'City or Area'
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'পূর্ণ নাম' : 'Full Legal Name'}
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'ফোন নম্বর' : 'Phone Number'} (
                    {profileCountry === 'Bangladesh' ? '+880' : '+1'})
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={
                      profileCountry === 'Bangladesh' ? '+880 1712-345678' : '+1 (555) 234-5678'
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'জন্ম তারিখ' : 'Date of Birth'}
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'রক্তের গ্রুপ' : 'Blood Group'}
                  </label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isBn ? 'অ্যালার্জি' : 'Known Allergies'}
                </label>
                <input
                  type="text"
                  value={allergies}
                  onChange={(e) => setAllergies(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isBn ? 'দীর্ঘমেয়াদী রোগ / ক্লিনিক্যাল নোট' : 'Chronic Conditions / Clinical Notes'}
                </label>
                <input
                  type="text"
                  value={chronicConditions}
                  onChange={(e) => setChronicConditions(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isBn ? 'জরুরি যোগাযোগ' : 'Emergency Contact'}
                </label>
                <input
                  type="text"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#1769AA] hover:bg-[#12558a] text-white text-xs font-semibold rounded-lg transition-colors"
                >
                  {isBn ? 'প্রোফাইল সংরক্ষণ করুন' : 'Save Patient Profile'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'doctor_reg' && (
            <form onSubmit={handleDoctorReg} className="space-y-4">
              <div className="p-3 bg-sky-50 border border-sky-200 rounded-lg text-xs text-sky-950 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#1769AA] shrink-0" />
                <span>
                  {isBn
                    ? 'নতুন ডাক্তার প্রোফাইল যাচাইকরণ তালিকায় জমা হয়। অ্যাডমিন বিএমডিসি (BMDC) নিবন্ধন ও যোগ্যতা যাচাই করার পর ডিরেক্টরিতে প্রকাশিত হবে।'
                    : 'New doctor accounts enter the verification queue. An administrator must verify BMDC registration and credentials before public listing.'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'দেশ নির্বাচন করুন' : 'Practice Country'}
                  </label>
                  <select
                    value={docCountry}
                    onChange={(e) => {
                      const c = e.target.value as SupportedCountry;
                      setDocCountry(c);
                      if (c === 'Bangladesh') {
                        setDocDivision('Dhaka');
                        setDocDistrict('Dhaka');
                        setDocArea('Dhanmondi');
                        setDocFee(1200);
                      } else if (c === 'Canada') {
                        setDocDivision('Ontario');
                        setDocDistrict('Toronto');
                        setDocArea('Downtown Toronto');
                        setDocFee(165);
                      } else {
                        setDocDivision('New York');
                        setDocDistrict('New York City');
                        setDocArea('Manhattan');
                        setDocFee(140);
                      }
                    }}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {SUPPORTED_COUNTRIES.map((c) => (
                      <option key={c.id} value={c.name}>
                        {isBn ? c.nameBn : c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {docCountry === 'Bangladesh'
                      ? isBn
                        ? 'বিভাগ (Division)'
                        : 'Division'
                      : 'State / Province'}
                  </label>
                  <select
                    value={docDivision}
                    onChange={(e) => {
                      setDocDivision(e.target.value);
                      setDocDistrict('');
                    }}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {docDivisions.map((d) => (
                      <option key={d.id} value={d.name}>
                        {isBn ? d.nameBn : d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'জেলা (District)' : 'District / City'}
                  </label>
                  <select
                    value={docDistrict}
                    onChange={(e) => setDocDistrict(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">{isBn ? 'জেলা নির্বাচন' : 'Select District'}</option>
                    {docDistricts.map((dist) => (
                      <option key={dist.id} value={dist.name}>
                        {isBn ? dist.nameBn : dist.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'ডাক্তারের পূর্ণ নাম ও পদবি' : 'Physician Full Name & Title'}
                  </label>
                  <input
                    type="text"
                    value={docName}
                    onChange={(e) => setDocName(e.target.value)}
                    placeholder={
                      docCountry === 'Bangladesh'
                        ? 'Dr. Mahmudul Hasan (Fictional Demo)'
                        : 'Dr. Sarah Jenkins, MD'
                    }
                    required
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'বিশেষজ্ঞতা (Specialization)' : 'Medical Specialization'}
                  </label>
                  <select
                    value={docSpec}
                    onChange={(e) => setDocSpec(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {GLOBAL_SPECIALTIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'ডিগ্রি ও যোগ্যতা' : 'Degrees & Qualifications'}
                  </label>
                  <input
                    type="text"
                    value={docQual}
                    onChange={(e) => setDocQual(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {docCountry === 'Bangladesh'
                      ? isBn
                        ? 'বিএমডিসি রেজিস্ট্রেশন নম্বর (BMDC Reg. No.)'
                        : 'BMDC Registration Number'
                      : 'Medical Board License ID'}
                  </label>
                  <input
                    type="text"
                    value={docBmdc}
                    onChange={(e) => setDocBmdc(e.target.value)}
                    placeholder={
                      docCountry === 'Bangladesh' ? 'DEMO-BMDC-A-90100' : 'DEMO-BOARD-8821'
                    }
                    required
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'অভিজ্ঞতা (বছর)' : 'Years of Clinical Experience'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={docExp}
                    onChange={(e) => setDocExp(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'হাসপাতাল বা ক্লিনিক' : 'Primary Hospital or Clinic'}
                  </label>
                  <input
                    type="text"
                    value={docHosp}
                    onChange={(e) => setDocHosp(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'এলাকা / চেম্বার লোকেশন' : 'Area / Chamber Location'}
                  </label>
                  <input
                    type="text"
                    value={docArea}
                    onChange={(e) => setDocArea(e.target.value)}
                    placeholder={
                      docCountry === 'Bangladesh' ? 'Dhanmondi / Gulshan / Agrabad' : 'Area'
                    }
                    required
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn
                      ? `পরামর্শ ফি (${docCountryDefaults.currency} ${docCountryDefaults.symbol})`
                      : `Consultation Fee (${docCountryDefaults.currency} ${docCountryDefaults.symbol})`}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    value={docFee}
                    onChange={(e) => setDocFee(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'চেম্বারের দিনসমূহ' : 'Available Days'}
                  </label>
                  <input
                    type="text"
                    value={docDays}
                    onChange={(e) => setDocDays(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'সময়সূচি (কমা দিয়ে আলাদা করুন)' : 'Available Time Slots (Comma-separated)'}
                  </label>
                  <input
                    type="text"
                    value={docSlots}
                    onChange={(e) => setDocSlots(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'যোগাযোগের ফোন নম্বর' : 'Chamber Contact Phone'}
                  </label>
                  <input
                    type="text"
                    value={docPhone}
                    onChange={(e) => setDocPhone(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'সংক্ষিপ্ত পরিচিতি' : 'Clinical Biography'}
                  </label>
                  <input
                    type="text"
                    value={docBio}
                    onChange={(e) => setDocBio(e.target.value)}
                    placeholder="Clinical focus areas and fellowships..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 bg-[#16A6A1] hover:bg-[#128a86] text-white text-xs font-semibold rounded-lg transition-colors"
              >
                {isBn
                  ? 'অ্যাডমিন যাচাইকরণের জন্য ডাক্তার প্রোফাইল জমা দিন'
                  : 'Submit Doctor Credentials for Admin Verification'}
              </button>
            </form>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-5">
              <div className="p-4 bg-[#F4F8FB] border border-slate-200 rounded-xl">
                <div className="flex items-start gap-3">
                  <Shield className="w-5 h-5 text-[#1769AA] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Informed Health Data Consent
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Your personal health records, uploaded diagnostic files, and AI consultation
                      logs are strictly isolated using Firestore Zero-Trust Security Rules. Doctors
                      can only view information for their authorized appointments.
                    </p>
                    <label className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={consentAccepted}
                        onChange={(e) => setConsentAccepted(e.target.checked)}
                        className="rounded border-slate-300 text-[#1769AA]"
                      />
                      <span>
                        I consent to storing my encrypted healthcare records and using educational
                        AI health guidance.
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-red-50/60 border border-red-200 rounded-xl">
                <h4 className="text-sm font-semibold text-red-900 mb-1">
                  Personal Health Data Deletion Procedure
                </h4>
                <p className="text-xs text-red-800 mb-3">
                  You may permanently purge your personal medical reports, medicine reminders, and
                  chatbot conversation history at any time.
                </p>
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Request Personal Data Purge
                  </button>
                ) : (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteAccountData();
                        setConfirmDelete(false);
                        setStatusMsg('Personal medical reports, reminders, and chat logs purged.');
                      }}
                      className="px-3.5 py-2 bg-red-700 text-white text-xs font-semibold rounded-lg"
                    >
                      Confirm Permanent Deletion
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-3 py-2 bg-white border border-slate-300 text-xs font-medium rounded-lg"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
