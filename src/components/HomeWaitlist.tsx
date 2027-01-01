'use client';

import { useState } from 'react';
import { trackWaitlistJoin } from '@/lib/analytics';
import { getAttribution } from '@/lib/attribution';
import { klaviyoIdentify } from '@/lib/klaviyo';
import { WAITLIST_PROMO } from '@/lib/waitlistOptions';
import { markWaitlistJoined, postWaitlist, waitlistError } from '@/lib/waitlistClient';

/**
 * Homepage waitlist band, below the products. Same signup as /next, email only.
 * Comes and goes with WAITLIST_PROMO. Ships to the browser, so it must not say
 * what the pieces are.
 */
export default function HomeWaitlist() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'joined'>('idle');
  const [error, setError] = useState('');

  if (!WAITLIST_PROMO) return null;

  async function join(e: React.FormEvent) {
    e.preventDefault();
    if (state === 'busy') return;
    setState('busy');
    setError('');
    const address = email.trim();
    try {
      await postWaitlist({ email: address, attribution: getAttribution() });
      klaviyoIdentify(address);
      trackWaitlistJoin();
      markWaitlistJoined();
      setState('joined');
    } catch (err) {
      setError(waitlistError(err));
      setState('idle');
    }
  }

  return (
    <section className="tl-wait" aria-labelledby="home-waitlist">
      <h2 id="home-waitlist" className="tl-display">see the next drop first.</h2>
      <div className="tl-wait-side">
        {state === 'joined' ? (
          <p className="tl-wait-lede" role="status">
            You’re on the waitlist. We’ll email you before anyone else sees it.
          </p>
        ) : (
          <>
            <p className="tl-wait-lede">
              Two new pieces are coming. Get on the waitlist to see them first and shop before everyone else.
            </p>
            <form className="tl-wait-form" onSubmit={join}>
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
              <button className="tl-btn tl-btn-light" type="submit" disabled={state === 'busy'}>
                {state === 'busy' ? 'one sec…' : 'join the waitlist'}
              </button>
            </form>
            {error && <p className="tl-wait-err" role="alert">{error}</p>}
            <p className="tl-wait-note">
              We’ll email you about the drop and other Tualmi news. Unsubscribe anytime.{' '}
              <a href="/footer-pages/privacy">Privacy policy</a>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
