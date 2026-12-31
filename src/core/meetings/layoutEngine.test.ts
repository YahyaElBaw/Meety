import { describe, expect, it } from 'vitest';
import {
  getGridPageSize,
  paginateItems,
  resolveEffectiveLayout,
  upsertRaisedHand,
} from './layoutEngine';

describe('layoutEngine', () => {
  it('computes Auto, Grid, and Speaker layouts properly', () => {
    expect(resolveEffectiveLayout('auto', 2, false)).toBe('speaker');
    expect(resolveEffectiveLayout('auto', 3, false)).toBe('grid');
    expect(resolveEffectiveLayout('auto', 4, true)).toBe('screenshare');
    expect(resolveEffectiveLayout('grid', 2, false)).toBe('grid');
    expect(resolveEffectiveLayout('speaker', 6, false)).toBe('speaker');
  });

  it('paginates grid at 9 per page on PC and 4 per page on iPhone', () => {
    expect(getGridPageSize(false)).toBe(9);
    expect(getGridPageSize(true)).toBe(4);

    const items = Array.from({ length: 10 }, (_, i) => i);
    const mobilePage = paginateItems(items, 1, 4);
    expect(mobilePage.pageItems).toEqual([4, 5, 6, 7]);
    expect(mobilePage.totalPages).toBe(3);

    const pcPage = paginateItems(items, 1, 9);
    expect(pcPage.pageItems).toEqual([9]);
    expect(pcPage.totalPages).toBe(2);
  });

  it('orders raised hands by timestamp and removes lowered hands', () => {
    let q = upsertRaisedHand(
      [],
      { identity: 'u2', name: 'Omar', raisedAt: 200 },
      true,
    );
    q = upsertRaisedHand(
      q,
      { identity: 'u1', name: 'Lina', raisedAt: 100 },
      true,
    );
    expect(q.map((x) => x.identity)).toEqual(['u1', 'u2']);

    q = upsertRaisedHand(q, { identity: 'u1', name: 'Lina', raisedAt: 0 }, false);
    expect(q.map((x) => x.identity)).toEqual(['u2']);
  });
});
