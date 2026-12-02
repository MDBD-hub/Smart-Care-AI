import test from 'node:test';
import assert from 'node:assert/strict';
import {
  handleAiAssistantRequest,
  handleAiChatRequest,
  handleValidateAppointmentRequest,
} from './apiHandlers';
import { handler as aiChatNetlifyHandler } from '../../netlify/functions/ai-chat';
import { handler as aiAssistantNetlifyHandler } from '../../netlify/functions/ai-assistant';
import { handler as appointmentsValidateNetlifyHandler } from '../../netlify/functions/appointments-validate';

test('handleValidateAppointmentRequest validates required fields, sanitizes reason, and blocks double bookings', () => {
  // Missing required fields -> 400
  const missingResult = handleValidateAppointmentRequest({
    doctorId: 'doc-1',
    appointmentDate: '2026-12-10',
  });
  assert.equal(missingResult.statusCode, 400);
  assert.equal(missingResult.body.valid, false);

  // Valid appointment -> 200 & strips angle brackets
  const validResult = handleValidateAppointmentRequest({
    doctorId: 'demo-bd-doc-1',
    appointmentDate: '2026-12-10',
    timeSlot: '05:00 PM',
    reason: 'Follow-up <script>cardiac</script> evaluation',
    existingAppointments: [],
  });
  assert.equal(validResult.statusCode, 200);
  assert.equal(validResult.body.valid, true);
  assert.equal(validResult.body.sanitizedReason, 'Follow-up scriptcardiac/script evaluation');

  // Double booking conflict -> 409
  const conflictResult = handleValidateAppointmentRequest({
    doctorId: 'demo-bd-doc-1',
    appointmentDate: '2026-12-06',
    timeSlot: '05:00 PM',
    reason: 'Routine cardiac consultation',
    existingAppointments: [
      {
        id: 'appt-bd-1',
        doctorId: 'demo-bd-doc-1',
        appointmentDate: '2026-12-06',
        timeSlot: '05:00 PM',
        status: 'Confirmed',
      },
    ],
  });
  assert.equal(conflictResult.statusCode, 409);
  assert.equal(conflictResult.body.valid, false);
});

test('Netlify Function handlers enforce POST method, validate JSON, and execute server handlers', async () => {
  // GET request to Netlify Functions should return 405 Method Not Allowed
  const getResp = await appointmentsValidateNetlifyHandler({
    httpMethod: 'GET',
    body: null,
  });
  assert.equal(getResp.statusCode, 405);

  // Invalid JSON should return 400
  const badJsonResp = await aiChatNetlifyHandler({
    httpMethod: 'POST',
    body: '{invalid-json',
  });
  assert.equal(badJsonResp.statusCode, 400);

  // Empty chat message should return 400 before hitting Gemini API
  const emptyChatResp = await handleAiChatRequest({ message: '   ' });
  assert.equal(emptyChatResp.statusCode, 400);

  // Empty assistant request should return 400 before hitting Gemini API
  const emptyAssistantResp = await aiAssistantNetlifyHandler({
    httpMethod: 'POST',
    body: JSON.stringify({ inputText: '', fileDataUrl: '' }),
  });
  assert.equal(emptyAssistantResp.statusCode, 400);

  // Valid appointment validation through Netlify Function wrapper
  const netlifyValidAppt = await appointmentsValidateNetlifyHandler({
    httpMethod: 'POST',
    body: JSON.stringify({
      doctorId: 'demo-bd-doc-1',
      appointmentDate: '2026-12-12',
      timeSlot: '06:30 PM',
      reason: 'Annual blood pressure checkup',
      existingAppointments: [],
    }),
  });
  assert.equal(netlifyValidAppt.statusCode, 200);
  const parsed = JSON.parse(netlifyValidAppt.body);
  assert.equal(parsed.valid, true);
});
