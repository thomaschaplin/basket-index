// Draws the share card on a canvas, on this device. 1080x1350 (4:5) suits LinkedIn, Instagram and most chat apps.
import type { Analysis } from './analysis';
import { dayRange, gbp0, plural, signPct } from './format';
import { type Persona, SITE_HOST } from './persona';

export const CARD_W = 1080;
export const CARD_H = 1350;
const PAD = 80;
const INNER = CARD_W - PAD * 2;

// Always the dark palette, so a card looks the same whichever theme it was made in.
const C = {
  bg: '#070b14',
  surface: '#0f1729',
  surface2: '#131d33',
  line: '#1f2a44',
  ink: '#e8eefc',
  muted: '#95a2bd',
  faint: '#6b7792',
  brand: '#3987e5',
  brandInk: '#86b6ef',
  up: '#ff7b7b',
  down: '#4ade80',
  offer: '#facc15',
  offerInk: '#1a1400',
};
const DISPLAY = '"Bricolage Grotesque Variable", ui-sans-serif, system-ui, sans-serif';
const SANS = '"Inter Variable", ui-sans-serif, system-ui, sans-serif';
const MONO = '"JetBrains Mono Variable", ui-monospace, Menlo, monospace';

/** The self-hosted fonts load lazily, and a canvas doesn't wait for them, so ask for each face first. */
export async function loadCardFonts() {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all(
    [`800 100px ${DISPLAY}`, `700 40px ${DISPLAY}`, `400 32px ${SANS}`, `600 32px ${SANS}`, `500 24px ${MONO}`].map((f) =>
      document.fonts.load(f).catch(() => undefined),
    ),
  );
}

/** Greedy word wrap. The last allowed line gets an ellipsis if text is left over. */
export function wrap(measure: (s: string) => number, text: string, maxWidth: number, maxLines = Infinity): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i];
    if (measure(next) <= maxWidth || !line) {
      line = next;
      continue;
    }
    lines.push(line);
    line = words[i];
    if (lines.length === maxLines) {
      line = '';
      let last = lines[maxLines - 1];
      while (last && measure(`${last}…`) > maxWidth) last = last.replace(/\s*\S+$/, '');
      lines[maxLines - 1] = `${last}…`;
      return lines;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient, stroke?: string) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
}

function brandGradient(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, '#3b82f6');
  g.addColorStop(0.45, '#22d3ee');
  g.addColorStop(1, '#a78bfa');
  return g;
}

/** The favicon mark: gradient tile with a rising line. */
function logo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const s = size / 64;
  const g = ctx.createLinearGradient(x, y, x + size, y + size);
  g.addColorStop(0, '#3b82f6');
  g.addColorStop(0.55, '#22d3ee');
  g.addColorStop(1, '#a78bfa');
  roundRect(ctx, x, y, size, size, 16 * s, g);
  ctx.beginPath();
  ctx.moveTo(x + 14 * s, y + 44 * s);
  ctx.lineTo(x + 26 * s, y + 31 * s);
  ctx.lineTo(x + 34 * s, y + 38 * s);
  ctx.lineTo(x + 50 * s, y + 20 * s);
  ctx.lineWidth = 6 * s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 50 * s, y + 20 * s, 4.5 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
}

function sparkline(ctx: CanvasRenderingContext2D, series: { index: number }[], x: number, y: number, w: number, h: number) {
  if (series.length < 2) return;
  const vals = series.map((s) => s.index);
  const lo = Math.min(99, ...vals);
  const hi = Math.max(101, ...vals);
  const px = (i: number) => x + (i / (vals.length - 1)) * w;
  const py = (v: number) => y + h - ((v - lo) / (hi - lo)) * h;
  // Dashed baseline at 100 = first shop.
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = C.line;
  ctx.beginPath();
  ctx.moveTo(x, py(100));
  ctx.lineTo(x + w, py(100));
  ctx.stroke();
  ctx.setLineDash([]);
  const fill = ctx.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, 'rgba(57,135,229,0.45)');
  fill.addColorStop(1, 'rgba(57,135,229,0)');
  ctx.beginPath();
  vals.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v))));
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.beginPath();
  vals.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v))));
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = C.brand;
  ctx.stroke();
}

function stat(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, label: string, value: string, sub: string) {
  roundRect(ctx, x, y, w, h, 28, C.surface, C.line);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.muted;
  ctx.font = `600 22px ${SANS}`;
  ctx.fillText(label.toUpperCase(), x + 28, y + 50);
  ctx.fillStyle = C.ink;
  let size = 56;
  ctx.font = `800 ${size}px ${DISPLAY}`;
  while (ctx.measureText(value).width > w - 56 && size > 30) ctx.font = `800 ${(size -= 2)}px ${DISPLAY}`;
  ctx.fillText(value, x + 28, y + 116);
  ctx.fillStyle = C.faint;
  ctx.font = `500 20px ${MONO}`;
  ctx.fillText(wrap((s) => ctx.measureText(s).width, sub, w - 56, 1)[0] ?? '', x + 28, y + h - 26);
}

export function drawShareCard(canvas: HTMLCanvasElement, a: Analysis, p: Persona, opts: { sample?: boolean } = {}) {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  const o = a.overview;
  const inf = a.inflation;
  const measure = (s: string) => ctx.measureText(s).width;

  // Background
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  glow(ctx, 80, 0, 620, 'rgba(59,130,246,0.30)');
  glow(ctx, CARD_W, CARD_H * 0.55, 560, 'rgba(167,139,250,0.22)');
  glow(ctx, CARD_W * 0.7, 60, 420, 'rgba(34,211,238,0.14)');

  // Header: mark and name, date range on the right
  ctx.textBaseline = 'middle';
  logo(ctx, PAD, PAD, 64);
  ctx.fillStyle = C.ink;
  ctx.font = `700 38px ${DISPLAY}`;
  ctx.fillText('Basket Index', PAD + 84, PAD + 34);
  ctx.textAlign = 'right';
  ctx.fillStyle = C.muted;
  ctx.font = `500 24px ${MONO}`;
  if (o.from && o.to) ctx.fillText(dayRange(o.from, o.to, ' – '), CARD_W - PAD, PAD + 34);
  ctx.textAlign = 'left';

  // Stats are anchored to the bottom; the persona text above gets whatever room is left.
  const footerY = CARD_H - PAD + 10;
  const row2 = footerY - 50 - 170;
  const row1 = row2 - 24 - 230;
  const textBottom = row1 - 36;

  // Persona block: measure first, then sit it in the space between the header and the stats.
  const top = 200;
  const pillH = opts.sample ? 70 : 0;
  const labelH = 60;
  const chipsH = p.also.length ? 70 : 0;
  // Biggest name size at which the reason fits in full (up to 3 lines) and the chips still fit.
  const layout = (size: number) => {
    ctx.font = `800 ${size}px ${DISPLAY}`;
    const nameLines = wrap(measure, p.name, INNER, 2);
    const fixedH = pillH + labelH + nameLines.length * size * 0.98 + 30;
    ctx.font = `400 40px ${SANS}`;
    const wanted = Math.min(3, wrap(measure, p.reason, INNER).length);
    const room = Math.floor((textBottom - top - fixedH - chipsH) / 56);
    const reason = wrap(measure, p.reason, INNER, Math.max(1, Math.min(wanted, room)));
    const chips = chipsH > 0 && top + fixedH + reason.length * 56 + chipsH <= textBottom;
    const blockH = fixedH + reason.length * 56 + (chips ? chipsH : 0);
    return { size, nameLines, reason, chips, blockH, fits: room >= wanted && (chips || !chipsH) };
  };
  let l = layout(116);
  for (let s = 112; !l.fits && s >= 72; s -= 4) l = layout(s);
  const { size, nameLines, reason, chips, blockH } = l;
  let y = top + Math.max(0, (textBottom - top - blockH) * 0.45);

  ctx.textBaseline = 'alphabetic';
  if (opts.sample) {
    ctx.font = `700 22px ${SANS}`;
    const t = 'EXAMPLE DATA';
    roundRect(ctx, PAD, y, measure(t) + 36, 44, 22, C.offer);
    ctx.fillStyle = C.offerInk;
    ctx.fillText(t, PAD + 18, y + 30);
    y += pillH;
  }
  ctx.fillStyle = C.muted;
  ctx.font = `500 34px ${SANS}`;
  ctx.fillText('My shopping says I’m', PAD, y + 34);
  y += labelH;
  ctx.font = `800 ${size}px ${DISPLAY}`;
  ctx.fillStyle = brandGradient(ctx, PAD, PAD + Math.max(...nameLines.map(measure)));
  for (const line of nameLines) {
    y += size * 0.98;
    ctx.fillText(line, PAD - 4, y - size * 0.18);
  }
  y += 30;
  ctx.fillStyle = C.ink;
  ctx.font = `400 40px ${SANS}`;
  for (const line of reason) {
    y += 56;
    ctx.fillText(line, PAD, y - 14);
  }

  // Other traits as chips
  if (chips) {
    y += 20;
    let x = PAD;
    ctx.font = `600 24px ${SANS}`;
    for (const t of p.also) {
      const label = `Also: ${t.short}`;
      const w = measure(label) + 40;
      roundRect(ctx, x, y, w, 50, 25, C.surface2, C.line);
      ctx.fillStyle = C.brandInk;
      ctx.fillText(label, x + 20, y + 34);
      x += w + 14;
    }
  }

  // Stats
  roundRect(ctx, PAD, row1, INNER, 230, 32, C.surface, C.line);
  ctx.fillStyle = C.muted;
  ctx.font = `600 22px ${SANS}`;
  ctx.fillText('MY BASKET INFLATION', PAD + 32, row1 + 54);
  if (inf.products) {
    ctx.fillStyle = inf.pct > 0.05 ? C.up : inf.pct < -0.05 ? C.down : C.ink;
    ctx.font = `800 104px ${DISPLAY}`;
    ctx.fillText(signPct(inf.pct), PAD + 28, row1 + 156);
    ctx.fillStyle = C.faint;
    ctx.font = `500 21px ${MONO}`;
    ctx.fillText(`▲ ${inf.up} up · ▼ ${inf.down} down · ${inf.products} products`, PAD + 32, row1 + 200);
    sparkline(ctx, a.indexSeries, PAD + INNER * 0.56, row1 + 40, INNER * 0.4, 150);
  } else {
    ctx.fillStyle = C.muted;
    ctx.font = `500 34px ${SANS}`;
    ctx.fillText('Needs repeat buys to work out', PAD + 32, row1 + 140);
  }

  const w3 = (INNER - 48) / 3;
  stat(ctx, PAD, row2, w3, 170, 'Saved on offers', gbp0(o.savings), `${o.savingsRate.toFixed(0)}% off shelf price`);
  stat(
    ctx,
    PAD + w3 + 24,
    row2,
    w3,
    170,
    'Shops',
    o.receipts.toLocaleString('en-GB'),
    o.daysBetweenShops ? `one every ${o.daysBetweenShops.toFixed(1)} days` : '',
  );
  stat(ctx, PAD + (w3 + 24) * 2, row2, w3, 170, 'Average basket', gbp0(o.avgBasket), `${o.distinctProducts.toLocaleString('en-GB')} products`);

  // Footer
  ctx.fillStyle = C.muted;
  ctx.font = `400 23px ${SANS}`;
  ctx.fillText(`From ${plural(o.receipts, 'receipt')} · never uploaded`, PAD, footerY);
  ctx.textAlign = 'right';
  ctx.fillStyle = C.brandInk;
  ctx.font = `600 23px ${MONO}`;
  ctx.fillText(SITE_HOST, CARD_W - PAD, footerY);
  ctx.textAlign = 'left';
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the image'))), 'image/png'));
}
