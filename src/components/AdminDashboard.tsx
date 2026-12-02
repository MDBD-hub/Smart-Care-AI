import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { GLOBAL_SPECIALTIES, SUPPORTED_COUNTRIES } from '../data/demoData';
import type {
  AdminLogItem,
  Appointment,
  AppointmentStatus,
  CurrencyCode,
  DistrictRecord,
  DivisionRecord,
  DoctorProfile,
  HospitalRecord,
  LocationAreaRecord,
  PatientProfile,
  SupportedCountry,
  UILanguage,
  UserAccount,
} from '../types/healthcare';
import {
  computeAdminAnalytics,
  formatCurrency,
  getCountryDefaults,
  sanitizeInput,
} from '../utils/healthcareLogic';

interface AdminDashboardProps {
  currentUser: UserAccount;
  patients: PatientProfile[];
  doctors: DoctorProfile[];
  appointments: Appointment[];
  hospitals: HospitalRecord[];
  divisions: DivisionRecord[];
  districts: DistrictRecord[];
  locations: LocationAreaRecord[];
  adminLogs: AdminLogItem[];
  selectedCountry: SupportedCountry;
  onSelectCountry: (country: SupportedCountry) => void;
  uiLanguage: UILanguage;
  onVerifyDoctor: (doctorId: string, verified: boolean) => Promise<void>;
  onAddDoctor: (doctorPayload: {
    fullName: string;
    specialization: string;
    qualifications: string;
    experienceYears: number;
    hospital: string;
    location: string;
    consultationFee: number;
    availabilitySlots: string;
    bio: string;
    country: SupportedCountry;
    division: string;
    district: string;
    area: string;
    bmdcNumber: string;
    availableDays: string;
    contactPhone: string;
    currency: CurrencyCode;
    verified: boolean;
  }) => Promise<void>;
  onDeleteDoctor: (doctorId: string) => Promise<void>;
  onDeletePatient: (patientId: string) => Promise<void>;
  onUpdateAppointmentStatus: (appointmentId: string, status: AppointmentStatus) => Promise<void>;
  onAddHospital: (
    hospital: Omit<HospitalRecord, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteHospital: (hospitalId: string) => Promise<void>;
  onAddLocation: (locPayload: Omit<LocationAreaRecord, 'id' | 'createdAt'>) => Promise<void>;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentUser,
  patients,
  doctors,
  appointments,
  hospitals,
  divisions,
  districts,
  locations,
  adminLogs,
  selectedCountry,
  uiLanguage,
  onVerifyDoctor,
  onAddDoctor,
  onDeleteDoctor,
  onDeletePatient,
  onUpdateAppointmentStatus,
  onAddHospital,
  onDeleteHospital,
  onAddLocation,
}) => {
  const isBn = uiLanguage === 'bn';
  const [activeTab, setActiveTab] = useState<
    'doctors' | 'patients' | 'appointments' | 'hospitals' | 'locations' | 'logs' | 'settings'
  >('doctors');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [divisionFilter, setDivisionFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  // Admin direct Add Doctor form state
  const [showAddDocForm, setShowAddDocForm] = useState(false);
  const [docCountry, setDocCountry] = useState<SupportedCountry>(selectedCountry);
  const [docDivision, setDocDivision] = useState(
    selectedCountry === 'Bangladesh' ? 'Dhaka' : selectedCountry === 'Canada' ? 'Ontario' : 'New York'
  );
  const [docDistrict, setDocDistrict] = useState(
    selectedCountry === 'Bangladesh' ? 'Dhaka' : selectedCountry === 'Canada' ? 'Toronto' : 'New York City'
  );
  const [docArea, setDocArea] = useState(
    selectedCountry === 'Bangladesh' ? 'Dhanmondi' : 'Midtown'
  );
  const [docName, setDocName] = useState('');
  const [docSpec, setDocSpec] = useState('Medicine Specialist');
  const [docQual, setDocQual] = useState('MBBS (DMC), FCPS (Medicine)');
  const [docBmdc, setDocBmdc] = useState('DEMO-BMDC-A-90250');
  const [docExp, setDocExp] = useState(10);
  const [docHosp, setDocHosp] = useState('Square Hospitals Ltd, Panthapath');
  const [docFee, setDocFee] = useState(selectedCountry === 'Bangladesh' ? 1200 : 150);
  const [docDays, setDocDays] = useState('Saturday, Sunday, Monday, Wednesday');
  const [docSlots, setDocSlots] = useState('10:00 AM, 05:00 PM, 07:30 PM');
  const [docPhone, setDocPhone] = useState('+880 1711-000100');

  // Hospital creation form state
  const [hospCountry, setHospCountry] = useState<SupportedCountry>(selectedCountry);
  const [hospDivision, setHospDivision] = useState(
    selectedCountry === 'Bangladesh' ? 'Dhaka' : 'New York'
  );
  const [hospDistrict, setHospDistrict] = useState(
    selectedCountry === 'Bangladesh' ? 'Dhaka' : 'New York City'
  );
  const [hospArea, setHospArea] = useState(
    selectedCountry === 'Bangladesh' ? 'Panthapath / Dhanmondi' : 'Manhattan'
  );
  const [hospName, setHospName] = useState('');
  const [hospAddress, setHospAddress] = useState('');
  const [hospPhone, setHospPhone] = useState(
    selectedCountry === 'Bangladesh' ? '+880 2-8144400' : '+1 (212) 555-0100'
  );
  const [hospLat, setHospLat] = useState(selectedCountry === 'Bangladesh' ? '23.7528' : '40.7580');
  const [hospLng, setHospLng] = useState(selectedCountry === 'Bangladesh' ? '90.3814' : '-73.9855');
  const [hospSpecs, setHospSpecs] = useState('Emergency Care, Internal Medicine, Cardiology');
  const [hospEmergency, setHospEmergency] = useState(true);

  // Location creation form state
  const [locCountry, setLocCountry] = useState<SupportedCountry>('Bangladesh');
  const [locDivision, setLocDivision] = useState('Dhaka');
  const [locDistrict, setLocDistrict] = useState('Dhaka');
  const [locArea, setLocArea] = useState('');
  const [locAreaBn, setLocAreaBn] = useState('');
  const [locPostal, setLocPostal] = useState('1209');

  // System settings state
  const [requireManualDoctorApproval, setRequireManualDoctorApproval] = useState(true);
  const [enforceStrictMedicalDisclaimer, setEnforceStrictMedicalDisclaimer] = useState(true);
  const [maxUploadSizeMb, setMaxUploadSizeMb] = useState(5);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null);

  const analytics = useMemo(
    () => computeAdminAnalytics(patients, doctors, appointments),
    [patients, doctors, appointments]
  );

  const availableDivisionsForFilter = useMemo(() => {
    if (countryFilter === 'ALL') return divisions;
    return divisions.filter((d) => d.country === countryFilter);
  }, [divisions, countryFilter]);

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return doctors.filter((d) => {
      const docC = d.country || 'United States';
      if (countryFilter !== 'ALL' && docC !== countryFilter) return false;
      if (divisionFilter && (d.division || '').toLowerCase() !== divisionFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        d.fullName.toLowerCase().includes(q) ||
        d.specialization.toLowerCase().includes(q) ||
        d.hospital.toLowerCase().includes(q) ||
        (d.bmdcNumber || '').toLowerCase().includes(q) ||
        (d.division || '').toLowerCase().includes(q) ||
        (d.district || '').toLowerCase().includes(q)
      );
    });
  }, [doctors, searchQuery, countryFilter, divisionFilter]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return patients.filter((p) => {
      const patC = p.country || 'United States';
      if (countryFilter !== 'ALL' && patC !== countryFilter) return false;
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.bloodGroup.toLowerCase().includes(q) ||
        p.chronicConditions.toLowerCase().includes(q)
      );
    });
  }, [patients, searchQuery, countryFilter]);

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return appointments.filter((a) => {
      const apptC = a.country || 'United States';
      if (countryFilter !== 'ALL' && apptC !== countryFilter) return false;
      if (!q) return true;
      return (
        a.patientName.toLowerCase().includes(q) ||
        a.doctorName.toLowerCase().includes(q) ||
        a.status.toLowerCase().includes(q)
      );
    });
  }, [appointments, searchQuery, countryFilter]);

  const filteredHospitals = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return hospitals.filter((h) => {
      const hospC = h.country || 'United States';
      if (countryFilter !== 'ALL' && hospC !== countryFilter) return false;
      if (divisionFilter && (h.division || '').toLowerCase() !== divisionFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.address.toLowerCase().includes(q) ||
        h.specialties.toLowerCase().includes(q) ||
        (h.division || '').toLowerCase().includes(q)
      );
    });
  }, [hospitals, searchQuery, countryFilter, divisionFilter]);

  const filteredLocations = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return locations.filter((l) => {
      if (countryFilter !== 'ALL' && l.country !== countryFilter) return false;
      if (divisionFilter && l.division.toLowerCase() !== divisionFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        l.area.toLowerCase().includes(q) ||
        l.district.toLowerCase().includes(q) ||
        l.division.toLowerCase().includes(q) ||
        (l.postalCode || '').toLowerCase().includes(q)
      );
    });
  }, [locations, searchQuery, countryFilter, divisionFilter]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return adminLogs.filter(
      (l) =>
        !q ||
        l.action.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q)
    );
  }, [adminLogs, searchQuery]);

  const handleAddDoctorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim() || !docHosp.trim()) return;
    const defaults = getCountryDefaults(docCountry);
    const composedLoc = [docArea, docDistrict, docDivision].filter(Boolean).join(', ');
    await onAddDoctor({
      fullName: sanitizeInput(docName, 120),
      specialization: sanitizeInput(docSpec, 100),
      qualifications: sanitizeInput(docQual, 200),
      experienceYears: Number(docExp) || 5,
      hospital: sanitizeInput(docHosp, 160),
      location: sanitizeInput(composedLoc || docDivision, 120),
      consultationFee: Number(docFee) || (docCountry === 'Bangladesh' ? 1000 : 150),
      availabilitySlots: sanitizeInput(docSlots, 500),
      bio: `Verified specialist practicing in ${composedLoc || docDivision}, ${docCountry}.`,
      country: docCountry,
      division: sanitizeInput(docDivision, 80),
      district: sanitizeInput(docDistrict, 80),
      area: sanitizeInput(docArea, 120),
      bmdcNumber: sanitizeInput(docBmdc || 'DEMO-BMDC-VERIFIED', 60),
      availableDays: sanitizeInput(docDays, 200),
      contactPhone: sanitizeInput(docPhone, 40),
      currency: defaults.currency,
      verified: true,
    });
    setDocName('');
    setShowAddDocForm(false);
  };

  const handleAddHospitalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hospName.trim() || !hospAddress.trim()) return;
    await onAddHospital({
      name: sanitizeInput(hospName, 160),
      address: sanitizeInput(hospAddress, 250),
      phone: sanitizeInput(
        hospPhone || (hospCountry === 'Bangladesh' ? '+880 2-8144400' : '+1 (212) 555-0100'),
        40
      ),
      emergencyAvailable: hospEmergency,
      lat: Number(hospLat) || (hospCountry === 'Bangladesh' ? 23.7528 : 40.7549),
      lng: Number(hospLng) || (hospCountry === 'Bangladesh' ? 90.3814 : -73.984),
      specialties: sanitizeInput(hospSpecs, 400),
      country: hospCountry,
      division: sanitizeInput(hospDivision, 80),
      district: sanitizeInput(hospDistrict, 80),
      area: sanitizeInput(hospArea, 120),
      source: 'admin_verified',
    });
    setHospName('');
    setHospAddress('');
  };

  const handleAddLocationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locArea.trim()) return;
    await onAddLocation({
      country: locCountry,
      division: sanitizeInput(locDivision, 80),
      district: sanitizeInput(locDistrict, 80),
      area: sanitizeInput(locArea, 120),
      areaBn: sanitizeInput(locAreaBn || locArea, 120),
      postalCode: sanitizeInput(locPostal, 20),
    });
    setLocArea('');
    setLocAreaBn('');
  };

  if (currentUser.role !== 'admin') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <ShieldCheck className="w-10 h-10 text-red-600 mx-auto mb-2" />
        <h2 className="text-lg font-bold text-slate-900">Administrator Authorization Required</h2>
        <p className="text-xs text-slate-600 mt-1">
          Only verified administrators can access system governance, doctor verification, and audit
          logs. Switch to the Admin role in the sidebar to inspect administrative workflows.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1769AA] mb-1">
              <ShieldCheck className="w-4 h-4" />
              <span>
                {isBn
                  ? 'মাল্টি-কান্ট্রি ক্লিনিক্যাল গভর্নেন্স ও বিএমডিসি যাচাইকরণ কনসোল'
                  : 'Multi-Country Clinical Governance & BMDC Verification Console'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {isBn
                ? 'স্মার্টকেয়ার এআই অ্যাডমিনিস্ট্রেশন প্যানেল'
                : 'SmartCare AI Administration Panel'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {isBn
                ? 'বাংলাদেশ, যুক্তরাষ্ট্র ও কানাডার ডাক্তার প্রোফাইল ও বিএমডিসি নিবন্ধন যাচাই করুন, হাসপাতাল ও বিভাগ/জেলা পরিচালনা করুন।'
                : 'Verify Bangladesh BMDC & international doctor credentials, manage hospitals across divisions/districts, and oversee appointments.'}
            </p>
          </div>
          <div className="text-xs text-slate-500 font-mono-tabular">
            Operator: <strong className="text-slate-900">{currentUser.email}</strong>
          </div>
        </div>
      </div>

      {/* 7 Required Analytics KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="p-4 bg-white border border-slate-200 rounded-xl">
          <span className="text-[11px] font-semibold text-slate-500 block">
            {isBn ? 'মোট রোগী' : 'Total Patients'}
          </span>
          <strong className="mt-1 block text-2xl font-bold text-slate-900 font-mono-tabular">
            {analytics.totalPatients}
          </strong>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl">
          <span className="text-[11px] font-semibold text-slate-500 block">
            {isBn ? 'মোট ডাক্তার' : 'Total Doctors'}
          </span>
          <strong className="mt-1 block text-2xl font-bold text-slate-900 font-mono-tabular">
            {analytics.totalDoctors}
          </strong>
        </div>
        <div className="p-4 bg-white border border-emerald-200 rounded-xl">
          <span className="text-[11px] font-semibold text-emerald-800 block">
            {isBn ? 'যাচাইকৃত ডাক্তার' : 'Verified Doctors'}
          </span>
          <strong className="mt-1 block text-2xl font-bold text-emerald-900 font-mono-tabular">
            {analytics.verifiedDoctors}
          </strong>
        </div>
        <div className="p-4 bg-white border border-amber-200 rounded-xl">
          <span className="text-[11px] font-semibold text-amber-800 block">
            {isBn ? 'অনুমোদনের অপেক্ষায়' : 'Pending Approvals'}
          </span>
          <strong className="mt-1 block text-2xl font-bold text-amber-900 font-mono-tabular">
            {analytics.pendingDoctorApprovals}
          </strong>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl">
          <span className="text-[11px] font-semibold text-slate-500 block">
            {isBn ? 'মোট অ্যাপয়েন্টমেন্ট' : 'Total Appointments'}
          </span>
          <strong className="mt-1 block text-2xl font-bold text-slate-900 font-mono-tabular">
            {analytics.totalAppointments}
          </strong>
        </div>
        <div className="p-4 bg-white border border-sky-200 rounded-xl">
          <span className="text-[11px] font-semibold text-[#1769AA] block">
            {isBn ? 'সম্পন্ন ভিজিট' : 'Completed Visits'}
          </span>
          <strong className="mt-1 block text-2xl font-bold text-[#1769AA] font-mono-tabular">
            {analytics.completedAppointments}
          </strong>
        </div>
        <div className="p-4 bg-white border border-red-200 rounded-xl">
          <span className="text-[11px] font-semibold text-red-800 block">
            {isBn ? 'বাতিল ভিজিট' : 'Cancelled Visits'}
          </span>
          <strong className="mt-1 block text-2xl font-bold text-red-900 font-mono-tabular">
            {analytics.cancelledAppointments}
          </strong>
        </div>
      </div>

      {/* SVG Platform Governance & Appointment Lifecycle Distribution Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 p-5 bg-white border border-slate-200 rounded-xl">
          <div className="flex items-center justify-between text-xs mb-2.5">
            <span className="font-semibold text-slate-800">
              Clinician Credential & BMDC Verification Ratio
            </span>
            <span className="font-mono-tabular text-[#1769AA] font-semibold">
              {analytics.verifiedDoctors} / {analytics.totalDoctors} Verified (
              {analytics.totalDoctors > 0
                ? Math.round((analytics.verifiedDoctors / analytics.totalDoctors) * 100)
                : 0}
              %)
            </span>
          </div>
          <svg
            viewBox="0 0 400 16"
            preserveAspectRatio="none"
            role="img"
            aria-label="Clinician verification distribution bar chart"
            className="w-full h-3.5 rounded-full overflow-hidden"
          >
            <title>Doctor Verification Ratio</title>
            <rect x="0" y="0" width="400" height="16" fill="#FEF3C7" />
            <rect
              x="0"
              y="0"
              width={
                analytics.totalDoctors > 0
                  ? Math.round((analytics.verifiedDoctors / analytics.totalDoctors) * 400)
                  : 0
              }
              height="16"
              fill="#16A6A1"
            />
          </svg>
          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-600 font-mono-tabular">
            <span>Public Verified Directory: {analytics.verifiedDoctors}</span>
            <span>Pending Governance Review: {analytics.pendingDoctorApprovals}</span>
          </div>
        </div>

        <div className="lg:col-span-6 p-5 bg-white border border-slate-200 rounded-xl">
          <div className="flex items-center justify-between text-xs mb-2.5">
            <span className="font-semibold text-slate-800">
              Multi-Country Directory Distribution (BD / US / CA)
            </span>
            <span className="font-mono-tabular text-slate-700 font-semibold">
              BD: {doctors.filter((d) => d.country === 'Bangladesh').length} · US:{' '}
              {doctors.filter((d) => !d.country || d.country === 'United States').length} · CA:{' '}
              {doctors.filter((d) => d.country === 'Canada').length}
            </span>
          </div>
          <svg
            viewBox="0 0 400 16"
            preserveAspectRatio="none"
            role="img"
            aria-label="Appointment lifecycle status distribution chart"
            className="w-full h-3.5 rounded-full overflow-hidden"
          >
            <title>Appointment Status Distribution</title>
            <rect x="0" y="0" width="400" height="16" fill="#E2E8F0" />
            <rect
              x="0"
              y="0"
              width={
                analytics.totalAppointments > 0
                  ? Math.round(
                      ((analytics.completedAppointments +
                        appointments.filter((a) => a.status === 'Confirmed').length) /
                        analytics.totalAppointments) *
                        400
                    )
                  : 0
              }
              height="16"
              fill="#1769AA"
            />
          </svg>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 font-mono-tabular">
            <span>
              Confirmed: {appointments.filter((a) => a.status === 'Confirmed').length}
            </span>
            <span>
              Pending: {appointments.filter((a) => a.status === 'Pending').length}
            </span>
            <span>Completed: {analytics.completedAppointments}</span>
            <span>Cancelled: {analytics.cancelledAppointments}</span>
          </div>
        </div>
      </div>

      {/* Management Module Tabs + Country/Division Filter Bar + Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {[
              {
                id: 'doctors',
                label: isBn
                  ? `ডাক্তার ও BMDC যাচাই (${filteredDoctors.length})`
                  : `Doctor & BMDC Verification (${filteredDoctors.length})`,
              },
              {
                id: 'patients',
                label: isBn
                  ? `রোগী ও ইউজার (${filteredPatients.length})`
                  : `Patients (${filteredPatients.length})`,
              },
              {
                id: 'appointments',
                label: isBn
                  ? `অ্যাপয়েন্টমেন্ট (${filteredAppointments.length})`
                  : `Appointments (${filteredAppointments.length})`,
              },
              {
                id: 'hospitals',
                label: isBn
                  ? `হাসপাতাল (${filteredHospitals.length})`
                  : `Hospitals (${filteredHospitals.length})`,
              },
              {
                id: 'locations',
                label: isBn
                  ? `বিভাগ ও এলাকা (${filteredLocations.length})`
                  : `Divisions & Areas (${filteredLocations.length})`,
              },
              { id: 'logs', label: `Audit Logs (${adminLogs.length})` },
              { id: 'settings', label: isBn ? 'সেটিংস' : 'Settings' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id as any);
                  setCurrentPage(1);
                }}
                className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-[#1769AA] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab !== 'settings' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#1769AA]" />
                <select
                  value={countryFilter}
                  aria-label="Filter admin records by country"
                  onChange={(e) => {
                    setCountryFilter(e.target.value);
                    setDivisionFilter('');
                  }}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  <option value="ALL">{isBn ? 'সকল দেশ (All Countries)' : 'All Countries'}</option>
                  <option value="Bangladesh">Bangladesh (বাংলাদেশ)</option>
                  <option value="United States">United States</option>
                  <option value="Canada">Canada</option>
                </select>
              </div>

              {(activeTab === 'doctors' || activeTab === 'hospitals' || activeTab === 'locations') && (
                <select
                  value={divisionFilter}
                  aria-label="Filter admin records by division"
                  onChange={(e) => setDivisionFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">{isBn ? 'সকল বিভাগ (All Divisions)' : 'All Divisions / States'}</option>
                  {availableDivisionsForFilter.map((div) => (
                    <option key={div.id} value={div.name}>
                      {div.name} ({div.country})
                    </option>
                  ))}
                </select>
              )}

              <div className="relative w-full sm:w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder={isBn ? 'নাম, BMDC বা হাসপাতাল খুঁজুন...' : 'Search name, BMDC, hospital...'}
                  aria-label="Search administration records"
                  className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          )}
        </div>

        {/* TAB 1: Doctor Management & BMDC Verification */}
        {activeTab === 'doctors' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-600">
                {isBn
                  ? 'বাংলাদেশ (BMDC), যুক্তরাষ্ট্র এবং কানাডার ডাক্তারদের তালিকা ও যাচাইকরণ স্ট্যাটাস।'
                  : 'Manage and verify Bangladesh (BMDC), United States, and Canada doctor profiles and consultation fees in BDT/USD/CAD.'}
              </p>
              <button
                type="button"
                onClick={() => setShowAddDocForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#1769AA] hover:bg-[#12558a] text-white text-xs font-semibold rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isBn ? 'নতুন ডাক্তার যুক্ত করুন' : 'Add Bangladesh / Global Doctor'}</span>
              </button>
            </div>

            {showAddDocForm && (
              <form
                onSubmit={handleAddDoctorSubmit}
                className="p-4 bg-[#F8FBFE] border border-slate-200 rounded-xl space-y-3"
              >
                <h3 className="text-xs font-bold text-slate-900">
                  {isBn
                    ? 'সরাসরি যাচাইকৃত ডাক্তার প্রোফাইল যুক্ত করুন (Fictional Demo / Verified)'
                    : 'Add Verified Doctor Profile (Bangladesh BMDC / USA / Canada)'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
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
                        setDocFee(150);
                      }
                    }}
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {SUPPORTED_COUNTRIES.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name} ({c.currencySymbol})
                      </option>
                    ))}
                  </select>

                  <select
                    value={docDivision}
                    onChange={(e) => setDocDivision(e.target.value)}
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {divisions
                      .filter((d) => d.country === docCountry)
                      .map((d) => (
                        <option key={d.id} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                  </select>

                  <input
                    type="text"
                    value={docDistrict}
                    onChange={(e) => setDocDistrict(e.target.value)}
                    placeholder="District (e.g. Dhaka, Chattogram)"
                    required
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />

                  <input
                    type="text"
                    value={docArea}
                    onChange={(e) => setDocArea(e.target.value)}
                    placeholder="Area (e.g. Dhanmondi, Gulshan)"
                    required
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />

                  <input
                    type="text"
                    value={docName}
                    onChange={(e) => setDocName(e.target.value)}
                    placeholder="Doctor Full Name (Fictional Demo)"
                    required
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />

                  <select
                    value={docSpec}
                    onChange={(e) => setDocSpec(e.target.value)}
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {GLOBAL_SPECIALTIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={docQual}
                    onChange={(e) => setDocQual(e.target.value)}
                    placeholder="Qualifications (e.g. MBBS, FCPS)"
                    required
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />

                  <input
                    type="text"
                    value={docBmdc}
                    onChange={(e) => setDocBmdc(e.target.value)}
                    placeholder="BMDC Reg No. (e.g. DEMO-BMDC-A-90250)"
                    required
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono-tabular"
                  />

                  <input
                    type="text"
                    value={docHosp}
                    onChange={(e) => setDocHosp(e.target.value)}
                    placeholder="Hospital or Clinic Name"
                    required
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />

                  <input
                    type="number"
                    value={docFee}
                    onChange={(e) => setDocFee(Number(e.target.value))}
                    placeholder="Consultation Fee"
                    required
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono-tabular"
                  />

                  <input
                    type="text"
                    value={docDays}
                    onChange={(e) => setDocDays(e.target.value)}
                    placeholder="Available Days"
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />

                  <input
                    type="text"
                    value={docSlots}
                    onChange={(e) => setDocSlots(e.target.value)}
                    placeholder="Time Slots"
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddDocForm(false)}
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 text-xs font-semibold bg-[#16A6A1] text-white rounded-lg"
                  >
                    Save & Publish Verified Doctor
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Doctor & Qualifications</th>
                    <th className="py-2.5 px-4 font-semibold">Specialization</th>
                    <th className="py-2.5 px-4 font-semibold">Country & Location</th>
                    <th className="py-2.5 px-4 font-semibold">BMDC / License ID</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Fee</th>
                    <th className="py-2.5 px-4 font-semibold">Verification Status</th>
                    <th className="py-2.5 pl-4 font-semibold text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {filteredDoctors.map((doc) => {
                    const docCountryName = (doc.country as SupportedCountry) || 'United States';
                    return (
                      <tr key={doc.id} className="hover:bg-slate-50/80">
                        <td className="py-3 pr-4">
                          <p className="font-bold text-slate-900">{doc.fullName}</p>
                          <p className="text-slate-500">
                            {doc.qualifications} · {doc.hospital}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-medium text-[#1769AA]">
                          {doc.specialization}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          <span className="font-semibold text-slate-800">{docCountryName}</span> ·{' '}
                          {[doc.area, doc.district, doc.division].filter(Boolean).join(', ') ||
                            doc.location}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-slate-700">
                          {doc.bmdcNumber || 'US/CA-BOARD'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular font-semibold">
                          {formatCurrency(doc.consultationFee, docCountryName, doc.currency)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={
                              doc.verified
                                ? 'text-emerald-700 font-semibold'
                                : 'text-amber-700 font-semibold'
                            }
                          >
                            {doc.verified ? 'Verified Public' : 'Pending Approval'}
                          </span>
                        </td>
                        <td className="py-3 pl-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            {!doc.verified ? (
                              <button
                                type="button"
                                onClick={() => onVerifyDoctor(doc.id, true)}
                                className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-md whitespace-nowrap"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Approve & Verify</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onVerifyDoctor(doc.id, false)}
                                className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 font-medium rounded-md whitespace-nowrap"
                              >
                                Suspend Listing
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteDoctor(doc.id)}
                              aria-label={`Delete ${doc.fullName}`}
                              className="p-1.5 text-slate-500 hover:text-red-600 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: Patient & User Account Management */}
        {activeTab === 'patients' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Patient Name</th>
                  <th className="py-2.5 px-4 font-semibold">Country / Location</th>
                  <th className="py-2.5 px-4 font-semibold">Date of Birth</th>
                  <th className="py-2.5 px-4 font-semibold">Blood Group</th>
                  <th className="py-2.5 px-4 font-semibold">Allergies & Chronic Conditions</th>
                  <th className="py-2.5 pl-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredPatients.map((pat) => (
                  <tr key={pat.id} className="hover:bg-slate-50/80">
                    <td className="py-3 pr-4 font-bold text-slate-900">{pat.fullName}</td>
                    <td className="py-3 px-4 text-slate-700">
                      {pat.country || 'United States'}
                      {pat.division ? ` · ${pat.division}` : ''}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-700">
                      {pat.dateOfBirth}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#1769AA]">{pat.bloodGroup}</td>
                    <td className="py-3 px-4 text-slate-600">
                      Allergies: {pat.allergies || 'None'} · Conditions:{' '}
                      {pat.chronicConditions || 'None'}
                    </td>
                    <td className="py-3 pl-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDeletePatient(pat.id)}
                        aria-label={`Remove ${pat.fullName}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-red-700 hover:bg-red-50 rounded-md"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: Appointment Management */}
        {activeTab === 'appointments' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Patient</th>
                  <th className="py-2.5 px-4 font-semibold">Doctor</th>
                  <th className="py-2.5 px-4 font-semibold">Country & Fee</th>
                  <th className="py-2.5 px-4 font-semibold">Date & Time</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 pl-4 font-semibold text-right">Override Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredAppointments.map((appt) => {
                  const apptCountry = (appt.country as SupportedCountry) || 'United States';
                  return (
                    <tr key={appt.id} className="hover:bg-slate-50/80">
                      <td className="py-3 pr-4 font-semibold text-slate-900">
                        {appt.patientName}
                        {appt.patientPhone ? (
                          <span className="block text-[11px] font-mono-tabular text-slate-500">
                            {appt.patientPhone}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {appt.doctorName} ({appt.specialization})
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-700">
                        {apptCountry} ·{' '}
                        {formatCurrency(appt.consultationFee, apptCountry, appt.currency)}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular">
                        {appt.appointmentDate} · {appt.timeSlot}
                      </td>
                      <td className="py-3 px-4 font-semibold">{appt.status}</td>
                      <td className="py-3 pl-4 text-right">
                        <select
                          value={appt.status}
                          aria-label={`Change status for appointment ${appt.id}`}
                          onChange={(e) =>
                            onUpdateAppointmentStatus(appt.id, e.target.value as AppointmentStatus)
                          }
                          className="px-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white"
                        >
                          {(['Pending', 'Confirmed', 'Completed', 'Cancelled'] as const).map(
                            (st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            )
                          )}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 4: Hospital Directory Management */}
        {activeTab === 'hospitals' && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddHospitalSubmit}
              className="p-4 bg-[#F8FBFE] border border-slate-200 rounded-xl space-y-3"
            >
              <h3 className="text-xs font-bold text-slate-900">
                {isBn
                  ? 'ডিরেক্টরিতে যাচাইকৃত হাসপাতাল যুক্ত করুন (বাংলাদেশ / যুক্তরাষ্ট্র / কানাডা)'
                  : 'Add Verified Hospital to Directory (Bangladesh / USA / Canada)'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <select
                  value={hospCountry}
                  onChange={(e) => {
                    const c = e.target.value as SupportedCountry;
                    setHospCountry(c);
                    if (c === 'Bangladesh') {
                      setHospDivision('Dhaka');
                      setHospDistrict('Dhaka');
                      setHospArea('Dhanmondi');
                      setHospPhone('+880 2-8144400');
                      setHospLat('23.7528');
                      setHospLng('90.3814');
                    } else if (c === 'Canada') {
                      setHospDivision('Ontario');
                      setHospDistrict('Toronto');
                      setHospArea('Downtown Toronto');
                      setHospPhone('+1 (416) 340-4800');
                      setHospLat('43.6596');
                      setHospLng('-79.3884');
                    } else {
                      setHospDivision('New York');
                      setHospDistrict('New York City');
                      setHospArea('Manhattan');
                      setHospPhone('+1 (212) 555-0100');
                      setHospLat('40.7580');
                      setHospLng('-73.9855');
                    }
                  }}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {SUPPORTED_COUNTRIES.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={hospDivision}
                  onChange={(e) => setHospDivision(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {divisions
                    .filter((d) => d.country === hospCountry)
                    .map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                </select>
                <input
                  type="text"
                  value={hospDistrict}
                  onChange={(e) => setHospDistrict(e.target.value)}
                  placeholder="District (e.g. Dhaka, Chattogram)"
                  required
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={hospArea}
                  onChange={(e) => setHospArea(e.target.value)}
                  placeholder="Area (e.g. Dhanmondi, Agrabad)"
                  required
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={hospName}
                  onChange={(e) => setHospName(e.target.value)}
                  placeholder="Hospital Name"
                  required
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={hospAddress}
                  onChange={(e) => setHospAddress(e.target.value)}
                  placeholder="Full Street Address & City"
                  required
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={hospPhone}
                  onChange={(e) => setHospPhone(e.target.value)}
                  placeholder="Contact Phone (+880 / +1)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={hospLat}
                  onChange={(e) => setHospLat(e.target.value)}
                  placeholder="Latitude (e.g. 23.7528)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono-tabular"
                />
                <input
                  type="text"
                  value={hospLng}
                  onChange={(e) => setHospLng(e.target.value)}
                  placeholder="Longitude (e.g. 90.3814)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono-tabular"
                />
                <input
                  type="text"
                  value={hospSpecs}
                  onChange={(e) => setHospSpecs(e.target.value)}
                  placeholder="Available Departments"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={hospEmergency}
                    onChange={(e) => setHospEmergency(e.target.checked)}
                  />
                  <span>24/7 Emergency Department Available</span>
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1769AA] text-white text-xs font-semibold rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Hospital</span>
                </button>
              </div>
            </form>

            <div className="divide-y divide-slate-200 text-xs">
              {filteredHospitals.map((h) => (
                <div key={h.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-slate-900">
                      {h.name}{' '}
                      <span className="font-normal text-slate-500">
                        ({h.country || 'United States'}
                        {h.division ? ` · ${h.division}` : ''}
                        {h.area ? ` · ${h.area}` : ''})
                      </span>
                    </p>
                    <p className="text-slate-600">
                      {h.address} · {h.phone} · Departments: {h.specialties}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteHospital(h.id)}
                    aria-label={`Delete ${h.name}`}
                    className="p-1.5 text-slate-500 hover:text-red-600 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: Divisions, Districts & Popular Locations Management */}
        {activeTab === 'locations' && (
          <div className="space-y-5">
            <form
              onSubmit={handleAddLocationSubmit}
              className="p-4 bg-[#F8FBFE] border border-slate-200 rounded-xl space-y-3"
            >
              <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#1769AA]" />
                <span>
                  {isBn
                    ? 'নতুন বিভাগ, জেলা ও এলাকা যুক্ত করুন (যেমন: ধানমন্ডি, গুলশান, আগ্রাবাদ)'
                    : 'Add Healthcare Area / District under Division (Bangladesh / USA / Canada)'}
                </span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
                <select
                  value={locCountry}
                  onChange={(e) => setLocCountry(e.target.value as SupportedCountry)}
                  className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {SUPPORTED_COUNTRIES.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={locDivision}
                  onChange={(e) => setLocDivision(e.target.value)}
                  className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {divisions
                    .filter((d) => d.country === locCountry)
                    .map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name} ({d.nameBn})
                      </option>
                    ))}
                </select>
                <input
                  type="text"
                  value={locDistrict}
                  onChange={(e) => setLocDistrict(e.target.value)}
                  placeholder="District (e.g. Dhaka)"
                  required
                  className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={locArea}
                  onChange={(e) => setLocArea(e.target.value)}
                  placeholder="Area Name (e.g. Badda)"
                  required
                  className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={locAreaBn}
                  onChange={(e) => setLocAreaBn(e.target.value)}
                  placeholder="বাংলা নাম (যেমন: বাড্ডা)"
                  className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={locPostal}
                    onChange={(e) => setLocPostal(e.target.value)}
                    placeholder="Postal"
                    className="w-20 px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono-tabular"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 bg-[#1769AA] text-white text-xs font-semibold rounded-lg whitespace-nowrap"
                  >
                    + Add
                  </button>
                </div>
              </div>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-semibold">Country</th>
                    <th className="py-2 px-4 font-semibold">Division / State</th>
                    <th className="py-2 px-4 font-semibold">District</th>
                    <th className="py-2 px-4 font-semibold">City / Area (English & বাংলা)</th>
                    <th className="py-2 pl-4 font-semibold text-right">Postal Code</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredLocations.map((loc) => (
                    <tr key={loc.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-4 font-semibold text-slate-900">{loc.country}</td>
                      <td className="py-2.5 px-4 text-[#1769AA] font-medium">
                        {loc.division}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">{loc.district}</td>
                      <td className="py-2.5 px-4 font-semibold text-slate-800">
                        {loc.area} ({loc.areaBn || loc.area})
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono-tabular text-slate-600">
                        {loc.postalCode || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 6: Activity & Security Audit Logs with Pagination */}
        {activeTab === 'logs' && (
          <div className="space-y-4">
            <div className="divide-y divide-slate-200 text-xs">
              {filteredLogs
                .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                .map((log) => (
                  <div
                    key={log.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-slate-500">
                        <span className="font-mono-tabular font-semibold text-[#1769AA]">
                          {log.action}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Actor: {log.actorEmail}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">Target: {log.targetId}</span>
                      </div>
                      <p className="text-slate-800 mt-0.5">{log.details}</p>
                    </div>
                    <span className="text-[11px] font-mono-tabular text-slate-500 shrink-0">
                      {log.createdAt}
                    </span>
                  </div>
                ))}
            </div>

            {filteredLogs.length > pageSize && (
              <div className="flex items-center justify-between pt-3 border-t border-slate-200 text-xs">
                <span className="text-slate-500 font-mono-tabular">
                  Page {currentPage} of {Math.ceil(filteredLogs.length / pageSize)}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => p - 1)}
                    className="px-3 py-1 bg-slate-100 rounded disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= Math.ceil(filteredLogs.length / pageSize)}
                    onClick={() => setCurrentPage((p) => p + 1)}
                    className="px-3 py-1 bg-slate-100 rounded disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 7: System Governance Settings */}
        {activeTab === 'settings' && (
          <div className="space-y-4 max-w-xl">
            {settingsSavedMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
                {settingsSavedMsg}
              </div>
            )}
            <label className="flex items-center justify-between p-3.5 bg-[#F8FBFE] border border-slate-200 rounded-xl text-xs">
              <div>
                <p className="font-bold text-slate-900">
                  Mandatory Administrator BMDC & Board Doctor Verification
                </p>
                <p className="text-slate-600 mt-0.5">
                  Prevent newly registered doctor accounts from appearing publicly until verified.
                </p>
              </div>
              <input
                type="checkbox"
                checked={requireManualDoctorApproval}
                onChange={(e) => setRequireManualDoctorApproval(e.target.checked)}
              />
            </label>

            <label className="flex items-center justify-between p-3.5 bg-[#F8FBFE] border border-slate-200 rounded-xl text-xs">
              <div>
                <p className="font-bold text-slate-900">
                  Enforce Non-Diagnostic AI Safety Guardrails (English & বাংলা)
                </p>
                <p className="text-slate-600 mt-0.5">
                  Require medical disclaimers and emergency symptom detection (999 BD / 911 US & CA).
                </p>
              </div>
              <input
                type="checkbox"
                checked={enforceStrictMedicalDisclaimer}
                onChange={(e) => setEnforceStrictMedicalDisclaimer(e.target.checked)}
              />
            </label>

            <div className="p-3.5 bg-[#F8FBFE] border border-slate-200 rounded-xl text-xs flex items-center justify-between">
              <div>
                <p className="font-bold text-slate-900">Max Medical Report File Size (MB)</p>
                <p className="text-slate-600 mt-0.5">Enforced on PDF, JPG, and PNG uploads.</p>
              </div>
              <input
                type="number"
                min={1}
                max={5}
                value={maxUploadSizeMb}
                onChange={(e) => setMaxUploadSizeMb(Number(e.target.value))}
                className="w-20 px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono-tabular"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                setSettingsSavedMsg('System security and clinical governance settings updated.')
              }
              className="px-5 py-2.5 bg-[#1769AA] hover:bg-[#12558a] text-white text-xs font-semibold rounded-lg"
            >
              Save System Settings
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
