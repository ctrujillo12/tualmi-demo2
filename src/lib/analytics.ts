/**
 * GA4 ecommerce events.
 *
 * Context: checkout happens on tualmi.myshopify.com, a different domain, so our
 * tag cannot see the purchase. That half has to come from Shopify's own GA4
 * integration (Shopify admin → Online Store → Preferences → Google Analytics),
 * pointed at the SAME measurement ID.
 *
 * What we own is everything before that hand-off — view_item, add_to_cart,
 * begin_checkout — which is what makes "Instagram bio link → session → cart"
 * legible in GA4. Revenue attribution by creator does NOT depend on this: the
 * affiliate is stamped onto the Shopify order itself (see lib/attribution.ts →
 * attributionCartAttributes), which survives regardless of what analytics does.
 *
 * Every call is a no-op if gtag hasn't loaded (ad blockers, consent tools), so
 * analytics can never break a purchase.
 */

import { klaviyoViewedProduct, klaviyoAddedToCart } from '@/lib/klaviyo';

type GtagArgs = [string, string, Record<string, unknown>?];

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

function gtag(...args: GtagArgs): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  try {
    window.gtag(...args);
  } catch {
    /* analytics must never throw into the shopping flow */
  }
}

export type AnalyticsItem = {
  item_id: string;
  item_name: string;
  /** Dollars, not cents. */
  price: number;
  item_variant?: string;
  quantity?: number;
  /** Klaviyo only — used by browse-abandon and recently-viewed blocks. */
  image_url?: string;
  /** Klaviyo only — defaults to the current page. */
  url?: string;
};

/** Strip the Klaviyo-only keys so GA4's item payload stays clean. */
function ga4Item(item: AnalyticsItem) {
  /* eslint-disable @typescript-eslint/no-unused-vars */
  const { image_url, url, ...rest } = item;
  /* eslint-enable @typescript-eslint/no-unused-vars */
  return rest;
}

export function trackViewItem(item: AnalyticsItem): void {
  gtag('event', 'view_item', {
    currency: 'USD',
    value: item.price,
    items: [ga4Item(item)],
  });
  // Klaviyo `Viewed Product` — the trigger a browse-abandon flow needs, and
  // the event that had fired exactly zero times before now.
  klaviyoViewedProduct({
    id: item.item_id,
    name: item.item_name,
    price: item.price,
    imageUrl: item.image_url,
    url: item.url,
  });
}

export function trackAddToCart(item: AnalyticsItem): void {
  gtag('event', 'add_to_cart', {
    currency: 'USD',
    value: item.price * (item.quantity ?? 1),
    items: [ga4Item(item)],
  });
  klaviyoAddedToCart({
    id: item.item_id,
    name: item.item_name,
    price: item.price,
    imageUrl: item.image_url,
    url: item.url,
    variant: item.item_variant,
    quantity: item.quantity,
  });
}

export function trackBeginCheckout(items: AnalyticsItem[], valueDollars: number, coupon?: string): void {
  gtag('event', 'begin_checkout', {
    currency: 'USD',
    value: valueDollars,
    ...(coupon ? { coupon } : {}),
    items,
  });
}

/**
 * Which free-shipping message a shopper below the threshold was shown.
 *
 * Fired so the copy rewrite can be measured rather than argued about. The
 * comparison that matters is begin_checkout → purchase, split by `nudge`:
 * 'second_pair' is the version that names a reachable total, 'plain' is the
 * version that just states the cost because nothing in the cart can close the
 * gap in one step.
 *
 * Fires once per distinct message per cart state, not on every render — a
 * view event that fires sixty times while someone reads is not a view.
 */
export function trackShippingNudge(nudge: 'second_pair' | 'plain', valueDollars: number): void {
  gtag('event', 'shipping_nudge_view', {
    currency: 'USD',
    nudge,
    value: valueDollars,
  });
}

/**
 * Credit a creator code as a campaign source in GA4.
 *
 * Links like /discount/CAMI10 carry no utm_* params, so GA4 would file that
 * traffic under "direct" and the creator would look like they drove nothing.
 * Setting campaign fields before the redirect puts them in Traffic acquisition
 * alongside properly tagged links.
 */
export function trackCreatorCampaign(code: string): void {
  gtag('set', 'campaign', {
    source: code.toLowerCase(),
    medium: 'affiliate',
    name: 'creator-code',
  } as unknown as Record<string, unknown>);
}

/** Someone joined the next-drop waitlist on /next. GA4's standard lead event. */
export function trackWaitlistJoin(): void {
  gtag('event', 'generate_lead', { lead_source: 'waitlist' });
}
