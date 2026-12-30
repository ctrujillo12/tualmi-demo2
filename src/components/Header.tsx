'use client';

import Link from 'next/link';
import FreeShippingBar from '@/components/FreeShippingBar';
import TualmiLogo from '@/components/TualmiLogo';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useCartStore } from '@/store/cartStore';
import { WAITLIST_PROMO } from '@/lib/waitlistOptions';

const sans   = 'var(--font-montserrat), system-ui, sans-serif';
/* Brick rather than the old #34402B maroon: it sits in the palette beside
   the sage without clashing, and stays in the same red family as
   logo2-maroon.png, which is a fixed image asset. */
const maroon = '#A9503A';

/**
 * Nav labels and order come from the approved hero comp: home / socials / shop
 * on the left, join the club on the right, then the bag.
 *
 * NOTE: this drops "our story" from the nav — the comp has no slot for it. The
 * story page is still linked from the about section on the landing page and
 * from the footer, and /story still resolves. If you want it back in the nav,
 * add it here; it is the one destination this list no longer reaches.
 */
const LEFT_LINKS = [
  // Points at the real /collections page, not the homepage fragment it used
  // to. The fragment worked for a visitor already on the homepage and meant
  // the site had no crawlable page about the catalogue -- see the note at the
  // top of app/collections/page.tsx.
  { name: 'shop', href: '/collections' },
  // Our story sits in the nav on every page and at every width. It was
  // dropped when the nav was matched to the hero comp, which left /story
  // reachable only from a link hidden below xl — see the note in page.tsx.
  // Socials gave up the slot: the handle is in the socials band on the
  // landing page and in the footer, so nothing is actually lost.
  { name: 'our story', href: '/story' },
];

const RIGHT_LINKS = [
  // The waitlist for the next collection. Comes and goes with WAITLIST_PROMO.
  ...(WAITLIST_PROMO ? [{ name: 'next drop', href: '/next' }] : []),
  { name: 'trail club', href: '/trail-club' },
];

/** Phones show an icon instead of the text links; it opens this list. */
const MENU_LINKS = [...LEFT_LINKS, ...RIGHT_LINKS];

/**
 * Global site nav — rendered once from layout.tsx on every page.
 *
 * Two states, which is what the approved hero comp shows:
 *
 *   over the hero  — no background at all, cream links sitting directly on the
 *                    photo, exactly as drawn in the comp
 *   everywhere else — the translucent cream bar with brick links
 *
 * The bar exists for a real reason (see the note on backgroundColor below):
 * without it, links collided with whatever scrolled underneath them. That is
 * why the transparent state is scoped to the hero — the one screen where what
 * sits under the nav is a photo we control, chosen to be dark enough behind
 * the links. `pastHero` was already being tracked for this and simply wasn't
 * being used.
 */
export default function Header() {
  const pathname = usePathname();
  const isHome = pathname === '/';
  const [pastHero, setPastHero] = useState(false);

  // Cart count — mounted guard avoids hydration mismatch (cart is persisted)
  const [mounted, setMounted] = useState(false);
  const itemCount = useCartStore((s) => s.getItemCount());
  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (!isHome) return;
    const onScroll = () => {
      // Switch color once the hero photo's bottom reaches the nav. On phones
      // the dark links and logo only suit the open sky at the very top of the
      // photo, so the cream bar comes in as soon as the page moves.
      const phone = window.innerWidth < 768;
      const hero = document.querySelector<HTMLElement>('.tl-hero')?.offsetHeight ?? window.innerHeight;
      setPastHero(window.scrollY > (phone ? 24 : hero - 95));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isHome]);

  /**
   * Whether the nav is sitting on the hero photo.
   *
   * This is only HALF the condition — the other half is the viewport, and it
   * lives in CSS. On a phone the hero photo starts BELOW the header (slides
   * are inset by the header's own height, see --hc-top-inset), so there is no
   * photo behind the nav and cream links land on the page's pale background:
   * white on white, unreadable. That was a real bug.
   *
   * So this only raises a flag; globals.css decides what to do with it, and
   * honours it only above the carousel breakpoint where the photo genuinely
   * is behind the nav. Keeping the viewport half in CSS rather than JS also
   * means the right colors are painted on the first frame, with no flash of
   * the wrong state while a matchMedia effect catches up.
   */
  // Phone menu. Closes on navigation and on Escape.
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  // The open menu needs the solid bar behind it, even at the top of the hero.
  const overHero = isHome && !pastHero && !menuOpen;

  const linkStyle: React.CSSProperties = {
    fontFamily: sans,
    fontSize: 'clamp(12px, 1.3vw, 15px)',
    fontWeight: 500,
    textDecoration: 'none',
    textTransform: 'lowercase',
    letterSpacing: '0.01em',
    lineHeight: 1,
    transition: 'color 0.3s ease',
    // No color here on purpose: inline styles beat every stylesheet rule, so
    // a color set here could not be overridden by the media query that has
    // to own this decision. Ink lives in globals.css.
  };

  return (
    <header
      className="site-nav-wrap"
      data-over-hero={overHero ? 'true' : 'false'}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 50,
        // Without a background, page content scrolled underneath and collided
        // with the nav links — photos and text bleeding through "our story" /
        // "shop drop one". Translucent blush + blur keeps the airy look while
        // making the links readable over anything.
        // Cream rather than blush, and a sage hairline instead of a maroon
        // one. The background itself stays — see the note above; without it
        // the links collided with whatever scrolled under them.
        // Bar surface and link ink: globals.css, under .site-nav-wrap.
      }}
    >
    {/* Free-shipping promo — live progress once the cart has something in it.
        Above the nav, per the comp: it is the first thing on the page. */}
    <FreeShippingBar variant="strip" />

    <div
      className="site-nav"
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        // Comp puts the first nav link at ~5.4% of the viewport width.
        padding: '18px clamp(20px, 5.4vw, 100px)',
      }}
    >
      <button
        type="button"
        className="site-nav-menu-btn"
        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={menuOpen}
        aria-controls="site-menu"
        onClick={() => setMenuOpen((o) => !o)}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
          {menuOpen ? <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" /> : <path d="M3 8.5h18M3 15.5h18" />}
        </svg>
      </button>
      <nav className="site-nav-links" style={{ alignItems: 'center', gap: 'clamp(20px, 3vw, 44px)' }}>
        {LEFT_LINKS.map((l) => (
          <Link key={l.name} href={l.href} style={linkStyle}>
            {l.name}
          </Link>
        ))}
      </nav>
      {/* The logo, centered and always the way home. */}
      <Link href="/" aria-label="Tualmi home" className="site-nav-logo">
        <TualmiLogo />
      </Link>
      <nav className="site-nav-right" style={{ display: 'flex', alignItems: 'center', gap: 'clamp(20px, 3vw, 44px)' }}>
        {RIGHT_LINKS.map((l) => (
          <Link key={l.name} href={l.href} className="site-nav-wide" style={linkStyle}>
            {l.name}
          </Link>
        ))}
        {/* Cart */}
        <Link href="/cart" aria-label="Cart" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          {/* An actual trolley. The previous glyph was a tote — a tapered box
              with a half-circle handle — which reads as a bag or, at 20px, as
              a box with a line over it. Handle, basket, two wheels is the
              shape people actually recognise as a cart. */}
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M2.5 3.5h2.1l2.4 10.6a1.7 1.7 0 0 0 1.66 1.32h7.94a1.7 1.7 0 0 0 1.66-1.3L21 8.2H5.6" />
            <circle cx="10" cy="19.6" r="1.45" />
            <circle cx="17.4" cy="19.6" r="1.45" />
          </svg>
          {mounted && itemCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: '-7px',
                right: '-9px',
                minWidth: '16px',
                height: '16px',
                padding: '0 4px',
                boxSizing: 'border-box',
                borderRadius: '100px',
                backgroundColor: maroon,
                color: 'white',
                fontFamily: sans,
                fontSize: '10px',
                fontWeight: 700,
                lineHeight: '16px',
                textAlign: 'center',
              }}
            >
              {itemCount}
            </span>
          )}
        </Link>
      </nav>
    </div>
    {menuOpen && (
      <nav id="site-menu" className="site-menu" aria-label="Menu">
        {MENU_LINKS.map((l) => (
          <Link key={l.name} href={l.href} onClick={() => setMenuOpen(false)}>
            {l.name}
          </Link>
        ))}
      </nav>
    )}
    </header>
  );
}
