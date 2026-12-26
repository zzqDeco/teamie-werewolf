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

/**
 * Synthesizes seamless Gothic Cut-Stone Ashlar Wall PBR maps (albedo + roughness + bump)
 * for the octagonal medieval council hall walls and stone piers.
 */
export function createStoneAshlarTextures(maxAnisotropy = 4): ProceduralTextureSet {
  const size = 512;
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

  // Dark mortar base
  ctx.fillStyle = "#0f0e16";
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "rgb(210, 210, 210)";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "rgb(52, 52, 52)";
  bCtx.fillRect(0, 0, size, size);

  const rand = seededRand(77419);
  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;
  const gap = 4;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + gap * 0.5;
      const y = r * rowH + gap * 0.5;
      const w = colW - gap;
      const h = rowH - gap;

      const tone = 28 + Math.floor(rand() * 20);
      const warmShift = Math.floor((rand() - 0.4) * 8);
      ctx.fillStyle = `rgb(${tone + warmShift}, ${tone + 1}, ${tone + 10})`;
      ctx.fillRect(x, y, w, h);

      // Subtle chiseled top/left bevel highlight & bottom shadow
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, "rgba(255, 240, 215, 0.06)");
      g.addColorStop(0.5, "rgba(0, 0, 0, 0)");
      g.addColorStop(1, "rgba(0, 0, 0, 0.24)");
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);

      const rv = 152 + Math.floor(rand() * 48);
      rCtx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
      rCtx.fillRect(x, y, w, h);

      const bv = 156 + Math.floor(rand() * 36);
      bCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      bCtx.fillRect(x, y, w, h);
    }
  }

  // Stone micro-pitting & weathered grain
  for (let i = 0; i < 2400; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const s = 1 + rand() * 3;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? "rgba(220, 210, 235, 0.035)" : "rgba(6, 5, 10, 0.08)";
    ctx.fillRect(px, py, s, s);
    bCtx.fillStyle = bright ? "rgba(215, 215, 215, 0.16)" : "rgba(90, 90, 90, 0.2)";
    bCtx.fillRect(px, py, s, s);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 2);
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);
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
 * Synthesizes seamless Gothic Slate Flagstone Floor PBR maps with subtle
 * diamond brass-inlay accents and worn reflective sheen variation.
 */
export function createFlagstoneFloorTextures(maxAnisotropy = 4): ProceduralTextureSet {
  const size = 512;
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

  ctx.fillStyle = "#0c0b13";
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "rgb(185, 185, 185)";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "rgb(60, 60, 60)";
  bCtx.fillRect(0, 0, size, size);

  const rand = seededRand(51923);
  const grid = 4;
  const cell = size / grid;
  const grout = 4;

  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const x = gx * cell + grout * 0.5;
      const y = gy * cell + grout * 0.5;
      const s = cell - grout;
      const checker = (gx + gy) % 2 === 0;
      const base = checker ? 24 : 33;
      const jitter = Math.floor((rand() - 0.5) * 8);

      ctx.fillStyle = `rgb(${base + jitter}, ${base + jitter - 1}, ${base + jitter + 9})`;
      ctx.fillRect(x, y, s, s);

      // Honed stone roughness varies by tile so firelight & moonlight shimmer unevenly
      const rv = checker ? 96 + Math.floor(rand() * 34) : 124 + Math.floor(rand() * 38);
      rCtx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
      rCtx.fillRect(x, y, s, s);

      bCtx.fillStyle = "rgb(168, 168, 168)";
      bCtx.fillRect(x, y, s, s);

      // Tiny recessed brass diamond pin at tile corners
      ctx.fillStyle = "rgba(186, 148, 78, 0.34)";
      ctx.beginPath();
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x + 4, y);
      ctx.lineTo(x, y + 4);
      ctx.lineTo(x - 4, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  for (let i = 0; i < 1600; i++) {
    const px = rand() * size;
    const py = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? "rgba(255, 240, 210, 0.025)" : "rgba(0, 0, 0, 0.06)";
    ctx.fillRect(px, py, 2 + rand() * 3, 2 + rand() * 3);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(6, 6);
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(6, 6);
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
 * Synthesizes rich Aged Carved Walnut wood PBR maps for the gothic high-back chairs,
 * table under-structure, and cathedral timber wainscoting.
 */
export function createCarvedWalnutTextures(maxAnisotropy = 4): ProceduralTextureSet {
  const size = 256;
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

  ctx.fillStyle = "#261813";
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "rgb(112, 112, 112)";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "rgb(128, 128, 128)";
  bCtx.fillRect(0, 0, size, size);

  const rand = seededRand(30811);
  for (let x = 0; x < size; x++) {
    const wave = Math.sin(x * 0.14) * 0.5 + 0.5;
    const grain = Math.floor(wave * 18 + rand() * 14);
    ctx.fillStyle = `rgb(${32 + grain}, ${20 + Math.floor(grain * 0.65)}, ${16 + Math.floor(grain * 0.45)})`;
    ctx.fillRect(x, 0, 1, size);

    const rv = 92 + Math.floor(wave * 38 + rand() * 24);
    rCtx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
    rCtx.fillRect(x, 0, 1, size);

    const bv = 112 + Math.floor(wave * 32 + rand() * 16);
    bCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    bCtx.fillRect(x, 0, 1, size);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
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
 * Synthesizes a tall Gothic Pointed-Arch Stained-Glass Cathedral Window texture
 * featuring rose tracery, wrought-iron mullions, and jewel-toned leaded diamond panes.
 */
export function createStainedGlassWindowTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  ctx.clearRect(0, 0, w, h);

  // Clip inside a gothic pointed arch silhouette
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(28, h - 20);
  ctx.lineTo(28, 340);
  ctx.quadraticCurveTo(28, 120, w / 2, 24);
  ctx.quadraticCurveTo(w - 28, 120, w - 28, 340);
  ctx.lineTo(w - 28, h - 20);
  ctx.closePath();
  ctx.clip();

  // Translucent stained-glass luminosity gradient (backlit by moon / dawn)
  const bg = ctx.createLinearGradient(0, 20, 0, h);
  bg.addColorStop(0, "#7c88d6");
  bg.addColorStop(0.28, "#58609e");
  bg.addColorStop(0.55, "#424a7d");
  bg.addColorStop(0.82, "#59486d");
  bg.addColorStop(1, "#2d2642");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle amber / sapphire jewel diamond panes
  const rand = seededRand(81421);
  const step = 48;
  for (let y = 0; y < h + step; y += step) {
    for (let x = 0; x < w + step; x += step) {
      const accent = rand();
      ctx.fillStyle =
        accent > 0.78
          ? "rgba(235, 192, 108, 0.24)"
          : accent > 0.5
            ? "rgba(138, 152, 240, 0.18)"
            : "rgba(176, 98, 134, 0.14)";
      ctx.beginPath();
      ctx.moveTo(x, y - step * 0.5);
      ctx.lineTo(x + step * 0.5, y);
      ctx.lineTo(x, y + step * 0.5);
      ctx.lineTo(x - step * 0.5, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Diagonal lead-came lattice lines
  ctx.strokeStyle = "rgba(12, 11, 20, 0.62)";
  ctx.lineWidth = 3;
  for (let i = -h; i < w + h; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h, h);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, h);
    ctx.lineTo(i + h, 0);
    ctx.stroke();
  }

  // Rose medallion in upper gothic arch
  const roseY = 235;
  const roseR = 112;
  const roseGrad = ctx.createRadialGradient(w / 2, roseY, 10, w / 2, roseY, roseR);
  roseGrad.addColorStop(0, "rgba(255, 224, 156, 0.72)");
  roseGrad.addColorStop(0.45, "rgba(154, 146, 240, 0.42)");
  roseGrad.addColorStop(1, "rgba(20, 18, 34, 0.2)");
  ctx.fillStyle = roseGrad;
  ctx.beginPath();
  ctx.arc(w / 2, roseY, roseR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#0f0d17";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(w / 2, roseY, roseR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 8;
  for (let p = 0; p < 8; p++) {
    const a = (p * Math.PI * 2) / 8;
    ctx.beginPath();
    ctx.moveTo(w / 2, roseY);
    ctx.lineTo(w / 2 + Math.cos(a) * roseR, roseY + Math.sin(a) * roseR);
    ctx.stroke();
  }

  // Heavy wrought-iron stone mullions & transoms
  ctx.fillStyle = "#0e0c16";
  ctx.fillRect(w / 2 - 9, 345, 18, h - 345);
  ctx.fillRect(w * 0.27 - 6, 365, 12, h - 365);
  ctx.fillRect(w * 0.73 - 6, 365, 12, h - 365);
  ctx.fillRect(0, 365, w, 16);
  ctx.fillRect(0, 620, w, 14);
  ctx.fillRect(0, 845, w, 14);

  ctx.restore();

  // Outer carved stone arch frame
  ctx.strokeStyle = "#161422";
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.moveTo(28, h - 10);
  ctx.lineTo(28, 340);
  ctx.quadraticCurveTo(28, 120, w / 2, 24);
  ctx.quadraticCurveTo(w - 28, 120, w - 28, 340);
  ctx.lineTo(w - 28, h - 10);
  ctx.closePath();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Pure alpha-cutout antique-gold engraved Astrolabe Filigree overlay so the REAL
 * 3D-scanned carved mahogany wood tabletop grain shines cleanly beneath!
 */
export function createGoldAstrolabeOverlayTexture(maxAnisotropy = 8): {
  map: THREE.CanvasTexture;
  dispose: () => void;
} {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.clearRect(0, 0, size, size);

  // Ultra-subtle darkened velvet-walnut recessed ring vignette so gold engraving pops without hiding wood
  const recess = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.49);
  recess.addColorStop(0, "rgba(12, 9, 14, 0.46)");
  recess.addColorStop(0.36, "rgba(14, 10, 14, 0.24)");
  recess.addColorStop(0.75, "rgba(10, 8, 12, 0.14)");
  recess.addColorStop(0.95, "rgba(10, 8, 12, 0.28)");
  recess.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = recess;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  const ring = (r: number, lw: number, alpha: number, dash: number[] = []) => {
    ctx.save();
    ctx.setLineDash(dash);
    ctx.strokeStyle = `rgba(222, 186, 114, ${alpha})`;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  ring(478, 2.6, 0.62);
  ring(464, 1.2, 0.34);
  ring(432, 1.1, 0.22, [4, 7]);
  ring(356, 1.8, 0.42);
  ring(342, 1.0, 0.22);
  ring(226, 1.4, 0.34);
  ring(162, 1.8, 0.48);

  // 72 fine precision degree notches
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI * 2) / 72;
    const major = i % 6 === 0;
    const r0 = major ? 444 : 454;
    const r1 = 476;
    ctx.strokeStyle = major ? "rgba(232, 198, 124, 0.56)" : "rgba(212, 175, 99, 0.24)";
    ctx.lineWidth = major ? 2.0 : 1.0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // 12 compass rose meridians + delicate inscribed 6-point star
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12 - Math.PI / 2;
    ctx.strokeStyle = i % 3 === 0 ? "rgba(224, 188, 112, 0.28)" : "rgba(212, 175, 99, 0.13)";
    ctx.lineWidth = i % 3 === 0 ? 1.4 : 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 165, cy + Math.sin(a) * 165);
    ctx.lineTo(cx + Math.cos(a) * 340, cy + Math.sin(a) * 340);
    ctx.stroke();
  }

  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    for (let k = 0; k <= 3; k++) {
      const a = -Math.PI / 2 + pass * (Math.PI / 3) + (k * Math.PI * 2) / 3;
      const px = cx + Math.cos(a) * 224;
      const py = cy + Math.sin(a) * 224;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = "rgba(212, 175, 99, 0.19)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  return {
    map,
    dispose: () => map.dispose(),
  };
}

/**
 * Synthesizes a 1024x1024 deep oxblood-crimson & obsidian-black Circular Gothic Tapestry Rug
 * with antique gold-thread medallions, floral quatrefoil border, and woven textile bump map.
 * Anchors the council table and chairs visually against the stone mosaic floor.
 */
export function createGothicCarpetTexture(maxAnisotropy = 8): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  ctx.clearRect(0, 0, size, size);
  bCtx.fillStyle = "rgb(128, 128, 128)";
  bCtx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 496, 0, Math.PI * 2);
  ctx.clip();

  // Deep aristocratic burgundy-obsidian radial weave
  const baseGrad = ctx.createRadialGradient(cx, cy, 60, cx, cy, 496);
  baseGrad.addColorStop(0, "#241118");
  baseGrad.addColorStop(0.58, "#2c131b");
  baseGrad.addColorStop(0.84, "#1d0d14");
  baseGrad.addColorStop(0.95, "#150a0f");
  baseGrad.addColorStop(1, "#0b070a");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle woven wool cross-hatch texture
  const rand = seededRand(61209);
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 3;
    ctx.fillStyle = rand() > 0.5 ? "rgba(255, 224, 190, 0.025)" : "rgba(0, 0, 0, 0.09)";
    ctx.fillRect(x, y, w, 1.5);
    const bv = rand() > 0.5 ? 156 : 98;
    bCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.25)`;
    bCtx.fillRect(x, y, w, 1.5);
  }

  // Concentric antique gold-thread tapestry borders
  const borderRing = (r: number, lw: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    bCtx.strokeStyle = "rgba(182, 182, 182, 0.55)";
    bCtx.lineWidth = lw + 1;
    bCtx.beginPath();
    bCtx.arc(cx, cy, r, 0, Math.PI * 2);
    bCtx.stroke();
  };

  borderRing(486, 6, "rgba(176, 138, 72, 0.48)");
  borderRing(470, 2, "rgba(212, 175, 99, 0.36)");
  borderRing(414, 3, "rgba(192, 152, 82, 0.45)");
  borderRing(402, 1.5, "rgba(212, 175, 99, 0.25)");
  borderRing(295, 2.5, "rgba(182, 144, 76, 0.3)");

  // Repeating Baroque Gothic diamond & trefoil band between R=418 and R=466
  const petals = 36;
  for (let i = 0; i < petals; i++) {
    const a = (i * Math.PI * 2) / petals;
    const mx = cx + Math.cos(a) * 442;
    const my = cy + Math.sin(a) * 442;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(a);
    ctx.strokeStyle = "rgba(205, 168, 96, 0.42)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, 14);
    ctx.lineTo(-10, 0);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = "rgba(178, 138, 72, 0.28)";
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Soft outer rim dark edge wear so carpet settles naturally onto the stone floor
  const rimShadow = ctx.createRadialGradient(cx, cy, 440, cx, cy, 496);
  rimShadow.addColorStop(0, "rgba(0, 0, 0, 0)");
  rimShadow.addColorStop(1, "rgba(5, 4, 8, 0.65)");
  ctx.fillStyle = rimShadow;
  ctx.fillRect(0, 0, size, size);

  ctx.restore();

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Smooth exponential dark radial Ambient-Occlusion contact shadow texture placed beneath
 * chairs, table pedestal, statues, and cabinets so every 3D asset feels genuinely grounded.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const half = size / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, "rgba(4, 3, 8, 0.82)");
  grad.addColorStop(0.42, "rgba(4, 3, 8, 0.56)");
  grad.addColorStop(0.75, "rgba(4, 3, 8, 0.18)");
  grad.addColorStop(1, "rgba(4, 3, 8, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an embossed Baroque Venetian Masquerade Mask texture with fine antique gold
 * filigree scrollwork around the brow & cheekbones, subtle porcelain/metal grain, and dark eye rim shading.
 */
export function createVenetianMaskTexture(
  baseHex: string,
  filigreeHex: string,
  seed: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; dispose: () => void } {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  // Base aristocratic enamel / antique porcelain / brushed metal patina
  const bg = ctx.createRadialGradient(size * 0.5, size * 0.44, 24, size * 0.5, size * 0.5, size * 0.58);
  bg.addColorStop(0, baseHex);
  bg.addColorStop(1, "#18151d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "rgb(128, 128, 128)";
  bCtx.fillRect(0, 0, size, size);

  // Micro antiqued texture grain / hairline Venetian porcelain craquelure
  const rand = seededRand(seed * 7919 + 131);
  for (let i = 0; i < 1200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? "rgba(255, 246, 224, 0.035)" : "rgba(0, 0, 0, 0.06)";
    ctx.fillRect(x, y, 2, 2);
  }

  // Deep shadow pools inside the two almond eye sockets (UV mapped around u=0.35 / 0.65, v=0.58 from bottom -> y=0.42 in canvas)
  for (const ex of [size * 0.345, size * 0.655]) {
    const ey = size * 0.43;
    const eyeShadow = ctx.createRadialGradient(ex, ey, 4, ex, ey, 48);
    eyeShadow.addColorStop(0, "rgba(4, 3, 7, 0.96)");
    eyeShadow.addColorStop(0.55, "rgba(6, 5, 10, 0.72)");
    eyeShadow.addColorStop(1, "rgba(6, 5, 10, 0)");
    ctx.fillStyle = eyeShadow;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 46, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Raised gilded baroque eyeliner rim framing each almond socket
    ctx.strokeStyle = filigreeHex;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 44, 22, ex < size * 0.5 ? -0.1 : 0.1, 0, Math.PI * 2);
    ctx.stroke();

    bCtx.strokeStyle = "rgb(218, 218, 218)";
    bCtx.lineWidth = 5;
    bCtx.beginPath();
    bCtx.ellipse(ex, ey, 44, 22, ex < size * 0.5 ? -0.1 : 0.1, 0, Math.PI * 2);
    bCtx.stroke();
  }

  // Symmetric Baroque Filigree Scrollwork across Forehead, Temples & Cheekbones
  const drawScroll = (ctxTarget: CanvasRenderingContext2D, color: string, lw: number) => {
    ctxTarget.strokeStyle = color;
    ctxTarget.lineWidth = lw;
    ctxTarget.lineCap = "round";

    for (const side of [-1, 1]) {
      // Sweeping brow filigree arch
      ctxTarget.beginPath();
      ctxTarget.moveTo(size * 0.5, size * 0.25);
      ctxTarget.bezierCurveTo(
        size * (0.5 + side * 0.12),
        size * 0.2,
        size * (0.5 + side * 0.28),
        size * 0.26,
        size * (0.5 + side * 0.36),
        size * 0.36,
      );
      ctxTarget.stroke();

      // Secondary temple curl
      ctxTarget.beginPath();
      ctxTarget.moveTo(size * (0.5 + side * 0.18), size * 0.32);
      ctxTarget.quadraticCurveTo(
        size * (0.5 + side * 0.34),
        size * 0.32,
        size * (0.5 + side * 0.39),
        size * 0.44,
      );
      ctxTarget.stroke();

      // Cheekbone filigree flourish
      ctxTarget.beginPath();
      ctxTarget.moveTo(size * (0.5 + side * 0.14), size * 0.57);
      ctxTarget.bezierCurveTo(
        size * (0.5 + side * 0.26),
        size * 0.54,
        size * (0.5 + side * 0.36),
        size * 0.62,
        size * (0.5 + side * 0.28),
        size * 0.72,
      );
      ctxTarget.stroke();
    }

    // Forehead Gothic diamond emblem & nose-bridge center line
    ctxTarget.beginPath();
    ctxTarget.moveTo(size * 0.5, size * 0.16);
    ctxTarget.lineTo(size * 0.528, size * 0.24);
    ctxTarget.lineTo(size * 0.5, size * 0.32);
    ctxTarget.lineTo(size * 0.472, size * 0.24);
    ctxTarget.closePath();
    ctxTarget.stroke();

    ctxTarget.beginPath();
    ctxTarget.moveTo(size * 0.5, size * 0.33);
    ctxTarget.lineTo(size * 0.5, size * 0.56);
    ctxTarget.stroke();
  };

  drawScroll(ctx, filigreeHex, 3.6);
  drawScroll(bCtx, "rgb(212, 212, 212)", 4.6);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}
