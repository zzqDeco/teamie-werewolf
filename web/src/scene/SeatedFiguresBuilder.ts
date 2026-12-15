import * as THREE from "three";
import type { ProceduralTextureSet } from "./proceduralTextures";
import { createFlameMaterial, createSmokeWispMaterial } from "./shaders";

export interface SeatedPlayerRig {
  seatNum: number;
  seatAngle: number;
  root: THREE.Group;
  chairGroup: THREE.Group;
  figureGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  eyeLeftMat: THREE.MeshBasicMaterial;
  eyeRightMat: THREE.MeshBasicMaterial;
  cloakMat: THREE.MeshStandardMaterial;
  hitMeshes: THREE.Object3D[];
  tableStation: THREE.Group;
  plaquePivot: THREE.Group;
  plaqueFaceMat: THREE.MeshStandardMaterial;
  runeRing: THREE.Mesh;
  runeMat: THREE.MeshBasicMaterial;
  candleGroup: THREE.Group;
  candleWax: THREE.Mesh;
  flameMesh: THREE.Group;
  flameMat: THREE.ShaderMaterial;
  smokeMesh: THREE.Mesh;
  smokeMat: THREE.ShaderMaterial;
  seatWorldPos: THREE.Vector3; // Table-edge station position (for aiming arc & speaker spotlight)
  chairWorldPos: THREE.Vector3; // Seated chair position (for Seated POV camera anchor!)
  badgeAnchor: THREE.Vector3; // Floating nameplate anchor cleanly above the hooded figure / chair
  currentChairPull: number;
  targetChairPull: number;
  currentLean: number;
  targetLean: number;
  currentHeadYaw: number;
  targetHeadYaw: number;
  currentPlaqueTilt: number;
  targetPlaqueTilt: number;
  currentFlameIntensity: number;
  targetFlameIntensity: number;
  currentSmokeOpacity: number;
  targetSmokeOpacity: number;
  textureKey: string;
  interactive: boolean;
}

const CLOAK_PALETTE = [
  0x48263b, // Velvet Oxblood Plum
  0x2b365c, // Midnight Royal Cobalt
  0x234742, // Deep Pine Emerald
  0x542832, // Antique Burgundy
  0x363159, // Twilight Indigo
  0x4e3729, // Burnished Umber Bronze
  0x2e4154, // Slate Sapphire
  0x4a2a47, // Imperial Mulberry
  0x3f3c30, // Obsidian Olive
];

const FLOOR_Y = -0.82;
const TABLE_STATION_RADIUS = 2.28;
const CHAIR_RADIUS_SEATED = 3.55;

export interface SeatsBuildResult {
  rigs: Map<number, SeatedPlayerRig>;
  dispose: () => void;
}

/**
 * Builds 6 or 9 complete Gothic Council Seat Stations around the roundtable:
 * - Carved high-back walnut gothic chair with velvet cushion & brass crest finial
 * - Stylized draped hooded council figure (animated breathing, speaker gaze-tracking, leaning)
 * - Personal tabletop ritual candlestick (real flickering flame when alive, curling smoke wisp when dead)
 * - Tilted 3D Tarot/Enamel tabletop easel plaque & glowing surface rune ring
 */
export function buildSeatedCouncilRigs(
  parent: THREE.Group,
  totalSlots: number,
  walnutTex: ProceduralTextureSet,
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
  const chairScale = isNine ? 0.86 : 1.0;
  const plaqueScale = isNine ? 0.84 : 1.0;

  // Shared materials
  const walnutMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: walnutTex.map,
      roughnessMap: walnutTex.roughnessMap,
      bumpMap: walnutTex.bumpMap,
      bumpScale: 0.015,
      roughness: 0.62,
      metalness: 0.12,
    }),
  );
  const velvetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b131e,
      roughness: 0.88,
      metalness: 0.06,
    }),
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9b364,
      metalness: 0.92,
      roughness: 0.24,
      roughnessMap: brassTex.roughnessMap,
    }),
  );
  const maskMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b3342,
      roughness: 0.28,
      metalness: 0.65,
      emissive: 0x1a1520,
      emissiveIntensity: 0.35,
    }),
  );
  const shadowInnerMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x050408,
    }),
  );
  const backCardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: backCardTex,
      roughness: 0.42,
      metalness: 0.26,
    }),
  );
  const waxMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1e5cc,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );
  const invisibleHitMat = trackMat(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );

  // Shared Chair Geometries
  const seatBaseGeo = trackGeo(new THREE.BoxGeometry(0.76 * chairScale, 0.1, 0.72 * chairScale));
  const cushionGeo = trackGeo(new THREE.BoxGeometry(0.68 * chairScale, 0.08, 0.64 * chairScale));
  const chairLegGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.032, 0.54, 8));
  const backPostGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.046, 1.72 * chairScale, 8));
  const backPanelGeo = trackGeo(new THREE.BoxGeometry(0.66 * chairScale, 1.12 * chairScale, 0.07));
  const backCrownGeo = trackGeo(new THREE.ConeGeometry(0.36 * chairScale, 0.42 * chairScale, 4));
  const armrestGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.06, 0.66 * chairScale));
  const finialGeo = trackGeo(new THREE.OctahedronGeometry(0.068 * chairScale, 0));

  // Shared Stylized Cloaked Figure Geometries
  const cloakTorsoGeo = trackGeo(
    new THREE.CylinderGeometry(0.24 * chairScale, 0.44 * chairScale, 0.88 * chairScale, 14),
  );
  const mantleGeo = trackGeo(
    new THREE.CylinderGeometry(0.29 * chairScale, 0.44 * chairScale, 0.28 * chairScale, 14),
  );
  const claspGeo = trackGeo(new THREE.OctahedronGeometry(0.055 * chairScale, 0));
  const headSphereGeo = trackGeo(new THREE.SphereGeometry(0.16 * chairScale, 14, 12));
  const hoodOuterGeo = trackGeo(
    new THREE.SphereGeometry(0.23 * chairScale, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.72),
  );
  const hoodTipGeo = trackGeo(new THREE.ConeGeometry(0.18 * chairScale, 0.34 * chairScale, 10));
  const maskVisorGeo = trackGeo(
    new THREE.SphereGeometry(0.168 * chairScale, 12, 10, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.25, Math.PI * 0.42),
  );
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.026 * chairScale, 8, 8));
  const collarTrimGeo = trackGeo(new THREE.TorusGeometry(0.28 * chairScale, 0.018 * chairScale, 8, 16));
  const forearmGeo = trackGeo(new THREE.CylinderGeometry(0.052 * chairScale, 0.062 * chairScale, 0.5 * chairScale, 8));

  // Shared Tabletop Station Geometries (slightly lower compact easel so seated figures stay clear!)
  const plaqueGeo = trackGeo(new THREE.BoxGeometry(0.42 * plaqueScale, 0.54 * plaqueScale, 0.036));
  const easelGeo = trackGeo(new THREE.BoxGeometry(0.34 * plaqueScale, 0.06, 0.18 * plaqueScale));
  const runeGeo = trackGeo(new THREE.RingGeometry(0.36 * plaqueScale, 0.44 * plaqueScale, 32));
  const saucerGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.08, 0.028, 14));
  const waxGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.056, 0.24, 12));
  const flamePlaneGeo = trackGeo(new THREE.PlaneGeometry(0.14, 0.24));
  const smokePlaneGeo = trackGeo(new THREE.PlaneGeometry(0.26, 0.78));
  const figureHitGeo = trackGeo(new THREE.CylinderGeometry(0.55 * chairScale, 0.55 * chairScale, 1.85, 10));
  const stationHitGeo = trackGeo(new THREE.CylinderGeometry(0.46 * plaqueScale, 0.46 * plaqueScale, 0.75, 10));

  for (let idx = 0; idx < totalSlots; idx++) {
    const seatNum = idx + 1;
    // Seat 1 at 12 o'clock (-Z), proceeding clockwise (+X -> +Z -> -X)
    const seatAngle = -Math.PI / 2 + (idx * Math.PI * 2) / totalSlots;
    const cosA = Math.cos(seatAngle);
    const sinA = Math.sin(seatAngle);

    const root = new THREE.Group();
    parent.add(root);

    // =========================================================================
    // A. Carved High-Back Gothic Chair + Sculpted Cloaked Figure (Faces Center)
    // =========================================================================
    const chairGroup = new THREE.Group();
    chairGroup.position.set(cosA * CHAIR_RADIUS_SEATED, FLOOR_Y, sinA * CHAIR_RADIUS_SEATED);
    // Orient local +Z inward directly toward (0, 0, 0)
    chairGroup.rotation.y = Math.atan2(-cosA, -sinA);
    root.add(chairGroup);

    // Chair seat & crimson velvet cushion (seated height y = 0.54 above floor)
    const seatWood = new THREE.Mesh(seatBaseGeo, walnutMat);
    seatWood.position.y = 0.52;
    seatWood.castShadow = true;
    seatWood.receiveShadow = true;
    chairGroup.add(seatWood);

    const cushion = new THREE.Mesh(cushionGeo, velvetMat);
    cushion.position.y = 0.59;
    chairGroup.add(cushion);

    // 4 turned legs
    const legOffsets: Array<[number, number]> = [
      [-0.31 * chairScale, -0.28 * chairScale],
      [0.31 * chairScale, -0.28 * chairScale],
      [-0.31 * chairScale, 0.28 * chairScale],
      [0.31 * chairScale, 0.28 * chairScale],
    ];
    for (const [lx, lz] of legOffsets) {
      const leg = new THREE.Mesh(chairLegGeo, walnutMat);
      leg.position.set(lx, 0.27, lz);
      chairGroup.add(leg);
    }

    // Tall gothic pointed-arch backrest (at local -Z, behind the seated figure)
    const leftPost = new THREE.Mesh(backPostGeo, walnutMat);
    leftPost.position.set(-0.34 * chairScale, 0.86 * chairScale, -0.32 * chairScale);
    chairGroup.add(leftPost);

    const rightPost = new THREE.Mesh(backPostGeo, walnutMat);
    rightPost.position.set(0.34 * chairScale, 0.86 * chairScale, -0.32 * chairScale);
    chairGroup.add(rightPost);

    const backPanel = new THREE.Mesh(backPanelGeo, walnutMat);
    backPanel.position.set(0, 1.12 * chairScale, -0.32 * chairScale);
    backPanel.castShadow = true;
    chairGroup.add(backPanel);

    const backVelvet = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.5 * chairScale, 0.96 * chairScale, 0.085)),
      velvetMat,
    );
    backVelvet.position.set(0, 1.12 * chairScale, -0.31 * chairScale);
    chairGroup.add(backVelvet);

    const crown = new THREE.Mesh(backCrownGeo, walnutMat);
    crown.position.set(0, 1.84 * chairScale, -0.32 * chairScale);
    crown.rotation.y = Math.PI / 4;
    chairGroup.add(crown);

    const crestFinial = new THREE.Mesh(finialGeo, goldMat);
    crestFinial.position.set(0, 2.04 * chairScale, -0.32 * chairScale);
    chairGroup.add(crestFinial);

    const leftArm = new THREE.Mesh(armrestGeo, walnutMat);
    leftArm.position.set(-0.35 * chairScale, 0.8, 0);
    chairGroup.add(leftArm);

    const rightArm = new THREE.Mesh(armrestGeo, walnutMat);
    rightArm.position.set(0.35 * chairScale, 0.8, 0);
    chairGroup.add(rightArm);

    // Sculpted Hooded Cloaked Figure sitting in the chair
    const figureGroup = new THREE.Group();
    figureGroup.position.set(0, 0.62, 0.04);
    chairGroup.add(figureGroup);

    const cloakMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: CLOAK_PALETTE[idx % CLOAK_PALETTE.length],
        roughness: 0.82,
        metalness: 0.08,
      }),
    );

    const torsoGroup = new THREE.Group();
    figureGroup.add(torsoGroup);

    const cloakBody = new THREE.Mesh(cloakTorsoGeo, cloakMat);
    cloakBody.position.y = 0.42 * chairScale;
    cloakBody.castShadow = true;
    torsoGroup.add(cloakBody);

    const mantle = new THREE.Mesh(mantleGeo, cloakMat);
    mantle.position.y = 0.72 * chairScale;
    mantle.castShadow = true;
    torsoGroup.add(mantle);

    // Antique gold cloak clasp & shoulder embroidery collar trim
    const clasp = new THREE.Mesh(claspGeo, goldMat);
    clasp.position.set(0, 0.76 * chairScale, 0.28 * chairScale);
    torsoGroup.add(clasp);

    const collarTrim = new THREE.Mesh(collarTrimGeo, goldMat);
    collarTrim.rotation.x = Math.PI / 2;
    collarTrim.position.y = 0.85 * chairScale;
    torsoGroup.add(collarTrim);

    // Cloaked forearms resting gently forward toward the council table
    const leftArmMesh = new THREE.Mesh(forearmGeo, cloakMat);
    leftArmMesh.position.set(-0.26 * chairScale, 0.34 * chairScale, 0.34 * chairScale);
    leftArmMesh.rotation.x = Math.PI * 0.44;
    leftArmMesh.rotation.z = -0.18;
    torsoGroup.add(leftArmMesh);

    const rightArmMesh = new THREE.Mesh(forearmGeo, cloakMat);
    rightArmMesh.position.set(0.26 * chairScale, 0.34 * chairScale, 0.34 * chairScale);
    rightArmMesh.rotation.x = Math.PI * 0.44;
    rightArmMesh.rotation.z = 0.18;
    torsoGroup.add(rightArmMesh);

    // Articulated Head & Pointed Velvet Cowl Hood (rotates to watch active speakers!)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.94 * chairScale, 0.02);
    torsoGroup.add(headGroup);

    // Shadowy inner hood cavity
    const innerHead = new THREE.Mesh(headSphereGeo, shadowInnerMat);
    headGroup.add(innerHead);

    // Outer sculpted cowl hood & pointed back drape
    const hoodOuter = new THREE.Mesh(hoodOuterGeo, cloakMat);
    hoodOuter.position.set(0, 0.03 * chairScale, -0.02);
    hoodOuter.rotation.x = -0.34;
    hoodOuter.castShadow = true;
    headGroup.add(hoodOuter);

    const hoodTip = new THREE.Mesh(hoodTipGeo, cloakMat);
    hoodTip.position.set(0, 0.08 * chairScale, -0.22 * chairScale);
    hoodTip.rotation.x = -Math.PI * 0.62;
    headGroup.add(hoodTip);

    // Enigmatic gilded-obsidian Venetian council mask face-plate
    const visor = new THREE.Mesh(maskVisorGeo, maskMat);
    visor.rotation.y = Math.PI / 2;
    headGroup.add(visor);

    // Twin luminous arcane eyes peering cleanly from beneath the cowl
    const eyeLeftMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe49c }));
    const eyeRightMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe49c }));
    const eyeL = new THREE.Mesh(eyeGeo, eyeLeftMat);
    eyeL.position.set(-0.056 * chairScale, 0.015 * chairScale, 0.172 * chairScale);
    const eyeR = new THREE.Mesh(eyeGeo, eyeRightMat);
    eyeR.position.set(0.056 * chairScale, 0.015 * chairScale, 0.172 * chairScale);
    headGroup.add(eyeL, eyeR);

    // Generous raycaster hit cylinder covering the seated chair + figure
    const figureHit = new THREE.Mesh(figureHitGeo, invisibleHitMat);
    figureHit.position.set(0, 1.05, 0.04);
    figureHit.userData.seatNum = seatNum;
    chairGroup.add(figureHit);

    // =========================================================================
    // B. Personal Tabletop Station (Candlestick + Tilted Tarot Plaque + Rune Ring)
    // =========================================================================
    const sx = cosA * TABLE_STATION_RADIUS;
    const sz = sinA * TABLE_STATION_RADIUS;
    const tableStation = new THREE.Group();
    tableStation.position.set(sx, 0.01, sz);
    tableStation.rotation.y = Math.atan2(-cosA, -sinA);
    root.add(tableStation);

    const stationHit = new THREE.Mesh(stationHitGeo, invisibleHitMat);
    stationHit.position.y = 0.35;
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
    runeRing.position.y = 0.012;
    tableStation.add(runeRing);

    // Miniature brass easel + tilted 3D Tarot/Enamel card plaque facing across the table
    const easel = new THREE.Mesh(easelGeo, goldMat);
    easel.position.set(0, 0.03, 0);
    tableStation.add(easel);

    const plaquePivot = new THREE.Group();
    plaquePivot.position.set(0, 0.05, 0);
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
    plaqueMesh.position.y = 0.28 * plaqueScale;
    plaqueMesh.castShadow = true;
    plaqueMesh.userData.seatNum = seatNum;
    plaquePivot.add(plaqueMesh);

    // Personal Brass Ritual Candlestick + Flickering Flame + Extinguished Smoke Wisp
    const candleGroup = new THREE.Group();
    candleGroup.position.set(0.39 * plaqueScale, 0.0, 0.08);
    tableStation.add(candleGroup);

    const saucer = new THREE.Mesh(saucerGeo, goldMat);
    saucer.position.y = 0.014;
    candleGroup.add(saucer);

    const candleWax = new THREE.Mesh(waxGeo, waxMat);
    candleWax.position.y = 0.14;
    candleWax.castShadow = true;
    candleGroup.add(candleWax);

    const flameMat = trackMat(createFlameMaterial());
    flameMat.uniforms.uSeed.value = seatNum * 1.91;

    const flameMesh = new THREE.Group();
    flameMesh.position.y = 0.34;
    const fA = new THREE.Mesh(flamePlaneGeo, flameMat);
    const fB = new THREE.Mesh(flamePlaneGeo, flameMat);
    fB.rotation.y = Math.PI / 2;
    flameMesh.add(fA, fB);
    candleGroup.add(flameMesh);

    const smokeMat = trackMat(createSmokeWispMaterial());
    smokeMat.uniforms.uSeed.value = seatNum * 2.41;
    const smokeMesh = new THREE.Mesh(smokePlaneGeo, smokeMat);
    smokeMesh.position.y = 0.56;
    smokeMesh.visible = false;
    candleGroup.add(smokeMesh);

    const chairWorldPos = new THREE.Vector3(
      cosA * CHAIR_RADIUS_SEATED,
      FLOOR_Y,
      sinA * CHAIR_RADIUS_SEATED,
    );

    rigs.set(seatNum, {
      seatNum,
      seatAngle,
      root,
      chairGroup,
      figureGroup,
      torsoGroup,
      headGroup,
      eyeLeftMat,
      eyeRightMat,
      cloakMat,
      hitMeshes: [figureHit, stationHit, plaqueMesh],
      tableStation,
      plaquePivot,
      plaqueFaceMat,
      runeRing,
      runeMat,
      candleGroup,
      candleWax,
      flameMesh,
      flameMat,
      smokeMesh,
      smokeMat,
      seatWorldPos: new THREE.Vector3(sx, 0.02, sz),
      chairWorldPos,
      // Nameplate floats cleanly above the seated hooded figure's cowl
      badgeAnchor: new THREE.Vector3(
        cosA * CHAIR_RADIUS_SEATED,
        FLOOR_Y + 2.08 * chairScale,
        sinA * CHAIR_RADIUS_SEATED,
      ),
      currentChairPull: 0.34,
      targetChairPull: 0.34,
      currentLean: 0,
      targetLean: 0,
      currentHeadYaw: 0,
      targetHeadYaw: 0,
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
