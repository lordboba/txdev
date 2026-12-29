import {
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Texture,
  WebGLRenderer,
} from 'three';
import { mill, screenVertex } from '../scene/alloy';
import { pencil } from '../scene/pencil';

// Imported only on an explicit Play or scrub. This print uses the same
// graphite texture and ink front as the film, in the photo’s own coordinates.
export function develop(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    powerPreference: 'low-power',
  });
  if (!gl) return null;
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: false });
  const field = mill();
  const image = new Texture();
  const progress = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: { field: { value: field }, negative: { value: image }, progress },
    vertexShader: screenVertex,
    fragmentShader: /* glsl */ `
      varying vec2 st;
      uniform sampler2D field, negative;
      uniform float progress;
      ${pencil}
      void main() {
        vec3 rgb = texture2D(negative, st).rgb;
        gl_FragColor = vec4(pencil(negative, st, st, rgb, progress), 1.);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
  const scene = new Scene();
  const camera = new OrthographicCamera();
  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  renderer.debug.onShaderError = () => {
    throw new Error('Pencil shader unavailable');
  };
  return {
    draw(photo: HTMLImageElement, amount: number) {
      if (image.image !== photo) {
        // Release the previous photo before uploading a differently sized one.
        image.dispose();
        image.image = photo;
        image.needsUpdate = true;
        const w = photo.naturalWidth;
        const h = photo.naturalHeight;
        const scale = Math.min(1, Math.sqrt(1350000 / (w * h)));
        renderer.setSize(Math.round(w * scale), Math.round(h * scale), false);
      }
      // The timeline has a hold on either side. Trim these off the manual
      // control so that every slider step moves the edge.
      progress.value = 0.3 + 0.5 * amount;
      renderer.render(scene, camera);
      canvas.dataset.ready = 'true';
    },
    dispose() {
      image.dispose();
      field.dispose();
      mesh.geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
