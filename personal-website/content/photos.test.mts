import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import sharp from 'sharp';
import { collections, openingStill, photos, takes } from './photos.ts';

test('every photograph occurs exactly once in the gallery and opening', async () => {
  assert.equal(Object.keys(photos).length, 26);
  const expected = Object.values(photos)
    .map((p) => p.src)
    .sort();
  assert.deepEqual(
    collections.flatMap((c) => c.photos.map((p) => p.src)).sort(),
    expected,
  );
  assert.deepEqual(
    takes.flatMap((t) => t.panels.map((p) => p.src)).sort(),
    expected,
  );
  assert.equal(new Set(expected).size, expected.length);
  const seen = new Set<string>();
  for (const photo of Object.values(photos)) {
    assert.match(photo.src, /^\/journey\/[\w-]+\.(jpg|webp)$/);
    assert.ok(
      photo.title &&
        photo.alt &&
        photo.x >= 0 &&
        photo.x <= 1 &&
        photo.y >= 0 &&
        photo.y <= 1 &&
        photo.zoom >= 1,
    );
    const bytes = await readFile('public' + photo.src);
    const hash = createHash('sha256').update(bytes).digest('hex');
    assert.ok(!seen.has(hash), photo.title);
    seen.add(hash);
    const m = await sharp(bytes).metadata();
    assert.ok(m.width && m.height && !m.exif && !m.xmp && !m.iptc);
  }
});

test('each pencil drawing holds long enough to develop and has a still fallback', () => {
  assert.equal(openingStill(0), null);
  assert.equal(openingStill(14.1), null);
  assert.ok(takes.filter((t) => t.effect === 'sketch').length >= 4);
  for (const [index, take] of takes.entries()) {
    const end = takes[index + 1]?.start ?? 14.08;
    assert.ok(end > take.start && take.start >= 0);
    if (take.effect !== 'sketch') continue;
    assert.ok(end - take.start >= 1);
    assert.equal(openingStill(end - 0.01), take.panels[0]);
  }
});
