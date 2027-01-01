'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import PhoneOptIn, { PHONE_THEMES } from './PhoneOptIn';
import { getAttribution } from '@/lib/attribution';
import { klaviyoIdentify } from '@/lib/klaviyo';
import { getReferralCode } from '@/lib/referralClient';
import { WELCOME_CODE, saveWelcomeCode } from '@/lib/discount';
import { trackWaitlistJoin } from '@/lib/analytics';
import { WAITLIST_PROMO } from '@/lib/waitlistOptions';
import { hasJoinedWaitlist, markWaitlistJoined, postWaitlist, waitlistError } from '@/lib/waitlistClient';

const STORAGE_KEY = 'tualmi_welcome_shown';

/**
 * Storage access, guarded. Browsers that block site data throw on ANY touch of
 * localStorage, and this component sits in the root layout, so one unguarded
 * read replaced every page with "Application error". Blocked storage now just
 * means the popup can show again on the next full page load.
 */
function wasShown(): boolean {
  try { return !!localStorage.getItem(STORAGE_KEY); } catch { return false; }
}
function markShown(): void {
  try { localStorage.setItem(STORAGE_KEY, '1'); } catch { /* storage blocked */ }
}

// Landing-page design tokens — the same set PolicyPage and /invite use.
/**
 * Fired by the header strip / hero links to open this popup on demand.
 * (Name kept from the Black Friday early-access push so those callers still work.)
 */
export const OPEN_EARLY_ACCESS_EVENT = 'tualmi:open-early-access';

const sans    = 'var(--font-montserrat), system-ui, sans-serif';
const maroon  = '#34402B';
const blushBg = '#FAF6EC';
const soft    = '#6F6B54';
const rule    = '#E6DFCC';

/**
 * Trail mail (newsletter) prompt, shown once per browser. Promises 10% off and
 * news, nothing else: early access belongs to the waitlist, which is offered as
 * a one-tap second step once the email is in.
 *
 * Timing: 3s after load on mobile (or on first real scroll, whichever comes
 * first), 1.2s on desktop. Marked as seen the moment it appears, so it never
 * nags. Skipped on pages where it would be counterproductive.
 */
export default function WelcomePopup() {
  const [visible, setVisible]   = useState(false);
  const [email, setEmail]       = useState('');
  const [status, setStatus]     = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errMsg, setErrMsg]     = useState('');
  // Phone ask lives on the success screen — the email is already captured by
  // then, so it can never cost us the email conversion.
  const [smsStage, setSmsStage] = useState<'ask' | 'done'>('ask');
  // One-tap waitlist step. 'hidden' when there's no drop to wait for, or this
  // browser already joined.
  const [waitlist, setWaitlist] = useState<'hidden' | 'ask' | 'busy' | 'joined'>('hidden');
  const [waitErr, setWaitErr]   = useState('');
  const firedRef                = useRef(false);

  useEffect(() => {
    const open = () => { firedRef.current = true; setVisible(true); };
    window.addEventListener(OPEN_EARLY_ACCESS_EVENT, open);
    return () => window.removeEventListener(OPEN_EARLY_ACCESS_EVENT, open);
  }, []);
  const pathname                = usePathname();

  /** /invite and /next are already signup pages; interrupting checkout costs more than an email. */
  const SUPPRESSED = ['/trail-club', '/invite', '/next', '/cart', '/discount'];

  useEffect(() => {
    if (SUPPRESSED.some((p) => pathname?.startsWith(p))) return;
    if (wasShown()) return;

    const show = () => {
      if (firedRef.current) return;
      firedRef.current = true;
      markShown();
      setVisible(true);
    };

    const isMobile = window.innerWidth < 768;
    const timer = setTimeout(show, isMobile ? 3000 : 1200);
    const onScroll = () => { if (window.scrollY > 80) show(); };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const dismiss = () => {
    markShown();
    setVisible(false);
  };

  const validEmail = email.includes('@');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validEmail) return;
    setStatus('loading');
    setErrMsg('');
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          source: 'welcome-popup',
          attribution: getAttribution(), ref: getReferralCode() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'something went wrong');
      setWaitlist(WAITLIST_PROMO && !hasJoinedWaitlist() ? 'ask' : 'hidden');
      setStatus('success');
      // Pre-apply the 10% so the offer is real the moment they keep shopping,
      // instead of a code they have to go dig out of an email. Skipped if a
      // creator code is already live this session — see saveWelcomeCode().
      saveWelcomeCode();
      // Bind this browser to the profile so Klaviyo can attribute onsite
      // browse events to a real inbox. Without it, every Viewed Product after
      // a signup still lands on an anonymous cookie and can't trigger a
      // browse-abandon email.
      klaviyoIdentify(email);
      markShown();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'something went wrong');
      setStatus('error');
    }
  };

  async function joinWaitlist() {
    if (waitlist === 'busy') return;
    setWaitlist('busy');
    setWaitErr('');
    try {
      // onTrailMail: she just joined the newsletter, so she still gets its welcome email.
      await postWaitlist({ email: email.trim(), attribution: getAttribution(), onTrailMail: true });
      trackWaitlistJoin();
      markWaitlistJoined();
      setWaitlist('joined');
    } catch (err) {
      setWaitErr(waitlistError(err));
      setWaitlist('ask');
    }
  }
  const asking = waitlist === 'ask' || waitlist === 'busy';

  if (!visible) return null;

  const eyebrow: React.CSSProperties = {
    fontFamily: sans, fontWeight: 700, fontSize: '12px',
    letterSpacing: '0.14em', color: soft, margin: '0 0 14px',
    textTransform: 'lowercase',
  };

  const bodyText: React.CSSProperties = {
    fontFamily: sans, fontSize: '14px', fontWeight: 500,
    color: soft, lineHeight: 1.8, margin: 0,
  };

  /** The code, big enough to read and copy off the screen. */
  const codeChip: React.CSSProperties = {
    fontFamily: sans, fontWeight: 700, fontSize: '17px',
    letterSpacing: '0.12em', color: maroon,
    backgroundColor: 'white', border: `1.5px dashed ${maroon}`,
    borderRadius: '12px', padding: '12px 16px', textAlign: 'center',
  };

  const heading: React.CSSProperties = {
    fontFamily: sans, fontWeight: 700,
    fontSize: 'clamp(24px, 4.4vw, 32px)',
    letterSpacing: '-0.03em', lineHeight: 1.15,
    color: maroon, margin: '0 0 20px', textTransform: 'lowercase',
  };

  return (
    <div
      onClick={dismiss}
      style={{
        position: 'fixed', inset: 0,
        backgroundColor: 'rgba(60,26,38,0.45)',
        zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '20px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: blushBg,
          maxWidth: '440px', width: '100%',
          borderRadius: '18px',
          padding: 'clamp(30px, 6vw, 44px) clamp(24px, 5vw, 40px)',
          position: 'relative',
          boxShadow: '0 24px 64px rgba(90,30,50,0.24)',
          maxHeight: '90vh', overflowY: 'auto',
        }}
      >
        <button
          onClick={dismiss}
          aria-label="Close"
          style={{
            position: 'absolute', top: '12px', right: '14px',
            width: '34px', height: '34px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'none', border: 'none', cursor: 'pointer',
            fontFamily: sans, fontSize: '20px', color: soft, lineHeight: 1,
          }}
        >
          ×
        </button>

        {status === 'success' ? (
          <div>
            <p style={eyebrow}>welcome to trail mail</p>
            <h2 style={{ ...heading, margin: '0 0 14px' }}>you&apos;re in ✦</h2>
            <p style={{ ...bodyText, margin: '0 0 14px' }}>
              here&apos;s 10% off your first order, already applied at checkout.
            </p>
            <div style={codeChip}>{WELCOME_CODE}</div>
            <p style={{ ...bodyText, fontSize: '12px', margin: '12px 0 0' }}>
              save the code if you&apos;ll be back on another device.
            </p>

            {asking ? (
              <div style={{ marginTop: '24px', paddingTop: '22px', borderTop: `1px solid ${rule}` }}>
                <p style={{ ...bodyText, fontSize: '15px', fontWeight: 700, color: maroon, lineHeight: 1.5, margin: '0 0 14px' }}>
                  want first dibs on our next drop too?
                </p>
                <button
                  onClick={joinWaitlist}
                  disabled={waitlist === 'busy'}
                  style={{
                    display: 'block', width: '100%',
                    backgroundColor: maroon, color: 'white',
                    fontFamily: sans, fontSize: '14px', fontWeight: 700,
                    textTransform: 'lowercase',
                    border: 'none', borderRadius: '100px',
                    padding: '14px', cursor: 'pointer',
                    opacity: waitlist === 'busy' ? 0.6 : 1,
                  }}
                >
                  {waitlist === 'busy' ? 'one sec…' : 'add me to the waitlist too'}
                </button>
                {waitErr && (
                  <p role="alert" style={{ fontFamily: sans, fontSize: '12px', fontWeight: 500, color: '#B85C49', margin: '10px 0 0' }}>
                    {waitErr}
                  </p>
                )}
              </div>
            ) : waitlist === 'joined' ? (
              <p role="status" style={{ ...bodyText, fontWeight: 700, color: maroon, marginTop: '24px', paddingTop: '22px', borderTop: `1px solid ${rule}` }}>
                you&apos;re on the waitlist ✦ we&apos;ll email you before anyone else sees it.
              </p>
            ) : null}

            {!asking && smsStage === 'ask' ? (
              <div style={{ marginTop: '24px', paddingTop: '22px', borderTop: `1px solid ${rule}` }}>
                <PhoneOptIn
                  email={email}
                  source="welcome-popup"
                  theme={PHONE_THEMES.blush}
                  onDone={() => setSmsStage('done')}
                />
              </div>
            ) : null}

            <button
              onClick={dismiss}
              style={{
                marginTop: asking ? '10px' : '26px', display: 'block', width: '100%',
                // Steps back to an outline while the waitlist button is the main one.
                backgroundColor: asking ? 'transparent' : maroon, color: asking ? maroon : 'white',
                fontFamily: sans, fontSize: '14px', fontWeight: 700,
                textTransform: 'lowercase',
                border: asking ? `1.5px solid ${maroon}` : 'none', borderRadius: '100px',
                padding: '14px', cursor: 'pointer',
              }}
            >
              keep shopping
            </button>
          </div>
        ) : (
          <>
            <p style={eyebrow}>trail mail</p>
            <h2 style={heading}>get 10% off your first order when you sign up.</h2>

            <ul
              style={{
                listStyle: 'none', padding: 0, margin: '0 0 24px',
                display: 'flex', flexDirection: 'column', gap: '9px',
              }}
            >
              {[
                '10% off, the second you join',
                'news on drops, restocks and hikes',
                'behind-the-scenes sneak peeks',
              ].map((perk) => (
                <li
                  key={perk}
                  style={{
                    display: 'flex', alignItems: 'flex-start', gap: '10px',
                    fontFamily: sans, fontSize: '14px', fontWeight: 500,
                    color: soft, lineHeight: 1.7,
                  }}
                >
                  <span style={{ color: maroon, flexShrink: 0 }}>✦</span>
                  {perk}
                </li>
              ))}
            </ul>

            <form onSubmit={handleSubmit}>
              <div
                style={{
                  display: 'flex', alignItems: 'center',
                  border: `1.5px solid ${maroon}`, borderRadius: '100px',
                  overflow: 'hidden', backgroundColor: 'white',
                }}
              >
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{
                    flex: 1, minWidth: 0,
                    padding: '13px 20px',
                    border: 'none', outline: 'none', background: 'transparent',
                    fontFamily: sans, fontSize: '14px', fontWeight: 500, color: maroon,
                  }}
                />
                <button
                  type="submit"
                  disabled={status === 'loading' || !validEmail}
                  style={{
                    padding: '10px 20px', margin: '4px',
                    backgroundColor: maroon, color: 'white',
                    border: 'none', borderRadius: '100px',
                    fontFamily: sans, fontSize: '13px', fontWeight: 700,
                    textTransform: 'lowercase', whiteSpace: 'nowrap',
                    cursor: validEmail ? 'pointer' : 'default',
                    opacity: validEmail && status !== 'loading' ? 1 : 0.45,
                    transition: 'opacity 0.2s',
                  }}
                >
                  {status === 'loading' ? '…' : 'join'}
                </button>
              </div>

              {status === 'error' && (
                <p style={{ fontFamily: sans, fontSize: '12px', fontWeight: 500, color: '#B85C49', margin: '10px 0 0' }}>
                  {errMsg}
                </p>
              )}

              <p style={{ fontFamily: sans, fontSize: '11px', fontWeight: 500, color: soft, margin: '12px 0 0', lineHeight: 1.5 }}>
                no spam, ever. unsubscribe anytime.
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
