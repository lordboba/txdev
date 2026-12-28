import {
  BufferGeometry,
  Float32BufferAttribute,
  ShapeUtils,
  Vector2,
} from 'three';

// Drawn on a 100-unit cap height, Y down. The opposite cuts at the ends of
// the X extend beyond the cap and baseline. All coordinates are local to the
// letter so the camera, emulsion and metal use the very same surface.
type Point = [number, number];
type Outline = { x: number; contour: Point[]; counter?: Point[] };

export const letters = {
  T: {
    x: -453,
    contour: [
      [-41, -50],
      [42, -50],
      [38, -25],
      [14, -25],
      [14, 47],
      [-14, 51],
      [-14, -25],
      [-45, -25],
    ],
  },
  Y: {
    x: -360,
    contour: [
      [-45, -50],
      [-15, -50],
      [0, -16],
      [16, -50],
      [45, -50],
      [14, 10],
      [14, 50],
      [-14, 50],
      [-14, 10],
    ],
  },
  L: {
    x: -276,
    contour: [
      [-33, -50],
      [-5, -50],
      [-5, 25],
      [36, 25],
      [32, 50],
      [-33, 50],
    ],
  },
  E: {
    x: -200,
    contour: [
      [-35, -50],
      [37, -50],
      [33, -27],
      [-8, -27],
      [-8, -11],
      [31, -11],
      [27, 11],
      [-8, 11],
      [-8, 27],
      [37, 27],
      [33, 50],
      [-35, 50],
    ],
  },
  R: {
    x: -115,
    contour: [
      [-39, -50],
      [23, -50],
      [38, -35],
      [38, -3],
      [24, 11],
      [43, 50],
      [12, 50],
      [-5, 15],
      [-12, 15],
      [-12, 50],
      [-39, 50],
    ],
    counter: [
      [-12, -27],
      [6, -27],
      [11, -22],
      [11, -12],
      [6, -7],
      [-12, -7],
    ],
  },
  X: {
    x: 0,
    contour: [
      [-54, -56],
      [-17, -50],
      [1, -23],
      [25, -54],
      [65, -66],
      [19, 0],
      [54, 55],
      [17, 50],
      [-1, 23],
      [-25, 54],
      [-65, 66],
      [-19, 0],
    ],
  },
  I: {
    x: 79,
    contour: [
      [-14, -50],
      [14, -50],
      [14, 50],
      [-14, 50],
    ],
  },
  A: {
    x: 149,
    contour: [
      [-48, 50],
      [-17, -50],
      [17, -50],
      [48, 50],
      [19, 50],
      [15, 34],
      [-15, 34],
      [-19, 50],
    ],
    counter: [
      [-10, 13],
      [0, -22],
      [10, 13],
    ],
  },
  O: {
    x: 244,
    contour: [
      [-24, -50],
      [24, -50],
      [41, -33],
      [41, 33],
      [24, 50],
      [-24, 50],
      [-41, 33],
      [-41, -33],
    ],
    counter: [
      [-8, -26],
      [8, -26],
      [14, -20],
      [14, 20],
      [8, 26],
      [-8, 26],
      [-14, 20],
      [-14, -20],
    ],
  },
} satisfies Record<string, Outline>;
export type Glyph = keyof typeof letters;
export const glyphs = Object.keys(letters) as Glyph[];

// The profile is swept around both the outside and the counters. From back
// to front: heel, dark fluted side, rolled shoulder, polished chamfer,
// a narrow black channel and the retaining lip around the inset film.
// [distance in from edge, depth, reflectance]
const profile = [
  [1.3, -17, 0.6],
  [0.18, -16, 1],
  [0, -15.5, 0.85],
  [0, -14.7, 0.48],
  [0.28, -14.45, 0.18],
  [0.28, -14, 0.18],
  [0, -13.78, 0.75],
  [0, -5.4, 0.58],
  [0.16, -5.22, 0.24],
  [0.16, -4.9, 0.24],
  [0, -4.72, 0.85],
  [0, -3.2, 0.9],
  [0.12, -2.68, 1],
  [0.34, -2.26, 1],
  [2.24, -0.36, 1],
  [2.63, -0.1, 1],
  [3.06, 0, 1],
  [3.56, 0, 0.86],
  [3.69, -0.13, 0.25],
  [3.76, -0.32, 0.08],
  [3.96, -0.32, 0.08],
  [4.09, -0.1, 0.95],
  [4.35, -0.1, 0.95],
  [4.64, -0.49, 0.8],
  [4.64, -0.93, 0.3],
  [5.05, -0.93, 0.81],
  [6.64, -0.93, 1],
] as const;

function ring(points: Point[], hole = false) {
  const path = points.map(([x, y]) => new Vector2(x - 0.07 * y, y));
  if (ShapeUtils.isClockWise(path) !== hole) path.reverse();
  const edges = path.map((p, i) => {
    const d = path[(i + 1) % path.length].clone().sub(p).normalize();
    return new Vector2(-d.y, d.x);
  });
  const miters = edges.map((n, i) => {
    const bisector = n
      .clone()
      .add(edges[(i + edges.length - 1) % edges.length]);
    return bisector.divideScalar(bisector.dot(n));
  });
  const inset = (d: number) =>
    path.map((p, i) => p.clone().addScaledVector(miters[i], d));
  return { edges, inset };
}

export function castLetter({ contour, counter }: Outline) {
  const rings = [ring(contour)];
  if (counter) rings.push(ring(counter, true));
  const positions: number[] = [];
  const normals: number[] = [];
  const finishes: number[] = [];
  const indices: number[] = [];
  const front = profile[profile.length - 1];

  for (const { edges, inset } of rings) {
    const levels = profile.map(([d]) => inset(d));
    for (const [i, normal] of edges.entries()) {
      const next = (i + 1) % edges.length;
      for (let j = 1; j < profile.length; j++) {
        const [a, az, ar] = profile[j - 1],
          [b, bz, br] = profile[j];
        const length = Math.hypot(bz - az, b - a);
        const side = (bz - az) / length;
        const base = positions.length / 3;
        for (const k of [i, next]) {
          const p = levels[j - 1][k],
            q = levels[j][k];
          positions.push(p.x, -p.y, az, q.x, -q.y, bz);
          for (const value of [ar, br]) {
            normals.push(-normal.x * side, normal.y * side, (b - a) / length);
            // A short coplanar transition models occlusion from the
            // raised lip, independent of portrait texture coordinates.
            const insetFace = az === front[1] && bz === front[1];
            finishes.push(Number(insetFace), value);
          }
        }
        indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
      }
    }
  }

  const [face, hole] = rings.map((r) => r.inset(front[0]));
  const base = positions.length / 3;
  const triangles = ShapeUtils.triangulateShape(face, hole ? [hole] : []);
  const boundary = [...face, ...(hole ?? [])];
  for (const p of boundary) {
    positions.push(p.x, -p.y, front[1]);
    normals.push(0, 0, 1);
    finishes.push(1, 1);
  }
  for (const [a, b, c] of triangles) {
    // The three inner stops of E align. Ear clipping may emit a triangle
    // with zero area there, which flips winding at float32 precision.
    const area = ShapeUtils.area([boundary[a], boundary[b], boundary[c]]);
    if (Math.abs(area) > 1e-6) indices.push(base + a, base + c, base + b);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('finish', new Float32BufferAttribute(finishes, 2));
  geometry.setIndex(indices);
  return geometry;
}
