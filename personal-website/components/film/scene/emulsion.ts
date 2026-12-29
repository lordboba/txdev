import { CanvasTexture } from 'three';
import type { Scene } from '@/content/film';
import type { Glyph } from './letters.ts';

type Context = CanvasRenderingContext2D;
type Photo = HTMLImageElement | undefined;
// The X has long blades. The rest only need the central cap-height square.
// Store that region at the same density instead of allocating the margins.
export const stock = {
  X: 144,
  R: 110,
  E: 110,
  L: 110,
  Y: 110,
  T: 110,
} satisfies Partial<Record<Glyph, number>>;
export type Plated = keyof typeof stock;

// All distances refer to the same cap-height grid as the castings. Only
// exposed frames are developed. No per-tick canvas drawing or DOM capture.
function frame(
  ctx: Context,
  image: Photo,
  x: number,
  y: number,
  width: number,
  angle = 0,
) {
  if (!image) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((angle * Math.PI) / 180);
  const height = (width * image.naturalHeight) / image.naturalWidth;
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  ctx.restore();
}

function wing(
  ctx: Context,
  image: Photo,
  x: number,
  y: number,
  w: number,
  angle: number,
  sx: number,
  sy: number,
) {
  const exposure = document.createElement('canvas');
  exposure.width = exposure.height = ctx.canvas.width;
  const layer = exposure.getContext('2d');
  if (!layer) return;
  layer.setTransform(ctx.getTransform());
  frame(layer, image, x, y, w, angle);
  const fade = layer.createLinearGradient(sx * 7, sy * 7, sx * 18, sy * 18);
  fade.addColorStop(0, '#0000');
  fade.addColorStop(1, '#000');
  layer.globalCompositeOperation = 'destination-in';
  layer.fillStyle = fade;
  layer.fillRect(-72, -72, 144, 144);
  // Hide the ends of the source exposures inside the blade.
  const midX = sx === 1 && sy === -1 ? x + 9 : x;
  const vignette = layer.createRadialGradient(
    midX,
    y,
    w * 0.11,
    midX,
    y,
    w * 0.38,
  );
  vignette.addColorStop(0, '#000');
  vignette.addColorStop(1, '#0000');
  layer.fillStyle = vignette;
  layer.fillRect(-72, -72, 144, 144);
  ctx.drawImage(exposure, -72, -72, 144, 144);
  exposure.width = 0;
}

function type(
  ctx: Context,
  text: string,
  x: number,
  y: number,
  size: number,
  style = 'bold',
  font = 'Arial',
  color = '#fff5dc',
) {
  ctx.fillStyle = color;
  ctx.font = style + ' ' + size * 100 + 'px ' + font;
  ctx.save();
  ctx.scale(0.01, 0.01);
  ctx.fillText(text, x * 100, y * 100);
  ctx.restore();
}

function paragraph(
  ctx: Context,
  text: string,
  x: number,
  y: number,
  width: number,
  fontSize: number,
  lineHeight: number,
) {
  ctx.save();
  ctx.scale(0.01, 0.01);
  ctx.font = fontSize * 100 + 'px Georgia, serif';
  ctx.fillStyle = '#eee5d7';
  let line = '';
  for (const word of text.split(' ')) {
    if (ctx.measureText(line + ' ' + word).width > width * 100) {
      ctx.fillText(line, x * 100, y * 100);
      y += lineHeight;
      line = '';
    }
    line += (line ? ' ' : '') + word;
  }
  ctx.fillText(line, x * 100, y * 100);
  ctx.restore();
}

// A transparent second plate on the surface of the X. The titles are
// editorial captions for the linked posts, not screenshots or embeds.
export function dispatch(posts: Scene) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(512, 256);
  ctx.scale(32, 32);
  const gradient = ctx.createLinearGradient(0, -8, 0, 8);
  gradient.addColorStop(0, '#0000');
  gradient.addColorStop(0.4, '#07131aae');
  gradient.addColorStop(0.8, '#07131ae0');
  gradient.addColorStop(1, '#07131a00');
  ctx.fillStyle = gradient;
  ctx.fillRect(-16, -8, 32, 16);
  const post = posts.links[0];
  type(
    ctx,
    posts.links[posts.links.length - 1].title,
    -8.6,
    -1.8,
    1.17,
    'bold',
    'monospace',
    '#ffc389',
  );
  paragraph(ctx, post.title, -8.6, 0.96, 17.4, 1.69, 2.05);
  return new CanvasTexture(canvas);
}

// Carry sky, foliage or ground past the end of a photo so it fills the casting.
// The edge slice is mirrored, which keeps the join continuous. Draw this first
// and place the photo with frame() at the same position.
function bleed(
  ctx: Context,
  image: Photo,
  x: number,
  y: number,
  width: number,
  slice: number,
  reach: number,
  below = false,
) {
  if (!image) return;
  const { naturalWidth, naturalHeight } = image;
  const half = (width * naturalHeight) / naturalWidth / 2;
  const rows = naturalHeight * slice;
  ctx.save();
  // Tuck the join slightly under the photo to avoid an antialiased seam.
  ctx.translate(x, y + (below ? half - 0.15 : 0.15 - half));
  ctx.scale(1, -1);
  ctx.drawImage(
    image,
    0,
    below ? naturalHeight - rows : 0,
    naturalWidth,
    rows,
    -width / 2,
    below ? -reach : 0,
    width,
    reach,
  );
  ctx.restore();
}

function paint(ctx: Context, glyph: Plated, scene: Scene, photos: Photo[]) {
  const [a, b, c, d] = photos;
  const bg = ctx.createLinearGradient(-30, -40, 30, 40);
  bg.addColorStop(0, '#5f110c');
  bg.addColorStop(0.5, '#130708');
  bg.addColorStop(1, '#633023');
  ctx.fillStyle = bg;
  ctx.fillRect(-72, -72, 144, 144);
  switch (glyph) {
    case 'X': {
      // The crossing is a portrait. Four independent exposures fan out
      // from it, the last projected by the campus sampler in the shader.
      frame(ctx, a, -2, 0, 107);
      const mask = ctx.createRadialGradient(2, -4, 4, 1, 0, 30);
      mask.addColorStop(0, '#100d1300');
      mask.addColorStop(0.55, '#23090939');
      mask.addColorStop(1, '#190607ed');
      ctx.fillStyle = mask;
      ctx.fillRect(-72, -72, 144, 144);
      // Real portfolio captures, with a soft lap at each splice.
      wing(ctx, b, -24, -22, 38, 8, -1, -1);
      wing(ctx, c, 26, -30, 47, -11, 1, -1);
      wing(ctx, d, 28, 29, 44, 5, 1, 1);
      break;
    }
    case 'R':
      // The runner fills the stem, with the track running down to its foot.
      frame(ctx, b, 1, -33, 75);
      bleed(ctx, a, -25, 9.5, 76, 0.12, 13, true);
      frame(ctx, a, -25, 9.5, 76);
      frame(ctx, c, 16.5, 32, 19.75, -22.5);
      break;
    case 'E': {
      // Frame the three arms around the actual walk, title art and Bruin.
      // Keep the wordmark inside both the wide and the portrait camera paths.
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#91ccf6';
      ctx.fillRect(-40, -52, 80, 104);
      frame(ctx, b, -3, -42.8, 98);
      frame(ctx, a, -8, 12.5, 75);
      const shade = ctx.createLinearGradient(0, -36, 0, -12);
      shade.addColorStop(0, '#03234400');
      shade.addColorStop(0.245, '#032344');
      shade.addColorStop(1, '#03234400');
      ctx.fillStyle = shade;
      ctx.fillRect(-40, -36, 80, 24);
      if (a) {
        // Enlarge the path beneath the title to bring the mascot forward.
        ctx.beginPath();
        ctx.rect(-40, 7.5, 80, 45);
        ctx.clip();
        frame(ctx, a, -5, 18.3, 128);
      }
      ctx.restore();
      break;
    }
    case 'L':
      bleed(ctx, a, -2, 47, 63, 0.12, 21);
      frame(ctx, b, -17, -19.4, 38);
      frame(ctx, a, -2, 47, 63);
      break;
    case 'Y':
      bleed(ctx, a, -12, 11, 60, 0.16, 15);
      frame(ctx, b, 21, -29, 46, 10);
      frame(ctx, a, -12, 11, 60);
      break;
    case 'T': {
      frame(ctx, a, 0, 13, 40, 90);
      ctx.fillStyle = '#0e1924';
      ctx.fillRect(-48, -52, 96, 49);
      const post = scene.links[0];
      type(
        ctx,
        'TYLER XIAO    /    JOURNAL',
        -14,
        -41,
        1.23,
        'normal',
        'monospace',
        '#ffb579',
      );
      type(
        ctx,
        post.title,
        -14.4,
        -34.7,
        Math.min(5.35, 110 / post.title.length),
        'normal',
        'Georgia, serif',
      );
      if (post.note) paragraph(ctx, post.note, -4.85, -24.5, 12.05, 1.19, 1.72);
      type(
        ctx,
        post.meta ?? 'Writing',
        -14,
        -31.3,
        1.12,
        'normal',
        'monospace',
        '#c8d7df',
      );
      break;
    }
  }
}

async function load(src?: string) {
  if (!src) return;
  const image = new Image();
  image.decoding = 'async';
  image.src = src;
  try {
    await image.decode();
    return image;
  } catch {
    return undefined;
  }
}

export async function develop(
  glyph: Plated,
  scene: Scene,
  compact: boolean,
  signal: AbortSignal,
) {
  const photos = await Promise.all(
    [scene.image, ...(scene.inserts ?? [])].map(load),
  );
  if (signal.aborted || !photos[0]) return;
  const canvas = document.createElement('canvas');
  const scale = compact ? 8 : 12;
  canvas.width = canvas.height = stock[glyph] * scale;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = 'high';
  paint(ctx, glyph, scene, photos);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 2;
  return texture;
}
