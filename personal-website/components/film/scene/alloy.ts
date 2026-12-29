import { pencil } from './pencil.ts';
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
} from 'three';

// One small repeatable field. R is unfiltered grain, G is a graded cloud,
// B is the irregular tool marks left in the polished metal.
export function mill() {
  const n = 512;
  const data = new Uint8Array(n * n * 4);
  let seed = 2329;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 0x100000000;
  }
  for (let i = 0; i < data.length; i += 4) {
    data[i] = random() * 256;
    data[i + 1] = 0;
    data[i + 2] = random() * 162;
    data[i + 3] = 255;
  }
  for (let k = 4; k <= 256; k *= 2) {
    const points = Float32Array.from({ length: k * k }, random);
    const weight = 108 * Math.pow(4 / k, 0.78);
    for (let y = 0; y < n; y++) {
      const v = (y * k) / n,
        j = Math.floor(v),
        f = v - j,
        g = f * f * (3 - 2 * f);
      for (let x = 0; x < n; x++) {
        const u = (x * k) / n,
          i = Math.floor(u),
          a = u - i,
          b = a * a * (3 - 2 * a);
        const p = i + k * j,
          q = ((i + 1) % k) + k * j;
        const top = (1 - b) * points[p] + b * points[q];
        const bottom =
          (1 - b) * points[(p + k) % (k * k)] + b * points[(q + k) % (k * k)];
        data[4 * (y * n + x) + 1] += weight * ((1 - g) * top + g * bottom);
      }
    }
  }
  for (let i = 0; i < 1050; i++) {
    const x = Math.floor(random() * n),
      y = Math.floor(random() * n);
    const length = 3 + random() ** 4 * 116;
    for (let j = 0; j < length; j++) {
      data[4 * (y * n + ((x + j) % n)) + 2] = Math.floor(
        148 + 105 * Math.sin((j / length) * Math.PI),
      );
    }
  }
  const texture = new DataTexture(data, n, n);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export const vertex = /*glsl*/ `
attribute vec2 finish;
uniform float mirror;
uniform float ground;
varying vec3 local;
varying vec3 world;
varying vec3 direction;
varying vec2 surface;

void main() {
  local=position;
  world=(modelMatrix*vec4(position,1.)).xyz;
  direction=normal;
  surface=finish;
  // Fold only the projected point through the floor. The casting keeps its
  // real position for shading, so both images share the same moving light.
  vec3 seen=vec3(world.x,mix(world.y,2.*ground-world.y,mirror),world.z);
  gl_Position=projectionMatrix*viewMatrix*vec4(seen,1.);
}
`;

const common = /*glsl*/ `
uniform float seconds;
uniform float reveal;
uniform float sweep;
uniform float aspect;
uniform float lacquer;
uniform sampler2D field;
float square(float x){return x*x;}
float glow(float d,float w){return w*w/(d*d+w*w);}
const vec3 pearl=vec3(1.,.91,.825);
const vec3 ruby=vec3(1.,.105,.055);
`;

// Work directly in display values. These are print-like photographic curves
// and authored strip-light colours; the textures aren't albedo inputs.
export const fragment = /*glsl*/ `
${common}
uniform sampler2D plate;
uniform sampler2D subtitle;
uniform float sketch;
uniform vec4 printWindow;
uniform sampler2D campus;

uniform float axis;
uniform float exposure;
uniform float film;
uniform float plateSize;
uniform float crossing;
uniform float videoMix;
uniform float mirror;
uniform float ground;
varying vec3 local;
varying vec3 world;
varying vec3 direction;
varying vec2 surface;

${pencil}

vec3 grade(vec3 c) {
  float l=dot(c,vec3(.24,.66,.10));
  c=mix(vec3(l),c,1.09);
  c=(c-.45)*1.18+.38;
  c+=mix(vec3(.021,-.004,.002),vec3(.10,.01,-.064),smoothstep(.32,.85,l));
  return .019+max(vec3(.0),c);
}

vec3 rushes(vec2 uv) {
  // A gentle floating gate. The bevel and the film have distinct motion.
  float cycle=sin(.64*seconds);
  vec2 p=uv*(1.-.035*cycle)+vec2(.61*cycle,.52*sin(.89*seconds));
  vec3 image=texture2D(plate,vec2(.5)+p/plateSize).rgb;
  if (crossing>.5) {
    vec2 wing=(p-vec2(-27.,-22.5))/vec2(72.,40.5)+.5;
    vec2 full=p/vec2(92.,51.75)+.5;
    vec2 q=mix(wing,full,videoMix);
    // A round feather across the opening exposures keeps the top edge
    // of the campus clip out of the portrait and the group photograph.
    float edge=1.-smoothstep(.46,.5,max(abs(q.x-.5),abs(q.y-.5)));
    if (seconds<7.) {
      float iris=1.-smoothstep(.195,.5,length((q-.5)*vec2(1.22,1.)));
      edge=mix(edge,iris,smoothstep(0.,.6,videoMix));
    }
    // In the opening the campus sinks into shadow down the lower blade.
    edge*=mix(smoothstep(0.,.42,q.y),1.,videoMix);
    float gate=smoothstep(12.,30.,-p.x-p.y);
    vec3 flight=texture2D(campus,q).rgb;
    image=mix(image,flight,edge*mix(gate,1.,videoMix));
  }
  vec3 graded=grade(image);
  if (crossing>.5) {
    vec3 split=mix(vec3(.93,.32,.21),vec3(1.,.79,.55),smoothstep(-24.,18.,p.x-p.y));
    float luma=dot(graded,vec3(.22,.67,.11));
    float tint=1.-videoMix*(seconds<7.?.46:1.);
    graded=mix(graded,luma*split*1.22,.32*tint);
    graded*=1.-.27*smoothstep(15.,42.,length(p))*tint;
  }
  if(crossing>.5 && seconds>50. && seconds<56.7){
    vec4 caption=texture2D(subtitle,(p+vec2(0.,5.))/vec2(32.,16.)+.5);
    float opacity=smoothstep(50.,51.9,seconds)*(1.-smoothstep(55.,56.7,seconds));
    graded=mix(graded,caption.rgb,caption.a*opacity);
  }
  if(sketch < .8) {
    vec2 frame=clamp((p-printWindow.xy)/printWindow.zw+.5,0.,1.);
    graded=pencil(plate,.5+p/plateSize,frame,graded,sketch);
  }
  return graded;
}

vec3 steel(vec3 r, vec3 v, float grain, float scuff) {
  // Strip softboxes, a black flag and a red bounce; the camera moves
  // through their reflections. The side faces reflect their neighbours.
  float side=1.-abs(direction.z);
  float depth=max(0.,-local.z-3.);
  float w=world.x*.005+seconds*.43;
  float falloff=world.y*.018+sin(w)*.53;
  float strip=r.x*.83+r.y*.59+falloff+scuff*.038+depth*.074;
  float edge=r.z*.41+world.y*.013-r.x*.48-sin(w*.75)*.7;
  vec3 light=vec3(.073,.055,.064);
  light+=vec3(.68,.84,1.)*(.57*glow(strip-.52,.42)+1.21*glow(strip-.52,.12));
  light+=vec3(.9,.97,1.)*(.86*glow(strip+.85,.27)+.89*glow(strip+.76,.055));
  light+=ruby*(1.34*glow(edge-.37,.11)+.64*glow(edge-.38,.32));
  light+=vec3(.93,.96,1.)*.68*glow(edge+.91,.13);
  float distanceFromLip=1.-smoothstep(-3.,-.2,local.z);
  float occlusion=mix(1.,.16+.24*glow(depth-11.,4.),side*distanceFromLip);
  light*=occlusion;
  light+=pearl*.18*glow(depth-9.2,.095)*side;
  light+=vec3(1.,.86,.69)*.58*glow(depth-10.,.14)*side;
  light+=vec3(.37,.23,.19)*pow(1.-abs(dot(v,direction)),4.);
  light*=.95+.17*grain+.34*scuff;
  return light;
}

vec3 silver(float scratch, float grain) {
  float u=world.x*.011;
  float y=local.y*.018+sin(u+.4*seconds)*.14;
  y+=.06*scratch+world.x*.0006;
  float b=.26+.34*smoothstep(-.14,.13,y)+.19*glow(y-.69,.33);
  b+=.25*glow(y-.48,.09)+.13*glow(y-.97,.04);
  b-=.29*glow(y+.16,.22);
  b+=.31*glow(y+.7,.33);
  vec3 chrome=vec3(.078,.066,.076)+b*mix(vec3(.81,.834,.89),vec3(1.,.99,.98),smoothstep(.2,.85,y));
  chrome+=ruby*.66*glow(y+.91,.17);
  float key=world.x*.0036+sin(seconds*.46)*.3+local.y*.005;
  chrome*=.66+.57*glow(key+.92,.34)+.51*glow(key-.44,.25);
  chrome+=vec3(1.,.83,.73)*.32*glow(key+.2,.11);
  chrome+=grain*.071+scratch*.18;
  return chrome;
}

void main() {
  vec3 eye=cameraPosition;
  eye.y=mix(eye.y,2.*ground-eye.y,mirror);
  vec3 v=normalize(eye-world);
  vec3 r=reflect(-v,direction);
  vec2 p=local.xy;
  vec2 tangent=vec2(p.x-p.y*.1, p.y+local.z);
  float scuff=texture2D(field,tangent*vec2(.0039,.126)).b-.32;
  float grain=texture2D(field,gl_FragCoord.xy/512.).r-.5;
  float tarnish=texture2D(field,tangent*.041).g-.5;
  float gleam=glow(world.x+world.y*.55-sweep,17.);
  vec3 result;
  if(surface.x>.5) {
    float amount=film*(1.-reveal);
    result=vec3(0.);
    if (amount < 1.) result=silver(scuff,grain);
    if (amount > 0.) {
      vec3 image=rushes(p);
      float sheen=glow(r.x+.6*r.y+.6*sin(seconds*.49)-.2,.18);
      float mark=glow(p.x*.027+p.y*.021-.7*sin(seconds*.64),.06);
      image=image*exposure+pearl*(sheen*.11+mark*.045)+.058*grain;
      image+=.045*tarnish;
      result=mix(result,image,amount);
    }
    result*=surface.y;
  } else {
    result=steel(r,v,grain,scuff)*surface.y;
    result+=tarnish*.11;
  }
  // Dim the bevels momentarily just before the name resolves.
  float blackout=smoothstep(56.9,59.9,seconds)*(1.-smoothstep(60.6,61.14,seconds));
  // Outside the point of interest, leave the slabs in the dark.
  result*=mix(1.-.7*smoothstep(33.,94.,abs(world.x-axis)),1.,reveal);
  result*=1.-blackout*(surface.x>.5?.32:.19);
  result+=gleam*(.7+.3*surface.x)*vec3(1.,.97,.82);
  // Lacquer loses the image with height and breaks it along the polish.
  float polish=texture2D(field,vec2(world.x*.0007,world.y*.02)).g;
  float gloss=lacquer*.54*exp(-max(0.,world.y-ground)/58.)*(.7+.6*polish);
  result*=mix(vec3(1.),vec3(1.,.84,.77),mirror);
  gl_FragColor=vec4(result,mix(1.,gloss,mirror));
}
`;

export const screenVertex = /*glsl*/ `
varying vec2 st;
void main() {
  st=uv;
  gl_Position=vec4(position.xy,.9999,1.);
}
`;

export const backdrop = /*glsl*/ `
${common}
uniform float horizon;
varying vec2 st;
void main(){
  vec2 p=(st-vec2(.55,.52))*vec2(aspect,1.);
  float t=seconds*.017;
  vec2 flow=p*vec2(.62,1.)+vec2(t,-t);
  float mist=texture2D(field,flow*.64).g;
  float dust=texture2D(field,flow*1.42+mist*.2).g;
  float grain=texture2D(field,gl_FragCoord.xy/512.).r-.5;
  float cloud=(.11+mist*dust*2.18)*(1.-.8*smoothstep(56.9,59.9,seconds)*(1.-smoothstep(60.6,61.14,seconds)));
  vec3 color=vec3(.024,.006,.009);
  float fieldLight=glow(length(p-vec2(.17,.08)),.56);
  color+=vec3(.62,.048,.023)*cloud*(.32*fieldLight+.24*glow(length(p-vec2(.32,-.27)),.28));
  // The wall reflects in a black floor and falls away toward the lens.
  float drop=horizon-.52-p.y;
  float under=lacquer*smoothstep(0.,.005,drop);
  vec2 wall=vec2(p.x,p.y+2.*drop*under);
  vec3 cyclorama=mix(vec3(.064,.004,.013),vec3(.74,.047,.045),glow(length(wall*vec2(.71,1.18)),.51));
  cyclorama+=vec3(.18,.015,.012)*cloud*glow(wall.y-.055,.19);
  cyclorama*=mix(1.,.1+.42*exp(-7.*max(0.,drop)),under);
  cyclorama+=vec3(1.,.2,.08)*.34*lacquer*glow(drop,.0028)*glow(st.x-.5,.24);
  color=mix(color,cyclorama,reveal);
  color+=grain*.029;
  gl_FragColor=vec4(color,1.);
}
`;
