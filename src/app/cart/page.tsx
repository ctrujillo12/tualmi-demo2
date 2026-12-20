'use client';

import AfterpayLine from '@/components/AfterpayLine';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import CartItem from '@/components/CartItem';
import DiscountBadge from '@/components/DiscountBadge';
import FreeShippingBar from '@/components/FreeShippingBar';
import HolidayCutoffNote from '@/components/HolidayCutoffNote';
import HolidayShipNote from '@/components/HolidayShipNote';
import { useHolidayShip, HOLIDAY_SHIP_LABEL } from '@/lib/holiday';
import CartUpsell from '@/components/CartUpsell';
import ToteNudge from '@/components/ToteNudge';
import TierProgress from '@/components/TierProgress';
import { useBlackFriday, bfDiscountCents, tierFor } from '@/lib/blackFriday';
import { freeShippingProgress, FLAT_SHIPPING_CENTS, money, WORLDWIDE_SENTENCE } from '@/lib/shipping';
import { useCartStore, unsellableLines } from '@/store/cartStore';
import { useShopAccess } from '@/lib/useShopAccess';
import { SOLD_OUT_LABEL } from '@/lib/lowStock';
import { HANDLING_COPY } from '@/lib/shipWindow';

// Landing-page design tokens
const sans    = 'var(--font-montserrat), system-ui, sans-serif';
const maroon  = '#34402B';
const blushBg = '#FAF6EC';
const soft    = '#6F6B54';
const rule    = '#E6DFCC';

export default function CartPage() {
  const { items, getTotal, redirectToShopifyCheckout, refreshFromShopify } = useCartStore();
  const { canShop, ready } = useShopAccess();
  const bf = useBlackFriday();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError]         = useState<string | null>(null);

  /**
   * The cart is persisted to localStorage, which zustand only reads AFTER the
   * first client render. Until then `items` is [] — which was rendering
   * "nothing here yet." for a beat on every visit, even with a full cart.
   * Wait for hydration before deciding the cart is empty.
   */
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);

  // Re-sync prices + photos from Shopify on load so the cart is never stale
  useEffect(() => { refreshFromShopify(); }, [refreshFromShopify]);

  const totalCents       = getTotal();
  const total            = totalCents / 100;
  // Black Friday tier, when the sale applies to this visitor. Shopify charges
  // it at checkout (lib/blackFriday.ts); this is the same maths, shown early.
  const bfTier           = bf.active ? tierFor(totalCents) : null;
  const bfCents          = bfDiscountCents(totalCents, bf.active);
  const afterBfCents     = totalCents - bfCents;
  // Free shipping stays "$125+" on the pre-discount subtotal during Black
  // Friday — checkout matches via the BF free-shipping code.
  const shipping         = freeShippingProgress(totalCents);
  // A real number, not "from $7.99". Tax is still Shopify's to compute, but
  // shipping is a rate we set, so there's no reason to make the shopper guess.
  const shippingCents    = shipping.qualified ? 0 : FLAT_SHIPPING_CENTS;
  const estimatedCents   = afterBfCents + shippingCents;
  // No local tax/total estimate — Shopify calculates both at checkout, and
  // showing a guess here only sets up a mismatch on the next screen.
  /**
   * The ship windows actually sitting in this cart, deduped and with the
   * leading "Ships " stripped so they read inside a sentence.
   *
   * This note used to say "the first collection is available 7/31" — a launch
   * date hardcoded in July that went stale in August and then contradicted the
   * pant's own ship window on the same screen. Derived from the cart
   * so it can't drift again. Prefer the live product record over the snapshot
   * taken when the line was added: a cart persists in localStorage for weeks,
   * and the snapshot can predate a date change.
   *
   * No longer filtered to preorder lines: the date is worth showing whenever
   * there is one, and gating it on a preorder flag meant the only cart note
   * we had was one that could not appear.
   */
  const hasPreorder = items.some((i) => i.isPreorder);
  const hasInStock = items.some((i) => !i.isPreorder);
  const holidayShip = useHolidayShip();
  const shipWindows = Array.from(
    new Set(
      items
        .map((i) =>
          (i.product.shippingWindow ?? i.shippingWindow ?? '')
            .replace(/^ships\s+/i, '')
            .trim(),
        )
        .filter(Boolean),
    ),
  );

  /**
   * Lines Shopify won't take. A cart persists in localStorage indefinitely, so
   * something added last week can easily be gone by the time it's checked out
   * — and finding that out only after tapping "checkout" is the worst possible
   * moment. refreshFromShopify() above re-attaches live variants on load, so
   * this is current as of this page view.
   */
  const blocked = unsellableLines(items);
  const blockedNames = blocked.map(
    (b) => `${b.item.product.name} (${[b.item.selectedColor, b.item.selectedSize].filter(Boolean).join(' / ')})`,
  );

  const handleCheckout = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await redirectToShopifyCheckout();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setIsLoading(false);
    }
  };

  // Reading the saved cart — show nothing rather than a wrong empty state.
  if (!hydrated) {
    return (
      <main style={{ backgroundColor: blushBg, minHeight: '100vh' }}>
        <div style={{ maxWidth: '600px', margin: '0 auto', padding: 'clamp(110px, 16vw, 170px) clamp(20px, 5vw, 32px)', textAlign: 'center' }}>
          <p style={{ fontFamily: sans, fontWeight: 600, fontSize: '14px', color: soft, textTransform: 'lowercase', margin: 0 }}>
            loading your cart…
          </p>
        </div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main style={{ backgroundColor: blushBg, minHeight: '100vh' }}>
        <div style={{ maxWidth: '600px', margin: '0 auto', padding: 'clamp(110px, 16vw, 170px) clamp(20px, 5vw, 32px)', textAlign: 'center' }}>
          <p style={{ fontFamily: sans, fontWeight: 700, fontSize: '13px', letterSpacing: '0.14em', color: soft, margin: '0 0 18px', textTransform: 'lowercase' }}>
            your cart
          </p>
          <h1 style={{ fontFamily: 'var(--font-display), Georgia, serif', fontWeight: 400, fontSize: 'clamp(35.8px, 5.8vw, 56.3px)', letterSpacing: '-0.015em', color: maroon, margin: '0 0 36px', textTransform: 'lowercase' }}>
            nothing here yet.
          </h1>
          <Link
            href="/"
            style={{
              display: 'inline-block',
              backgroundColor: maroon,
              color: 'white',
              padding: '14px 36px',
              fontFamily: sans,
              fontSize: '14px',
              fontWeight: 700,
              borderRadius: '100px',
              textDecoration: 'none',
              textTransform: 'lowercase',
            }}
          >
            back to the collection
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main style={{ backgroundColor: blushBg, minHeight: '100vh', padding: 'clamp(96px, 13vw, 140px) clamp(20px, 4vw, 48px) clamp(64px, 9vw, 100px)' }}>
      {/* Building the Shopify cart takes a second or two. Without a clear
          signal the page just sits there and people assume it's broken. */}
      {isLoading && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 2000,
            backgroundColor: 'rgba(250,246,236,0.94)',
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: '18px',
            padding: '24px', textAlign: 'center',
          }}
        >
          <div
            aria-hidden
            style={{
              width: '34px', height: '34px', borderRadius: '50%',
              border: `3px solid ${rule}`, borderTopColor: maroon,
              animation: 'tualmi-spin 0.8s linear infinite',
            }}
          />
          <p style={{ fontFamily: sans, fontWeight: 700, fontSize: '16px', color: maroon, textTransform: 'lowercase', margin: 0 }}>
            taking you to checkout ✦
          </p>
          <p style={{ fontFamily: sans, fontWeight: 500, fontSize: '13px', color: soft, margin: 0, maxWidth: '280px', lineHeight: 1.6 }}>
            your cart is saved — you can always come back to it.
          </p>
          <style>{'@keyframes tualmi-spin{to{transform:rotate(360deg)}}'}</style>
        </div>
      )}
      <div style={{ maxWidth: '1100px', margin: '0 auto' }}>

        <div style={{ marginBottom: '40px' }}>
          <p style={{ fontFamily: sans, fontWeight: 700, fontSize: '13px', letterSpacing: '0.14em', color: soft, margin: '0 0 10px', textTransform: 'lowercase' }}>
            your cart
          </p>
          <h1 style={{ fontFamily: 'var(--font-display), Georgia, serif', fontWeight: 400, fontSize: 'clamp(35.8px, 5.1vw, 53.8px)', letterSpacing: '-0.015em', color: maroon, margin: 0, textTransform: 'lowercase' }}>
            {items.length} {items.length === 1 ? 'item' : 'items'}
          </h1>
        </div>

        <div className="cart-grid">

          {/* Left: items */}
          <div className="cart-items-col">
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {items.map((item, index) => (
                <CartItem
                  key={`${item.product.id}-${item.selectedSize}-${item.selectedColor}-${index}`}
                  item={item}
                />
              ))}
            </div>
            <Link
              href="/"
              className="cart-back-link"
              style={{ fontFamily: sans, fontSize: '13px', fontWeight: 600, color: soft, textDecoration: 'underline', textUnderlineOffset: '4px', display: 'inline-block', marginTop: '8px', textTransform: 'lowercase' }}
            >
              back to shop
            </Link>

            {/* The one-tap tote, directly under the items it is about. Goes
                quiet on its own unless the cart is short of free shipping by
                no more than the tote costs — see the component. */}
            <ToteNudge />
          </div>

          {/* Right: order summary.
              The wrapper is the grid item; the white card inside it is what
              sticks. That nesting is load-bearing — see .cart-summary-col in
              globals.css. */}
          <div className="cart-summary-col">
          <div className="cart-summary-panel" style={{ backgroundColor: 'white', borderRadius: '14px', padding: 'clamp(20px, 3vw, 32px)' }}>
            <h2 style={{ fontFamily: 'var(--font-display), Georgia, serif', fontWeight: 400, fontSize: '25.6px', letterSpacing: '-0.015em', color: maroon, margin: '0 0 24px', textTransform: 'lowercase' }}>
              order summary
            </h2>

            {/* How close they are to free shipping — the one number that
                changes behaviour at this step. */}
            {bf.active && <TierProgress variant="panel" />}
            <FreeShippingBar variant="panel" />

            {/* Christmas cutoff (lib/holiday.ts); flags preorders as too late. */}
            <HolidayCutoffNote preorder={hasPreorder} style={{ margin: '0 0 20px' }} />

            {/* Holiday break ship date (lib/holiday.ts), right in the order
                summary before checkout; gone by itself after Jan 3. */}
            <HolidayShipNote preorder={hasPreorder} style={{ margin: '0 0 20px' }} />

            {/* Price breakdown */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontFamily: sans, fontSize: '13px', fontWeight: 500, color: soft }}>Subtotal</span>
                <span style={{ fontFamily: sans, fontSize: '13px', fontWeight: 600, color: maroon }}>${total.toFixed(2)}</span>
              </div>
              {bfTier && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontFamily: sans, fontSize: '13px', fontWeight: 600, color: '#A9445C' }}>Black Friday ({bfTier.pct}% off)</span>
                  <span style={{ fontFamily: sans, fontSize: '13px', fontWeight: 700, color: '#A9445C' }}>−${(bfCents / 100).toFixed(2)}</span>
                </div>
              )}
              {/* Shipping is the cost people are actually worried about, so it
                  gets a firm number. It read "from $7.99" while the line below
                  it showed the subtotal again — so the shopper tapped checkout
                  without knowing what they'd pay, and a vague shipping cost is
                  the most-cited reason carts get abandoned. */}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontFamily: sans, fontSize: '13px', fontWeight: 500, color: soft }}>Shipping (US)</span>
                <span style={{ fontFamily: sans, fontSize: '13px', fontWeight: 700, color: maroon }}>
                  {shipping.qualified ? 'FREE ✦' : money(FLAT_SHIPPING_CENTS)}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontFamily: sans, fontSize: '13px', fontWeight: 500, color: soft }}>Tax</span>
                <span style={{ fontFamily: sans, fontSize: '13px', fontWeight: 500, color: soft }}>
                  calculated at checkout
                </span>
              </div>
              {/* This row said "Subtotal" twice — the same number labelled the
                  same way, top and bottom, with shipping quietly excluded. */}
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: `1px solid ${rule}`, paddingTop: '12px' }}>
                <span style={{ fontFamily: sans, fontSize: '14px', fontWeight: 700, color: maroon }}>Estimated total</span>
                <span style={{ fontFamily: sans, fontSize: '14px', fontWeight: 700, color: maroon }}>${(estimatedCents / 100).toFixed(2)}</span>
              </div>
              <p style={{ fontFamily: sans, fontSize: '11px', fontWeight: 500, color: soft, margin: 0, lineHeight: 1.5 }}>
                {shipping.qualified
                  ? 'Free US shipping included. Tax added at checkout.'
                  : `Includes ${money(FLAT_SHIPPING_CENTS)} US shipping. Tax added at checkout.`}
              </p>
              <AfterpayLine cents={estimatedCents} />
              {/* Its own line rather than the tail of the sentence above, so an
                  international shopper finds it without reading the US maths. */}
              <p style={{ fontFamily: sans, fontSize: '12px', fontWeight: 600, color: maroon, margin: 0, lineHeight: 1.5 }}>
                ✦ {WORLDWIDE_SENTENCE}
              </p>
            </div>

            {/* Reassures the shopper the creator code survived to checkout —
                the totals above can't reflect it, since Shopify computes the
                discount on its own checkout page. */}
            {/* Hidden when a BF tier applies: the tier code replaces a creator
                code at checkout, so "code X applied" would be untrue. */}
            {!bfTier && <DiscountBadge />}

            {/* Ship windows for anything in the cart that has one. This used to
                open with "Your order contains pre-order items"; nothing is sold
                as a preorder now, and the useful half of the sentence was
                always the date, not the label. Still rendered whenever a
                window exists, so a future delayed item is still announced —
                just without a word that would then be the only place on the
                site saying it. */}
            {/* Preorders ship on their own, later; everything else in the
                same order ships normally, in a separate package. So a mixed
                cart says both halves rather than putting the whole order on
                the preorder date. */}
            {shipWindows.length > 0 && (
              <p style={{ fontFamily: sans, fontSize: '12px', fontWeight: 500, color: soft, marginBottom: '16px', lineHeight: 1.7 }}>
                {hasPreorder && hasInStock ? (
                  <>
                    Preorder items ship {shipWindows.join(' and ')}, in their own package.
                    Everything else ships {holidayShip ? HOLIDAY_SHIP_LABEL : `in ${HANDLING_COPY}`}.
                  </>
                ) : (
                  <>
                    {shipWindows.length > 1 ? 'Items in your order ship ' : 'Your order ships '}
                    {shipWindows.join(' and ')}.
                  </>
                )}
              </p>
            )}

            {/* Said before the tap, not after it. A cart can sit for days, and
                the first the shopper hears of a sell-out shouldn't be an error
                on the button they just pressed. */}
            {blockedNames.length > 0 && (
              <div
                role="status"
                style={{
                  marginBottom: '16px', padding: '12px 14px',
                  border: '1px solid #E8C4B8', borderRadius: '12px',
                  backgroundColor: '#FDF4F1',
                }}
              >
                <p style={{ fontFamily: sans, fontSize: '12.5px', fontWeight: 700, color: '#B85C49', margin: '0 0 4px', textTransform: 'lowercase' }}>
                  {blockedNames.length > 1 ? 'some items are' : 'one item is'} {SOLD_OUT_LABEL}
                </p>
                <p style={{ fontFamily: sans, fontSize: '12.5px', fontWeight: 500, color: '#B85C49', margin: 0 }}>
                  {blockedNames.join(', ')} sold out while {blockedNames.length > 1 ? 'they were' : 'it was'} in
                  your cart. Remove {blockedNames.length > 1 ? 'them' : 'it'} to keep going — the rest of your
                  order is fine.
                </p>
              </div>
            )}

            {error && (
              <p style={{ fontFamily: sans, fontSize: '12px', fontWeight: 500, color: '#B85C49', marginBottom: '16px' }}>{error}</p>
            )}

            <button
              onClick={handleCheckout}
              disabled={isLoading || (ready && !canShop) || blockedNames.length > 0}
              style={{
                width: '100%', padding: '15px 32px',
                backgroundColor: maroon, color: 'white',
                fontFamily: sans, fontSize: '14px', fontWeight: 700,
                textTransform: 'lowercase',
                border: 'none', borderRadius: '100px',
                cursor: (isLoading || (ready && !canShop) || blockedNames.length > 0) ? 'default' : 'pointer',
                opacity: (isLoading || (ready && !canShop) || blockedNames.length > 0) ? 0.6 : 1,
                transition: 'opacity 0.2s',
              }}
            >
              {isLoading
                ? 'taking you to checkout…'
                : blockedNames.length > 0
                  ? 'remove sold-out items to check out'
                  : (ready && !canShop ? 'opens friday · 11am pt' : 'checkout')}
            </button>
            {ready && !canShop && (
              <p style={{ fontFamily: sans, fontSize: '12px', fontWeight: 500, color: soft, textAlign: 'center', margin: '12px 0 0', lineHeight: 1.6 }}>
                Checkout opens Friday at 11am PT. Club members get 24-hour early access.
              </p>
            )}

            <p style={{ fontFamily: sans, fontSize: '12px', fontWeight: 500, color: soft, textAlign: 'center', margin: '16px 0 0' }}>
              Need help?{' '}
              <a href="mailto:hello@tualmi.com" style={{ color: maroon, fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: '3px' }}>
                hello@tualmi.com
              </a>
            </p>
          </div>
          </div>

          {/* The colorways of the drop that aren't in this cart yet.
              Inside the grid rather than after it so the two layouts can put
              it in different places (see .cart-upsell-slot in globals.css):
              full width under both columns on desktop, where the total is
              still the first thing read; between the items and the summary on
              a phone, where the summary is a long scroll of its own and
              anything below it is effectively past the end of the page. */}
          <CartUpsell className="cart-upsell-slot" />

        </div>
      </div>
      {/* Phones: the total and checkout stay in reach above the fold line, since
          the summary sits below the cart items and recommendations. */}
      <div className="cart-buybar-spacer" aria-hidden />
      <div className="cart-buybar">
        <div>
          {/* The tier ladder is far down the page on a phone, so the bar
              that's always on screen says the discount is in the total. */}
          <span className="cart-buybar-label">{bfTier ? `total · ${bfTier.pct}% off applied` : 'estimated total'}</span>
          <span className="cart-buybar-total">${(estimatedCents / 100).toFixed(2)}</span>
        </div>
        <button onClick={handleCheckout} disabled={isLoading || (ready && !canShop) || blockedNames.length > 0}>
          {isLoading ? 'one sec…' : blockedNames.length > 0 ? 'remove sold-out items' : (ready && !canShop ? 'opens friday' : 'checkout')}
        </button>
      </div>
    </main>
  );
}
