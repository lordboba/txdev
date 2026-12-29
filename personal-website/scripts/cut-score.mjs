// Short edit of Tyler's original In Motion recording. Leave the complete
// source track intact for the longer cut. No network or external audio.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const track = (name) =>
  fileURLToPath(new URL('../public/film/' + name, import.meta.url));

// The last accent at 60.7 s moves to 28.5 s. The preceding phrase falls
// away just before the camera dips, with a short natural breath in between.
const filter = [
  '[0:a]atrim=start=22.45:duration=28.25,asetpts=PTS-STARTPTS,afade=t=in:d=0.52,afade=t=out:st=27.26:d=0.99[first]',
  '[0:a]atrim=start=59.70:duration=8.31,asetpts=PTS-STARTPTS,afade=t=out:st=6.7:d=1.61[title]',
  '[first][title]acrossfade=d=0.75:c1=qsin:c2=qsin[cut]',
].join(';');

execFileSync('ffmpeg', [
  '-v',
  'error',
  '-nostdin',
  '-y',
  '-i',
  track('in-motion.mp3'),
  '-filter_complex',
  filter,
  '-map',
  '[cut]',
  '-map_metadata',
  '-1',
  '-c:a',
  'libmp3lame',
  '-b:a',
  '160k',
  track('in-motion-short.mp3'),
]);
