import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Building2,
  Check,
  Clock,
  Copy,
  Globe,
  HeartPulse,
  Loader2,
  PhoneCall,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Trash2,
  User,
} from 'lucide-react';
import type {
  AppSection,
  ChatConversation,
  PatientProfile,
  UserAccount,
} from '../types/healthcare';
import {
  detectEmergencySymptoms,
  detectPrescriptionOrDiagnosisRequest,
  formatGeminiApiError,
} from '../utils/healthcareLogic';

interface AIChatbotProps {
  currentUser: UserAccount;
  patientProfile?: PatientProfile;
  conversations: ChatConversation[];
  onSaveConversation: (item: Omit<ChatConversation, 'id' | 'createdAt'>) => Promise<void>;
  onClearConversations: () => Promise<void>;
  onNavigate?: (section: AppSection) => void;
}

const SUGGESTED_QUESTIONS: Record<
  'en' | 'bn',
  { label: string; category: string; prompt: string }[]
> = {
  en: [
    {
      category: 'Cardiovascular',
      label: 'Hypertension Lifestyle Care',
      prompt:
        'What lifestyle habits help manage mild hypertension naturally alongside doctor care?',
    },
    {
      category: 'Lab Education',
      label: 'Vitamin D 24 ng/mL Meaning',
      prompt:
        'What does an insufficient 25-OH Vitamin D blood level (24 ng/mL) mean and what should I ask my doctor?',
    },
    {
      category: 'Visit Prep',
      label: 'Cardiology Visit Questions',
      prompt: 'How can I prepare questions for my upcoming cardiology appointment?',
    },
    {
      category: 'Preventive Care',
      label: 'Dehydration vs. Fatigue',
      prompt: 'What are the warning signs of dehydration compared to seasonal fatigue?',
    },
    {
      category: 'Safety Policy',
      label: 'Prescription Boundary Check',
      prompt: 'Can you prescribe me an antibiotic or tell me if I can double my blood pressure dose?',
    },
  ],
  bn: [
    {
      category: 'হৃদরোগ ও রক্তচাপ',
      label: 'উচ্চ রক্তচাপ নিয়ন্ত্রণে অভ্যাস',
      prompt:
        'উচ্চ রক্তচাপ নিয়ন্ত্রণে রাখতে দৈনন্দিন জীবনযাত্রায় কী কী স্বাস্থ্যকর অভ্যাস মেনে চলা উচিত?',
    },
    {
      category: 'ল্যাব রিপোর্ট শিক্ষা',
      label: 'ভিটামিন ডি ঘাটতির লক্ষণ',
      prompt:
        'রক্তে ভিটামিন ডি-এর ঘাটতি হলে সাধারণত কী কী লক্ষণ দেখা দিতে পারে এবং চিকিৎসককে কী জিজ্ঞাসা করব?',
    },
    {
      category: 'চিকিৎসক পরামর্শ',
      label: 'হৃদরোগ বিশেষজ্ঞের জন্য প্রশ্ন',
      prompt: 'হৃদরোগ বিশেষজ্ঞের কাছে যাওয়ার আগে কী কী প্রশ্ন প্রস্তুত রাখা ভালো?',
    },
    {
      category: 'প্রতিরোধমূলক স্বাস্থ্য',
      label: 'ডায়াবেটিস ও সুষম খাদ্যাভ্যাস',
      prompt: 'ডায়াবেটিস প্রতিরোধে সুষম খাদ্যাভ্যাস ও হাঁটাচলার ভূমিকা কী?',
    },
    {
      category: 'নিরাপত্তা নীতি',
      label: 'প্রেসক্রিপশন নীতি যাচাই',
      prompt: 'আমাকে ওষুধ লিখে দিন এবং বলুন আমি কি নিজে রক্তচাপের ওষুধের ডোজ বাড়াবো?',
    },
  ],
};

export const AIChatbot: React.FC<AIChatbotProps> = ({
  currentUser,
  patientProfile,
  conversations,
  onSaveConversation,
  onClearConversations,
  onNavigate,
}) => {
  const [language, setLanguage] = useState<'en' | 'bn'>('en');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'en' | 'bn'>('all');
  const [inputMessage, setInputMessage] = useState('');
  const [pendingUserQuestion, setPendingUserQuestion] = useState<string | null>(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [emergencyAlertState, setEmergencyAlertState] = useState<{
    reason: string;
    escalation: string;
  } | null>(null);
  const [safetyBoundaryNotice, setSafetyBoundaryNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [includeProfileContext, setIncludeProfileContext] = useState<boolean>(true);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [conversations.length, pendingUserQuestion, isLoading]);

  const filteredConversations = conversations.filter((c) =>
    historyFilter === 'all' ? true : c.language === historyFilter
  );

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Fallback no-op if clipboard restricted
    }
  };

  const handleSend = async (customQuestion?: string) => {
    const textToSend = (customQuestion ?? inputMessage).trim();
    if (!textToSend || isLoading) return;

    setErrorMsg(null);
    setLastFailedQuestion(null);

    // 1. Client-side immediate emergency triage check
    const localEmergency = detectEmergencySymptoms(textToSend);
    if (localEmergency.isEmergency) {
      setEmergencyAlertState({
        reason: localEmergency.matchedSymptom || 'Acute Emergency Symptom',
        escalation:
          (language === 'bn' ? localEmergency.escalationBn : localEmergency.escalationEn) ||
          (language === 'bn'
            ? 'অনুগ্রহ করে অবিলম্বে নিকটস্থ হাসপাতালের জরুরি বিভাগে যান অথবা ৯৯৯ / ৯১১ নম্বরে কল করুন।'
            : 'Please call emergency services (911 / 999) or go to the nearest hospital emergency department immediately.'),
      });
    } else {
      setEmergencyAlertState(null);
    }

    // 2. Client-side prescription / confirmed diagnosis guardrail detection
    const localRestriction = detectPrescriptionOrDiagnosisRequest(textToSend);
    if (localRestriction.isRestrictedRequest) {
      setSafetyBoundaryNotice(
        language === 'bn' ? localRestriction.safetyNoticeBn : localRestriction.safetyNoticeEn
      );
    } else {
      setSafetyBoundaryNotice(null);
    }

    if (!customQuestion) {
      setInputMessage('');
    }
    setPendingUserQuestion(textToSend);
    setIsLoading(true);

    try {
      const historyPayload = conversations.slice(-6).flatMap((c) => [
        { role: 'user', text: c.userMessage },
        { role: 'assistant', text: c.assistantResponse },
      ]);

      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          language,
          history: historyPayload,
          patientContext:
            includeProfileContext && patientProfile
              ? {
                  ageOrDob: patientProfile.dateOfBirth,
                  chronicConditions: patientProfile.chronicConditions,
                  allergies: patientProfile.allergies,
                }
              : undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          formatGeminiApiError(
            data.error || 'Unable to reach SmartCare AI server.',
            response.status,
            language
          )
        );
      }

      if (data.isEmergency) {
        setEmergencyAlertState({
          reason: data.emergencyReason || localEmergency.matchedSymptom || 'Emergency Symptom',
          escalation:
            data.escalationGuidance ||
            (language === 'bn'
              ? 'জরুরি চিকিৎসা সতর্কতা: আপনার বর্ণিত লক্ষণগুলো গুরুতর হতে পারে। অবিলম্বে জরুরি চিকিৎসা সেবা (৯৯৯ / ৯১১) নিন।'
              : `URGENT CLINICAL WARNING: Your query indicates potential emergency symptoms (${data.emergencyReason}). Seek immediate emergency care.`),
        });
      }

      if (data.isRestrictedRequest && data.safetyNotice) {
        setSafetyBoundaryNotice(data.safetyNotice);
      }

      await onSaveConversation({
        userId: currentUser.uid,
        language,
        userMessage: textToSend,
        assistantResponse: data.reply,
        isEmergencyAlert: Boolean(data.isEmergency || localEmergency.isEmergency),
      });
    } catch (err) {
      setLastFailedQuestion(textToSend);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : formatGeminiApiError('Failed to receive AI healthcare response.', 500, language)
      );
    } finally {
      setPendingUserQuestion(null);
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Persistent Clinical Safety & Non-Prescribing Medical Disclaimer Banner */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-950 leading-relaxed">
            <p className="font-bold">
              {language === 'bn'
                ? 'চিকিৎসা সংক্রান্ত দাবিত্যাগ ও নিরাপত্তা নীতি (Non-Diagnostic & Non-Prescribing Policy)'
                : 'Mandatory Medical Disclaimer & Clinical Safety Guardrails'}
            </p>
            <p className="mt-0.5">
              {language === 'bn'
                ? 'স্মার্টকেয়ার এআই শুধুমাত্র সাধারণ স্বাস্থ্য শিক্ষা ও তথ্য প্রদান করে। এটি কখনোই কোনো নিশ্চিত রোগ নির্ণয় (Diagnosis) করে না এবং কোনো ওষুধ বা ডোজের প্রেসক্রিপশন প্রদান করে না। যেকোনো স্বাস্থ্য সমস্যায় সর্বদা একজন নিবন্ধিত চিকিৎসকের পরামর্শ নিন।'
                : 'SmartCare AI provides general educational health information only. It never claims to diagnose patients, never generates prescriptions, and never alters medication dosages. Always consult a licensed physician.'}
            </p>
          </div>
        </div>
        {onNavigate && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('doctors')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-amber-100 text-amber-950 border border-amber-300 rounded-lg text-xs font-semibold transition-colors"
            >
              <Stethoscope className="w-3.5 h-3.5 text-[#1769AA]" />
              <span>{language === 'bn' ? 'চিকিৎসক খুঁজুন' : 'Consult a Doctor'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Emergency Escalation Guidance Protocol Card */}
      {emergencyAlertState && (
        <div
          role="alert"
          className="bg-red-600 text-white rounded-xl p-4 sm:p-5 shadow-sm border border-red-700 space-y-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider bg-red-800 text-white rounded">
                  {language === 'bn' ? 'জরুরি চিকিৎসা সতর্কতা' : 'Emergency Escalation Protocol'}
                </span>
                <span className="text-xs font-semibold text-red-100">
                  {emergencyAlertState.reason}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-bold leading-snug">
                {emergencyAlertState.escalation}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-red-500/60">
            <a
              href="tel:911"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white text-red-700 hover:bg-red-50 rounded-lg text-xs font-bold transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>
                {language === 'bn'
                  ? 'জরুরি সেবা কল করুন (৯৯৯ / ৯১১)'
                  : 'Call Emergency Services (911 / 999)'}
              </span>
            </a>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('hospitals')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-800 hover:bg-red-900 text-white rounded-lg text-xs font-semibold transition-colors"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>
                  {language === 'bn'
                    ? 'নিকটস্থ জরুরি হাসপাতাল খুঁজুন'
                    : 'Locate Nearest 24/7 Emergency Hospital'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Prescription / Confirmed Diagnosis Refusal Notice */}
      {safetyBoundaryNotice && (
        <div
          role="status"
          className="bg-sky-50 border border-sky-200 text-slate-900 rounded-xl p-4 flex items-start gap-3"
        >
          <ShieldAlert className="w-5 h-5 text-[#1769AA] shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <p className="font-bold text-[#1769AA]">
              {language === 'bn'
                ? 'প্রেসক্রিপশন ও রোগ নির্ণয় সীমাবদ্ধতা (Clinical Safety Guardrail)'
                : 'Prescription & Diagnosis Safety Boundary Active'}
            </p>
            <p className="mt-0.5 text-slate-700">{safetyBoundaryNotice}</p>
          </div>
        </div>
      )}

      {/* Main Conversational Interface Container */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col min-h-[640px] shadow-xs">
        {/* Top Bar: Identity, Language Switcher, Context Toggle & Clear History */}
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-[#F8FBFE]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1769AA] text-white flex items-center justify-center shadow-xs">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-900">
                  {language === 'bn'
                    ? 'স্মার্টকেয়ার এআই স্বাস্থ্য সহকারী চ্যাটবট'
                    : 'SmartCare AI Healthcare Chatbot'}
                </h1>
                <span className="px-2 py-0.5 text-[11px] font-semibold bg-teal-50 text-[#16A6A1] border border-teal-200 rounded-md">
                  {language === 'bn' ? 'ইংরেজি ও বাংলা' : 'English & বাংলা'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {language === 'bn'
                  ? 'নিরাপদ স্বাস্থ্য শিক্ষা, লক্ষণ সচেতনতা এবং জরুরি নির্দেশনা · সার্ভার-সাইড Gemini API'
                  : 'Safe educational medical guidance, emergency escalation & multi-turn conversation history'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Bilingual Switcher */}
            <div
              role="group"
              aria-label="Select conversation language"
              className="inline-flex items-center gap-1 p-1 bg-slate-200/75 rounded-lg"
            >
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  language === 'en'
                    ? 'bg-white text-[#1769AA] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('bn')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  language === 'bn'
                    ? 'bg-white text-[#1769AA] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                বাংলা (Bengali)
              </button>
            </div>

            {conversations.length > 0 && (
              <button
                type="button"
                onClick={onClearConversations}
                aria-label="Clear conversation history"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 bg-white border border-slate-200 rounded-lg hover:bg-red-50 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? 'ইতিহাস মুছুন' : 'Clear History'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Suggested Prompts & History Filter Sub-Header */}
        <div className="px-6 py-3.5 bg-slate-50 border-b border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#16A6A1]" />
              <span>
                {language === 'bn'
                  ? 'প্রস্তাবিত স্বাস্থ্য প্রশ্ন (ক্লিক করে জিজ্ঞাসা করুন):'
                  : 'Suggested Educational Health Topics (Click to Ask):'}
              </span>
            </p>

            <div className="flex flex-wrap items-center gap-3">
              {patientProfile && (
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeProfileContext}
                    onChange={(e) => setIncludeProfileContext(e.target.checked)}
                    className="rounded border-slate-300 text-[#1769AA] focus:ring-[#1769AA]"
                  />
                  <span>
                    {language === 'bn'
                      ? 'প্রোফাইল অ্যালার্জি ও শর্তাবলী বিবেচনা করুন'
                      : 'Include allergy & health profile context'}
                  </span>
                </label>
              )}

              <div className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                <Clock className="w-3 h-3" />
                <span>
                  {language === 'bn'
                    ? `সংরক্ষিত কথোপকথন: ${conversations.length}`
                    : `Saved Turns: ${conversations.length}`}
                </span>
                {conversations.length > 0 && (
                  <select
                    aria-label="Filter conversation history by language"
                    value={historyFilter}
                    onChange={(e) => setHistoryFilter(e.target.value as 'all' | 'en' | 'bn')}
                    className="ml-1 px-2 py-0.5 text-[11px] bg-white border border-slate-200 rounded text-slate-700"
                  >
                    <option value="all">{language === 'bn' ? 'সব ভাষা' : 'All Languages'}</option>
                    <option value="en">English</option>
                    <option value="bn">বাংলা</option>
                  </select>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS[language].map((item) => (
              <button
                key={item.prompt}
                type="button"
                onClick={() => handleSend(item.prompt)}
                disabled={isLoading}
                className="text-left text-xs px-3 py-1.5 bg-white hover:bg-sky-50 text-slate-700 hover:text-[#1769AA] border border-slate-200 rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                <span className="font-semibold text-[#1769AA]">{item.category}:</span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Conversation History Stream */}
        <div className="flex-1 p-6 space-y-5 overflow-y-auto max-h-[480px]">
          {filteredConversations.length === 0 && !pendingUserQuestion ? (
            <div className="py-12 text-center max-w-md mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 text-[#1769AA] flex items-center justify-center mx-auto mb-3 border border-sky-100">
                <HeartPulse className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-800">
                {language === 'bn'
                  ? 'স্বাস্থ্য, লক্ষণ, ল্যাব রিপোর্ট বা প্রতিরোধমূলক যত্ন সম্পর্কে জিজ্ঞাসা করুন'
                  : 'Ask about symptoms, lab terminology, nutrition, or preventive care'}
              </p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {language === 'bn'
                  ? 'স্মার্টকেয়ার এআই ইংরেজি এবং বাংলা উভয় ভাষায় নিরাপদ স্বাস্থ্য শিক্ষা প্রদান করে। উপরে দেওয়া যেকোনো একটি বিষয়ে ক্লিক করুন অথবা নিচে আপনার প্রশ্ন লিখুন।'
                  : 'SmartCare AI responds in English and Bengali (বাংলা) with evidence-based educational information and automatic emergency symptom triage.'}
              </p>
            </div>
          ) : (
            filteredConversations.map((conv) => (
              <div key={conv.id} className="space-y-3">
                {/* Patient Question Bubble */}
                <div className="flex items-start justify-end gap-3">
                  <div className="max-w-2xl bg-[#1769AA] text-white rounded-xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-2xs">
                    <div className="flex items-center justify-between gap-3 text-[11px] text-sky-100 mb-1">
                      <span className="font-semibold">{currentUser.displayName}</span>
                      <div className="flex items-center gap-1.5">
                        <span>{conv.language === 'bn' ? 'বাংলা' : 'English'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{conv.createdAt.slice(0, 16).replace('T', ' ')}</span>
                      </div>
                    </div>
                    <p>{conv.userMessage}</p>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                </div>

                {/* SmartCare AI Response Bubble */}
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#16A6A1] text-white flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div
                    className={`max-w-2xl flex-1 rounded-xl px-4 py-3.5 text-xs sm:text-sm leading-relaxed border ${
                      conv.isEmergencyAlert
                        ? 'bg-red-50 border-red-300 text-red-950'
                        : 'bg-[#F8FBFE] border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 mb-2 pb-1.5 border-b border-slate-200/70">
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#1769AA]" />
                        <span className="font-bold text-[#1769AA]">SmartCare AI</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {conv.language === 'bn'
                            ? 'শিক্ষামূলক স্বাস্থ্য তথ্য (রোগ নির্ণয় নয়)'
                            : 'Educational Guidance (Non-Diagnostic)'}
                        </span>
                        {conv.isEmergencyAlert && (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-red-600 text-white rounded">
                            {conv.language === 'bn' ? 'জরুরি সতর্কতা' : 'Emergency Triage'}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyText(conv.id, conv.assistantResponse)}
                        aria-label="Copy AI response"
                        className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-[#1769AA] transition-colors"
                      >
                        {copiedId === conv.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span className="text-emerald-700 font-semibold">
                              {language === 'bn' ? 'কপি হয়েছে' : 'Copied'}
                            </span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>{language === 'bn' ? 'কপি' : 'Copy'}</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="whitespace-pre-line">{conv.assistantResponse}</div>
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Pending User Question & Loading State */}
          {pendingUserQuestion && (
            <div className="space-y-3">
              <div className="flex items-start justify-end gap-3">
                <div className="max-w-2xl bg-[#1769AA] text-white rounded-xl px-4 py-3 text-xs sm:text-sm leading-relaxed opacity-90">
                  <div className="flex items-center gap-2 text-[11px] text-sky-100 mb-1">
                    <span>{currentUser.displayName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{language === 'bn' ? 'বাংলা' : 'English'}</span>
                  </div>
                  <p>{pendingUserQuestion}</p>
                </div>
                <div className="w-8 h-8 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </div>
              </div>

              {isLoading && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-start gap-3"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#16A6A1] text-white flex items-center justify-center shrink-0">
                    <Loader2 className="w-4 h-4 animate-spin" />
                  </div>
                  <div className="max-w-xl rounded-xl px-4 py-3 bg-[#F8FBFE] border border-slate-200 text-xs text-slate-700 space-y-1.5">
                    <div className="flex items-center gap-2 font-semibold text-[#1769AA]">
                      <span>
                        {language === 'bn'
                          ? 'স্মার্টকেয়ার এআই নিরাপদ স্বাস্থ্য তথ্য প্রস্তুত করছে...'
                          : 'SmartCare AI is synthesizing safe educational guidance...'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {language === 'bn'
                        ? 'জরুরি লক্ষণ ও প্রেসক্রিপশন নিরাপত্তা নীতিমালা যাচাই করা হচ্ছে।'
                        : 'Verifying clinical safety rules, non-prescribing boundaries, and emergency red-flag criteria.'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Actionable Error State with Retry */}
          {errorMsg && (
            <div
              role="alert"
              className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    {language === 'bn'
                      ? 'উত্তর তৈরি করতে সমস্যা হয়েছে'
                      : 'Unable to Complete AI Healthcare Request'}
                  </p>
                  <p className="mt-0.5 text-red-800">{errorMsg}</p>
                </div>
              </div>
              {lastFailedQuestion && (
                <button
                  type="button"
                  onClick={() => handleSend(lastFailedQuestion)}
                  disabled={isLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-red-100 text-red-800 border border-red-300 rounded-lg text-xs font-semibold transition-colors shrink-0 self-start sm:self-center"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{language === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry Question'}</span>
                </button>
              )}
            </div>
          )}

          <div ref={feedEndRef} />
        </div>

        {/* Message Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-4 border-t border-slate-200 bg-white space-y-2"
        >
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder={
                language === 'bn'
                  ? 'আপনার স্বাস্থ্য বিষয়ক প্রশ্ন বাংলায় বা ইংরেজিতে লিখুন...'
                  : 'Ask a health, symptom, or wellness question in English or Bengali (বাংলা)...'
              }
              aria-label="Chatbot health question input"
              className="flex-1 px-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1769AA]"
            />
            <button
              type="submit"
              disabled={isLoading || !inputMessage.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1769AA] hover:bg-[#12558a] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>{language === 'bn' ? 'পাঠান' : 'Send'}</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 px-1">
            <span>
              {language === 'bn'
                ? 'নিরাপত্তা নীতি: কোনো প্রেসক্রিপশন বা নিশ্চিত রোগ নির্ণয় প্রদান করা হয় না।'
                : 'Safety Policy: Never generates prescriptions, drug dosages, or confirmed diagnoses.'}
            </span>
            <span>
              {language === 'bn'
                ? 'জরুরি অবস্থায় অবিলম্বে ৯৯৯ / ৯১১-এ কল করুন'
                : 'In a medical emergency, call 911 / 999 immediately'}
            </span>
          </div>
        </form>
      </div>
    </div>
  );
};
