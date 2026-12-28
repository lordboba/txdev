import {
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  TextureLoader,
  Vector4,
  type Scene,
  type Texture,
} from 'three';
import { takes } from '../../../content/photos.ts';
import { ease } from './camera';
import { screenVertex } from './alloy';

const fragment = /*glsl*/ `
varying vec2 st;
uniform sampler2D a,b,grain;
uniform vec4 cropA,cropB;
uniform float change,clock,aspect,show,hand;

float glow(float x,float w){return w*w/(x*x+w*w);}

// The cut is a bar of the same alloy as the letters: a lit chamfer, a black
// channel and a red bounce, with a highlight that runs along it as it moves.
vec3 bevel(float x,float run,float warmth){
  vec3 metal=vec3(.1,.03,.026);
  metal+=vec3(1.,.9,.8)*(1.05*glow(x-.52,.12)+.3*glow(x-.2,.3));
  metal+=vec3(1.,.11,.06)*.85*glow(x+.6,.2);
  metal*=.5+.85*glow(run,.3);
  metal*=1.-.92*glow(x+.12,.07);
  return mix(metal*vec3(1.,.2,.13),metal,warmth);
}

// signX picks a side of the two-up. pan is the photo's own camera direction
// and stays with it when it becomes the outgoing shot, so a cut never jumps.
vec3 expose(sampler2D img,vec4 crop,float signX,float pan,float settle,float upright){
  // A two-up spread lets both faces in the tall office selfie stay in shot.
  // Open the office panel before sliding the divider off the left edge.
  // Both pictures must be full-width again when the next pair is bound.
  float spread=smoothstep(1.,1.45,aspect)*smoothstep(9.34,9.72,clock)
    *(1.-smoothstep(10.23,10.52,clock));
  float width=1.-.437*spread;
  vec2 span=min(vec2(1.),vec2(aspect*width/.75,.75/(aspect*width)));
  vec2 panel=vec2((st.x-.5)/width+.5-signX*spread*.40,st.y);
  float k=crop.w;
  float spin=pan*(.026-.04*k)*(1.-smoothstep(3.,5.,clock));
  mat2 rotate=mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
  // An arriving photo rides in with the blade and settles back into frame.
  span/=crop.z*(1.045+.095*k)*(1.+.1*settle);
  vec2 centre=vec2(crop.x,1.-crop.y)+vec2(pan*.022,-.028)*(k-.5);
  centre+=mix(vec2(1.,0.),vec2(0.,1.),upright)*pan*.045*settle;
  centre=clamp(centre,span*.52,1.-span*.52);
  vec2 uv=centre+(rotate*(panel-.5))*span;
  vec3 raw=texture2D(img,uv).rgb;
  float l=dot(raw,vec3(.26,.62,.12));
  float g=texture2D(grain,gl_FragCoord.xy/512.+clock*.85).r-.5;
  float radius=length((st-.5)*vec2(.92,1.));
  float paper=1.-smoothstep(3.83,5.83,clock+.55*st.x);
  float ink=1.-smoothstep(.024,.14,length(vec2(dFdx(l),dFdy(l))));
  vec2 dots=mat2(.86,-.5,.5,.86)*gl_FragCoord.xy/6.;
  float dotScreen=length(fract(dots)-.5);
  float density=l+g*.055+(.32-dotScreen)*.27;
  float develop=smoothstep(.73,3.65,clock);
  vec3 printColor=mix(vec3(.05,.008,.006),vec3(.9,.062,.018),smoothstep(.14,.30,density));
  printColor=mix(printColor,vec3(1.,.57,.13),smoothstep(.38,.51,density)*develop);
  printColor=mix(printColor,vec3(1.,.907,.66),smoothstep(.6,.72,density)*develop);
  printColor*=.45+.55*ink;
  vec3 graded=(raw-.35)*1.12+vec3(.388,.34,.314);
  graded+=vec3(.055,.01,.007)*smoothstep(.38,.7,radius);
  vec3 color=mix(graded,printColor,paper);
  return color*(1.-.58*smoothstep(.26,.74,radius))+g*.049;
}
void main(){
  // A tall frame is cut by a rising or falling blade that crosses its full
  // width. Widescreen keeps the lateral wipe.
  float upright=1.-smoothstep(.86,1.24,aspect);
  vec2 along=mix(st,st.yx,upright);
  float diagonal=mix(along.x,1.-along.x,hand)+mix(.24,.14,upright)*(along.y-.5);
  float edge=mix(-.22,1.26,change)-diagonal;
  float split=smoothstep(1.,1.45,aspect);
  if(clock>=9.34&&clock<10.64){
    float divider=.44+.66*(1.-change)-.64*smoothstep(10.28,10.64,clock);
    edge=mix(edge,st.x-divider+.13*(st.y-.5),split);
  }
  if(clock>=10.64&&clock<10.95)edge=mix(edge,change*1.2-st.x-.06+.09*(st.y-.5),split);
  // Distance from the cut in picture heights, whatever its slope.
  float slope=length(vec2(dFdx(edge),dFdy(edge)));
  float d=edge/max(slope,1e-6)*abs(dFdy(st.y));
  float pan=1.-2.*hand;
  vec3 prev=expose(b,cropB,clock>=10.64?1.:-1.,-pan,0.,upright);
  vec3 next=expose(a,cropA,1.,pan,1.-change,upright);
  // The incoming plate sits above the last one and shades it.
  const float bar=.0105;
  prev*=1.-.62*exp(26.*min(0.,d+bar));
  next*=1.-.3*exp(-60.*max(0.,d-bar));
  float warmth=smoothstep(3.3,4.6,clock);
  float solid=1.-smoothstep(bar,bar+.0013,abs(d));
  vec3 color=mix(prev,next,step(0.,d));
  color=mix(color,bevel(d/bar,along.y-mix(.1,.9,change),warmth),solid);
  color+=vec3(1.,.22,.045)*.9*glow(d,.04)*(.14+.62*warmth)*(1.-.8*solid);
  color+=vec3(.48,.19,.07)*pow(max(0.,1.-abs(clock-4.12)*5.),2.);
  gl_FragColor=vec4(color,show);
}
`;

// An optical wipe joins two independent camera moves. Only decode the next
// few photographs when the playhead approaches them, never on a fresh cover.
export function montage(stage: Scene, field: Texture, refresh: () => void) {
  const loader = new TextureLoader();
  const ready = new Map<string, Texture>();
  const pending = new Set<string>();
  let disposed = false;
  const u = {
    clock: { value: 0 },
    change: { value: 0 },
    show: { value: 0 },
    aspect: { value: 1 },
    hand: { value: 0 },
    cropA: { value: new Vector4() },
    cropB: { value: new Vector4() },
    a: { value: field },
    b: { value: field },
    grain: { value: field },
  };
  const screen = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: u,
      vertexShader: screenVertex,
      fragmentShader: fragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  screen.renderOrder = 50;
  screen.frustumCulled = false;
  screen.visible = false;
  stage.add(screen);
  function load(path: string) {
    if (pending.has(path)) return;
    pending.add(path);
    loader.load(path, (texture) => {
      if (disposed) {
        texture.dispose();
        return;
      }
      ready.set(path, texture);
      refresh();
    });
  }
  function frame(i: number, clock: number, crop: Vector4) {
    const [start, path, x, y, z] = takes[i];
    const end = takes[i + 1]?.[0] ?? 14;
    const f = Math.min(1, (clock - start) / (end - start));
    crop.set(x, y, z, i % 2 === 0 ? f : 1 - f);
    return ready.get(path);
  }
  return {
    update(t: number, aspect: number) {
      screen.visible = false;
      if (t <= 0 || t > 14.1) return;
      const i = Math.max(
        0,
        takes.findLastIndex(([at]) => at <= t),
      );
      const j = Math.max(0, i - 1);
      for (let n = j; n < Math.min(i + 4, takes.length); n++) load(takes[n][1]);
      const a = frame(i, t, u.cropA.value);
      if (!a) return;
      u.a.value = a;
      u.b.value = frame(j, t, u.cropB.value) ?? a;
      u.hand.value = i % 2;
      u.aspect.value = aspect;
      u.clock.value = t;
      u.show.value = ease(0.13, 0.58, t) * (1 - ease(13.27, 14.08, t));
      u.change.value =
        i === 0 ? 1 : ease(0, t < 4 ? 0.18 : 0.31, t - takes[i][0]);
      screen.visible = u.show.value > 0.001;
      return u.show.value === 1;
    },
    dispose() {
      disposed = true;
      for (const t of ready.values()) t.dispose();
      screen.geometry.dispose();
      screen.material.dispose();
    },
  };
}
