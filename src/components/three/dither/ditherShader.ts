/**
 * Full-screen pass that turns the rendered bust (luminance in .r, coverage
 * in .a) into a grid of marks. Everything happens per screen-space cell:
 * the cell's centre is sampled once, then the cell draws a dot, a dithered
 * pixel, a glyph or a shape.
 *
 * Modes: 0 halftone · 1 dither · 2 ascii · 3 mosaic · 4 pixel
 * Matrix: 0 bayer2 · 1 bayer4 · 2 bayer8 · 3 noise (interleaved gradient)
 * Intro:  0 converge · 1 resolve · 2 scan · 3 none
 */
export const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const fragmentShader = /* glsl */ `
  precision highp float;

  uniform sampler2D tScene;
  uniform sampler2D tGlyphs;
  uniform vec2 uResolution;      // drawing-buffer pixels
  uniform float uCell;           // cell size in drawing-buffer pixels
  uniform float uGap;
  uniform float uMode;
  uniform float uMatrix;
  uniform float uDotShape;
  uniform float uDotScale;
  uniform float uGlyphCount;
  uniform float uContrast;
  uniform float uBrightness;
  uniform float uGamma;
  uniform float uThreshold;
  uniform float uSplit;
  uniform float uSplitSoft;
  uniform vec3 uColA;
  uniform vec3 uColB;
  uniform vec3 uColC;
  uniform vec3 uColD;
  uniform float uOrnament;
  uniform vec3 uOrnColor;
  uniform float uOrnScale;
  uniform float uOrnOpacity;
  uniform float uOrnFade;
  uniform float uIntro;          // 0 → 1 progress
  uniform float uIntroStyle;
  uniform float uCoarse;         // 1 = grid steps coarse → fine during intro
  uniform float uTime;

  varying vec2 vUv;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
  float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
  float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

  float matrixValue(vec2 cellId) {
    if (uMatrix < 0.5) return bayer2(cellId);
    if (uMatrix < 1.5) return bayer4(cellId);
    if (uMatrix < 2.5) return bayer8(cellId);
    return ign(cellId);
  }

  // Tone mapping shared by every mode.
  float tone(float l) {
    l = (l - 0.5) * uContrast + 0.5 + uBrightness;
    return pow(clamp(l, 0.0, 1.0), uGamma);
  }

  // 0 → dim colour, 1 → bright colour.
  float splitMix(float l) {
    return smoothstep(uSplit - uSplitSoft - 1e-3, uSplit + uSplitSoft + 1e-3, l);
  }

  // Anti-aliased fill for a signed distance (negative = inside).
  float fill(float d) {
    float w = fwidth(d) * 0.75 + 1e-4;
    return 1.0 - smoothstep(-w, w, d);
  }

  // Repeating ornament: four overlapping circles inside a ring, with a
  // small cross on each tile corner. Evaluated at cell centres, so it is
  // pixelated at the same resolution as the bust.
  float ornament(vec2 px) {
    float tile = uCell * uOrnScale;
    vec2 p = fract(px / tile) - 0.5;
    float stroke = 0.022 + 0.35 * uCell / tile;
    float d = 1e3;
    for (int i = 0; i < 4; i++) {
      float a = float(i) * 1.5707963 + 0.7853982;
      vec2 c = vec2(cos(a), sin(a)) * 0.13;
      d = min(d, abs(length(p - c) - 0.13));
    }
    d = min(d, abs(length(p) - 0.31));
    vec2 q = abs(fract(px / tile) - 0.0);
    q = min(q, 1.0 - q);
    float cross = min(max(q.x, q.y * 0.25), max(q.y, q.x * 0.25));
    d = min(d, cross);
    return step(d, stroke * 0.5);
  }

  void main() {
    vec2 frag = gl_FragCoord.xy;
    vec2 center = uResolution * 0.5;
    float maxDist = length(center);

    // --- Intro ------------------------------------------------------------
    float intro = clamp(uIntro, 0.0, 1.0);
    float introOn = step(intro, 0.9999) * step(uIntroStyle, 2.5);
    float eased = 1.0 - pow(1.0 - intro, 3.0);

    // Grid refines in steps while the intro plays: 4x → 3x → 2x → 1x.
    float coarse = 1.0 + floor((1.0 - eased) * 3.999) * uCoarse * introOn;
    float cell = uCell * coarse;

    vec2 cellId = floor(frag / cell);
    vec2 cellUv = fract(frag / cell);
    vec2 cellCenter = (cellId + 0.5) * cell;
    float h = hash(cellId + coarse * 17.0);

    // Per-cell reveal (0 hidden → 1 settled) and a "scramble" band before it.
    float reveal = 1.0;
    float scramble = 0.0;
    vec2 samplePos = cellCenter;
    if (introOn > 0.5) {
      float d = length(cellCenter - center) / maxDist;
      float start;
      if (uIntroStyle < 0.5) {
        // Converge: each cell starts pushed outward along its radius, like
        // streaks pulled into place.
        start = d * 0.35 + h * 0.35;
        float k = clamp((intro - start) / 0.45, 0.0, 1.0);
        k = 1.0 - pow(1.0 - k, 3.0);
        float push = (1.0 - k) * (0.6 + 1.6 * h);
        samplePos = center + (cellCenter - center) / (1.0 + push);
        reveal = smoothstep(0.0, 0.35, k);
        scramble = (1.0 - k) * step(0.0001, k);
      } else if (uIntroStyle < 1.5) {
        // Resolve: random glyphs flicker, then lock in from the centre out.
        start = d * 0.55 + h * 0.25;
        float k = clamp((intro - start) / 0.25, 0.0, 1.0);
        reveal = step(0.0001, intro - start * 0.6);
        scramble = 1.0 - k;
      } else {
        // Scan: a sweep line travels up, cells behind it settle.
        float y = cellCenter.y / uResolution.y;
        start = y * 0.75 + h * 0.08;
        float k = clamp((intro - start) / 0.12, 0.0, 1.0);
        reveal = step(0.0001, intro - start);
        scramble = 1.0 - k;
      }
    }

    vec4 src = texture2D(tScene, samplePos / uResolution);
    float cover = step(0.5, src.a);
    float lum = tone(pow(src.r, 0.4545)) * cover;

    // Scrambling cells show a random level that changes ~18×/s.
    float flick = hash(cellId + floor(uTime * 18.0));
    float scrambleOn = step(0.02, scramble) * step(flick, 0.9);
    if (scrambleOn > 0.5) lum = mix(lum, flick * cover + (1.0 - cover) * flick * 0.6, scramble);

    vec3 col = vec3(0.0);
    float alpha = 0.0;

    // Gap: shrink the drawable area inside each cell.
    vec2 gp = (cellUv - 0.5) / max(1.0 - uGap, 0.05) + 0.5;
    float inGap = step(0.0, gp.x) * step(gp.x, 1.0) * step(0.0, gp.y) * step(gp.y, 1.0);

    if (uMode < 0.5) {
      // Halftone: mark size follows brightness.
      float r = sqrt(lum) * 0.5 * uDotScale;
      vec2 p = cellUv - 0.5;
      float d;
      if (uDotShape < 0.5) d = length(p) - r * 1.1;
      else if (uDotShape < 1.5) { vec2 q = abs(p) - r; d = max(q.x, q.y); }
      else d = (abs(p.x) + abs(p.y)) - r * 1.4;
      alpha = fill(d) * step(0.02, lum);
      col = mix(uColB, uColA, splitMix(lum));
    } else if (uMode < 1.5) {
      // 1-bit ordered dither at cell resolution.
      // Matrix values start at 0, so empty cells (lum 0) must be excluded
      // explicitly or one cell in N lights up everywhere.
      float t = matrixValue(cellId) + uThreshold;
      alpha = step(t, lum) * step(0.002, lum) * inGap;
      col = uColA;
    } else if (uMode < 2.5) {
      // ASCII: pick a glyph from the ramp.
      float idx = floor(clamp(lum, 0.0, 0.999) * uGlyphCount);
      vec2 guv = vec2((idx + cellUv.x) / uGlyphCount, cellUv.y);
      // Sharpen the glyph edge so thin characters stay legible at small sizes.
      float g = texture2D(tGlyphs, guv).r;
      alpha = smoothstep(0.2, 0.55, g) * step(0.5, idx);
      col = mix(uColB, uColA, splitMix(lum));
    } else if (uMode < 3.5) {
      // Glyph mosaic: shape by brightness band, colour from the ramp.
      vec2 p = cellUv - 0.5;
      float level = floor(lum * 5.999);
      float d = 1.0;
      if (level < 0.5) d = 1.0;
      else if (level < 1.5) d = length(p) - 0.12;
      else if (level < 2.5) { vec2 q = abs(p); d = min(max(q.x - 0.32, q.y - 0.07), max(q.y - 0.32, q.x - 0.07)); }
      else if (level < 3.5) d = abs(length(p) - 0.27) - 0.075;
      else if (level < 4.5) d = length(p) - 0.36;
      else { vec2 q = abs(p) - 0.4; d = max(q.x, q.y); }
      alpha = fill(d) * step(0.5, level);
      float ci = clamp(floor(lum * 4.0 + (h - 0.5) * 1.6), 0.0, 3.0);
      col = ci < 0.5 ? uColD : ci < 1.5 ? uColB : ci < 2.5 ? uColA : uColC;
    } else {
      // Pixel posterize: three tones with dithered transitions.
      float t = matrixValue(cellId) - 0.5 + uThreshold;
      float q = floor(clamp(lum * 3.0 + t, 0.0, 3.0));
      alpha = step(0.5, q) * inGap;
      col = q < 1.5 ? uColB : q < 2.5 ? uColA : uColC;
    }

    alpha *= reveal;
    if (scrambleOn > 0.5 && scramble > 0.02) col = mix(col, uColC, scramble * 0.6);

    // Ornament behind the bust (only where the bust doesn't cover).
    if (uOrnament > 0.5) {
      float o = ornament(cellCenter) * (1.0 - cover) * inGap;
      float oReveal = introOn > 0.5 ? smoothstep(0.35, 0.9, intro + h * 0.1) : 1.0;
      // Radial falloff, dithered so the edge dissolves into the grid.
      float rd = length(cellCenter - center) / maxDist;
      float reach = mix(1.6, 0.45, uOrnFade);
      float fade = 1.0 - smoothstep(reach * 0.45, reach, rd);
      o *= step(bayer4(cellId), fade);
      float oa = o * uOrnOpacity * oReveal;
      col = mix(uOrnColor, col, alpha);
      alpha = max(alpha, oa);
    }

    gl_FragColor = vec4(col * alpha, alpha);
  }
`;
