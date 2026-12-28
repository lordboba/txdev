import { PerspectiveCamera, Vector3 } from 'three';
import { letters, type Glyph } from './letters.ts';

export const unit = (n: number) => Math.min(1, Math.max(0, n));
export function ease(from: number, to: number, t: number) {
  const k = unit((t - from) / (to - from));
  return k * k * (3 - 2 * k);
}

// [second, point on film plane (x, y-down), picture height at that
// point, yaw, elevation, roll]. A single dolly move, including the return
// down the line of type and through the X. Positions are in cap-height units.
const stops = [
  [0, 1, 1, 82, -39, 18, -13],
  [3.8, -3, -6, 68, -18, -4, -4],
  [5.5, -24, -20, 77, -28, -15, 5],
  [7, -80, -25, 76, -43, -3, 12],
  [8.6, -125, -19, 68, -35, 13, 12],
  [11, -138, 0, 53, -12, 6, -4],
  [13.1, -137, 9, 44, 13, -7, -9],
  [15, -162, -19, 108, 35, -6, -11],
  [16.8, -204, -20, 83, 22, -6, -7],
  [18.8, -208, -1, 55, 12, 6, 3],
  [20.2, -208, 1.8, 51, -5, 4, 5],
  [22.5, -203, 34, 48, -26, 2, 9],
  [24, -248, 35, 66, -24, -15, 13],
  [26.5, -270, 37, 52, -15, -13, 5],
  [28.5, -283, 33, 46, 8, 6, -3],
  [30.4, -295, -12, 52, 29, 12, -9],
  [32, -320, -13, 82, 40, 5, -13],
  [34.5, -358, -1, 74, 29, -16, -7],
  [36.7, -358, 7, 66, -10, -5, 3],
  [38.5, -374, -12, 69, -21, 6, 9],
  [40, -410, -32, 67, -27, 17, 12],
  [42.4, -450, -37, 55, -19, 12, 8],
  [44, -451, -35, 47, -9, -4, 4],
  [45.5, -450, -24, 66, -36, -20, -11],
  [47, -369, -12, 90, -62, -13, -15],
  [48.5, -195, 7, 103, -48, 5, -6],
  [50.4, -16, 8, 67, -19, 12, 5],
  [52, 0, 0, 43, -8, 8, 2],
  [55.3, 1, -1, 39, 8, -7, -3],
  [56.9, 7, -7, 43, 24, -12, -8],
  [58.3, 21, -22, 58, 49, -3, -12],
  [59.7, 6, -14, 77, 66, 8, -8],
  [60.5, -19, -5, 111, 57, 8, -6],
  [61.3, -90, 2, 348, 16, -6, -2],
  [62.3, -106, 0, 496, 1.5, -6, 0],
  [65, -106, 0, 505, 1, -5, 0],
  [69, -106, 0, 515, 0, -4, 0],
  [72, -106, 0, 521, -1, -3, 0],
];

// Piecewise cubic Hermite interpolation. The time-weighted tangents give
// the camera one velocity either side of a key, even with unequal cue gaps.
export function sampleDolly(time: number) {
  const i = Math.max(
    0,
    stops.findLastIndex((point) => point[0] < time),
  );
  const a = stops[Math.max(0, i - 1)],
    b = stops[i],
    c = stops[Math.min(stops.length - 1, i + 1)],
    d = stops[Math.min(stops.length - 1, i + 2)];
  const dt = c[0] - b[0] || 1;
  const u = unit((time - b[0]) / dt);
  return b.slice(1).map((v, j) => {
    const k = j + 1;
    const m1 = (dt * (c[k] - a[k])) / (c[0] - a[0]);
    const m2 = (dt * (d[k] - v)) / (d[0] - b[0] || 1);
    return (
      v +
      (c[k] - v) * u * u * (3 - 2 * u) +
      u * (1 - u) * ((1 - u) * m1 - u * m2)
    );
  });
}

const rad = Math.PI / 180;

export function positionCamera(
  camera: PerspectiveCamera,
  viewWidth: number,
  viewHeight: number,
  t: number,
  lookX = 0,
  lookY = 0,
  centered = 0,
) {
  const aspect = viewWidth / viewHeight;
  const [x, y, height, yaw, tilt, roll] = sampleDolly(t);
  const pull = ease(59.9, 62.3, t);
  const portrait = 1 - ease(0.86, 1.24, aspect);
  const wrap = aspect <= 0.92 ? ease(60, 62.2, t) : 0;
  const cx = 0.665 - 0.165 * portrait;
  // Keep the face and the brightest edge above the copy on short phones.
  const rise = 0.082 * (1 - ease(480, 740, viewHeight));
  const cy = 0.46 - (0.115 + rise) * portrait;
  // Use an off-axis projection. The point of interest remains over the
  // picture well as we orbit it; captions have space even on a narrow phone.
  const focusX = 0.5 + (cx - 0.5) * (1 - pull) * (1 - centered);
  const endY = 0.445 - 0.04 * portrait - 0.045 * wrap * ease(0.5, 0.92, aspect);
  const focusY = (cy + (endY - cy) * pull) * (1 - centered) + 0.5 * centered;
  const span =
    height *
    ((1 - pull) * Math.max(1, 0.96 / aspect) +
      (pull * (1 - wrap * 0.47) * 1.73) / Math.min(aspect, 2.2));
  const distance = span / (2 * Math.tan((rad * camera.fov) / 2));
  // Shorten the pointer orbit as the camera retreats so the end title
  // stays inside the aperture, including at the corners of a wide screen.
  const reach = 1 - 0.68 * pull;
  const az = (yaw + lookX * 2.8 * reach) * rad,
    el = (tilt - lookY * 2 * reach) * rad;
  const center = new Vector3(x + 106 * wrap, -y - 64 * wrap * (1 - pull), 0);
  camera.position
    .set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    .multiplyScalar(distance)
    .add(center);
  camera.up.set(0, 1, 0);
  camera.lookAt(center);
  camera.rotateZ(roll * rad);
  camera.setViewOffset(
    aspect,
    1,
    (0.5 - focusX) * aspect,
    0.5 - focusY,
    aspect,
    1,
  );
  camera.updateMatrixWorld();
  return { wrap, axis: x };
}

export function letterPosition(glyph: Glyph, wrap: number) {
  const x = letters[glyph].x;
  const upper = x < 0;
  return [
    x + (upper ? 284 : -110) * ease(0.45, 1, wrap),
    (upper ? 64 : -64) * ease(0, 0.525, wrap),
    0,
  ] as const;
}

// The lacquered stage meets the lowest point of the type, the foot of the X.
export function floorLevel(wrap: number) {
  return letterPosition('X', wrap)[1] - 67;
}

// The original dolly is a spatial path. This independent edit list controls
// the pace of the moves without changing the geometry or its light cues.
const cuts = [
  [0, 0],
  [13.25, 0.75],
  [15, 7],
  [16.6, 15],
  [18.4, 24],
  [20.2, 32],
  [21.8, 40],
  [23.4, 48],
  [24.9, 53],
  [26.65, 57],
  [27.55, 60.5],
  [28.54, 62.3],
  [35.81, 72],
];
export function dollyTime(seconds: number) {
  const i = Math.max(
    0,
    cuts.findLastIndex(([at]) => at <= seconds),
  );
  const [a, x] = cuts[i];
  if (i === cuts.length - 1) return x;
  const [b, y] = cuts[i + 1];
  return x + (y - x) * unit((seconds - a) / (b - a));
}
