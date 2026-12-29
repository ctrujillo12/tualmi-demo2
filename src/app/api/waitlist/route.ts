import { NextRequest, NextResponse } from 'next/server';
import { klaviyoPrivateKey } from '@/lib/klaviyoKey';
import { getOrCreateReferralCode } from '@/lib/referrals';
import { backupSignup, markSignup } from '@/lib/signupBackup';
import { FRIENDS_FOR_EARLY } from '@/lib/waitlistOptions';
import {
  WAITLIST_ANSWERS_SOURCE, WAITLIST_SOURCE,
  cleanAnswers, fireEvent, isOnWaitlist, setProperties, subscribeToList, toE164, waitlistReferrer,
} from '@/lib/waitlist';

/**
 * Next-drop waitlist signups, from /next.
 *
 * Deliberately NOT /api/subscribe: that one joins the Trailblazing Club, which
 * sends the 10% welcome email. This list is for people waiting on the drop.
 *
 *   { email, attribution, ref }         join
 *   { email, phone, smsConsent: true }  add a phone number after joining
 *   { email, answers }                  save the optional questions
 *
 * KLAVIYO_WAITLIST_LIST_ID (Vercel env var) is the waitlist's own Klaviyo list.
 * Until it is set, joins fall back to KLAVIYO_LIST_ID so nobody is lost, but
 * those people also get the club's welcome email.
 *
 * In Klaviyo:
 *   event   "Waitlist Joined"     on the person who joined; trigger the welcome flow
 *   event   "Waitlist Referral"   on the person whose friend joined
 *   props   waitlist_link, waitlist_friends, waitlist_early ('yes' at 3 friends),
 *           waitlist_top_size, waitlist_bottom_size, waitlist_color, waitlist_gripes
 */

const ATTRIBUTION_KEYS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'referrer', 'landing_page',
];

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase().slice(0, 200) : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'please enter a valid email.' }, { status: 400 });
  }
  const apiKey = klaviyoPrivateKey();

  // ── Optional questions, answered after joining ─────────────────────────
  if (body?.answers !== undefined) {
    const answers = cleanAnswers(body.answers);
    if (Object.keys(answers).length === 0) return NextResponse.json({ success: true });

    const id = await backupSignup({
      email, first_name: null, phone: null, sms_consent: false,
      source: WAITLIST_ANSWERS_SOURCE, event_id: null, ref: null, attribution: { answers },
    });
    const saved = apiKey
      ? await setProperties(apiKey, email, {
          ...(answers.topSize ? { waitlist_top_size: answers.topSize } : {}),
          ...(answers.bottomSize ? { waitlist_bottom_size: answers.bottomSize } : {}),
          ...(answers.color ? { waitlist_color: answers.color } : {}),
          ...(answers.gripes ? { waitlist_gripes: answers.gripes } : {}),
        })
      : false;
    await markSignup(id, saved ? 'ok' : apiKey ? 'failed' : 'not_configured');
    if (!id && !saved) {
      return NextResponse.json({ error: 'that didn’t save. please try again.' }, { status: 502 });
    }
    return NextResponse.json({ success: true });
  }

  // ── Join, or add a phone number ────────────────────────────────────────
  // A number is only used when she ticked the consent box (TCPA).
  const phone = body?.smsConsent === true ? toE164(body.phone) : null;
  if (body?.smsConsent === true && !phone) {
    return NextResponse.json({ error: 'please enter a valid 10-digit phone number.' }, { status: 400 });
  }

  const attribution: Record<string, string> = {};
  if (body?.attribution && typeof body.attribution === 'object') {
    for (const key of ATTRIBUTION_KEYS) {
      const value = (body.attribution as Record<string, unknown>)[key];
      if (typeof value === 'string' && value) attribution[key] = value.slice(0, 200);
    }
  }
  const ref = typeof body?.ref === 'string' ? body.ref.trim().toUpperCase().slice(0, 12) || null : null;

  // Read BEFORE the backup row is written, or everyone looks like a repeat.
  const alreadyJoined = await isOnWaitlist(email);

  const backupId = await backupSignup({
    email, first_name: null, phone, sms_consent: Boolean(phone),
    source: WAITLIST_SOURCE, event_id: null, ref,
    attribution: Object.keys(attribution).length ? attribution : null,
  });

  const listId = process.env.KLAVIYO_WAITLIST_LIST_ID || process.env.KLAVIYO_LIST_ID;
  let joined = false;
  if (!apiKey || !listId) {
    console.error('[waitlist] Klaviyo key or list id missing. Signup:', email);
    await markSignup(backupId, 'not_configured', 'Klaviyo key or list id missing');
  } else {
    if (!process.env.KLAVIYO_WAITLIST_LIST_ID) {
      console.warn('[waitlist] KLAVIYO_WAITLIST_LIST_ID not set; using the main list.');
    }
    try {
      const res = await subscribeToList(apiKey, listId, email, phone);
      joined = res.ok;
      const detail = res.ok ? undefined : `${res.status}: ${(await res.text()).slice(0, 400)}`;
      if (detail) console.error('[waitlist] Klaviyo rejected', email, detail);
      await markSignup(backupId, res.ok ? 'ok' : 'failed', detail);
    } catch (err) {
      console.error('[waitlist] Klaviyo threw:', err);
      await markSignup(backupId, 'failed', String(err).slice(0, 400));
    }
  }

  // Saved in neither place: say so rather than show a success screen.
  if (!joined && !backupId) {
    return NextResponse.json({ error: 'something went wrong. please try again.' }, { status: 502 });
  }

  // Her own link. Null if Supabase is down, and the page copes with that.
  const code = await getOrCreateReferralCode(email);

  if (joined && apiKey) {
    await setProperties(apiKey, email, {
      ...attribution,
      waitlist: 'yes',
      ...(code ? { waitlist_link: `https://www.tualmi.com/next?ref=${code}` } : {}),
    });
    if (!alreadyJoined) {
      await fireEvent(apiKey, 'Waitlist Joined', email, { ...attribution });

      // Counted after the backup row exists, so this friend is included.
      const referrer = ref && ref !== code ? await waitlistReferrer(ref) : null;
      if (referrer && referrer.friends > 0) {
        const early = referrer.friends >= FRIENDS_FOR_EARLY;
        await setProperties(apiKey, referrer.email, {
          waitlist_friends: referrer.friends,
          ...(early ? { waitlist_early: 'yes' } : {}),
        });
        await fireEvent(apiKey, 'Waitlist Referral', referrer.email, {
          friends_joined: referrer.friends,
          friends_needed: Math.max(0, FRIENDS_FOR_EARLY - referrer.friends),
          early_access: early,
        });
      }
    }
  }

  return NextResponse.json({ success: true, code });
}
