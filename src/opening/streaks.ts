/** Stars drawn out by speed. Each instance is one line parallel to the flight, laid out directly in view space. */
export const STREAK_VERT = /* glsl */ `
attribute vec4 seed;
uniform float uTravel, uLength;
varying float vAlong, vTint, vFade;
void main() {
  float a = seed.x * 6.2831853, r = 0.55 + 9.0 * sqrt( seed.y );
  float depth = 46.0, z = mod( seed.z * depth + uTravel * ( 0.7 + 0.6 * seed.w ), depth ) - depth;
  vec3 p = vec3( cos( a ) * r, sin( a ) * r, z - position.y * uLength * ( 0.5 + seed.w ) );
  p.xy += vec2( -sin( a ), cos( a ) ) * position.x * ( 0.006 + 0.012 * seed.w );
  vAlong = position.y; vTint = seed.w;
  vFade = smoothstep( -depth, -depth * 0.55, z ) * smoothstep( 0.0, -1.5, z );
  gl_Position = projectionMatrix * vec4( p, 1.0 );
}`;
export const STREAK_FRAG = /* glsl */ `
uniform float uAlpha;
varying float vAlong, vTint, vFade;
void main() {
  vec3 c = mix( vec3( 0.62, 0.80, 1.0 ), vec3( 1.0, 0.72, 0.42 ), step( 0.62, vTint ) );
  float k = ( 1.0 - vAlong ) * smoothstep( 0.0, 0.06, vAlong );
  gl_FragColor = vec4( c * 2.2, k * vFade * uAlpha );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
