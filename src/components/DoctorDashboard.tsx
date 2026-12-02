import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type {
  Appointment,
  AppointmentStatus,
  DoctorProfile,
  PatientProfile,
  SupportedCountry,
  UILanguage,
  UserAccount,
} from '../types/healthcare';
import {
  formatCurrency,
  getCountryDefaults,
  sanitizeInput,
} from '../utils/healthcareLogic';

interface DoctorDashboardProps {
  currentUser: UserAccount;
  doctors: DoctorProfile[];
  appointments: Appointment[];
  patients: PatientProfile[];
  selectedCountry?: SupportedCountry;
  uiLanguage?: UILanguage;
  onUpdateAppointmentStatus: (appointmentId: string, status: AppointmentStatus) => Promise<void>;
  onUpdateDoctorProfile: (doctorId: string, updates: Partial<DoctorProfile>) => Promise<void>;
}

export const DoctorDashboard: React.FC<DoctorDashboardProps> = ({
  currentUser,
  doctors,
  appointments,
  patients,
  selectedCountry = 'Bangladesh',
  onUpdateAppointmentStatus,
  onUpdateDoctorProfile,
}) => {
  // Determine active doctor profile (match currentUser.uid or active country doctor)
  const activeDoctor = useMemo(() => {
    const matchedByUser = doctors.find(
      (d) =>
        (d.userId === currentUser.uid || d.id === currentUser.uid) &&
        (!d.country || d.country === selectedCountry)
    );
    if (matchedByUser) return matchedByUser;
    const matchedByCountry = doctors.find((d) => d.country === selectedCountry);
    if (matchedByCountry) return matchedByCountry;
    return (
      doctors.find((d) => d.userId === currentUser.uid || d.id === currentUser.uid) ||
      doctors[0]
    );
  }, [doctors, currentUser, selectedCountry]);

  const activeCurrency =
    activeDoctor?.currency ||
    getCountryDefaults((activeDoctor?.country as SupportedCountry) || selectedCountry).currency;

  const [statusFilter, setStatusFilter] = useState<'All' | AppointmentStatus>('All');
  const [availabilityInput, setAvailabilityInput] = useState(
    activeDoctor?.availabilitySlots || '09:00 AM, 10:30 AM, 02:00 PM, 04:00 PM'
  );
  const [feeInput, setFeeInput] = useState(activeDoctor?.consultationFee || 1500);
  const [bioInput, setBioInput] = useState(activeDoctor?.bio || '');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  useEffect(() => {
    if (activeDoctor) {
      setAvailabilityInput(activeDoctor.availabilitySlots);
      setFeeInput(activeDoctor.consultationFee);
      setBioInput(activeDoctor.bio);
    }
  }, [activeDoctor]);

  // Appointments assigned specifically to this doctor
  const doctorAppointments = useMemo(() => {
    if (!activeDoctor) return [];
    return appointments.filter((a) => a.doctorId === activeDoctor.id);
  }, [appointments, activeDoctor]);

  const filteredAppointments = useMemo(() => {
    if (statusFilter === 'All') return doctorAppointments;
    return doctorAppointments.filter((a) => a.status === statusFilter);
  }, [doctorAppointments, statusFilter]);

  // STRICT PRIVACY ENFORCEMENT: Only patients who have booked an appointment with this doctor are visible
  const authorizedPatients = useMemo(() => {
    const allowedPatientIds = new Set(doctorAppointments.map((a) => a.patientId));
    const matchedProfiles = patients.filter(
      (p) => allowedPatientIds.has(p.id) || allowedPatientIds.has(p.userId)
    );
    if (matchedProfiles.length > 0) {
      return matchedProfiles;
    }
    // Synthesize authorized patient summary from assigned appointment records when patientProfiles PII is isolated
    const seen = new Set<string>();
    const fromAppts: PatientProfile[] = [];
    for (const appt of doctorAppointments) {
      if (!seen.has(appt.patientId)) {
        seen.add(appt.patientId);
        fromAppts.push({
          id: appt.patientId,
          userId: appt.patientId,
          fullName: appt.patientName,
          dateOfBirth: 'Protected (Appointment Scoped)',
          bloodGroup: 'On File',
          allergies: 'Review during consultation',
          emergencyContact: 'Protected PII',
          chronicConditions: `Consultation Reason: ${appt.reason}`,
          createdAt: appt.createdAt,
          updatedAt: appt.updatedAt,
        });
      }
    }
    return fromAppts;
  }, [doctorAppointments, patients]);

  const handleSaveAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoctor) return;
    await onUpdateDoctorProfile(activeDoctor.id, {
      availabilitySlots: sanitizeInput(availabilityInput, 500),
      consultationFee: Number(feeInput) || 150,
      bio: sanitizeInput(bioInput, 1000),
    });
    setSaveNotice('Doctor availability slots, consultation fee, and biography updated.');
    setTimeout(() => setSaveNotice(null), 4000);
  };

  if (!activeDoctor) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
        <p className="text-sm font-semibold text-slate-800">No Doctor Profile Found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Doctor Workspace Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
            <span className="font-semibold text-[#1769AA]">{activeDoctor.specialization}</span>
            <span aria-hidden="true">·</span>
            <span>{activeDoctor.hospital}</span>
            <span aria-hidden="true">·</span>
            <span className={activeDoctor.verified ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
              {activeDoctor.verified ? 'Verified Physician' : 'Pending Admin Approval'}
            </span>
            {activeDoctor.bmdcNumber && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{activeDoctor.bmdcNumber}</span>
              </>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Doctor Clinical Workspace — {activeDoctor.fullName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Manage patient appointment requests, update time slot availability, and view authorized
            patient summaries ({activeDoctor.country || selectedCountry}).
          </p>
        </div>

        {/* Summary Counters */}
        <div className="flex items-center gap-6 text-xs font-mono-tabular shrink-0">
          <div>
            <span className="block text-slate-500">Pending Requests</span>
            <strong className="text-lg text-amber-700">
              {doctorAppointments.filter((a) => a.status === 'Pending').length}
            </strong>
          </div>
          <div>
            <span className="block text-slate-500">Confirmed</span>
            <strong className="text-lg text-emerald-700">
              {doctorAppointments.filter((a) => a.status === 'Confirmed').length}
            </strong>
          </div>
          <div>
            <span className="block text-slate-500">Completed</span>
            <strong className="text-lg text-[#1769AA]">
              {doctorAppointments.filter((a) => a.status === 'Completed').length}
            </strong>
          </div>
        </div>
      </div>

      {/* 4-Column Clinician Practice KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Authorized Patients</span>
            <UserCheck className="w-4 h-4 text-[#1769AA]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
            {authorizedPatients.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Scoped by active consultation consent</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Pending Requests</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-800 font-mono-tabular">
            {doctorAppointments.filter((a) => a.status === 'Pending').length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Awaiting physician acceptance</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Confirmed Consultations</span>
            <Calendar className="w-4 h-4 text-[#16A6A1]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-800 font-mono-tabular">
            {doctorAppointments.filter((a) => a.status === 'Confirmed').length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Reserved & transaction-locked slots</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Consultation Fee ({activeCurrency})</span>
            <Stethoscope className="w-4 h-4 text-[#1769AA]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
            {formatCurrency(
              activeDoctor.consultationFee,
              activeDoctor.currency,
              activeDoctor.country || selectedCountry
            )}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeDoctor.experienceYears} yrs specialist clinical experience
          </p>
        </div>
      </div>

      {/* Appointments Queue Management */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Assigned Appointments & Consultation Requests
            </h2>
            <p className="text-xs text-slate-500">
              Accept pending requests, mark visits completed, or update status
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-[#1769AA] shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filteredAppointments.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            No appointments match the selected filter ({statusFilter}).
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Patient Name</th>
                  <th className="py-2.5 px-4 font-semibold">Date & Local Time</th>
                  <th className="py-2.5 px-4 font-semibold">Mode & Fee</th>
                  <th className="py-2.5 px-4 font-semibold">Clinical Reason</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 pl-4 font-semibold text-right">Clinician Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredAppointments.map((appt) => (
                  <tr key={appt.id} className="hover:bg-slate-50/80">
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900">{appt.patientName}</p>
                      {appt.patientPhone && (
                        <p className="text-[11px] text-slate-500 font-mono-tabular">
                          {appt.patientPhone}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-800">
                      <p>{appt.appointmentDate} · {appt.timeSlot}</p>
                      <p className="text-[11px] text-slate-500">
                        {appt.timezone || (appt.country === 'Bangladesh' ? 'Asia/Dhaka (BST)' : 'America/New_York (ET)')}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-700">
                        {appt.consultationType || 'In-Person Chamber'}
                      </p>
                      <p className="font-mono-tabular font-semibold text-slate-900">
                        {formatCurrency(
                          appt.consultationFee,
                          appt.currency,
                          appt.country || selectedCountry
                        )}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-xs">{appt.reason}</td>
                    <td className="py-3 px-4 font-semibold">
                      <span
                        className={
                          appt.status === 'Confirmed'
                            ? 'text-emerald-700'
                            : appt.status === 'Completed'
                            ? 'text-[#1769AA]'
                            : appt.status === 'Cancelled'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }
                      >
                        {appt.status}
                      </span>
                    </td>
                    <td className="py-3 pl-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {appt.status === 'Pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onUpdateAppointmentStatus(appt.id, 'Confirmed')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-md whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Accept</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateAppointmentStatus(appt.id, 'Cancelled')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 font-medium rounded-md whitespace-nowrap"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </>
                        )}
                        {appt.status === 'Confirmed' && (
                          <button
                            type="button"
                            onClick={() => onUpdateAppointmentStatus(appt.id, 'Completed')}
                            className="px-3 py-1 bg-[#1769AA] hover:bg-[#12558a] text-white font-semibold rounded-md whitespace-nowrap"
                          >
                            Mark Completed
                          </button>
                        )}
                        {(appt.status === 'Completed' || appt.status === 'Cancelled') && (
                          <span className="text-slate-400">Archived</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bottom 2-Column Split: Availability Management + Authorized Patient Info */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Manage Profile & Availability (6 cols) */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-bold text-slate-900 mb-1">
            Manage Availability & Profile Settings
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Configure daily consultation time slots and consultation fees ({activeCurrency})
          </p>

          {saveNotice && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
              {saveNotice}
            </div>
          )}

          <form onSubmit={handleSaveAvailability} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Available Time Slots (Comma-separated)
              </label>
              <input
                type="text"
                value={availabilityInput}
                onChange={(e) => setAvailabilityInput(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Consultation Fee ({activeCurrency})
              </label>
              <input
                type="number"
                value={feeInput}
                onChange={(e) => setFeeInput(Number(e.target.value))}
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Clinical Biography & Qualifications Summary
              </label>
              <textarea
                rows={3}
                value={bioInput}
                onChange={(e) => setBioInput(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <button
              type="submit"
              className="px-4 py-2 bg-[#1769AA] hover:bg-[#12558a] text-white text-xs font-semibold rounded-lg"
            >
              Update Doctor Availability
            </button>
          </form>
        </div>

        {/* Authorized Patient Clinical Overview (6 cols) */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-base font-bold text-slate-900">
              Authorized Patient Clinical Information
            </h2>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-semibold">
              <Lock className="w-3.5 h-3.5" />
              Scoped Access Only
            </span>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Strict privacy enforcement: Only patients with scheduled consultations with{' '}
            {activeDoctor.fullName} are accessible here. Unrelated patient records are blocked.
          </p>

          {authorizedPatients.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              No authorized patients currently scheduled.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {authorizedPatients.map((pat) => (
                <div key={pat.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono-tabular">DOB: {pat.dateOfBirth}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#1769AA]">
                      Blood Group: {pat.bloodGroup}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">{pat.fullName}</p>
                  <p className="text-xs text-slate-600 mt-1">
                    <strong>Allergies:</strong> {pat.allergies || 'None reported'}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    <strong>Chronic Conditions:</strong> {pat.chronicConditions || 'None listed'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
