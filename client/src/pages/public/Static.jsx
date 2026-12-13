import { useEffect, useState, useCallback } from 'react';
import { api } from '../../lib/api.js';
import { Mail, Compass } from 'lucide-react';
import { PricingCards } from '../../components/PricingCards.jsx';
import { Button, EmptyState } from '../../components/ui';
import { useAuth } from '../../context/AuthContext.jsx';

function Prose({ title, updated, children }) {
  return (
    <article className="mx-auto max-w-2xl px-5 py-16 animate-fade-up">
      <h1 className="text-4xl font-semibold">{title}</h1>
      {updated && <p className="mt-2 text-sm text-ink-400">Last updated {updated}</p>}
      <div className="mt-8 space-y-5 text-[16px] leading-relaxed text-ink-700 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink-900 [&_h2]:pt-4 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5">{children}</div>
    </article>
  );
}

export function Pricing() {
  const { user } = useAuth();
  return (
    <section className="mx-auto max-w-6xl px-5 py-16 sm:py-20 animate-fade-up">
      <div className="text-center max-w-xl mx-auto mb-12">
        <h1 className="text-4xl sm:text-5xl font-semibold">Simple, honest pricing.</h1>
        <p className="mt-3 text-lg text-ink-500">Start free with one pet. Upgrade when your household grows. Cancel anytime.</p>
      </div>
      <PricingCards
        ctaFree={<Button to={user ? '/app' : '/signup'} variant="secondary" className="w-full">{user ? 'Go to dashboard' : 'Start for free'}</Button>}
        ctaPlus={<Button to={user ? '/app/billing' : '/signup?plan=plus'} className="w-full">{user ? 'Upgrade to Plus' : 'Get PetPocket Plus'}</Button>}
      />
      <p className="mt-8 text-center text-sm text-ink-400">Prices include VAT where applicable. Billed monthly in euro.</p>
    </section>
  );
}

export const About = () => (
  <Prose title="About PetPocket">
    <p>PetPocket started with a simple problem: the details that keep a pet healthy were scattered across paper folders, phone notes, group chats and memory. Vaccination dates got missed. Sitters got long text messages. Partners asked, “Did anyone give her the tablet?”</p>
    <p>We built PetPocket to be the calm, organized home for all of it — profiles, reminders, documents and shared care — designed to feel effortless on a phone in the middle of a busy day.</p>
    <p>We believe pet information is personal. PetPocket is private by default, and you decide exactly who sees what.</p>
  </Prose>
);

export const Contact = () => (
  <Prose title="Contact">
    <p>We'd love to hear from you — questions, feedback or ideas.</p>
    <p className="flex items-center gap-2"><Mail className="size-5 text-sage-600" /><a href="mailto:hello@petpocket.app" className="link">hello@petpocket.app</a></p>
    <p>For privacy requests, write to <a href="mailto:privacy@petpocket.app" className="link">privacy@petpocket.app</a>. We aim to reply within two working days.</p>
  </Prose>
);

export const Privacy = () => (
  <Prose title="Privacy Policy" updated="13 December 2026">
    <p className="rounded-2xl bg-honey-50 text-honey-600 px-4 py-3 text-sm">Template policy for the PetPocket MVP. Have it reviewed by a qualified professional before launch.</p>
    <h2>What we collect</h2>
    <ul><li>Account details: name, email address and a securely hashed password.</li><li>Pet information you enter: profiles, care notes, contacts, reminders and documents.</li><li>Sharing data: who you invite and their permission level.</li><li>Billing status from our payment provider. We never store card numbers.</li></ul>
    <h2>How we use it</h2>
    <p>Only to provide PetPocket: showing your information to you and to people you share with, sending reminders and account emails, and processing subscriptions. We do not sell your data or use it for advertising.</p>
    <h2>Who can see your information</h2>
    <p>Only you, plus people you explicitly invite (for the specific pets and permission level you choose), and anyone with an active pet-sitter link you create (a read-only care summary only). Documents are visible only to you.</p>
    <h2>Storage and security</h2>
    <p>Data is stored in an access-controlled database. Uploaded files are stored privately and served only to authorized, signed-in users. Sessions use secure, HTTP-only cookies.</p>
    <h2>Your rights</h2>
    <p>You can access, correct and export your data from Settings, and permanently delete your account at any time. Contact privacy@petpocket.app for any other request.</p>
  </Prose>
);

export const Terms = () => (
  <Prose title="Terms of Service" updated="13 December 2026">
    <p className="rounded-2xl bg-honey-50 text-honey-600 px-4 py-3 text-sm">Template terms for the PetPocket MVP. Have them reviewed by a qualified professional before launch.</p>
    <h2>Using PetPocket</h2>
    <p>You must provide accurate account information and keep your password secure. You're responsible for the content you add and for who you share it with.</p>
    <h2>Not veterinary advice</h2>
    <p>PetPocket is an organizer. It does not provide medical advice. Always consult a qualified veterinarian about your pet's health.</p>
    <h2>Subscriptions</h2>
    <p>PetPocket Plus is billed monthly at €2.99. You can cancel at any time; you keep Plus until the end of the paid period. If you return to the Free plan, your existing data remains accessible.</p>
    <h2>Reminders</h2>
    <p>We do our best to deliver reminders on time, but delivery can't be guaranteed. Please don't rely on PetPocket as your only reminder for critical medication.</p>
    <h2>Ending your account</h2>
    <p>You can delete your account at any time from Settings. We may suspend accounts that abuse the service.</p>
  </Prose>
);

export function NotFound() {
  return (
    <div className="min-h-[60dvh] grid place-items-center px-5">
      <EmptyState icon={Compass} title="Page not found" action={<Button to="/">Go home</Button>}>The page you're looking for doesn't exist or has moved.</EmptyState>
    </div>
  );
}

export function DevOutbox() {
  const [data, setData] = useStateOutbox();
  return (
    <section className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="text-3xl font-semibold">Dev mail outbox</h1>
      <p className="mt-2 text-ink-500">Development only. No email server is configured, so emails PetPocket would send appear here instead. <button className="link" onClick={setData}>Refresh</button></p>
      <div className="mt-6 space-y-4">
        {!data ? <p className="text-ink-400">Loading…</p> : data.messages?.length === 0 ? <p className="text-ink-400">No messages yet.</p> : data.messages?.map((m, i) => (
          <div key={i} className="card p-5">
            <p className="text-sm text-ink-400">To {m.to} · {new Date(m.at).toLocaleString()}</p>
            <p className="font-semibold mt-1">{m.subject}</p>
            <pre className="mt-3 whitespace-pre-wrap font-sans text-sm text-ink-700">{linkify(m.text)}</pre>
          </div>
        ))}
        {data?.error && <p className="text-clay-600">{data.error}</p>}
      </div>
    </section>
  );
}

function useStateOutbox() {
  const [data, setData] = useState(null);
  const load = useCallback(() => api.get('/dev/outbox').then(setData).catch((e) => setData({ error: e.status === 404 ? 'The outbox is not available in production.' : e.message })), []);
  useEffect(() => { load(); }, [load]);
  return [data, load];
}
function linkify(text) {
  return text.split(/(https?:\/\/\S+)/g).map((part, i) => /^https?:\/\//.test(part) ? <a key={i} href={part.replace(/^https?:\/\/[^/]+/, '')} className="link break-all">{part}</a> : part);
}
