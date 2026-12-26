'use client';

import { useEffect } from 'react';
import { BUSINESS } from '@/lib/business';

const RELOAD_KEY = 'tualmi_crash_reload';
/** One automatic reload per this window, so a file that stays missing can't loop. */
const RELOAD_WINDOW_MS = 5 * 60_000;

const sans  = 'var(--font-montserrat), system-ui, sans-serif';
const serif = 'var(--font-display), Georgia, serif';
const maroon = '#34402B';
const soft   = '#6F6B54';

/** A script or stylesheet that didn't download, as opposed to a bug in our code. */
function isFailedDownload(error: Error): boolean {
  return error.name === 'ChunkLoadError' || /loading (css )?chunk .+ failed/i.test(error.message);
}

/** True at most once per window. False if storage is blocked: no record, no auto-reload. */
function claimReload(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (Date.now() - last < RELOAD_WINDOW_MS) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

/**
 * What a shopper sees instead of Next's bare "Application error" screen.
 * Shared by app/error.tsx (a page crashed) and app/global-error.tsx (the root
 * layout crashed).
 *
 * A failed download is usually a network blip, so that case reloads once by
 * itself. A real bug would just crash again, so it waits for the button.
 */
export default function CrashScreen({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error('[crash]', error);
    if (isFailedDownload(error) && claimReload()) window.location.reload();
  }, [error]);

  return (
    <div
      style={{
        minHeight: '70vh', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', textAlign: 'center',
        gap: '16px', padding: '48px 24px', fontFamily: sans, color: maroon,
      }}
    >
      <h1 style={{ fontFamily: serif, fontWeight: 400, fontSize: '40px', lineHeight: 1.1, margin: 0 }}>
        this page didn’t load
      </h1>
      <p style={{ fontSize: '14px', lineHeight: 1.8, color: soft, margin: 0, maxWidth: '360px' }}>
        Reloading usually fixes it. If it doesn’t, email us at{' '}
        <a href={`mailto:${BUSINESS.email}`} style={{ color: maroon, textDecoration: 'underline' }}>
          {BUSINESS.email}
        </a>.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        style={{
          fontFamily: sans, fontWeight: 700, fontSize: '14px', color: '#FAF6EC',
          background: maroon, border: 0, borderRadius: '999px', padding: '14px 32px', cursor: 'pointer',
        }}
      >
        reload the page
      </button>
      {/* Plain <a>: a full page load, because client-side routing may be what broke. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" style={{ fontSize: '14px', color: soft, textDecoration: 'underline' }}>go to the homepage</a>
    </div>
  );
}
