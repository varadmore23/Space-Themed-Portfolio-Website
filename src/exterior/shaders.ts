/**
 * Exterior light. Three stages:
 *  1. GEODESIC (once): integrate photon paths around a Schwarzschild black hole for every texel of a
 *     tangent-plane plate and store where each path crosses the accretion disc and where it escapes to.
 *  2. DISC (a few times a second): shade the stored crossings with orbiting gas.
 *  3. SKY (every frame): the only exterior mesh in the scene; samples the plate and lenses the stars.
 * Units: Schwarzschild radius = 1. The disc lies in the plane y = 0 of the hole's own frame.
 */
export const FULLSCREEN = /* glsl */ `
out vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const GEODESIC = /* glsl */ `
precision highp float;
in vec2 vUv;
layout(location=0) out vec4 oHit1; // r, cos phi, sin phi, doppler g
layout(location=1) out vec4 oHit2;
layout(location=2) out vec4 oHit3;
layout(location=3) out vec4 oExit; // escape direction in the hole frame, w = 1 escaped, 0 captured
uniform vec2 uHalf;      // plate half extent, tangent units
uniform float uDist;     // observer distance
uniform float uElev;     // observer elevation above the disc
uniform float uRoll;     // roll of the disc on the sky
uniform float uOuter;

vec4 crossing(vec3 a, vec3 b, vec3 va){
  float k = a.y / (a.y - b.y);
  vec3 p = mix(a, b, k);
  float r = length(p.xz);
  // keplerian gas, relativistic doppler and gravitational shift as seen by a distant observer
  float beta = sqrt(0.5 / max(r - 1.0, 0.35));
  vec3 gas = normalize(vec3(-p.z, 0.0, p.x)) * min(beta, 0.86);
  float gamma = 1.0 / sqrt(1.0 - dot(gas, gas));
  float g = sqrt(max(1.0 - 1.0 / r, 0.02)) / (gamma * (1.0 + dot(gas, normalize(va))));
  return vec4(r, p.x / r, p.z / r, g);
}

void main(){
  vec2 q = (vUv * 2.0 - 1.0) * uHalf;
  float cr = cos(uRoll), sr = sin(uRoll);
  q = vec2(cr * q.x + sr * q.y, -sr * q.x + cr * q.y);
  float ce = cos(uElev), se = sin(uElev);
  vec3 pos = vec3(0.0, se, ce) * uDist;
  vec3 fwd = -normalize(pos);
  vec3 right = vec3(1.0, 0.0, 0.0);
  vec3 up = cross(right, fwd);
  vec3 vel = normalize(fwd + right * q.x + up * q.y);
  vec3 h = cross(pos, vel);
  float h2 = dot(h, h);
  oHit1 = oHit2 = oHit3 = vec4(1e3, 1.0, 0.0, 1.0);
  int hits = 0;
  float captured = 0.0;
  for (int i = 0; i < 420; i++) {
    float r2 = dot(pos, pos);
    float r = sqrt(r2);
    if (r < 1.01) { captured = 1.0; break; }
    float dt = clamp(0.055 * r, 0.018, 1.2);
    // velocity verlet on a = -3/2 h^2 x / r^5
    vec3 acc = -1.5 * h2 * pos / (r2 * r2 * r);
    vec3 next = pos + vel * dt + 0.5 * acc * dt * dt;
    float n2 = dot(next, next);
    vec3 acc2 = -1.5 * h2 * next / (n2 * n2 * sqrt(n2));
    vec3 v2 = vel + 0.5 * (acc + acc2) * dt;
    if (pos.y * next.y < 0.0) {
      vec4 c = crossing(pos, next, vel);
      if (c.x < uOuter) {
        if (hits == 0) oHit1 = c; else if (hits == 1) oHit2 = c; else if (hits == 2) oHit3 = c;
        hits++;
      }
    }
    float rn = sqrt(n2), rEnd = uDist * 1.6;
    if (rn > rEnd && dot(next, v2) > 0.0) { vel = mix(vel, v2, clamp((rEnd - r) / (rn - r), 0.0, 1.0)); break; } // same stop radius for every ray
    pos = next; vel = v2;
  }
  oExit = vec4(normalize(vel), 1.0 - captured);
}`;

const NOISE = /* glsl */ `
float hash(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z);
}`;

/** Range of log(radius) the stored pattern covers: 0.8 x the inner edge of the disc to its outer edge. */
const RANGE = /* glsl */ `const float L0 = 0.70, L1 = 2.86;`;

/** The pattern of the gas over angle and log(radius), four sizes of streak in four channels. It is the costly part
 *  (about a hundred hashes a texel) and never changes shape, only turns and shears, so it is worked out once and looked up. */
export const PATTERN = /* glsl */ `
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform float uSeed;
${NOISE}
${RANGE}
float ridged(float n){ return 1.0 - abs(n * 2.0 - 1.0); }
void main(){
  float ang = vUv.x * 6.283185307, lr = mix(L0, L1, vUv.y), seed = uSeed;
  vec2 d = vec2(cos(ang), sin(ang));
  vec3 p = vec3(d * 1.7, lr * 5.0 + seed);
  float warp = noise(p * 1.3) * 1.5 + noise(p * 2.9 + 7.0) * 0.6;
  outColor = vec4(
    noise(vec3(d * 1.5, lr * 4.0 + warp * 0.8 + seed)),
    ridged(noise(vec3(d * 3.2, lr * 15.0 + warp * 2.0 + seed * 1.7))),
    ridged(noise(vec3(d * 6.5, lr * 46.0 + warp * 4.5 + seed * 2.3))),
    ridged(noise(vec3(d * 13.0, lr * 120.0 + warp * 9.0 + seed * 3.1))));
}`;

export const DISC = /* glsl */ `
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D tHit1, tHit2, tHit3, tEdges, tPatternA, tPatternB;
uniform float uTime, uInner, uOuter, uBoost;
${RANGE}

// gas streaks: fine across the radius, long along the orbit, trailing spiral
float streaks(sampler2D pattern, float r, float ang, float t, float fw){
  float lr = log(r);
  float a = -0.55 * pow(r, -1.5) * 6.0 * t - 1.9 * lr;
  vec4 n = textureLod(pattern, vec2((ang + a) / 6.283185307, (lr - L0) / (L1 - L0)), 0.0);
  // fade octaves that the plate cannot resolve (strongly compressed images near the ring)
  float mid = mix(n.y, 0.62, smoothstep(0.009, 0.030, fw));
  float fine = mix(n.z, 0.62, smoothstep(0.0030, 0.0095, fw));
  float hair = mix(n.w, 0.62, smoothstep(0.0011, 0.0034, fw));
  float outer = smoothstep(3.4, 9.0, r);
  float s = 0.30 * n.x + 0.30 * mid * mid + 0.26 * pow(fine, 3.0) + 0.22 * pow(hair, 4.0);
  return mix(0.24 + s * 1.02, pow(max(s * 1.75 - 0.34, 0.0), 1.7) * 1.5, outer);
}
vec3 heat(float t){ // t = relative temperature; white-hot to deep amber
  t = max(t, 0.0);
  return vec3(1.0, 0.0, 0.0) * smoothstep(0.02, 0.45, t) * 1.0
       + vec3(0.0, 1.0, 0.0) * smoothstep(0.11, 1.02, t) * 0.78
       + vec3(0.0, 0.0, 1.0) * smoothstep(0.38, 1.45, t) * 0.60;
}
vec4 gas(sampler2D tex, ivec2 px, float fw){
  vec4 hit = texelFetch(tex, px, 0);
  float r = hit.x;
  if (r > uOuter || r < uInner * 0.8) return vec4(0.0);
  fw *= fw * 0.04;
  float T = 18.0, k = fract(uTime / T), ang = atan(hit.z, hit.y);
  float s = mix(streaks(tPatternA, r, ang, k * T, fw), streaks(tPatternB, r, ang, (k - 1.0) * T, fw), smoothstep(0.0, 1.0, k));
  float edgeIn = smoothstep(uInner * 0.86, uInner * 1.12, r);
  float edgeOut = 1.0 - smoothstep(uOuter * 0.42, uOuter, r);
  float flux = pow(uInner / r, 1.95);
  float g = mix(1.0, hit.w, uBoost);
  float beam = clamp(g * g * g, 0.10, 3.2);
  float temp = pow(uInner / r, 0.62) * mix(1.0, g, 0.55) * (0.52 + 0.72 * s);
  float e = flux * s * beam * edgeIn * edgeOut;
  float alpha = clamp(edgeIn * edgeOut * s * mix(1.5, 0.7, smoothstep(3.0, 9.0, r)), 0.0, 0.96);
  return vec4(heat(temp) * e * 6.6, alpha);
}
// The crossings of one ray, nearest first. Every further image is about e^-pi thinner. Near the photon ring neighbouring
// texels belong to different crossings: average there, stay sharp elsewhere. One loop, so the compiler sees the gas three times.
void main(){
  ivec2 px = ivec2(gl_FragCoord.xy), lim = textureSize(tEdges, 0) - 3;
  int flags = int(texelFetch(tEdges, px, 0).b * 7.0 + 0.5);
  bool soft1 = (flags & 1) != 0, soft2 = (flags & 2) != 0, third = (flags & 4) != 0;
  vec4 a = vec4(0.0), b = vec4(0.0), c = vec4(0.0);
  for (int i = 0; i < 9; i++) {
    bool mid = i == 4;
    if (!mid && flags == 0) continue;
    ivec2 o = ivec2(i % 3 - 1, i / 3 - 1), at = mid ? px : clamp(px + o, ivec2(2), lim);
    float w = mid ? 0.25 : (o.x == 0 || o.y == 0) ? 0.125 : 0.0625;
    vec4 e = texelFetch(tEdges, at, 0);
    if (mid || soft1) a += gas(tHit1, at, e.r) * (soft1 ? w : 1.0);
    if (mid || soft2) b += gas(tHit2, at, e.g) * (soft2 ? w : 1.0);
    if (third) {
      // a ray that meets the near half of the disc first shows the ring as its third crossing; elsewhere that is far below one texel
      vec4 h = texelFetch(tHit1, at, 0);
      if (h.z > 0.0 && h.x < 1e2) c += gas(tHit3, at, e.a) * w;
    }
  }
  vec3 col = a.rgb + (1.0 - a.a) * (b.rgb + (1.0 - b.a) * c.rgb * 1.3);
  outColor = vec4(min(col, vec3(24.0)), 1.0 - (1.0 - a.a) * (1.0 - b.a) * (1.0 - c.a));
}`;

/** What never changes about each texel, worked out once: how tightly the image is compressed there (red, green and alpha for
 *  the three crossings, as a square root of 0.04), and three flags in blue: near a jump in the first or second, sees a third. */
export const EDGES = /* glsl */ `
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D tHit1, tHit2, tHit3;
uniform float uOuter;
float squeeze(sampler2D tex, ivec2 px){
  float lr = log(texelFetch(tex, px, 0).x);
  float fw = min(max(abs(log(texelFetch(tex, px + ivec2(1,0), 0).x) - lr), abs(log(texelFetch(tex, px + ivec2(0,1), 0).x) - lr)),
                 max(abs(log(texelFetch(tex, px - ivec2(1,0), 0).x) - lr), abs(log(texelFetch(tex, px - ivec2(0,1), 0).x) - lr)));
  return sqrt(clamp(fw / 0.04, 0.0, 1.0));
}
void main(){
  ivec2 px = ivec2(gl_FragCoord.xy), lim = textureSize(tHit1, 0) - 3;
  float r1 = texelFetch(tHit1, px, 0).x, r2 = texelFetch(tHit2, px, 0).x, j1 = 0.0, j2 = 0.0, third = 0.0;
  for (int i = 0; i < 9; i++) {
    ivec2 o = ivec2(i % 3 - 1, i / 3 - 1), far = clamp(px + 2 * o, ivec2(2), lim), near = clamp(px + o, ivec2(2), lim);
    j1 = max(j1, abs(log(texelFetch(tHit1, far, 0).x / r1)));
    j2 = max(j2, abs(log(texelFetch(tHit2, far, 0).x / r2)));
    vec4 h = texelFetch(tHit1, near, 0);
    if (h.z > 0.0 && h.x < 1e2 && texelFetch(tHit3, near, 0).x < uOuter) third = 1.0;
  }
  outColor = vec4(squeeze(tHit1, px), squeeze(tHit2, px), (step(0.35, j1) + 2.0 * step(0.35, j2) + 4.0 * third) / 7.0, squeeze(tHit3, px));
}`;

export const SKY_VERT = /* glsl */ `
out vec3 vDir;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vDir = w.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * w;
  gl_Position.z = gl_Position.w * 0.999999;
}`;

export const SKY_FRAG = /* glsl */ `
precision highp float;
in vec3 vDir;
uniform sampler2D tDisc, tExit;
uniform mat3 uToHole;    // world -> tangent frame of the hole (x right, y up, z toward it)
uniform vec2 uHalf;
uniform float uExposure, uElev, uRoll, uReady;
uniform vec4 uPulse;     // xy centre on the plate, z einstein radius, w unused
${NOISE}
vec3 stars(vec3 d, float px){
  vec3 col = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    float s = i == 0 ? 46.0 : 95.0;
    vec3 p = d * s, id = floor(p), f = fract(p) - 0.5;
    float h = hash(id + float(i) * 17.0);
    if (h > (i == 0 ? 0.988 : 0.991)) {
      vec3 o = vec3(hash(id + 1.3), hash(id + 5.1), hash(id + 9.7)) - 0.5;
      float dist = length(cross(f - o * 0.55, d)) / s;
      float m = pow(hash(id + 3.3), 5.0);
      float size = px * mix(0.65, 1.15, m);
      col += mix(vec3(1.0, 0.86, 0.70), vec3(0.80, 0.90, 1.0), hash(id + 7.7)) * exp(-dist * dist / (size * size)) * mix(0.10, 1.2, m);
    }
  }
  return col;
}
void main(){
  vec3 t = uToHole * normalize(vDir);
  vec3 dirHole = t;
  float px = length(fwidth(t)) * 0.75;
  vec3 col = vec3(0.0);
  float inPlate = 0.0;
  if (t.z > 0.05) {
    vec2 q = t.xy / t.z;
    vec2 d = q - uPulse.xy;
    float l2 = dot(d, d) + 1e-4;
    q -= d * (uPulse.z * uPulse.z) / (l2 + uPulse.z * uPulse.z * 0.35);
    dirHole = normalize(vec3(q, 1.0));
    vec2 uv = q / uHalf * 0.5 + 0.5;
    vec2 e = smoothstep(vec2(0.0), vec2(0.10), uv) * smoothstep(vec2(0.0), vec2(0.10), 1.0 - uv);
    inPlate = e.x * e.y * uReady;
    if (inPlate > 0.0) {
      vec4 disc = texture(tDisc, uv);
      // faint scatter in the pressure glass; four taps hide the mip texels
      vec2 o = vec2(0.011, 0.0153);
      vec3 halo = (textureLod(tDisc, uv + o, 4.0).rgb + textureLod(tDisc, uv - o, 4.0).rgb + textureLod(tDisc, uv + vec2(o.x, -o.y), 4.0).rgb + textureLod(tDisc, uv + vec2(-o.x, o.y), 4.0).rgb) * 0.0045;
      vec4 ex = texture(tExit, uv);
      vec3 st = stars(normalize(ex.xyz), px) * smoothstep(0.5, 1.0, ex.w) * (1.0 - disc.a);
      col += (disc.rgb + halo + st) * inPlate;
    }
  }
  if (inPlate < 1.0) {
    float ce = cos(uElev), se = sin(uElev), cr = cos(uRoll), sr = sin(uRoll);
    vec2 q = vec2(cr * dirHole.x + sr * dirHole.y, -sr * dirHole.x + cr * dirHole.y);
    vec3 fwd = -vec3(0.0, se, ce), right = vec3(1.0, 0.0, 0.0), up = cross(right, fwd);
    col += stars(normalize(fwd * dirHole.z + right * q.x + up * q.y), px) * (1.0 - inPlate);
  }
  gl_FragColor = vec4(col * uExposure, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
