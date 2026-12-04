'use client';

import Link from 'next/link';
import { RETURN_WINDOW_DAYS, BUSINESS } from '@/lib/business';
import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties, ChangeEvent } from 'react';
import type { Product } from '@/types';
import { DETAIL_HANDLES } from '@/lib/catalog';
import { availability } from '@/lib/inventory';
import { preorderOffer } from '@/lib/preorder';

const sans   = 'var(--font-montserrat), system-ui, sans-serif';
const maroon = '#34402B';
const soft   = '#6F6B54';
const blush  = '#FAF6EC';
const rule   = '#E6DFCC';

type RequestType = 'size' | 'color' | 'refund' | 'issue' | 'cancel';

const OPTIONS: { value: RequestType; label: string; hint?: string }[] = [
  { value: 'size',   label: 'swap for a different size', hint: 'fastest way to get the right fit' },
  { value: 'color',  label: 'swap for a different color or style' },
  { value: 'refund', label: 'return for a refund' },
  { value: 'issue',  label: 'my order arrived wrong or damaged' },
  // The returns policy tells people to cancel through this form, so the option
  // has to exist here — including for preorders, which are cancellable right
  // up until they ship.
  { value: 'cancel', label: 'cancel my order', hint: 'available any time before it ships' },
];

const REQUEST_LABEL: Record<RequestType, string> = {
  size:   'Size exchange',
  color:  'Color/style exchange',
  refund: 'Return for refund',
  issue:  'Wrong or damaged item',
  cancel: 'Order cancellation',
};

/**
 * What a customer can swap INTO, from the same live Shopify stock the product
 * pages read. Sold-out options are shown but disabled, so she can see the size
 * exists and just isn't available, rather than wondering where it went.
 *
 * Follows lib/inventory.ts's rule: "unknown" (Shopify unreachable, no such
 * variant) is treated as available. The team reviews every request by hand
 * anyway, and a form that refuses every exchange because Shopify hiccuped is
 * worse than one that occasionally needs a follow-up email.
 */
type WantOption = { value: string; label: string; disabled: boolean; preorderShips?: string };

function wantOption(product: Product, color: string, size: string | undefined, label: string): WantOption {
  const a = availability(product, color, size);
  if (a.status === 'sold-out') return { value: label, label: `${label} (sold out)`, disabled: true };
  const pre = preorderOffer(product, color, size);
  if (pre) {
    return {
      value: label,
      label: `${label} (not in stock yet: preorder, ships ${pre.shipWindow})`,
      disabled: false,
      preorderShips: pre.shipWindow,
    };
  }
  return { value: label, label, disabled: false };
}

function realSizes(p: Product): string[] {
  return (p.sizes ?? []).filter((s) => s && s !== 'One Size');
}

const labelStyle: CSSProperties = {
  display: 'block',
  fontFamily: sans,
  fontSize: '13px',
  fontWeight: 600,
  color: maroon,
  textTransform: 'lowercase',
  letterSpacing: '0.01em',
  marginBottom: '7px',
};

const inputStyle: CSSProperties = {
  width: '100%',
  padding: '12px 18px',
  borderRadius: '14px',
  border: `1.5px solid ${rule}`,
  outline: 'none',
  background: '#fff',
  fontFamily: sans,
  fontSize: '15px',
  fontWeight: 500,
  color: '#5c3a45',
};

const selectStyle: CSSProperties = { ...inputStyle, appearance: 'none', cursor: 'pointer' };

export default function ExchangesPage() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    orderNumber: '',
    requestType: 'size' as RequestType,
    item: '',
    handle: '',
    colorHave: '',
    colorWant: '',
    sizeHave: '',
    sizeWant: '',
    reason: '',
  });
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  // Live products for the pickers. null = still loading; [] = couldn't load,
  // in which case the form falls back to free-text fields like before.
  const [products, setProducts] = useState<Product[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/products?handles=${DETAIL_HANDLES.join(',')}`)
      .then((r) => r.json())
      .then((d) => alive && setProducts((d?.products ?? []).filter((p: Product) => realSizes(p).length)))
      .catch(() => alive && setProducts([]));
    return () => { alive = false; };
  }, []);

  const isExchange = form.requestType === 'size' || form.requestType === 'color';
  const usePickers = isExchange && !!products?.length;
  const product = products?.find((p) => (p.handle ?? p.id) === form.handle);

  const wantOptions: WantOption[] = useMemo(() => {
    if (!product || !form.colorHave) return [];
    if (form.requestType === 'size') {
      return realSizes(product)
        .filter((s) => s !== form.sizeHave)
        .map((s) => wantOption(product, form.colorHave, s, s));
    }
    if (form.requestType === 'color' && form.sizeHave) {
      return product.colors
        .filter((c) => c !== form.colorHave)
        .map((c) => wantOption(product, c, form.sizeHave, c));
    }
    return [];
  }, [product, form.requestType, form.colorHave, form.sizeHave]);

  const wantKey = form.requestType === 'color' ? 'colorWant' : 'sizeWant';
  const nothingToSwapTo =
    usePickers && wantOptions.length > 0 && wantOptions.every((o) => o.disabled);

  // Changing an upstream choice invalidates the "want" pick.
  const pick = (k: 'handle' | 'colorHave' | 'sizeHave' | 'requestType') => (
    e: ChangeEvent<HTMLSelectElement>
  ) =>
    setForm((f) => ({
      ...f,
      [k]: e.target.value,
      sizeWant: '',
      colorWant: '',
      ...(k === 'handle' ? { colorHave: '', sizeHave: '' } : {}),
    }));

  const set = (k: keyof typeof form) => (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email);
  const pickersComplete =
    !usePickers || (!!product && !!form.colorHave && !!form.sizeHave && !!form[wantKey]);
  const canSubmit =
    form.name.trim() && validEmail && form.orderNumber.trim() && form.reason.trim() && pickersComplete;

  async function handleSubmit() {
    if (!canSubmit || status === 'loading') return;
    setStatus('loading');
    try {
      const res = await fetch('/api/returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          item: usePickers && product
            ? `${product.name} in ${form.colorHave}, size ${form.sizeHave}`
            : form.item,
          handle: usePickers ? form.handle : '',
          requestType: REQUEST_LABEL[form.requestType],
        }),
      });
      if (res.ok) {
        setStatus('success');
      } else {
        const d = await res.json().catch(() => null);
        setErrorMsg(d?.error ?? '');
        setStatus('error');
      }
    } catch {
      setErrorMsg('');
      setStatus('error');
    }
  }

  return (
    <main style={{ backgroundColor: blush, minHeight: '100vh', padding: 'clamp(96px, 13vw, 140px) clamp(20px, 6vw, 48px) clamp(64px, 9vw, 110px)' }}>
      <div style={{ maxWidth: '620px', margin: '0 auto' }}>

        {status === 'success' ? (
          <div style={{ textAlign: 'center', padding: 'clamp(20px, 6vw, 48px) 0' }}>
            <h1 style={{ fontFamily: 'var(--font-display), Georgia, serif', fontWeight: 400, fontSize: 'clamp(35.8px, 6.4vw, 51.2px)', color: maroon, margin: '0 0 16px', textTransform: 'lowercase', letterSpacing: '-0.015em' }}>
              got it — thank you!
            </h1>
            <p style={{ fontFamily: sans, fontSize: '16px', fontWeight: 500, lineHeight: 1.8, color: soft, margin: '0 auto', maxWidth: '440px' }}>
              your request is in, and a real human on our team will get back to you at{' '}
              <span style={{ color: maroon, fontWeight: 600 }}>{form.email}</span> within 1–2 business
              days to sort everything out. hang tight, trailblazer ✦
            </p>
            <Link href="/" style={{ display: 'inline-block', marginTop: '28px', fontFamily: sans, fontSize: '14px', fontWeight: 600, color: maroon, textTransform: 'lowercase', textUnderlineOffset: '4px' }}>
              back home →
            </Link>
          </div>
        ) : (
          <>
            {/* Intro */}
            <h1 style={{ fontFamily: 'var(--font-display), Georgia, serif', fontWeight: 400, fontSize: 'clamp(38.4px, 7.7vw, 58.9px)', color: maroon, margin: '0 0 14px', textTransform: 'lowercase', letterSpacing: '-0.015em' }}>
              let&apos;s make it right
            </h1>
            <p style={{ fontFamily: sans, fontSize: '16px', fontWeight: 500, lineHeight: 1.85, color: soft, margin: '0 0 14px' }}>
              stuff happens, and we want you in a pair you love. tell us a little about what&apos;s
              up and we&apos;ll take care of the rest, usually within {BUSINESS.responseTime}.
            </p>

            {/* Exchange nudge */}
            <div style={{ background: '#fff', border: `1.5px solid ${rule}`, borderRadius: '16px', padding: '16px 18px', margin: '0 0 32px' }}>
              <p style={{ fontFamily: sans, fontSize: '14px', fontWeight: 500, lineHeight: 1.7, color: '#7a5560', margin: 0 }}>
                psst, if it&apos;s just the fit, an <strong style={{ color: maroon }}>exchange</strong> is
                the quickest way to get you into the right size, and you won&apos;t have to reorder or
                wait on a refund. peek at the{' '}
                <Link href="/footer-pages/size-fit" style={{ color: maroon, fontWeight: 600 }}>size guide</Link>{' '}
                if you&apos;re between sizes.
              </p>
            </div>

            {/* Form */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <label style={labelStyle}>your name</label>
                <input style={inputStyle} value={form.name} onChange={set('name')} placeholder="first + last" />
              </div>

              <div>
                <label style={labelStyle}>email</label>
                <input style={inputStyle} type="email" value={form.email} onChange={set('email')} placeholder="so we can reach you" />
              </div>

              <div>
                <label style={labelStyle}>order number</label>
                <input style={inputStyle} value={form.orderNumber} onChange={set('orderNumber')} placeholder="e.g. #1024 — it's in your confirmation email" />
              </div>

              <div>
                <label style={labelStyle}>what can we do for you?</label>
                <select style={{ ...inputStyle, appearance: 'none', cursor: 'pointer' }} value={form.requestType} onChange={pick('requestType')}>
                  {OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}{o.hint ? ` (${o.hint})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {usePickers ? (
                <>
                  <div>
                    <label style={labelStyle}>which piece is it?</label>
                    <select style={selectStyle} value={form.handle} onChange={pick('handle')}>
                      <option value="">choose a piece</option>
                      {products!.map((p) => (
                        <option key={p.handle ?? p.id} value={p.handle ?? p.id}>{p.name.toLowerCase()}</option>
                      ))}
                    </select>
                  </div>

                  {product && (
                    <div style={{ display: 'flex', gap: '14px' }}>
                      <div style={{ flex: 1 }}>
                        <label style={labelStyle}>color you have</label>
                        <select style={selectStyle} value={form.colorHave} onChange={pick('colorHave')}>
                          <option value="">choose</option>
                          {product.colors.map((c) => <option key={c} value={c}>{c.toLowerCase()}</option>)}
                        </select>
                      </div>
                      <div style={{ flex: 1 }}>
                        <label style={labelStyle}>size you have</label>
                        <select style={selectStyle} value={form.sizeHave} onChange={pick('sizeHave')}>
                          <option value="">choose</option>
                          {realSizes(product).map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    </div>
                  )}

                  {product && form.colorHave && form.sizeHave && (
                    <div>
                      <label style={labelStyle}>
                        {form.requestType === 'size' ? 'size you\u2019d like' : 'color you\u2019d like'}
                      </label>
                      <select style={selectStyle} value={form[wantKey]} onChange={set(wantKey)}>
                        <option value="">choose</option>
                        {wantOptions.map((o) => (
                          <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>
                        ))}
                      </select>
                      {(() => {
                        const chosen = wantOptions.find((o) => o.value === form[wantKey]);
                        if (!chosen?.preorderShips) return null;
                        return (
                          <div style={{ background: '#fff', border: `1.5px solid ${rule}`, borderRadius: '14px', padding: '12px 16px', marginTop: '10px' }}>
                            <p style={{ fontFamily: sans, fontSize: '13px', fontWeight: 500, color: '#7a5560', margin: 0, lineHeight: 1.65 }}>
                              heads up: <strong style={{ color: maroon }}>{form[wantKey].toLowerCase()} isn&apos;t in stock right now.</strong>{' '}
                              it&apos;s on preorder and we expect it to ship {chosen.preorderShips}, so your
                              exchange will go out when the new stock lands. if you&apos;d rather not wait,
                              pick an in-stock option or choose return for a refund.
                            </p>
                          </div>
                        );
                      })()}
                      {nothingToSwapTo && (
                        <p style={{ fontFamily: sans, fontSize: '13px', color: '#7a5560', margin: '8px 0 0', lineHeight: 1.6 }}>
                          we&apos;re all out of every option right now, sorry! you can switch to{' '}
                          <strong style={{ color: maroon }}>return for a refund</strong> above instead.
                        </p>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <label style={labelStyle}>which piece is it?</label>
                    <input style={inputStyle} value={form.item} onChange={set('item')} placeholder="e.g. sierra shorts in jam" />
                  </div>

                  {form.requestType === 'size' && (
                    <div style={{ display: 'flex', gap: '14px' }}>
                      <div style={{ flex: 1 }}>
                        <label style={labelStyle}>size you have</label>
                        <input style={inputStyle} value={form.sizeHave} onChange={set('sizeHave')} placeholder="e.g. M" />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label style={labelStyle}>size you&apos;d like</label>
                        <input style={inputStyle} value={form.sizeWant} onChange={set('sizeWant')} placeholder="e.g. S" />
                      </div>
                    </div>
                  )}
                </>
              )}

              <div>
                <label style={labelStyle}>tell us a little more</label>
                <textarea
                  style={{ ...inputStyle, minHeight: '110px', resize: 'vertical', lineHeight: 1.6 }}
                  value={form.reason}
                  onChange={set('reason')}
                  placeholder="what felt off? (runs a bit big, wanted a different color, arrived with a flaw...) the more we know, the faster we can help."
                />
              </div>

              <button
                onClick={handleSubmit}
                disabled={!canSubmit || status === 'loading'}
                style={{
                  marginTop: '4px',
                  padding: '15px 22px',
                  borderRadius: '100px',
                  border: 'none',
                  background: maroon,
                  color: '#fff',
                  fontFamily: sans,
                  fontSize: '15px',
                  fontWeight: 700,
                  textTransform: 'lowercase',
                  cursor: canSubmit && status !== 'loading' ? 'pointer' : 'default',
                  opacity: canSubmit && status !== 'loading' ? 1 : 0.5,
                  transition: 'opacity 0.15s',
                }}
              >
                {status === 'loading' ? 'sending…' : 'send request'}
              </button>

              {status === 'error' && (
                <p style={{ fontFamily: sans, fontSize: '13px', color: '#B85C49', margin: 0 }}>
                  {errorMsg ? errorMsg : (
                    <>
                      hmm, that didn&apos;t go through. please try again, or email us at{' '}
                      <a href="mailto:hello@tualmi.com" style={{ color: maroon, fontWeight: 600 }}>hello@tualmi.com</a>.
                    </>
                  )}
                </p>
              )}

              <p style={{ fontFamily: sans, fontSize: '12px', color: soft, margin: '4px 0 0', lineHeight: 1.6 }}>
                Returns accepted within {RETURN_WINDOW_DAYS} days of delivery, unworn with tags attached. Return
                shipping is free in the US; international customers cover it. We&apos;ll email
                you the return address once we&apos;ve reviewed your request — please don&apos;t ship
                anything back before then. Full details in our{' '}
                <Link href="/footer-pages/returns" style={{ color: maroon, fontWeight: 600 }}>return &amp; exchange policy</Link>.
              </p>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
