import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  HeartPulse,
  Loader2,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import type {
  AppSection,
  ChatConversation,
  MedicalReport,
  UserAccount,
} from '../types/healthcare';
import {
  detectEmergencySymptoms,
  detectPrescriptionOrDiagnosisRequest,
  formatGeminiApiError,
} from '../utils/healthcareLogic';

interface AIHealthAssistantProps {
  reports: MedicalReport[];
  onSaveReportSummary: (reportId: string, aiSummary: string) => Promise<void>;
  currentUser?: UserAccount;
  conversations?: ChatConversation[];
  onSaveConversation?: (item: Omit<ChatConversation, 'id' | 'createdAt'>) => Promise<void>;
  onClearConversations?: () => Promise<void>;
  onNavigate?: (section: AppSection) => void;
}

const MODE_PRESETS: Record<
  'report_explain' | 'symptom_guide' | 'preventive_care',
  Record<'en' | 'bn', { label: string; text: string }[]>
> = {
  report_explain: {
    en: [
      {
        label: 'Vitamin D 24 ng/mL & Lipid Panel',
        text: 'Explain what a 25-OH Vitamin D level of 24 ng/mL and LDL of 104 mg/dL mean in plain language.',
      },
      {
        label: 'Resting 12-Lead ECG Intervals',
        text: 'What do Normal Sinus Rhythm at 68 bpm and standard PR/QRS/QTc intervals indicate?',
      },
      {
        label: 'HbA1c 5.9% Prediabetes Range',
        text: 'Please explain an HbA1c value of 5.9% and fasting glucose of 106 mg/dL in simple terms.',
      },
    ],
    bn: [
      {
        label: 'ভিটামিন ডি ২৪ ng/mL ও লিপিড প্যানেল',
        text: 'রক্তে ভিটামিন ডি ২৪ ng/mL এবং এলডিএল (LDL) ১০৪ mg/dL বলতে সহজ ভাষায় কী বোঝায় তা ব্যাখ্যা করুন।',
      },
      {
        label: 'ইসিজি (ECG) রিপোর্ট ব্যাখ্যা',
        text: 'Normal Sinus Rhythm (68 bpm) এবং স্বাভাবিক PR/QRS/QTc ইন্টারভ্যাল বলতে কী বোঝায়?',
      },
      {
        label: 'HbA1c ৫.৯% ও ফাস্টিং গ্লুকোজ',
        text: 'HbA1c ৫.৯% এবং ফাস্টিং ব্লাড সুগার ১০৬ mg/dL-এর সাধারণ অর্থ সহজ বাংলায় বুঝিয়ে দিন।',
      },
    ],
  },
  symptom_guide: {
    en: [
      {
        label: 'Tension Headache & Eye Strain',
        text: 'Recurring afternoon tension headache and mild fatigue after prolonged computer work.',
      },
      {
        label: 'Seasonal Dry Cough & Sore Throat',
        text: 'Mild dry cough and scratchy throat for 3 days without high fever.',
      },
      {
        label: 'Emergency Triage Check (Chest Pain)',
        text: 'Sudden tightness and chest pain radiating to my left arm with shortness of breath.',
      },
    ],
    bn: [
      {
        label: 'মাথাব্যথা ও চোখের ক্লান্তি',
        text: 'দীর্ঘক্ষণ কম্পিউটারে কাজ করার পর বিকেলে মাথাব্যথা এবং হালকা ক্লান্তি অনুভব হওয়া।',
      },
      {
        label: 'মৌসুমি শুকনো কাশি ও গলা ব্যথা',
        text: 'গত ৩ দিন ধরে হালকা শুকনো কাশি ও গলা খুসখুস করছে, তবে তীব্র জ্বর নেই।',
      },
      {
        label: 'জরুরি লক্ষণ যাচাই (বুকে ব্যথা ও শ্বাসকষ্ট)',
        text: 'হঠাৎ তীব্র বুকে ব্যথা এবং শ্বাসকষ্ট হচ্ছে। করণীয় কী?',
      },
    ],
  },
  preventive_care: {
    en: [
      {
        label: 'Heart & Blood Pressure Prevention',
        text: 'Preventive cardiovascular and blood pressure wellness checklist for adults.',
      },
      {
        label: 'Sleep Hygiene & Stress Recovery',
        text: 'Evidence-based daily sleep hygiene and stress reduction habits for immune health.',
      },
      {
        label: 'Metabolic & Blood Sugar Wellness',
        text: 'Balanced nutrition and physical activity habits for long-term blood sugar stability.',
      },
    ],
    bn: [
      {
        label: 'হৃদরোগ ও রক্তচাপ প্রতিরোধ',
        text: 'প্রাপ্তবয়স্কদের হৃদরোগ ও উচ্চ রক্তচাপ প্রতিরোধের দৈনন্দিন স্বাস্থ্য তালিকা।',
      },
      {
        label: 'পর্যাপ্ত ঘুম ও মানসিক চাপ নিয়ন্ত্রণ',
        text: 'রোগ প্রতিরোধ ক্ষমতা বাড়াতে স্বাস্থ্যকর ঘুম এবং মানসিক চাপ কমানোর উপায়।',
      },
      {
        label: 'ডায়াবেটিস প্রতিরোধ ও পুষ্টি',
        text: 'রক্তে শর্করার মাত্রা স্বাভাবিক রাখতে সুষম খাদ্য ও দৈনন্দিন ব্যায়ামের নিয়মাবলী।',
      },
    ],
  },
};

export const AIHealthAssistant: React.FC<AIHealthAssistantProps> = ({
  reports,
  onSaveReportSummary,
  currentUser,
  conversations = [],
  onSaveConversation,
  onClearConversations,
  onNavigate,
}) => {
  const [activeMode, setActiveMode] = useState<
    'report_explain' | 'symptom_guide' | 'preventive_care'
  >('report_explain');
  const [language, setLanguage] = useState<'en' | 'bn'>('en');
  const [selectedReportId, setSelectedReportId] = useState<string>(reports[0]?.id || 'custom');
  const [customText, setCustomText] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');
  const [resultText, setResultText] = useState<string | null>(null);
  const [emergencyState, setEmergencyState] = useState<{
    reason: string;
    escalation: string;
  } | null>(null);
  const [safetyBoundaryNotice, setSafetyBoundaryNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isFollowUpLoading, setIsFollowUpLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const selectedReport = reports.find((r) => r.id === selectedReportId);

  const runAssistantQuery = async (
    modeToUse: 'report_explain' | 'symptom_guide' | 'preventive_care' | 'followup_qa',
    queryText: string,
    isFollowUp = false
  ) => {
    setErrorMsg(null);
    setSavedNotice(false);

    // Client-side immediate emergency triage
    const localEmergency = detectEmergencySymptoms(queryText);
    if (localEmergency.isEmergency) {
      setEmergencyState({
        reason: localEmergency.matchedSymptom || 'Emergency Symptom',
        escalation:
          (language === 'bn' ? localEmergency.escalationBn : localEmergency.escalationEn) ||
          (language === 'bn'
            ? 'অবিলম্বে ৯৯৯ / ৯১১ নম্বরে কল করুন অথবা নিকটস্থ হাসপাতালের জরুরি বিভাগে যান।'
            : 'Call 911 / 999 or visit the nearest hospital emergency department immediately.'),
      });
    } else if (!isFollowUp) {
      setEmergencyState(null);
    }

    // Client-side prescription / confirmed diagnosis guardrail detection
    const localRestriction = detectPrescriptionOrDiagnosisRequest(queryText);
    if (localRestriction.isRestrictedRequest) {
      setSafetyBoundaryNotice(
        language === 'bn' ? localRestriction.safetyNoticeBn : localRestriction.safetyNoticeEn
      );
    } else if (!isFollowUp) {
      setSafetyBoundaryNotice(null);
    }

    let reportTitle = '';
    let reportCategory = '';
    let fileDataUrl = '';
    let fileMimeType = '';

    if (modeToUse === 'report_explain' && selectedReportId !== 'custom' && selectedReport) {
      reportTitle = selectedReport.title;
      reportCategory = selectedReport.category;
      fileDataUrl = selectedReport.fileDataUrl || '';
      fileMimeType = selectedReport.fileType;
    }

    if (isFollowUp) {
      setIsFollowUpLoading(true);
    } else {
      setIsLoading(true);
    }

    try {
      const historyPayload = conversations.slice(-5).flatMap((c) => [
        { role: 'user', text: c.userMessage },
        { role: 'assistant', text: c.assistantResponse },
      ]);

      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: modeToUse,
          inputText: queryText,
          reportTitle,
          reportCategory,
          fileDataUrl,
          fileMimeType,
          language,
          history: historyPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          formatGeminiApiError(
            data.error || 'Failed to generate AI Health Assistant guidance.',
            res.status,
            language
          )
        );
      }

      setResultText(data.explanation);

      if (data.isEmergency) {
        setEmergencyState({
          reason: data.emergencyReason || localEmergency.matchedSymptom || 'Emergency Warning',
          escalation:
            data.escalationGuidance ||
            (language === 'bn'
              ? 'জরুরি সতর্কতা: অবিলম্বে ৯৯৯ / ৯১১ নম্বরে কল করুন বা জরুরি বিভাগে যান।'
              : 'Emergency Warning: Call 911 / 999 or visit the nearest emergency department immediately.'),
        });
      }

      if (data.isRestrictedRequest && data.safetyNotice) {
        setSafetyBoundaryNotice(data.safetyNotice);
      }

      if (modeToUse === 'report_explain' && selectedReport && selectedReportId !== 'custom') {
        await onSaveReportSummary(selectedReport.id, data.explanation);
        setSavedNotice(true);
      }

      if (onSaveConversation && currentUser) {
        await onSaveConversation({
          userId: currentUser.uid,
          language,
          userMessage: queryText,
          assistantResponse: data.explanation,
          isEmergencyAlert: Boolean(data.isEmergency || localEmergency.isEmergency),
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : formatGeminiApiError('Analysis failed.', 500, language)
      );
    } finally {
      setIsLoading(false);
      setIsFollowUpLoading(false);
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    let inputPayload = customText.trim();
    if (activeMode === 'report_explain' && selectedReportId !== 'custom' && selectedReport) {
      inputPayload = `${selectedReport.title} (${selectedReport.category}): ${selectedReport.description}${
        customText.trim() ? `\nPatient Question: ${customText.trim()}` : ''
      }`.trim();
    }

    if (!inputPayload) {
      setErrorMsg(
        language === 'bn'
          ? 'অনুগ্রহ করে একটি রিপোর্ট নির্বাচন করুন অথবা লক্ষণ / স্বাস্থ্য বিষয় লিখুন।'
          : 'Please select a report or enter clinical findings / symptoms to explain.'
      );
      return;
    }

    await runAssistantQuery(activeMode, inputPayload, false);
  };

  const handleFollowUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = followUpInput.trim();
    if (!q || isFollowUpLoading || isLoading) return;
    setFollowUpInput('');
    await runAssistantQuery('followup_qa', q, true);
  };

  const handleCopySummary = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // ignore
    }
  };

  const activeOutputText =
    resultText ||
    (selectedReport && activeMode === 'report_explain' && selectedReportId !== 'custom'
      ? selectedReport.aiSummary || null
      : null);

  return (
    <div className="space-y-6">
      {/* Header & Bilingual Language Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#16A6A1] mb-1">
              <Sparkles className="w-4 h-4" />
              <span>
                {language === 'bn'
                  ? 'বিশেষায়িত স্বাস্থ্য শিক্ষা, লক্ষণ নির্দেশিকা ও সহজ ভাষায় মেডিকেল রিপোর্ট বিশ্লেষক'
                  : 'Dedicated Clinical Education, Symptom Triage & Plain-Language Report Explainer'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {language === 'bn'
                ? 'এআই হেলথ অ্যাসিস্ট্যান্ট (AI Health Assistant)'
                : 'AI Health Assistant'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {language === 'bn'
                ? 'জটিল ল্যাব রিপোর্ট সহজ বাংলায় বুঝুন, লক্ষণের শিক্ষামূলক নির্দেশনা জানুন এবং প্রতিরোধমূলক স্বাস্থ্য পরামর্শ নিন—কখনোই চিকিৎসকের বিকল্প বা প্রেসক্রিপশন নয়।'
                : 'Translate complex medical reports into plain language, explore safe symptom educational guides, and ask follow-up questions in English or Bengali (বাংলা).'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start">
            <div
              role="group"
              aria-label="Select AI Health Assistant language"
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  language === 'en' ? 'bg-white text-[#1769AA] shadow-xs' : 'text-slate-600'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('bn')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  language === 'bn' ? 'bg-white text-[#1769AA] shadow-xs' : 'text-slate-600'
                }`}
              >
                বাংলা (Bengali)
              </button>
            </div>

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('doctors')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1769AA] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors"
              >
                <Stethoscope className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? 'বিশেষজ্ঞ চিকিৎসক' : 'Book a Doctor'}</span>
              </button>
            )}
          </div>
        </div>

        {/* 3 Functional Clinical Mode Tabs */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveMode('report_explain');
              setResultText(null);
              setErrorMsg(null);
            }}
            className={`p-4 rounded-xl border text-left transition-colors ${
              activeMode === 'report_explain'
                ? 'bg-[#F0F7FF] border-[#1769AA] text-slate-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#1769AA]">
              <FileText className="w-4 h-4" />
              <span>
                {language === 'bn' ? 'মেডিকেল রিপোর্ট বিশ্লেষক' : 'Medical Report Explainer'}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {language === 'bn'
                ? 'রক্ত পরীক্ষা, ইসিজি এবং আপলোড করা রিপোর্টের সহজ ভাষায় শিক্ষামূলক ব্যাখ্যা।'
                : 'Plain-language explanation of lab values, ECG notes, and uploaded reports without claiming a diagnosis.'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveMode('symptom_guide');
              setResultText(null);
              setErrorMsg(null);
              setCustomText(
                language === 'bn'
                  ? 'দীর্ঘক্ষণ কম্পিউটারে কাজ করার পর বিকেলে মাথাব্যথা এবং হালকা ক্লান্তি অনুভব হওয়া।'
                  : 'Recurring afternoon tension headache and mild fatigue after screen work'
              );
            }}
            className={`p-4 rounded-xl border text-left transition-colors ${
              activeMode === 'symptom_guide'
                ? 'bg-[#F0F7FF] border-[#1769AA] text-slate-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#1769AA]">
              <HeartPulse className="w-4 h-4" />
              <span>
                {language === 'bn' ? 'লক্ষণ ও জরুরি নির্দেশিকা' : 'Symptom Educational Guide'}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {language === 'bn'
                ? 'লক্ষণের সম্ভাব্য কারণ, জরুরি সতর্কতা এবং কোন বিশেষজ্ঞ চিকিৎসকের পরামর্শ নেবেন তা জানুন।'
                : 'Understand general symptom context, red-flag emergency warning signs, and which specialist to consult.'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveMode('preventive_care');
              setResultText(null);
              setErrorMsg(null);
              setCustomText(
                language === 'bn'
                  ? 'প্রাপ্তবয়স্কদের হৃদরোগ ও উচ্চ রক্তচাপ প্রতিরোধের দৈনন্দিন স্বাস্থ্য তালিকা।'
                  : 'Preventive cardiovascular and metabolic health checklist for adults'
              );
            }}
            className={`p-4 rounded-xl border text-left transition-colors ${
              activeMode === 'preventive_care'
                ? 'bg-[#F0F7FF] border-[#1769AA] text-slate-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#1769AA]">
              <BookOpen className="w-4 h-4" />
              <span>
                {language === 'bn'
                  ? 'প্রতিরোধমূলক স্বাস্থ্য ও সুস্থতা'
                  : 'Preventive Health & Wellness'}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {language === 'bn'
                ? 'প্রমাণ-ভিত্তিক স্বাস্থ্য পরীক্ষা, সুষম পুষ্টি, ঘুম এবং দীর্ঘমেয়াদী সুস্থতার অভ্যাস।'
                : 'Evidence-based preventive screenings, nutrition, sleep hygiene, and daily wellness habits.'}
            </p>
          </button>
        </div>
      </div>

      {/* Emergency Escalation Guidance Protocol Card */}
      {emergencyState && (
        <div
          role="alert"
          className="bg-red-600 text-white rounded-xl p-4 sm:p-5 shadow-sm border border-red-700 space-y-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider bg-red-800 text-white rounded">
                  {language === 'bn' ? 'জরুরি চিকিৎসা সতর্কতা' : 'Emergency Escalation Guidance'}
                </span>
                <span className="text-xs font-semibold text-red-100">
                  {emergencyState.reason}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-bold leading-snug">
                {emergencyState.escalation}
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
                    : 'Find Nearest Emergency Hospital'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Prescription / Confirmed Diagnosis Safety Refusal Notice */}
      {safetyBoundaryNotice && (
        <div
          role="status"
          className="bg-sky-50 border border-sky-200 text-slate-900 rounded-xl p-4 flex items-start gap-3"
        >
          <ShieldAlert className="w-5 h-5 text-[#1769AA] shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <p className="font-bold text-[#1769AA]">
              {language === 'bn'
                ? 'প্রেসক্রিপশন ও রোগ নির্ণয় নিরাপত্তা সীমাবদ্ধতা'
                : 'Non-Prescribing & Non-Diagnostic Safety Guardrail'}
            </p>
            <p className="mt-0.5 text-slate-700">{safetyBoundaryNotice}</p>
          </div>
        </div>
      )}

      {/* Workspace Split: Input Form (5 cols) + AI Generated Summary & Follow-Up Q&A (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <form onSubmit={handleAnalyze} className="space-y-4">
            {activeMode === 'report_explain' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {language === 'bn'
                    ? 'ব্যাখ্যার জন্য আপলোড করা মেডিকেল রিপোর্ট নির্বাচন করুন'
                    : 'Select Uploaded Medical Report to Explain'}
                </label>
                <select
                  aria-label="Select uploaded medical report"
                  value={selectedReportId}
                  onChange={(e) => setSelectedReportId(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {reports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} ({r.reportDate} · {r.category})
                    </option>
                  ))}
                  <option value="custom">
                    {language === 'bn'
                      ? 'কাস্টম ল্যাব মান বা রিপোর্টের বিবরণ লিখুন'
                      : 'Paste Custom Lab Values / Report Text'}
                  </option>
                </select>

                {selectedReport && selectedReportId !== 'custom' && (
                  <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                    <p className="font-semibold text-slate-900">{selectedReport.title}</p>
                    <p className="mt-1 text-slate-600">{selectedReport.description}</p>
                  </div>
                )}
              </div>
            )}

            {/* Quick Clinical Presets */}
            <div>
              <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                {language === 'bn'
                  ? 'দ্রুত নমুনা নির্বাচন করুন (Quick Examples):'
                  : 'Quick Educational Examples:'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {MODE_PRESETS[activeMode][language].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setCustomText(preset.text)}
                    className="text-left text-[11px] px-2.5 py-1 bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-[#1769AA] border border-slate-200 rounded-md transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {activeMode === 'report_explain'
                  ? language === 'bn'
                    ? 'অতিরিক্ত নোট বা নির্দিষ্ট ল্যাব মান সম্পর্কে প্রশ্ন'
                    : 'Additional Notes or Specific Values to Clarify'
                  : activeMode === 'symptom_guide'
                  ? language === 'bn'
                    ? 'শিক্ষামূলক নির্দেশনার জন্য আপনার লক্ষণগুলো বর্ণনা করুন'
                    : 'Describe Symptoms for Educational Guidance'
                  : language === 'bn'
                  ? 'প্রতিরোধমূলক স্বাস্থ্য বা সুস্থতার বিষয় লিখুন'
                  : 'Enter Preventive Health or Wellness Topic'}
              </label>
              <textarea
                rows={4}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder={
                  activeMode === 'report_explain'
                    ? language === 'bn'
                      ? 'ঐচ্ছিক: কোলেস্টেরল, ভিটামিন ডি বা ইসিজি সম্পর্কে আপনার নির্দিষ্ট প্রশ্ন লিখুন...'
                      : 'Optional: Add specific questions about LDL cholesterol, Vitamin D, or ECG intervals...'
                    : language === 'bn'
                    ? 'লক্ষণ বা স্বাস্থ্য বিষয়ক প্রশ্ন বাংলায় বা ইংরেজিতে লিখুন...'
                    : 'Enter symptoms or health topic in English or Bengali...'
                }
                className="w-full px-3.5 py-2.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#1769AA]"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-center justify-between gap-2"
              >
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={handleAnalyze}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-red-300 rounded text-[11px] font-semibold text-red-800 hover:bg-red-100 shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{language === 'bn' ? 'পুনরায় চেষ্টা' : 'Retry'}</span>
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 px-4 bg-[#1769AA] hover:bg-[#12558a] text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {language === 'bn'
                      ? 'সহজ ভাষায় স্বাস্থ্য ব্যাখ্যা তৈরি হচ্ছে...'
                      : 'Generating Plain-Language Summary...'}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {language === 'bn'
                      ? 'শিক্ষামূলক এআই সারাংশ তৈরি করুন'
                      : 'Generate Educational AI Summary'}
                  </span>
                </>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-200 text-[11px] text-slate-500 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              {language === 'bn'
                ? 'নিরাপত্তা নীতি: এই ব্যাখ্যা শুধুমাত্র মেডিকেল শব্দাবলী ও সাধারণ রেফারেন্স রেঞ্জ বোঝার জন্য। এটি কখনোই চিকিৎসকের রোগ নির্ণয় বা প্রেসক্রিপশনের বিকল্প নয়।'
                : 'Non-Diagnostic Policy: Explanations clarify medical terminology and typical reference ranges. They never diagnose conditions or prescribe medications.'}
            </span>
          </div>
        </div>

        {/* Right 7 cols: AI Output Card + Interactive Follow-Up Conversational Q&A */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#16A6A1]" />
                <h2 className="text-base font-bold text-slate-900">
                  {language === 'bn'
                    ? 'সহজ ভাষায় এআই সারাংশ ও স্বাস্থ্য নির্দেশিকা'
                    : 'AI Plain-Language Summary & Educational Guidance'}
                </h2>
              </div>

              <div className="flex items-center gap-3">
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{language === 'bn' ? 'রিপোর্টে সংরক্ষিত' : 'Saved to Report'}</span>
                  </span>
                )}
                {activeOutputText && (
                  <button
                    type="button"
                    onClick={() => handleCopySummary(activeOutputText)}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-[#1769AA] transition-colors"
                  >
                    {copiedSummary ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700 font-semibold">
                          {language === 'bn' ? 'কপি হয়েছে' : 'Copied'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{language === 'bn' ? 'কপি করুন' : 'Copy'}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {isLoading ? (
              <div
                role="status"
                aria-live="polite"
                className="py-16 text-center space-y-2"
              >
                <Loader2 className="w-8 h-8 text-[#1769AA] animate-spin mx-auto" />
                <p className="text-sm font-semibold text-slate-800">
                  {language === 'bn'
                    ? 'স্মার্টকেয়ার এআই রিপোর্ট ও স্বাস্থ্য তথ্য বিশ্লেষণ করছে...'
                    : 'SmartCare AI is generating your plain-language educational guide...'}
                </p>
                <p className="text-xs text-slate-500">
                  {language === 'bn'
                    ? 'নিরাপত্তা নীতিমালা ও জরুরি লক্ষণ যাচাই করা হচ্ছে।'
                    : 'Applying clinical safety guardrails and non-diagnostic reference checks.'}
                </p>
              </div>
            ) : activeOutputText ? (
              <div className="mt-4 space-y-3">
                {!resultText && selectedReport && activeMode === 'report_explain' && (
                  <p className="text-xs font-semibold text-slate-500">
                    {language === 'bn'
                      ? `${selectedReport.title}-এর সংরক্ষিত এআই সারাংশ:`
                      : `Existing AI Summary for ${selectedReport.title}:`}
                  </p>
                )}
                <div className="p-4 bg-[#F8FBFE] border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                  {activeOutputText}
                </div>
              </div>
            ) : (
              <div className="py-14 text-center text-slate-500">
                <Sparkles className="w-8 h-8 text-[#16A6A1] mx-auto mb-2 opacity-75" />
                <p className="text-sm font-medium text-slate-700">
                  {language === 'bn'
                    ? 'সহজ ভাষায় স্বাস্থ্য নির্দেশিকা তৈরি করতে প্রস্তুত'
                    : 'Ready to generate plain-language health guidance'}
                </p>
                <p className="text-xs mt-1">
                  {language === 'bn'
                    ? 'বাম দিকের ফর্ম থেকে রিপোর্ট বা স্বাস্থ্য বিষয় নির্বাচন করে বোতামে ক্লিক করুন।'
                    : 'Click “Generate Educational AI Summary” on the left to analyze your report or health question.'}
                </p>
              </div>
            )}
          </div>

          {/* Interactive Follow-Up Question Bar & Recent Assistant History */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <form onSubmit={handleFollowUpSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={followUpInput}
                onChange={(e) => setFollowUpInput(e.target.value)}
                placeholder={
                  language === 'bn'
                    ? 'এই রিপোর্ট বা লক্ষণ সম্পর্কে পরবর্তী প্রশ্ন জিজ্ঞাসা করুন...'
                    : 'Ask a follow-up question in English or Bengali (বাংলা)...'
                }
                aria-label="Follow-up health assistant question"
                className="flex-1 px-3.5 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#1769AA]"
              />
              <button
                type="submit"
                disabled={isFollowUpLoading || isLoading || !followUpInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#16A6A1] hover:bg-[#128a86] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 shrink-0"
              >
                {isFollowUpLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{language === 'bn' ? 'জিজ্ঞাসা করুন' : 'Ask Follow-Up'}</span>
              </button>
            </form>

            {conversations.length > 0 && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <MessageSquare className="w-3.5 h-3.5 text-[#1769AA]" />
                    <span>
                      {language === 'bn'
                        ? `সাম্প্রতিক এআই কথোপকথন ইতিহাস (${conversations.length})`
                        : `Recent AI Assistant Conversation History (${conversations.length})`}
                    </span>
                  </div>
                  {onClearConversations && (
                    <button
                      type="button"
                      onClick={onClearConversations}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-700"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{language === 'bn' ? 'ইতিহাস মুছুন' : 'Clear'}</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {conversations.slice(-3).map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 bg-white border border-slate-200 rounded-lg text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-semibold text-[#1769AA]">
                          {item.language === 'bn' ? 'বাংলা প্রশ্ন' : 'English Inquiry'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {item.createdAt.slice(0, 16).replace('T', ' ')}
                        </span>
                      </div>
                      <p className="font-medium text-slate-900">{item.userMessage}</p>
                      <p className="text-slate-600 line-clamp-2">{item.assistantResponse}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
