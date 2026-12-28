import { montage } from './montage';
import {
  BackSide,
  Group,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene as Stage,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
  type Texture,
} from 'three';
import type { Scene } from '@/content/film';
import { backdrop, fragment, mill, screenVertex, vertex } from './alloy';
import {
  dollyTime,
  ease,
  floorLevel,
  letterPosition,
  positionCamera,
} from './camera';
import { develop, stock, type Plated } from './emulsion';
import { castLetter, glyphs, letters } from './letters';
import { lights } from './light';
import { screening } from './screening';

// The first scene for each inlaid letter supplies its exposures. The
// returning flight and the final pullback revisit the original X.
const focus: Plated[] = ['X', 'R', 'E', 'L', 'Y', 'T', 'X', 'X'];

export function createRenderer(
  canvas: HTMLCanvasElement,
  clip: HTMLVideoElement,
  scenes: Scene[],
  onReady: (live: boolean) => void,
) {
  const gl = canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'low-power',
  });
  if (!gl) return;
  const renderer = new WebGLRenderer({
    canvas,
    context: gl,
    antialias: true,
    alpha: false,
  });
  const stage = new Stage();
  const set = new Group();
  stage.add(set);
  const camera = new PerspectiveCamera(36, 1, 1, 5000);
  const events = new AbortController();
  const signal = events.signal;
  const compact = matchMedia('(max-width: 700px)').matches;
  const field = mill();
  const reel = montage(stage, field, schedule);
  let centered = 0;
  const shared = {
    seconds: { value: 0 },
    axis: { value: 0 },
    reveal: { value: 0 },
    sweep: { value: -3200 },
    field: { value: field },
    aspect: { value: 1 },
    videoMix: { value: 0 },
    lacquer: { value: 0 },
    ground: { value: 0 },
    horizon: { value: 0 },
    campus: { value: null as Texture | null },
  };
  const footlight = new Vector3();
  const sky = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: shared,
      vertexShader: screenVertex,
      fragmentShader: backdrop,
      depthWrite: false,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 1;
  set.add(sky);
  const cast = glyphs.map((glyph) => {
    const uniforms = {
      ...shared,
      mirror: { value: 0 },
      crossing: { value: Number(glyph === 'X') },
      plate: { value: null as Texture | null },
      plateSize: { value: glyph in stock ? stock[glyph as Plated] : 1 },
      exposure: { value: glyph === 'X' ? 1.15 : 0.96 },
      film: { value: 0 },
    };
    const mesh = new Mesh(
      castLetter(letters[glyph]),
      new ShaderMaterial({
        uniforms,
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
    );
    // The name stands on black lacquer. Its reflection is the same casting
    // folded through the floor, so it needs no second render target.
    const reflection = new Mesh(
      mesh.geometry,
      new ShaderMaterial({
        uniforms: { ...uniforms, mirror: { value: 1 } },
        vertexShader: vertex,
        fragmentShader: fragment,
        side: BackSide,
        transparent: true,
      }),
    );
    reflection.frustumCulled = false;
    reflection.renderOrder = -1;
    reflection.visible = false;
    set.add(mesh, reflection);
    return { glyph, mesh, reflection, uniforms };
  });
  const lighting = lights(set, (glyph) => cast[glyphs.indexOf(glyph)].mesh);
  const requested = new Set<Plated>();
  const failed = new Set<Plated>();
  const campus = scenes[6];
  const screen = screening(
    clip,
    campus.video!,
    campus.image!,
    schedule,
    signal,
    renderer,
  );
  let width = 0,
    height = 0;
  let stillScale = 1;
  let liveScale = 1;
  let lastTime = 0;
  let lastDraw = 0;
  let frameCount = 0;
  let elapsed = 0;
  let settle = 0;
  let warmed = false;
  let time = 0,
    playing = false;
  let frame = 0;
  let px = 0,
    py = 0,
    aimX = 0,
    aimY = 0;

  function requestPlate(key: Plated) {
    if (requested.has(key)) return;
    requested.add(key);
    const part = cast[glyphs.indexOf(key)];
    const source = scenes[focus.indexOf(key)];
    void develop(key, source, compact, signal)
      .then((texture) => {
        if (signal.aborted) {
          texture?.dispose();
          return;
        }
        if (texture) {
          part.uniforms.plate.value = texture;
          part.uniforms.film.value = 1;
        } else failed.add(key);
        schedule();
      })
      .catch(dispose);
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const budget = compact ? 1350000 : 2700000;
    stillScale = Math.min(
      devicePixelRatio,
      Math.sqrt(budget / (width * height)),
      2,
    );
    liveScale = stillScale;
    elapsed = frameCount = 0;
    setScale(stillScale);
    shared.aspect.value = width / height;
    schedule();
  }

  function setScale(scale: number) {
    const w = Math.round(width * scale),
      h = Math.round(height * scale);
    if (canvas.width !== w || canvas.height !== h)
      renderer.setSize(w, h, false);
  }

  // Measure delivered frames, not user-agent strings. For a saturated
  // device only the moving picture softens. Hold frames use the full budget.
  function budget(dt: number, orbiting: boolean) {
    const moving = playing || lastTime !== time || orbiting;
    lastTime = time;
    if (!moving) return;
    // Don't average a pause into the next gesture. React to two expensive
    // frames quickly, but require a longer sample before raising resolution.
    if (!playing && dt >= 330) elapsed = frameCount = 0;
    else if (dt > 0) {
      elapsed += dt;
      frameCount++;
      if (frameCount === 8 || (frameCount >= 2 && elapsed > 210)) {
        const cost = elapsed / frameCount;
        const min = Math.min(stillScale, Math.sqrt(190000 / (width * height)));
        if (cost > 42)
          liveScale = Math.max(min, liveScale * Math.sqrt(30 / cost));
        if (cost < 20) liveScale = Math.min(stillScale, liveScale * 1.12);
        elapsed = frameCount = 0;
      }
    }
    setScale(liveScale);
    clearTimeout(settle);
    if (liveScale === stillScale || playing) return;
    settle = window.setTimeout(() => {
      if (signal.aborted || playing || document.hidden) return;
      setScale(stillScale);
      schedule();
    }, 180);
  }

  function schedule() {
    if (!playing && !frame && !signal.aborted && !document.hidden)
      frame = requestAnimationFrame(draw);
  }
  function draw(now: number) {
    frame = 0;
    if (signal.aborted || document.hidden || !width || !height) return;
    try {
      expose(now);
    } catch {
      // Under memory pressure a texture upload can fail without a context
      // loss event. Keep the transport and switch to the responsive stills.
      dispose();
    }
  }

  function expose(now: number) {
    const dt = now - lastDraw;
    lastDraw = now;
    const orbiting = Math.abs(aimX - px) + Math.abs(aimY - py) > 0.002;
    budget(dt, orbiting);
    const i = Math.max(
      0,
      scenes.findLastIndex((s) => s.start <= time),
    );
    const shot = dollyTime(time);
    if (shot < 61) {
      requestPlate(focus[i]);
      if (i > 0) requestPlate(focus[i - 1]);
      // Leave the first second of playback to the video and optional score.
      if (i < scenes.length - 1 && time > 1.25) requestPlate(focus[i + 1]);
      if (shot >= 45 && shot <= 52) for (const key of focus) requestPlate(key);
    }
    if (shot < 61 && failed.has(focus[i])) {
      dispose();
      return;
    }
    const damping = orbiting ? 1 - Math.exp(-Math.min(100, dt) / 70) : 1;
    px += (aimX - px) * damping;
    py += (aimY - py) * damping;
    if (orbiting) schedule();

    const target = Number(playing);
    centered +=
      (target - centered) *
      (1 - Math.exp(-Math.max(0, Math.min(dt, 100)) / 88));
    if (Math.abs(target - centered) > 0.002) schedule();
    else centered = target;
    // During a fully opaque photograph, skip the entire 3D pass. The clip
    // must still pause on a reverse seek. Keep the set for blends or a miss.
    shared.campus.value = screen(time, playing);
    const covered = reel.update(time, width / height);
    set.visible = !covered || !canvas.dataset.ready;
    if (!set.visible) {
      renderer.render(stage, camera);
      return;
    }
    const { wrap, axis } = positionCamera(
      camera,
      width,
      height,
      shot,
      px * (1 - centered),
      py * (1 - centered),
      centered,
    );
    // Link the reflection program during a chapter, well before the reveal.
    if (!warmed && shot > 24) {
      warmed = true;
      renderer.compile(stage, camera);
    }
    const lacquer = ease(61.4, 63.8, shot);
    const ground = floorLevel(wrap);
    for (const { glyph, mesh, reflection } of cast) {
      mesh.position.set(...letterPosition(glyph, wrap));
      reflection.position.copy(mesh.position);
      reflection.visible = lacquer > 0;
    }
    footlight.set(axis * (1 - wrap), ground, 0).project(camera);
    shared.lacquer.value = lacquer;
    shared.ground.value = ground;
    shared.horizon.value = footlight.y * 0.5 + 0.5;
    shared.seconds.value = shot;
    shared.axis.value = axis;
    shared.reveal.value = ease(57.7, 61.7, shot);
    shared.videoMix.value = ease(46, 50, shot);
    shared.sweep.value = (shot - 62.7) * 270 - 118;
    lighting.update(shot, width / height, canvas.height);
    renderer.render(stage, camera);
    if (
      !signal.aborted &&
      !canvas.dataset.ready &&
      (shot >= 62 || cast[glyphs.indexOf(focus[i])].uniforms.film.value)
    ) {
      canvas.dataset.ready = 'true';
      onReady(true);
    }
  }

  function dispose() {
    if (signal.aborted) return;
    events.abort();
    delete canvas.dataset.ready;
    onReady(false);
    cancelAnimationFrame(frame);
    clearTimeout(settle);
    observer.disconnect();
    for (const { mesh, reflection, uniforms } of cast) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      reflection.material.dispose();
      uniforms.plate.value?.dispose();
    }
    reel.dispose();
    lighting.dispose();

    field.dispose();
    sky.geometry.dispose();
    sky.material.dispose();
    renderer.dispose();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  window.addEventListener(
    'pointermove',
    (event) => {
      if (
        event.pointerType !== 'mouse' ||
        !width ||
        !height ||
        (event.target instanceof Element &&
          event.target.closest('button,input')) ||
        document.querySelector('dialog[open]')
      )
        return;
      aimX = (2 * event.clientX) / width - 1;
      aimY = (2 * event.clientY) / height - 1;
      schedule();
    },
    { signal, passive: true },
  );
  document.addEventListener(
    'pointerleave',
    () => {
      if (aimX || aimY) {
        aimX = aimY = 0;
        schedule();
      }
    },
    { signal },
  );
  canvas.addEventListener('webglcontextlost', dispose, { signal });
  renderer.debug.onShaderError = (_gl, _program, vs, fs) => {
    console.warn(gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs));
    dispose();
  };
  return {
    update(seconds: number, running: boolean, now?: number) {
      if (signal.aborted) return;
      if (!playing && running) lastDraw = performance.now();
      if (playing && !running) {
        lastTime = seconds;
        setScale(stillScale);
      }
      time = seconds;
      playing = running;
      if (document.hidden) screen(time, false);
      else if (now !== undefined) {
        // Playback and scroll damping already run in a frame callback.
        // Render with that timestamp instead of falling a frame behind.
        cancelAnimationFrame(frame);
        draw(now);
      } else schedule();
    },
    dispose,
  };
}
