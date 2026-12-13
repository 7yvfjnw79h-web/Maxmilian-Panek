import { Router } from 'express';
import express from 'express';
import Stripe from 'stripe';
import { one, many, query } from '../db/pool.js';
import { ah, badRequest } from '../lib/errors.js';
import { planOf, limits } from '../lib/access.js';
import { config } from '../config.js';
import { logActivity } from '../lib/activity.js';

// Billing has two modes:
//  - "stripe": used only when STRIPE_SECRET_KEY, STRIPE_PRICE_ID and STRIPE_WEBHOOK_SECRET are set.
//    Plan changes are applied ONLY from verified Stripe webhooks — never from the browser.
//  - "demo": a clearly labelled mode for development. Nothing is charged and
//    history entries are marked as demo with €0.00. Off by default in production
//    (see ALLOW_DEMO_BILLING).
//  - "unavailable": production without Stripe. Upgrades are refused.
const stripe = config.stripe ? new Stripe(config.stripe.secretKey) : null;
export const billingMode = () => (stripe ? 'stripe' : config.allowDemoBilling ? 'demo' : 'unavailable');
const UNAVAILABLE = "Upgrades aren't available yet. Please check back soon.";

const r = Router();

async function getSub(userId) {
  return (await one('select * from subscriptions where user_id = $1', [userId]))
    ?? (await one('insert into subscriptions (user_id) values ($1) returning *', [userId]));
}

r.get('/', ah(async (req, res) => {
  const sub = await getSub(req.user.id);
  const plan = await planOf(req.user.id);
  const [{ pets }, { reminders }] = await Promise.all([
    one('select count(*)::int as pets from pets where owner_id = $1', [req.user.id]),
    one('select count(*)::int as reminders from reminders where owner_id = $1 and completed = false', [req.user.id]),
  ]);
  const history = await many('select id, description, amount_cents, currency, status, provider, created_at from billing_events where user_id = $1 order by created_at desc limit 50', [req.user.id]);
  res.json({
    mode: billingMode(),
    plan,
    subscription: {
      plan: sub.plan, status: sub.status, provider: sub.provider,
      currentPeriodEnd: sub.current_period_end, cancelAtPeriodEnd: sub.cancel_at_period_end,
    },
    usage: { pets, activeReminders: reminders },
    limits: { freePets: limits.freePets, freeActiveReminders: limits.freeActiveReminders },
    history: history.map((h) => ({ id: h.id, description: h.description, amountCents: h.amount_cents, currency: h.currency, status: h.status, provider: h.provider, createdAt: h.created_at })),
  });
}));

r.post('/checkout', ah(async (req, res) => {
  const sub = await getSub(req.user.id);
  if ((await planOf(req.user.id)) === 'plus' && !sub.cancel_at_period_end) throw badRequest('You already have PetPocket Plus.');

  if (stripe) {
    let customer = sub.billing_customer_id;
    if (!customer) {
      customer = (await stripe.customers.create({ email: req.user.email, name: req.user.name, metadata: { user_id: req.user.id } })).id;
      await query('update subscriptions set billing_customer_id = $1 where user_id = $2', [customer, req.user.id]);
    }
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer,
      client_reference_id: req.user.id,
      line_items: [{ price: config.stripe.priceId, quantity: 1 }],
      success_url: `${config.appUrl}/app/billing?checkout=success`,
      cancel_url: `${config.appUrl}/app/billing?checkout=canceled`,
      subscription_data: { metadata: { user_id: req.user.id } },
    });
    return res.json({ mode: 'stripe', url: session.url });
  }

  if (billingMode() === 'unavailable') return res.status(503).json({ error: UNAVAILABLE, code: 'billing_unavailable' });

  // Demo mode: no payment is taken.
  const end = new Date(); end.setMonth(end.getMonth() + 1);
  await query(
    `update subscriptions set plan = 'plus', status = 'active', provider = 'demo', current_period_end = $2, cancel_at_period_end = false, updated_at = now() where user_id = $1`,
    [req.user.id, end]
  );
  await query(`insert into billing_events (user_id, description, amount_cents, status, provider) values ($1, 'PetPocket Plus activated (demo mode — no charge)', 0, 'demo', 'demo')`, [req.user.id]);
  await logActivity(null, { userId: req.user.id, ownerId: req.user.id, type: 'plan_changed', description: 'Switched to PetPocket Plus (demo)' });
  res.json({ mode: 'demo', ok: true });
}));

r.post('/cancel', ah(async (req, res) => {
  const sub = await getSub(req.user.id);
  if (sub.plan !== 'plus') throw badRequest('You are on the Free plan.');
  if (stripe && sub.provider === 'stripe') {
    await stripe.subscriptions.update(sub.billing_provider_id, { cancel_at_period_end: true });
    // Local state follows the webhook; reflect intent right away for the UI.
    await query('update subscriptions set cancel_at_period_end = true, updated_at = now() where user_id = $1', [req.user.id]);
  } else {
    await query(`update subscriptions set cancel_at_period_end = true, status = 'canceled', updated_at = now() where user_id = $1`, [req.user.id]);
    await query(`insert into billing_events (user_id, description, amount_cents, status, provider) values ($1, 'Plus canceled — access continues until the period ends (demo)', 0, 'demo', 'demo')`, [req.user.id]);
  }
  res.json({ ok: true });
}));

r.post('/resume', ah(async (req, res) => {
  const sub = await getSub(req.user.id);
  if (!sub.cancel_at_period_end) throw badRequest('Your subscription is not scheduled to cancel.');
  if (stripe && sub.provider === 'stripe') {
    await stripe.subscriptions.update(sub.billing_provider_id, { cancel_at_period_end: false });
  }
  await query(`update subscriptions set cancel_at_period_end = false, status = 'active', updated_at = now() where user_id = $1`, [req.user.id]);
  res.json({ ok: true });
}));

// Demo only: end Plus immediately (handy for trying the Free plan limits).
r.post('/demo/downgrade', ah(async (req, res) => {
  if (billingMode() !== 'demo') throw badRequest('Only available in demo billing mode.');
  await query(`update subscriptions set plan = 'free', status = 'active', provider = 'none', current_period_end = null, cancel_at_period_end = false, updated_at = now() where user_id = $1`, [req.user.id]);
  await query(`insert into billing_events (user_id, description, amount_cents, status, provider) values ($1, 'Returned to Free plan (demo)', 0, 'demo', 'demo')`, [req.user.id]);
  res.json({ ok: true });
}));

r.post('/portal', ah(async (req, res) => {
  const sub = await getSub(req.user.id);
  if (!stripe || !sub.billing_customer_id) throw badRequest('Billing portal is not available.');
  const s = await stripe.billingPortal.sessions.create({ customer: sub.billing_customer_id, return_url: `${config.appUrl}/app/billing` });
  res.json({ url: s.url });
}));

export default r;

// ---------- Stripe webhook (raw body, signature verified) ----------
export const webhookRouter = Router();
webhookRouter.post('/', express.raw({ type: 'application/json' }), ah(async (req, res) => {
  if (!stripe) return res.status(404).end();
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.get('stripe-signature'), config.stripe.webhookSecret);
  } catch {
    return res.status(400).send('Invalid signature');
  }
  const obj = event.data.object;
  const syncSub = async (s) => {
    const userId = s.metadata?.user_id;
    if (!userId) return;
    const active = ['active', 'trialing'].includes(s.status);
    const status = active ? 'active' : s.status === 'past_due' ? 'past_due' : s.status === 'incomplete' ? 'incomplete' : 'canceled';
    const periodEnd = s.current_period_end ?? s.items?.data?.[0]?.current_period_end;
    await query(
      `update subscriptions set plan = $2, status = $3, provider = 'stripe', billing_provider_id = $4, billing_customer_id = $5,
         current_period_end = to_timestamp($6), cancel_at_period_end = $7, updated_at = now() where user_id = $1`,
      [userId, s.status === 'canceled' ? 'free' : 'plus', s.status === 'canceled' ? 'active' : status, s.id, s.customer, periodEnd || null, !!s.cancel_at_period_end]
    );
  };
  switch (event.type) {
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      await syncSub(obj);
      break;
    case 'invoice.paid':
    case 'invoice.payment_failed': {
      const sub = await one('select user_id from subscriptions where billing_customer_id = $1', [obj.customer]);
      if (sub) {
        await query(
          `insert into billing_events (user_id, description, amount_cents, currency, status, provider, provider_ref)
           values ($1,$2,$3,$4,$5,'stripe',$6) on conflict do nothing`,
          [sub.user_id, 'PetPocket Plus — monthly', event.type === 'invoice.paid' ? obj.amount_paid : obj.amount_due, obj.currency, event.type === 'invoice.paid' ? 'paid' : 'failed', obj.id]
        );
      }
      break;
    }
  }
  res.json({ received: true });
}));

export async function cancelProviderSubscription(userId) {
  if (!stripe) return;
  const sub = await one(`select billing_provider_id from subscriptions where user_id = $1 and provider = 'stripe' and plan = 'plus'`, [userId]);
  if (sub?.billing_provider_id) await stripe.subscriptions.cancel(sub.billing_provider_id);
}
