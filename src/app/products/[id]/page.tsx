import CommunityRow from '@/components/CommunityRow';
import { itemsForProduct } from '@/lib/community';
import type { Metadata } from 'next';
import { redirect, notFound } from 'next/navigation';
import ProductDetailClient from '@/components/ProductDetailClient';
import { getProduct } from '@/lib/products';
import type { Product } from '@/types';
import { getSummary } from '@/lib/reviews';
import { finishRefreshes } from '@/lib/finishRefreshes';
import ProductReviews from '@/components/ProductReviews';
import AlsoLike from '@/components/AlsoLike';
import { FREE_SHIPPING_THRESHOLD, FLAT_SHIPPING_CENTS } from '@/lib/shipping';
import { PRODUCT_COLORS, PRODUCT_COLOR_IMAGES } from '@/lib/productColors';
import { isColorSoldOut } from '@/lib/inventory';

// Full product pages: the shorts and pant. Anything else redirects to the preview.
// Single source of truth — see lib/catalog.ts.
import { DETAIL_HANDLES, hasDetailPage } from '@/lib/catalog';
import { shipPhrase, isPreorderHandle, HANDLING_DAYS, TRANSIT_DAYS } from '@/lib/shipWindow';
import { RETURN_WINDOW_DAYS } from '@/lib/business';
import { PRODUCT_DETAILS } from '@/lib/productDetails';
import { SITE_URL } from '@/lib/site';

// NOTE ON LINK PREVIEWS
// The `openGraph` block is what Instagram, iMessage, Linktree, WhatsApp etc.
// show when someone shares the link. Without it these pages fall back to the
// site-wide image in app/layout.tsx, so every product link previewed
// identically. The images live in public/og/ and are regenerated with
// `python3 scripts/make-og-images.py`.
const OG_BASE = {
  siteName: 'Tualmi',
  type: 'website' as const,
};

const PAGE_METADATA: Record<string, Metadata> = {
  'trailblazing-tote': {
    title: 'trailblazing club tote — 100% organic cotton tote bag',
    description:
      'The Tualmi Trailblazing Club Tote: a roomy 100% organic cotton tote with our own artwork, designed in LA. Our very first product.',
    alternates: { canonical: '/products/trailblazing-tote' },
    openGraph: {
      ...OG_BASE,
      title: 'The Trailblazing Club Tote | Tualmi',
      description: '100% organic cotton tote with our own Trailblazing Club artwork. Our very first product.',
      url: '/products/trailblazing-tote',
      images: [{ url: '/images-2/tote/web/tote-1.jpg', width: 1600, height: 2400, alt: 'The Trailblazing Club Tote carried with flowers' }],
    },
  },
  'sierra-shorts': {
    title: 'sierra shorts — women’s recycled nylon hiking shorts',
    description:
      'Mid-rise, relaxed-fit women’s hiking shorts in 100% recycled nylon: fast-dry, water-repellent, ultra-light, with deep pockets that fit your whole phone. In Jam, Picnic and Confetti, sizes XXS–XXL.',
    alternates: { canonical: '/products/sierra-shorts' },
    openGraph: {
      ...OG_BASE,
      title: 'The Sierra Shorts | Tualmi',
      description:
        'Hiking shorts in 100% recycled nylon: fast-dry, water-repellent, with pockets that fit your whole phone. In Picnic, Jam and Confetti.',
      url: '/products/sierra-shorts',
      images: [{ url: '/og/sierra-shorts-og.jpg', width: 1200, height: 630, alt: 'Four women in Tualmi Sierra Shorts in Confetti, Jam and Picnic' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'The Sierra Shorts | Tualmi',
      description: 'Hiking shorts in 100% recycled nylon, with pockets that fit your whole phone.',
      images: ['/og/sierra-shorts-og.jpg'],
    },
  },
  'juniper-pant': {
    title: 'juniper pant — women’s flare cargo hiking pants',
    description:
      `Women’s flare cargo hiking pants with a fold-over waist, snap cargo pockets, 4-way stretch and a 29" inseam. In Birch and Olive, sizes XXS–XXL. Made in a WRAP-certified facility. In stock, ${shipPhrase()}.`,
    alternates: { canonical: '/products/juniper-pant' },
    openGraph: {
      ...OG_BASE,
      title: 'The Juniper Pant | Tualmi',
      description:
        'Flare cargo hiking pants with real pockets and a fold-over waist. Roomy through the hip and thigh, in Birch and Olive.',
      url: '/products/juniper-pant',
      images: [{ url: '/og/juniper-pant-og.jpg', width: 1200, height: 630, alt: 'Tualmi Juniper Pants in Birch and Olive' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'The Juniper Pant | Tualmi',
      description: 'Flare cargo hiking pants with real pockets and a fold-over waist.',
      images: ['/og/juniper-pant-og.jpg'],
    },
  },
};

/**
 * Regenerate this page at most every 5 minutes.
 *
 * Without this the page is prerendered at build time and never re-rendered,
 * because generateStaticParams below makes it fully static. Publishing a review
 * in Supabase would then change nothing on the live site until the next deploy
 * — which is exactly what happened: the review was published and the page went
 * on serving "write the first review" from the build output.
 *
 * The review read has its own 60s cache (lib/reviews.ts), so this is the outer
 * of two windows and the one that actually decides how stale the page can be.
 */
export const revalidate = 300;

export function generateStaticParams() {
  return [
    { id: 'sierra-shorts' },
    { id: 'juniper-pant' },
    { id: 'trailblazing-tote' },
  ];
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  // No silent fallback to the shorts: an id with no entry used to ship
  // <title>sierra shorts</title> and a canonical pointing at the shorts,
  // self-canonicalising a different product onto it. Masked today because
  // hasDetailPage() redirects first, but it would go live the moment a third
  // product is added without its metadata.
  return PAGE_METADATA[id] ?? {};
}

/**
 * The colorway a Shopify variant id belongs to.
 *
 * Google Shopping links each product as /products/<handle>?variant=<id>, the
 * Shopify convention. This site selects colorways by ?color=, so without this
 * every variant link opened on the default colorway: an Olive ad landed on
 * Birch. Variant titles read "Olive / M"; whichever part names a known
 * colorway wins, so the option order in Shopify doesn't matter.
 */
function colorForVariant(product: Product, variantId: string | undefined): string | undefined {
  if (!variantId || !/^\d+$/.test(variantId)) return undefined;
  const v = product.variants?.find((x) => x.id.endsWith(`/${variantId}`));
  if (!v) return undefined;
  const names = (PRODUCT_COLORS[product.handle ?? product.id] ?? []).map((c) => c.name.toLowerCase());
  return v.title.split(' / ').find((part) => names.includes(part.trim().toLowerCase()))?.trim();
}

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ color?: string; variant?: string }>;
}) {
  const { id } = await params;
  const { color, variant } = await searchParams;

  // ── Anything without a full detail page redirects to the landing preview ──
  if (!hasDetailPage(id)) {
    redirect('/#collection');
  }

  // ── Full product page: shorts & pant ──
  // Lets the cached reads below finish refreshing after the response is sent.
  finishRefreshes();

  // Started together rather than chained: reviews don't depend on the product,
  // and awaiting them in sequence would add their latency to a page that
  // already waits on Shopify. The review read is cached for five minutes and
  // never throws — an outage costs the review section, not the page.
  //
  // The cross-sell row at the bottom joins the same batch. Its products are
  // fetched here rather than inside <AlsoLike> so they overlap with the two
  // requests this page already makes instead of adding a third round-trip
  // after them — the section is below the fold, and nothing below the fold
  // has earned the right to delay the hero.
  const siblings = DETAIL_HANDLES.filter((h) => h !== id);
  const [product, reviewSummary, alsoLike] = await Promise.all([
    getProduct(id),
    getSummary(id),
    // Individually caught: a sibling that fails to resolve costs its own tile,
    // not the product page it was recommended on.
    Promise.all(siblings.map((h) => getProduct(h).catch(() => null))).then((ps) =>
      ps.filter((sp): sp is NonNullable<typeof sp> => sp !== null),
    ),
  ]);
  if (!product) {
    notFound();
  }

  // Availability was hardcoded to PreOrder, so Google kept advertising
  // "pre-order" on products that had been shipping for weeks — and would go on
  // advertising it after they sold out. Derived from the live variants instead.
  const anySellable = (product!.variants ?? []).some((v) => v.availableForSale);

  // Shopify's answer is not the last word. Stock can be loaded in Shopify
  // while the boxes are still on a truck, and that is exactly the case this
  // guards: the pant had inventory and no `preorder` tag, so Shopify said in
  // stock and this page repeated it. PREORDER_HANDLES can override downward —
  // never upward, so it can only ever make the claim more cautious.
  const isPreorder = product!.isPreorder || isPreorderHandle(product!.handle ?? id);

  const availability =
    isPreorder ? 'https://schema.org/PreOrder'
    // No Shopify data (offline fallback) — don't announce a sold-out store to
    // Google on the strength of one failed request.
    : !product!.variants?.length ? 'https://schema.org/InStock'
    : anySellable ? 'https://schema.org/InStock'
    : 'https://schema.org/OutOfStock';

  // availabilityDate is ONLY meaningful for preorder and backorder. Nothing is
  // a preorder today, so it is omitted rather than emitted beside InStock,
  // which Google reads as contradictory. isPreorderHandle() is still consulted
  // above, so this comes back on its own if a handle is ever re-listed.

  // ── STRUCTURED DATA ────────────────────────────────────────────────────────
  // One ProductGroup per page, with a Product per COLORWAY under hasVariant.
  // This follows Google's own ProductGroup example: the offers live on the
  // variants, not on the group. Emitting both would describe the same thing
  // twice at two levels and is how you get "duplicate field" warnings.
  //
  // Colorways, not every size. The colorways are what have their own images
  // and their own URL (?color=), which is what a variant entity is FOR. Sizes
  // share both, so 21 size-variants would be 21 near-identical objects
  // pointing at one page.
  //
  // If a product ever has no colorway entry, the group collapses back to a
  // plain Product with a single Offer -- see the ternary at the bottom.
  const SITE_ORIGIN = 'https://www.tualmi.com';

  /**
   * Absolute URL for an image, WITHOUT double-prefixing one that is already
   * absolute.
   *
   * This is not hypothetical tidiness. product.images comes from Shopify and
   * holds absolute cdn.shopify.com URLs; PRODUCT_COLOR_IMAGES holds paths
   * relative to our own /public. Blindly prefixing produced
   *
   *   https://tualmi.comhttps://cdn.shopify.com/s/files/.../birch-front-1.jpg
   *
   * which Search Console reported as `Invalid URL in field "image"` -- a
   * CRITICAL merchant-listing error, so the page was ineligible for product
   * rich results entirely. It survived local testing because the offline
   * fallback in lib/products.ts uses relative paths, so the bug only appears
   * when Shopify actually answers.
   */
  const abs = (u: string) =>
    /^https?:\/\//i.test(u) ? u
    // Protocol-relative ("//cdn.shopify.com/..."). Fine in an <img>, not fine
    // in structured data, which wants a fully-qualified URL.
    : u.startsWith('//') ? `https:${u}`
    : `${SITE_ORIGIN}${u}`;
  const canonicalUrl = `${SITE_ORIGIN}/products/${product!.handle ?? id}`;
  const priceStr = (product!.price / 100).toFixed(2);

  // Shared by every Offer on the page. Both blocks are what Merchant Center
  // asks for, and both are DERIVED: the threshold and the flat rate come from
  // lib/shipping.ts, so the markup cannot promise a number the cart doesn't.
  const offerPolicies = {
    // From lib/business.ts, same as the on-page accordion and the policy page.
    hasMerchantReturnPolicy: {
      '@type': 'MerchantReturnPolicy',
      applicableCountry: 'US',
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: RETURN_WINDOW_DAYS,
      returnMethod: 'https://schema.org/ReturnByMail',
      // Returns are free (we cover return postage), so Google's FreeReturn.
      // If that ever changes, use ReturnShippingFees plus a
      // returnShippingFeesAmount.
      returnFees: 'https://schema.org/FreeReturn',
    },
    shippingDetails: {
      '@type': 'OfferShippingDetails',
      shippingRate: {
        '@type': 'MonetaryAmount',
        value: (FLAT_SHIPPING_CENTS / 100).toFixed(2),
        currency: 'USD',
      },
      shippingDestination: {
        '@type': 'DefinedRegion',
        addressCountry: 'US',
      },
      // Free over the threshold. Stated as a second, $0 rate that only applies
      // above it, which is how Google models a spend-based free-shipping rule.
      freeShippingThreshold: {
        '@type': 'DeliveryChargeSpecification',
        appliesToDeliveryMethod: 'https://purl.org/goodrelations/v1#DeliveryModeMail',
        eligibleTransactionVolume: {
          '@type': 'PriceSpecification',
          minPrice: (FREE_SHIPPING_THRESHOLD / 100).toFixed(2),
          priceCurrency: 'USD',
        },
      },
      deliveryTime: {
        '@type': 'ShippingDeliveryTime',
        handlingTime: {
          '@type': 'QuantitativeValue',
          // Preorders are the exception and are already declared by the
          // PreOrder availability above; this is the in-stock path.
          minValue: isPreorder ? 7 : HANDLING_DAYS.min,
          maxValue: isPreorder ? 21 : HANDLING_DAYS.max,
          unitCode: 'DAY',
        },
        transitTime: {
          '@type': 'QuantitativeValue',
          minValue: TRANSIT_DAYS.min,
          maxValue: TRANSIT_DAYS.max,
          unitCode: 'DAY',
        },
      },
    },
  } as const;

  const ratingBlock = reviewSummary.showSummary
    ? {
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: reviewSummary.average,
          reviewCount: reviewSummary.count,
        },
        review: reviewSummary.reviews.slice(0, 5).map((r) => ({
          '@type': 'Review',
          reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5 },
          author: { '@type': 'Person', name: r.name },
          datePublished: r.date,
          reviewBody: r.body,
        })),
      }
    : {};

  // ── Facts an AI assistant needs to place the product ──────────────────
  // What it is, who it's for and what it's made of. All three come from
  // lib/productDetails.ts, the same file the on-page spec list reads, so the
  // markup cannot claim a fabric the page doesn't. `material` is the shell
  // only: the pant's knit waistband is listed on the page, not here.
  const detail = PRODUCT_DETAILS[product!.handle ?? id];
  const descriptiveFacts = {
    ...(detail?.descriptor ? { category: detail.descriptor } : {}),
    ...(detail?.shell ? { material: detail.shell } : {}),
    audience: {
      '@type': 'PeopleAudience',
      suggestedGender: 'female',
    },
  };

  // FAQPage from the same Q&A the page renders in "questions we get". Google
  // no longer shows FAQ rich results for most stores, so this is not for a
  // SERP feature; it hands the answers to anything reading the page (AI
  // Overviews, ChatGPT, Perplexity) as clean question/answer pairs.
  const faqJsonLd = detail?.faq?.length
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: detail.faq.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      }
    : null;

  const colorways = PRODUCT_COLORS[product!.handle ?? id] ?? [];
  const colorImages = PRODUCT_COLOR_IMAGES[product!.handle ?? id] ?? {};

  const hasVariant = colorways.map((c) => {
    // Per-colorway availability, not the product's. A sold-out colorway that
    // advertises itself as in stock is the single most reportable thing a
    // product feed can do.
    const soldOut = isPreorder ? false : isColorSoldOut(product!, c.name);
    const variantUrl = `${canonicalUrl}?color=${encodeURIComponent(c.name)}`;
    const img = colorImages[c.name]?.[0] ?? product!.images[0];
    return {
      '@type': 'Product',
      name: `${product!.name} in ${c.name}`,
      color: c.name,
      ...descriptiveFacts,
      // Google lists a variant with no description as a (non-critical) gap.
      description: product!.description,
      image: abs(img),
      url: variantUrl,
      size: product!.sizes,
      offers: {
        '@type': 'Offer',
        price: priceStr,
        priceCurrency: 'USD',
        availability: isPreorder
          ? 'https://schema.org/PreOrder'
          : soldOut
            ? 'https://schema.org/OutOfStock'
            : availability,
        url: variantUrl,
        ...offerPolicies,
      },
    };
  });

  const productJsonLd = hasVariant.length
    ? {
        '@context': 'https://schema.org',
        '@type': 'ProductGroup',
        name: product!.name,
        description: product!.description,
        brand: { '@type': 'Brand', name: 'Tualmi', url: SITE_URL },
        ...descriptiveFacts,
        image: abs(product!.images[0]),
        url: canonicalUrl,
        productGroupID: product!.handle ?? id,
        variesBy: ['https://schema.org/color', 'https://schema.org/size'],
        hasVariant,
        // The rating is the GROUP's: reviews are collected per product, not
        // per colorway, and splitting one pool across two variants would
        // report each colorway as having half the reviews it has.
        ...ratingBlock,
      }
    : {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product!.name,
        description: product!.description,
        brand: { '@type': 'Brand', name: 'Tualmi', url: SITE_URL },
        ...descriptiveFacts,
        image: abs(product!.images[0]),
        offers: {
          '@type': 'Offer',
          price: priceStr,
          priceCurrency: 'USD',
          availability,
          url: canonicalUrl,
          ...offerPolicies,
        },
        ...ratingBlock,
      };

  // Breadcrumbs. Home > Shop > this product, matching the trail the nav now
  // actually offers -- /collections is a real page as of this change, so this
  // is not a breadcrumb to somewhere a visitor cannot go, which Google treats
  // as a violation.
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN },
      { '@type': 'ListItem', position: 2, name: 'Shop', item: `${SITE_ORIGIN}/collections` },
      { '@type': 'ListItem', position: 3, name: product!.name, item: canonicalUrl },
    ],
  };

  return (
    <main className="pdp-main">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      )}
      <ProductDetailClient
        product={product!}
        initialColor={color ?? colorForVariant(product!, variant)}
        reviews={reviewSummary}
      />
      <ProductReviews summary={reviewSummary} productHandle={id} />
      {itemsForProduct(product!.handle ?? id).length > 0 && (
        <section className="tl-section tl-section-row pdp-outthere">
          <div className="tl-section-head">
            <h2 className="tl-h2">out there</h2>
          </div>
          <CommunityRow items={itemsForProduct(product!.handle ?? id)} />
        </section>
      )}
      {/* Last, on purpose. Somebody still reading the reviews has not decided
          yet; somebody past them has, one way or the other, and that is the
          moment a different product is a suggestion rather than an
          interruption. */}
      <AlsoLike products={alsoLike} />
    </main>
  );
}
