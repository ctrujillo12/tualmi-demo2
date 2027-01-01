/**
 * Browser half of the next-drop waitlist, shared by /next, the homepage section
 * and the popup's second step. The server half is app/api/waitlist.
 */

const JOINED_KEY = 'tualmi_waitlist_joined';

export async function postWaitlist(body: Record<string, unknown>): Promise<{ sms?: boolean }> {
  const res = await fetch('/api/waitlist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'something went wrong. please try again.');
  return data;
}

export const waitlistError = (err: unknown) =>
  err instanceof Error && err.message !== 'Failed to fetch'
    ? err.message
    : 'something went wrong. please try again.';

/** Remembers the join in this browser, so the popup doesn't ask again. */
export function markWaitlistJoined(): void {
  try { localStorage.setItem(JOINED_KEY, '1'); } catch { /* storage blocked */ }
}
export function hasJoinedWaitlist(): boolean {
  try { return !!localStorage.getItem(JOINED_KEY); } catch { return false; }
}
