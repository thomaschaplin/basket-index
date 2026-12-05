import { describe, expect, it } from 'vitest';
import { wrap } from './share-card';

// One unit per character, so widths are easy to reason about.
const measure = (s: string) => s.length;

describe('wrap', () => {
  it('breaks on words to fit the width', () => {
    expect(wrap(measure, 'the quick brown fox jumps', 10)).toEqual(['the quick', 'brown fox', 'jumps']);
  });

  it('ellipsises the last allowed line when text is left over', () => {
    expect(wrap(measure, 'the quick brown fox jumps', 10, 2)).toEqual(['the quick', 'brown fox…']);
    // Drops words until the ellipsis fits too.
    expect(wrap(measure, 'the quick brown fox jumps', 9, 2)).toEqual(['the quick', 'brown…']);
  });

  it('keeps a single word longer than the width on its own line', () => {
    expect(wrap(measure, 'supercalifragilistic word', 10)).toEqual(['supercalifragilistic', 'word']);
  });
});
