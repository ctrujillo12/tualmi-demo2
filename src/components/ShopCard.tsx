import Image from 'next/image';
import Link from 'next/link';
import QuickAdd from '@/components/QuickAdd';
import { isColorwayRunningLow } from '@/lib/inventory';
import { LOW_STOCK_LABEL } from '@/lib/lowStock';
import { preorderSizes } from '@/lib/preorder';
import { priceLabel, type DropProduct } from '@/lib/dropProducts';
import { SHOP_COVERS } from '@/lib/community';
import { photoAlt } from '@/lib/photoAlt';
import type { Product } from '@/types';
import { SalePrice, SaleRibbon } from '@/components/SalePrice';

/**
 * One colorway in a shop grid: on-body photo first, the studio frame on hover,
 * then name, color, price and quick add. Shared by the homepage and /collections.
 */
export default function ShopCard({
  drop,
  colorway,
  product,
  sizes = '(max-width: 899px) 50vw, 25vw',
  cover: coverProp,
  what,
}: {
  drop: DropProduct;
  colorway: DropProduct['colorways'][number];
  product: Product | null;
  sizes?: string;
  /** Lead photo, instead of the usual one for this colorway. */
  cover?: string;
  /** Plain words for what it is, e.g. "flare hiking pants". */
  what?: string;
}) {
  const name = drop.name.replace(/^the /, '');
  const price = product?.price ?? drop.price;
  const compareAt = product?.compareAtPrice;
  const onSale = compareAt !== undefined && compareAt > price;
  const cover = coverProp ?? SHOP_COVERS[drop.handle]?.[colorway.color] ?? colorway.image;
  const runningLow = isColorwayRunningLow(product, colorway.color);
  // Any size of this colorway selling as a preorder right now (lib/preorderConfig.ts
  // + live Shopify stock). Goes away on its own once the restock is received.
  const onPreorder = !!product && preorderSizes(product, colorway.color).length > 0;
  return (
    <div className="shop-card">
      <Link href={`/products/${drop.handle}?color=${encodeURIComponent(colorway.color)}`} className="shop-card-link">
        <div className="shop-card-photo">
          <Image src={cover} alt={photoAlt(cover, `${name} in ${colorway.color}`)} fill sizes={sizes} className="shop-card-img" />
          {cover !== colorway.image && (
            <Image src={colorway.image} alt="" fill sizes={sizes} className="shop-card-img shop-card-img-alt" />
          )}
          {onPreorder ? (
            <span className="stock-tag stock-tag--card stock-tag--preorder">restocking · preorder</span>
          ) : (
            runningLow && <span className="stock-tag stock-tag--card">{LOW_STOCK_LABEL}</span>
          )}
          {/* Black Friday: this item's own tier, e.g. "15% off" (lib/blackFriday.ts). */}
          <SaleRibbon cents={price} />
        </div>
        <p className="shop-card-name">{name}</p>
        {what && <p className="shop-card-what">{what}</p>}
        <p className="shop-card-meta">
          <span className="shop-card-swatch" style={{ background: colorway.swatch }} />
          {colorway.color.toLowerCase()}
        </p>
        <p className="shop-card-price">
          <SalePrice cents={price} compareAt={onSale ? compareAt : undefined} />
        </p>
      </Link>
      <QuickAdd product={product} color={colorway.color} accent="#34402B" sizeVariant="link" />
    </div>
  );
}
