// Generate the social card from the same opening frame and font as the film.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createElement as h } from 'react';
import { ImageResponse } from 'next/og.js';
import sharp from 'sharp';

const resolve = createRequire(import.meta.url).resolve;
const font = await readFile(
  resolve('@fontsource/inter-tight/files/inter-tight-latin-700-normal.woff'),
);
const still = await sharp('public/film/frames/home.webp')
  .resize(1200, 630, { position: 'centre' })
  .png()
  .toBuffer();
const response = new ImageResponse(
  h(
    'div',
    {
      style: {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'flex-start',
        width: '100%',
        height: '100%',
        backgroundImage:
          'url(data:image/png;base64,' + still.toString('base64') + ')',
        color: '#fff7ed',
        paddingLeft: 85,
        fontFamily: 'Inter Tight',
        fontStyle: 'normal',
        fontWeight: 700,
        fontSize: 155,
        letterSpacing: -8,
        lineHeight: 1.035,
      },
    },
    h('div', null, 'Tyler'),
    h('div', null, 'Xiao'),
  ),
  {
    width: 1200,
    height: 630,
    fonts: [{ name: 'Inter Tight', data: font, style: 'normal', weight: 700 }],
  },
);
await sharp(Buffer.from(await response.arrayBuffer()))
  .jpeg({ quality: 93, mozjpeg: true })
  .toFile('public/film/tyler-xiao.jpg');
