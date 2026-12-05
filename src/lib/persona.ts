// A shopper persona for the share card, picked from the shape of someone's own shopping. All money in pence.
import type { Analysis } from './analysis';
import { gbp, gbp0, plural, signPct } from './format';

export type PersonaId = 'deal-hunter' | 'creature-of-habit' | 'little-and-often' | 'big-shop' | 'explorer' | 'sweet-tooth' | 'steady';

export interface Trait {
  id: PersonaId;
  /** "The Deal Hunter" */
  name: string;
  /** Short chip text: "Deal hunter" */
  short: string;
  /** Why, from their own numbers. */
  reason: string;
  /** How far past the bar this trait is: 1 = just made it. */
  strength: number;
}

export interface Persona extends Trait {
  /** Other traits that also made the bar, strongest first. */
  also: Trait[];
}

/** Fewer shops than this and a persona would be a guess. */
export const MIN_SHOPS = 4;

/** Each persona's bar. A trait counts once its score reaches 1. */
export function traits(a: Analysis): Trait[] {
  const o = a.overview;
  const out: Trait[] = [];
  const add = (id: PersonaId, name: string, short: string, score: number, reason: string) => {
    if (Number.isFinite(score) && score >= 1) out.push({ id, name, short, reason, strength: score });
  };

  add(
    'deal-hunter',
    'The Deal Hunter',
    'Deal hunter',
    Math.max(o.onOfferShare / 35, o.savingsRate / 15),
    `${o.onOfferShare.toFixed(0)}% of what I buy is on offer, which saved me ${gbp0(o.savings)}.`,
  );

  const loyal = a.staples[0];
  if (loyal)
    add(
      'creature-of-habit',
      'The Creature of Habit',
      'Creature of habit',
      loyal.orders / o.receipts / 0.4,
      `${loyal.name} is in ${loyal.orders} of my ${o.receipts} shops.`,
    );

  const every = o.daysBetweenShops;
  if (every && o.avgBasket < 3500)
    add(
      'little-and-often',
      'The Little and Often',
      'Little and often',
      3.5 / Math.max(every, 0.5),
      `I shop every ${every.toFixed(1)} days, ${gbp(o.avgBasket)} at a time.`,
    );
  if (every && o.avgBasket >= 7000)
    add('big-shop', 'The Big Shop Planner', 'Big shop planner', every / 6, `One big shop every ${every.toFixed(0)} days, ${gbp0(o.avgBasket)} on average.`);

  // Variety: distinct products per line bought. Only meaningful once there are plenty of lines.
  if (o.lines >= 100)
    add(
      'explorer',
      'The Explorer',
      'Explorer',
      o.distinctProducts / o.lines / 0.5,
      `${o.distinctProducts} different products in ${o.lines} lines. I rarely buy the same thing twice.`,
    );

  const treats = a.categories.find((c) => c.name === 'Snacks & treats');
  if (treats && a.categories[0]?.name === 'Snacks & treats')
    add(
      'sweet-tooth',
      'The Sweet Tooth',
      'Sweet tooth',
      treats.share / 15,
      `Snacks and treats are my biggest category: ${treats.share.toFixed(0)}% of my shopping.`,
    );

  return out.sort((x, y) => y.strength - x.strength);
}

/** The strongest trait, with the others as extras. Null when there isn't enough shopping to say. */
export function persona(a: Analysis): Persona | null {
  if (a.overview.receipts < MIN_SHOPS) return null;
  const [top, ...rest] = traits(a);
  if (top) return { ...top, also: rest.slice(0, 2) };
  return {
    id: 'steady',
    name: 'The Steady Shopper',
    short: 'Steady shopper',
    reason: `${plural(a.overview.receipts, 'shop')}, no extremes. I know what I like and what it costs.`,
    strength: 1,
    also: [],
  };
}

export const SITE_HOST = 'basketindex.thomaschaplin.me';

/** Text to post with the card. Numbers only, never product-level detail beyond what the card shows. */
export function caption(a: Analysis, p: Persona): string {
  const inf = a.inflation;
  const lines = [`Apparently I'm ${p.name}. ${p.reason}`];
  if (inf.products) lines.push(`My own grocery inflation: ${signPct(inf.pct)} across ${inf.products} products I buy again and again.`);
  lines.push(`Worked out from my receipts at ${SITE_HOST}. They never left my browser.`);
  return lines.join('\n\n');
}
