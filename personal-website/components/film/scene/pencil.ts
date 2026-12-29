// Adapted from Tyler's Film-Photos preview. `uv` samples the actual negative,
// `frame` measures the sweep within the print. Both are local to the surface
// so the strokes stay on the subject while the camera moves or reverses.
export const revealSeconds = 2.15;

export const pencil = /* glsl */ `
vec3 pencil(sampler2D src, vec2 uv, vec2 frame, vec3 photo, float progress) {
  if (progress >= .8) return photo;
  const vec3 weights=vec3(.26,.62,.12);
  vec2 px=uv*vec2(textureSize(src,0));
  vec2 noise=texture(field,px/512.).rg-.5;
  float l=dot(texture(src,uv).rgb,weights);
  float fine=dot(textureLod(src,uv,2.1).rgb,weights);
  float wash=dot(textureLod(src,uv,4.25).rgb,weights);
  float edge=max(0.,(fine-l)*3.4+(wash-fine)*1.7);
  float contour=smoothstep(.035,.46,edge);
  float shadow=1.-smoothstep(.025,.76,fine);
  vec2 lines=mat2(.86,.51,-.51,.86)*px;
  lines+=1.6*noise.y+.38*noise.x+.55*sin(lines.yx*.052);
  vec2 bands=lines/vec2(5.8,7.3);
  vec2 strokes=1.-smoothstep(vec2(.04),vec2(.24),abs(fract(bands)-.5));
  // Resolve tiny hatch lines to their mean coverage instead of aliasing as
  // a cast letter turns edge-on or adaptive playback lowers its resolution.
  strokes=mix(strokes,vec2(.28),smoothstep(vec2(.26),vec2(.76),fwidth(bands)));
  float hatch=strokes.x*smoothstep(.14,.86,shadow)+strokes.y*smoothstep(.61,1.,shadow);
  vec3 paper=vec3(.99,.927,.803)+.13*noise.x+.1*noise.y;
  float graphite=clamp(.90*contour+.32*shadow+.245*hatch+.14*(1.-l),0.,1.);
  vec3 drawing=mix(paper,vec3(.085,.061,.06),graphite);
  float front=mix(-.35,1.35,smoothstep(.30,.80,progress))
    -frame.x-.27*(frame.y-.5)+.16*noise.y+.045*noise.x;
  vec3 ink=mix(vec3(.16,.015,.014),vec3(.97,.29,.113),1.-graphite);
  drawing=mix(drawing,ink,smoothstep(-.078,.015,front)*.86);
  return mix(drawing,photo,smoothstep(-.025,.078,front));
}
`;
