'use client';

import { useXmasCutoff, XMAS_CUTOFF_LABEL } from '@/lib/holiday';
import type { CSSProperties } from 'react';

const sans   = 'var(--font-montserrat), system-ui, sans-serif';
const maroon = '#34402B';

/**
 * "Order by Mon, Dec 14 for Christmas" callout. Renders nothing after the
 * cutoff (lib/holiday.ts).
 *
 * `preorder`: the shopper is looking at / holding a preorder item, which won't
 * make it. Says so plainly instead of implying the date covers it.
 */
export default function HolidayCutoffNote({
  preorder = false,
  style,
}: {
  preorder?: boolean;
  style?: CSSProperties;
}) {
  const active = useXmasCutoff();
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
      <strong>✦ order by {XMAS_CUTOFF_LABEL}</strong> for US delivery by Christmas.
      {preorder && (
        <> Preorder items ship later and <strong>won&apos;t arrive by Christmas</strong>.</>
      )}
    </div>
  );
}
