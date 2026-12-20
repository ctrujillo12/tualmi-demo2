'use client';

import { useEffect, useState } from 'react';

/**
 * ── Christmas 2026 order cutoff ──────────────────────────────────────────
 *
 * Last day to order for US delivery by Christmas: Monday 14 Dec 2026, end of
 * day Pacific. Every holiday line on the site (header strip, product page,
 * cart, shipping policy) reads this one constant, so they can't disagree, and
 * they all come down on their own at the cutoff. No deploy needed.
 *
 * In-stock US orders only. Preorder sizes ship with their PO (lib/
 * preorderConfig.ts), which is after Christmas, and international transit is
 * carrier-quoted, so neither is promised here.
 *
 * Kept client-side on purpose: the shipping policy page is statically built,
 * and a server-rendered date check there would freeze at build time and keep
 * announcing the cutoff after it passed.
 *
 * Next year: change the date and the labels, nothing else.
 */
export const XMAS_CUTOFF_MS = new Date('2026-12-14T23:59:59-08:00').getTime();
/** "Mon, Dec 14" — weekday included because "the 14th" alone makes people count. */
export const XMAS_CUTOFF_LABEL = 'Mon, Dec 14';

export function xmasCutoffActive(now: number = Date.now()): boolean {
  return now <= XMAS_CUTOFF_MS;
}

/**
 * Live view of the cutoff. Starts from the current time (so the line is in the
 * first paint during the window, no flash), then re-checks every minute so a
 * tab left open past midnight on the 14th drops the promise.
 */
export function useXmasCutoff(): boolean {
  const [active, setActive] = useState(() => xmasCutoffActive());
  useEffect(() => {
    const tick = () => setActive(xmasCutoffActive());
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return active;
}

/**
 * ── Holiday shipping break, winter 2026 ──────────────────────────────────
 *
 * Orders placed over the break ship Jan 4–5. While this is active the product
 * page's ship line and the cart's order summary say so instead of the standing
 * "ships in 2–3 business days" (lib/shipWindow.ts), so the two can't
 * contradict each other. Comes down on its own at the end of Sun, Jan 3
 * (Pacific); from Jan 4 the normal handling time is true again. No deploy
 * needed.
 *
 * In-stock items only. Preorder sizes keep their own PO ship window.
 */
export const HOLIDAY_SHIP_END_MS = new Date('2027-01-03T23:59:59-08:00').getTime();
export const HOLIDAY_SHIP_LABEL = 'Jan 4–5';

export function holidayShipActive(now: number = Date.now()): boolean {
  return now <= HOLIDAY_SHIP_END_MS;
}

/** Live view of the holiday ship date; same pattern as useXmasCutoff. */
export function useHolidayShip(): boolean {
  const [active, setActive] = useState(() => holidayShipActive());
  useEffect(() => {
    const tick = () => setActive(holidayShipActive());
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return active;
}
