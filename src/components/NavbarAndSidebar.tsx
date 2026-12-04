import React, { useEffect, useState } from 'react';
import {
  Bell,
  Bot,
  ChevronRight,
  Database,
  FileText,
  Globe,
  Languages,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Menu,
  Pill,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCheck,
  UserCircle,
  X,
} from 'lucide-react';
import type {
  AppSection,
  NotificationItem,
  SupportedCountry,
  UILanguage,
  UserAccount,
  UserRole,
} from '../types/healthcare';
import { getCountryDefaults } from '../utils/healthcareLogic';

interface NavbarAndSidebarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  currentUser: UserAccount;
  isAuthenticated: boolean;
  authReady: boolean;
  rbacFeedback: string | null;
  onDismissRbacFeedback: () => void;
  onSwitchRole: (role: UserRole) => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => void;
  selectedCountry: SupportedCountry;
  onSelectCountry: (country: SupportedCountry) => void;
  uiLanguage: UILanguage;
  onSelectLanguage: (lang: UILanguage) => void;
  children: React.ReactNode;
}

export const NavbarAndSidebar: React.FC<NavbarAndSidebarProps> = ({
  activeSection,
  onSelectSection,
  currentUser,
  isAuthenticated,
  authReady,
  rbacFeedback,
  onDismissRbacFeedback,
  onSwitchRole,
  onOpenAuthModal,
  onSignOut,
  notifications,
  onMarkNotificationRead,
  selectedCountry,
  onSelectCountry,
  uiLanguage,
  onSelectLanguage,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const isBn = uiLanguage === 'bn';
  const unreadCount = notifications.filter((n) => !n.read).length;
  const countryMeta = getCountryDefaults(selectedCountry);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const navItems: {
    id: AppSection;
    label: string;
    shortLabel: string;
    description: string;
    icon: React.ReactNode;
    roles: UserRole[];
  }[] = [
    {
      id: 'dashboard',
      label: isBn ? 'রোগীর ড্যাশবোর্ড' : 'Patient Dashboard',
      shortLabel: isBn ? 'ড্যাশবোর্ড' : 'Dashboard',
      description: isBn
        ? 'স্বাস্থ্য সারসংক্ষেপ, অ্যাপয়েন্টমেন্ট ও দৈনিক ওষুধ ট্র্যাকিং'
        : 'Clinical overview, vitals & daily adherence',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
      roles: ['patient', 'doctor', 'admin'],
    },
    {
      id: 'doctors',
      label: isBn ? 'চিকিৎসক ও অ্যাপয়েন্টমেন্ট' : 'Doctors & Appointments',
      shortLabel: isBn ? 'চিকিৎসক' : 'Doctors',
      description: isBn
        ? 'বিএমডিসি/বোর্ড যাচাইকৃত বিশেষজ্ঞ চিকিৎসক ও বুকিং'
        : 'Board & BMDC verified specialists & slot booking',
      icon: <Stethoscope className="w-4 h-4 shrink-0" />,
      roles: ['patient', 'doctor', 'admin'],
    },
    {
      id: 'chatbot',
      label: isBn ? 'এআই স্বাস্থ্য চ্যাটবট' : 'AI Healthcare Chatbot',
      shortLabel: isBn ? 'এআই চ্যাটবট' : 'AI Chatbot',
      description: isBn
        ? 'বাংলা ও ইংরেজিতে নিরাপদ স্বাস্থ্য পরামর্শ'
        : 'Bilingual EN / বাংলা medical Q&A',
      icon: <Bot className="w-4 h-4 shrink-0" />,
      roles: ['patient', 'doctor', 'admin'],
    },
    {
      id: 'assistant',
      label: isBn ? 'এআই হেলথ অ্যাসিস্ট্যান্ট' : 'AI Health Assistant',
      shortLabel: isBn ? 'অ্যাসিস্ট্যান্ট' : 'AI Assistant',
      description: isBn
        ? 'সহজ ভাষায় মেডিকেল রিপোর্ট বিশ্লেষণ ও লক্ষণ নির্দেশিকা'
        : 'Plain-language report explainer & triage',
      icon: <Sparkles className="w-4 h-4 shrink-0" />,
      roles: ['patient', 'doctor', 'admin'],
    },
    {
      id: 'reports',
      label: isBn ? 'মেডিকেল রিপোর্ট' : 'Medical Reports',
      shortLabel: isBn ? 'রিপোর্ট' : 'Reports',
      description: isBn
        ? 'নিরাপদ PDF/JPG/PNG ডায়াগনস্টিক রিপোর্ট সংরক্ষণ'
        : 'Encrypted diagnostic PDF/JPG/PNG vault',
      icon: <FileText className="w-4 h-4 shrink-0" />,
      roles: ['patient', 'admin'],
    },
    {
      id: 'reminders',
      label: isBn ? 'ওষুধের রিমাইন্ডার' : 'Medicine Reminders',
      shortLabel: isBn ? 'রিমাইন্ডার' : 'Reminders',
      description: isBn
        ? 'ওষুধ খাওয়ার সময়সূচি ও ডোজ ট্র্যাকিং'
        : 'Dose schedules & adherence tracking',
      icon: <Pill className="w-4 h-4 shrink-0" />,
      roles: ['patient', 'admin'],
    },
    {
      id: 'hospitals',
      label: isBn ? 'হাসপাতাল খুঁজুন' : 'Hospital Finder',
      shortLabel: isBn ? 'হাসপাতাল' : 'Hospitals',
      description: isBn
        ? 'গুগল ম্যাপস ও জরুরি হাসপাতাল ডিরেক্টরি'
        : 'Interactive Google Maps & emergency centers',
      icon: <MapPin className="w-4 h-4 shrink-0" />,
      roles: ['patient', 'doctor', 'admin'],
    },
    {
      id: 'doctor-portal',
      label: isBn ? 'চিকিৎসক পোর্টাল' : 'Doctor Workspace',
      shortLabel: isBn ? 'ডাক্তার পোর্টাল' : 'Doctor Portal',
      description: isBn
        ? 'রোগীর অ্যাপয়েন্টমেন্ট তালিকা ও সময়সূচি'
        : 'Consultation queue & clinician schedule',
      icon: <UserCheck className="w-4 h-4 shrink-0" />,
      roles: ['doctor', 'admin'],
    },
    {
      id: 'admin-portal',
      label: isBn ? 'অ্যাডমিন প্যানেল' : 'Admin Governance',
      shortLabel: isBn ? 'অ্যাডমিন' : 'Admin Panel',
      description: isBn
        ? 'বিএমডিসি যাচাইকরণ, হাসপাতাল ও বিভাগ ব্যবস্থাপনা'
        : 'Physician BMDC verification & country governance',
      icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
      roles: ['admin'],
    },
  ];

  const visibleNavItems = navItems.filter((item) => item.roles.includes(currentUser.role));
  const activeNavMeta = navItems.find((item) => item.id === activeSection) || navItems[0];

  const roleLabels: Record<UserRole, string> = {
    patient: isBn ? 'রোগী' : 'patient',
    doctor: isBn ? 'চিকিৎসক' : 'doctor',
    admin: isBn ? 'অ্যাডমিন' : 'admin',
  };

  return (
    <>
      {/* Top Bar Contract Header: 3 strict zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200/90 px-4 sm:px-6 py-3 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Title (+ mobile menu button on small screens) */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            className="lg:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <a
            href="#dashboard"
            onClick={(e) => {
              e.preventDefault();
              onSelectSection('dashboard');
            }}
            className="text-lg font-bold tracking-tight text-[#1769AA] hover:text-[#12558A] transition-colors whitespace-nowrap shrink-0 font-display"
          >
            {isBn ? 'স্মার্টকেয়ার এআই' : 'SmartCare AI'}
          </a>
        </div>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="Primary Top Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onSelectSection('dashboard')}
            className={`py-1 hover:text-[#1769AA] transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'dashboard'
                ? 'text-[#1769AA] font-semibold underline decoration-2 underline-offset-8'
                : ''
            }`}
          >
            {isBn ? 'ড্যাশবোর্ড' : 'Overview'}
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('doctors')}
            className={`py-1 hover:text-[#1769AA] transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'doctors'
                ? 'text-[#1769AA] font-semibold underline decoration-2 underline-offset-8'
                : ''
            }`}
          >
            {isBn ? 'চিকিৎসক' : 'Doctors'}
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('chatbot')}
            className={`py-1 hover:text-[#1769AA] transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'chatbot'
                ? 'text-[#1769AA] font-semibold underline decoration-2 underline-offset-8'
                : ''
            }`}
          >
            {isBn ? 'এআই চ্যাটবট' : 'AI Chatbot'}
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('assistant')}
            className={`py-1 hover:text-[#1769AA] transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'assistant'
                ? 'text-[#1769AA] font-semibold underline decoration-2 underline-offset-8'
                : ''
            }`}
          >
            {isBn ? 'অ্যাসিস্ট্যান্ট' : 'Health Assistant'}
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('hospitals')}
            className={`py-1 hover:text-[#1769AA] transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'hospitals'
                ? 'text-[#1769AA] font-semibold underline decoration-2 underline-offset-8'
                : ''
            }`}
          >
            {isBn ? 'হাসপাতাল' : 'Hospitals'}
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action Button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="min-h-[38px] px-3.5 py-2 text-xs font-semibold text-white bg-[#1769AA] rounded-lg hover:bg-[#12558a] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            {isAuthenticated && !currentUser.isDemo ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-300 shrink-0" />
                <span className="truncate max-w-[140px] sm:max-w-[200px]">
                  {currentUser.displayName} ({currentUser.role})
                </span>
              </>
            ) : isBn ? (
              'অ্যাকাউন্ট ও সাইন ইন'
            ) : (
              'Account & Sign In'
            )}
          </button>
          {isAuthenticated && !currentUser.isDemo && (
            <button
              type="button"
              onClick={onSignOut}
              title={isBn ? 'সাইন আউট' : 'Sign Out'}
              className="min-h-[38px] px-2.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors flex items-center gap-1 shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 text-slate-600" />
              <span className="hidden sm:inline">{isBn ? 'লগআউট' : 'Sign Out'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Mobile Drawer Backdrop Scrim */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/45 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Main Layout Container with Desktop Responsive Sidebar */}
      <div className="flex min-h-[calc(100vh-57px)]">
        {/* Desktop & Mobile Slide-Over Sidebar */}
        <aside
          aria-label="Clinical Workspace Sidebar"
          className={`${
            mobileMenuOpen
              ? 'fixed inset-y-0 left-0 z-50 w-72 bg-white shadow-xl border-r border-slate-200 flex flex-col'
              : 'hidden lg:flex lg:w-72 lg:shrink-0 bg-white border-r border-slate-200/90 flex-col sticky top-[57px] h-[calc(100vh-57px)]'
          }`}
        >
          {mobileMenuOpen && (
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 lg:hidden">
              <span className="font-bold text-[#1769AA] font-display">
                {isBn ? 'স্মার্টকেয়ার এআই মেনু' : 'SmartCare AI Menu'}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close mobile menu"
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* Country & Language Switcher + Role-Based Access Control (RBAC) */}
          <div className="p-4 border-b border-slate-200 bg-[#F8FBFE] space-y-3">
            {/* Country & Language Controls */}
            <div className="grid grid-cols-1 gap-2">
              <div>
                <label
                  htmlFor="sidebar-country-select"
                  className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-1"
                >
                  <span className="inline-flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5 text-[#1769AA]" />
                    <span>{isBn ? 'দেশ / অঞ্চল' : 'Active Country'}</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#1769AA]">
                    {countryMeta.currency} ({countryMeta.symbol}) · {countryMeta.timezone}
                  </span>
                </label>
                <select
                  id="sidebar-country-select"
                  value={selectedCountry}
                  onChange={(e) => onSelectCountry(e.target.value as SupportedCountry)}
                  aria-label="Select country"
                  className="w-full px-2.5 py-1.5 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1769AA]"
                >
                  <option value="Bangladesh">
                    {isBn ? 'বাংলাদেশ (Bangladesh · BDT ৳)' : 'Bangladesh (BDT ৳ · Asia/Dhaka)'}
                  </option>
                  <option value="United States">
                    {isBn ? 'যুক্তরাষ্ট্র (United States · USD $)' : 'United States (USD $ · ET)'}
                  </option>
                  <option value="Canada">
                    {isBn ? 'কানাডা (Canada · CAD CA$)' : 'Canada (CAD CA$ · ET)'}
                  </option>
                </select>
              </div>

              {/* Language Switcher (English | বাংলা) */}
              <div className="flex items-center justify-between pt-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                  <Languages className="w-3.5 h-3.5 text-[#16A6A1]" />
                  <span>{isBn ? 'ভাষা (Language)' : 'Language / ভাষা'}</span>
                </span>
                <div
                  role="group"
                  aria-label="Interface Language Switcher"
                  className="inline-flex items-center gap-1 p-0.5 bg-slate-200/80 rounded-lg"
                >
                  <button
                    type="button"
                    onClick={() => onSelectLanguage('en')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                      uiLanguage === 'en'
                        ? 'bg-white text-[#1769AA] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectLanguage('bn')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                      uiLanguage === 'bn'
                        ? 'bg-white text-[#1769AA] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    বাংলা
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200/80">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-700">
                  {isBn ? 'সক্রিয় ভূমিকা (Role)' : 'Active Role View'}
                </span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(!notifOpen)}
                  aria-label="View notifications"
                  aria-expanded={notifOpen}
                  className="relative inline-flex items-center px-2 py-1 text-slate-600 hover:text-[#1769AA] rounded-md hover:bg-slate-200/60 transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="ml-1 text-[11px] font-mono-tabular font-semibold text-[#1769AA]">
                      ({unreadCount})
                    </span>
                  )}
                </button>
              </div>

              {/* Interactive RBAC Role Switcher Segmented Control */}
              <div
                role="group"
                aria-label="Role-Based Access Control Switcher"
                className="grid grid-cols-3 gap-1 p-1 bg-slate-200/75 rounded-lg"
              >
                {(['patient', 'doctor', 'admin'] as UserRole[]).map((roleOption) => (
                  <button
                    key={roleOption}
                    type="button"
                    onClick={() => {
                      onSwitchRole(roleOption);
                    }}
                    className={`px-2 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                      currentUser.role === roleOption
                        ? 'bg-white text-[#1769AA] shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {roleLabels[roleOption]}
                  </button>
                ))}
              </div>
            </div>

            {/* Real Firebase Auth & Cloud Firestore Status */}
            <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs">
              <span className="text-slate-600 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-[#16A6A1] shrink-0" />
                <strong className="text-slate-900">
                  {!authReady
                    ? isBn
                      ? 'সংযুক্ত হচ্ছে...'
                      : 'Connecting...'
                    : isAuthenticated
                      ? 'Cloud Firestore'
                      : isBn
                        ? 'ফায়ারবেস প্রস্তুত'
                        : 'Firebase Auth Ready'}
                </strong>
              </span>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="text-[#1769AA] hover:underline font-semibold whitespace-nowrap shrink-0"
                >
                  {isBn ? 'সাইন ইন' : 'Sign In'}
                </button>
              )}
            </div>
          </div>

          {/* Notification Drawer inside Sidebar if toggled */}
          {notifOpen && (
            <div className="p-3 bg-slate-50 border-b border-slate-200 max-h-60 overflow-y-auto">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-800">
                  {isBn
                    ? `স্বাস্থ্য নোটিফিকেশন (${unreadCount} অপঠিত)`
                    : `Clinical Alerts (${unreadCount} unread)`}
                </span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  {isBn ? 'বন্ধ করুন' : 'Close'}
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  {isBn ? 'কোনো নতুন নোটিফিকেশন নেই।' : 'No active alerts.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-2.5 rounded-lg border text-xs ${
                        n.read
                          ? 'bg-white border-slate-200 text-slate-600'
                          : 'bg-sky-50/75 border-sky-200 text-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{n.title}</span>
                        {!n.read && (
                          <button
                            type="button"
                            onClick={() => onMarkNotificationRead(n.id)}
                            className="text-[11px] font-semibold text-[#1769AA] hover:underline whitespace-nowrap"
                          >
                            {isBn ? 'পঠিত' : 'Mark read'}
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-slate-600 leading-snug">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Sidebar Module Navigation Links */}
          <nav aria-label="Module Navigation" className="flex-1 p-3 space-y-1 overflow-y-auto">
            {visibleNavItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#1769AA] text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Authenticated User Profile Footer */}
          <div className="p-4 border-t border-slate-200 bg-[#F8FBFE]">
            <div className="flex items-center gap-3">
              <UserCircle className="w-8 h-8 text-[#1769AA] shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {currentUser.displayName}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {currentUser.role.toUpperCase()} · {selectedCountry}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="flex-1 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                {isAuthenticated
                  ? isBn
                    ? 'প্রোফাইল ও অবস্থান'
                    : 'Profile & Location'
                  : isBn
                    ? 'গুগল দিয়ে সাইন ইন'
                    : 'Sign In with Google'}
              </button>
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={onSignOut}
                  aria-label="Sign out"
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-600 hover:text-red-600 bg-white border border-slate-200 rounded-lg hover:bg-red-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Main Clinical Content Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          {/* Contextual SaaS Breadcrumb, Country Switcher & Language Switcher Bar */}
          <div className="mb-5 pb-3.5 border-b border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
              <button
                type="button"
                onClick={() => onSelectSection('dashboard')}
                className="hover:text-[#1769AA] font-medium transition-colors whitespace-nowrap"
              >
                {isBn ? 'ক্লিনিক্যাল ওয়ার্কস্পেস' : 'Clinical Workspace'}
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-semibold text-slate-900 truncate">{activeNavMeta.label}</span>
              <span aria-hidden="true" className="hidden sm:inline text-slate-300">
                ·
              </span>
              <span className="hidden sm:inline text-slate-500 truncate">
                {activeNavMeta.description}
              </span>
            </div>

            {/* Top Workspace Country & Language Quick Switchers */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs">
                <Globe className="w-3.5 h-3.5 text-[#1769AA] shrink-0" />
                <label htmlFor="workspace-country-select" className="sr-only">
                  Select Country
                </label>
                <select
                  id="workspace-country-select"
                  value={selectedCountry}
                  onChange={(e) => onSelectCountry(e.target.value as SupportedCountry)}
                  aria-label="Active Country Selector"
                  className="bg-transparent font-semibold text-slate-800 focus:outline-none cursor-pointer"
                >
                  <option value="Bangladesh">
                    {isBn ? 'বাংলাদেশ (BDT ৳)' : 'Bangladesh (BDT ৳)'}
                  </option>
                  <option value="United States">
                    {isBn ? 'যুক্তরাষ্ট্র (USD $)' : 'United States (USD $)'}
                  </option>
                  <option value="Canada">
                    {isBn ? 'কানাডা (CAD CA$)' : 'Canada (CAD CA$)'}
                  </option>
                </select>
              </div>

              <div
                role="group"
                aria-label="Quick Language Switcher"
                className="inline-flex items-center gap-1 p-0.5 bg-white border border-slate-200 rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => onSelectLanguage('en')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    uiLanguage === 'en'
                      ? 'bg-[#1769AA] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => onSelectLanguage('bn')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    uiLanguage === 'bn'
                      ? 'bg-[#1769AA] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  বাংলা
                </button>
              </div>
            </div>

            {/* Mobile Quick Module Strip for 1-Tap Navigation on Small Screens */}
            <div
              aria-label="Mobile quick navigation"
              className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0"
            >
              {visibleNavItems.map((item) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectSection(item.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#1769AA] text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {rbacFeedback && (
            <div
              role="alert"
              className="mb-5 p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#1769AA] shrink-0" />
                <span>{rbacFeedback}</span>
              </div>
              <button
                type="button"
                onClick={onDismissRbacFeedback}
                aria-label="Dismiss RBAC notice"
                className="p-1 text-slate-500 hover:text-slate-800 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {children}
        </main>
      </div>
    </>
  );
};
