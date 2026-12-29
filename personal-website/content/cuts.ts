import { cueIndex } from '../components/film/cueIndex.ts';

export const short = 35.81;
export const extended = 72;
export type Duration = typeof short | typeof extended;

// The plates, glints and lens are authored in the original dolly coordinate.
// Two clocks visit the same marks. At each cue, both cuts land on exactly the
// same still, so they can also share a single set of low-data posters.
// Columns: dolly mark, elapsed time in the short and the extended cut.
const marks = [
  [0, 0, 0],
  [5.5, 13.77, 20.54],
  [7, 14.32, 21.5],
  [10, 15.23, 23.8],
  [15, 16.33, 27.4],
  [18, 17.3, 29.4],
  [24, 18.58, 33.6],
  [27, 19.18, 35.4],
  [32, 20.24, 38.7],
  [35, 20.94, 40.9],
  [40, 21.89, 44.3],
  [43, 22.51, 46.5],
  [48, 23.61, 49.5],
  [53, 25.15, 53.5],
  [57, 26.84, 57],
  [60.7, 28.5, 60.7],
  [62.3, 29.21, 62.3],
  [69, 33.6, 69],
  [72, short, extended],
] as const;

export function scorePath(duration: Duration) {
  return duration === short
    ? '/film/in-motion-short.mp3'
    : '/film/in-motion.mp3';
}

export function atMark(mark: number, duration: Duration) {
  const stop = marks.find(([t]) => t === mark);
  if (!stop) throw new Error('Missing camera mark ' + mark);
  return stop[duration === short ? 1 : 2];
}

// Keep slope continuous as the camera banks. A harmonic tangent preserves
// order even at the jump from the slow opening to a fast part of the track.
function clock(column: 1 | 2) {
  const rates = marks
    .slice(1)
    .map((m, i) => (m[0] - marks[i][0]) / (m[column] - marks[i][column]));
  const slope = marks.map((_, i) => {
    const a = rates[i - 1] ?? rates[0];
    const b = rates[i] ?? a;
    return (2 * a * b) / (a + b);
  });
  return (seconds: number) => {
    const i = cueIndex(marks, (point) => point[column] <= seconds);
    const a = marks[i],
      b = marks[i + 1];
    if (!b) return a[0];
    const dt = b[column] - a[column];
    const u = Math.max(0, (seconds - a[column]) / dt);
    return (
      a[0] +
      (b[0] - a[0]) * u * u * (3 - 2 * u) +
      dt * u * (1 - u) * ((1 - u) * slope[i] - u * slope[i + 1])
    );
  };
}

const mainClock = clock(1),
  longClock = clock(2);
export function dollyTime(seconds: number, duration: Duration) {
  return duration === short ? mainClock(seconds) : longClock(seconds);
}

export function montageTime(seconds: number, duration: Duration) {
  return duration === short ? seconds : (seconds * 14.08) / 21;
}
