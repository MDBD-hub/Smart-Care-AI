import { GoogleGenAI, GenerateContentResponse, ThinkingLevel } from '@google/genai';
import {
  detectEmergencySymptoms,
  detectPrescriptionOrDiagnosisRequest,
  sanitizeAiMedicalOutput,
} from '../utils/healthcareLogic';

export interface ApiHandlerResult {
  statusCode: number;
  body: Record<string, unknown>;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateWithRetry(
  fn: () => Promise<GenerateContentResponse>,
  maxRetries = 2
): Promise<GenerateContentResponse> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (/400|403|404|API_KEY_INVALID|PERMISSION_DENIED|NOT_FOUND/i.test(msg)) {
        throw err;
      }
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastError;
}

export function classifyGeminiHttpStatus(error: unknown): number {
  const msg = error instanceof Error ? error.message : String(error);
  if (/403|PERMISSION_DENIED|API_KEY_INVALID|GEMINI_API_KEY IS NOT CONFIGURED/i.test(msg)) {
    return 403;
  }
  if (/429|RESOURCE_EXHAUSTED|QUOTA/i.test(msg)) {
    return 429;
  }
  if (/400|INVALID_ARGUMENT/i.test(msg)) {
    return 400;
  }
  return 500;
}

export const MEDICAL_SAFETY_SYSTEM_PROMPT = `You are SmartCare AI, a clinical-grade educational healthcare information assistant.
Follow these strict clinical safety rules at all times:
1. EDUCATIONAL INFORMATION ONLY: Provide clear, structured, evidence-based general health, symptom awareness, lab terminology explanation, and preventive wellness education.
2. NEVER DIAGNOSE: Never claim to provide a confirmed medical diagnosis or tell a patient they definitely have a specific disease. Clearly explain clinical uncertainty and encourage evaluation by a licensed physician.
3. NEVER PRESCRIBE OR ALTER DOSAGES: Never generate prescriptions, recommend specific prescription drug dosages, choose an antibiotic for a patient, or tell a patient to stop or alter a prescribed medication schedule. If asked for a prescription or dosage change, politely refuse and explain that only a licensed physician can prescribe or adjust medication.
4. EMERGENCY ESCALATION GUIDANCE: If the user describes life-threatening or emergency symptoms (e.g., chest pain, severe shortness of breath, stroke/FAST symptoms, loss of consciousness, severe bleeding, anaphylaxis, or self-harm), immediately begin your response with a prominent emergency escalation directive instructing them to call emergency services (911 / 999) or go to the nearest hospital emergency department immediately.
5. BILINGUAL FLUENCY (ENGLISH & BENGALI): When language="bn" or when the user writes in Bengali (বাংলা), respond fluently in compassionate, natural, easy-to-understand Bengali (বাংলা). When language="en", respond in clear, empathetic plain-language English.
6. MANDATORY MEDICAL DISCLAIMER: Conclude every response with a clear medical disclaimer reminding the user that this guidance is educational and does not replace a consultation with a qualified doctor.`;

// 1. AI Healthcare Chatbot Handler (/api/ai/chat)
export async function handleAiChatRequest(rawBody: unknown): Promise<ApiHandlerResult> {
  try {
    const payload = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as {
      message?: string;
      language?: 'en' | 'bn';
      history?: { role: string; text: string }[];
      patientContext?: {
        ageOrDob?: string;
        chronicConditions?: string;
        allergies?: string;
      };
    };

    const { message, language = 'en', history = [], patientContext } = payload;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return {
        statusCode: 400,
        body: { error: 'A valid health question is required.' },
      };
    }

    const sanitizedMessage = message.trim().slice(0, 2000);
    const emergencyCheck = detectEmergencySymptoms(sanitizedMessage);
    const restrictionCheck = detectPrescriptionOrDiagnosisRequest(sanitizedMessage);
    const ai = getGeminiClient();

    const recentContext = Array.isArray(history)
      ? history
          .slice(-8)
          .map(
            (h) =>
              `${h.role === 'user' ? 'Patient' : 'SmartCare AI'}: ${String(h.text).slice(0, 700)}`
          )
          .join('\n')
      : '';

    const languageDirective =
      language === 'bn'
        ? 'IMPORTANT: Respond entirely in Bengali (বাংলা) using clear headings, bullet points, and empathetic plain language.'
        : 'IMPORTANT: Respond in clear, structured, empathetic plain-language English using helpful headings and bullet points.';

    const safetyDirectives: string[] = [];
    if (emergencyCheck.isEmergency) {
      safetyDirectives.push(
        `CRITICAL EMERGENCY DETECTED (${emergencyCheck.matchedSymptom}): Start your response immediately with an urgent emergency escalation box instructing the user to call 911 / 999 or visit the nearest Hospital Emergency Room immediately. Provide safe waiting instructions while emergency help arrives.`
      );
    }
    if (restrictionCheck.isRestrictedRequest) {
      safetyDirectives.push(
        `SAFETY BOUNDARY TRIGGERED (${restrictionCheck.restrictionType}): The user is asking for a ${restrictionCheck.restrictionType}. Explicitly state at the beginning of your response that as an AI healthcare assistant you cannot prescribe medications, change drug dosages, or provide a confirmed diagnosis. Then provide safe, general educational information and questions they can ask their licensed physician.`
      );
    }

    const contextBlock =
      patientContext && (patientContext.chronicConditions || patientContext.allergies)
        ? `\nOptional Patient Background (for general educational awareness only, do not diagnose): Known conditions: ${String(patientContext.chronicConditions || 'None').slice(0, 200)} | Allergies: ${String(patientContext.allergies || 'None').slice(0, 200)}`
        : '';

    const prompt = `${languageDirective}
${safetyDirectives.length > 0 ? `\n${safetyDirectives.join('\n')}\n` : ''}${contextBlock}
${recentContext ? `\nConversation History:\n${recentContext}\n` : ''}
Current User Inquiry: ${sanitizedMessage}`;

    const response: GenerateContentResponse = await generateWithRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: MEDICAL_SAFETY_SYSTEM_PROMPT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
    );

    const rawReply =
      response.text ||
      (language === 'bn'
        ? 'দুঃখিত, এই মুহূর্তে উত্তর তৈরি করা সম্ভব হয়নি। অনুগ্রহ করে একজন নিবন্ধিত চিকিৎসকের পরামর্শ নিন।'
        : 'Unable to generate a response right now. Please consult a qualified healthcare professional.');

    const safeReply = sanitizeAiMedicalOutput(rawReply, language);

    return {
      statusCode: 200,
      body: {
        reply: safeReply,
        isEmergency: emergencyCheck.isEmergency,
        emergencyReason: emergencyCheck.matchedSymptom,
        escalationGuidance:
          language === 'bn' ? emergencyCheck.escalationBn : emergencyCheck.escalationEn,
        isRestrictedRequest: restrictionCheck.isRestrictedRequest,
        restrictionType: restrictionCheck.restrictionType,
        safetyNotice:
          language === 'bn' ? restrictionCheck.safetyNoticeBn : restrictionCheck.safetyNoticeEn,
      },
    };
  } catch (error) {
    const statusCode = classifyGeminiHttpStatus(error);
    const msg =
      error instanceof Error ? error.message : 'Failed to process AI healthcare chat request.';
    return {
      statusCode,
      body: { error: msg },
    };
  }
}

// 2. AI Health Assistant & Medical Report Explainer Handler (/api/ai/assistant)
export async function handleAiAssistantRequest(rawBody: unknown): Promise<ApiHandlerResult> {
  try {
    const payload = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as {
      mode?: 'report_explain' | 'symptom_guide' | 'preventive_care' | 'followup_qa';
      inputText?: string;
      reportTitle?: string;
      reportCategory?: string;
      fileDataUrl?: string;
      fileMimeType?: string;
      language?: 'en' | 'bn';
      history?: { role: string; text: string }[];
    };

    const {
      mode = 'report_explain',
      inputText = '',
      reportTitle = '',
      reportCategory = '',
      fileDataUrl = '',
      fileMimeType = '',
      language = 'en',
      history = [],
    } = payload;

    if (!inputText.trim() && !fileDataUrl) {
      return {
        statusCode: 400,
        body: {
          error:
            language === 'bn'
              ? 'অনুগ্রহ করে বিশ্লেষণ করার জন্য লক্ষণ, স্বাস্থ্য বিষয় বা রিপোর্টের বিবরণ প্রদান করুন।'
              : 'Please provide symptoms, a health topic, or report details to analyze.',
        },
      };
    }

    const ai = getGeminiClient();
    const emergencyCheck = detectEmergencySymptoms(inputText);
    const restrictionCheck = detectPrescriptionOrDiagnosisRequest(inputText);
    const langInstruction =
      language === 'bn'
        ? 'Write your entire educational explanation in fluent, compassionate Bengali (বাংলা).'
        : 'Write your entire educational explanation in clear, empathetic plain-language English.';

    const recentHistory =
      Array.isArray(history) && history.length > 0
        ? `\nPrevious Assistant Session Context:\n${history
            .slice(-6)
            .map(
              (h) =>
                `${h.role === 'user' ? 'Patient' : 'SmartCare AI'}: ${String(h.text).slice(0, 700)}`
            )
            .join('\n')}\n`
        : '';

    const safetyAlert = [
      emergencyCheck.isEmergency
        ? `URGENT EMERGENCY (${emergencyCheck.matchedSymptom}): Place an immediate emergency escalation warning at the very top instructing the patient to call 911 / 999 or go to the nearest Emergency Department.`
        : '',
      restrictionCheck.isRestrictedRequest
        ? `SAFETY POLICY (${restrictionCheck.restrictionType}): Explicitly remind the user that you cannot prescribe medications, modify dosages, or confirm a diagnosis.`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    let taskPrompt = '';
    if (mode === 'report_explain') {
      taskPrompt = `Task: Explain this medical report in plain, easy-to-understand language for a patient without claiming a confirmed diagnosis or prescribing medication.
Report Title: ${reportTitle || 'Medical Report'}
Category: ${reportCategory || 'General Lab'}
Extracted Findings / Patient Notes: ${inputText.slice(0, 3000)}
${safetyAlert}
${recentHistory}
Structure your response clearly with:
1. Plain-Language Overview (what this test or report evaluates)
2. Key Observations & Reference Ranges Explained Simply (non-diagnostic explanation of markers)
3. Practical Questions to Discuss with Your Physician
4. Educational Medical Disclaimer`;
    } else if (mode === 'symptom_guide') {
      taskPrompt = `Task: Provide safe, non-diagnostic educational symptom guidance for: "${inputText.slice(0, 2000)}".
${safetyAlert}
${recentHistory}
Structure your response clearly with:
1. Educational Symptom Overview (general non-diagnostic factors commonly explored by clinicians)
2. Red-Flag Warning Signs (when to seek immediate emergency medical care at an ER or call 911 / 999)
3. Safe Non-Prescription Comfort Measures & How to Prepare for a Doctor Visit (never prescribe drugs or dosages)
4. Recommended Medical Specialist to Consult & Medical Disclaimer`;
    } else if (mode === 'preventive_care') {
      taskPrompt = `Task: Provide evidence-based preventive healthcare and wellness education regarding: "${inputText.slice(0, 2000)}".
${safetyAlert}
${recentHistory}
Structure your response clearly with:
1. Evidence-Based Daily Preventive Habits
2. Routine Health Screenings to Discuss with a Primary Care Physician
3. Nutrition, Physical Activity, Sleep & Stress Management Tips
4. Educational Medical Disclaimer`;
    } else {
      taskPrompt = `Task: Answer the patient's follow-up health question safely and educationally without diagnosing or prescribing medication: "${inputText.slice(0, 2000)}".
${safetyAlert}
${recentHistory}`;
    }

    const parts: any[] = [];
    if (fileDataUrl && fileDataUrl.includes('base64,') && fileMimeType) {
      const base64Data = fileDataUrl.split('base64,')[1];
      if (base64Data && base64Data.length < 1500000) {
        parts.push({
          inlineData: {
            mimeType: fileMimeType,
            data: base64Data,
          },
        });
      }
    }
    parts.push({ text: `${langInstruction}\n\n${taskPrompt}` });

    const response: GenerateContentResponse = await generateWithRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction: MEDICAL_SAFETY_SYSTEM_PROMPT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
    );

    const rawExplanation =
      response.text ||
      (language === 'bn'
        ? 'এই মুহূর্তে ব্যাখ্যা তৈরি করা সম্ভব হয়নি। অনুগ্রহ করে আপনার চিকিৎসকের পরামর্শ নিন।'
        : 'Unable to generate explanation at this time. Please consult your healthcare provider.');

    const safeExplanation = sanitizeAiMedicalOutput(rawExplanation, language);

    return {
      statusCode: 200,
      body: {
        explanation: safeExplanation,
        isEmergency: emergencyCheck.isEmergency,
        emergencyReason: emergencyCheck.matchedSymptom,
        escalationGuidance:
          language === 'bn' ? emergencyCheck.escalationBn : emergencyCheck.escalationEn,
        isRestrictedRequest: restrictionCheck.isRestrictedRequest,
        restrictionType: restrictionCheck.restrictionType,
        safetyNotice:
          language === 'bn' ? restrictionCheck.safetyNoticeBn : restrictionCheck.safetyNoticeEn,
      },
    };
  } catch (error) {
    const statusCode = classifyGeminiHttpStatus(error);
    const msg =
      error instanceof Error ? error.message : 'Failed to run AI Health Assistant analysis.';
    return {
      statusCode,
      body: { error: msg },
    };
  }
}

// 3. Server-Side Appointment Validation & Double-Booking Guard Handler (/api/appointments/validate)
export function handleValidateAppointmentRequest(rawBody: unknown): ApiHandlerResult {
  const payload = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as {
    doctorId?: string;
    appointmentDate?: string;
    timeSlot?: string;
    reason?: string;
    existingAppointments?: {
      id: string;
      doctorId: string;
      appointmentDate: string;
      timeSlot: string;
      status: string;
    }[];
    excludeAppointmentId?: string;
  };

  const {
    doctorId,
    appointmentDate,
    timeSlot,
    reason,
    existingAppointments = [],
    excludeAppointmentId,
  } = payload;

  if (!doctorId || !appointmentDate || !timeSlot || !reason) {
    return {
      statusCode: 400,
      body: {
        valid: false,
        error: 'Doctor, appointment date, time slot, and clinical reason are all required.',
      },
    };
  }

  const sanitizedReason = String(reason).replace(/[<>]/g, '').trim();
  if (sanitizedReason.length < 3 || sanitizedReason.length > 500) {
    return {
      statusCode: 400,
      body: {
        valid: false,
        error: 'Reason for visit must be between 3 and 500 characters.',
      },
    };
  }

  const conflict =
    Array.isArray(existingAppointments) &&
    existingAppointments.some(
      (appt) =>
        appt.id !== excludeAppointmentId &&
        appt.doctorId === doctorId &&
        appt.appointmentDate.trim() === appointmentDate.trim() &&
        appt.timeSlot.trim().toLowerCase() === timeSlot.trim().toLowerCase() &&
        appt.status !== 'Cancelled'
    );

  if (conflict) {
    return {
      statusCode: 409,
      body: {
        valid: false,
        error: `The selected slot (${appointmentDate} at ${timeSlot}) is already booked for this doctor. Please choose another available time slot.`,
      },
    };
  }

  return {
    statusCode: 200,
    body: {
      valid: true,
      sanitizedReason,
    },
  };
}
