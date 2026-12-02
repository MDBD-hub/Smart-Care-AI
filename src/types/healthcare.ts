export type UserRole = 'patient' | 'doctor' | 'admin';

export type SupportedCountry = 'United States' | 'Canada' | 'Bangladesh';

export type CurrencyCode = 'USD' | 'CAD' | 'BDT';

export type UILanguage = 'en' | 'bn';

export type AppointmentStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';

export type ReportCategory =
  | 'Blood Test'
  | 'Imaging & Radiology'
  | 'Cardiology'
  | 'Prescription Record'
  | 'Discharge Summary'
  | 'General Lab';

export type MedicineFrequency =
  | 'Once daily'
  | 'Twice daily'
  | 'Three times daily'
  | 'Every 8 hours'
  | 'Weekly'
  | 'As needed';

export interface CountryRecord {
  id: string;
  name: SupportedCountry;
  nameBn: string;
  isoCode: 'US' | 'CA' | 'BD';
  currency: CurrencyCode;
  currencySymbol: string;
  timezone: string;
  phonePrefix: string;
  emergencyNumber: string;
  defaultLat: number;
  defaultLng: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface DivisionRecord {
  id: string;
  country: SupportedCountry;
  name: string;
  nameBn?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DistrictRecord {
  id: string;
  country: SupportedCountry;
  division: string;
  name: string;
  nameBn?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LocationAreaRecord {
  id: string;
  country: SupportedCountry;
  division: string;
  district: string;
  area: string;
  areaBn?: string;
  postalCode?: string;
  lat?: number;
  lng?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  phone?: string;
  country?: SupportedCountry;
  division?: string;
  district?: string;
  area?: string;
  postalCode?: string;
  consentAccepted: boolean;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface PatientProfile {
  id: string;
  userId: string;
  fullName: string;
  dateOfBirth: string;
  bloodGroup: string;
  allergies: string;
  emergencyContact: string;
  chronicConditions: string;
  country?: SupportedCountry;
  division?: string;
  district?: string;
  area?: string;
  postalCode?: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface DoctorProfile {
  id: string;
  userId: string;
  fullName: string;
  specialization: string;
  qualifications: string;
  experienceYears: number;
  hospital: string;
  location: string;
  country?: SupportedCountry;
  division?: string;
  district?: string;
  area?: string;
  postalCode?: string;
  bmdcNumber?: string;
  availableDays?: string;
  contactPhone?: string;
  currency?: CurrencyCode;
  consultationFee: number;
  consultationModes?: string;
  availabilitySlots: string; // comma-separated slots e.g. "09:00 AM, 10:30 AM, 02:00 PM, 04:30 PM"
  photoUrl: string;
  bio: string;
  verified: boolean;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone?: string;
  doctorId: string;
  doctorName: string;
  specialization: string;
  hospital: string;
  country?: SupportedCountry;
  division?: string;
  district?: string;
  area?: string;
  currency?: CurrencyCode;
  timezone?: string;
  appointmentDate: string;
  timeSlot: string;
  consultationType?: 'In-Person Chamber' | 'Video Consultation' | string;
  reason: string;
  status: AppointmentStatus;
  consultationFee: number;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface MedicalReport {
  id: string;
  patientId: string;
  country?: SupportedCountry;
  title: string;
  category: ReportCategory;
  reportDate: string;
  description: string;
  fileName: string;
  fileType: 'application/pdf' | 'image/jpeg' | 'image/png';
  fileSize: number;
  fileDataUrl?: string;
  authorizedDoctorIds?: string;
  aiSummary?: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface MedicineReminder {
  id: string;
  patientId: string;
  country?: SupportedCountry;
  medicineName: string;
  dosage: string;
  frequency: MedicineFrequency;
  startDate: string;
  endDate: string;
  reminderTime: string;
  prescribedBy: string;
  takenCount: number;
  lastTakenAt?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface HospitalRecord {
  id: string;
  name: string;
  address: string;
  phone: string;
  emergencyAvailable: boolean;
  lat: number;
  lng: number;
  specialties: string;
  country?: SupportedCountry;
  division?: string;
  district?: string;
  area?: string;
  postalCode?: string;
  logoUrl?: string;
  distanceKm?: number;
  source: 'google_maps' | 'directory_demo' | 'admin_verified' | 'pending_verification';
  placeId?: string;
  rating?: number;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  country?: SupportedCountry;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface ChatConversation {
  id: string;
  userId: string;
  language: 'en' | 'bn';
  userMessage: string;
  assistantResponse: string;
  isEmergencyAlert: boolean;
  createdAt: string;
  isDemo?: boolean;
}

export interface AdminLogItem {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetId: string;
  details: string;
  createdAt: string;
  isDemo?: boolean;
}

export type AppSection =
  | 'dashboard'
  | 'doctors'
  | 'chatbot'
  | 'assistant'
  | 'reports'
  | 'reminders'
  | 'hospitals'
  | 'doctor-portal'
  | 'admin-portal';
