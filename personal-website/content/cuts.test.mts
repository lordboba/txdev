import assert from 'node:assert/strict';
import test from 'node:test';
import {
  atMark,
  dollyTime,
  extended,
  montageTime,
  scorePath,
  short,
} from './cuts.ts';
import { existsSync } from 'node:fs';

for (const cut of [short, extended] as const) {
  test(
    cut + 's visits the original camera marks once and reverses exactly',
    () => {
      assert.equal(dollyTime(-1, cut), 0);
      assert.equal(dollyTime(cut, cut), 72);
      assert.equal(dollyTime(cut + 0.1, cut), 72);
      const samples = Array.from(
        { length: Math.floor(cut * 120) + 1 },
        (_, i) => dollyTime(i / 120, cut),
      );
      for (let i = samples.length - 1; i > 0; i--) {
        assert.ok(samples[i] > samples[i - 1]);
        assert.equal(dollyTime(i / 120, cut), samples[i]);
      }
      for (const mark of [
        0, 7, 10, 15, 18, 24, 27, 32, 35, 40, 43, 48, 53, 57, 60.7, 62.3, 69,
        72,
      ]) {
        const t = atMark(mark, cut);
        assert.equal(dollyTime(t, cut), mark);
        if (mark === 0 || mark === 72) continue;
        const dt = 0.00001;
        const second =
          (dollyTime(t + dt, cut) + dollyTime(t - dt, cut) - 2 * mark) / dt;
        assert.ok(Math.abs(second) < 0.003);
      }
      assert.ok(existsSync('public' + scorePath(cut)));
      assert.ok(montageTime(atMark(7, cut), cut) > 14.08);
    },
  );
}
test('the music impact coincides with the pullback in both edits', () => {
  assert.equal(dollyTime(28.5, short), dollyTime(60.7, extended));
  assert.equal(scorePath(extended), '/film/in-motion.mp3');
  assert.equal(scorePath(short), '/film/in-motion-short.mp3');
});
