import * as THREE from "three";
import { cloneAssetWithUniqueMaterials } from "./assetLoader";
import type { SanctumAssetTemplates } from "./assetLoader";
import { SANCTUM_FLOOR_Y } from "./GothicHallBuilder";
import { createFlameMaterial, createSmokeWispMaterial } from "./shaders";

export interface SeatedPlayerRig {
  seatNum: number;
  seatAngle: number;
  root: THREE.Group;
  chairGroup: THREE.Group;
  figureGroup: THREE.Group;
  bustPivot: THREE.Group;
  bustMaterials: THREE.MeshStandardMaterial[];
  chairMaterials: THREE.MeshStandardMaterial[];
  hitMeshes: THREE.Object3D[];
  tableStation: THREE.Group;
  easelMesh: THREE.Mesh;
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
  baseBustTint: THREE.Color;
  currentChairPull: number;
  targetChairPull: number;
  currentLean: number;
  targetLean: number;
  currentHeadYaw: number;
  targetHeadYaw: number;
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

// Distinguished antique sculpture patinas for each seat's museum bust (warm bronze, alabaster, smoked marble, pewter)
const BUST_PATINA_PALETTE = [
  0xc8b498, // Warm Antique Ivory Marble
  0x9fa8ba, // Moonlight Silvered Marble
  0xbca285, // Burnished Travertine
  0xb8969c, // Rose-Smoked Obsidian Marble
  0xa49bb8, // Twilight Amethyst Stone
  0xc2a97e, // Gilded Antique Bronze-Stone
  0x98adb0, // Aged Verdigris Stone
  0xb8a3b4, // Imperial Dusk Marble
  0xb2aa96, // Weathered Cathedral Limestone
];

// Luxurious dark-gothic upholstery tint applied subtly over ArmChair_01's scanned fabric/wood
const CHAIR_TINT_PALETTE = [
  0x7c5a5e,
  0x5e647c,
  0x58726a,
  0x80555c,
  0x685f7e,
  0x7d6854,
  0x596d78,
  0x765a74,
  0x6e6a5c,
];

const TABLE_STATION_RADIUS = 2.18;
const CHAIR_RADIUS_SEATED = 3.48;

export interface SeatsBuildResult {
  rigs: Map<number, SeatedPlayerRig>;
  dispose: () => void;
}

/**
 * Builds 6 or 9 museum-grade Council Seat Stations using real CC0 photogrammetry GLB models:
 * - Real carved French-Gothic armchair (ArmChair_01.glb) tinted into aristocratic dark velvet
 * - Real museum-sculpted classical council bust (marble_bust_01.glb) on an obsidian-brass plinth
 *   that turns its sculpted head smoothly toward active speakers & darkens to ash-stone when eliminated
 * - Real ornate scrolling antique brass candlestick (brass_candleholder_01) with flickering flame & dead smoke wisp
 * - Real engraved antique brass goblet (brass_goblet_01) that tips over on the table when eliminated
 * - Tilted 3D Tarot/Enamel card plaque & glowing surface rune ring
 */
export function buildSeatedCouncilRigs(
  parent: THREE.Group,
  totalSlots: number,
  assets: SanctumAssetTemplates,
  brassTex: { roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture },
  backCardTex: THREE.Texture | null,
): SeatsBuildResult {
  const rigs = new Map<number, SeatedPlayerRig>();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const isNine = totalSlots > 6;
  const chairScale = isNine ? 1.16 : 1.32;
  const bustScale = isNine ? 1.45 : 1.62;
  const plaqueScale = isNine ? 0.84 : 1.0;

  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9b364,
      metalness: 0.92,
      roughness: 0.24,
      roughnessMap: brassTex.roughnessMap,
    }),
  );
  const plinthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x191622,
      roughness: 0.34,
      metalness: 0.42,
    }),
  );
  const backCardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: backCardTex,
      roughness: 0.42,
      metalness: 0.26,
    }),
  );
  const invisibleHitMat = trackMat(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );

  // Shared subtle structural helpers (bust plinth collar, card easel, rune ring, flame/smoke sprites, hitboxes)
  const plinthGeo = trackGeo(new THREE.CylinderGeometry(0.18 * (bustScale / 1.6), 0.24 * (bustScale / 1.6), 0.36, 20));
  const plinthRingGeo = trackGeo(new THREE.TorusGeometry(0.19 * (bustScale / 1.6), 0.016, 10, 28));
  const plaqueGeo = trackGeo(new THREE.BoxGeometry(0.41 * plaqueScale, 0.54 * plaqueScale, 0.032));
  const easelGeo = trackGeo(new THREE.BoxGeometry(0.32 * plaqueScale, 0.048, 0.16 * plaqueScale));
  const runeGeo = trackGeo(new THREE.RingGeometry(0.34 * plaqueScale, 0.42 * plaqueScale, 32));
  const flamePlaneGeo = trackGeo(new THREE.PlaneGeometry(0.13, 0.23));
  const smokePlaneGeo = trackGeo(new THREE.PlaneGeometry(0.26, 0.78));
  const figureHitGeo = trackGeo(new THREE.CylinderGeometry(0.58, 0.58, 1.85, 10));
  const stationHitGeo = trackGeo(new THREE.CylinderGeometry(0.46 * plaqueScale, 0.46 * plaqueScale, 0.72, 10));

  for (let idx = 0; idx < totalSlots; idx++) {
    const seatNum = idx + 1;
    const seatAngle = -Math.PI / 2 + (idx * Math.PI * 2) / totalSlots;
    const cosA = Math.cos(seatAngle);
    const sinA = Math.sin(seatAngle);

    const root = new THREE.Group();
    parent.add(root);

    // =========================================================================
    // A. REAL Carved French-Gothic ArmChair_01 + Sculpted Museum Council Bust
    // =========================================================================
    const chairGroup = new THREE.Group();
    chairGroup.position.set(cosA * CHAIR_RADIUS_SEATED, SANCTUM_FLOOR_Y, sinA * CHAIR_RADIUS_SEATED);
    // Orient local +Z inward directly toward table center (0, 0, 0)
    chairGroup.rotation.y = Math.atan2(-cosA, -sinA);
    root.add(chairGroup);

    const chairClone = cloneAssetWithUniqueMaterials(assets.armchair);
    chairClone.root.scale.setScalar(chairScale);
    const chairTint = new THREE.Color(CHAIR_TINT_PALETTE[idx % CHAIR_TINT_PALETTE.length]);
    const chairMaterials: THREE.MeshStandardMaterial[] = [];
    for (const m of chairClone.materials) {
      mats.push(m);
      if (m instanceof THREE.MeshStandardMaterial) {
        m.color.copy(chairTint);
        m.roughness = Math.max(m.roughness, 0.72);
        chairMaterials.push(m);
      }
    }
    chairGroup.add(chairClone.root);

    // Sculpted Classical Council Bust seated majestically inside the armchair
    const figureGroup = new THREE.Group();
    figureGroup.position.set(0, 0.56 * (chairScale / 1.32), 0.04);
    chairGroup.add(figureGroup);

    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = 0.18;
    plinth.castShadow = true;
    figureGroup.add(plinth);

    const plinthRim = new THREE.Mesh(plinthRingGeo, goldMat);
    plinthRim.rotation.x = Math.PI / 2;
    plinthRim.position.y = 0.36;
    figureGroup.add(plinthRim);

    const bustPivot = new THREE.Group();
    bustPivot.position.set(0, 0.36, 0);
    figureGroup.add(bustPivot);

    const bustClone = cloneAssetWithUniqueMaterials(assets.councilBust);
    bustClone.root.scale.setScalar(bustScale);
    const baseBustTint = new THREE.Color(BUST_PATINA_PALETTE[idx % BUST_PATINA_PALETTE.length]);
    const bustMaterials: THREE.MeshStandardMaterial[] = [];
    for (const m of bustClone.materials) {
      mats.push(m);
      if (m instanceof THREE.MeshStandardMaterial) {
        m.color.copy(baseBustTint);
        m.roughness = 0.56;
        m.metalness = 0.1;
        bustMaterials.push(m);
      }
    }
    bustPivot.add(bustClone.root);

    // Raycaster hitbox covering chair + sculpted bust
    const figureHit = new THREE.Mesh(figureHitGeo, invisibleHitMat);
    figureHit.position.set(0, 1.05, 0.04);
    figureHit.userData.seatNum = seatNum;
    chairGroup.add(figureHit);

    // =========================================================================
    // B. Personal Tabletop Place Setting: Ornate Brass Candlestick + Gold Goblet + Tarot Plaque
    // =========================================================================
    const sx = cosA * TABLE_STATION_RADIUS;
    const sz = sinA * TABLE_STATION_RADIUS;
    const tableStation = new THREE.Group();
    tableStation.position.set(sx, 0.008, sz);
    tableStation.rotation.y = Math.atan2(-cosA, -sinA);
    root.add(tableStation);

    const stationHit = new THREE.Mesh(stationHitGeo, invisibleHitMat);
    stationHit.position.y = 0.32;
    stationHit.userData.seatNum = seatNum;
    tableStation.add(stationHit);

    // Glowing tabletop status rune ring
    const runeMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xd4af63,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const runeRing = new THREE.Mesh(runeGeo, runeMat);
    runeRing.rotation.x = -Math.PI / 2;
    runeRing.position.y = 0.01;
    tableStation.add(runeRing);

    // Miniature gilded easel + tilted 3D Tarot/Enamel card plaque
    const easel = new THREE.Mesh(easelGeo, goldMat);
    easel.position.set(0, 0.024, 0);
    tableStation.add(easel);

    const plaquePivot = new THREE.Group();
    plaquePivot.position.set(0, 0.044, 0);
    tableStation.add(plaquePivot);

    const plaqueFaceMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 0.28,
        roughness: 0.34,
        metalness: 0.16,
      }),
    );
    const plaqueMesh = new THREE.Mesh(plaqueGeo, [
      goldMat,
      goldMat,
      goldMat,
      goldMat,
      plaqueFaceMat,
      backCardMat,
    ]);
    plaqueMesh.position.y = 0.275 * plaqueScale;
    plaqueMesh.castShadow = true;
    plaqueMesh.userData.seatNum = seatNum;
    plaquePivot.add(plaqueMesh);

    // REAL Ornate Scrolling Antique Brass Candlestick (brass_candleholder_01)
    const candleGroup = new THREE.Group();
    candleGroup.position.set(0.38 * plaqueScale, 0.0, 0.05);
    tableStation.add(candleGroup);

    const candleClone = cloneAssetWithUniqueMaterials(assets.candleSingle);
    candleClone.root.scale.setScalar(1.32);
    const candleBuiltInFlameMats: THREE.MeshStandardMaterial[] = [];
    for (const m of candleClone.materials) {
      mats.push(m);
      if (m instanceof THREE.MeshStandardMaterial) {
        if (m.name.toLowerCase().includes("flame")) {
          m.emissive.setHex(0xffbc68);
          m.emissiveIntensity = 0.75;
          candleBuiltInFlameMats.push(m);
        }
      }
    }
    candleGroup.add(candleClone.root);

    // Subtle animated candle flame halo perched cleanly at the candlestick wick tip
    const flameMat = trackMat(createFlameMaterial());
    flameMat.uniforms.uSeed.value = seatNum * 1.91;

    const flameMesh = new THREE.Group();
    flameMesh.position.y = 0.455;
    flameMesh.scale.setScalar(0.84);
    const fA = new THREE.Mesh(flamePlaneGeo, flameMat);
    const fB = new THREE.Mesh(flamePlaneGeo, flameMat);
    fB.rotation.y = Math.PI / 2;
    flameMesh.add(fA, fB);
    candleGroup.add(flameMesh);

    const smokeMat = trackMat(createSmokeWispMaterial());
    smokeMat.uniforms.uSeed.value = seatNum * 2.41;
    const smokeMesh = new THREE.Mesh(smokePlaneGeo, smokeMat);
    smokeMesh.position.y = 0.68;
    smokeMesh.visible = false;
    candleGroup.add(smokeMesh);

    // REAL Engraved Antique Gold Goblet (brass_goblet_01) standing to the left of the plaque (tips over on death!)
    const gobletGroup = new THREE.Group();
    gobletGroup.position.set(-0.36 * plaqueScale, 0.0, 0.08);
    tableStation.add(gobletGroup);

    const gobletClone = cloneAssetWithUniqueMaterials(assets.goblet);
    gobletClone.root.scale.setScalar(0.95);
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
      bustPivot,
      bustMaterials,
      chairMaterials,
      hitMeshes: [figureHit, stationHit, plaqueMesh],
      tableStation,
      easelMesh: easel,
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
      // Float crisp DOM nameplate cleanly right above the sculpted marble bust's crown
      badgeAnchor: new THREE.Vector3(
        cosA * CHAIR_RADIUS_SEATED,
        SANCTUM_FLOOR_Y + 1.98 * (chairScale / 1.32),
        sinA * CHAIR_RADIUS_SEATED,
      ),
      baseBustTint,
      currentChairPull: 0.34,
      targetChairPull: 0.34,
      currentLean: 0,
      targetLean: 0,
      currentHeadYaw: 0,
      targetHeadYaw: 0,
      currentGobletTip: 0,
      targetGobletTip: 0,
      currentPlaqueTilt: -0.26,
      targetPlaqueTilt: -0.26,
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
    },
  };
}
