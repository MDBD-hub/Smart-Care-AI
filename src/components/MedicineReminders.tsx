import React, { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Clock,
  Edit3,
  Info,
  Pill,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { MedicineFrequency, MedicineReminder, UserAccount } from '../types/healthcare';
import { sanitizeInput } from '../utils/healthcareLogic';

interface MedicineRemindersProps {
  currentUser: UserAccount;
  reminders: MedicineReminder[];
  onAddReminder: (
    reminder: Omit<MedicineReminder, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateReminder: (id: string, updates: Partial<MedicineReminder>) => Promise<void>;
  onMarkTaken: (id: string) => Promise<void>;
  onDeleteReminder: (id: string) => Promise<void>;
}

const FREQUENCIES: MedicineFrequency[] = [
  'Once daily',
  'Twice daily',
  'Three times daily',
  'Every 8 hours',
  'Weekly',
  'As needed',
];

export const MedicineReminders: React.FC<MedicineRemindersProps> = ({
  currentUser,
  reminders,
  onAddReminder,
  onUpdateReminder,
  onMarkTaken,
  onDeleteReminder,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [medicineName, setMedicineName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState<MedicineFrequency>('Once daily');
  const [startDate, setStartDate] = useState('2026-11-29');
  const [endDate, setEndDate] = useState('2027-02-28');
  const [reminderTime, setReminderTime] = useState('08:30');
  const [prescribedBy, setPrescribedBy] = useState('');

  const [browserNotifStatus, setBrowserNotifStatus] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [inAppTestAlert, setInAppTestAlert] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const resetForm = () => {
    setMedicineName('');
    setDosage('');
    setFrequency('Once daily');
    setStartDate('2026-11-29');
    setEndDate('2027-02-28');
    setReminderTime('08:30');
    setPrescribedBy('');
    setEditingId(null);
    setShowForm(false);
  };

  const handleEditClick = (rem: MedicineReminder) => {
    setEditingId(rem.id);
    setMedicineName(rem.medicineName);
    setDosage(rem.dosage);
    setFrequency(rem.frequency);
    setStartDate(rem.startDate);
    setEndDate(rem.endDate);
    setReminderTime(rem.reminderTime);
    setPrescribedBy(rem.prescribedBy);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medicineName.trim() || !dosage.trim()) return;

    if (editingId) {
      await onUpdateReminder(editingId, {
        medicineName: sanitizeInput(medicineName, 120),
        dosage: sanitizeInput(dosage, 80),
        frequency,
        startDate,
        endDate,
        reminderTime,
        prescribedBy: sanitizeInput(prescribedBy || 'Self-entered / Clinician Prescribed', 120),
      });
    } else {
      await onAddReminder({
        patientId: currentUser.uid,
        medicineName: sanitizeInput(medicineName, 120),
        dosage: sanitizeInput(dosage, 80),
        frequency,
        startDate,
        endDate,
        reminderTime,
        prescribedBy: sanitizeInput(prescribedBy || 'Self-entered / Clinician Prescribed', 120),
        takenCount: 0,
        lastTakenAt: 'Not taken yet',
        active: true,
      });
    }
    resetForm();
  };

  const handleEnableBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') {
      setBrowserNotifStatus('unsupported');
      setInAppTestAlert(
        'Browser push API is not available in this sandboxed environment. In-App Scheduled Reminder Fallback is active.'
      );
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setBrowserNotifStatus(perm);
      if (perm === 'granted') {
        new Notification('SmartCare AI Medication Reminder Enabled', {
          body: 'You will receive scheduled medication alerts while SmartCare AI is open.',
        });
      } else {
        setInAppTestAlert(
          'Browser notifications were not granted. In-App Reminder Banner Fallback is active.'
        );
      }
    } catch {
      setInAppTestAlert(
        'In-App Reminder Alert Fallback is active for this session.'
      );
    }
  };

  const handleSimulateReminderAlert = (rem: MedicineReminder) => {
    setInAppTestAlert(
      `Scheduled Dose Reminder (${rem.reminderTime}): Time to take ${rem.medicineName} — ${rem.dosage} (${rem.frequency}).`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Medicine Reminder & Adherence System
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Track medications entered by you or prescribed by your clinician. SmartCare AI never
            generates automatic prescriptions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleEnableBrowserNotifications}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5 text-[#1769AA]" />
            <span>
              {browserNotifStatus === 'granted'
                ? 'Browser Alerts Active'
                : 'Enable Notification Alerts'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (showForm) resetForm();
              else setShowForm(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1769AA] hover:bg-[#12558a] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{showForm ? 'Close Form' : 'Add Medicine Reminder'}</span>
          </button>
        </div>
      </div>

      {/* Documented Notification Scheduling Notice */}
      <div className="bg-[#F8FBFE] border border-slate-200 rounded-xl p-4 flex items-start gap-3 text-xs text-slate-700">
        <Info className="w-4 h-4 text-[#1769AA] shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-slate-900">
            Notification Scheduling & In-App Fallback Architecture
          </p>
          <p className="mt-0.5 text-slate-600 leading-relaxed">
            When browser notification permission is granted, alerts trigger at your scheduled
            reminder time. In iframe preview environments or when background push service workers
            are restricted, SmartCare AI automatically falls back to high-visibility In-App Reminder
            Alerts and Patient Dashboard dose cards.
          </p>
        </div>
      </div>

      {inAppTestAlert && (
        <div
          role="alert"
          className="bg-teal-50 border border-teal-200 text-teal-950 rounded-xl p-4 flex items-center justify-between gap-3 text-xs font-medium"
        >
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#16A6A1] shrink-0" />
            <span>{inAppTestAlert}</span>
          </div>
          <button
            type="button"
            onClick={() => setInAppTestAlert(null)}
            aria-label="Dismiss reminder alert"
          >
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>
      )}

      {/* Add / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">
            {editingId ? 'Edit Medicine Reminder' : 'Create New Medicine Reminder'}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="med-name-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Medicine Name
              </label>
              <input
                id="med-name-input"
                type="text"
                value={medicineName}
                onChange={(e) => setMedicineName(e.target.value)}
                placeholder="e.g., Metformin HCl"
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="med-dosage-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Dosage (Entered by Patient or Clinician)
              </label>
              <input
                id="med-dosage-input"
                type="text"
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
                placeholder="e.g., 500 mg tablet with meal"
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="med-freq-select"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Frequency
              </label>
              <select
                id="med-freq-select"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as MedicineFrequency)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="med-time-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Reminder Time (24h)
              </label>
              <input
                id="med-time-input"
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono-tabular"
              />
            </div>

            <div>
              <label
                htmlFor="med-start-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Start Date
              </label>
              <input
                id="med-start-input"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono-tabular"
              />
            </div>

            <div>
              <label
                htmlFor="med-end-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                End Date
              </label>
              <input
                id="med-end-input"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono-tabular"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="med-prescriber-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Prescribing Clinician or Note
            </label>
            <input
              id="med-prescriber-input"
              type="text"
              value={prescribedBy}
              onChange={(e) => setPrescribedBy(e.target.value)}
              placeholder="e.g., Prescribed by Dr. Elena Vance, MD"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-[#1769AA] hover:bg-[#12558a] rounded-lg"
            >
              {editingId ? 'Save Changes' : 'Create Reminder'}
            </button>
          </div>
        </form>
      )}

      {/* Reminders List & Adherence History */}
      {reminders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <Pill className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No medicine reminders configured</p>
          <p className="text-xs text-slate-500 mt-1">
            Add your prescribed medications to receive daily reminders and log doses taken.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reminders.map((rem) => (
            <div
              key={rem.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Clock className="w-3.5 h-3.5 text-[#16A6A1]" />
                    <span className="font-mono-tabular font-bold text-slate-900">
                      {rem.reminderTime}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{rem.frequency}</span>
                    <span aria-hidden="true">·</span>
                    <span className={rem.active ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                      {rem.active ? 'Active' : 'Paused'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSimulateReminderAlert(rem)}
                      aria-label={`Test alert for ${rem.medicineName}`}
                      className="px-2 py-1 text-[11px] font-medium text-[#1769AA] hover:bg-sky-50 rounded"
                    >
                      Test Alert
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditClick(rem)}
                      aria-label={`Edit ${rem.medicineName}`}
                      className="p-1.5 text-slate-500 hover:text-slate-800 rounded"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteId === rem.id ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteReminder(rem.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-1 text-[11px] font-semibold text-white bg-red-600 rounded"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(rem.id)}
                        aria-label={`Delete ${rem.medicineName}`}
                        className="p-1.5 text-slate-500 hover:text-red-600 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="text-base font-bold text-slate-900 mt-1.5">{rem.medicineName}</h3>
                <p className="text-xs font-medium text-slate-700 mt-0.5">{rem.dosage}</p>
                <p className="text-xs text-slate-500 mt-1">
                  Source: {rem.prescribedBy || 'Patient Entered'} · Duration:{' '}
                  <span className="font-mono-tabular">
                    {rem.startDate} to {rem.endDate}
                  </span>
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                <div className="text-xs text-slate-500">
                  <span className="font-mono-tabular font-semibold text-slate-900">
                    {rem.takenCount} doses logged
                  </span>
                  {rem.lastTakenAt && (
                    <span className="block text-[11px] text-slate-500 font-mono-tabular">
                      Last taken: {rem.lastTakenAt}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onMarkTaken(rem.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Mark Taken Now</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
