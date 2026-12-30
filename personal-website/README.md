# Tyler Xiao Personal Website

Tyler’s portfolio runs on Node 24, Next.js 16, React 19, Three.js and Tailwind CSS v4. The 35.81-second cut opens at `/`. The 72-second cut is at `/extended`. The interactive Studio Bench and its archive remain at `/bench`.

## Watching and exploring

- Scroll or swipe in either direction, drag the timeline or choose **Play**. Scrolling during playback takes control. Opening a panel or hiding the tab pauses the film.
- The score starts off. Select **Sound off** to enable it, then choose **Play**. While playing, the same control mutes or restores the music. If the audio device rejects playback or its clock stops, the film continues silently. Use the speaker icon to retry. During live playback the navigation fades and returns on pointer movement or pause.
- Choose a frame in **Chapters** to jump there. The boba avatar returns to the beginning. **Links** opens email, profiles, the résumé, scheduling and three selected posts. Projects and Writing have their own shortcuts on wider screens.
- **Versions** lists the site’s past designs, studies and current formats from oldest to newest. Use the page arrows to move through five at a time. Switch tabs with the left and right keys, Home or End. Studio Bench and History are also available directly below the frame grid.
- Space plays or pauses while viewing the film. Left and right change chapters. Home and End go to the beginning and end. On the timeline the arrow keys seek one second, or five with Shift. Tab reaches the chapter shortcut first. Escape closes a panel.
- Link to `/#profile`, `/#work`, `/#experience`, `/#signals`, `/#writing`, `/#posts` or `/#contact`. The earlier `/#history` link forwards to `/bench#history` and preserves the query string.

## Main Routes

- `/` — Portfolio film
- `/extended` — The same chapters on the original 72-second clock
- `/bench` — Studio Bench with Profile, Work, Signals and History
- `/orbital` — previous orbital homepage
- `/concept` — internal comparison board with four design directions
- `/blog`
- `/blog/[slug]`
- `/journey` and `/photos` — San Francisco, People, Good Eats and Moments. Swipe, use the arrow keys or click a thumbnail. Tap the print to see the whole photograph. Play or scrub the 2.15-second sketch. A fragment such as `/photos#aurora` opens that print.
- `/journey/play` — the earlier interactive story, linked from About me
- `/past-experience` — extended timeline and project archive
- `/schedule-a-call` — Calendly booking page
- `/terminal` — terminal-era homepage

## Editing the film

The gallery and opening montage share the photo paths in [content/photos.ts](./content/photos.ts). Each entry in `takes` gives the start time, one or two panels and an optional effect. Each print has a horizontal and vertical focus (0–1 from the top left), zoom and optional minimum width. Paired panels sit side by side on a wide screen and stack on a phone. Use `sketch` on holds of at least a second, `print` for a halftone treatment or omit the effect for a color photo. The twenty-six photographs each appear once in the opening and once in the gallery. The final group portrait fades back into the X by 14.08 seconds.

[montage.ts](./components/film/scene/montage.ts) uses [the same shader as the gallery](./components/film/scene/pencil.ts) to derive contours and crosshatching from each photo and reveal its colors under a moving band of ink. The lines follow the image when the viewer scrubs backward. The renderer keeps at most five montage textures and releases them after the opening. At the reveal, `floorLevel` in [camera.ts](./components/film/scene/camera.ts) places the black floor that reflects the name.

[`content/film.ts`](./content/film.ts) assembles eight ordered chapters on the server. Each `start` sets the active chapter. Each `cue` is a composed frame for direct navigation and for the static edition. Keep the cue inside the chapter. `validateFilm` rejects missing chapters, broken ordering, unsafe link schemes and invalid local paths.

- Use `projectData`, `experienceData`, confirmed `journeyData` and `siteData` for the catalog, photos, experience and contacts. The `inserts` array places supporting stills independently of the order of links.
- [`siteVersions.ts`](./content/siteVersions.ts) pairs each version with its public route or an archived PNG. Snapshot dates refer to the capture commit, studies use the original design date, and live formats use their first release on main. The five August studies were alternatives developed together. The chapter and version thumbnails load only when their respective tab opens.
- Writing comes from `getAllPostMeta()` in [`lib/blog.ts`](./lib/blog.ts). The top level of `content/blog/` is public. Keep drafts outside that directory. The writing panel uses a tested excerpt from the published Introduction. X posts are three curated public links with editorial titles. There is no embed or live feed.
- [`scene/letters.ts`](./components/film/scene/letters.ts) builds the nine beveled meshes. [`scene/camera.ts`](./components/film/scene/camera.ts) defines the continuous camera path in seconds and the two-line portrait reveal. `emulsion.ts` places real captures on letter faces, `alloy.ts` shades their surfaces and `light.ts` attaches glints to the castings.
- [`useFilm.ts`](./components/film/useFilm.ts) keeps native scroll, captions, the range input and the optional score on one clock. `public/film/campus.mp4` is a silent, reversible video texture on the X with `campus.jpg` as its poster. The homepage plays the 44.1 kHz stereo AAC track copied directly from `Trailer-review.mp4` in the supplied `Film-Handoff.zip`. The same audio is in `Demo-review.mp4`. The site stores the complete stream in `public/film/handoff.m4a`. The extended cut keeps the unmodified 72-second `public/film/in-motion.mp3`. [The two clocks](./content/cuts.ts) visit the same camera marks and reuse the same posters. Both cuts begin silently and fetch audio only on request.
- The first screen is HTML over one responsive WebP. WebGL2 loads separately and develops textures near the playhead. The drawing buffer is capped at 2.7 million pixels on desktop and 1.35 million on small screens. Resolution adapts while moving and returns on pause. An idle or hidden page stops drawing.
- Reduced motion, missing WebGL2, context loss or a failed primary texture leave the same controls over a few stationary opening photos and chapter stills. Data saver skips the opening photos as well. With JavaScript disabled, [`PortfolioList`](./components/film/PortfolioList.tsx) serves the complete linked index.

Run `node scripts/film-card.mjs` after changing the opening still to regenerate the 1200 × 630 social card. The frame capture command also rebuilds it.

## Studio Bench

Most shared visual decisions flow through [`app/globals.css`](./app/globals.css). The Bench implementation is split between React controls and the Three.js scene:

- [`components/home/BenchHome.tsx`](./components/home/BenchHome.tsx)
- [`components/concept/bench/Bench.tsx`](./components/concept/bench/Bench.tsx)
- [`components/concept/bench/BenchScene.tsx`](./components/concept/bench/BenchScene.tsx)
- [`content/projectData.ts`](./content/projectData.ts) — canonical project catalog and derived Bench project views
- [`content/experienceData.ts`](./content/experienceData.ts) — canonical experience records and derived groups and Bench tags
- [`components/concept/conceptData.ts`](./components/concept/conceptData.ts)
- [`lib/siteData.ts`](./lib/siteData.ts) — shared profile, contact, and scheduling content
- [`content/journeyData.ts`](./content/journeyData.ts) — source records for earlier portfolio stories and media
- The Mid-Autumn layer is art-directed in [`docs/mid-autumn/ART_DIRECTION.md`](./docs/mid-autumn/ART_DIRECTION.md); its kill switch (`?festival=0`, `NEXT_PUBLIC_FESTIVAL=0`) lives in [`lib/festival.ts`](./lib/festival.ts).

### Journey assets

The live gallery uses `content/photos.ts`. The 21 WebPs in `public/journey/` include eight earlier images and thirteen new prints. They preserve the aspect ratios and omit camera metadata. Five existing JPEGs complete the roll. Use the focus field to position the crop. The full-photo view fits the entire original composition. Older stills, clips and project links remain available to the portfolio panels.

## Local Development

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The default dev server uses Turbopack. Run `npm run dev:webpack` to reproduce a bundler-specific problem. Local builds leave the tracked history manifest alone. Vercel refreshes its Git data during deployment. Use `npm run history` with a local server running when you want to update the archived captures.

For film changes use `npm run test:film`. For an edit loop use `npm run test:watch`. Run `npm run check` before pushing. It discovers tests with Node 24, caches lint by content, and type-checks the generated Next routes. Use `npm run test:isolated` for an isolated run when investigating shared state.

The opening frame waits for interaction before requesting WebGL and the photo textures. A chapter link or restored scroll position also wakes the renderer. During the montage the 3D group stays hidden only while a decoded photograph fills the screen at full opacity.

## Launch recording

Start a production server with Chromium and FFmpeg installed. Set `FILM_ORIGIN` if the site runs somewhere other than `http://localhost:3000`.

- `npm run film:record` creates `Tyler-Xiao-Demo.mp4` at 1440 × 900. The demo caps timeline scrubbing at 1.3×, cuts to Projects, scrolls 340 pixels over 1.625 seconds, visits Journey and returns to the campus pullback.
- `npm run film:record -- --trailer` creates `Tyler-Xiao-Trailer.mp4` at 1920 × 1080. It captures the complete centered playback at 24 fps without the website controls.

- `npm run film:record -- --phone` creates the 780 × 1688 portrait cut.

All three exports record 859 frames at 24 fps and copy the homepage AAC stream intact. The recorder checks the encoded audio against the handoff’s SHA-256 and decodes each file in full. The 35.81-second website timeline ends in the recording’s trailing silence. The exported files retain all 35.828 seconds of audio. Set `FILM_EXPORT_DIR` to choose a destination and `FILM_KEEP_FRAMES=1` to keep the intermediate frames. The on-demand Film review action also receives the demo under its existing `Tyler-Xiao-Twitter.mp4` name. The recorder does not post to social media.

## Scripts

```bash
npm run dev
npm run bench:measure -- --url=http://localhost:3000
npm run build
npm run start
npm run lint
npm run format
npm test
npm run map:build
npm run history
```

### Film checks and stills

Run `npm run check` and `npm run build`. For the browser checks, start the site on port 3000 in another terminal. Set `FILM_ORIGIN` to override the local origin. Use system Chromium at `/usr/bin/chromium`, set `CHROME_PATH`, or install Playwright Chromium with `npx playwright install chromium`.

```bash
npm run film:check
npm run film:check -- --full
npx playwright install webkit
npm run film:check -- --webkit
npm run film:frames
```

The checks cover scroll and touch reversal, keyboard and focus, chapter links, axe accessibility audits, audio controls, campus pixels, media failures, idle rendering and fallback modes. `--full` plays both cuts in real time, checks the chapter order and monitors audio drift. `--webkit` tests a touch-enabled iPhone 13 viewport in Playwright WebKit. A physical Safari check is still useful for hardware-specific audio routing. No external link is followed.

After a visual edit, `film:frames` reprints `public/film/frames/` using the live camera at every cue. It writes desktop and portrait WebPs after both passes succeed. Review both orientations, including reduced motion, then run the checks again. Vercel builds also run the Bench history generator.

### Bench A/B measurements

The Bench exposes URL-driven ablation flags only when the measurement harness
opens it with `bench-debug=1`. Start the site, record a baseline, then disable
one feature at a time:

```bash
npm run bench:measure -- --url=http://localhost:3000
npm run bench:measure -- --url=http://localhost:3000 --ablate=contact
npm run bench:measure -- --url=http://localhost:3000 --ablate=keyshadow --verbose=true
```

Available flags are `keyshadow`, `contact`, `env`, and `dpr`. The command emits
JSON containing process RSS, JavaScript heap, renderer memory, program count,
texture estimates, and drawing-buffer dimensions. Use `--binary=/path/to/chrome`
when the default Playwright Chromium location does not match the local install.

## Stack

- Next.js 16
- React 19
- Tailwind CSS v4
- TypeScript

## Status

This README describes the current routed experience. Experimental views remain available for comparison and historical reference.
