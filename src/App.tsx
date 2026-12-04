import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ShieldAlert } from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  DEMO_ADMIN_LOGS,
  DEMO_APPOINTMENTS,
  DEMO_CONVERSATIONS,
  DEMO_DOCTORS,
  DEMO_HOSPITALS,
  DEMO_NOTIFICATIONS,
  DEMO_PATIENTS,
  DEMO_REMINDERS,
  DEMO_REPORTS,
  DEMO_USERS,
  INITIAL_DISTRICTS,
  INITIAL_DIVISIONS,
  INITIAL_LOCATIONS,
} from './data/demoData';
import type {
  AdminLogItem,
  AppSection,
  Appointment,
  AppointmentStatus,
  ChatConversation,
  CurrencyCode,
  DistrictRecord,
  DivisionRecord,
  DoctorProfile,
  HospitalRecord,
  LocationAreaRecord,
  MedicalReport,
  MedicineReminder,
  NotificationItem,
  PatientProfile,
  SupportedCountry,
  UILanguage,
  UserAccount,
  UserRole,
} from './types/healthcare';
import {
  canAccessSection,
  canPerformRoleAction,
  getCountryDefaults,
  getCountryScopedClinicalData,
  normalizeFirestoreTimestamp,
  sanitizeInput,
} from './utils/healthcareLogic';
import { NavbarAndSidebar } from './components/NavbarAndSidebar';
import { AuthModal } from './components/AuthModal';
import { PatientDashboard } from './components/PatientDashboard';
import { DoctorDirectory } from './components/DoctorDirectory';
import { AIChatbot } from './components/AIChatbot';
import { AIHealthAssistant } from './components/AIHealthAssistant';
import { MedicalReports } from './components/MedicalReports';
import { MedicineReminders } from './components/MedicineReminders';
import { HospitalFinder } from './components/HospitalFinder';
import { DoctorDashboard } from './components/DoctorDashboard';
import { AdminDashboard } from './components/AdminDashboard';

function mapFirestoreDoc<T extends { id: string; createdAt?: string; updatedAt?: string }>(
  docId: string,
  rawData: Record<string, any>
): T {
  const normalized: Record<string, any> = {
    ...rawData,
    id: docId,
  };
  if ('createdAt' in rawData) {
    normalized.createdAt = normalizeFirestoreTimestamp(rawData.createdAt);
  }
  if ('updatedAt' in rawData) {
    normalized.updatedAt = normalizeFirestoreTimestamp(rawData.updatedAt);
  }
  return normalized as T;
}

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [quickDoctorQuery, setQuickDoctorQuery] = useState<string>('');
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);
  const [rbacFeedback, setRbacFeedback] = useState<string | null>(null);

  // Global Country & Language State (Bangladesh, United States, Canada + English / বাংলা)
  const [selectedCountry, setSelectedCountry] = useState<SupportedCountry>('Bangladesh');
  const [uiLanguage, setUiLanguage] = useState<UILanguage>('en');

  // Geographical Hierarchy State (Divisions, Districts, Popular Areas)
  const [divisions, setDivisions] = useState<DivisionRecord[]>(INITIAL_DIVISIONS);
  const [districts, setDistricts] = useState<DistrictRecord[]>(INITIAL_DISTRICTS);
  const [locations, setLocations] = useState<LocationAreaRecord[]>(INITIAL_LOCATIONS);

  // User & Firestore Collection State
  const [currentUser, setCurrentUser] = useState<UserAccount>(DEMO_USERS[0]);
  const [patients, setPatients] = useState<PatientProfile[]>(DEMO_PATIENTS);
  const [doctors, setDoctors] = useState<DoctorProfile[]>(DEMO_DOCTORS);
  const [appointments, setAppointments] = useState<Appointment[]>(DEMO_APPOINTMENTS);
  const [reports, setReports] = useState<MedicalReport[]>(DEMO_REPORTS);
  const [reminders, setReminders] = useState<MedicineReminder[]>(DEMO_REMINDERS);
  const [hospitals, setHospitals] = useState<HospitalRecord[]>(DEMO_HOSPITALS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEMO_NOTIFICATIONS);
  const [conversations, setConversations] = useState<ChatConversation[]>(DEMO_CONVERSATIONS);
  const [adminLogs, setAdminLogs] = useState<AdminLogItem[]>(DEMO_ADMIN_LOGS);

  // Listen for Google Maps Platform Demo Key Quota Event
  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Public & Role-Scoped Firestore Catalog Listeners (Only attach when auth is ready and user is authenticated)
  useEffect(() => {
    if (!authReady || !isAuthenticated || !auth.currentUser) return;

    const unsubPublicDoctors = onSnapshot(
      query(collection(db, 'doctorProfiles'), where('verified', '==', true)),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => mapFirestoreDoc<DoctorProfile>(d.id, d.data()));
          setDoctors((prev) => {
            const unverifiedFromPrev = prev.filter((item) => !item.verified);
            const mapById = new Map<string, DoctorProfile>();
            for (const docItem of [...DEMO_DOCTORS, ...list, ...unverifiedFromPrev]) {
              mapById.set(docItem.id, docItem);
            }
            return Array.from(mapById.values());
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'doctorProfiles')
    );

    const unsubPublicHospitals = onSnapshot(
      query(collection(db, 'hospitals'), where('emergencyAvailable', 'in', [true, false])),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => mapFirestoreDoc<HospitalRecord>(d.id, d.data()));
          setHospitals((prev) => {
            const mapById = new Map<string, HospitalRecord>();
            for (const h of [...DEMO_HOSPITALS, ...list]) {
              mapById.set(h.id, h);
            }
            return Array.from(mapById.values());
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'hospitals')
    );

    const unsubDivisions = onSnapshot(
      collection(db, 'divisions'),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => mapFirestoreDoc<DivisionRecord>(d.id, d.data()));
          setDivisions((prev) => {
            const mapById = new Map<string, DivisionRecord>();
            for (const item of [...INITIAL_DIVISIONS, ...prev, ...list]) {
              mapById.set(item.id, item);
            }
            return Array.from(mapById.values());
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'divisions')
    );

    const unsubDistricts = onSnapshot(
      collection(db, 'districts'),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => mapFirestoreDoc<DistrictRecord>(d.id, d.data()));
          setDistricts((prev) => {
            const mapById = new Map<string, DistrictRecord>();
            for (const item of [...INITIAL_DISTRICTS, ...prev, ...list]) {
              mapById.set(item.id, item);
            }
            return Array.from(mapById.values());
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'districts')
    );

    const unsubLocations = onSnapshot(
      collection(db, 'locations'),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => mapFirestoreDoc<LocationAreaRecord>(d.id, d.data()));
          setLocations((prev) => {
            const mapById = new Map<string, LocationAreaRecord>();
            for (const item of [...INITIAL_LOCATIONS, ...prev, ...list]) {
              mapById.set(item.id, item);
            }
            return Array.from(mapById.values());
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'locations')
    );

    return () => {
      unsubPublicDoctors();
      unsubPublicHospitals();
      unsubDivisions();
      unsubDistricts();
      unsubLocations();
    };
  }, [authReady, isAuthenticated]);

  // Listen for Real Firebase Auth State Changes & Bootstrap User Profile in Firestore
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setIsAuthenticated(false);
        setAuthReady(true);
        return;
      }

      setIsAuthenticated(true);
      const isBootstrappedAdmin = fbUser.email === 'rsacanva@gmail.com';
      const userDocRef = doc(db, 'users', fbUser.uid);
      const patientDocRef = doc(db, 'patientProfiles', fbUser.uid);

      try {
        const existingUserSnap = await getDoc(userDocRef);
        let resolvedRole: UserRole = isBootstrappedAdmin ? 'admin' : 'patient';
        let resolvedName = sanitizeInput(
          fbUser.displayName || fbUser.email?.split('@')[0] || 'SmartCare Patient',
          120
        );
        let resolvedPhone = '';
        let resolvedConsent = true;
        let resolvedCountry: SupportedCountry = selectedCountry;

        if (existingUserSnap.exists()) {
          const data = existingUserSnap.data();
          resolvedRole = isBootstrappedAdmin ? 'admin' : (data.role as UserRole) || 'patient';
          resolvedName = data.displayName || resolvedName;
          resolvedPhone = data.phone || '';
          resolvedConsent = data.consentAccepted ?? true;
          if (
            data.country === 'Bangladesh' ||
            data.country === 'United States' ||
            data.country === 'Canada'
          ) {
            resolvedCountry = data.country;
            setSelectedCountry(data.country);
          }
        } else {
          await setDoc(userDocRef, {
            uid: fbUser.uid,
            email: sanitizeInput(fbUser.email || 'user@smartcare.example', 200),
            displayName: resolvedName,
            role: resolvedRole,
            phone: '',
            consentAccepted: true,
            country: selectedCountry,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        const existingPatientSnap = await getDoc(patientDocRef);
        if (!existingPatientSnap.exists()) {
          await setDoc(patientDocRef, {
            userId: fbUser.uid,
            fullName: resolvedName,
            dateOfBirth: '1990-01-01',
            bloodGroup: 'O+',
            allergies: 'None reported',
            emergencyContact: 'Not specified',
            chronicConditions: 'None listed',
            country: resolvedCountry,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        // If bootstrapped admin signs in, seed initial verified doctors & hospitals if Firestore is empty
        if (isBootstrappedAdmin) {
          for (const seedDoc of DEMO_DOCTORS) {
            const docRef = doc(db, 'doctorProfiles', seedDoc.id);
            const docSnap = await getDoc(docRef);
            if (!docSnap.exists()) {
              const docPayload: Record<string, any> = {
                userId: seedDoc.userId,
                fullName: seedDoc.fullName,
                specialization: seedDoc.specialization,
                qualifications: seedDoc.qualifications,
                experienceYears: seedDoc.experienceYears,
                hospital: seedDoc.hospital,
                location: seedDoc.location,
                consultationFee: seedDoc.consultationFee,
                availabilitySlots: seedDoc.availabilitySlots,
                photoUrl: seedDoc.photoUrl,
                bio: seedDoc.bio,
                verified: seedDoc.verified,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              };
              if (seedDoc.country) docPayload.country = seedDoc.country;
              if (seedDoc.division) docPayload.division = seedDoc.division;
              if (seedDoc.district) docPayload.district = seedDoc.district;
              if (seedDoc.area) docPayload.area = seedDoc.area;
              if (seedDoc.bmdcNumber) docPayload.bmdcNumber = seedDoc.bmdcNumber;
              if (seedDoc.availableDays) docPayload.availableDays = seedDoc.availableDays;
              if (seedDoc.contactPhone) docPayload.contactPhone = seedDoc.contactPhone;
              if (seedDoc.currency) docPayload.currency = seedDoc.currency;
              await setDoc(docRef, docPayload);
            }
          }
          for (const seedHosp of DEMO_HOSPITALS) {
            const hospRef = doc(db, 'hospitals', seedHosp.id);
            const hospSnap = await getDoc(hospRef);
            if (!hospSnap.exists()) {
              const hospPayload: Record<string, any> = {
                name: seedHosp.name,
                address: seedHosp.address,
                phone: seedHosp.phone,
                emergencyAvailable: seedHosp.emergencyAvailable,
                lat: seedHosp.lat,
                lng: seedHosp.lng,
                specialties: seedHosp.specialties,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              };
              if (seedHosp.country) hospPayload.country = seedHosp.country;
              if (seedHosp.division) hospPayload.division = seedHosp.division;
              if (seedHosp.district) hospPayload.district = seedHosp.district;
              if (seedHosp.area) hospPayload.area = seedHosp.area;
              await setDoc(hospRef, hospPayload);
            }
          }
        }

        setCurrentUser({
          uid: fbUser.uid,
          email: fbUser.email || 'user@smartcare.example',
          displayName: resolvedName,
          role: resolvedRole,
          phone: resolvedPhone,
          consentAccepted: resolvedConsent,
          country: resolvedCountry,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}`);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsubscribe();
  }, []);

  // Attach Role-Scoped Real-Time Firestore Listeners when Authenticated
  useEffect(() => {
    if (!authReady || !isAuthenticated || !auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const isBootstrappedAdmin =
      auth.currentUser.email === 'rsacanva@gmail.com' && currentUser.role === 'admin';
    const unsubs: (() => void)[] = [];

    // 1. Live User Account Document Listener
    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            setCurrentUser((prev) => ({
              ...prev,
              displayName: data.displayName || prev.displayName,
              phone: data.phone || '',
              consentAccepted: data.consentAccepted ?? true,
              country: data.country || prev.country,
              division: data.division || prev.division,
              district: data.district || prev.district,
              area: data.area || prev.area,
              role:
                auth.currentUser?.email === 'rsacanva@gmail.com'
                  ? prev.role
                  : (data.role as UserRole) || prev.role,
              createdAt: normalizeFirestoreTimestamp(data.createdAt),
              updatedAt: normalizeFirestoreTimestamp(data.updatedAt),
            }));
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
      )
    );

    // 2. Patient Profiles Listener
    if (isBootstrappedAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'patientProfiles'),
          (snap) => {
            if (!snap.empty) {
              setPatients(snap.docs.map((d) => mapFirestoreDoc<PatientProfile>(d.id, d.data())));
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'patientProfiles')
        )
      );
    } else {
      unsubs.push(
        onSnapshot(
          doc(db, 'patientProfiles', uid),
          (snap) => {
            if (snap.exists()) {
              const ownProfile = mapFirestoreDoc<PatientProfile>(snap.id, snap.data());
              setPatients([ownProfile]);
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, `patientProfiles/${uid}`)
        )
      );
    }

    // 3. Doctor Profiles Listener
    if (isBootstrappedAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'doctorProfiles'),
          (snap) => {
            if (!snap.empty) {
              const list = snap.docs.map((d) => mapFirestoreDoc<DoctorProfile>(d.id, d.data()));
              setDoctors((prev) => {
                const mapById = new Map<string, DoctorProfile>();
                for (const item of [...DEMO_DOCTORS, ...prev, ...list]) {
                  mapById.set(item.id, item);
                }
                return Array.from(mapById.values());
              });
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'doctorProfiles')
        )
      );
    } else if (currentUser.role === 'doctor') {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'doctorProfiles'), where('userId', '==', uid)),
          (snap) => {
            if (!snap.empty) {
              const ownDocs = snap.docs.map((d) => mapFirestoreDoc<DoctorProfile>(d.id, d.data()));
              setDoctors((prev) => {
                const mapById = new Map<string, DoctorProfile>();
                for (const item of [...ownDocs, ...prev]) {
                  mapById.set(item.id, item);
                }
                return Array.from(mapById.values());
              });
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'doctorProfiles')
        )
      );
    }

    // 4. Appointments Listener
    if (isBootstrappedAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'appointments'),
          (snap) => {
            if (!snap.empty) {
              setAppointments(snap.docs.map((d) => mapFirestoreDoc<Appointment>(d.id, d.data())));
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'appointments')
        )
      );
    } else if (currentUser.role === 'doctor') {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'appointments'), where('doctorId', '==', uid)),
          (snap) => {
            setAppointments(snap.docs.map((d) => mapFirestoreDoc<Appointment>(d.id, d.data())));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'appointments')
        )
      );
    } else {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'appointments'), where('patientId', '==', uid)),
          (snap) => {
            setAppointments(snap.docs.map((d) => mapFirestoreDoc<Appointment>(d.id, d.data())));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'appointments')
        )
      );
    }

    // 5. Medical Reports Listener
    unsubs.push(
      onSnapshot(
        isBootstrappedAdmin
          ? collection(db, 'medicalReports')
          : query(collection(db, 'medicalReports'), where('patientId', '==', uid)),
        (snap) => {
          setReports(snap.docs.map((d) => mapFirestoreDoc<MedicalReport>(d.id, d.data())));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'medicalReports')
      )
    );

    // 6. Medicine Reminders Listener
    unsubs.push(
      onSnapshot(
        isBootstrappedAdmin
          ? collection(db, 'medicineReminders')
          : query(collection(db, 'medicineReminders'), where('patientId', '==', uid)),
        (snap) => {
          setReminders(snap.docs.map((d) => mapFirestoreDoc<MedicineReminder>(d.id, d.data())));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'medicineReminders')
      )
    );

    // 7. Notifications Listener
    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('userId', '==', uid)),
        (snap) => {
          setNotifications(snap.docs.map((d) => mapFirestoreDoc<NotificationItem>(d.id, d.data())));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    // 8. AI Chatbot Conversations Listener
    unsubs.push(
      onSnapshot(
        query(collection(db, 'conversations'), where('userId', '==', uid)),
        (snap) => {
          const list = snap.docs
            .map((d) => mapFirestoreDoc<ChatConversation>(d.id, d.data()))
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          setConversations(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
      )
    );

    // 9. Admin Audit Logs Listener (Only for Bootstrapped Admin)
    if (isBootstrappedAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'adminLogs'),
          (snap) => {
            const list = snap.docs
              .map((d) => mapFirestoreDoc<AdminLogItem>(d.id, d.data()))
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            if (list.length > 0) {
              setAdminLogs(list);
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'adminLogs')
        )
      );
    }

    return () => {
      for (const unsub of unsubs) {
        unsub();
      }
    };
  }, [authReady, isAuthenticated, currentUser.role]);

  const {
    scopedUser,
    scopedPatientProfile: activePatientProfile,
    scopedAppointments,
    scopedReports,
    scopedReminders,
    scopedNotifications,
  } = getCountryScopedClinicalData({
    selectedCountry,
    isAuthenticated,
    currentUser,
    patients,
    appointments,
    reports,
    reminders,
    notifications,
    demoUsers: DEMO_USERS,
  });

  const appendAuditLog = async (action: string, targetId: string, details: string) => {
    const newId = `log-${Date.now()}`;
    const cleanAction = sanitizeInput(action, 120);
    const cleanTarget = sanitizeInput(targetId, 128);
    const cleanDetails = sanitizeInput(details, 500);

    const newLog: AdminLogItem = {
      id: newId,
      actorId: currentUser.uid,
      actorEmail: currentUser.email,
      action: cleanAction,
      targetId: cleanTarget,
      details: cleanDetails,
      createdAt: new Date().toISOString(),
    };
    setAdminLogs((prev) => [newLog, ...prev]);

    if (
      auth.currentUser &&
      auth.currentUser.email === 'rsacanva@gmail.com' &&
      currentUser.role === 'admin'
    ) {
      try {
        await setDoc(doc(db, 'adminLogs', newId), {
          actorId: auth.currentUser.uid,
          actorEmail: sanitizeInput(auth.currentUser.email || currentUser.email, 200),
          action: cleanAction,
          targetId: cleanTarget,
          details: cleanDetails,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `adminLogs/${newId}`);
      }
    }
  };

  // Protected Section Navigation Handler with RBAC Check
  const handleSelectSection = (section: AppSection) => {
    if (!canAccessSection(currentUser.role, section)) {
      setRbacFeedback(
        `Role-Based Access Control: Section "${section}" requires ${
          section === 'admin-portal'
            ? 'Admin'
            : section === 'doctor-portal'
            ? 'Doctor or Admin'
            : 'Patient or Admin'
        } role permissions. Current active role: ${currentUser.role.toUpperCase()}.`
      );
      return;
    }
    setRbacFeedback(null);
    setActiveSection(section);
  };

  // Switch active role view (Patient / Doctor / Admin) with RBAC verification
  const handleSwitchRole = async (role: UserRole) => {
    setRbacFeedback(null);

    if (auth.currentUser) {
      const isBootstrappedAdmin = auth.currentUser.email === 'rsacanva@gmail.com';
      if (role === 'admin' && !isBootstrappedAdmin) {
        setRbacFeedback(
          'RBAC Permission Denied: Only verified administrator accounts can assume the Admin role in Cloud Firestore.'
        );
        return;
      }

      setCurrentUser((prev) => ({ ...prev, role }));
      if (isBootstrappedAdmin) {
        try {
          await updateDoc(doc(db, 'users', auth.currentUser.uid), {
            role,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
        }
      }
    } else if (isAuthenticated && !currentUser.isDemo) {
      setCurrentUser((prev) => ({ ...prev, role, updatedAt: new Date().toISOString() }));
    } else {
      const matchedRoleAccount =
        DEMO_USERS.find((u) => u.role === role && u.country === selectedCountry) ||
        DEMO_USERS.find((u) => u.role === role) ||
        { ...currentUser, role };
      setCurrentUser(matchedRoleAccount);
    }

    if (role === 'doctor') setActiveSection('doctor-portal');
    else if (role === 'admin') setActiveSection('admin-portal');
    else setActiveSection('dashboard');
  };

  const handleGoogleSignIn = async (
    desiredRole: UserRole,
    customAccount?: { email?: string; displayName?: string }
  ): Promise<{ mode: 'firebase' | 'domain_fallback'; domain?: string }> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const fbUser = cred.user;
      const isBootstrappedAdmin = fbUser.email === 'rsacanva@gmail.com';
      const assignedRole: UserRole =
        desiredRole === 'admin' && !isBootstrappedAdmin ? 'patient' : desiredRole;
      const cleanName = sanitizeInput(
        customAccount?.displayName?.trim() ||
          fbUser.displayName ||
          fbUser.email?.split('@')[0] ||
          'SmartCare User',
        120
      );

      const userPath = `users/${fbUser.uid}`;
      try {
        const userSnap = await getDoc(doc(db, 'users', fbUser.uid));
        if (!userSnap.exists()) {
          await setDoc(doc(db, 'users', fbUser.uid), {
            uid: fbUser.uid,
            email: sanitizeInput(fbUser.email || 'user@smartcare.example', 200),
            displayName: cleanName,
            role: assignedRole,
            phone: '',
            consentAccepted: true,
            country: selectedCountry,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        const patSnap = await getDoc(doc(db, 'patientProfiles', fbUser.uid));
        if (!patSnap.exists()) {
          await setDoc(doc(db, 'patientProfiles', fbUser.uid), {
            userId: fbUser.uid,
            fullName: cleanName,
            dateOfBirth: '1990-01-01',
            bloodGroup: 'O+',
            allergies: 'None reported',
            emergencyContact: 'Not specified',
            chronicConditions: 'None listed',
            country: selectedCountry,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (assignedRole === 'doctor') {
          const docSnap = await getDoc(doc(db, 'doctorProfiles', fbUser.uid));
          if (!docSnap.exists()) {
            const defaults = getCountryDefaults(selectedCountry);
            await setDoc(doc(db, 'doctorProfiles', fbUser.uid), {
              userId: fbUser.uid,
              fullName: cleanName.startsWith('Dr.') ? cleanName : `Dr. ${cleanName}`,
              specialization:
                selectedCountry === 'Bangladesh' ? 'Medicine Specialist' : 'Internal Medicine',
              qualifications:
                selectedCountry === 'Bangladesh' ? 'MBBS (DMC), FCPS' : 'MBBS, MD',
              experienceYears: 5,
              hospital:
                selectedCountry === 'Bangladesh'
                  ? 'Square Hospitals Ltd, Panthapath'
                  : 'Metropolitan Heart & Vascular Institute',
              location: selectedCountry === 'Bangladesh' ? 'Dhanmondi, Dhaka' : 'New York, NY',
              consultationFee: selectedCountry === 'Bangladesh' ? 1200 : 140,
              availabilitySlots: '09:00 AM, 11:00 AM, 02:30 PM',
              photoUrl: 'src/assets/images/doctor_cardiology_specialist_1795984600212.jpg',
              bio: 'Registered physician awaiting administrator credential verification.',
              verified: false,
              country: selectedCountry,
              division: selectedCountry === 'Bangladesh' ? 'Dhaka' : 'New York',
              district: selectedCountry === 'Bangladesh' ? 'Dhaka' : 'New York City',
              area: selectedCountry === 'Bangladesh' ? 'Dhanmondi' : 'Manhattan',
              bmdcNumber:
                selectedCountry === 'Bangladesh' ? 'BMDC-PENDING-REVIEW' : 'BOARD-PENDING',
              currency: defaults.currency,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, userPath);
      }

      if (assignedRole === 'doctor') setActiveSection('doctor-portal');
      else if (assignedRole === 'admin') setActiveSection('admin-portal');
      else setActiveSection('dashboard');

      return { mode: 'firebase' };
    } catch (err: unknown) {
      const errCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const errMsg = err instanceof Error ? err.message : String(err || '');

      const isExternalDomainOrPopupRestriction =
        errCode.includes('auth/unauthorized-domain') ||
        errMsg.includes('auth/unauthorized-domain') ||
        errCode.includes('auth/operation-not-supported-in-this-environment') ||
        errMsg.includes('auth/operation-not-supported-in-this-environment') ||
        errCode.includes('auth/popup-blocked') ||
        errMsg.includes('auth/popup-blocked');

      if (!isExternalDomainOrPopupRestriction) {
        throw err;
      }

      // External domain fallback (e.g., GitHub Pages *.github.io or Netlify *.netlify.app not yet added to Firebase Console Authorized Domains)
      const matchedTemplate =
        DEMO_USERS.find((u) => u.role === desiredRole && u.country === selectedCountry) ||
        DEMO_USERS.find((u) => u.role === desiredRole) ||
        DEMO_USERS[0];

      const fallbackEmail = sanitizeInput(
        customAccount?.email?.trim() ||
          (desiredRole === 'admin' ? 'rsacanva@gmail.com' : matchedTemplate.email),
        200
      );
      const fallbackName = sanitizeInput(
        customAccount?.displayName?.trim() ||
          (customAccount?.email?.trim()
            ? customAccount.email.trim().split('@')[0]
            : matchedTemplate.displayName.replace(/\s*\(Fictional Demo\)/i, '')),
        120
      );
      const nowIso = new Date().toISOString();
      const fallbackUid =
        matchedTemplate.uid || `ext-${desiredRole}-${selectedCountry.toLowerCase().replace(/\s+/g, '-')}`;

      const activatedUser: UserAccount = {
        ...matchedTemplate,
        uid: fallbackUid,
        email: fallbackEmail,
        displayName: fallbackName,
        role: desiredRole,
        country: selectedCountry,
        consentAccepted: true,
        isDemo: false,
        updatedAt: nowIso,
      };

      setIsAuthenticated(true);
      setCurrentUser(activatedUser);
      setPatients((prev) => {
        const existingIndex = prev.findIndex(
          (p) => p.userId === fallbackUid || p.country === selectedCountry
        );
        if (existingIndex === -1) return prev;
        const next = [...prev];
        next[existingIndex] = {
          ...next[existingIndex],
          userId: fallbackUid,
          fullName: fallbackName,
          country: selectedCountry,
          updatedAt: nowIso,
        };
        return next;
      });

      if (desiredRole === 'doctor') setActiveSection('doctor-portal');
      else if (desiredRole === 'admin') setActiveSection('admin-portal');
      else setActiveSection('dashboard');

      const currentDomain =
        typeof window !== 'undefined' && window.location?.hostname
          ? window.location.hostname
          : 'github.io';

      return {
        mode: 'domain_fallback',
        domain: currentDomain,
      };
    }
  };

  const handleSignOut = async () => {
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch {
      // Ignore sign-out errors on static domain fallback sessions
    }
    setIsAuthenticated(false);
    setCurrentUser(DEMO_USERS[0]);
    setActiveSection('dashboard');
  };

  // Profile & Doctor Registration Handlers (Real Firestore Writes)
  const handleUpdateProfile = async (
    updatedUser: Partial<UserAccount>,
    updatedPatient: Partial<PatientProfile>
  ) => {
    const now = new Date().toISOString();
    const cleanName = sanitizeInput(
      updatedUser.displayName || currentUser.displayName,
      120
    );
    const cleanPhone = sanitizeInput(updatedUser.phone || currentUser.phone || '', 40);
    const cleanConsent = updatedUser.consentAccepted ?? currentUser.consentAccepted ?? true;
    const cleanCountry: SupportedCountry =
      (updatedUser.country as SupportedCountry) ||
      (currentUser.country as SupportedCountry) ||
      selectedCountry;
    const cleanDivision = sanitizeInput(
      updatedUser.division ?? currentUser.division ?? '',
      80
    );
    const cleanDistrict = sanitizeInput(
      updatedUser.district ?? currentUser.district ?? '',
      80
    );
    const cleanArea = sanitizeInput(updatedUser.area ?? currentUser.area ?? '', 120);

    const cleanDob = sanitizeInput(
      updatedPatient.dateOfBirth || activePatientProfile.dateOfBirth,
      20
    );
    const cleanBlood = sanitizeInput(
      updatedPatient.bloodGroup || activePatientProfile.bloodGroup,
      10
    );
    const cleanAllergies = sanitizeInput(
      updatedPatient.allergies ?? activePatientProfile.allergies,
      500
    );
    const cleanEmergency = sanitizeInput(
      updatedPatient.emergencyContact ?? activePatientProfile.emergencyContact,
      150
    );
    const cleanConditions = sanitizeInput(
      updatedPatient.chronicConditions ?? activePatientProfile.chronicConditions,
      500
    );

    setCurrentUser((prev) => ({
      ...prev,
      displayName: cleanName,
      phone: cleanPhone,
      consentAccepted: cleanConsent,
      country: cleanCountry,
      division: cleanDivision,
      district: cleanDistrict,
      area: cleanArea,
      updatedAt: now,
    }));
    setSelectedCountry(cleanCountry);
    setPatients((prev) =>
      prev.map((p) =>
        p.id === activePatientProfile.id
          ? {
              ...p,
              fullName: cleanName,
              dateOfBirth: cleanDob,
              bloodGroup: cleanBlood,
              allergies: cleanAllergies,
              emergencyContact: cleanEmergency,
              chronicConditions: cleanConditions,
              country: cleanCountry,
              division: cleanDivision,
              district: cleanDistrict,
              area: cleanArea,
              updatedAt: now,
            }
          : p
      )
    );

    if (auth.currentUser) {
      const uid = auth.currentUser.uid;
      try {
        await updateDoc(doc(db, 'users', uid), {
          displayName: cleanName,
          phone: cleanPhone,
          consentAccepted: cleanConsent,
          country: cleanCountry,
          division: cleanDivision,
          district: cleanDistrict,
          area: cleanArea,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }

      try {
        const patRef = doc(db, 'patientProfiles', uid);
        const patSnap = await getDoc(patRef);
        if (patSnap.exists()) {
          await updateDoc(patRef, {
            fullName: cleanName,
            dateOfBirth: cleanDob,
            bloodGroup: cleanBlood,
            allergies: cleanAllergies,
            emergencyContact: cleanEmergency,
            chronicConditions: cleanConditions,
            country: cleanCountry,
            division: cleanDivision,
            district: cleanDistrict,
            area: cleanArea,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(patRef, {
            userId: uid,
            fullName: cleanName,
            dateOfBirth: cleanDob,
            bloodGroup: cleanBlood,
            allergies: cleanAllergies,
            emergencyContact: cleanEmergency,
            chronicConditions: cleanConditions,
            country: cleanCountry,
            division: cleanDivision,
            district: cleanDistrict,
            area: cleanArea,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `patientProfiles/${uid}`);
      }
    }
  };

  const handleRegisterDoctorAccount = async (doctorData: {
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
  }) => {
    const targetDocId = auth.currentUser ? auth.currentUser.uid : `doc-${Date.now()}`;
    const now = new Date().toISOString();
    const photoUrl = 'src/assets/images/doctor_cardiology_specialist_1795984600212.jpg';
    const docCountry = doctorData.country || selectedCountry;
    const defaults = getCountryDefaults(docCountry);

    const newDoc: DoctorProfile = {
      id: targetDocId,
      userId: currentUser.uid,
      ...doctorData,
      country: docCountry,
      currency: doctorData.currency || defaults.currency,
      photoUrl,
      verified: false, // Must be verified by an administrator before public listing
      createdAt: now,
      updatedAt: now,
    };

    setDoctors((prev) => [newDoc, ...prev.filter((d) => d.id !== targetDocId)]);
    await appendAuditLog(
      'REGISTER_DOCTOR_PENDING',
      targetDocId,
      `Submitted doctor credentials for ${doctorData.fullName} (${doctorData.specialization}, ${docCountry}) awaiting admin BMDC/board approval.`
    );

    if (auth.currentUser) {
      const uid = auth.currentUser.uid;
      try {
        await setDoc(doc(db, 'doctorProfiles', uid), {
          userId: uid,
          fullName: sanitizeInput(doctorData.fullName, 120),
          specialization: sanitizeInput(doctorData.specialization, 100),
          qualifications: sanitizeInput(doctorData.qualifications, 200),
          experienceYears: Number(doctorData.experienceYears) || 1,
          hospital: sanitizeInput(doctorData.hospital, 160),
          location: sanitizeInput(doctorData.location, 120),
          consultationFee: Number(doctorData.consultationFee) || 100,
          availabilitySlots: sanitizeInput(doctorData.availabilitySlots, 500),
          photoUrl,
          bio: sanitizeInput(doctorData.bio || '', 1000),
          verified: false,
          country: docCountry,
          division: sanitizeInput(doctorData.division || '', 80),
          district: sanitizeInput(doctorData.district || '', 80),
          area: sanitizeInput(doctorData.area || '', 120),
          bmdcNumber: sanitizeInput(doctorData.bmdcNumber || '', 60),
          availableDays: sanitizeInput(doctorData.availableDays || '', 200),
          contactPhone: sanitizeInput(doctorData.contactPhone || '', 40),
          currency: doctorData.currency || defaults.currency,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `doctorProfiles/${uid}`);
      }
    }
  };

  // Direct Admin Doctor Creation (Verified or Pending)
  const handleAdminAddDoctor = async (doctorPayload: {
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
  }) => {
    if (!canPerformRoleAction(currentUser.role, currentUser.uid, 'verify_doctor')) {
      setRbacFeedback('RBAC Permission Denied: Only administrators can add verified doctors.');
      return;
    }

    const newId = `doc-bd-${Date.now()}`;
    const now = new Date().toISOString();
    const photoUrl = 'src/assets/images/doctor_cardiology_specialist_1795984600212.jpg';

    const newDoc: DoctorProfile = {
      id: newId,
      userId: currentUser.uid,
      ...doctorPayload,
      photoUrl,
      createdAt: now,
      updatedAt: now,
    };

    setDoctors((prev) => [newDoc, ...prev]);
    await appendAuditLog(
      'ADMIN_ADD_VERIFIED_DOCTOR',
      newId,
      `Added verified doctor ${doctorPayload.fullName} (${doctorPayload.country}, BMDC/ID: ${doctorPayload.bmdcNumber}).`
    );

    if (auth.currentUser) {
      try {
        await setDoc(doc(db, 'doctorProfiles', newId), {
          userId: auth.currentUser.uid,
          fullName: sanitizeInput(doctorPayload.fullName, 120),
          specialization: sanitizeInput(doctorPayload.specialization, 100),
          qualifications: sanitizeInput(doctorPayload.qualifications, 200),
          experienceYears: Number(doctorPayload.experienceYears) || 5,
          hospital: sanitizeInput(doctorPayload.hospital, 160),
          location: sanitizeInput(doctorPayload.location, 120),
          consultationFee: Number(doctorPayload.consultationFee) || 1000,
          availabilitySlots: sanitizeInput(doctorPayload.availabilitySlots, 500),
          photoUrl,
          bio: sanitizeInput(doctorPayload.bio, 1000),
          verified: Boolean(doctorPayload.verified),
          country: doctorPayload.country,
          division: sanitizeInput(doctorPayload.division, 80),
          district: sanitizeInput(doctorPayload.district, 80),
          area: sanitizeInput(doctorPayload.area, 120),
          bmdcNumber: sanitizeInput(doctorPayload.bmdcNumber, 60),
          availableDays: sanitizeInput(doctorPayload.availableDays, 200),
          contactPhone: sanitizeInput(doctorPayload.contactPhone, 40),
          currency: doctorPayload.currency,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `doctorProfiles/${newId}`);
      }
    }
  };

  // Appointment CRUD Handlers (Real Firestore Writes with Country, Currency & Timezone)
  const handleBookAppointment = async ({
    doctor,
    appointmentDate,
    timeSlot,
    reason,
    patientPhone,
    consultationType,
  }: {
    doctor: DoctorProfile;
    appointmentDate: string;
    timeSlot: string;
    reason: string;
    patientPhone: string;
    consultationType?: 'In-Person Chamber' | 'Video Consultation' | string;
  }) => {
    const newId = `appt-${Date.now()}`;
    const notifId = `notif-${Date.now()}`;
    const now = new Date().toISOString();
    const cleanReason = sanitizeInput(reason, 500);
    const cleanPhone = sanitizeInput(patientPhone || scopedUser.phone || '', 40);
    const apptCountry = (doctor.country as SupportedCountry) || selectedCountry;
    const defaults = getCountryDefaults(apptCountry);

    const newAppt: Appointment = {
      id: newId,
      patientId: scopedUser.uid,
      patientName: scopedUser.displayName,
      patientPhone: cleanPhone,
      doctorId: doctor.id,
      doctorName: doctor.fullName,
      specialization: doctor.specialization,
      hospital: doctor.hospital,
      appointmentDate,
      timeSlot,
      reason: cleanReason,
      status: 'Pending',
      consultationFee: doctor.consultationFee,
      consultationType: consultationType || 'In-Person Chamber',
      country: apptCountry,
      currency: doctor.currency || defaults.currency,
      timezone: defaults.timezone,
      createdAt: now,
      updatedAt: now,
    };

    setAppointments((prev) => [newAppt, ...prev]);
    setNotifications((prev) => [
      {
        id: notifId,
        userId: scopedUser.uid,
        title:
          uiLanguage === 'bn'
            ? 'অ্যাপয়েন্টমেন্ট বুকিং জমা হয়েছে'
            : 'Appointment Request Submitted',
        message: `Booked ${doctor.fullName} (${newAppt.consultationType}) on ${appointmentDate} at ${timeSlot} (${defaults.timezone}, Status: Pending).`,
        read: false,
        country: apptCountry,
        createdAt: now,
        updatedAt: now,
      },
      ...prev,
    ]);

    if (auth.currentUser) {
      const uid = auth.currentUser.uid;
      try {
        await setDoc(doc(db, 'appointments', newId), {
          patientId: uid,
          patientName: sanitizeInput(currentUser.displayName, 120),
          patientPhone: cleanPhone,
          doctorId: doctor.id,
          doctorName: sanitizeInput(doctor.fullName, 120),
          specialization: sanitizeInput(doctor.specialization, 100),
          hospital: sanitizeInput(doctor.hospital, 160),
          appointmentDate: sanitizeInput(appointmentDate, 20),
          timeSlot: sanitizeInput(timeSlot, 40),
          reason: cleanReason,
          status: 'Pending',
          consultationFee: Number(doctor.consultationFee) || 0,
          country: apptCountry,
          currency: doctor.currency || defaults.currency,
          timezone: defaults.timezone,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'notifications', notifId), {
          userId: uid,
          title: 'Appointment Request Submitted',
          message: sanitizeInput(
            `Booked ${doctor.fullName} on ${appointmentDate} at ${timeSlot} (${defaults.timezone}, Status: Pending).`,
            500
          ),
          read: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `appointments/${newId}`);
      }
    }
  };

  const handleRescheduleAppointment = async (
    appointmentId: string,
    newDate: string,
    newTimeSlot: string
  ) => {
    const now = new Date().toISOString();
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              appointmentDate: newDate,
              timeSlot: newTimeSlot,
              status: 'Pending',
              updatedAt: now,
            }
          : a
      )
    );

    if (auth.currentUser) {
      try {
        await updateDoc(doc(db, 'appointments', appointmentId), {
          appointmentDate: sanitizeInput(newDate, 20),
          timeSlot: sanitizeInput(newTimeSlot, 40),
          status: 'Pending',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `appointments/${appointmentId}`);
      }
    }
  };

  const handleUpdateAppointmentStatus = async (
    appointmentId: string,
    status: AppointmentStatus
  ) => {
    const now = new Date().toISOString();
    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, status, updatedAt: now } : a))
    );
    await appendAuditLog(
      'UPDATE_APPOINTMENT_STATUS',
      appointmentId,
      `Changed appointment ${appointmentId} status to ${status}.`
    );

    if (auth.currentUser) {
      try {
        await updateDoc(doc(db, 'appointments', appointmentId), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `appointments/${appointmentId}`);
      }
    }
  };

  // Medical Reports CRUD (Real Firestore Writes)
  const handleUploadReport = async (
    reportPayload: Omit<MedicalReport, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    const newId = `rep-${Date.now()}`;
    const now = new Date().toISOString();
    const newReport: MedicalReport = {
      id: newId,
      ...reportPayload,
      country: reportPayload.country || selectedCountry,
      createdAt: now,
      updatedAt: now,
    };
    setReports((prev) => [newReport, ...prev]);

    if (auth.currentUser) {
      const uid = auth.currentUser.uid;
      try {
        await setDoc(doc(db, 'medicalReports', newId), {
          patientId: uid,
          title: sanitizeInput(reportPayload.title, 150),
          category: reportPayload.category,
          reportDate: sanitizeInput(reportPayload.reportDate, 20),
          description: sanitizeInput(reportPayload.description || '', 1000),
          fileName: sanitizeInput(reportPayload.fileName, 200),
          fileType: reportPayload.fileType,
          fileSize: Number(reportPayload.fileSize) || 1024,
          fileDataUrl: (reportPayload.fileDataUrl || '').slice(0, 840000),
          authorizedDoctorIds: sanitizeInput(reportPayload.authorizedDoctorIds || '', 500),
          aiSummary: sanitizeInput(reportPayload.aiSummary || '', 4000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `medicalReports/${newId}`);
      }
    }
  };

  const handleUpdateReportSummary = async (reportId: string, aiSummary: string) => {
    const now = new Date().toISOString();
    const boundedSummary = aiSummary.slice(0, 4000);
    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId ? { ...r, aiSummary: boundedSummary, updatedAt: now } : r
      )
    );

    if (auth.currentUser) {
      try {
        await updateDoc(doc(db, 'medicalReports', reportId), {
          aiSummary: boundedSummary,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `medicalReports/${reportId}`);
      }
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    setReports((prev) => prev.filter((r) => r.id !== reportId));
    if (auth.currentUser) {
      try {
        await deleteDoc(doc(db, 'medicalReports', reportId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `medicalReports/${reportId}`);
      }
    }
  };

  // Medicine Reminders CRUD (Real Firestore Writes)
  const handleAddReminder = async (
    payload: Omit<MedicineReminder, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    const newId = `rem-${Date.now()}`;
    const now = new Date().toISOString();
    const newRem: MedicineReminder = {
      id: newId,
      ...payload,
      country: payload.country || selectedCountry,
      createdAt: now,
      updatedAt: now,
    };
    setReminders((prev) => [newRem, ...prev]);

    if (auth.currentUser) {
      const uid = auth.currentUser.uid;
      try {
        await setDoc(doc(db, 'medicineReminders', newId), {
          patientId: uid,
          medicineName: sanitizeInput(payload.medicineName, 120),
          dosage: sanitizeInput(payload.dosage, 80),
          frequency: payload.frequency,
          startDate: sanitizeInput(payload.startDate, 20),
          endDate: sanitizeInput(payload.endDate, 20),
          reminderTime: sanitizeInput(payload.reminderTime, 20),
          prescribedBy: sanitizeInput(payload.prescribedBy || '', 120),
          takenCount: Number(payload.takenCount) || 0,
          lastTakenAt: sanitizeInput(payload.lastTakenAt || 'Not taken yet', 40),
          active: Boolean(payload.active),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `medicineReminders/${newId}`);
      }
    }
  };

  const handleUpdateReminder = async (
    reminderId: string,
    updates: Partial<MedicineReminder>
  ) => {
    const now = new Date().toISOString();
    setReminders((prev) =>
      prev.map((r) => (r.id === reminderId ? { ...r, ...updates, updatedAt: now } : r))
    );

    if (auth.currentUser) {
      const cleanUpdates: Record<string, any> = {
        updatedAt: serverTimestamp(),
      };
      if (updates.medicineName !== undefined) {
        cleanUpdates.medicineName = sanitizeInput(updates.medicineName, 120);
      }
      if (updates.dosage !== undefined) {
        cleanUpdates.dosage = sanitizeInput(updates.dosage, 80);
      }
      if (updates.frequency !== undefined) {
        cleanUpdates.frequency = updates.frequency;
      }
      if (updates.startDate !== undefined) {
        cleanUpdates.startDate = sanitizeInput(updates.startDate, 20);
      }
      if (updates.endDate !== undefined) {
        cleanUpdates.endDate = sanitizeInput(updates.endDate, 20);
      }
      if (updates.reminderTime !== undefined) {
        cleanUpdates.reminderTime = sanitizeInput(updates.reminderTime, 20);
      }
      if (updates.prescribedBy !== undefined) {
        cleanUpdates.prescribedBy = sanitizeInput(updates.prescribedBy, 120);
      }
      if (updates.active !== undefined) {
        cleanUpdates.active = Boolean(updates.active);
      }

      try {
        await updateDoc(doc(db, 'medicineReminders', reminderId), cleanUpdates);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `medicineReminders/${reminderId}`);
      }
    }
  };

  const handleMarkMedicineTaken = async (reminderId: string) => {
    const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const target = reminders.find((r) => r.id === reminderId);
    const nextCount = (target?.takenCount ?? 0) + 1;

    setReminders((prev) =>
      prev.map((r) =>
        r.id === reminderId
          ? {
              ...r,
              takenCount: nextCount,
              lastTakenAt: nowStamp,
              updatedAt: new Date().toISOString(),
            }
          : r
      )
    );

    if (auth.currentUser) {
      try {
        await updateDoc(doc(db, 'medicineReminders', reminderId), {
          takenCount: nextCount,
          lastTakenAt: nowStamp,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `medicineReminders/${reminderId}`);
      }
    }
  };

  const handleDeleteReminder = async (reminderId: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== reminderId));
    if (auth.currentUser) {
      try {
        await deleteDoc(doc(db, 'medicineReminders', reminderId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `medicineReminders/${reminderId}`);
      }
    }
  };

  // Notification Read Update (Real Firestore Write)
  const handleMarkNotificationRead = async (notifId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
    );
    if (auth.currentUser) {
      try {
        await updateDoc(doc(db, 'notifications', notifId), {
          read: true,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
      }
    }
  };

  // AI Chatbot Conversation Persistence & Clear History (Real Firestore Writes)
  const handleSaveConversation = async (
    item: Omit<ChatConversation, 'id' | 'createdAt'>
  ) => {
    const newId = `conv-${Date.now()}`;
    const newConv: ChatConversation = {
      id: newId,
      ...item,
      createdAt: new Date().toISOString(),
    };
    setConversations((prev) => [...prev, newConv]);

    if (auth.currentUser) {
      try {
        await setDoc(doc(db, 'conversations', newId), {
          userId: auth.currentUser.uid,
          language: item.language,
          userMessage: item.userMessage.slice(0, 2000),
          assistantResponse: item.assistantResponse.slice(0, 8000),
          isEmergencyAlert: Boolean(item.isEmergencyAlert),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `conversations/${newId}`);
      }
    }
  };

  const handleClearConversations = async () => {
    const existingIds = conversations.map((c) => c.id);
    setConversations([]);

    if (auth.currentUser && existingIds.length > 0) {
      try {
        const batch = writeBatch(db);
        for (const convId of existingIds) {
          batch.delete(doc(db, 'conversations', convId));
        }
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, 'conversations');
      }
    }
  };

  // Doctor Workspace Profile Update (Real Firestore Write)
  const handleUpdateDoctorProfile = async (
    docId: string,
    updates: Partial<DoctorProfile>
  ) => {
    setDoctors((prev) =>
      prev.map((d) =>
        d.id === docId
          ? { ...d, ...updates, updatedAt: new Date().toISOString() }
          : d
      )
    );

    if (auth.currentUser) {
      const cleanPayload: Record<string, any> = {
        updatedAt: serverTimestamp(),
      };
      if (updates.availabilitySlots !== undefined) {
        cleanPayload.availabilitySlots = sanitizeInput(updates.availabilitySlots, 500);
      }
      if (updates.consultationFee !== undefined) {
        cleanPayload.consultationFee = Number(updates.consultationFee) || 150;
      }
      if (updates.bio !== undefined) {
        cleanPayload.bio = sanitizeInput(updates.bio, 1000);
      }

      try {
        await updateDoc(doc(db, 'doctorProfiles', docId), cleanPayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `doctorProfiles/${docId}`);
      }
    }
  };

  // Admin Governance CRUD Operations (Real Firestore Writes with RBAC Verification)
  const handleVerifyDoctor = async (docId: string, verified: boolean) => {
    if (!canPerformRoleAction(currentUser.role, currentUser.uid, 'verify_doctor')) {
      setRbacFeedback('RBAC Permission Denied: Only administrators can verify doctors.');
      return;
    }

    setDoctors((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, verified } : d))
    );
    await appendAuditLog(
      verified ? 'VERIFY_DOCTOR_APPROVED' : 'SUSPEND_DOCTOR_LISTING',
      docId,
      `Set doctor verification status to ${verified} for ${docId}.`
    );

    if (auth.currentUser) {
      try {
        await updateDoc(doc(db, 'doctorProfiles', docId), {
          verified,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `doctorProfiles/${docId}`);
      }
    }
  };

  const handleDeleteDoctor = async (docId: string) => {
    if (!canPerformRoleAction(currentUser.role, currentUser.uid, 'verify_doctor')) {
      setRbacFeedback('RBAC Permission Denied: Only administrators can delete doctor listings.');
      return;
    }

    setDoctors((prev) => prev.filter((d) => d.id !== docId));
    await appendAuditLog('DELETE_DOCTOR_RECORD', docId, `Removed doctor record ${docId}.`);

    if (auth.currentUser) {
      try {
        await deleteDoc(doc(db, 'doctorProfiles', docId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `doctorProfiles/${docId}`);
      }
    }
  };

  const handleDeletePatient = async (patId: string) => {
    if (currentUser.role !== 'admin') {
      setRbacFeedback('RBAC Permission Denied: Only administrators can remove patient records.');
      return;
    }

    setPatients((prev) => prev.filter((p) => p.id !== patId));
    await appendAuditLog(
      'DELETE_PATIENT_RECORD',
      patId,
      `Removed patient profile ${patId}.`
    );

    if (auth.currentUser) {
      try {
        await deleteDoc(doc(db, 'patientProfiles', patId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `patientProfiles/${patId}`);
      }
    }
  };

  const handleAddHospital = async (
    hospPayload: Omit<HospitalRecord, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!canPerformRoleAction(currentUser.role, currentUser.uid, 'manage_hospital')) {
      setRbacFeedback('RBAC Permission Denied: Only administrators can add hospital listings.');
      return;
    }

    const newId = `hosp-${Date.now()}`;
    const now = new Date().toISOString();
    const newHosp: HospitalRecord = {
      id: newId,
      ...hospPayload,
      createdAt: now,
      updatedAt: now,
    };
    setHospitals((prev) => [newHosp, ...prev]);
    await appendAuditLog(
      'CREATE_HOSPITAL_LISTING',
      newId,
      `Added hospital "${newHosp.name}" (${newHosp.country || 'United States'}) to directory.`
    );

    if (auth.currentUser) {
      try {
        const fsHosp: Record<string, any> = {
          name: sanitizeInput(hospPayload.name, 160),
          address: sanitizeInput(hospPayload.address, 250),
          phone: sanitizeInput(hospPayload.phone, 40),
          emergencyAvailable: Boolean(hospPayload.emergencyAvailable),
          lat: Number(hospPayload.lat) || 23.7528,
          lng: Number(hospPayload.lng) || 90.3814,
          specialties: sanitizeInput(hospPayload.specialties, 400),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (hospPayload.country) fsHosp.country = hospPayload.country;
        if (hospPayload.division) fsHosp.division = sanitizeInput(hospPayload.division, 80);
        if (hospPayload.district) fsHosp.district = sanitizeInput(hospPayload.district, 80);
        if (hospPayload.area) fsHosp.area = sanitizeInput(hospPayload.area, 120);
        await setDoc(doc(db, 'hospitals', newId), fsHosp);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `hospitals/${newId}`);
      }
    }
  };

  const handleDeleteHospital = async (hospId: string) => {
    if (!canPerformRoleAction(currentUser.role, currentUser.uid, 'manage_hospital')) {
      setRbacFeedback('RBAC Permission Denied: Only administrators can delete hospital listings.');
      return;
    }

    setHospitals((prev) => prev.filter((h) => h.id !== hospId));
    await appendAuditLog(
      'DELETE_HOSPITAL_LISTING',
      hospId,
      `Deleted hospital ${hospId} from directory.`
    );

    if (auth.currentUser) {
      try {
        await deleteDoc(doc(db, 'hospitals', hospId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `hospitals/${hospId}`);
      }
    }
  };

  const handleAddLocation = async (locPayload: Omit<LocationAreaRecord, 'id' | 'createdAt'>) => {
    if (currentUser.role !== 'admin') {
      setRbacFeedback('RBAC Permission Denied: Only administrators can add locations.');
      return;
    }

    const newId = `loc-${Date.now()}`;
    const now = new Date().toISOString();
    const newLoc: LocationAreaRecord = {
      id: newId,
      ...locPayload,
      createdAt: now,
    };
    setLocations((prev) => [newLoc, ...prev]);
    await appendAuditLog(
      'ADD_HEALTHCARE_LOCATION',
      newId,
      `Added location ${newLoc.area}, ${newLoc.district}, ${newLoc.division} (${newLoc.country}).`
    );

    if (auth.currentUser) {
      try {
        await setDoc(doc(db, 'locations', newId), {
          country: locPayload.country,
          division: sanitizeInput(locPayload.division, 80),
          district: sanitizeInput(locPayload.district, 80),
          area: sanitizeInput(locPayload.area, 120),
          areaBn: sanitizeInput(locPayload.areaBn || locPayload.area, 120),
          postalCode: sanitizeInput(locPayload.postalCode || '', 20),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `locations/${newId}`);
      }
    }
  };

  // Personal Health Data Deletion Procedure (Real Firestore Batch Delete)
  const handleDeleteAccountData = async () => {
    const reportIds = reports.map((r) => r.id);
    const reminderIds = reminders.map((r) => r.id);
    const convIds = conversations.map((c) => c.id);

    setReports([]);
    setReminders([]);
    setConversations([]);

    if (auth.currentUser) {
      try {
        const batch = writeBatch(db);
        for (const rId of reportIds) {
          batch.delete(doc(db, 'medicalReports', rId));
        }
        for (const remId of reminderIds) {
          batch.delete(doc(db, 'medicineReminders', remId));
        }
        for (const cId of convIds) {
          batch.delete(doc(db, 'conversations', cId));
        }
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, 'personalHealthDataPurge');
      }
    }

    await appendAuditLog(
      'USER_PERSONAL_DATA_PURGE',
      currentUser.uid,
      'Purged personal medical reports, medicine reminders, and AI chat history.'
    );
  };

  return (
    <div className="min-h-screen bg-[#F4F8FB] text-slate-900">
      {/* Required Google Maps Platform Demo Key Quota Banner */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <NavbarAndSidebar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        currentUser={scopedUser}
        isAuthenticated={isAuthenticated}
        authReady={authReady}
        rbacFeedback={rbacFeedback}
        onDismissRbacFeedback={() => setRbacFeedback(null)}
        onSwitchRole={handleSwitchRole}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
        notifications={scopedNotifications}
        onMarkNotificationRead={handleMarkNotificationRead}
        selectedCountry={selectedCountry}
        onSelectCountry={setSelectedCountry}
        uiLanguage={uiLanguage}
        onSelectLanguage={setUiLanguage}
      >
        {!canAccessSection(currentUser.role, activeSection) ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <ShieldAlert className="w-10 h-10 text-red-600 mx-auto mb-2" />
            <h2 className="text-lg font-bold text-slate-900">
              Role-Based Access Control: Restricted Clinical Module
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto">
              Your current role ({currentUser.role.toUpperCase()}) is not authorized to view this
              module. Use the sidebar role selector or sign in with an authorized account.
            </p>
          </div>
        ) : (
          <>
            {activeSection === 'dashboard' && (
              <PatientDashboard
                currentUser={scopedUser}
                patientProfile={activePatientProfile}
                appointments={scopedAppointments}
                reports={scopedReports}
                reminders={scopedReminders}
                doctors={doctors}
                hospitals={hospitals}
                isAuthenticated={isAuthenticated}
                selectedCountry={selectedCountry}
                onSelectCountry={setSelectedCountry}
                uiLanguage={uiLanguage}
                onNavigate={handleSelectSection}
                onQuickSearchDoctor={(q) => setQuickDoctorQuery(q)}
                onMarkMedicineTaken={handleMarkMedicineTaken}
                onOpenProfileModal={() => setAuthModalOpen(true)}
              />
            )}

            {activeSection === 'doctors' && (
              <DoctorDirectory
                currentUser={scopedUser}
                doctors={doctors}
                appointments={scopedAppointments}
                divisions={divisions}
                districts={districts}
                locations={locations}
                selectedCountry={selectedCountry}
                onSelectCountry={setSelectedCountry}
                uiLanguage={uiLanguage}
                initialSearchQuery={quickDoctorQuery}
                onBookAppointment={handleBookAppointment}
                onRescheduleAppointment={handleRescheduleAppointment}
                onCancelAppointment={(id) => handleUpdateAppointmentStatus(id, 'Cancelled')}
              />
            )}

            {activeSection === 'chatbot' && (
              <AIChatbot
                currentUser={scopedUser}
                patientProfile={activePatientProfile}
                conversations={conversations}
                onSaveConversation={handleSaveConversation}
                onClearConversations={handleClearConversations}
                onNavigate={handleSelectSection}
              />
            )}

            {activeSection === 'assistant' && (
              <AIHealthAssistant
                reports={scopedReports}
                onSaveReportSummary={handleUpdateReportSummary}
                currentUser={scopedUser}
                conversations={conversations}
                onSaveConversation={handleSaveConversation}
                onClearConversations={handleClearConversations}
                onNavigate={handleSelectSection}
              />
            )}

            {activeSection === 'reports' && (
              <MedicalReports
                currentUser={scopedUser}
                reports={scopedReports}
                onUploadReport={handleUploadReport}
                onDeleteReport={handleDeleteReport}
                onUpdateReportSummary={handleUpdateReportSummary}
              />
            )}

            {activeSection === 'reminders' && (
              <MedicineReminders
                currentUser={scopedUser}
                reminders={scopedReminders}
                onAddReminder={handleAddReminder}
                onUpdateReminder={handleUpdateReminder}
                onMarkTaken={handleMarkMedicineTaken}
                onDeleteReminder={handleDeleteReminder}
              />
            )}

            {activeSection === 'hospitals' && (
              <HospitalFinder
                directoryHospitals={hospitals}
                divisions={divisions}
                districts={districts}
                locations={locations}
                selectedCountry={selectedCountry}
                onSelectCountry={setSelectedCountry}
                uiLanguage={uiLanguage}
              />
            )}

            {activeSection === 'doctor-portal' && (
              <DoctorDashboard
                currentUser={scopedUser}
                doctors={doctors}
                appointments={scopedAppointments}
                patients={patients}
                selectedCountry={selectedCountry}
                uiLanguage={uiLanguage}
                onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
                onUpdateDoctorProfile={handleUpdateDoctorProfile}
              />
            )}

            {activeSection === 'admin-portal' && (
              <AdminDashboard
                currentUser={scopedUser}
                patients={patients}
                doctors={doctors}
                appointments={appointments}
                hospitals={hospitals}
                divisions={divisions}
                districts={districts}
                locations={locations}
                adminLogs={adminLogs}
                selectedCountry={selectedCountry}
                onSelectCountry={setSelectedCountry}
                uiLanguage={uiLanguage}
                onVerifyDoctor={handleVerifyDoctor}
                onAddDoctor={handleAdminAddDoctor}
                onDeleteDoctor={handleDeleteDoctor}
                onDeletePatient={handleDeletePatient}
                onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
                onAddHospital={handleAddHospital}
                onDeleteHospital={handleDeleteHospital}
                onAddLocation={handleAddLocation}
              />
            )}
          </>
        )}
      </NavbarAndSidebar>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        currentUser={scopedUser}
        patientProfile={activePatientProfile}
        selectedCountry={selectedCountry}
        onSelectCountry={setSelectedCountry}
        uiLanguage={uiLanguage}
        divisions={divisions}
        districts={districts}
        onGoogleSignIn={handleGoogleSignIn}
        onUpdateProfile={handleUpdateProfile}
        onRegisterDoctorAccount={handleRegisterDoctorAccount}
        onDeleteAccountData={handleDeleteAccountData}
      />
    </div>
  );
}
