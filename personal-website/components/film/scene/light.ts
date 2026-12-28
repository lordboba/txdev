import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  type Group,
} from 'three';
import { ease } from './camera';
import { type Glyph } from './letters';

const additive = {
  transparent: true,
  depthTest: false,
  depthWrite: false,
  blending: AdditiveBlending,
};

// Each little softbox is attached to a real corner in letter space. Project
// its centre through the camera, but keep its refraction in lens space.
const glintVertex = /*glsl*/ `
uniform float aspect;
uniform float span;
varying vec2 xy;
void main() {
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(0.,0.,0.,1.);
  xy=position.xy*vec2(1.,.46);
  clip.xy+=xy*span*clip.w*vec2(1./aspect,1.);
  gl_Position=clip;
}
`;
const glintFragment = /*glsl*/ `
varying vec2 xy;
uniform float power;
uniform float warmth;
float lobe(float x,float s){return s*s/(x*x+s*s);}
void main(){
  float d=length(xy);
  float mask=1.-smoothstep(.3,.46,d);
  float aura=(.21*lobe(d,.19)+.73*lobe(d,.063))*mask;
  float line=lobe(xy.y,.003)*lobe(xy.x,.28)*(1.-smoothstep(.52,.99,abs(xy.x)));
  float light=1.7*lobe(d,.017)+.28*line+.14*lobe(xy.y,.02)*lobe(xy.x,.48);
  vec3 tint=mix(vec3(1.,.10,.055),vec3(1.,.56,.24),warmth);
  vec3 color=light*mix(tint,vec3(1.),lobe(d,.05))+aura*tint;
  gl_FragColor=vec4(color*power,1.);
}
`;

function dust() {
  const positions: number[] = [];
  let seed = 321;
  function random() {
    seed = Math.imul(16807, seed) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 540; i++) positions.push(random(), random(), random());
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  const material = new ShaderMaterial({
    ...additive,
    uniforms: { seconds: { value: 0 }, height: { value: 0 } },
    vertexShader: /*glsl*/ `
      uniform float seconds;
      uniform float height;
      varying vec3 colour;
      void main(){
        float z=position.z;
        float age=seconds*(.38+z)+position.y*47.;
        vec2 flow=vec2(.012*sin(age)-cameraPosition.x*.00062*z,.01*seconds*z+.01*cos(age));
        vec2 xy=fract(position.xy+flow)*2.-1.;
        gl_Position=vec4(xy,0.,1.);
        float bokeh=pow(z,34.);
        gl_PointSize=clamp((1.+2.2*z+14.*bokeh)*height/960.,1.,24.);
        colour=mix(vec3(1.,.29,.125),vec3(1.,.77,.61),position.x);
        colour*=(.22+.18*sin(age*1.68))*(1.-.88*bokeh);
      }
    `,
    fragmentShader: /*glsl*/ `
      varying vec3 colour;
      void main(){
        vec2 p=gl_PointCoord-.5;
        gl_FragColor=vec4(colour*exp(-dot(p,p)*15.),1.);
      }
    `,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

export function lights(stage: Group, anchor: (glyph: Glyph) => Mesh) {
  const air = dust();
  stage.add(air);
  const quad = new PlaneGeometry(2, 2);
  const lights = Array.from({ length: 5 }, () => {
    const light = new Mesh(
      quad,
      new ShaderMaterial({
        ...additive,
        uniforms: {
          span: { value: 0 },
          aspect: { value: 1 },
          power: { value: 0 },
          warmth: { value: 0 },
        },
        vertexShader: glintVertex,
        fragmentShader: glintFragment,
      }),
    );
    light.frustumCulled = false;
    stage.add(light);
    return light;
  });
  return {
    update(t: number, aspect: number, height: number) {
      air.material.uniforms.seconds.value = t;
      air.material.uniforms.height.value = height;
      for (const light of lights) light.visible = false;
      let index = 0;
      function fire(
        key: Glyph,
        x: number,
        y: number,
        power: number,
        warmth = 1,
        span = 1,
      ) {
        if (power <= 0.001) return;
        const light = lights[index++];
        light.position.set(x, y, 0.1).add(anchor(key).position);
        light.visible = true;
        const u = light.material.uniforms;
        u.power.value = power * 0.78;
        u.aspect.value = aspect;
        u.warmth.value = warmth;
        u.span.value = span * Math.min(1, aspect * 1.4);
      }
      const wave = (center: number, width: number) =>
        1 - ease(0, width, Math.abs(t - center));
      const slide = ease(0, 5.5, t);
      fire('X', -17 - 17 * slide, 30 * slide, 1.1 * wave(0.2, 5.7), 1, 1.36);
      fire('X', 20 + 12 * slide, 7 + 16 * slide, 0.86 * wave(2.1, 5), 0, 0.87);
      fire('R', -33, 28 - t, 1.07 * wave(10, 4), 0, 0.95);
      fire('E', -12, 8, 0.86 * wave(18, 4.6), 1, 0.7);
      fire('E', 21, -28, 0.75 * wave(22.5, 2.2), 0, 0.58);
      fire('L', -7, -28, 1.02 * wave(27, 3), 1, 0.85);
      fire('Y', 12, 1, 0.9 * wave(35, 4), 0.1);
      fire('T', 18, 29, 0.83 * wave(43, 3), 1, 0.8);
      fire('L', -29, 37, 1.23 * wave(47, 1.4), 0);
      fire('X', -17, 2, 0.76 * wave(53, 4.7), 0.98, 0.73);
      fire('X', 19, 7, 1.34 * wave(58, 3), 0, 0.92);
      fire('X', -1, 20, 1.88 * wave(60.9, 1.35), 1, 1.55);
      if (t > 61) {
        const up = ease(61, 63, t);
        fire('T', -22, 48, up * (0.64 + wave(61.9, 0.86)), 0.15, 0.82);
        fire('E', 10, -48, up * 0.42, 0.8, 0.74);
        fire('X', 32, 52, up * (0.67 + 0.21 * Math.cos(t - 63)), 0, 1.07);
        fire('O', 39, -19, up * (0.53 + 0.27 * Math.sin(t - 62)), 1, 0.69);
      }
    },
    dispose() {
      air.geometry.dispose();
      air.material.dispose();
      quad.dispose();
      for (const light of lights) light.material.dispose();
    },
  };
}
