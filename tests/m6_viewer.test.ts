import { describe, expect, it } from 'vitest';
import { SPEED_TABLE } from '../src/ui/viewer';
import { VIEWER_TEMPLATE } from '../src/ui/viewerTemplate';

describe('M6 viewer controls', () => {
  it('uses the retuned speed table with 1x default and 0.5x button', () => {
    expect(SPEED_TABLE).toEqual({ 0.5: 2.5, 1: 5, 2: 10, 4: 20, 8: 40, 16: 80 });
    for (const speed of [0.5, 1, 2, 4, 8, 16]) {
      expect(VIEWER_TEMPLATE).toContain(`data-speed="${speed}"`);
    }
    expect(VIEWER_TEMPLATE).toContain('data-speed="1">1x</button>');
  });
});
