import Image from 'next/image';
import Link from 'next/link';
import { jh } from '@/lib/community';
import { priceLabel } from '@/lib/dropProducts';
import { PREORDERS } from '@/lib/preorderConfig';
import { WAITLIST_PROMO } from '@/lib/waitlistOptions';

/**
 * Three big photos directly under the homepage hero: the two restocks and the
 * next collection. Written for someone who has never heard of us, so each one
 * says what the thing is and what it costs, not just its name.
 *
 * Restocks read lib/preorderConfig.ts, so their status and ship date can't
 * disagree with the product page. When a shipment lands and its entry there is
 * deleted, the tile switches to "back in stock" on its own. To drop a tile,
 * remove it from RESTOCKS. The last tile follows WAITLIST_PROMO; don't say what
 * the new pieces are (see lib/waitlistOptions.ts).
 */
const RESTOCKS = [
  {
    handle: 'juniper-pant', color: 'Olive', name: 'olive juniper pant', what: 'flare hiking pants',
    image: jh(119), alt: 'Sitting on the center line of a mountain road in the Olive Juniper Pant', position: '52% 50%',
  },
  {
    handle: 'sierra-shorts', color: 'Picnic', name: 'picnic sierra shorts', what: 'gingham shorts',
    image: '/images-2/lifestyle/picnic-life-1.jpg', alt: 'Pink gingham Picnic Sierra Shorts in front of an old truck', position: '50% 20%',
  },
];

/** "late December – early January" → "late Dec – early Jan", so it fits on a phone. */
const shortMonths = (s: string) =>
  s.replace(/\b(Jan|Feb|Aug|Sept|Oct|Nov|Dec)(uary|ruary|ust|ember|ober)\b/g, '$1');

export default function HeroNow({ prices }: { prices: Record<string, number> }) {
  return (
    <section className="tl-now" aria-label="Restocks and what’s next">
      {RESTOCKS.map((r) => {
        const po = PREORDERS[r.handle];
        const coming = po?.colors.includes(r.color) ? po : null;
        return (
          <Link key={r.handle} href={`/products/${r.handle}?color=${encodeURIComponent(r.color)}`} className="tl-now-tile">
            <Image src={r.image} alt={r.alt} fill quality={85} sizes="(max-width: 767px) 60vw, 34vw" className="tl-now-img" style={{ objectPosition: r.position }} />
            <span className="tl-now-tag">{coming ? 'restocking' : 'back in stock'}</span>
            <span className="tl-now-copy">
              <span className="tl-display">{r.name}</span>
              <span className="tl-now-what">{r.what} · {priceLabel(prices[r.handle])}</span>
              <span className="tl-now-go">{coming ? 'preorder now' : 'shop now'}</span>
              {coming && <span className="tl-now-ship">ships {shortMonths(coming.shipWindow)}</span>}
            </span>
          </Link>
        );
      })}
      {WAITLIST_PROMO && (
        <Link href="/next" className="tl-now-tile tl-now-next">
          <Image src="/images-2/next/lookout.jpg" alt="Two friends from behind, looking up at mountains wrapped in clouds" fill quality={85} sizes="(max-width: 767px) 100vw, 40vw" className="tl-now-img" style={{ objectPosition: 'center bottom' }} />
          <span className="tl-now-tag">in development</span>
          <span className="tl-now-copy">
            <span className="tl-display">our next collection</span>
            <span className="tl-now-what">see it first and shop before everyone else</span>
            <span className="tl-now-go">join the waitlist</span>
          </span>
        </Link>
      )}
    </section>
  );
}
