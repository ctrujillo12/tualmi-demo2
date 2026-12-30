import { after } from 'next/server';
import { workAsyncStorage } from 'next/dist/server/app-render/work-async-storage.external';

/**
 * Keep the server awake until this request's background cache refreshes finish.
 *
 * Cached reads (reviews from Supabase, products from Shopify) serve the old
 * copy instantly and refresh it after the response. Vercel freezes the function
 * once the response is sent unless it is told to wait. Next.js tells it to on a
 * full page load, but NOT on a client-side navigation (someone clicking a
 * product link inside the site) — see generateDynamicFlightRenderResult in
 * next/dist/server/app-render/app-render.js. Still true in 15.5.31.
 *
 * So those refreshes were frozen mid-request and "timed out" the moment the
 * next visitor woke the server, however long the timeout was. That was ~480
 * review errors in the last week of December 2026.
 *
 * Call this from any dynamic page that uses cached reads. after() runs once the
 * response has been sent, so shoppers never wait on it. workAsyncStorage is a
 * Next internal with no public equivalent: re-check this when upgrading Next.
 */
export function finishRefreshes(): void {
  after(async () => {
    const pending = workAsyncStorage.getStore()?.pendingRevalidates;
    await Promise.allSettled(Object.values(pending ?? {}));
  });
}
