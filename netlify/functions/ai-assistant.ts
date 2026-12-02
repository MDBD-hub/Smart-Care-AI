import { handleAiAssistantRequest } from '../../src/server/apiHandlers';

interface NetlifyEvent {
  httpMethod?: string;
  body?: string | null;
}

export const handler = async (event: NetlifyEvent) => {
  if (event.httpMethod && event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method Not Allowed. Use POST.' }),
    };
  }

  let parsedBody: unknown = {};
  try {
    parsedBody = event.body ? JSON.parse(event.body) : {};
  } catch {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Invalid JSON request payload.' }),
    };
  }

  const result = await handleAiAssistantRequest(parsedBody);
  return {
    statusCode: result.statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(result.body),
  };
};
