import assert from 'node:assert/strict';
import test from 'node:test';
import {
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  Vector3,
} from 'three';
import { runtime } from '../../content/film.ts';
import { castLetter, glyphs, letters } from './scene/letters.ts';
import {
  dollyTime,
  floorLevel,
  letterPosition,
  positionCamera,
  sampleDolly,
} from './scene/camera.ts';

test('every triangle has area and faces its lighting normal, including the recessed bevels', () => {
  assert.equal(glyphs.join(''), 'TYLERXIAO');
  for (const glyph of glyphs) {
    const geometry = castLetter(letters[glyph]);
    const { position, normal, finish } = geometry.attributes;
    assert.equal(position.count, finish.count);
    const indices = geometry.index!.array;
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = indices.slice(i, i + 3);
      const vertex = (j: number) =>
        new Vector3().fromBufferAttribute(position, j);
      const p = vertex(a);
      const cross = vertex(b).sub(p).cross(vertex(c).sub(p));
      assert.ok(cross.length() > 0.001, glyph);
      const n = new Vector3().fromBufferAttribute(normal, a);
      assert.ok(Math.abs(cross.normalize().dot(n) - 1) < 0.0001, glyph);
    }
    geometry.dispose();
  }
});

test('light passes through the counters but hits the X inlay', () => {
  for (const [glyph, y] of [
    ['R', 15],
    ['A', 1],
    ['O', 0],
    ['X', 0],
  ] as const) {
    const mesh = new Mesh(castLetter(letters[glyph]), new MeshBasicMaterial());
    const ray = new Raycaster(new Vector3(0, y, 40), new Vector3(0, 0, -1));
    const hits = ray.intersectObject(mesh);
    assert.equal(hits.length > 0, glyph === 'X', glyph);
    if (hits.length) assert.ok(Math.abs(hits[0].point.z + 0.93) < 0.001);
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});

test('the dolly is continuous, reversible and independent of traversal speed', () => {
  const frames = Array.from({ length: dollyTime(runtime) * 10 + 1 }, (_, i) =>
    sampleDolly(i / 10),
  );
  for (let i = frames.length - 1; i >= 0; i--) {
    const time = i / 10;
    assert.deepEqual(sampleDolly(time), frames[i]);
    assert.ok(frames[i][2] > 30);
    if (!i || i === frames.length - 1) continue;
    const dt = 0.0001;
    const before = sampleDolly(time - dt),
      after = sampleDolly(time + dt);
    // The two derivatives agree at every knot, including the quick pullback.
    for (const [j, value] of frames[i].entries()) {
      const jump = (before[j] + after[j] - 2 * value) / dt;
      assert.ok(Math.abs(jump) < 0.15, 'camera jump at ' + time);
    }
  }
});

test('the opening portrait stays above the caption on short phones', () => {
  const camera = new PerspectiveCamera(36, 1, 1, 5000);
  for (const [width, height, center] of [
    [320, 480, 0.263],
    [390, 844, 0.345],
    [1440, 900, 0.46],
  ]) {
    positionCamera(camera, width, height, 0);
    const subject = new Vector3(1, -1, 0).project(camera);
    assert.ok(Math.abs((1 - subject.y) / 2 - center) < 0.001);
  }
});

test('all nine letters fit at the reveal on phone, tablet, desktop and ultrawide', () => {
  const camera = new PerspectiveCamera(36, 1, 1, 5000);
  const cast = glyphs.map((glyph) => {
    const geometry = castLetter(letters[glyph]);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    geometry.dispose();
    return { glyph, box };
  });
  for (const aspect of [
    0.42,
    0.56,
    0.75,
    0.92,
    0.93,
    1,
    1.33,
    1.6,
    16 / 9,
    2.2,
    3.5,
  ]) {
    for (const time of [62.3, 63.5, 66, 69, dollyTime(runtime)]) {
      for (const x of [-1, 1])
        for (const y of [-1, 1]) {
          const { wrap } = positionCamera(
            camera,
            900 * aspect,
            900,
            time,
            x,
            y,
          );
          for (const { glyph, box } of cast) {
            const offset = new Vector3(...letterPosition(glyph, wrap));
            for (const u of [box.min.x, box.max.x])
              for (const v of [box.min.y, box.max.y])
                for (const z of [box.min.z, box.max.z]) {
                  const p = new Vector3(u, v, z).add(offset).project(camera);
                  const message = [glyph, aspect, time, p.toArray()].join(' ');
                  assert.ok(Math.abs(p.x) < 0.96, message);
                  assert.ok(p.y < 0.77 && p.y > -0.29, message);
                  assert.ok(p.z > -1 && p.z < 1, message);
                }
          }
        }
    }
  }
});

test('the name stands on the floor in one line and in two', () => {
  for (const wrap of [0, 1]) {
    const feet = glyphs.map(
      (glyph) =>
        letterPosition(glyph, wrap)[1] -
        Math.max(...letters[glyph].contour.map(([, y]) => y)),
    );
    const gap = Math.min(...feet) - floorLevel(wrap);
    assert.ok(gap > 0 && gap < 2);
  }
});

test('the edit reaches the original reveal in order and ends with the full title', () => {
  assert.equal(dollyTime(0), 0);
  assert.equal(dollyTime(runtime), 72);
  assert.equal(dollyTime(28.54), 62.3);
  for (let f = 1; f <= runtime * 24; f++)
    assert.ok(dollyTime(f / 24) > dollyTime((f - 1) / 24));
});
