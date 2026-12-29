import { serviceClient } from './referrals';
import { GRIPES, SIZES, type Option, type WaitlistAnswers } from './waitlistOptions';

/** Server half of the next-drop waitlist. Used only by app/api/waitlist. */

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
  const gripes = Array.isArray(r.gripes)
    ? GRIPES.map((g) => g.id).filter((id) => (r.gripes as unknown[]).includes(id))
    : [];

  if (topSize) out.topSize = topSize;
  if (bottomSize) out.bottomSize = bottomSize;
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
