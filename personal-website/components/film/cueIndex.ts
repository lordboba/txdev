// All film tracks are non-empty. Before the first cue, hold the opening
// frame. Older mobile WebViews don't provide Array.findLastIndex.
export function cueIndex<T>(track: readonly T[], reached: (cue: T) => boolean) {
  for (let i = track.length - 1; i > 0; i--) {
    if (reached(track[i])) return i;
  }
  return 0;
}
