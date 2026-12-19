import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

type NotifyEventType =
  | 'user_registered'
  | 'consultation_booked'
  | 'portal_document_submitted'
  | 'entity_profile_updated'
  | 'live_desk_lead'
  | 'lead_assigned'
  | 'staff_account_provisioned';

const ALLOWED_EVENTS = new Set<NotifyEventType>([
  'user_registered',
  'consultation_booked',
  'portal_document_submitted',
  'entity_profile_updated',
  'live_desk_lead',
  'lead_assigned',
  'staff_account_provisioned',
]);

const AUTH_REQUIRED_EVENTS = new Set<NotifyEventType>([
  'consultation_booked',
  'portal_document_submitted',
  'entity_profile_updated',
  'lead_assigned',
  'staff_account_provisioned',
]);

const DEFAULT_ADMIN_RECIPIENTS =
  'Imcaraushanofficial@zohomail.in,imcaraushanofficial@gmail.com';
const DEFAULT_SENDER_NAME = 'CA Counsultancy firm';

interface FirebaseAppletConfig {
  projectId?: string;
}

let firebaseProjectId = '';
try {
  const rawConfig = fs.readFileSync(
    new URL('./firebase-applet-config.json', import.meta.url),
    'utf8',
  );
  const parsed = JSON.parse(rawConfig) as FirebaseAppletConfig;
  if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
    firebaseProjectId = parsed.projectId;
  }
} catch {
  firebaseProjectId = '';
}

if (firebaseProjectId) {
  if (!getApps().length) {
    initializeApp({ projectId: firebaseProjectId });
  } else {
    getApp();
  }
}

function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeLine(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeBlock(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(ip);
  if (!existing || now > existing.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return false;
  }
  if (existing.count >= 30) {
    return true;
  }
  existing.count += 1;
  return false;
}

const EVENT_TITLES: Record<NotifyEventType, string> = {
  user_registered: 'New Portal Account Registration',
  consultation_booked: 'New CA Consultation Booking',
  portal_document_submitted: 'New Portal Document Form Submitted',
  entity_profile_updated: 'Client Entity Profile Updated',
  live_desk_lead: 'New Live CA Desk Lead & Query',
  lead_assigned: 'Live CA Desk Query Assigned to Agent',
  staff_account_provisioned: 'Admin Generated Staff / Admin Login Details',
};

function getSmtpConfig() {
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS?.trim() || '';
  const host = process.env.SMTP_HOST?.trim() || (user.endsWith('@gmail.com') ? 'smtp.gmail.com' : 'smtp.zoho.in');
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = String(process.env.SMTP_SECURE || (port === 465 ? 'true' : 'false')) === 'true';
  const senderName =
    sanitizeLine(process.env.SMTP_FROM_NAME || DEFAULT_SENDER_NAME, 80).replaceAll('"', '') ||
    DEFAULT_SENDER_NAME;
  const recipients = (process.env.ADMIN_NOTIFY_EMAIL || DEFAULT_ADMIN_RECIPIENTS)
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));

  return { host, port, secure, user, pass, senderName, recipients };
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const smtp = getSmtpConfig();
    res.json({
      ok: true,
      smtpConfigured: Boolean(smtp.user && smtp.pass && smtp.recipients.length > 0),
      senderName: smtp.senderName,
    });
  });

  app.post('/api/notify-admin', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({ ok: false, emailed: false, reason: 'rate_limited' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const eventType = body.eventType as NotifyEventType;
    if (!ALLOWED_EVENTS.has(eventType)) {
      res.status(400).json({ ok: false, emailed: false, reason: 'invalid_event_type' });
      return;
    }

    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (AUTH_REQUIRED_EVENTS.has(eventType)) {
      if (!bearerToken || !firebaseProjectId) {
        res.status(401).json({ ok: false, emailed: false, reason: 'auth_required' });
        return;
      }
      try {
        await getAuth().verifyIdToken(bearerToken);
      } catch {
        res.status(401).json({ ok: false, emailed: false, reason: 'invalid_token' });
        return;
      }
    } else if (bearerToken && firebaseProjectId) {
      try {
        await getAuth().verifyIdToken(bearerToken);
      } catch {
        // Guest registration / live desk fallback proceeds with rate limiting
      }
    }

    const actorName = sanitizeLine(body.actorName, 100) || 'Visitor / Client';
    const actorEmail = sanitizeLine(body.actorEmail, 120) || 'Not provided';
    const actorPhone = sanitizeLine(body.actorPhone, 25) || 'Not provided';
    const summary = sanitizeLine(body.summary, 300) || EVENT_TITLES[eventType];

    const rawDetails =
      body.details && typeof body.details === 'object' && !Array.isArray(body.details)
        ? (body.details as Record<string, unknown>)
        : {};

    const detailEntries: [string, string][] = Object.entries(rawDetails)
      .slice(0, 15)
      .map(([k, v]): [string, string] => [
        sanitizeLine(k, 60),
        sanitizeBlock(String(v ?? ''), 800),
      ])
      .filter(([k, v]) => k.length > 0 && v.length > 0);

    const smtp = getSmtpConfig();
    if (!smtp.user || !smtp.pass || smtp.recipients.length === 0) {
      res.json({
        ok: true,
        emailed: false,
        reason: 'smtp_not_configured',
      });
      return;
    }

    const subject = `[${smtp.senderName}] ${EVENT_TITLES[eventType]} — ${actorName}`;
    const textLines = [
      `Sender: ${smtp.senderName} (Kumar Raushan & Co.)`,
      `Event: ${EVENT_TITLES[eventType]}`,
      `Name: ${actorName}`,
      `Email: ${actorEmail}`,
      `Phone: ${actorPhone}`,
      `Summary: ${summary}`,
      '',
      ...detailEntries.map(([k, v]) => `${k}: ${v}`),
      '',
      `Timestamp (UTC): ${new Date().toISOString()}`,
    ];

    const htmlRows = [
      ['Sender', smtp.senderName],
      ['Event', EVENT_TITLES[eventType]],
      ['Name', actorName],
      ['Email', actorEmail],
      ['Phone', actorPhone],
      ['Summary', summary],
      ...detailEntries,
      ['Timestamp (UTC)', new Date().toISOString()],
    ]
      .map(
        ([label, val]) =>
          `<tr><td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:600;color:#0B192C;background:#f8fafc;width:190px;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:8px 12px;border:1px solid #e2e8f0;color:#334155;">${escapeHtml(val).replaceAll('\n', '<br/>')}</td></tr>`,
      )
      .join('');

    const htmlBody = `
      <div style="font-family:Arial,sans-serif;max-width:680px;margin:0 auto;color:#0f172a;">
        <div style="background:#0B192C;color:#ffffff;padding:20px 24px;border-radius:8px 8px 0 0;">
          <p style="margin:0;font-size:12px;color:#D9B44A;letter-spacing:0.06em;">${escapeHtml(smtp.senderName.toUpperCase())} · KUMAR RAUSHAN &amp; CO.</p>
          <h2 style="margin:6px 0 0;font-size:20px;">${escapeHtml(EVENT_TITLES[eventType])}</h2>
        </div>
        <div style="padding:20px 24px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;background:#ffffff;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;">${htmlRows}</table>
        </div>
      </div>
    `;

    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: {
          user: smtp.user,
          pass: smtp.pass,
        },
      });

      await transporter.sendMail({
        from: `"${smtp.senderName}" <${smtp.user}>`,
        to: smtp.recipients.join(', '),
        subject,
        text: textLines.join('\n'),
        html: htmlBody,
      });

      res.json({ ok: true, emailed: true });
    } catch (err) {
      console.error('SMTP email dispatch error:', err instanceof Error ? err.message : err);
      res.json({
        ok: true,
        emailed: false,
        reason: 'smtp_delivery_error',
      });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

void createServer();
