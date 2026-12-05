import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { type Analysis, analyse } from './analysis';
import { parseReceiptText } from './parser';
import { caption, MIN_SHOPS, persona, traits } from './persona';

const dir = path.join(__dirname, '__fixtures__');
const sample = analyse(fs.readdirSync(dir).map((f) => parseReceiptText(fs.readFileSync(path.join(dir, f), 'utf8'))));

/** The sample analysis with some overview figures swapped, to steer one trait at a time. */
const tweak = (o: Partial<Analysis['overview']>, rest: Partial<Analysis> = {}): Analysis =>
  ({ ...sample, ...rest, overview: { ...sample.overview, ...o } }) as Analysis;
const ids = (a: Analysis) => traits(a).map((t) => t.id);

describe('persona', () => {
  it('picks a persona for the example household, with a reason from its own numbers', () => {
    const p = persona(sample)!;
    expect(p).not.toBeNull();
    expect(p.reason).toMatch(/\d/);
    expect(p.also.length).toBeLessThanOrEqual(2);
    expect(p.also.every((t) => t.strength <= p.strength)).toBe(true);
  });

  it('needs a few shops before saying anything', () => {
    expect(persona(tweak({ receipts: MIN_SHOPS - 1 }))).toBeNull();
    expect(persona(analyse([]))).toBeNull();
  });

  it('spots a deal hunter by offer share or savings rate', () => {
    expect(ids(tweak({ onOfferShare: 40, savingsRate: 5 }))).toContain('deal-hunter');
    expect(ids(tweak({ onOfferShare: 10, savingsRate: 20 }))).toContain('deal-hunter');
    expect(ids(tweak({ onOfferShare: 10, savingsRate: 5 }))).not.toContain('deal-hunter');
  });

  it('tells little-and-often from a big planned shop', () => {
    expect(ids(tweak({ daysBetweenShops: 2, avgBasket: 1800 }))).toContain('little-and-often');
    expect(ids(tweak({ daysBetweenShops: 2, avgBasket: 1800 }))).not.toContain('big-shop');
    expect(ids(tweak({ daysBetweenShops: 8, avgBasket: 9500 }))).toContain('big-shop');
    expect(ids(tweak({ daysBetweenShops: 8, avgBasket: 9500 }))).not.toContain('little-and-often');
  });

  it('calls out a most-loyal buy that is in a big share of shops', () => {
    const loyal = { ...sample.staples[0], orders: 45 };
    expect(ids(tweak({ receipts: 100 }, { staples: [loyal] }))).toContain('creature-of-habit');
    expect(ids(tweak({ receipts: 100 }, { staples: [{ ...loyal, orders: 20 }] }))).not.toContain('creature-of-habit');
  });

  it('falls back to a steady shopper when nothing stands out', () => {
    const plain = tweak(
      { onOfferShare: 5, savingsRate: 2, daysBetweenShops: 5, avgBasket: 5000, distinctProducts: 30, lines: 200 },
      { staples: [], categories: [{ name: 'Fruit & veg', value: 1, share: 100 }] },
    );
    expect(traits(plain)).toEqual([]);
    expect(persona(plain)!.id).toBe('steady');
  });

  it('writes a caption with the persona, the inflation figure and no receipt detail', () => {
    const p = persona(sample)!;
    const text = caption(sample, p);
    expect(text).toContain(p.name);
    expect(text).toContain(`${sample.inflation.products} products`);
    expect(text).toContain('basketindex.thomaschaplin.me');
    expect(text).not.toMatch(/order|£\d+\.\d{2} on \d/i);
  });
});
