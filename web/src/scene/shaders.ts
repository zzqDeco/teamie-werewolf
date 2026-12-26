import * as THREE from "three";

/**
 * Drifting low-altitude FBM arcane mist around the obsidian roundtable.
 */
export function createMistMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x6d58c4) },
      uOpacity: { value: 0.24 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 centered = vUv * 2.0 - 1.0;
        float dist = length(centered);
        float radialMask = smoothstep(1.0, 0.22, dist) * smoothstep(0.08, 0.42, dist);

        vec2 p = centered * 2.4;
        float q = fbm(p + vec2(uTime * 0.06, -uTime * 0.04));
        float f = fbm(p + vec2(q * 1.4, uTime * 0.05));
        float wisps = smoothstep(0.32, 0.82, f);

        float alpha = wisps * radialMask * uOpacity;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor * (0.75 + 0.55 * f), alpha);
      }
    `,
  });
}

/**
 * Soft cathedral volumetric spotlight cone illuminating the active speaker.
 */
export function createVolumetricBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xf3d48c) },
      uOpacity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 V = normalize(vViewPos);
        float edge = pow(abs(dot(normalize(vNormalView), V)), 2.5);
        float verticalFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.16, vUv.y);
        float rays = 0.88 + 0.12 * sin(vUv.x * 25.132 + uTime * 0.9);
        float alpha = edge * verticalFade * rays * uOpacity;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor * 0.78, alpha);
      }
    `,
  });
}

/**
 * Flowing arcane energy ribbon along the 3D Bezier tube connecting center relic to aimed seat.
 */
export function createAimArcMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xe54d5f) },
      uOpacity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        float pulse = 0.55 + 0.45 * sin(vUv.x * 26.0 - uTime * 8.5);
        float sparkle = pow(max(0.0, sin(vUv.x * 12.0 - uTime * 5.2)), 6.0);
        float endsFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        float energy = (0.85 + 0.9 * pulse + 1.25 * sparkle);
        float alpha = endsFade * uOpacity * (0.45 + 0.55 * pulse);
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor * energy, alpha);
      }
    `,
  });
}

/**
 * Precision luminous countdown ring embedded around the central relic core.
 */
export function createCountdownArcMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uProgress: { value: 1.0 },
      uColor: { value: new THREE.Color(0xf0d590) },
      uOpacity: { value: 0.95 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;

      const float PI = 3.14159265359;
      const float TWO_PI = 6.28318530718;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ringMask = smoothstep(0.905, 0.925, r) * smoothstep(0.975, 0.955, r);
        if (ringMask < 0.005) discard;

        // Clockwise from 12 o'clock (-Y in local plane UV)
        float angle = atan(p.x, p.y);
        float normAngle = fract(angle / TWO_PI);

        float trackAlpha = 0.14;
        float isFilled = step(normAngle, uProgress);
        float tipDist = abs(normAngle - uProgress);
        float tipGlow = exp(-tipDist * 48.0) * step(0.01, uProgress);

        float shimmer = 0.94 + 0.06 * sin(uTime * 2.2 + normAngle * 12.0);
        vec3 col = uColor * (isFilled * 1.02 * shimmer + tipGlow * 1.25 + trackAlpha * 0.45);
        float alpha = ringMask * uOpacity * max(trackAlpha, isFilled * 0.78 + tipGlow * 0.85);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Flickering physical ritual candle flame shader (HDR emissive to catch UnrealBloomPass).
 */
export function createFlameMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: 0 },
      uInnerColor: { value: new THREE.Color(0xfff6d4) },
      uOuterColor: { value: new THREE.Color(0xff9c3b) },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float tip = smoothstep(0.0, 1.0, uv.y);
        float swayX = sin(uTime * 2.4 + uSeed * 11.3 + uv.y * 2.5) * 0.011 * tip;
        float swayZ = cos(uTime * 2.0 + uSeed * 7.7 + uv.y * 2.2) * 0.008 * tip;
        float stretch = 1.0 + 0.024 * sin(uTime * 3.1 + uSeed * 5.1);
        pos.x += swayX;
        pos.z += swayZ;
        pos.y *= stretch;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        vec2 c = vec2(vUv.x - 0.5, vUv.y);
        float tearWidth = mix(0.42, 0.04, pow(vUv.y, 1.25));
        float dist = abs(c.x) / max(tearWidth, 0.01);
        float body = smoothstep(1.0, 0.18, dist) * smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float core = smoothstep(0.52, 0.0, dist) * smoothstep(0.1, 0.36, vUv.y) * smoothstep(0.75, 0.28, vUv.y);
        vec3 col = mix(uOuterColor * 1.05, uInnerColor * 1.38, core) * uIntensity;
        float alpha = body * clamp(uIntensity, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Post-processing cinematic vignette + ultra-subtle film grain so the 3D scene
 * melts effortlessly into the obsidian UI frame with zero harsh borders.
 */
export const CinematicFinishShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uVignetteStrength: { value: 0.22 },
    uGrainAmount: { value: 0.0 },
    uEdgeTint: { value: new THREE.Color(0x0a090f) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignetteStrength;
    uniform float uGrainAmount;
    uniform vec3 uEdgeTint;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec2 centered = vUv * 2.0 - 1.0;
      float distSq = dot(centered, centered);
      float vig = smoothstep(0.45, 1.85, distSq) * uVignetteStrength;

      vec3 color = mix(base.rgb, uEdgeTint, vig);
      float grain = (rand(vUv * 512.0 + fract(uTime)) - 0.5) * uGrainAmount;
      color += grain;

      gl_FragColor = vec4(max(color, 0.0), base.a);
    }
  `,
};

/**
 * Interactive 3D Foil-Stamped Tarot Shader for the full-scale card inspection modal.
 * Extracts warm gold linework directly from the engraved artwork and adds physical
 * view-dependent metallic foil sheen + diagonal specular sweep as the card tilts.
 */
export function createFoilTarotMaterial(texture: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uTime: { value: 0 },
      uTilt: { value: new THREE.Vector2(0, 0) },
      uFoilColor: { value: new THREE.Color(0xffe19c) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform vec2 uTilt;
      uniform vec3 uFoilColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        // Decode sRGB artwork to linear space so specular foil highlights tone-map organically via ACES
        vec3 albedo = pow(max(tex.rgb, vec3(0.0)), vec3(2.2));

        // Detect engraved antique gold-leaf pixels via perceptual luminance + warm R>B chroma affinity
        float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
        float warmth = clamp((tex.r - tex.b) * 2.2, 0.0, 1.0);
        float foilMask = smoothstep(0.28, 0.68, luma) * (0.45 + 0.55 * warmth);

        // Border filigree catch (always slightly metallic near embossed outer frame)
        vec2 edgeDist = min(vUv, 1.0 - vUv);
        float borderBand = 1.0 - smoothstep(0.02, 0.085, min(edgeDist.x, edgeDist.y));
        foilMask = clamp(max(foilMask, borderBand * smoothstep(0.18, 0.45, luma)), 0.0, 1.0);

        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);

        // Two studio lights + interactive tilt-responsive specular band
        vec3 L1 = normalize(vec3(0.55 + uTilt.x * 1.4, 0.65 - uTilt.y * 1.3, 1.1));
        vec3 H1 = normalize(L1 + V);
        float spec1 = pow(max(dot(N, H1), 0.0), 26.0);

        vec3 L2 = normalize(vec3(-0.75 - uTilt.x * 0.9, -0.35 + uTilt.y * 0.8, 0.9));
        vec3 H2 = normalize(L2 + V);
        float spec2 = pow(max(dot(N, H2), 0.0), 18.0);

        // Diagonal anisotropic gold-leaf shimmer band moving with card tilt
        float diagCoord = (vUv.x * 0.85 + vUv.y * 0.55) - (uTilt.x * 0.55 - uTilt.y * 0.42) - sin(uTime * 0.55) * 0.08;
        float sweep = exp(-pow((diagCoord - 0.68) * 5.2, 2.0));
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

        // Velvet matte dark parchment base + luminous stamped metallic gold leaf
        float diffuse = 0.82 + 0.28 * max(dot(N, L1), 0.0);
        vec3 lit = albedo * diffuse;
        vec3 linearFoil = pow(uFoilColor, vec3(2.2));
        vec3 foilGlint = linearFoil * foilMask * (spec1 * 1.65 + spec2 * 0.7 + sweep * 0.85);
        vec3 rim = linearFoil * fresnel * (0.22 + 0.55 * foilMask);

        gl_FragColor = vec4(lit + foilGlint + rim, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Exterior Cathedral Sky Dome visible behind the tall stained-glass arches.
 * Renders a starry twilight/night sky with a luminous Full Moon / Blood Moon
 * that smoothly transitions to golden dawn during daytime phases.
 */
export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uZenithColor: { value: new THREE.Color(0x070918) },
      uHorizonColor: { value: new THREE.Color(0x1f1d3a) },
      uMoonColor: { value: new THREE.Color(0xdce4ff) },
      uMoonDir: { value: new THREE.Vector3(0.0, 0.34, -0.94).normalize() },
      uNightFactor: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uMoonColor;
      uniform vec3 uMoonDir;
      uniform float uNightFactor;
      varying vec3 vWorldDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float elev = clamp(dir.y * 0.85 + 0.18, 0.0, 1.0);
        vec3 sky = mix(uHorizonColor, uZenithColor, pow(elev, 0.72));

        // Subtle animated twinkling starfield during night / dusk
        vec3 starCell = floor(dir * 145.0);
        float starSeed = hash3(starCell);
        float twinkle = 0.65 + 0.35 * sin(uTime * 2.1 + starSeed * 62.8);
        float star = smoothstep(0.994, 0.9995, starSeed) * twinkle * smoothstep(0.02, 0.28, dir.y) * uNightFactor;
        sky += vec3(0.9, 0.92, 1.0) * star * 1.4;

        // Luminous Moon / Blood Moon / Dawn Sun disc + atmospheric corona
        float cosTheta = max(dot(dir, normalize(uMoonDir)), 0.0);
        float disc = smoothstep(0.9935, 0.9965, cosTheta);
        float halo = pow(cosTheta, 18.0) * 0.62 + pow(cosTheta, 4.0) * 0.16;
        sky += uMoonColor * (disc * 2.2 + halo);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

/**
 * Diagonal Volumetric Cathedral Window God-Ray Shafts pouring moonlight or
 * warm dawn sunbeams across the council hall.
 */
export function createGodRayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x9fb2ff) },
      uOpacity: { value: 0.22 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 V = normalize(vViewPos);
        float edgeFade = pow(abs(dot(normalize(vNormalView), V)), 1.55);
        float edgeSides = smoothstep(0.0, 0.32, vUv.x) * smoothstep(1.0, 0.68, vUv.x);
        float lengthFade = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.24, vUv.y);
        float streaks = 0.84 + 0.16 * sin(vUv.x * 16.0 + uTime * 0.22) * cos(vUv.y * 5.0 - uTime * 0.15);
        float alpha = edgeFade * edgeSides * lengthFade * streaks * uOpacity;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor * 0.95, alpha);
      }
    `,
  });
}

/**
 * Subtle rising grey smoke ribbon curling upward from an eliminated player's extinguished candle.
 */
export function createSmokeWispMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: 0 },
      uOpacity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float drift = smoothstep(0.0, 1.0, uv.y);
        pos.x += sin(uTime * 1.8 + uv.y * 5.0 + uSeed * 4.0) * 0.09 * drift;
        pos.z += cos(uTime * 1.4 + uv.y * 4.2 + uSeed * 2.7) * 0.07 * drift;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        float xDist = abs(vUv.x - 0.5) * 2.0;
        float ribbon = smoothstep(1.0, 0.1, xDist);
        float fade = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
        float curl = 0.65 + 0.35 * sin(vUv.y * 14.0 - uTime * 2.6);
        float alpha = ribbon * fade * curl * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(vec3(0.58, 0.56, 0.66), alpha);
      }
    `,
  });
}
