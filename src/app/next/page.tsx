import type { Metadata } from 'next';
import NextDropPage from '@/components/NextDropPage';
import { DEFAULT_OG, DEFAULT_TWITTER } from '@/lib/og';

// Server component so the page can carry its own link preview. Everything on it
// lives in NextDropPage. Nothing here, or in the preview image, says what the
// pieces are: keep it that way until the reveal.
const TITLE = 'Something new is coming | Tualmi';
const DESCRIPTION = 'Get on the list to see it first, vote on the details, and shop before everyone else.';
const IMAGE = '/og/next-og.jpg';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/next' },
  openGraph: {
    ...DEFAULT_OG,
    url: '/next',
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: IMAGE, width: 1200, height: 630, alt: 'Something new is coming' }],
  },
  twitter: { ...DEFAULT_TWITTER, title: TITLE, description: DESCRIPTION, images: [IMAGE] },
};

export default function Page() {
  return <NextDropPage />;
}
