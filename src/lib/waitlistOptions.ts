/**
 * The next-drop waitlist (/next): everything both the page and the API need to
 * agree on. Safe to import from client components; no secrets here.
 *
 * ── KEEP THE PRODUCTS OUT OF THIS FILE ───────────────────────────────────
 * Anything written here ships to the browser, where anyone can read it: ids,
 * labels, comments in unminified dev builds, image file names. Until the
 * reveal, do not name what the pieces are here, in NextDropPage.tsx, or in any
 * file name under public/.
 */

/**
 * Turns the "get on the list" line in the site header on and off. The /next
 * page itself stays up either way, so links in old posts keep working.
 */
export const WAITLIST_PROMO = true;

export type Option = { id: string; label: string };

/** The answer ids are stored on the Klaviyo profile. Change labels freely, ids never. */
export const SIZES: Option[] = ['2XS', 'XS', 'S', 'M', 'L', 'XL', '2XL'].map((s) => ({ id: s, label: s }));

/**
 * From the complaints that keep coming up in reviews of the kinds of pieces
 * we're making. Worded so each one could be about any outdoor clothes: if a
 * new one would tip someone off about what the pieces are, reword it.
 */
export const GRIPES: Option[] = [
  { id: 'pockets', label: 'pockets too small' },
  { id: 'waist', label: 'gaps at the waist' },
  { id: 'length', label: 'never the right length' },
  { id: 'boxy', label: 'boxy fit' },
  { id: 'hot', label: 'too hot' },
  { id: 'slips', label: 'won’t stay put' },
  { id: 'swishy', label: 'swishy fabric' },
  { id: 'pilling', label: 'pills fast' },
];

export type WaitlistAnswers = {
  topSize?: string;
  bottomSize?: string;
  gripes?: string[];
};
