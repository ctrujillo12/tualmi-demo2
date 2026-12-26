'use client';

import CrashScreen from '@/components/CrashScreen';

/**
 * The root layout itself crashed (header, footer, popup, or one of their
 * files). This replaces the whole document, so it brings its own <html> and
 * <body> and can't rely on globals.css or the layout's fonts.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#FAF6EC' }}>
        <CrashScreen error={error} />
      </body>
    </html>
  );
}
