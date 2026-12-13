import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { loadUser, requireAuth } from './lib/auth.js';
import { HttpError, forbidden } from './lib/errors.js';
import authRoutes from './routes/auth.js';
import petRoutes from './routes/pets.js';
import reminderRoutes from './routes/reminders.js';
import documentRoutes from './routes/documents.js';
import sharingRoutes from './routes/sharing.js';
import { sitterRouter, publicSitterRouter } from './routes/sitter.js';
import billingRoutes, { webhookRouter, billingMode } from './routes/billing.js';
import dashboardRoutes, { activityRouter, notificationsRouter } from './routes/dashboard.js';
import { getOutbox, mailMode } from './lib/mailer.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        frameSrc: ["'self'"],
        objectSrc: ["'self'"],
        connectSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        fontSrc: ["'self'", 'data:'],
        formAction: ["'self'", 'https://checkout.stripe.com'],
      },
    },
    crossOriginEmbedderPolicy: false,
    frameguard: { action: 'sameorigin' },
  }));

  // Stripe needs the raw body, so mount the webhook before the JSON parser.
  app.use('/api/billing/webhook', webhookRouter);

  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());

  // CSRF defence: session cookies are SameSite=Lax, and state-changing API
  // requests coming from another site's page are rejected by Origin.
  const allowedOrigins = new Set([new URL(config.appUrl).origin]);
  app.use('/api', (req, _res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.get('origin');
    if (origin && !allowedOrigins.has(origin) && origin !== `${req.protocol}://${req.get('host')}`) return next(forbidden('Cross-site request blocked.'));
    next();
  });

  app.use('/api', loadUser);
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.get('/api/config', (_req, res) => res.json({ billingMode: billingMode(), mailMode: mailMode(), demoMode: config.demoMode, limits: config.limits }));
  app.use('/api/auth', authRoutes);
  app.use('/api/public/sitter', publicSitterRouter);

  app.use('/api/pets', requireAuth, petRoutes);
  app.use('/api/reminders', requireAuth, reminderRoutes);
  app.use('/api/documents', requireAuth, documentRoutes);
  app.use('/api/sharing', requireAuth, sharingRoutes);
  app.use('/api/sitter-shares', requireAuth, sitterRouter);
  app.use('/api/billing', requireAuth, billingRoutes);
  app.use('/api/dashboard', requireAuth, dashboardRoutes);
  app.use('/api/activity', requireAuth, activityRouter);
  app.use('/api/notifications', requireAuth, notificationsRouter);

  if (!config.isProd) {
    // Development helper: emails that would have been sent (no SMTP configured).
    app.get('/api/dev/outbox', (_req, res) => res.json({ mode: mailMode(), messages: getOutbox() }));
  }

  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Not found.')));

  // Serve the built frontend in production.
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message, fields: err.details, code: err.code });
    }
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large.' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
  });

  return app;
}
