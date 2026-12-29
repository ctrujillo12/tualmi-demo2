'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { formatUSPhone, SmsConsentText } from '@/components/PhoneOptIn';
import { trackWaitlistJoin } from '@/lib/analytics';
import { getAttribution } from '@/lib/attribution';
import { klaviyoIdentify } from '@/lib/klaviyo';
import { getReferralCode } from '@/lib/referralClient';
import {
  COLORS, FRIENDS_FOR_EARLY, GRIPES, SIZES, type Option, type WaitlistAnswers,
} from '@/lib/waitlistOptions';

/**
 * /next: the waitlist for the next drop.
 *
 * Laid out like other brands' waitlists: one photo, one headline, one sentence,
 * one field, one button. No perk list. Then one ask per screen:
 *   1. email          she's on the list as soon as this sends
 *   2. phone          optional, skippable
 *   3. share + a few optional questions
 *
 * This file ships to the browser, so it must not say what the pieces are.
 */

const PAGE_URL = 'https://www.tualmi.com/next';
const SHARE_TEXT = 'tualmi is making something new and the list sees it first. join with my link:';

async function post(body: Record<string, unknown>) {
  const res = await fetch('/api/waitlist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'something went wrong. please try again.');
  return data as { code?: string | null };
}

const message = (err: unknown) =>
  err instanceof Error && err.message !== 'Failed to fetch'
    ? err.message
    : 'something went wrong. please try again.';

export default function NextDropPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [joined, setJoined] = useState<{ email: string; code: string | null } | null>(null);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const address = email.trim();
    try {
      const { code } = await post({ email: address, attribution: getAttribution(), ref: getReferralCode() });
      klaviyoIdentify(address);
      trackWaitlistJoin();
      setJoined({ email: address, code: code ?? null });
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={joined ? 'next next-joined' : 'next'}>
      <div className="next-photo">
        <div className="next-photo-fix">
          <Image
            src="/images-2/next/lookout.jpg"
            alt="Two friends from behind, looking up at mountains wrapped in clouds"
            fill
            priority
            quality={85}
            sizes="(min-width: 900px) 50vw, 100vw"
            className="next-photo-img"
          />
        </div>
      </div>

      <div className="next-panel">
        <div className="next-inner">
          {joined ? (
            <Joined email={joined.email} code={joined.code} />
          ) : (
            <>
              <h1 className="tl-display">something&nbsp;new is&nbsp;coming.</h1>
              <p className="next-lede">
                Two new pieces are on the way. Join the waitlist to see them first, vote on the
                details, and shop before everyone else.
              </p>
              <form className="next-form" onSubmit={join}>
                <input
                  className="next-field"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  required
                  placeholder="your email"
                  aria-label="Your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <button className="next-send" type="submit" disabled={busy}>
                  {busy ? 'one sec…' : 'join the waitlist'}
                </button>
                {error && <p className="next-err" role="alert">{error}</p>}
              </form>
              <p className="next-note">
                We’ll email you about the drop and other Tualmi news. Unsubscribe anytime.{' '}
                <a href="/footer-pages/privacy">Privacy policy</a>
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

// ─── After joining ────────────────────────────────────────────────────────────

function Joined({ email, code }: { email: string; code: string | null }) {
  const [step, setStep] = useState<'phone' | 'share'>('phone');
  const [texts, setTexts] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  // Each step replaces the last, so start it from the top and move focus to its
  // heading. Without this, phones stay scrolled past it and screen readers say
  // nothing.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  if (step === 'phone') {
    return (
      <>
        <h1 className="tl-display" ref={heading} tabIndex={-1}>you’re on the list.</h1>
        <p className="next-lede">Want a text the minute you can shop? Emails get buried.</p>
        <PhoneStep email={email} onDone={(joinedSms) => { setTexts(joinedSms); setStep('share'); }} />
      </>
    );
  }

  return (
    <>
      <h1 className="tl-display" ref={heading} tabIndex={-1}>{code ? 'want in a day early?' : 'that’s it, you’re in.'}</h1>
      <Share code={code} texts={texts} />
      <Questions email={email} />
    </>
  );
}

/** Her email is already saved, so skipping this is a real option, not a hidden one. */
function PhoneStep({ email, onDone }: { email: string; onDone: (joinedSms: boolean) => void }) {
  const [phone, setPhone] = useState('');
  // TCPA: consent has to be her own tick. Never pre-check this.
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (phone.replace(/\D/g, '').length !== 10) return setError('please enter a 10-digit phone number.');
    if (!consent) return setError('tick the box so we’re allowed to text you.');
    setBusy(true);
    setError('');
    try {
      await post({ email, phone, smsConsent: true, attribution: getAttribution(), ref: getReferralCode() });
      onDone(true);
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }

  return (
    <form className="next-form" onSubmit={submit} noValidate>
      <input
        className="next-field"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        enterKeyHint="go"
        placeholder="(555) 123-4567"
        aria-label="Phone number"
        value={phone}
        onChange={(e) => setPhone(formatUSPhone(e.target.value))}
      />
      <label className="next-consent">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span><SmsConsentText /></span>
      </label>
      {error && <p className="next-err" role="alert">{error}</p>}
      <button className="next-send" type="submit" disabled={busy}>{busy ? 'one sec…' : 'text me'}</button>
      <button className="next-skip" type="button" onClick={() => onDone(false)}>no thanks, email is fine</button>
    </form>
  );
}

function Share({ code, texts }: { code: string | null; texts: boolean }) {
  const link = code ? `${PAGE_URL}?ref=${code}` : PAGE_URL;
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => { setCanShare(typeof navigator.share === 'function'); }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* clipboard blocked: the link itself is selectable */
    }
  }

  return (
    <>
      <p className="next-lede">
        {/* No code means the referral store was down. Don't promise a reward we can't count. */}
        {code
          ? `Get ${FRIENDS_FOR_EARLY} friends to join with your link and you’ll shop a day before the rest of the list.`
          : `We’ll ${texts ? 'text' : 'email'} you before anyone else sees it. Know someone who’d want in? Send them this.`}
      </p>
      <p className="next-linkbox">{link.replace('https://www.', '')}</p>
      <div className="next-actions">
        <button type="button" className="next-send" onClick={copy} aria-live="polite">
          {copied ? 'copied' : 'copy link'}
        </button>
        {canShare ? (
          <button
            type="button"
            className="next-send next-send-line"
            onClick={() => { navigator.share({ text: SHARE_TEXT, url: link }).catch(() => { /* dismissed */ }); }}
          >
            share
          </button>
        ) : (
          <a className="next-send next-send-line" href={`sms:?&body=${encodeURIComponent(`${SHARE_TEXT} ${link}`)}`}>
            text it
          </a>
        )}
      </div>
    </>
  );
}

function Questions({ email }: { email: string }) {
  const [answers, setAnswers] = useState<WaitlistAnswers>({});
  const [state, setState] = useState<'idle' | 'busy' | 'saved'>('idle');
  const [error, setError] = useState('');

  const one = (key: 'topSize' | 'bottomSize' | 'color') => (id: string) =>
    setAnswers((a) => ({ ...a, [key]: a[key] === id ? undefined : id }));
  const toggleGripe = (id: string) =>
    setAnswers((a) => {
      const now = a.gripes ?? [];
      return { ...a, gripes: now.includes(id) ? now.filter((g) => g !== id) : [...now, id] };
    });

  const answered = Boolean(answers.topSize || answers.bottomSize || answers.color || answers.gripes?.length);

  async function save() {
    if (!answered || state === 'busy') return;
    setState('busy');
    setError('');
    try {
      await post({ email, answers });
      setState('saved');
    } catch (err) {
      setError(message(err));
      setState('idle');
    }
  }

  if (state === 'saved') {
    return (
      <div className="next-block" role="status">
        <h2 className="tl-h2">thank you, that helps.</h2>
        <p className="next-lede" style={{ margin: '10px 0 0' }}>Watch your inbox for the first vote.</p>
      </div>
    );
  }

  return (
    <div className="next-block">
      <h2 className="tl-h2">help us get it right</h2>
      <Pills legend="what bugs you most about outdoor clothes?" options={GRIPES} on={(id) => Boolean(answers.gripes?.includes(id))} pick={toggleGripe} />
      <Pills legend="which colors would you wear most?" options={COLORS} on={(id) => answers.color === id} pick={one('color')} />
      <Pills legend="your size in tops" options={SIZES} on={(id) => answers.topSize === id} pick={one('topSize')} />
      <Pills legend="your size in bottoms" options={SIZES} on={(id) => answers.bottomSize === id} pick={one('bottomSize')} />
      <button type="button" className="next-send" style={{ marginTop: 22, width: '100%' }} disabled={!answered || state === 'busy'} onClick={save}>
        {state === 'busy' ? 'saving…' : 'send my answers'}
      </button>
      {error && <p className="next-err" role="alert" style={{ marginTop: 10 }}>{error}</p>}
    </div>
  );
}

function Pills({ legend, options, on, pick }: {
  legend: string; options: Option[]; on: (id: string) => boolean; pick: (id: string) => void;
}) {
  return (
    <fieldset className="next-q">
      <legend>{legend}</legend>
      <div className={options === SIZES ? 'next-pills-row' : 'next-pills'}>
        {options.map((o) => (
          <button key={o.id} type="button" className="next-pill" aria-pressed={on(o.id)} onClick={() => pick(o.id)}>
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
