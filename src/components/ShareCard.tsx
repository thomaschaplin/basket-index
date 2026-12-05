import { Check, Copy, Download, Share2 } from 'lucide-react';
import { memo, useEffect, useMemo, useState } from 'react';
import type { Analysis } from '../lib/analysis';
import { caption, persona } from '../lib/persona';
import { CARD_H, CARD_W, canvasToBlob, drawShareCard, loadCardFonts } from '../lib/share-card';
import { Pill, Section } from './ui';

const FILE_NAME = 'basket-index-card.png';

export const ShareCard = memo(function ShareCard({ a, sample }: { a: Analysis; sample: boolean }) {
  const p = useMemo(() => persona(a), [a]);
  const text = useMemo(() => (p ? caption(a, p) : ''), [a, p]);
  const [png, setPng] = useState<{ blob: Blob; url: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Draw the card on this device whenever the data changes. Nothing is uploaded.
  useEffect(() => {
    if (!p) return;
    let url = '';
    let cancelled = false;
    (async () => {
      await loadCardFonts();
      const canvas = document.createElement('canvas');
      drawShareCard(canvas, a, p, { sample });
      const blob = await canvasToBlob(canvas);
      if (cancelled) return;
      url = URL.createObjectURL(blob);
      setPng({ blob, url });
    })().catch(() => setPng(null));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [a, p, sample]);

  if (!p) return null;

  const file = png ? new File([png.blob], FILE_NAME, { type: 'image/png' }) : null;
  const canShare = !!file && typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [file] });

  const download = () => {
    if (!png) return;
    const link = document.createElement('a');
    link.href = png.url;
    link.download = FILE_NAME;
    link.click();
  };
  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text });
    } catch {
      // Closing the share sheet rejects too; nothing to do.
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const btn = 'inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50';
  return (
    <Section
      id="card"
      eyebrow="Share"
      title={
        <>
          {sample ? 'This household is ' : "You're "}
          <span className="text-gradient">{p.name}</span>
        </>
      }
      subtitle="A card to post, drawn on this device from the numbers above. It shows totals, never your receipts."
    >
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,360px)_1fr]">
        <div className="card overflow-hidden p-0" style={{ aspectRatio: `${CARD_W} / ${CARD_H}` }}>
          {png ? (
            <img src={png.url} alt={`Share card: ${p.name}. ${p.reason}`} className="block size-full" />
          ) : (
            <div className="size-full animate-pulse bg-surface-2" role="img" aria-label="Drawing your card" />
          )}
        </div>
        <div className="grid content-start gap-5">
          <p className="font-display text-2xl font-semibold leading-snug text-pretty">{p.reason}</p>
          {p.also.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {p.also.map((t) => (
                <Pill key={t.id} tone="brand">
                  Also: {t.short}
                </Pill>
              ))}
            </div>
          )}
          {p.also.length > 0 && (
            <ul className="grid gap-1 text-sm text-muted">
              {p.also.map((t) => (
                <li key={t.id}>{t.reason}</li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={download} disabled={!png} className={`${btn} bg-gradient-brand text-white shadow-lg shadow-brand/25`}>
              <Download className="size-4" aria-hidden /> Download image
            </button>
            {canShare && (
              <button type="button" onClick={share} className={`${btn} border border-line bg-surface hover:bg-surface-2`}>
                <Share2 className="size-4" aria-hidden /> Share
              </button>
            )}
            <button type="button" onClick={copy} className={`${btn} border border-line bg-surface hover:bg-surface-2`}>
              {copied ? <Check className="size-4 text-down" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {copied ? 'Copied' : 'Copy caption'}
            </button>
          </div>
          <figure className="grid gap-2">
            <figcaption className="text-xs font-semibold uppercase tracking-wider text-muted">Caption</figcaption>
            <p className="whitespace-pre-line rounded-2xl border border-line bg-surface-2 p-4 text-sm text-pretty">{text}</p>
          </figure>
        </div>
      </div>
    </Section>
  );
});
