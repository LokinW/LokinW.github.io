/**
 * Display simulation passes:
 *   1. brightPass  – keeps the bright part of the marks (soft threshold)
 *   2. blur        – separable 9-tap Gaussian, run at reduced resolution
 *                    (small radius → glow, large radius → halation haze)
 *   3. composite   – screen background, marks, pixel structure, light,
 *                    glass reflections, vignette, signal artefacts
 */
export const fullscreenVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const brightPassFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D tSource;
  uniform vec2 uTexel;        // source texel size
  uniform float uThreshold;
  varying vec2 vUv;

  // Threshold on the mark's own colour brightness (un-premultiplied), then
  // keep its coverage: a thin bright glyph glows like a lit phosphor.
  vec3 bright(vec2 uv) {
    vec4 c = texture2D(tSource, uv);
    if (c.a < 0.002) return vec3(0.0);
    float l = max(c.r, max(c.g, c.b)) / c.a;
    return c.rgb * smoothstep(uThreshold, uThreshold + 0.2, l);
  }

  void main() {
    // 2×2 taps so 1-px strokes aren't skipped when halving resolution;
    // lean towards the brightest tap so small marks still bloom.
    vec2 o = uTexel * 0.5;
    vec3 a = bright(vUv + vec2(-o.x, -o.y));
    vec3 b = bright(vUv + vec2( o.x, -o.y));
    vec3 c = bright(vUv + vec2(-o.x,  o.y));
    vec3 d = bright(vUv + vec2( o.x,  o.y));
    vec3 avg = (a + b + c + d) * 0.25;
    vec3 mx = max(max(a, b), max(c, d));
    gl_FragColor = vec4(mix(avg, mx, 0.6), 1.0);
  }
`;

export const blurFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D tSource;
  uniform vec2 uDirection;   // texel step × radius scale
  varying vec2 vUv;
  void main() {
    vec3 s = texture2D(tSource, vUv).rgb * 0.2270270270;
    s += texture2D(tSource, vUv + uDirection * 1.3846153846).rgb * 0.3162162162;
    s += texture2D(tSource, vUv - uDirection * 1.3846153846).rgb * 0.3162162162;
    s += texture2D(tSource, vUv + uDirection * 3.2307692308).rgb * 0.0702702703;
    s += texture2D(tSource, vUv - uDirection * 3.2307692308).rgb * 0.0702702703;
    gl_FragColor = vec4(s, 1.0);
  }
`;

export const compositeFragment = /* glsl */ `
  precision highp float;

  uniform sampler2D tMarks;   // premultiplied marks (bust, ornament)
  uniform sampler2D tGlow;    // small blur of bright marks
  uniform sampler2D tHalo;    // wide blur of bright marks
  uniform vec2 uResolution;   // drawing-buffer pixels
  uniform float uDpr;
  uniform float uTime;
  uniform vec3 uBg;
  uniform vec3 uTint;

  uniform float uBloom;
  uniform float uHalation;
  uniform float uBlackLift;
  uniform float uGhost;
  uniform vec2 uGhostOffset;  // in uv
  uniform float uEdge;
  uniform float uVignette;
  uniform float uMask;        // 0 none · 1 aperture · 2 slot · 3 shadow · 4 led
  uniform float uMaskStrength;
  uniform float uMaskScale;
  uniform float uScan;
  uniform float uScanPeriod;
  uniform float uAberration;
  uniform float uCurvature;
  uniform float uFlicker;
  uniform float uRoll;
  uniform float uNoise;

  varying vec2 vUv;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  // Barrel distortion: each axis bends by the square of the other.
  vec2 curve(vec2 uv) {
    vec2 c = uv * 2.0 - 1.0;
    c += c * (c.yx * c.yx) * uCurvature;
    return c * 0.5 + 0.5;
  }

  // Pixel structure: per-channel weights (1 = full light).
  vec3 mask(vec2 px) {
    float s = max(1.0, uMaskScale * uDpr);
    vec2 p = floor(px / s);
    vec3 dim = vec3(0.3);
    if (uMask < 1.5) {
      // Aperture grille: vertical RGB stripes.
      float i = mod(p.x, 3.0);
      return i < 1.0 ? vec3(1.0, dim.g, dim.b) : i < 2.0 ? vec3(dim.r, 1.0, dim.b) : vec3(dim.r, dim.g, 1.0);
    } else if (uMask < 2.5) {
      // Slot mask: stripes broken every few rows, staggered per triad.
      float i = mod(p.x, 3.0);
      vec3 m = i < 1.0 ? vec3(1.0, dim.g, dim.b) : i < 2.0 ? vec3(dim.r, 1.0, dim.b) : vec3(dim.r, dim.g, 1.0);
      float triad = floor(p.x / 3.0);
      float row = mod(p.y + mod(triad, 2.0) * 2.0, 4.0);
      return row < 1.0 ? m * 0.45 : m;
    } else if (uMask < 3.5) {
      // Shadow mask: staggered RGB dots.
      float row = mod(p.y, 2.0);
      float i = mod(p.x + row * 1.5, 3.0);
      vec3 m = i < 1.0 ? vec3(1.0, dim.g, dim.b) : i < 2.0 ? vec3(dim.r, 1.0, dim.b) : vec3(dim.r, dim.g, 1.0);
      return m;
    } else {
      // LED wall: round emitters with dark gaps.
      vec2 cell = fract(px / (s * 3.0)) - 0.5;
      float d = length(cell);
      float led = 1.0 - smoothstep(0.28, 0.42, d);
      return vec3(0.18 + 0.82 * led);
    }
  }

  void main() {
    vec2 frag = gl_FragCoord.xy;
    vec2 uv = uCurvature > 0.0 ? curve(vUv) : vUv;
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);

    // Marks with colour fringing towards the edges.
    vec2 dir = uv - 0.5;
    vec2 ca = dir * uAberration * 0.006 * length(dir) * 2.0;
    vec4 mg = texture2D(tMarks, uv);
    float mr = texture2D(tMarks, uv + ca).r;
    float mb = texture2D(tMarks, uv - ca).b;
    vec3 marks = vec3(mr, mg.g, mb);
    float ma = mg.a;

    // Screen: the background emits a little light (raised blacks).
    vec3 screen = uBg + uTint * uBlackLift * 0.35;
    vec3 col = screen * (1.0 - ma) + marks;

    // Scanlines: thin dark gaps; bright content widens the beam.
    float period = max(1.0, uScanPeriod * uDpr);
    float f = fract(frag.y / period);
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    float beam = mix(0.32, 0.5, clamp(lum * 1.5, 0.0, 1.0));
    float scan = smoothstep(beam + 0.12, beam - 0.02, abs(f - 0.5));
    col *= mix(1.0, mix(0.35, 1.0, scan), uScan);

    // Pixel structure.
    if (uMask > 0.5) col *= mix(vec3(1.0), mask(frag), uMaskStrength);

    // Make up for the light the structure blocks.
    col *= 1.0 + uScan * 0.35 + uMaskStrength * (uMask > 3.5 ? 0.8 : 0.45);

    // Light: glow, haze.
    vec3 glow = texture2D(tGlow, uv).rgb;
    vec3 halo = texture2D(tHalo, uv).rgb;
    col += glow * uBloom;
    col += halo * uHalation * 1.4;

    // Glass: faint double image of bright marks, slightly enlarged.
    vec3 ghost = texture2D(tGlow, (uv - 0.5) * 0.985 + 0.5 - uGhostOffset).rgb;
    col += ghost * uGhost;

    // Glass: light gathering towards the edges (sampled from the haze,
    // pulled outward so edges pick up what's bright near them).
    float edgeDist = min(min(uv.x, 1.0 - uv.x) * uResolution.x / uResolution.y, min(uv.y, 1.0 - uv.y));
    float edgeMask = 1.0 - smoothstep(0.0, 0.22, edgeDist);
    vec3 edgeLight = texture2D(tHalo, (uv - 0.5) * 0.82 + 0.5).rgb + uTint * 0.04;
    col += edgeLight * edgeMask * uEdge * 1.2;

    // Vignette.
    vec2 v = (uv - 0.5) * vec2(uResolution.x / uResolution.y, 1.0);
    float vig = 1.0 - smoothstep(0.35, 1.05, length(v) * 1.15);
    col *= mix(1.0, vig, uVignette);

    // Signal: flicker, rolling band, noise.
    col *= 1.0 + uFlicker * (hash(vec2(floor(uTime * 30.0), 1.7)) - 0.5) * 0.05;
    float band = fract(uTime * 0.07);
    float y = 1.0 - uv.y;
    col *= 1.0 + uRoll * 0.08 * exp(-pow((y - band) * 9.0, 2.0));
    col += (hash(frag + fract(uTime) * 91.0) - 0.5) * uNoise * 0.035;

    // Outside the curved glass: dark bezel.
    col = mix(uBg * 0.35, col, inside);

    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }
`;
