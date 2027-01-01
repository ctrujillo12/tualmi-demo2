import { NextRequest, NextResponse } from 'next/server';
import { klaviyoPrivateKey } from '@/lib/klaviyoKey';
import { backupSignup, markSignup } from '@/lib/signupBackup';
import {
  WAITLIST_ANSWERS_SOURCE, WAITLIST_SOURCE,
  cleanAnswers, fireEvent, isOnWaitlist, setProperties, subscribeToList, toE164,
} from '@/lib/waitlist';

/**
 * Next-drop waitlist signups, from /next.
 *
 * Everyone who joins goes on TWO Klaviyo lists: the waitlist, and the newsletter
 * ("trail mail", KLAVIYO_LIST_ID), because the form says we'll send other Tualmi
 * news too. Joining the newsletter normally triggers its welcome email, so they
 * are first tagged joined_via_waitlist, and that email skips anyone with the tag.
 * Without it they'd get two welcomes. Keep the tag before the list join.
 *
 *   { email, attribution }              join
 *   { email, onTrailMail: true }        join from the 10% popup. Already on the
 *                                       newsletter, and owed its welcome email,
 *                                       so no tag and no second list join.
 *   { email, phone, smsConsent: true }  join with a phone number too
 *   { email, answers }                  save the optional questions
 *
 * KLAVIYO_WAITLIST_LIST_ID (Vercel env var) is the waitlist's own Klaviyo list.
 * Until it is set, joins go to KLAVIYO_LIST_ID only, so nobody is lost.
 *
 * In Klaviyo:
 *   event   "Waitlist Joined"     on the person who joined; trigger the welcome flow
 *   props   waitlist, joined_via_waitlist, waitlist_top_size, waitlist_bottom_size, waitlist_gripes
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
          ...(answers.gripes ? { waitlist_gripes: answers.gripes } : {}),
        })
      : false;
    await markSignup(id, saved ? 'ok' : apiKey ? 'failed' : 'not_configured');
    if (!id && !saved) {
      return NextResponse.json({ error: 'that didn’t save. please try again.' }, { status: 502 });
    }
    return NextResponse.json({ success: true });
  }

  // ── Join, with or without a phone number ────────────────────────────────────────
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

  // Read BEFORE the backup row is written, or everyone looks like a repeat.
  const alreadyJoined = await isOnWaitlist(email);

  const backupId = await backupSignup({
    email, first_name: null, phone, sms_consent: Boolean(phone),
    source: WAITLIST_SOURCE, event_id: null, ref: null,
    attribution: Object.keys(attribution).length ? attribution : null,
  });

  const newsletterId = process.env.KLAVIYO_LIST_ID;
  const listId = process.env.KLAVIYO_WAITLIST_LIST_ID || newsletterId;
  const onTrailMail = body?.onTrailMail === true;
  let joined = false;
  let sms = false;
  if (!apiKey || !listId) {
    console.error('[waitlist] Klaviyo key or list id missing. Signup:', email);
    await markSignup(backupId, 'not_configured', 'Klaviyo key or list id missing');
  } else {
    if (!process.env.KLAVIYO_WAITLIST_LIST_ID) {
      console.warn('[waitlist] KLAVIYO_WAITLIST_LIST_ID not set; using the main list.');
    }
    try {
      if (!onTrailMail) await setProperties(apiKey, email, { joined_via_waitlist: 'yes' });
      // Email on its own first: Klaviyo rejects the whole signup over a number it
      // doesn't like, and the phone field is optional.
      const res = await subscribeToList(apiKey, listId, email, null);
      joined = res.ok;
      let detail = res.ok ? undefined : `${res.status}: ${(await res.text()).slice(0, 400)}`;
      if (res.ok && phone) {
        const text = await subscribeToList(apiKey, listId, email, phone);
        sms = text.ok;
        if (!text.ok) detail = `phone ${text.status}: ${(await text.text()).slice(0, 400)}`;
      }
      let newsletterOk = true;
      if (res.ok && !onTrailMail && newsletterId && newsletterId !== listId) {
        const news = await subscribeToList(apiKey, newsletterId, email, null);
        newsletterOk = news.ok;
        if (!news.ok) detail = `newsletter list ${news.status}: ${(await news.text()).slice(0, 400)}`;
      }
      if (detail) console.error('[waitlist] Klaviyo rejected', email, detail);
      await markSignup(backupId, res.ok && newsletterOk && (!phone || sms) ? 'ok' : 'failed', detail);
    } catch (err) {
      console.error('[waitlist] Klaviyo threw:', err);
      await markSignup(backupId, 'failed', String(err).slice(0, 400));
    }
  }

  // Saved in neither place: say so rather than show a success screen.
  if (!joined && !backupId) {
    return NextResponse.json({ error: 'something went wrong. please try again.' }, { status: 502 });
  }

  if (joined && apiKey) {
    await setProperties(apiKey, email, { ...attribution, waitlist: 'yes' });
    if (!alreadyJoined) await fireEvent(apiKey, 'Waitlist Joined', email, { ...attribution });
  }

  return NextResponse.json({ success: true, sms });
}
