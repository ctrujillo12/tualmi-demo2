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

/** Friends who need to join from someone's link before she gets in a day early. */
export const FRIENDS_FOR_EARLY = 3;

export type Option = { id: string; label: string };

/** The answer ids are stored on the Klaviyo profile. Change labels freely, ids never. */
export const SIZES: Option[] = ['2XS', 'XS', 'S', 'M', 'L', 'XL', '2XL'].map((s) => ({ id: s, label: s }));

export const GRIPES: Option[] = [
  { id: 'fit', label: 'the fit' },
  { id: 'length', label: 'the length' },
  { id: 'pockets', label: 'useless pockets' },
  { id: 'looks', label: 'how it looks' },
  { id: 'price', label: 'the price' },
];

export const COLORS: Option[] = [
  { id: 'blue', label: 'blues' },
  { id: 'green', label: 'greens' },
  { id: 'pink', label: 'pinks' },
  { id: 'purple', label: 'purples' },
  { id: 'neutral', label: 'neutrals' },
];

export type WaitlistAnswers = {
  topSize?: string;
  bottomSize?: string;
  color?: string;
  gripes?: string[];
};
