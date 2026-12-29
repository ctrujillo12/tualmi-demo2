'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { formatUSPhone, SmsConsentText } from '@/components/PhoneOptIn';
import { trackWaitlistJoin } from '@/lib/analytics';
import { getAttribution } from '@/lib/attribution';
import { klaviyoIdentify } from '@/lib/klaviyo';
import { GRIPES, SIZES, type Option, type WaitlistAnswers } from '@/lib/waitlistOptions';

/**
 * /next: the waitlist for the next drop.
 *
 * Laid out like other brands' waitlists: one photo, one headline, one sentence,
 * the form, one button. No perk list. Joining goes straight to a short survey.
 *
 * This file ships to the browser, so it must not say what the pieces are.
 */

async function post(body: Record<string, unknown>): Promise<{ sms?: boolean }> {
  const res = await fetch('/api/waitlist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'something went wrong. please try again.');
  return data;
}

const message = (err: unknown) =>
  err instanceof Error && err.message !== 'Failed to fetch'
    ? err.message
    : 'something went wrong. please try again.';

export default function NextDropPage() {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  // TCPA: consent has to be her own tick. Never pre-check this.
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [joined, setJoined] = useState<{ email: string; texts: boolean } | null>(null);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const digits = phone.replace(/\D/g, '');
    if (digits && !/^[2-9]\d{2}[2-9]\d{6}$/.test(digits)) {
      return setError('that phone number doesn’t look right. fix it or leave it blank.');
    }
    if (digits && !consent) {
      return setError('tick the box so we’re allowed to text you, or leave your number blank.');
    }
    setBusy(true);
    setError('');
    const address = email.trim();
    try {
      const { sms } = await post({
        email: address,
        attribution: getAttribution(),
        ...(digits ? { phone: digits, smsConsent: true } : {}),
      });
      klaviyoIdentify(address);
      trackWaitlistJoin();
      setJoined({ email: address, texts: Boolean(sms) });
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
            <Joined email={joined.email} texts={joined.texts} />
          ) : (
            <>
              <h1 className="tl-display">something&nbsp;new is&nbsp;coming.</h1>
              <p className="next-lede">
                Two new pieces are on the way. Join the waitlist to see them first and shop
                before everyone else.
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
                  enterKeyHint="next"
                  required
                  placeholder="your email"
                  aria-label="Your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <input
                  className="next-field"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  enterKeyHint="go"
                  placeholder="phone (optional)"
                  aria-label="Phone number, optional"
                  value={phone}
                  onChange={(e) => { setPhone(formatUSPhone(e.target.value)); setError(''); }}
                />
                {phone && (
                  <label className="next-consent">
                    <input type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); setError(''); }} />
                    <span><SmsConsentText /></span>
                  </label>
                )}
                {error && <p className="next-err" role="alert">{error}</p>}
                <button className="next-send" type="submit" disabled={busy}>
                  {busy ? 'one sec…' : 'join the waitlist'}
                </button>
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

function Joined({ email, texts }: { email: string; texts: boolean }) {
  const [answered, setAnswered] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  // Each screen replaces the last, so start it from the top and move focus to
  // its heading. Without this, phones stay scrolled past it and screen readers
  // say nothing.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [answered]);

  if (answered) {
    return (
      <>
        <h1 className="tl-display" ref={heading} tabIndex={-1}>thank you, that helps.</h1>
        <p className="next-lede">We’ll {texts ? 'text' : 'email'} you before anyone else sees it.</p>
      </>
    );
  }

  return (
    <>
      <h1 className="tl-display" ref={heading} tabIndex={-1}>you’re on the list.</h1>
      <p className="next-lede">We’re still making changes. Got a sec to help us get it right?</p>
      <Questions email={email} onDone={() => setAnswered(true)} />
    </>
  );
}

function Questions({ email, onDone }: { email: string; onDone: () => void }) {
  const [answers, setAnswers] = useState<WaitlistAnswers>({});
  const [state, setState] = useState<'idle' | 'busy'>('idle');
  const [error, setError] = useState('');

  const one = (key: 'topSize' | 'bottomSize') => (id: string) =>
    setAnswers((a) => ({ ...a, [key]: a[key] === id ? undefined : id }));
  const toggleGripe = (id: string) =>
    setAnswers((a) => {
      const now = a.gripes ?? [];
      return { ...a, gripes: now.includes(id) ? now.filter((g) => g !== id) : [...now, id] };
    });

  const answered = Boolean(answers.topSize || answers.bottomSize || answers.gripes?.length);

  async function save() {
    if (!answered || state === 'busy') return;
    setState('busy');
    setError('');
    try {
      await post({ email, answers });
      onDone();
    } catch (err) {
      setError(message(err));
      setState('idle');
    }
  }

  return (
    <div>
      <Pills legend="what bugs you about your outdoor clothes? pick any." options={GRIPES} on={(id) => Boolean(answers.gripes?.includes(id))} pick={toggleGripe} />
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
