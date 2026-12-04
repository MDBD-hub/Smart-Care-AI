import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';
import type {
  Appointment,
  DistrictRecord,
  DivisionRecord,
  DoctorProfile,
  LocationAreaRecord,
  SupportedCountry,
  UILanguage,
  UserAccount,
} from '../types/healthcare';
import {
  filterDoctorsByCountryAndCriteria,
  formatCurrency,
  getCountryDefaults,
  isSlotDoubleBooked,
  sanitizeInput,
  validatePhoneForCountry,
} from '../utils/healthcareLogic';

interface DoctorDirectoryProps {
  currentUser: UserAccount;
  doctors: DoctorProfile[];
  appointments: Appointment[];
  divisions: DivisionRecord[];
  districts: DistrictRecord[];
  locations: LocationAreaRecord[];
  selectedCountry: SupportedCountry;
  onSelectCountry: (country: SupportedCountry) => void;
  uiLanguage: UILanguage;
  initialSearchQuery?: string;
  onBookAppointment: (payload: {
    doctor: DoctorProfile;
    appointmentDate: string;
    timeSlot: string;
    reason: string;
    patientPhone: string;
    consultationType?: 'In-Person Chamber' | 'Video Consultation' | string;
  }) => Promise<void>;
  onRescheduleAppointment: (
    appointmentId: string,
    newDate: string,
    newTimeSlot: string
  ) => Promise<void>;
  onCancelAppointment: (appointmentId: string) => Promise<void>;
}

export const DoctorDirectory: React.FC<DoctorDirectoryProps> = ({
  currentUser,
  doctors,
  appointments,
  divisions,
  districts,
  locations,
  selectedCountry,
  onSelectCountry,
  uiLanguage,
  initialSearchQuery = '',
  onBookAppointment,
  onRescheduleAppointment,
  onCancelAppointment,
}) => {
  const isBn = uiLanguage === 'bn';
  const countryDefaults = getCountryDefaults(selectedCountry);

  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [selectedSpec, setSelectedSpec] = useState('All');
  const [selectedDivision, setSelectedDivision] = useState('All');
  const [selectedDistrict, setSelectedDistrict] = useState('All');
  const [selectedArea, setSelectedArea] = useState('');
  const [selectedHospital, setSelectedHospital] = useState('All');
  const [maxFeeFilter, setMaxFeeFilter] = useState<string>('');
  const [globalSearch, setGlobalSearch] = useState<boolean>(false);
  const [productionVerifiedOnly, setProductionVerifiedOnly] = useState<boolean>(false);

  useEffect(() => {
    setSearchQuery(initialSearchQuery);
  }, [initialSearchQuery]);

  // Reset cascading location filters when active country changes
  useEffect(() => {
    setSelectedDivision('All');
    setSelectedDistrict('All');
    setSelectedArea('');
    setSelectedHospital('All');
    setMaxFeeFilter('');
  }, [selectedCountry]);

  // Booking modal state
  const [bookingDoctor, setBookingDoctor] = useState<DoctorProfile | null>(null);
  const [bookingDate, setBookingDate] = useState('2026-12-07');
  const [bookingSlot, setBookingSlot] = useState('');
  const [bookingReason, setBookingReason] = useState('');
  const [bookingConsultationType, setBookingConsultationType] = useState<
    'In-Person Chamber' | 'Video Consultation'
  >('In-Person Chamber');
  const [bookingPhone, setBookingPhone] = useState(
    currentUser.phone || (selectedCountry === 'Bangladesh' ? '+880 1712-345678' : '+1 555-014-2890')
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Reschedule modal state
  const [reschedulingAppt, setReschedulingAppt] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('2026-12-08');
  const [rescheduleSlot, setRescheduleSlot] = useState('10:30 AM');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Cascading Division options for selected country
  const availableDivisions = useMemo(() => {
    return divisions.filter((d) => d.country === selectedCountry);
  }, [divisions, selectedCountry]);

  // Cascading District options for selected country + division
  const availableDistricts = useMemo(() => {
    return districts.filter(
      (d) =>
        d.country === selectedCountry &&
        (selectedDivision === 'All' || d.division === selectedDivision)
    );
  }, [districts, selectedCountry, selectedDivision]);

  // Cascading Popular Areas for quick-click chips or autocomplete
  const availableAreas = useMemo(() => {
    return locations.filter(
      (loc) =>
        loc.country === selectedCountry &&
        (selectedDivision === 'All' || loc.division === selectedDivision) &&
        (selectedDistrict === 'All' || loc.district === selectedDistrict)
    );
  }, [locations, selectedCountry, selectedDivision, selectedDistrict]);

  // Doctors scoped to country (or global if globalSearch is true)
  const countryScopedVerifiedDoctors = useMemo(() => {
    return doctors.filter(
      (d) => d.verified && (globalSearch || (d.country || 'United States') === selectedCountry)
    );
  }, [doctors, selectedCountry, globalSearch]);

  const specializations = useMemo(() => {
    const specs = Array.from(new Set(countryScopedVerifiedDoctors.map((d) => d.specialization)));
    return ['All', ...specs];
  }, [countryScopedVerifiedDoctors]);

  const hospitalOptions = useMemo(() => {
    const hosps = Array.from(new Set(countryScopedVerifiedDoctors.map((d) => d.hospital)));
    return ['All', ...hosps];
  }, [countryScopedVerifiedDoctors]);

  const filteredDoctors = useMemo(() => {
    const numericMaxFee = maxFeeFilter.trim() ? Number(maxFeeFilter) : null;
    return filterDoctorsByCountryAndCriteria(doctors, {
      selectedCountry,
      globalSearch,
      onlyVerified: true,
      excludeDemoDoctors: productionVerifiedOnly,
      searchQuery,
      specialization: selectedSpec,
      division: selectedDivision,
      district: selectedDistrict,
      areaOrPostal: selectedArea,
      hospital: selectedHospital,
      maxFee: numericMaxFee,
    });
  }, [
    doctors,
    selectedCountry,
    globalSearch,
    productionVerifiedOnly,
    searchQuery,
    selectedSpec,
    selectedDivision,
    selectedDistrict,
    selectedArea,
    selectedHospital,
    maxFeeFilter,
  ]);

  const myAppointments = useMemo(() => {
    const countryFiltered = appointments.filter(
      (a) => globalSearch || !a.country || a.country === selectedCountry
    );
    if (currentUser.role === 'admin') return countryFiltered;
    return countryFiltered.filter(
      (a) =>
        a.patientId === currentUser.uid ||
        a.patientId === 'demo-patient-1' ||
        a.patientId === 'demo-patient-2' ||
        a.patientId === 'demo-patient-3'
    );
  }, [appointments, currentUser, selectedCountry, globalSearch]);

  const handleOpenBooking = (doc: DoctorProfile) => {
    const slots = doc.availabilitySlots
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const docCountry: SupportedCountry = doc.country || selectedCountry;
    setBookingDoctor(doc);
    setBookingDate('2026-12-07');
    setBookingSlot(slots[0] || '05:00 PM');
    setBookingReason('');
    setBookingConsultationType('In-Person Chamber');
    setBookingPhone(
      currentUser.phone && currentUser.phone.startsWith(docCountry === 'Bangladesh' ? '+880' : '+1')
        ? currentUser.phone
        : docCountry === 'Bangladesh'
          ? '+880 1712-345678'
          : '+1 555-014-2890'
    );
    setFeedback(null);
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingDoctor) return;
    setFeedback(null);

    const docCountry: SupportedCountry = bookingDoctor.country || selectedCountry;
    const phoneValidation = validatePhoneForCountry(bookingPhone, docCountry);
    if (!phoneValidation.valid) {
      setFeedback({
        type: 'error',
        text: isBn
          ? phoneValidation.errorBn || 'সঠিক ফোন নম্বর দিন।'
          : phoneValidation.errorEn || 'Please enter a valid contact phone number.',
      });
      return;
    }

    if (!bookingDate || !bookingSlot || bookingReason.trim().length < 3) {
      setFeedback({
        type: 'error',
        text: isBn
          ? 'অনুগ্রহ করে তারিখ, সময় এবং পরামর্শের কারণ (কমপক্ষে ৩ অক্ষর) উল্লেখ করুন।'
          : 'Please select a valid date, time slot, and provide a clinical reason (min 3 characters).',
      });
      return;
    }

    // Client + Server Double-Booking Prevention
    if (isSlotDoubleBooked(appointments, bookingDoctor.id, bookingDate, bookingSlot)) {
      setFeedback({
        type: 'error',
        text: isBn
          ? `${bookingDate} তারিখে ${bookingSlot} স্লটটি ইতিমধ্যে বুক করা হয়েছে। অনুগ্রহ করে অন্য সময় নির্বাচন করুন।`
          : `Time slot ${bookingSlot} on ${bookingDate} is already reserved for ${bookingDoctor.fullName}. Please select another slot.`,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      try {
        const res = await fetch('/api/appointments/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            doctorId: bookingDoctor.id,
            appointmentDate: bookingDate,
            timeSlot: bookingSlot,
            reason: bookingReason,
            existingAppointments: appointments,
          }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await res.json();
          if (!res.ok || !data.valid) {
            throw new Error(data.error || 'Appointment validation failed.');
          }
        }
      } catch (validationErr) {
        if (
          validationErr instanceof Error &&
          (validationErr.message.includes('already booked') ||
            validationErr.message.includes('Reason for visit') ||
            validationErr.message.includes('required') ||
            validationErr.message.includes('Appointment validation failed'))
        ) {
          throw validationErr;
        }
        // On static-only hosts like GitHub Pages where /api/* is not served,
        // client-side isSlotDoubleBooked & phone/reason validation above already passed.
      }

      await onBookAppointment({
        doctor: bookingDoctor,
        appointmentDate: bookingDate,
        timeSlot: bookingSlot,
        reason: sanitizeInput(bookingReason, 500),
        patientPhone: phoneValidation.normalized,
        consultationType: bookingConsultationType,
      });

      setFeedback({
        type: 'success',
        text: isBn
          ? `${bookingDoctor.fullName}-এর সাথে ${bookingDate} তারিখে ${bookingSlot}-এ অ্যাপয়েন্টমেন্ট সফলভাবে বুক করা হয়েছে।`
          : `Appointment booked with ${bookingDoctor.fullName} on ${bookingDate} at ${bookingSlot}.`,
      });
      setBookingDoctor(null);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not complete booking.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reschedulingAppt) return;
    setFeedback(null);

    if (
      isSlotDoubleBooked(
        appointments,
        reschedulingAppt.doctorId,
        rescheduleDate,
        rescheduleSlot,
        reschedulingAppt.id
      )
    ) {
      setFeedback({
        type: 'error',
        text: isBn
          ? `${rescheduleDate} তারিখে ${rescheduleSlot} স্লটটি ইতিমধ্যে বুক করা আছে।`
          : `Slot ${rescheduleSlot} on ${rescheduleDate} is already booked for ${reschedulingAppt.doctorName}.`,
      });
      return;
    }

    try {
      await onRescheduleAppointment(reschedulingAppt.id, rescheduleDate, rescheduleSlot);
      setFeedback({
        type: 'success',
        text: isBn
          ? `অ্যাপয়েন্টমেন্ট নতুন সময় ${rescheduleDate} (${rescheduleSlot})-এ পরিবর্তন করা হয়েছে।`
          : `Appointment rescheduled to ${rescheduleDate} at ${rescheduleSlot}.`,
      });
      setReschedulingAppt(null);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to reschedule appointment.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Multi-Country / Bangladesh Cascading Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#1769AA] mb-1">
              <Globe className="w-3.5 h-3.5" />
              <span>
                {selectedCountry === 'Bangladesh'
                  ? isBn
                    ? 'বাংলাদেশ বিএমডিসি (BMDC) যাচাইকৃত বিশেষজ্ঞ ডিরেক্টরি · BDT (৳) · Asia/Dhaka'
                    : 'Bangladesh BMDC Verified Specialist Directory · BDT (৳) · Asia/Dhaka'
                  : `${selectedCountry} Board-Verified Specialist Directory · ${countryDefaults.currency} (${countryDefaults.symbol})`}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {isBn
                ? 'বিশেষজ্ঞ চিকিৎসক খুঁজুন ও অ্যাপয়েন্টমেন্ট বুক করুন'
                : 'Verified Doctor Directory & Appointment System'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {isBn
                ? 'দেশ, বিভাগ (ঢাকা, চট্টগ্রাম, রাজশাহী, খুলনা, বরিশাল, সিলেট, রংপুর, ময়মনসিংহ), জেলা, এলাকা এবং বিশেষজ্ঞতা অনুযায়ী চিকিৎসক খুঁজুন।'
                : 'Filter doctors by Country, Division/State, District, City/Area, Specialization, Hospital, and Consultation Fee.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div
              role="group"
              aria-label="Doctor Directory Mode"
              className="inline-flex items-center bg-[#F4F8FB] border border-slate-200 rounded-lg p-1 text-xs"
            >
              <button
                type="button"
                onClick={() => setProductionVerifiedOnly(false)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  !productionVerifiedOnly
                    ? 'bg-[#1769AA] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isBn ? 'ডেমো ও যাচাইকৃত ডিরেক্টরি' : 'Demo & Verified Directory'}
              </button>
              <button
                type="button"
                onClick={() => setProductionVerifiedOnly(true)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  productionVerifiedOnly
                    ? 'bg-[#1769AA] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isBn ? 'শুধুমাত্র প্রোডাকশন ডাক্তার' : 'Production Approved Only'}
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 bg-[#F8FBFE] border border-slate-200 px-3 py-1.5 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.checked)}
                className="rounded border-slate-300 text-[#1769AA]"
              />
              <span>
                {isBn ? 'সব দেশের ডাক্তার দেখুন (Global)' : 'Include All Countries (Global)'}
              </span>
            </label>
            <div className="text-xs text-slate-500 font-mono-tabular">
              {isBn
                ? `${filteredDoctors.length} জন বিশেষজ্ঞ প্রদর্শিত`
                : `Showing ${filteredDoctors.length} verified specialists`}
            </div>
          </div>
        </div>

        {/* Row 1: Country, Division/State, District, City/Area/Postal Code */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="doc-filter-country"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {isBn ? '১. দেশ (Country)' : '1. Country'}
            </label>
            <select
              id="doc-filter-country"
              value={selectedCountry}
              onChange={(e) => onSelectCountry(e.target.value as SupportedCountry)}
              className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white font-semibold text-slate-900"
            >
              <option value="Bangladesh">
                {isBn ? 'বাংলাদেশ (Bangladesh · BDT ৳)' : 'Bangladesh (BDT ৳)'}
              </option>
              <option value="United States">
                {isBn ? 'যুক্তরাষ্ট্র (United States · USD $)' : 'United States (USD $)'}
              </option>
              <option value="Canada">
                {isBn ? 'কানাডা (Canada · CAD CA$)' : 'Canada (CAD CA$)'}
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="doc-filter-division"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {selectedCountry === 'Bangladesh'
                ? isBn
                  ? '২. বিভাগ (Division)'
                  : '2. Division (Bangladesh)'
                : isBn
                  ? '২. স্টেট / প্রদেশ'
                  : '2. State / Province'}
            </label>
            <select
              id="doc-filter-division"
              value={selectedDivision}
              onChange={(e) => {
                setSelectedDivision(e.target.value);
                setSelectedDistrict('All');
                setSelectedArea('');
              }}
              className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">
                {selectedCountry === 'Bangladesh'
                  ? isBn
                    ? 'সব বিভাগ (All 8 Divisions)'
                    : 'All 8 Divisions'
                  : isBn
                    ? 'সব স্টেট/প্রদেশ'
                    : 'All States / Provinces'}
              </option>
              {availableDivisions.map((div) => (
                <option key={div.id} value={div.name}>
                  {isBn && div.nameBn ? `${div.nameBn} (${div.name})` : div.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="doc-filter-district"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {isBn ? '৩. জেলা / শহর (District)' : '3. District / Metro'}
            </label>
            <select
              id="doc-filter-district"
              value={selectedDistrict}
              onChange={(e) => {
                setSelectedDistrict(e.target.value);
                setSelectedArea('');
              }}
              className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">
                {isBn ? 'সব জেলা (All Districts)' : 'All Districts'}
              </option>
              {availableDistricts.map((dist) => (
                <option key={dist.id} value={dist.name}>
                  {isBn && dist.nameBn ? `${dist.nameBn} (${dist.name})` : dist.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="doc-filter-area"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {isBn ? '৪. এলাকা / পোস্টাল কোড (Area)' : '4. Area / City / Postal Code'}
            </label>
            <input
              id="doc-filter-area"
              type="text"
              value={selectedArea}
              onChange={(e) => setSelectedArea(e.target.value)}
              placeholder={
                selectedCountry === 'Bangladesh'
                  ? isBn
                    ? 'ধানমন্ডি, গুলশান, উত্তরা, আগ্রাবাদ, জিন্দাবাজার...'
                    : 'Dhanmondi, Gulshan, Uttara, Agrabad, 1209...'
                  : 'Area, neighborhood, or postal code...'
              }
              className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {/* Popular Area Quick Selector Chips for Bangladesh / Active Country */}
        {availableAreas.length > 0 && (
          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <span className="text-slate-500 font-medium shrink-0">
              {isBn ? 'জনপ্রিয় এলাকা:' : 'Popular Areas:'}
            </span>
            <button
              type="button"
              onClick={() => setSelectedArea('')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedArea === ''
                  ? 'bg-[#1769AA] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {isBn ? 'সব এলাকা' : 'All Areas'}
            </button>
            {availableAreas.slice(0, 10).map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => setSelectedArea(loc.area)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedArea.toLowerCase() === loc.area.toLowerCase()
                    ? 'bg-[#1769AA] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {isBn && loc.areaBn ? `${loc.areaBn} (${loc.area})` : loc.area}
              </button>
            ))}
          </div>
        )}

        {/* Row 2: Keyword Search, Specialization, Hospital, Max Fee */}
        <div className="mt-3 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isBn
                  ? 'ডাক্তারের নাম, ডিগ্রি (FCPS/MD), হাসপাতাল বা BMDC নং...'
                  : 'Search doctor name, degree (MBBS/FCPS/MD), BMDC, or hospital...'
              }
              aria-label="Search doctors"
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1769AA]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedSpec}
              onChange={(e) => setSelectedSpec(e.target.value)}
              aria-label="Filter by specialization"
              className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
            >
              {specializations.map((spec) => (
                <option key={spec} value={spec}>
                  {spec === 'All'
                    ? isBn
                      ? 'সব বিশেষজ্ঞতা (All Specialties)'
                      : 'All Specializations'
                    : spec}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedHospital}
              onChange={(e) => setSelectedHospital(e.target.value)}
              aria-label="Filter by hospital"
              className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
            >
              {hospitalOptions.map((hosp) => (
                <option key={hosp} value={hosp}>
                  {hosp === 'All'
                    ? isBn
                      ? 'সব হাসপাতাল ও ক্লিনিক'
                      : 'All Hospitals & Clinics'
                    : hosp}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <input
              type="number"
              min={0}
              value={maxFeeFilter}
              onChange={(e) => setMaxFeeFilter(e.target.value)}
              placeholder={
                isBn
                  ? `সর্বোচ্চ ফি (${countryDefaults.symbol})`
                  : `Max Fee (${countryDefaults.symbol})`
              }
              aria-label="Maximum consultation fee"
              className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg font-mono-tabular"
            />
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-xs font-medium flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="text-slate-500 hover:text-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Doctor Cards Grid */}
      {filteredDoctors.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <Stethoscope className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">
            {productionVerifiedOnly
              ? isBn
                ? 'এই ফিল্টারে কোনো প্রোডাকশন-অনুমোদিত বাস্তব চিকিৎসক প্রোফাইল পাওয়া যায়নি'
                : 'No real production-approved doctor profiles found for this filter (Fictional Demo Doctors are hidden)'
              : isBn
                ? 'আপনার নির্বাচিত ফিল্টারে কোনো যাচাইকৃত চিকিৎসক পাওয়া যায়নি'
                : 'No verified doctors match your filter criteria'}
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-lg mx-auto">
            {productionVerifiedOnly
              ? isBn
                ? 'কাল্পনিক ডেমো চিকিৎসকদের দেখতে "ডেমো ও যাচাইকৃত ডিরেক্টরি" মোডে ফিরে যান অথবা অ্যাডমিন প্যানেল থেকে বাস্তব ডাক্তার প্রোফাইল অনুমোদন করুন।'
                : 'Switch back to "Demo & Verified Directory" to inspect fictional sample doctors, or register and approve a real clinician profile via Admin Governance.'
              : isBn
                ? 'অন্য বিভাগ, জেলা বা এলাকা নির্বাচন করুন অথবা ফিল্টার রিসেট করুন।'
                : 'Try selecting another division, district, or area, or reset all filters.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedSpec('All');
              setSelectedDivision('All');
              setSelectedDistrict('All');
              setSelectedArea('');
              setSelectedHospital('All');
              setMaxFeeFilter('');
              setProductionVerifiedOnly(false);
            }}
            className="mt-3 px-4 py-2 text-xs font-semibold text-[#1769AA] bg-sky-50 rounded-lg"
          >
            {isBn ? 'সব ফিল্টার রিসেট করুন' : 'Reset All Filters & Show Demo Directory'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredDoctors.map((doc) => {
            const slots = doc.availabilitySlots
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
            const docCountry = doc.country || 'United States';
            return (
              <div
                key={doc.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-4">
                  <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200">
                    {!failedImages[doc.id] ? (
                      <img
                        src={doc.photoUrl}
                        alt={doc.fullName}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => ({ ...prev, [doc.id]: true }))}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#1769AA] to-[#16A6A1] flex items-center justify-center text-white font-bold text-lg">
                        {doc.fullName.slice(0, 2)}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    {/* Clean unboxed metadata per frontend-design zero-pill discipline */}
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span className="font-semibold text-[#1769AA]">{doc.specialization}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {docCountry === 'Bangladesh'
                          ? isBn
                            ? 'বিএমডিসি যাচাইকৃত'
                            : 'BMDC Verified'
                          : isBn
                            ? 'যাচাইকৃত চিকিৎসক'
                            : 'Verified Clinician'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {doc.experienceYears} {isBn ? 'বছরের অভিজ্ঞতা' : 'yrs exp'}
                      </span>
                      {doc.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700 font-semibold">
                            {isBn ? 'ডেমো প্রোফাইল' : 'Demo Profile'}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="text-base font-bold text-slate-900 mt-1">{doc.fullName}</h2>
                    <p className="text-xs text-slate-600 mt-0.5">{doc.qualifications}</p>

                    {doc.bmdcNumber && (
                      <p className="text-[11px] font-mono-tabular text-teal-800 mt-1 flex items-center gap-1">
                        <BadgeCheck className="w-3.5 h-3.5 text-[#16A6A1] shrink-0" />
                        <span>
                          {isBn ? 'বিএমডিসি রেজি:' : 'BMDC Reg:'} {doc.bmdcNumber}
                        </span>
                      </p>
                    )}

                    <p className="text-xs text-slate-600 mt-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        {doc.hospital} ·{' '}
                        {doc.area
                          ? `${doc.area}, ${doc.district || ''}, ${doc.division || ''} (${docCountry})`
                          : `${doc.location} (${docCountry})`}
                      </span>
                    </p>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-600">
                      <span className="font-semibold text-[#1769AA]">
                        {isBn ? 'পরামর্শের মাধ্যম:' : 'Modes:'}{' '}
                        {doc.consultationModes || 'In-Person Chamber · Video Consultation'}
                      </span>
                      {doc.availableDays && (
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Calendar className="w-3 h-3 text-[#1769AA]" />
                          <span>
                            {isBn ? 'দিন:' : 'Days:'} {doc.availableDays}
                          </span>
                        </span>
                      )}
                      {doc.contactPhone && (
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-slate-500">
                          <Phone className="w-3 h-3 text-[#16A6A1]" />
                          <span>{doc.contactPhone}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{doc.bio}</p>

                <div className="pt-4 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      {isBn ? 'পরামর্শ ফি:' : 'Consultation Fee:'}{' '}
                      <strong className="text-slate-900 font-mono-tabular">
                        {formatCurrency(doc.consultationFee, doc.currency, doc.country)}
                      </strong>
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-mono-tabular">
                      {isBn ? 'সময়সূচি:' : 'Available Slots:'} {slots.join(' · ')}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenBooking(doc)}
                    className="min-h-[38px] px-4 py-2 bg-[#1769AA] hover:bg-[#12558a] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {isBn ? 'অ্যাপয়েন্টমেন্ট বুক করুন' : 'Book Appointment'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Patient's Appointment Status & Management Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isBn
                ? `আমার বুক করা অ্যাপয়েন্টমেন্ট ও স্ট্যাটাস (${selectedCountry})`
                : `My Scheduled Appointments & Status Tracking (${selectedCountry})`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? `স্থানীয় সময় অঞ্চল: ${countryDefaults.timezone} · মুদ্রা: ${countryDefaults.currency} (${countryDefaults.symbol})`
                : `Local Timezone: ${countryDefaults.timezone} · Currency: ${countryDefaults.currency} (${countryDefaults.symbol})`}
            </p>
          </div>
        </div>

        {myAppointments.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            {isBn ? 'এখনও কোনো অ্যাপয়েন্টমেন্ট বুক করা হয়নি।' : 'No appointments booked for this country yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">
                    {isBn ? 'চিকিৎসক ও বিশেষজ্ঞতা' : 'Doctor & Specialization'}
                  </th>
                  <th className="py-2.5 px-4 font-semibold">
                    {isBn ? 'হাসপাতাল ও অবস্থান' : 'Hospital & Location'}
                  </th>
                  <th className="py-2.5 px-4 font-semibold">
                    {isBn ? 'পরামর্শের ধরন' : 'Consultation Type'}
                  </th>
                  <th className="py-2.5 px-4 font-semibold">
                    {isBn ? 'তারিখ ও স্থানীয় সময়' : 'Date & Local Time'}
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right">
                    {isBn ? 'পরামর্শ ফি' : 'Fee'}
                  </th>
                  <th className="py-2.5 px-4 font-semibold">
                    {isBn ? 'স্ট্যাটাস' : 'Status'}
                  </th>
                  <th className="py-2.5 pl-4 font-semibold text-right">
                    {isBn ? 'পদক্ষেপ' : 'Actions'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {myAppointments.map((appt) => {
                  const isTerminal = appt.status === 'Completed' || appt.status === 'Cancelled';
                  return (
                    <tr key={appt.id} className="hover:bg-slate-50/80">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900">{appt.doctorName}</p>
                        <p className="text-slate-500">{appt.specialization}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        <p>{appt.hospital}</p>
                        {appt.country && (
                          <p className="text-[11px] text-slate-500">
                            {appt.area ? `${appt.area}, ` : ''}
                            {appt.district ? `${appt.district}, ` : ''}
                            {appt.country}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-medium text-teal-800">
                        {appt.consultationType || 'In-Person Chamber'}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-800">
                        <p>
                          {appt.appointmentDate} · {appt.timeSlot}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {appt.timezone ||
                            (appt.country === 'Bangladesh'
                              ? 'Asia/Dhaka (BST, UTC+6)'
                              : 'Local Time')}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                        {formatCurrency(
                          appt.consultationFee,
                          appt.currency || countryDefaults.currency,
                          appt.country || selectedCountry
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-semibold ${
                            appt.status === 'Confirmed'
                              ? 'text-emerald-700'
                              : appt.status === 'Completed'
                                ? 'text-[#1769AA]'
                                : appt.status === 'Cancelled'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                          }`}
                        >
                          {appt.status}
                        </span>
                      </td>
                      <td className="py-3 pl-4 text-right">
                        {!isTerminal ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setReschedulingAppt(appt);
                                setRescheduleDate(appt.appointmentDate);
                                setRescheduleSlot(appt.timeSlot);
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-[#1769AA] hover:bg-sky-50 rounded-md whitespace-nowrap"
                            >
                              {isBn ? 'সময় পরিবর্তন' : 'Reschedule'}
                            </button>
                            {confirmCancelId === appt.id ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onCancelAppointment(appt.id);
                                  setConfirmCancelId(null);
                                  setFeedback({
                                    type: 'success',
                                    text: isBn
                                      ? 'অ্যাপয়েন্টমেন্ট বাতিল করা হয়েছে।'
                                      : 'Appointment cancelled.',
                                  });
                                }}
                                className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 rounded-md whitespace-nowrap"
                              >
                                {isBn ? 'নিশ্চিত বাতিল' : 'Confirm Cancel'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(appt.id)}
                                className="px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md whitespace-nowrap"
                              >
                                {isBn ? 'বাতিল' : 'Cancel'}
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Locked ({appt.status})</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Appointment Booking Dialog */}
      {bookingDoctor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 id="book-modal-title" className="text-base font-bold text-slate-900">
                  {isBn
                    ? `${bookingDoctor.fullName}-এর অ্যাপয়েন্টমেন্ট বুকিং`
                    : `Book Consultation with ${bookingDoctor.fullName}`}
                </h3>
                <p className="text-xs text-slate-500">
                  {bookingDoctor.specialization} · {bookingDoctor.hospital} ·{' '}
                  {formatCurrency(
                    bookingDoctor.consultationFee,
                    bookingDoctor.currency,
                    bookingDoctor.country
                  )}
                </p>
                <p className="text-[11px] text-[#1769AA] font-mono-tabular mt-0.5 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>
                    {isBn ? 'টাইমজোন:' : 'Timezone:'}{' '}
                    {getCountryDefaults(bookingDoctor.country || selectedCountry).timezone}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingDoctor(null)}
                aria-label="Close booking dialog"
                className="p-1 text-slate-500 hover:text-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmBooking} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="appointment-date-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {isBn ? 'অ্যাপয়েন্টমেন্টের তারিখ' : 'Select Appointment Date'}
                  </label>
                  <input
                    id="appointment-date-input"
                    type="date"
                    value={bookingDate}
                    min="2026-11-29"
                    onChange={(e) => setBookingDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg font-mono-tabular"
                  />
                </div>

                <div>
                  <label
                    htmlFor="appointment-phone-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {isBn
                      ? `রোগীর ফোন নম্বর (${getCountryDefaults(bookingDoctor.country || selectedCountry).phonePrefix})`
                      : `Patient Phone (${getCountryDefaults(bookingDoctor.country || selectedCountry).phonePrefix})`}
                  </label>
                  <input
                    id="appointment-phone-input"
                    type="text"
                    value={bookingPhone}
                    onChange={(e) => setBookingPhone(e.target.value)}
                    placeholder={
                      (bookingDoctor.country || selectedCountry) === 'Bangladesh'
                        ? '+880 1712-345678'
                        : '+1 555-014-2890'
                    }
                    required
                    className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg font-mono-tabular"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {isBn ? 'পরামর্শের ধরন (Consultation Mode)' : 'Select Consultation Mode'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['In-Person Chamber', 'Video Consultation'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setBookingConsultationType(mode)}
                      className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                        bookingConsultationType === mode
                          ? 'bg-[#16A6A1] text-white border-[#16A6A1]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {mode === 'In-Person Chamber'
                        ? isBn
                          ? 'চেম্বার সাক্ষাৎ (In-Person)'
                          : 'In-Person Chamber'
                        : isBn
                          ? 'ভিডিও পরামর্শ (Video)'
                          : 'Video Consultation'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {isBn ? 'উপলব্ধ সময় স্লট নির্বাচন করুন' : 'Select Available Time Slot'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {bookingDoctor.availabilitySlots
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((slot) => {
                      const taken = isSlotDoubleBooked(
                        appointments,
                        bookingDoctor.id,
                        bookingDate,
                        slot
                      );
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={taken}
                          onClick={() => setBookingSlot(slot)}
                          className={`px-3 py-2 text-xs font-mono-tabular font-medium rounded-lg border transition-colors ${
                            taken
                              ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                              : bookingSlot === slot
                                ? 'bg-[#1769AA] text-white border-[#1769AA]'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {slot} {taken ? (isBn ? '(বুকড)' : '(Booked)') : ''}
                        </button>
                      );
                    })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="appointment-reason-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {isBn
                    ? 'পরামর্শের কারণ / শারীরিক লক্ষণসমূহ'
                    : 'Reason for Consultation / Symptoms'}
                </label>
                <textarea
                  id="appointment-reason-input"
                  rows={3}
                  value={bookingReason}
                  onChange={(e) => setBookingReason(e.target.value)}
                  placeholder={
                    isBn
                      ? 'আপনার শারীরিক সমস্যা, ফলো-আপ বা রিপোর্ট পর্যালোচনার বিষয়ে সংক্ষেপে লিখুন...'
                      : 'Describe your symptoms, routine follow-up questions, or diagnostic review need...'
                  }
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingDoctor(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#1769AA] hover:bg-[#12558a] rounded-lg disabled:opacity-50"
                >
                  {isSubmitting
                    ? isBn
                      ? 'যাচাই করা হচ্ছে...'
                      : 'Validating Slot...'
                    : isBn
                      ? 'বুকিং নিশ্চিত করুন'
                      : 'Confirm Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reschedule Appointment Dialog */}
      {reschedulingAppt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-lg">
            <h3 id="reschedule-modal-title" className="text-base font-bold text-slate-900">
              {isBn ? 'অ্যাপয়েন্টমেন্টের সময় পরিবর্তন' : 'Reschedule Consultation'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {reschedulingAppt.doctorName} · {reschedulingAppt.appointmentDate} ·{' '}
              {reschedulingAppt.timeSlot}
            </p>
            <form onSubmit={handleConfirmReschedule} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isBn ? 'নতুন তারিখ' : 'New Date'}
                </label>
                <input
                  type="date"
                  value={rescheduleDate}
                  min="2026-11-29"
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isBn ? 'নতুন সময় স্লট' : 'New Time Slot'}
                </label>
                <select
                  value={rescheduleSlot}
                  onChange={(e) => setRescheduleSlot(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono-tabular"
                >
                  {[
                    '09:00 AM',
                    '10:30 AM',
                    '11:00 AM',
                    '02:00 PM',
                    '04:00 PM',
                    '05:00 PM',
                    '06:30 PM',
                    '08:00 PM',
                  ].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReschedulingAppt(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1769AA] rounded-lg"
                >
                  {isBn ? 'সংরক্ষণ করুন' : 'Save New Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
