import * as THREE from 'three'

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

/**
 * The display. Start-up runs on uBoot: black, then the logo, then the
 * wallpaper spreads out from the middle. The wallpaper is the glow's three
 * colours folded through each other, animated by uTime. uFill floods the
 * whole screen with one colour for the hand-off into the next section.
 */
const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uBoot;
  uniform float uFill;
  uniform float uAspect;
  uniform vec3 uA;
  uniform vec3 uB;
  uniform vec3 uC;
  uniform vec3 uFillColor;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    float r = length(p);
    float t = uTime * 0.2;

    vec2 q = p * 1.5;
    q += 0.38 * vec2(sin(q.y * 2.1 + t * 1.9), cos(q.x * 1.7 - t * 1.5));
    q += 0.22 * vec2(sin(q.y * 3.9 - t * 1.2 + 1.7), cos(q.x * 3.3 + t * 1.7));
    float n1 = (sin(q.x * 2.2 + t) + sin(q.y * 2.8 - t * 1.3) + sin((q.x + q.y) * 1.7 + t * 0.6)) / 6.0 + 0.5;
    float n2 = sin(q.x * 1.4 - q.y * 2.3 + t * 1.1) * 0.5 + 0.5;

    vec3 wallpaper = mix(uA, uB, smoothstep(0.22, 0.8, n1));
    wallpaper = mix(wallpaper, uC, smoothstep(0.42, 0.96, n2));
    wallpaper = mix(wallpaper, vec3(1.0), 0.14 * smoothstep(0.55, 1.0, n1 * n2 * 1.6));
    wallpaper *= mix(0.72, 1.0, smoothstep(1.05, 0.1, r));

    float logoOn = smoothstep(0.04, 0.3, uBoot) * (1.0 - smoothstep(0.5, 0.78, uBoot));
    float ring = 1.0 - smoothstep(0.0, 0.006, abs(r - 0.11) - 0.022);
    float bubble = 1.0 - smoothstep(0.0, 0.006, length(p - vec2(0.155, 0.125)) - 0.032);
    vec3 logo = vec3(max(ring, bubble)) * logoOn;

    float reveal = smoothstep(0.5, 1.0, uBoot);
    float wipe = (1.0 - smoothstep(reveal * 1.45 - 0.3, reveal * 1.45, r)) * step(0.001, reveal);

    vec3 colour = wallpaper * wipe + logo;
    colour = mix(colour, uFillColor, uFill);
    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`

export function createScreenMaterial(aspect: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uBoot: { value: 0 },
      uFill: { value: 0 },
      uAspect: { value: aspect },
      uA: { value: new THREE.Color('#ffffff') },
      uB: { value: new THREE.Color('#ffffff') },
      uC: { value: new THREE.Color('#ffffff') },
      uFillColor: { value: new THREE.Color('#ffffff') },
    },
  })
}
