import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  handleAiAssistantRequest,
  handleAiChatRequest,
  handleValidateAppointmentRequest,
} from './src/server/apiHandlers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '6mb' }));

// 1. AI Healthcare Chatbot Endpoint (Conversational Multi-Turn Interface)
app.post('/api/ai/chat', async (req, res) => {
  const result = await handleAiChatRequest(req.body);
  res.status(result.statusCode).json(result.body);
});

// 2. AI Health Assistant & Medical Report Explainer Endpoint
app.post('/api/ai/assistant', async (req, res) => {
  const result = await handleAiAssistantRequest(req.body);
  res.status(result.statusCode).json(result.body);
});

// 3. Server-Side Appointment Validation & Double-Booking Guard Endpoint
app.post('/api/appointments/validate', (req, res) => {
  const result = handleValidateAppointmentRequest(req.body);
  res.status(result.statusCode).json(result.body);
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      })
    );

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartCare AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
