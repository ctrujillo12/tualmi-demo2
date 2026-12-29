import { normalizeEmail, serviceClient } from './referrals';
import { COLORS, GRIPES, SIZES, type Option, type WaitlistAnswers } from './waitlistOptions';

/**
 * Server half of the next-drop waitlist. Used only by app/api/waitlist.
 *
 * Referrals here are separate from the 10%-off refer-a-friend programme in
 * lib/referrals.ts. They share the same personal code, but not the same count:
 *   - a friend counts when she is new to the WAITLIST, even if she is already
 *     in the Trailblazing Club
 *   - nobody gets a discount code; the reward is getting in a day early
 * The count is read from the public.signups backup table (source 'waitlist'),
 * so there is no migration to run.
 */

export const WAITLIST_SOURCE = 'waitlist';
export const WAITLIST_ANSWERS_SOURCE = 'waitlist-answers';

/** Same mapping as /api/subscribe: Klaviyo only accepts E.164. */
export function toE164(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return null;
}

/** Keeps only answers we offered, so a hand-built request can't write arbitrary text to a profile. */
export function cleanAnswers(raw: unknown): WaitlistAnswers {
  const out: WaitlistAnswers = {};
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  const pick = (v: unknown, from: Option[]) =>
    typeof v === 'string' && from.some((o) => o.id === v) ? v : undefined;

  const topSize = pick(r.topSize, SIZES);
  const bottomSize = pick(r.bottomSize, SIZES);
  const color = pick(r.color, COLORS);
  const gripes = Array.isArray(r.gripes)
    ? GRIPES.map((g) => g.id).filter((id) => (r.gripes as unknown[]).includes(id))
    : [];

  if (topSize) out.topSize = topSize;
  if (bottomSize) out.bottomSize = bottomSize;
  if (color) out.color = color;
  if (gripes.length) out.gripes = gripes;
  return out;
}

/** True when this address already joined the waitlist. Never throws. */
export async function isOnWaitlist(email: string): Promise<boolean> {
  const supabase = serviceClient();
  if (!supabase) return false;
  try {
    const { data, error } = await supabase
      .from('signups')
      .select('id')
      .eq('source', WAITLIST_SOURCE)
      .eq('email', email)
      .limit(1);
    if (error) throw new Error(error.message);
    return (data?.length ?? 0) > 0;
  } catch (err) {
    console.error('[waitlist] could not check for an earlier signup:', err);
    return false;
  }
}

export type Referrer = { email: string; friends: number };

/**
 * Who owns this code, and how many friends have joined the waitlist with it.
 *
 * A friend counts once, for the first link she used. Your own address never
 * counts, including +alias and dotted-Gmail spellings of it. Returns null when
 * the code is unknown or anything goes wrong: a referral problem must never
 * cost a signup.
 */
export async function waitlistReferrer(code: string): Promise<Referrer | null> {
  const supabase = serviceClient();
  if (!supabase) return null;
  const clean = code.trim().toUpperCase();
  try {
    const { data: owner } = await supabase
      .from('referral_codes')
      .select('email, normalized')
      .eq('code', clean)
      .maybeSingle();
    if (!owner) return null;

    const { data: viaLink, error } = await supabase
      .from('signups')
      .select('email')
      .eq('source', WAITLIST_SOURCE)
      .eq('ref', clean)
      .limit(200);
    if (error) throw new Error(error.message);

    const emails = [...new Set((viaLink ?? []).map((r) => r.email as string))];
    if (emails.length === 0) return { email: owner.email as string, friends: 0 };

    const { data: rows, error: rowsError } = await supabase
      .from('signups')
      .select('email, ref')
      .eq('source', WAITLIST_SOURCE)
      .in('email', emails)
      .order('created_at', { ascending: true });
    if (rowsError) throw new Error(rowsError.message);

    const seen = new Set<string>();
    let friends = 0;
    for (const row of rows ?? []) {
      const who = normalizeEmail(row.email as string);
      if (seen.has(who)) continue;
      seen.add(who); // the earliest row decides who gets the credit
      if (who !== owner.normalized && row.ref === clean) friends += 1;
    }
    return { email: owner.email as string, friends };
  } catch (err) {
    console.error('[waitlist] could not count referrals:', err);
    return null;
  }
}

// ── Klaviyo ────────────────────────────────────────────────────────────────

function klaviyo(apiKey: string, path: string, body: unknown): Promise<Response> {
  return fetch(`https://a.klaviyo.com/api/${path}/`, {
    method: 'POST',
    headers: {
      Authorization: `Klaviyo-API-Key ${apiKey}`,
      'Content-Type': 'application/json',
      revision: '2024-02-15',
    },
    body: JSON.stringify(body),
  });
}

/** Adds the profile to a list with email consent, plus SMS consent when a number is given. */
export function subscribeToList(
  apiKey: string, listId: string, email: string, phone: string | null,
): Promise<Response> {
  const subscriptions: Record<string, unknown> = { email: { marketing: { consent: 'SUBSCRIBED' } } };
  const attributes: Record<string, unknown> = { email };
  if (phone) {
    attributes.phone_number = phone;
    subscriptions.sms = { marketing: { consent: 'SUBSCRIBED', consented_at: new Date().toISOString() } };
  }
  // No `properties` here: this endpoint rejects them and drops the signup.
  attributes.subscriptions = subscriptions;
  return klaviyo(apiKey, 'profile-subscription-bulk-create-jobs', {
    data: {
      type: 'profile-subscription-bulk-create-job',
      attributes: {
        custom_source: WAITLIST_SOURCE,
        profiles: { data: [{ type: 'profile', attributes }] },
      },
      relationships: { list: { data: { type: 'list', id: listId } } },
    },
  });
}

/** Best effort: logs a failure, never throws. */
export async function setProperties(
  apiKey: string, email: string, properties: Record<string, unknown>,
): Promise<boolean> {
  if (Object.keys(properties).length === 0) return true;
  try {
    const res = await klaviyo(apiKey, 'profile-import', {
      data: { type: 'profile', attributes: { email, properties } },
    });
    if (!res.ok) console.error('[waitlist] could not set properties:', res.status, (await res.text()).slice(0, 300));
    return res.ok;
  } catch (err) {
    console.error('[waitlist] setting properties threw:', err);
    return false;
  }
}

/** Best effort: logs a failure, never throws. */
export async function fireEvent(
  apiKey: string, metric: string, email: string, properties: Record<string, unknown>,
): Promise<void> {
  try {
    const res = await klaviyo(apiKey, 'events', {
      data: {
        type: 'event',
        attributes: {
          properties,
          metric: { data: { type: 'metric', attributes: { name: metric } } },
          profile: { data: { type: 'profile', attributes: { email } } },
        },
      },
    });
    if (!res.ok) console.error(`[waitlist] "${metric}" rejected:`, res.status, (await res.text()).slice(0, 300));
  } catch (err) {
    console.error(`[waitlist] "${metric}" threw:`, err);
  }
}
