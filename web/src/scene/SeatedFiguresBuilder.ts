import * as THREE from "three";
import { cloneAssetWithUniqueMaterials } from "./assetLoader";
import type { SanctumAssetTemplates } from "./assetLoader";
import { SANCTUM_FLOOR_Y } from "./GothicHallBuilder";
import { createVenetianMaskTexture } from "./proceduralTextures";
import { createFlameMaterial, createSmokeWispMaterial } from "./shaders";

export interface SeatedPlayerRig {
  seatNum: number;
  seatAngle: number;
  root: THREE.Group;
  chairGroup: THREE.Group;
  figureGroup: THREE.Group;
  headPivot: THREE.Group;
  cloakMaterials: THREE.MeshPhysicalMaterial[];
  maskMaterial: THREE.MeshStandardMaterial;
  eyeMaterial: THREE.MeshStandardMaterial;
  chairMaterials: THREE.MeshStandardMaterial[];
  hitMeshes: THREE.Object3D[];
  tableStation: THREE.Group;
  easelMesh: THREE.Group;
  plaquePivot: THREE.Group;
  plaqueFaceMat: THREE.MeshStandardMaterial;
  runeRing: THREE.Mesh;
  runeMat: THREE.MeshBasicMaterial;
  candleGroup: THREE.Group;
  candleBuiltInFlameMats: THREE.MeshStandardMaterial[];
  flameMesh: THREE.Group;
  flameMat: THREE.ShaderMaterial;
  smokeMesh: THREE.Mesh;
  smokeMat: THREE.ShaderMaterial;
  gobletGroup: THREE.Group;
  seatWorldPos: THREE.Vector3;
  chairWorldPos: THREE.Vector3;
  badgeAnchor: THREE.Vector3;
  baseMaskTint: THREE.Color;
  baseCloakTint: THREE.Color;
  baseEyeColor: THREE.Color;
  currentChairPull: number;
  targetChairPull: number;
  currentLean: number;
  targetLean: number;
  currentHeadPitch: number;
  targetHeadPitch: number;
  currentHeadYaw: number;
  targetHeadYaw: number;
  currentEyeGlow: number;
  targetEyeGlow: number;
  currentGobletTip: number;
  targetGobletTip: number;
  currentPlaqueTilt: number;
  targetPlaqueTilt: number;
  currentFlameIntensity: number;
  targetFlameIntensity: number;
  currentSmokeOpacity: number;
  targetSmokeOpacity: number;
  textureKey: string;
  interactive: boolean;
}

interface CouncilorStyle {
  cloakHex: number;
  sheenHex: number;
  chairHex: number;
  maskBaseHex: string;
  maskTintHex: number;
  filigreeHex: string;
  maskMetalness: number;
  maskRoughness: number;
  eyeHex: number;
  crestKind:
    | "eclipse"
    | "coronet"
    | "raven"
    | "sunburst"
    | "oracle"
    | "antler"
    | "laurel"
    | "mitre"
    | "halo";
}

// Cohesive dark-gothic aristocratic council palette (luminous sculpted velvet tones + distinct Venetian mask finishes)
const COUNCILOR_STYLES: CouncilorStyle[] = [
  {
    cloakHex: 0x38202c, // Royal Burgundy Velvet
    sheenHex: 0x9e5870,
    chairHex: 0x6e4f55,
    maskBaseHex: "#e6dac2", // Luminous Antique Ivory Porcelain
    maskTintHex: 0xf2e8d4,
    filigreeHex: "#cfa24c",
    maskMetalness: 0.22,
    maskRoughness: 0.32,
    eyeHex: 0xffcf78,
    crestKind: "eclipse",
  },
  {
    cloakHex: 0x222940, // Midnight Sapphire Velvet
    sheenHex: 0x647ec2,
    chairHex: 0x525a72,
    maskBaseHex: "#d8b266", // Burnished Sovereign Gold
    maskTintHex: 0xebc87c,
    filigreeHex: "#fff0c2",
    maskMetalness: 0.72,
    maskRoughness: 0.28,
    eyeHex: 0xffdc8e,
    crestKind: "coronet",
  },
  {
    cloakHex: 0x1e332e, // Deep Emerald Cathedral Velvet
    sheenHex: 0x548c7e,
    chairHex: 0x4d655f,
    maskBaseHex: "#625d76", // Smoked Gunmetal-Silver Raven-Beak Mask (reads crisply against dark velvet!)
    maskTintHex: 0x827d98,
    filigreeHex: "#f0cc7c",
    maskMetalness: 0.56,
    maskRoughness: 0.28,
    eyeHex: 0xffc668,
    crestKind: "raven",
  },
  {
    cloakHex: 0x3b1f26, // Deep Oxblood Cloak
    sheenHex: 0x9c5260,
    chairHex: 0x6f4b52,
    maskBaseHex: "#d8dce6", // Moonlit Baroque Silver
    maskTintHex: 0xe6eaf4,
    filigreeHex: "#eac676",
    maskMetalness: 0.68,
    maskRoughness: 0.28,
    eyeHex: 0xdce8ff,
    crestKind: "sunburst",
  },
  {
    cloakHex: 0x2c233d, // Smoked Plum Velvet
    sheenHex: 0x7a65a3,
    chairHex: 0x5c5472,
    maskBaseHex: "#ece2d2", // Venetian Alabaster
    maskTintHex: 0xf6eee0,
    filigreeHex: "#d6aa56",
    maskMetalness: 0.18,
    maskRoughness: 0.34,
    eyeHex: 0xffd682,
    crestKind: "oracle",
  },
  {
    cloakHex: 0x35291f, // Espresso Umber Velvet
    sheenHex: 0x967758,
    chairHex: 0x6e5c4a,
    maskBaseHex: "#c29c6c", // Antique Burnished Bronze
    maskTintHex: 0xd8b280,
    filigreeHex: "#f8e0a4",
    maskMetalness: 0.72,
    maskRoughness: 0.3,
    eyeHex: 0xffca70,
    crestKind: "antler",
  },
  {
    cloakHex: 0x202e3a, // Abyssal Slate Navy
    sheenHex: 0x5b82a3,
    chairHex: 0x506272,
    maskBaseHex: "#cfd4dc", // Bright Pewter Mask
    maskTintHex: 0xe0e4ec,
    filigreeHex: "#e6c276",
    maskMetalness: 0.64,
    maskRoughness: 0.32,
    eyeHex: 0xd6e8ff,
    crestKind: "laurel",
  },
  {
    cloakHex: 0x352236, // Imperial Mulberry
    sheenHex: 0x8f628f,
    chairHex: 0x664f66,
    maskBaseHex: "#8c3b4a", // Venetian Crimson Enamel
    maskTintHex: 0xb04d5e,
    filigreeHex: "#f2d084",
    maskMetalness: 0.34,
    maskRoughness: 0.28,
    eyeHex: 0xffd280,
    crestKind: "mitre",
  },
  {
    cloakHex: 0x2c2b28, // Cathedral Charcoal
    sheenHex: 0x7d786e,
    chairHex: 0x5e5c52,
    maskBaseHex: "#dec07e", // Sovereign Gold
    maskTintHex: 0xf0d494,
    filigreeHex: "#fff4d2",
    maskMetalness: 0.76,
    maskRoughness: 0.26,
    eyeHex: 0xffe49c,
    crestKind: "halo",
  },
];

const TABLE_STATION_RADIUS = 2.18;
const CHAIR_RADIUS_SEATED = 3.52;

export interface SeatsBuildResult {
  rigs: Map<number, SeatedPlayerRig>;
  dispose: () => void;
}

/**
 * Generates a high-subdivision organically draped seated gothic cloak & torso geometry
 * with elliptical shoulder anatomy, forward lap cascade over the chair cushion,
 * and multi-harmonic vertical cloth pleat folds.
 */
function createDrapedCloakGeometry(): THREE.BufferGeometry {
  const segU = 48;
  const segV = 28;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = lower draped robe hem, 1 = neck collar
    const y = THREE.MathUtils.lerp(0.14, 1.18, v);

    // Sculpted silhouette profile: wide lower seated skirt -> tailored waist -> broad noble shoulders -> neck
    let rx: number;
    let rz: number;
    if (v < 0.38) {
      const t = v / 0.38;
      rx = THREE.MathUtils.lerp(0.32, 0.27, t);
      rz = THREE.MathUtils.lerp(0.28, 0.22, t);
    } else if (v < 0.82) {
      const t = (v - 0.38) / 0.44;
      const shoulderSwell = Math.sin(t * Math.PI * 0.82);
      rx = 0.27 + shoulderSwell * 0.085;
      rz = THREE.MathUtils.lerp(0.22, 0.185, t);
    } else {
      const t = (v - 0.82) / 0.18;
      rx = THREE.MathUtils.lerp(0.325, 0.125, t * t);
      rz = THREE.MathUtils.lerp(0.185, 0.115, t * t);
    }

    // Natural seated forward drape so lower robe cascades over the front edge of the velvet cushion
    const seatForwardZ = Math.pow(Math.max(0, 1 - v * 1.35), 1.65) * 0.24 - 0.04;
    const foldStrength = Math.sin(v * Math.PI) * 0.85 + (1 - v) * 0.35;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Multi-harmonic gothic drapery pleats
      const pleat =
        1 +
        foldStrength *
          (0.055 * Math.cos(theta * 7 + v * 1.4) +
            0.028 * Math.sin(theta * 13 - v * 2.2) +
            0.015 * Math.cos(theta * 5));

      const x = sinT * rx * pleat;
      const z = cosT * rz * pleat + seatForwardZ;

      positions.push(x, y, z);
      uvs.push(u * 2.5, v * 2.2);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an aristocratic layered shoulder mantle / pelerine with carved drapery folds
 * and a softly scalloped lower hem sitting atop the cloak shoulders.
 */
function createShoulderMantleGeometry(): THREE.BufferGeometry {
  const segU = 48;
  const segV = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = mantle hem (~chest/elbows), 1 = collar
    const baseH = THREE.MathUtils.lerp(0.82, 1.2, Math.pow(v, 0.85));
    const rx = THREE.MathUtils.lerp(0.39, 0.135, Math.pow(v, 1.25));
    const rz = THREE.MathUtils.lerp(0.25, 0.125, Math.pow(v, 1.2));

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Front V-opening notch so the mantle parts slightly at the chest below the brass fibula clasp
      const frontFactor = Math.max(0, cosT);
      const hemDrop = (1 - v) * (0.04 * Math.cos(theta * 2) - 0.05 * Math.pow(frontFactor, 3));
      const fold = 1 + (1 - v) * (0.048 * Math.cos(theta * 9) + 0.022 * Math.sin(theta * 15));

      const x = sinT * rx * fold;
      const z = cosT * rz * fold - 0.02;
      const y = baseH + hemDrop;

      positions.push(x, y, z);
      uvs.push(u * 2.2, v * 1.1);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an organic sculpted Gothic Pointed Cowl / Hood (`44 x 28` smooth quads)
 * with overhanging peaked brow visor, drooping back liripipe fold, thickened front rim flare,
 * and subtle cloth creases framing the Venetian mask cleanly inside shadow.
 */
function createGothicCowlGeometry(): THREE.BufferGeometry {
  const segU = 44; // around hood profile (top crown -> right cheek -> chin -> left cheek -> crown)
  const segV = 26; // axial depth: 0 = back pointed hood tail, 1 = front flared face opening
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = back tip, 1 = front rim
    // Smooth dome envelope from closed back tail to open flared front hood arch
    const openEnv = Math.sin(Math.pow(v, 0.62) * Math.PI * 0.68);
    const flare = v > 0.85 ? 1 + ((v - 0.85) / 0.15) * 0.09 : 1;

    const rx = (0.02 + 0.175 * openEnv) * flare;
    const ry = (0.025 + 0.215 * openEnv) * flare;
    const zBase = THREE.MathUtils.lerp(-0.24, 0.175, v);
    // Back of hood droops organically down behind the head before arching up over the crown
    const yCenter = 0.135 - Math.pow(1 - v, 2.2) * 0.11;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const phi = u * Math.PI * 2; // 0 = top peak, PI/2 = right cheek, PI = chin, 3PI/2 = left cheek
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      // Pointed medieval gothic arch peak at top of hood (phi ≈ 0)
      const topPeak = Math.pow(Math.max(0, cosP), 4) * (0.048 * Math.pow(v, 0.7));
      // Slight forward brow overhang at top center of the cowl
      const browVisorZ = Math.pow(Math.max(0, cosP), 2.5) * 0.052 * Math.pow(v, 1.4);
      // Taper slightly inward under the chin so cowl drapes cleanly into the collar
      const chinTuck = Math.pow(Math.max(0, -cosP), 2) * 0.045;
      // Subtle organic folded velvet creases along hood cheeks
      const crease =
        1 + Math.sin(v * Math.PI) * (0.026 * Math.cos(phi * 5 + v * 3.0) + 0.014 * Math.sin(phi * 9));

      const x = sinP * rx * crease;
      const y = yCenter + cosP * ry * crease + topPeak - chinTuck * 0.35;
      const z = zBase + browVisorZ - chinTuck;

      positions.push(x, y, z);
      uvs.push(u * 1.8, v * 1.4);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an anatomically sculpted Baroque Venetian Masquerade Mask (`36 x 30` smooth quads)
 * with brow ridge, recessed almond eye sockets, classical nose bridge (or aristocratic raven beak),
 * sculpted cheekbones, and tapered serene jawline.
 */
function createVenetianMaskGeometry(isRavenBeak = false): THREE.BufferGeometry {
  const segX = 36;
  const segY = 30;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY; // 0 = chin, 1 = forehead crown
    const ny = v * 2 - 1; // -1..1

    // Aristocratic oval face width profile (wider across brow/temples, gracefully tapered to chin)
    const faceWidth =
      ny >= 0
        ? Math.sqrt(Math.max(0.01, 1 - ny * ny * 0.88)) * 0.108
        : Math.pow(Math.max(0.01, 1 - ny * ny * 0.92), 0.72) * (0.108 - Math.abs(ny) * 0.032);

    const y = ny * 0.132;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX; // 0 = left cheek, 1 = right cheek
      const nx = u * 2 - 1; // -1..1

      const x = nx * faceWidth;

      // Base anatomical cranium wrap curvature curving smoothly back toward ears
      let z =
        Math.sqrt(Math.max(0.02, 1 - nx * nx * 0.78 - ny * ny * 0.42)) * 0.095 - 0.022;

      // Sculpted supraorbital brow ridge (ny ≈ 0.34)
      const brow = Math.exp(-Math.pow((ny - 0.34) * 5.2, 2)) * (1 - nx * nx * 0.55) * 0.013;
      z += brow;

      // Recessed almond eye sockets (nx ≈ ±0.36, ny ≈ 0.14)
      for (const eyeSign of [-1, 1]) {
        const dx = (nx - eyeSign * 0.34) / 0.21;
        const dy = (ny - 0.14) / 0.13;
        const d2 = dx * dx + dy * dy;
        z -= Math.exp(-d2 * 1.9) * 0.019;
      }

      // Sculpted high cheekbones (nx ≈ ±0.48, ny ≈ -0.08)
      for (const cheekSign of [-1, 1]) {
        const dx = (nx - cheekSign * 0.48) / 0.28;
        const dy = (ny + 0.08) / 0.2;
        z += Math.exp(-(dx * dx + dy * dy) * 1.6) * 0.012;
      }

      // Classical chiseled nose bridge & tip (or sleek curved Venetian Plague-Noble Raven Beak)
      const noseW = isRavenBeak ? 0.16 : 0.13;
      const noseCenterY = isRavenBeak ? -0.06 : -0.04;
      const noseLen = isRavenBeak ? 0.34 : 0.25;
      const noseMask =
        Math.exp(-Math.pow(nx / noseW, 2)) *
        Math.exp(-Math.pow((ny - noseCenterY) / noseLen, 2)) *
        THREE.MathUtils.smoothstep(ny, -0.34, -0.08) *
        THREE.MathUtils.smoothstep(ny, 0.4, 0.16);
      const tipBoost = Math.exp(-Math.pow((ny + 0.16) * 6.5, 2));
      z += noseMask * (isRavenBeak ? 0.068 + tipBoost * 0.038 : 0.028 + tipBoost * 0.014);

      // Subtle serene sculpted lips & tapered chin
      const lips =
        Math.exp(-Math.pow(nx / 0.24, 2)) * Math.exp(-Math.pow((ny + 0.46) / 0.09, 2)) * 0.008;
      const chin =
        Math.exp(-Math.pow(nx / 0.26, 2)) * Math.exp(-Math.pow((ny + 0.78) / 0.18, 2)) * 0.011;
      z += lips + chin;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Crafts a bespoke baroque gilded mask brow crest / crown for each councilor seat (1..9)
 * so every seated figure has an unmistakable, aristocratic silhouette.
 */
function createSeatMaskCrest(
  kind: CouncilorStyle["crestKind"],
  goldMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): THREE.Group {
  const g = new THREE.Group();

  switch (kind) {
    case "eclipse": {
      // Twin slender crescent horns cradling a small gilded sun disc at forehead center
      for (const s of [-1, 1]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.018, 0.092, 0.068),
          new THREE.Vector3(s * 0.068, 0.132, 0.062),
          new THREE.Vector3(s * 0.092, 0.195, 0.044),
        ]);
        g.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 14, 0.0065, 8, false)), goldMat));
      }
      const disc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.017, 0.017, 0.007, 18)), goldMat);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(0, 0.145, 0.062);
      g.add(disc);
      break;
    }

    case "coronet": {
      // Five-spire gothic filigree coronet arching smoothly across the brow
      const bandCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.085, 0.088, 0.036),
        new THREE.Vector3(-0.045, 0.105, 0.064),
        new THREE.Vector3(0, 0.112, 0.072),
        new THREE.Vector3(0.045, 0.105, 0.064),
        new THREE.Vector3(0.085, 0.088, 0.036),
      ]);
      g.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(bandCurve, 18, 0.006, 8, false)), goldMat));
      const spires: Array<[number, number, number]> = [
        [-0.068, 0.048, 0.046],
        [-0.034, 0.072, 0.065],
        [0, 0.094, 0.071],
        [0.034, 0.072, 0.065],
        [0.068, 0.048, 0.046],
      ];
      for (const [sx, sh, sz] of spires) {
        const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.007, sh, 6)), goldMat);
        spire.position.set(sx, 0.104 + sh * 0.45, sz);
        g.add(spire);
      }
      break;
    }

    case "raven": {
      // Aristocratic gilded spectacles rims + sleek brow V-crest accenting the Raven-Beak mask
      for (const s of [-1, 1]) {
        const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.025, 0.0042, 8, 22)), goldMat);
        ring.position.set(s * 0.037, 0.019, 0.074);
        ring.rotation.y = s * 0.24;
        g.add(ring);
      }
      const chevron = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.072, 0.102, 0.048),
        new THREE.Vector3(0, 0.072, 0.078),
        new THREE.Vector3(0.072, 0.102, 0.048),
      ]);
      g.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(chevron, 14, 0.0055, 8, false)), goldMat));
      break;
    }

    case "sunburst": {
      // Radial baroque Venetian carnival sunburst rays fanning cleanly from the brow
      const rayCount = 7;
      for (let i = 0; i < rayCount; i++) {
        const t = i / (rayCount - 1) - 0.5; // -0.5..0.5
        const ang = t * 1.45;
        const len = i === 3 ? 0.105 : Math.abs(i - 3) === 1 ? 0.088 : 0.068;
        const ray = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.0055, len, 5)), goldMat);
        ray.position.set(Math.sin(ang) * (0.068 + len * 0.35), 0.095 + Math.cos(ang) * (0.025 + len * 0.35), 0.056 - Math.abs(t) * 0.028);
        ray.rotation.z = -ang;
        g.add(ray);
      }
      break;
    }

    case "oracle": {
      // Sculpted fluted baroque arch crest + twin delicate temple filigree arcs
      const arch = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.076, 0.006, 8, 24, Math.PI)), goldMat);
      arch.position.set(0, 0.086, 0.058);
      g.add(arch);
      const innerArch = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.052, 0.0045, 8, 20, Math.PI)), goldMat);
      innerArch.position.set(0, 0.086, 0.062);
      g.add(innerArch);
      const drop = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.012, 0)), goldMat);
      drop.scale.set(0.75, 1.35, 0.5);
      drop.position.set(0, 0.095, 0.075);
      g.add(drop);
      break;
    }

    case "antler": {
      // Delicate swept gothic stag antlers framing the upper hood
      for (const s of [-1, 1]) {
        const mainBranch = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.048, 0.098, 0.052),
          new THREE.Vector3(s * 0.098, 0.155, 0.046),
          new THREE.Vector3(s * 0.125, 0.225, 0.028),
        ]);
        g.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(mainBranch, 14, 0.0058, 7, false)), goldMat));
        const tine = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.088, 0.145, 0.048),
          new THREE.Vector3(s * 0.062, 0.195, 0.052),
        ]);
        g.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(tine, 8, 0.0042, 6, false)), goldMat));
      }
      break;
    }

    case "laurel": {
      // Baroque gilded laurel diadem sweeping around the temples
      for (const s of [-1, 1]) {
        const vine = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.095, 0.045, 0.022),
          new THREE.Vector3(s * 0.084, 0.105, 0.048),
          new THREE.Vector3(s * 0.022, 0.142, 0.066),
        ]);
        g.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(vine, 14, 0.0055, 7, false)), goldMat));
      }
      break;
    }

    case "mitre": {
      // Pointed gothic cathedral arch crest rising cleanly above the brow
      const leftSide = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.072, 0.088, 0.048),
        new THREE.Vector3(-0.048, 0.145, 0.06),
        new THREE.Vector3(0, 0.2, 0.062),
      ]);
      const rightSide = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.072, 0.088, 0.048),
        new THREE.Vector3(0.048, 0.145, 0.06),
        new THREE.Vector3(0, 0.2, 0.062),
      ]);
      g.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(leftSide, 12, 0.006, 7, false)), goldMat));
      g.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(rightSide, 12, 0.006, 7, false)), goldMat));
      break;
    }

    case "halo": {
      // Sovereign filigree eclipse ring crowning the mask brow
      const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.115, 0.0055, 8, 36, Math.PI * 1.15)), goldMat);
      ring.rotation.z = -Math.PI * 0.075;
      ring.position.set(0, 0.09, 0.044);
      g.add(ring);
      break;
    }
  }

  return g;
}

/**
 * Builds 6 or 9 Mysterious Gothic Council Seat Stations (神秘议会风):
 * - Real photogrammetry carved armchair (ArmChair_01.glb) with grounded contact shadow
 * - Sculpted velvet & real 3D-scanned Quatrefoil Jacquard draped cloak, layered shoulder mantle,
 *   draped sleeved forearms, antique brass cloak fibula clasp, deep pointed Gothic velvet cowl,
 *   and bespoke anatomically sculpted Baroque Venetian Masquerade Mask (9 distinct crests & finishes!)
 * - Real ornate brass candlestick (brass_candleholder_01) with calm beeswax flame / dead smoke wisp
 * - Real engraved antique brass goblet (brass_goblet_01) that tips over on elimination
 * - Wafer-thin chamfered gilded Tarot card resting low on a slim sculpted bronze wire card-rest
 */
export function buildSeatedCouncilRigs(
  parent: THREE.Group,
  totalSlots: number,
  assets: SanctumAssetTemplates,
  brassTex: { roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture },
  contactShadowTex: THREE.CanvasTexture,
  backCardTex: THREE.Texture | null,
): SeatsBuildResult {
  const rigs = new Map<number, SeatedPlayerRig>();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const extraDisposers: Array<() => void> = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const isNine = totalSlots > 6;
  const chairScale = isNine ? 1.15 : 1.3;
  const figureScale = isNine ? 1.02 : 1.15;
  const plaqueScale = isNine ? 0.82 : 0.94;

  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6b064,
      metalness: 0.9,
      roughness: 0.28,
      roughnessMap: brassTex.roughnessMap,
    }),
  );
  const darkBronzeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c4825,
      metalness: 0.82,
      roughness: 0.42,
      roughnessMap: brassTex.roughnessMap,
    }),
  );
  const voidInnerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x040308,
      roughness: 1.0,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );
  const backCardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: backCardTex,
      roughness: 0.5,
      metalness: 0.14,
    }),
  );
  const invisibleHitMat = trackMat(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );

  // Shared high-resolution sculpted organic geometries (built once, shared across all seats!)
  const cloakGeo = trackGeo(createDrapedCloakGeometry());
  const mantleGeo = trackGeo(createShoulderMantleGeometry());
  const cowlGeo = trackGeo(createGothicCowlGeometry());
  const stdMaskGeo = trackGeo(createVenetianMaskGeometry(false));
  const ravenMaskGeo = trackGeo(createVenetianMaskGeometry(true));
  const innerHeadVoidGeo = trackGeo(new THREE.SphereGeometry(0.132, 18, 14));
  const eyeBallGeo = trackGeo(new THREE.SphereGeometry(0.0085, 10, 10));
  const claspDiskGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.038, 0.012, 18));
  const claspRingGeo = trackGeo(new THREE.TorusGeometry(0.036, 0.0055, 8, 22));
  const claspChainL = trackGeo(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.11, 1.13, 0.13),
        new THREE.Vector3(-0.055, 1.06, 0.18),
        new THREE.Vector3(-0.018, 1.08, 0.195),
      ]),
      10,
      0.0042,
      6,
      false,
    ),
  );
  const claspChainR = trackGeo(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.11, 1.13, 0.13),
        new THREE.Vector3(0.055, 1.06, 0.18),
        new THREE.Vector3(0.018, 1.08, 0.195),
      ]),
      10,
      0.0042,
      6,
      false,
    ),
  );
  const sleeveLGeo = trackGeo(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.27, 0.99, 0.02),
        new THREE.Vector3(-0.33, 0.78, 0.1),
        new THREE.Vector3(-0.3, 0.69, 0.24),
      ]),
      14,
      0.072,
      12,
      false,
    ),
  );
  const sleeveRGeo = trackGeo(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.27, 0.99, 0.02),
        new THREE.Vector3(0.33, 0.78, 0.1),
        new THREE.Vector3(0.3, 0.69, 0.24),
      ]),
      14,
      0.072,
      12,
      false,
    ),
  );
  const cuffRingGeo = trackGeo(new THREE.TorusGeometry(0.072, 0.006, 8, 18));

  // Wafer-thin gilded Tarot card & slim sculpted antique-bronze wire rest (no chunky box brick!)
  const plaqueGeo = trackGeo(new THREE.BoxGeometry(0.38 * plaqueScale, 0.5 * plaqueScale, 0.012));
  const easelBarGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.009, 0.28 * plaqueScale, 10));
  const easelFootGeo = trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.12 * plaqueScale, 8));
  const runeGeo = trackGeo(new THREE.RingGeometry(0.32 * plaqueScale, 0.37 * plaqueScale, 36));
  const chairShadowGeo = trackGeo(new THREE.PlaneGeometry(1.75, 1.75));
  const flamePlaneGeo = trackGeo(new THREE.PlaneGeometry(0.11, 0.2));
  const smokePlaneGeo = trackGeo(new THREE.PlaneGeometry(0.24, 0.74));
  const figureHitGeo = trackGeo(new THREE.CylinderGeometry(0.58, 0.58, 1.85, 10));
  const stationHitGeo = trackGeo(new THREE.CylinderGeometry(0.46 * plaqueScale, 0.46 * plaqueScale, 0.68, 10));

  for (let idx = 0; idx < totalSlots; idx++) {
    const seatNum = idx + 1;
    const style = COUNCILOR_STYLES[idx % COUNCILOR_STYLES.length];
    const seatAngle = -Math.PI / 2 + (idx * Math.PI * 2) / totalSlots;
    const cosA = Math.cos(seatAngle);
    const sinA = Math.sin(seatAngle);

    const root = new THREE.Group();
    parent.add(root);

    // =========================================================================
    // A. REAL Carved ArmChair_01 + Sculpted Cloaked & Venetian-Masked Councilor
    // =========================================================================
    const chairGroup = new THREE.Group();
    chairGroup.position.set(cosA * CHAIR_RADIUS_SEATED, SANCTUM_FLOOR_Y, sinA * CHAIR_RADIUS_SEATED);
    chairGroup.rotation.y = Math.atan2(-cosA, -sinA);
    root.add(chairGroup);

    // Soft grounded floor contact shadow directly under the armchair legs
    const chairShadow = new THREE.Mesh(chairShadowGeo, contactShadowMat);
    chairShadow.rotation.x = -Math.PI / 2;
    chairShadow.position.y = 0.013;
    chairGroup.add(chairShadow);

    const chairClone = cloneAssetWithUniqueMaterials(assets.armchair);
    chairClone.root.scale.setScalar(chairScale);
    const chairTint = new THREE.Color(style.chairHex);
    const chairMaterials: THREE.MeshStandardMaterial[] = [];
    for (const m of chairClone.materials) {
      mats.push(m);
      if (m instanceof THREE.MeshStandardMaterial) {
        m.color.copy(chairTint);
        m.roughness = Math.max(m.roughness, 0.78);
        chairMaterials.push(m);
      }
    }
    chairGroup.add(chairClone.root);

    // Sculpted Cloaked Gothic Councilor seated commandingly inside the carved armchair
    const figureGroup = new THREE.Group();
    figureGroup.scale.setScalar(figureScale);
    figureGroup.position.set(0, 0.17 * (chairScale / 1.3), -0.02);
    chairGroup.add(figureGroup);

    const baseCloakTint = new THREE.Color(style.cloakHex);
    const cloakMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: baseCloakTint.clone(),
        map: assets.cloakJacquard.map,
        normalMap: assets.cloakJacquard.normalMap,
        normalScale: new THREE.Vector2(0.82, 0.82),
        roughnessMap: assets.cloakJacquard.armMap,
        aoMap: assets.cloakJacquard.armMap,
        aoMapIntensity: 0.7,
        roughness: 0.9,
        metalness: 0.04,
        sheen: 0.92,
        sheenRoughness: 0.48,
        sheenColor: new THREE.Color(style.sheenHex),
        side: THREE.DoubleSide,
      }),
    );

    const mantleMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: baseCloakTint.clone().multiplyScalar(0.84),
        map: assets.cloakJacquard.map,
        normalMap: assets.cloakJacquard.normalMap,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughnessMap: assets.cloakJacquard.armMap,
        roughness: 0.88,
        metalness: 0.05,
        sheen: 0.95,
        sheenRoughness: 0.44,
        sheenColor: new THREE.Color(style.sheenHex),
        side: THREE.DoubleSide,
      }),
    );

    const cloakMesh = new THREE.Mesh(cloakGeo, cloakMat);
    cloakMesh.castShadow = true;
    cloakMesh.receiveShadow = true;
    figureGroup.add(cloakMesh);

    const mantleMesh = new THREE.Mesh(mantleGeo, mantleMat);
    mantleMesh.castShadow = true;
    mantleMesh.receiveShadow = true;
    figureGroup.add(mantleMesh);

    // Draped resting forearms / gothic sleeves reaching the armchair armrests
    const sleeveL = new THREE.Mesh(sleeveLGeo, cloakMat);
    const sleeveR = new THREE.Mesh(sleeveRGeo, cloakMat);
    sleeveL.castShadow = true;
    sleeveR.castShadow = true;
    figureGroup.add(sleeveL, sleeveR);

    const cuffL = new THREE.Mesh(cuffRingGeo, darkBronzeMat);
    cuffL.position.set(-0.3, 0.69, 0.24);
    cuffL.rotation.x = Math.PI * 0.4;
    const cuffR = new THREE.Mesh(cuffRingGeo, darkBronzeMat);
    cuffR.position.set(0.3, 0.69, 0.24);
    cuffR.rotation.x = Math.PI * 0.4;
    figureGroup.add(cuffL, cuffR);

    // Ornate Gothic Brass Cloak Fibula Clasp & Shoulder Chains at throat
    const claspDisk = new THREE.Mesh(claspDiskGeo, goldMat);
    claspDisk.rotation.x = Math.PI / 2;
    claspDisk.position.set(0, 1.08, 0.195);
    const claspRing = new THREE.Mesh(claspRingGeo, goldMat);
    claspRing.position.set(0, 1.08, 0.199);
    const chainL = new THREE.Mesh(claspChainL, goldMat);
    const chainR = new THREE.Mesh(claspChainR, goldMat);
    figureGroup.add(claspDisk, claspRing, chainL, chainR);

    // Articulated Head & Cowl Pivot (turns smoothly toward active speaker / bows on elimination!)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.18, 0.01);
    figureGroup.add(headPivot);

    const cowlMesh = new THREE.Mesh(cowlGeo, mantleMat);
    cowlMesh.castShadow = true;
    cowlMesh.receiveShadow = true;
    headPivot.add(cowlMesh);

    // Pitch-black shadow core deep inside the velvet hood so mask floats enigmatically out of darkness
    const innerVoid = new THREE.Mesh(innerHeadVoidGeo, voidInnerMat);
    innerVoid.scale.set(0.95, 1.15, 0.96);
    innerVoid.position.set(0, 0.125, 0.02);
    headPivot.add(innerVoid);

    // Sculpted Baroque Venetian Masquerade Mask with embossed antique-gold filigree
    const maskTex = createVenetianMaskTexture(style.maskBaseHex, style.filigreeHex, seatNum);
    extraDisposers.push(maskTex.dispose);

    const baseMaskTint = new THREE.Color(style.maskTintHex);
    const maskMaterial = trackMat(
      new THREE.MeshStandardMaterial({
        color: baseMaskTint.clone(),
        map: maskTex.map,
        bumpMap: maskTex.bumpMap,
        bumpScale: 0.012,
        metalness: style.maskMetalness,
        roughness: style.maskRoughness,
      }),
    );

    const maskGroup = new THREE.Group();
    // Position mask cleanly forward in the velvet hood opening so sculpted features & gold filigree catch warm candlelight!
    maskGroup.position.set(0, 0.115, 0.122);
    maskGroup.scale.setScalar(1.14);
    headPivot.add(maskGroup);

    const maskMesh = new THREE.Mesh(
      style.crestKind === "raven" ? ravenMaskGeo : stdMaskGeo,
      maskMaterial,
    );
    maskMesh.castShadow = true;
    maskGroup.add(maskMesh);

    // Bespoke seat brow crown / filigree crest (unique per seat 1..9!)
    const crestGroup = createSeatMaskCrest(style.crestKind, goldMat, trackGeo);
    maskGroup.add(crestGroup);

    // Subtle deeply-recessed candlelit eye glints inside the dark almond eye sockets
    const baseEyeColor = new THREE.Color(style.eyeHex);
    const eyeMaterial = trackMat(
      new THREE.MeshStandardMaterial({
        color: baseEyeColor.clone(),
        emissive: baseEyeColor.clone(),
        emissiveIntensity: 0.55,
        roughness: 0.15,
        metalness: 0.1,
      }),
    );
    const leftEye = new THREE.Mesh(eyeBallGeo, eyeMaterial);
    leftEye.position.set(-0.036, 0.019, 0.056);
    const rightEye = new THREE.Mesh(eyeBallGeo, eyeMaterial);
    rightEye.position.set(0.036, 0.019, 0.056);
    maskGroup.add(leftEye, rightEye);

    // Raycaster hitbox covering chair + cloaked councilor
    const figureHit = new THREE.Mesh(figureHitGeo, invisibleHitMat);
    figureHit.position.set(0, 1.02, 0.04);
    figureHit.userData.seatNum = seatNum;
    chairGroup.add(figureHit);

    // =========================================================================
    // B. Personal Tabletop Place Setting: Brass Candlestick + Gold Goblet + Slim Gilded Tarot Card
    // =========================================================================
    const sx = cosA * TABLE_STATION_RADIUS;
    const sz = sinA * TABLE_STATION_RADIUS;
    const tableStation = new THREE.Group();
    tableStation.position.set(sx, 0.008, sz);
    tableStation.rotation.y = Math.atan2(-cosA, -sinA);
    root.add(tableStation);

    const stationHit = new THREE.Mesh(stationHitGeo, invisibleHitMat);
    stationHit.position.y = 0.28;
    stationHit.userData.seatNum = seatNum;
    tableStation.add(stationHit);

    // Delicate tabletop status rune ring
    const runeMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xd4af63,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const runeRing = new THREE.Mesh(runeGeo, runeMat);
    runeRing.rotation.x = -Math.PI / 2;
    runeRing.position.y = 0.008;
    tableStation.add(runeRing);

    // Slim sculpted antique-bronze wire card rest (no chunky slab!)
    const easelMesh = new THREE.Group();
    const frontBar = new THREE.Mesh(easelBarGeo, darkBronzeMat);
    frontBar.rotation.z = Math.PI / 2;
    frontBar.position.set(0, 0.012, 0.025);
    easelMesh.add(frontBar);
    for (const fs of [-1, 1]) {
      const foot = new THREE.Mesh(easelFootGeo, darkBronzeMat);
      foot.rotation.x = Math.PI / 2;
      foot.position.set(fs * 0.11 * plaqueScale, 0.01, -0.025);
      easelMesh.add(foot);
    }
    tableStation.add(easelMesh);

    const plaquePivot = new THREE.Group();
    plaquePivot.position.set(0, 0.022, 0.02);
    tableStation.add(plaquePivot);

    const plaqueFaceMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 0.22,
        roughness: 0.42,
        metalness: 0.12,
      }),
    );
    const plaqueMesh = new THREE.Mesh(plaqueGeo, [
      darkBronzeMat,
      darkBronzeMat,
      darkBronzeMat,
      darkBronzeMat,
      plaqueFaceMat,
      backCardMat,
    ]);
    plaqueMesh.position.y = 0.25 * plaqueScale;
    plaqueMesh.castShadow = true;
    plaqueMesh.userData.seatNum = seatNum;
    plaquePivot.add(plaqueMesh);

    // REAL Ornate Scrolling Antique Brass Candlestick (brass_candleholder_01)
    const candleGroup = new THREE.Group();
    candleGroup.position.set(0.37 * plaqueScale, 0.0, 0.05);
    tableStation.add(candleGroup);

    const candleClone = cloneAssetWithUniqueMaterials(assets.candleSingle);
    candleClone.root.scale.setScalar(1.26);
    const candleBuiltInFlameMats: THREE.MeshStandardMaterial[] = [];
    for (const m of candleClone.materials) {
      mats.push(m);
      if (m instanceof THREE.MeshStandardMaterial) {
        if (m.name.toLowerCase().includes("flame")) {
          m.emissive.setHex(0xffbe68);
          m.emissiveIntensity = 0.72;
          candleBuiltInFlameMats.push(m);
        }
      }
    }
    candleGroup.add(candleClone.root);

    const flameMat = trackMat(createFlameMaterial());
    flameMat.uniforms.uSeed.value = seatNum * 1.91;

    const flameMesh = new THREE.Group();
    flameMesh.position.y = 0.435;
    flameMesh.scale.setScalar(0.8);
    const fA = new THREE.Mesh(flamePlaneGeo, flameMat);
    const fB = new THREE.Mesh(flamePlaneGeo, flameMat);
    fB.rotation.y = Math.PI / 2;
    flameMesh.add(fA, fB);
    candleGroup.add(flameMesh);

    const smokeMat = trackMat(createSmokeWispMaterial());
    smokeMat.uniforms.uSeed.value = seatNum * 2.41;
    const smokeMesh = new THREE.Mesh(smokePlaneGeo, smokeMat);
    smokeMesh.position.y = 0.64;
    smokeMesh.visible = false;
    candleGroup.add(smokeMesh);

    // REAL Engraved Antique Gold Goblet (brass_goblet_01) standing to the left (tips over on death!)
    const gobletGroup = new THREE.Group();
    gobletGroup.position.set(-0.35 * plaqueScale, 0.0, 0.07);
    tableStation.add(gobletGroup);

    const gobletClone = cloneAssetWithUniqueMaterials(assets.goblet);
    gobletClone.root.scale.setScalar(0.92);
    for (const m of gobletClone.materials) mats.push(m);
    gobletGroup.add(gobletClone.root);

    const chairWorldPos = new THREE.Vector3(
      cosA * CHAIR_RADIUS_SEATED,
      SANCTUM_FLOOR_Y,
      sinA * CHAIR_RADIUS_SEATED,
    );

    rigs.set(seatNum, {
      seatNum,
      seatAngle,
      root,
      chairGroup,
      figureGroup,
      headPivot,
      cloakMaterials: [cloakMat, mantleMat],
      maskMaterial,
      eyeMaterial,
      chairMaterials,
      hitMeshes: [figureHit, stationHit, plaqueMesh],
      tableStation,
      easelMesh,
      plaquePivot,
      plaqueFaceMat,
      runeRing,
      runeMat,
      candleGroup,
      candleBuiltInFlameMats,
      flameMesh,
      flameMat,
      smokeMesh,
      smokeMat,
      gobletGroup,
      seatWorldPos: new THREE.Vector3(sx, 0.02, sz),
      chairWorldPos,
      // Float crisp minimal nameplate cleanly right above the gothic hood crown
      badgeAnchor: new THREE.Vector3(
        cosA * CHAIR_RADIUS_SEATED,
        SANCTUM_FLOOR_Y + 2.02 * (chairScale / 1.3),
        sinA * CHAIR_RADIUS_SEATED,
      ),
      baseMaskTint,
      baseCloakTint,
      baseEyeColor,
      currentChairPull: 0.34,
      targetChairPull: 0.34,
      currentLean: 0,
      targetLean: 0,
      currentHeadPitch: 0,
      targetHeadPitch: 0,
      currentHeadYaw: 0,
      targetHeadYaw: 0,
      currentEyeGlow: 0.55,
      targetEyeGlow: 0.55,
      currentGobletTip: 0,
      targetGobletTip: 0,
      currentPlaqueTilt: -0.48,
      targetPlaqueTilt: -0.48,
      currentFlameIntensity: 0,
      targetFlameIntensity: 0,
      currentSmokeOpacity: 0,
      targetSmokeOpacity: 0,
      textureKey: "",
      interactive: false,
    });
  }

  return {
    rigs,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const fn of extraDisposers) fn();
    },
  };
}
