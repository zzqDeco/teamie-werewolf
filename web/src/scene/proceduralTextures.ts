import * as THREE from "three";

export interface ProceduralTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

// Deterministic pseudo-random helper so obsidian veins look artfully composed every load
function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Synthesizes a 1024x1024 dark veined obsidian marble tabletop inlaid with
 * precision engraved astrolabe meridians, zodiac ticks, and hairline gold-quartz veins.
 */
export function createObsidianTableTextures(maxAnisotropy = 8): ProceduralTextureSet {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;

  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext("2d")!;

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  // 1. Deep obsidian radial slate base
  const baseGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.52);
  baseGrad.addColorStop(0, "#171422");
  baseGrad.addColorStop(0.45, "#110f1a");
  baseGrad.addColorStop(0.82, "#0b0a12");
  baseGrad.addColorStop(1, "#07060c");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Polished stone base roughness (0.24 = ~61/255) & neutral bump height (148)
  rCtx.fillStyle = "rgb(66, 66, 66)";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "rgb(148, 148, 148)";
  bCtx.fillRect(0, 0, size, size);

  // 2. Organic marble clouds & mineral variation
  const rand = seededRand(42071);
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 70 + rand() * 190;
    const g = ctx.createRadialGradient(x, y, 4, x, y, rad);
    const warm = i % 3 === 0;
    g.addColorStop(0, warm ? "rgba(56, 44, 62, 0.14)" : "rgba(32, 34, 62, 0.16)");
    g.addColorStop(1, "rgba(10, 9, 15, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    // Matching subtle roughness blotches so reflections undulate like real honed stone
    const rg = rCtx.createRadialGradient(x, y, 4, x, y, rad);
    const rv = 48 + Math.floor(rand() * 54);
    rg.addColorStop(0, `rgba(${rv}, ${rv}, ${rv}, 0.25)`);
    rg.addColorStop(1, "rgba(66, 66, 66, 0)");
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // 3. Swirling mineral & kintsugi-gold hairline quartz veins
  for (let v = 0; v < 26; v++) {
    const isGoldVein = v < 8;
    let x = rand() * size;
    let y = rand() * size;
    let angle = rand() * Math.PI * 2;
    const steps = 65 + Math.floor(rand() * 50);

    ctx.beginPath();
    rCtx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(x, y);
    rCtx.moveTo(x, y);
    bCtx.moveTo(x, y);

    for (let s = 0; s < steps; s++) {
      angle += (rand() - 0.5) * 0.42;
      const stepLen = 9 + rand() * 8;
      x += Math.cos(angle) * stepLen;
      y += Math.sin(angle) * stepLen;
      ctx.lineTo(x, y);
      rCtx.lineTo(x, y);
      bCtx.lineTo(x, y);
    }

    if (isGoldVein) {
      ctx.strokeStyle = `rgba(214, 175, 98, ${0.12 + rand() * 0.12})`;
      ctx.lineWidth = 0.8 + rand() * 1.1;
      ctx.stroke();

      // Gold vein is glossier (lower roughness) and slightly raised
      rCtx.strokeStyle = "rgba(32, 32, 32, 0.7)";
      rCtx.lineWidth = 1.6;
      rCtx.stroke();

      bCtx.strokeStyle = "rgba(182, 182, 182, 0.5)";
      bCtx.lineWidth = 1.4;
      bCtx.stroke();
    } else {
      ctx.strokeStyle = `rgba(116, 108, 148, ${0.06 + rand() * 0.07})`;
      ctx.lineWidth = 1.0 + rand() * 2.2;
      ctx.stroke();

      rCtx.strokeStyle = "rgba(96, 96, 96, 0.35)";
      rCtx.lineWidth = 2.0;
      rCtx.stroke();
    }
  }

  // 4. Engraved Brass Astrolabe Inlay Geometry (crisp concentric circles, star polygons, ticks)
  const drawEngravedCircle = (
    radius: number,
    lineWidth: number,
    albedoColor: string,
    dash: number[] = [],
  ) => {
    ctx.save();
    ctx.setLineDash(dash);
    ctx.strokeStyle = albedoColor;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    rCtx.save();
    rCtx.setLineDash(dash);
    rCtx.strokeStyle = "rgb(42, 42, 42)";
    rCtx.lineWidth = lineWidth + 1.0;
    rCtx.beginPath();
    rCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    rCtx.stroke();
    rCtx.restore();

    bCtx.save();
    bCtx.setLineDash(dash);
    bCtx.strokeStyle = "rgb(72, 72, 72)";
    bCtx.lineWidth = lineWidth + 1.4;
    bCtx.beginPath();
    bCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    bCtx.stroke();
    bCtx.restore();
  };

  drawEngravedCircle(468, 3.2, "rgba(224, 186, 108, 0.62)");
  drawEngravedCircle(450, 1.3, "rgba(212, 175, 99, 0.36)");
  drawEngravedCircle(412, 1.4, "rgba(212, 175, 99, 0.24)", [5, 7]);
  drawEngravedCircle(358, 2.6, "rgba(232, 196, 118, 0.56)");
  drawEngravedCircle(342, 1.1, "rgba(212, 175, 99, 0.28)");
  drawEngravedCircle(248, 1.4, "rgba(212, 175, 99, 0.26)");
  drawEngravedCircle(164, 2.2, "rgba(224, 186, 108, 0.52)");
  drawEngravedCircle(124, 1.2, "rgba(212, 175, 99, 0.34)");

  // 72 precision degree ticks along outer astrolabe band
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI * 2) / 72;
    const isMajor = i % 6 === 0;
    const r0 = isMajor ? 430 : 440;
    const r1 = 466;
    const x0 = cx + Math.cos(a) * r0;
    const y0 = cy + Math.sin(a) * r0;
    const x1 = cx + Math.cos(a) * r1;
    const y1 = cy + Math.sin(a) * r1;

    ctx.strokeStyle = isMajor ? "rgba(235, 200, 124, 0.58)" : "rgba(212, 175, 99, 0.26)";
    ctx.lineWidth = isMajor ? 2.2 : 1.0;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    bCtx.strokeStyle = "rgb(82, 82, 82)";
    bCtx.lineWidth = isMajor ? 2.4 : 1.2;
    bCtx.beginPath();
    bCtx.moveTo(x0, y0);
    bCtx.lineTo(x1, y1);
    bCtx.stroke();
  }

  // 12 subtle celestial house rays + inscribed hexagram sacred geometry
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12 - Math.PI / 2;
    const x0 = cx + Math.cos(a) * 166;
    const y0 = cy + Math.sin(a) * 166;
    const x1 = cx + Math.cos(a) * 340;
    const y1 = cy + Math.sin(a) * 340;

    ctx.strokeStyle = i % 3 === 0 ? "rgba(224, 186, 108, 0.25)" : "rgba(212, 175, 99, 0.12)";
    ctx.lineWidth = i % 3 === 0 ? 1.5 : 0.9;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // Subtle inscribed double triangle (sacred astrolabe star)
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    for (let k = 0; k <= 3; k++) {
      const a = -Math.PI / 2 + pass * (Math.PI / 3) + (k * Math.PI * 2) / 3;
      const px = cx + Math.cos(a) * 246;
      const py = cy + Math.sin(a) * 246;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = "rgba(212, 175, 99, 0.16)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Micro stone grain on bump map for authentic specular shimmer
  for (let g = 0; g < 1800; g++) {
    const gx = rand() * size;
    const gy = rand() * size;
    const v = 132 + Math.floor(rand() * 32);
    bCtx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.25)`;
    bCtx.fillRect(gx, gy, 2, 2);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  return {
    map,
    roughnessMap,
    bumpMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Generates brushed antique brass roughness + bump maps for astrolabe rings and seat pedestals.
 */
export function createBrushedBrassTextures(maxAnisotropy = 4): {
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const size = 256;
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  rCtx.fillStyle = "rgb(74, 74, 74)";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "rgb(128, 128, 128)";
  bCtx.fillRect(0, 0, size, size);

  const rand = seededRand(99173);
  for (let y = 0; y < size; y++) {
    const streak = 52 + Math.floor(rand() * 44);
    rCtx.fillStyle = `rgba(${streak}, ${streak}, ${streak}, 0.48)`;
    rCtx.fillRect(0, y, size, 1);

    const bVal = 112 + Math.floor(rand() * 34);
    bCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, 0.42)`;
    bCtx.fillRect(0, y, size, 1);
  }

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(6, 2);
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(6, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return {
    roughnessMap,
    bumpMap,
    dispose: () => {
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Creates a crisp soft radial glow sprite texture for floating ember motes and candle halos.
 */
export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, "rgba(255, 255, 255, 1.0)");
  grad.addColorStop(0.24, "rgba(255, 244, 214, 0.72)");
  grad.addColorStop(0.55, "rgba(220, 178, 98, 0.22)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an engraved cloisonné enamel crest texture for unrevealed seat totems
 * (shows classical serif monogram + concentric antique brass filigree).
 */
export function createEnamelCrestTexture(
  initials: string,
  enamelHex: string,
  alive: boolean,
  empty = false,
): THREE.CanvasTexture {
  const width = 256;
  const height = 340;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  // Rich jewel-toned vertical enamel gradient
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.36,
    18,
    width * 0.5,
    height * 0.5,
    height * 0.62,
  );
  if (empty) {
    grad.addColorStop(0, "#1d1a2a");
    grad.addColorStop(1, "#0d0b14");
  } else if (!alive) {
    grad.addColorStop(0, "#2f2a38");
    grad.addColorStop(1, "#121019");
  } else {
    grad.addColorStop(0, enamelHex);
    grad.addColorStop(1, "#0e0c16");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Double engraved antique gold Tarot border frame
  const goldStroke = empty
    ? "rgba(212, 175, 99, 0.25)"
    : alive
      ? "rgba(232, 198, 122, 0.78)"
      : "rgba(155, 145, 165, 0.36)";
  ctx.strokeStyle = goldStroke;
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, width - 28, height - 28);

  ctx.strokeStyle = empty
    ? "rgba(212, 175, 99, 0.14)"
    : alive
      ? "rgba(212, 175, 99, 0.38)"
      : "rgba(155, 145, 165, 0.2)";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Decorative top & bottom arch crescents
  ctx.beginPath();
  ctx.arc(width / 2, height * 0.47, 74, 0, Math.PI * 2);
  ctx.strokeStyle = alive && !empty ? "rgba(232, 198, 122, 0.44)" : "rgba(160, 150, 170, 0.18)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Four-point corner filigree diamonds
  const stars: Array<[number, number]> = [
    [width / 2, 46],
    [width / 2, height - 46],
  ];
  ctx.fillStyle = goldStroke;
  for (const [sx, sy] of stars) {
    ctx.beginPath();
    ctx.moveTo(sx, sy - 9);
    ctx.lineTo(sx + 6, sy);
    ctx.lineTo(sx, sy + 9);
    ctx.lineTo(sx - 6, sy);
    ctx.closePath();
    ctx.fill();
  }

  // Monogram glyph
  ctx.fillStyle = empty
    ? "rgba(212, 175, 99, 0.35)"
    : alive
      ? "#f6e5be"
      : "rgba(182, 174, 194, 0.55)";
  ctx.font = `700 ${initials.length > 1 ? 66 : 84}px "Cormorant Garamond", "Songti SC", Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(empty ? "✦" : initials, width / 2, height * 0.48);

  // Diagonal eliminated crack slash for dead seats
  if (!alive && !empty) {
    ctx.strokeStyle = "rgba(217, 75, 90, 0.55)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(46, 54);
    ctx.lineTo(width - 46, height - 54);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
