// Generate the social card from the same opening frame and font as the film.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createElement as h } from 'react';
import { ImageResponse } from 'next/og.js';
import sharp from 'sharp';

const resolve = createRequire(import.meta.url).resolve;
const font = await readFile(
  resolve(
    '@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic.woff',
  ),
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
        fontFamily: 'Barlow Condensed',
        fontStyle: 'italic',
        fontWeight: 800,
        fontSize: 166,
        letterSpacing: -4,
        lineHeight: 0.85,
      },
    },
    h('div', null, 'TYLER'),
    h('div', null, 'XIAO'),
  ),
  {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Barlow Condensed', data: font, style: 'italic', weight: 800 },
    ],
  },
);
await sharp(Buffer.from(await response.arrayBuffer()))
  .jpeg({ quality: 93, mozjpeg: true })
  .toFile('public/film/tyler-xiao.jpg');
