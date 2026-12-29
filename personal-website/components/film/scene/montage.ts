import {
  Mesh,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  TextureLoader,
  Vector4,
  type Texture,
} from 'three';
import { takes, type Moment } from '@/content/photos';
import { cueIndex } from '../cueIndex.ts';
import { screenVertex } from './alloy';
import { ease, unit } from './camera';
import { pencil } from './pencil';

// Both sides of a moving cut are live. Each plate can be one negative or
// a pair. On a tall screen the divider runs across, preserving two faces.
const fragment = /* glsl */ `
varying vec2 st;
uniform sampler2D a,b,c,d,field;
uniform vec4 A,B,C,D;
uniform float aspect,progress,change,show,hand,clock,paired,previousPair,sketch,printA,printB;
${pencil}

float glow(float x,float w){return w*w/(x*x+w*w);}
vec3 blade(float edge, float along, float width){
  float x=edge/width;
  float line=along-.5+.27*sin(1.05*clock);
  vec3 metal=vec3(.21,.11,.105)+vec3(.8,.53,.42)*smoothstep(-1.,1.,x);
  metal+=vec3(.87,.96,1.)*(.5*glow(x-.69,.22)+glow(line,.14));
  metal+=vec3(.8,.16,.045)*glow(x+.74,.12);
  metal+=.08*(texture(field,vec2(along*4.,x*.3)).b-.5);
  return metal;
}
vec3 expose(sampler2D image,vec4 crop,vec2 panel,vec2 span,float pan,float t,float paper,float draw){
  vec2 size=vec2(textureSize(image,0));
  float ratio=aspect*span.x*size.y/(span.y*size.x);
  vec2 view=min(vec2(1.),vec2(ratio,1./ratio));
  view/=crop.z*(1.012+.036*t);
  // Limit horizontal cropping on group portraits. Excess gate height
  // becomes a dark, finely edged matte, rather than cutting off a face.
  view*=max(1.,crop.w/view.x);
  vec2 centre=vec2(crop.x,1.-crop.y)+vec2(pan*.022,-.02)*(t-.5);
  vec2 bound=min(vec2(.5),.5*view);
  centre=clamp(centre,bound,1.-bound);
  vec2 uv=centre+(panel-.5)*view;
  vec3 raw=texture(image,uv).rgb;
  float l=dot(raw,vec3(.26,.62,.12));
  vec3 color=(raw-.36)*1.071+vec3(.378,.359,.351);
  if(paper>.0){
    vec2 dots=mat2(.86,-.5,.5,.86)*uv*size/5.7;
    float radius=length(fract(dots)-.5);
    float intensity=smoothstep(.18,.52,radius+.61*l-.24);
    vec3 duotone=mix(vec3(.045,.011,.036),vec3(1.,.714,.535),l*.8+.2*intensity);
    color=mix(color,duotone,.48);
  }
  if(draw<.8)color=pencil(image,uv,panel,color,draw);
  float border=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
  if(border<0.){
    vec3 ink=textureLod(image,clamp(uv,0.,1.),6.).rgb;
    color=vec3(.04,.022,.025)+.14*ink+.16*glow(border,.012);
    color+=vec3(.6,.29,.21)*glow(border+.005,.0018);
  }
  return color;
}
vec3 spread(sampler2D leftImage,sampler2D rightImage,vec4 first,vec4 second,float pair,float t,float pan,float paper,float draw){
  bool tall=aspect<1.;
  vec2 across=tall?vec2(1.-st.y,st.x):st;
  float slope=(tall?-.052:.078)*pan;
  float seam=across.x-.5+slope*(across.y-.5)-pan*.025*(t-.5);
  bool right=pair>.5 && seam>0.;
  float extent=pair>.5?.5+abs(slope)*.5+.015:1.;
  float center=pair>.5?(right?.75:.25):.5;
  float inside=(across.x-center)/extent+.5;
  vec2 local=tall?vec2(st.x,1.-inside):vec2(inside,st.y);
  vec2 size=tall?vec2(1.,extent):vec2(extent,1.);
  vec3 ink;
  if(right)ink=expose(rightImage,second,local,size,-pan,t,paper,draw-.069);
  else ink=expose(leftImage,first,local,size,pan,t,paper,draw);
  if(pair>.5){
    float x=seam*(tall?1./aspect:aspect);
    ink*=1.-.35*glow(x,.018);
    ink=mix(ink,blade(x,across.y,.0047),1.-smoothstep(.004,.006,abs(x)));
    ink+=vec3(.7,.09,.026)*glow(x,.021)*glow(across.y-t,.24);
  }
  return ink;
}
void main(){
  bool tall=aspect<1.;
  vec2 axis=tall?vec2(1.-st.y,st.x):st;
  float cut=axis.x+(.5-axis.y)*.144*hand;
  float edge=(mix(-.12,1.12,change)-cut)*(tall?1./aspect:aspect);
  vec3 color;
  if(edge<0.) color=spread(c,d,C,D,previousPair,1.,-hand,printB,1.);
  else color=spread(a,b,A,B,paired,progress,hand,printA,sketch);
  float width=.0105;
  if (change<1.) {
    float gap=abs(edge);
    float solid=1.-smoothstep(width*.9,width*1.1,gap);
    color*=1.-(edge<0.?.74:.25)*exp(-24.*gap);
    color=mix(color,blade(edge,axis.y,width),solid);
    color+=vec3(.84,.182,.054)*glow(edge,.035)*(.26+.9*glow(axis.y-change,.26));
  }
  float vignette=length((st-.5)*vec2(.94,1.));
  float grain=texture(field,gl_FragCoord.xy/512.+clock*.81).r-.5;
  color*=1.-.46*smoothstep(.31,.75,vignette);
  gl_FragColor=vec4(color+.044*grain,show);
}
`;

function crop(target: Vector4, photo: Moment) {
  return target.set(photo.x, photo.y, photo.zoom, photo.width ?? 0);
}

export function montage(field: Texture, refresh: () => void) {
  const stage = new Scene();
  const loader = new TextureLoader();
  const ready = new Map<string, Texture>();
  const pending = new Set<string>();
  const wanted = new Set<string>();
  const failed = new Set<string>();
  const texture = () => ({ value: field });
  const box = () => ({ value: new Vector4() });
  const u = {
    field: texture(),
    a: texture(),
    b: texture(),
    c: texture(),
    d: texture(),
    A: box(),
    B: box(),
    C: box(),
    D: box(),
    clock: { value: 0 },
    progress: { value: 0 },
    change: { value: 0 },
    show: { value: 0 },
    aspect: { value: 1 },
    hand: { value: 1 },
    paired: { value: 0 },
    previousPair: { value: 0 },
    sketch: { value: 1 },
    printA: { value: 0 },
    printB: { value: 0 },
  };
  const screen = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: u,
      vertexShader: screenVertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
  );
  screen.frustumCulled = false;
  stage.add(screen);
  let index = -1;
  let reversing = false;
  let inWipe = false;

  function load(path: string) {
    if (ready.has(path) || pending.has(path) || failed.has(path)) return;
    pending.add(path);
    loader.load(
      path,
      (photo) => {
        pending.delete(path);
        if (!wanted.has(path)) {
          photo.dispose();
          return;
        }
        ready.set(path, photo);
        refresh();
      },
      undefined,
      () => {
        pending.delete(path);
        failed.add(path);
        if (wanted.has(path)) refresh();
      },
    );
  }

  // Five negatives at most, even on a long reverse scrub. After a cut the
  // outgoing pair yields its slots to the next photos in the travel direction.
  function prepare(i: number, wiping: boolean) {
    if (index === i && inWipe === wiping) return;
    if (index !== i) reversing = i < index;
    index = i;
    inWipe = wiping;
    wanted.clear();
    if (index >= 0) {
      const direction = reversing ? -1 : 1;
      for (const offset of [
        0,
        wiping ? -1 : direction,
        direction,
        2 * direction,
        -direction,
        3 * direction,
      ]) {
        for (const panel of takes[i + offset]?.panels ?? []) {
          if (wanted.size < 5) wanted.add(panel.src);
        }
      }
    }
    u.a.value = u.b.value = u.c.value = u.d.value = field;
    for (const [src, image] of ready) {
      if (wanted.has(src)) continue;
      image.dispose();
      ready.delete(src);
    }
    for (const path of wanted) load(path);
  }

  function bind(i: number, previous: boolean) {
    const take = takes[i];
    const [left, right] = take.panels;
    const a = ready.get(left.src);
    const b = right && ready.get(right.src);
    if (!a && !b) return false;
    const isPair = !!(a && b);
    (previous ? u.c : u.a).value = (a ?? b)!;
    (previous ? u.d : u.b).value = (b ?? a)!;
    crop((previous ? u.C : u.A).value, a ? left : right!);
    crop((previous ? u.D : u.B).value, b ? right! : left);
    (previous ? u.previousPair : u.paired).value = Number(isPair);
    (previous ? u.printB : u.printA).value = Number(take.effect === 'print');
    return true;
  }

  return {
    stage,
    get opacity() {
      return u.show.value;
    },
    get complete() {
      return [...wanted].every((src) => ready.has(src) || failed.has(src));
    },
    update(t: number, aspect: number) {
      u.show.value = 0;
      if (t <= 0 || t >= 14.08) {
        prepare(-1, false);
        return;
      }
      const i = cueIndex(takes, (take) => take.start <= t);
      const take = takes[i];
      const end = takes[i + 1]?.start ?? 14.08;
      const dt = t - take.start;
      const change =
        i === 0 ? 1 : ease(0, Math.min(0.32, (end - take.start) * 0.32), dt);
      const wiping = change < 1;
      prepare(i, wiping);
      const progress = unit(dt / (end - take.start));
      const current = bind(i, false);
      const previous = wiping && bind(i - 1, true);
      if (!current && !previous) return;
      u.clock.value = t;
      u.progress.value = progress;
      u.aspect.value = aspect;
      u.sketch.value = take.effect === 'sketch' ? progress : 1;
      u.hand.value = i % 2 ? -1 : 1;
      u.change.value = !current ? 0 : previous ? change : 1;
      u.show.value = ease(0.13, 0.58, t) * (1 - ease(13.27, 14.08, t));
    },
    dispose() {
      prepare(-1, false);
      screen.geometry.dispose();
      screen.material.dispose();
    },
  };
}
