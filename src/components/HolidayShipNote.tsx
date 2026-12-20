'use client';

import { useHolidayShip, HOLIDAY_SHIP_LABEL } from '@/lib/holiday';
import type { CSSProperties } from 'react';

const sans   = 'var(--font-montserrat), system-ui, sans-serif';
const maroon = '#34402B';

/**
 * "New orders ship Jan 4–5" callout for the holiday break. Renders nothing
 * once the break is over (lib/holiday.ts).
 *
 * `preorder`: the shopper is looking at / holding a preorder item, which ships
 * on its own window rather than Jan 4–5.
 */
export default function HolidayShipNote({
  preorder = false,
  style,
}: {
  preorder?: boolean;
  style?: CSSProperties;
}) {
  const active = useHolidayShip();
  if (!active) return null;
  return (
    <div
      role="note"
      style={{
        background: '#F3F0E2',
        border: '1.5px solid #E6DFCC',
        borderRadius: '12px',
        padding: '10px 14px',
        fontFamily: sans,
        fontSize: '13px',
        fontWeight: 500,
        lineHeight: 1.6,
        color: maroon,
        ...style,
      }}
    >
      <strong>✦ holiday shipping:</strong> new orders placed now ship out <strong>{HOLIDAY_SHIP_LABEL}</strong>.
      {preorder && <> Preorder items ship on their own preorder date.</>}
    </div>
  );
}
