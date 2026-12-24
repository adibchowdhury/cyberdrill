import { PlaneGeometry, Vector3 } from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

const vertexShader = /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vUv;
varying vec3 vPlace;
void main() {
  vUv = textureMatrix * vec4(position, 1.0);
  vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform sampler2D tDiffuse;
uniform float time;
uniform float travel;
uniform vec3 moon;
varying vec4 vUv;
varying vec3 vPlace;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// The height of the water: four sizes of ripple, drifting in different directions.
float waves(vec2 p) {
  return noise(p * vec2(0.16, 0.42) + vec2(time * 0.22, time * 0.3)) * 0.9
    + noise(p * vec2(0.42, 1.05) - vec2(time * 0.3, -time * 0.42)) * 0.5
    + noise(p * vec2(1.1, 2.5) + vec2(time * 0.5, time * 0.7)) * 0.26
    + noise(p * vec2(2.6, 5.2) - vec2(time * 0.7, time * 0.9)) * 0.12;
}

void main() {
  vec2 p = vec2(vPlace.x + travel, vPlace.z);
  float here = waves(p);
  vec2 slope = vec2(waves(p + vec2(0.09, 0.0)) - here, waves(p + vec2(0.0, 0.09)) - here) / 0.09;
  float near = clamp(1.0 - length(cameraPosition - vPlace) / 150.0, 0.0, 1.0);

  // The reflection, pushed around by the ripples and smeared downwards into streaks.
  vec2 uv = vUv.xy / vUv.w;
  vec3 mirror = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 9; i++) {
    float a = (float(i) - 4.0) / 4.0;
    float weight = 1.0 - 0.55 * abs(a);
    vec2 shift = vec2(slope.x * (0.006 + 0.012 * near) * (1.0 + a * 0.5), slope.y * (0.02 + 0.055 * near) + a * (0.012 + 0.03 * near));
    mirror += texture2D(tDiffuse, clamp(uv + shift, 0.001, 0.999)).rgb * weight;
    total += weight;
  }
  mirror /= total;

  // Water reflects more at a low angle, and shows its own dark colour from above.
  vec3 view = normalize(cameraPosition - vPlace);
  vec3 normal = normalize(vec3(-slope.x * 0.35, 1.0, -slope.y * 0.35));
  float reflects = 0.12 + 0.88 * pow(1.0 - max(dot(view, normal), 0.0), 3.0);
  vec3 color = mix(vec3(0.0045, 0.0105, 0.026), mirror * 0.95, clamp(reflects, 0.0, 1.0));
  color += vec3(0.05, 0.085, 0.17) * smoothstep(0.25, 0.95, -slope.y * 0.55) * 0.34 * (0.4 + near);

  // Moonlight on the crests.
  vec3 halfway = normalize(normalize(moon - vPlace) + view);
  vec3 crest = normalize(vec3(-slope.x * 0.5, 1.0, -slope.y * 1.15));
  color += vec3(0.72, 0.82, 1.0) * pow(max(dot(crest, halfway), 0.0), 420.0) * 0.9;

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

/** The water in front of the skyline: a mirror of the city, broken up by moving ripples. */
export function createWater(moon: Vector3) {
  const water = new Reflector(new PlaneGeometry(420, 122), {
    clipBias: 0.001,
    shader: {
      name: "SkylineWater",
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 }, travel: { value: 0 }, moon: { value: moon } },
      vertexShader,
      fragmentShader,
    },
  });
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.35, 67);
  return water;
}
