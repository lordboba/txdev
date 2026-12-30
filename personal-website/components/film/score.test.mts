import test from 'node:test';
import assert from 'node:assert/strict';
import { soundtrack } from './score.ts';
import { cueIndex } from './cueIndex.ts';

const path = '/film/in-motion.mp3';

class Speaker extends EventTarget {
  muted = false;
  paused = true;
  seeking = false;
  readyState = 0;
  HAVE_METADATA = 1;
  src = '';
  seeks: number[] = [];
  counter = 0;
  get currentTime() {
    return this.counter;
  }
  set currentTime(t: number) {
    this.seeks.push(t);
    if (this.readyState < 1) throw Error('Cold seek');
    this.counter = t;
  }
  hasAttribute() {
    return Boolean(this.src);
  }
  removeAttribute() {
    this.src = '';
  }
  load() {
    this.readyState = 0;
  }
  play() {
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
}

function mount() {
  const life = new AbortController();
  const audio = new Speaker();
  const errors: number[] = [];
  const music = soundtrack(
    audio as unknown as HTMLAudioElement,
    path,
    life.signal,
    () => errors.push(1),
  );
  return { life, audio, music, errors };
}

test('a cold tap reaches play in the gesture and defers seeking until metadata', async () => {
  const { audio, music, errors } = mount();
  assert.ok(audio.muted && audio.paused && !audio.src);
  audio.muted = false;
  const started = music.play(8);
  assert.equal(audio.paused, false);
  await started;
  assert.equal(audio.src, path);
  assert.deepEqual(audio.seeks, []);
  const time = performance.now();
  assert.equal(music.position(8.2, time), 8.2);
  audio.readyState = 3;
  assert.equal(music.position(8.5, time + 300), 8.5);
  assert.deepEqual(audio.seeks, [8.5]);
  audio.counter = 8.8;
  assert.equal(music.position(9, time + 800), 8.8);
  music.pause();
  assert.equal(music.position(13, time + 4800), 13);
  assert.deepEqual(errors, []);
});

test('a cold AAC start keeps the first beat while WebKit primes its clock', async () => {
  const { audio, music, errors } = mount();
  audio.muted = false;
  await music.play(0);
  const now = performance.now();
  audio.readyState = 3;
  // The first playing event can arrive well before the clock advances.
  music.position(0.21, now + 210);
  assert.deepEqual(audio.seeks, []);
  audio.counter = 0.05;
  assert.equal(music.position(0.26, now + 260), 0.05);
  audio.counter = 0.48;
  assert.equal(music.position(0.48, now + 690), 0.48);
  assert.deepEqual(audio.seeks, []);
  assert.deepEqual(errors, []);
});

test('a genuinely late first buffer still joins the running picture', async () => {
  const { audio, music } = mount();
  await music.play(0);
  audio.readyState = 3;
  music.position(1.2, performance.now() + 1200);
  assert.deepEqual(audio.seeks, [1.2]);
});

test('seek rounding does not end the grace period before audio arrives', async () => {
  const { audio, music, errors } = mount();
  await music.play(0);
  const now = performance.now();
  audio.readyState = 3;
  music.position(0.5374, now + 537);
  audio.counter = 0.537;
  music.position(0.56, now + 560);
  audio.counter = 0.538;
  music.position(0.58, now + 580);
  music.position(1.45, now + 1450);
  assert.deepEqual(errors, []);
  audio.counter = 0.59;
  assert.equal(music.position(1.5, now + 1500), 1.5);
  assert.deepEqual(audio.seeks, [0.5374, 1.5]);
});

test('an output rejection keeps the visual clock running and allows a retry', async () => {
  const { audio, music, errors, life } = mount();
  const play = audio.play.bind(audio);
  audio.play = () => {
    throw new DOMException('Denied', 'NotAllowedError');
  };
  await music.play(6);
  assert.equal(errors.length, 1);
  assert.ok(audio.muted && audio.paused && !audio.src);
  assert.equal(music.position(7, performance.now()), 7);
  audio.play = play;
  audio.muted = false;
  await music.play(9);
  assert.equal(audio.paused, false);
  life.abort();
  assert.ok(audio.paused);
  audio.dispatchEvent(new Event('error'));
  assert.equal(errors.length, 1);
});

test('slow audio output joins the picture once and still detects a later stall', async () => {
  const { audio, music, errors } = mount();
  audio.readyState = 3;
  audio.muted = false;
  await music.play(0);
  const now = performance.now();
  assert.equal(music.position(1.4, now + 1400), 1.4);
  assert.equal(audio.muted, false);
  audio.counter = 0.05;
  assert.equal(music.position(1.5, now + 1500), 1.5);
  assert.deepEqual(audio.seeks, [0, 1.5]);
  audio.counter = 1.6;
  assert.equal(music.position(1.6, now + 1600), 1.6);
  assert.deepEqual(errors, []);
  assert.equal(music.position(2.4, now + 2400), 2.4);
  assert.equal(errors.length, 1);
  assert.ok(audio.muted && audio.paused);
});

test('a stalled or indefinitely loading decoder cannot freeze the dolly', async () => {
  for (const readyState of [0, 3]) {
    const { audio, music, errors } = mount();
    audio.readyState = readyState;
    await music.play(0);
    const elapsed = readyState ? 3100 : 6500;
    assert.equal(
      music.position(elapsed / 1000, performance.now() + elapsed),
      elapsed / 1000,
    );
    assert.equal(errors.length, 1);
    assert.ok(audio.muted && audio.paused);
  }
});

test('a late play rejection after mute cannot cancel the next request', async () => {
  const { audio, music, errors } = mount();
  const play = audio.play.bind(audio);
  const pending = Promise.withResolvers<void>();
  audio.play = () => pending.promise;
  const stale = music.play(3);
  music.pause();
  audio.play = play;
  await music.play(4);
  pending.reject(new Error('Stale audio request'));
  await stale;
  assert.equal(audio.paused, false);
  assert.deepEqual(errors, []);
});

test('cue lookup holds the first frame and selects exact boundaries on older phones', () => {
  const cues = [0.26, 4.06, 8.03, 10.64];
  for (const [at, i] of [
    [0, 0],
    [4.059, 0],
    [4.06, 1],
    [9, 2],
    [15, 3],
  ])
    assert.equal(
      cueIndex(cues, (cue) => at >= cue),
      i,
    );
});
