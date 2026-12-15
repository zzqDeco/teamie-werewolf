import * as THREE from "three";
import { cloneAssetWithUniqueMaterials } from "./assetLoader";
import type { SanctumAssetTemplates } from "./assetLoader";
import {
  createBrushedBrassTextures,
  createObsidianTableTextures,
  createStainedGlassWindowTexture,
} from "./proceduralTextures";
import {
  createCountdownArcMaterial,
  createFlameMaterial,
  createGodRayMaterial,
  createMistMaterial,
  createSkyDomeMaterial,
} from "./shaders";

export const SANCTUM_FLOOR_Y = -0.86;
export const SANCTUM_TABLE_RADIUS = 2.86;

export interface GothicHallRefs {
  group: THREE.Group;
  skyMat: THREE.ShaderMaterial;
  windowGlassMat: THREE.MeshStandardMaterial;
  godRayMat: THREE.ShaderMaterial;
  chandelierGroup: THREE.Group;
  chandelierLight: THREE.PointLight;
  lanternLights: THREE.PointLight[];
  wallCandelabraFlames: THREE.ShaderMaterial[];
  daggerPivot: THREE.Group;
  astrolabeOuterRing: THREE.Mesh;
  astrolabeMidRing: THREE.Mesh;
  astrolabeInnerRing: THREE.Mesh;
  coreGroup: THREE.Group;
  coreCrystal: THREE.Mesh;
  coreHeart: THREE.Mesh;
  coreHeartMat: THREE.MeshStandardMaterial;
  coreGimbalA: THREE.Mesh;
  coreGimbalB: THREE.Mesh;
  countdownMat: THREE.ShaderMaterial;
  mistMat: THREE.ShaderMaterial;
  brassTex: ReturnType<typeof createBrushedBrassTextures>;
  dispose: () => void;
}

/**
 * Constructs a museum-grade 360° Gothic Manor Council Chamber using real CC0 photogrammetry
 * GLB assets & scanned PBR textures:
 * - Real 3D-scanned castle slate walls (wall_slates) & marble mosaic floor (floor_mosaic)
 * - 4 grand pointed-arch stained-glass cathedral windows + diagonal volumetric god-rays + starry sky dome
 * - Real multi-tier crystal & brass chandelier (Chandelier_03) swaying overhead
 * - Real wrought-iron gothic lanterns (lantern_chandelier_01) glowing along the 4 diagonal walls
 * - Real iron-bound arched castle doorway (large_castle_door), carved GothicCabinet_01 cabinets,
 *   gilded baroque ornate_mirror_01 mirrors, grand 7-arm brass candelabras, and towering veiled gothic_statue guardians
 * - Real sculpted carved mahogany round council table (round_wooden_table_01) inlaid with a delicate
 *   translucent brass astrolabe, luminous countdown dial, floating fate crystal, and a live-pivoting
 *   real engraved ornate_medieval_dagger pointing at the current aimed target!
 */
export function buildGothicCouncilHall(
  assets: SanctumAssetTemplates,
  maxAnisotropy: number,
  enableExtraLights: boolean,
): GothicHallRefs {
  const group = new THREE.Group();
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
  const addClonedAsset = (template: THREE.Object3D): THREE.Object3D => {
    const { root, materials } = cloneAssetWithUniqueMaterials(template);
    for (const m of materials) mats.push(m);
    return root;
  };

  // Procedural astrolabe inlay & stained glass tracery
  const tableInlayTex = createObsidianTableTextures(maxAnisotropy);
  const brassTex = createBrushedBrassTextures(Math.min(4, maxAnisotropy));
  const windowTex = createStainedGlassWindowTexture();

  // Real 3D-scanned photogrammetry masonry walls & mosaic floor materials (clean, velvety architectural stone)
  const stoneWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c5a6c,
      map: assets.wallSlates.map,
      normalMap: assets.wallSlates.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: assets.wallSlates.armMap,
      aoMap: assets.wallSlates.armMap,
      aoMapIntensity: 0.78,
      roughness: 0.96,
      metalness: 0.02,
    }),
  );

  const darkStoneTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x343242,
      map: assets.wallSlates.map,
      normalMap: assets.wallSlates.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: assets.wallSlates.armMap,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x626072,
      map: assets.floorMosaic.map,
      normalMap: assets.floorMosaic.normalMap,
      normalScale: new THREE.Vector2(0.52, 0.52),
      roughnessMap: assets.floorMosaic.armMap,
      aoMap: assets.floorMosaic.armMap,
      aoMapIntensity: 0.72,
      roughness: 0.82,
      metalness: 0.05,
    }),
  );

  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9b364,
      metalness: 0.92,
      roughness: 0.25,
      roughnessMap: brassTex.roughnessMap,
      bumpMap: brassTex.bumpMap,
      bumpScale: 0.008,
    }),
  );

  const antiqueBrassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa6813a,
      metalness: 0.88,
      roughness: 0.34,
      roughnessMap: brassTex.roughnessMap,
    }),
  );

  // =========================================================================
  // 1. Exterior Starry Moonlit / Dawn Sky Dome
  // =========================================================================
  const skyMat = trackMat(createSkyDomeMaterial());
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(28, 32, 20)), skyMat);
  group.add(skyDome);

  // =========================================================================
  // 2. Scanned Marble-Mosaic Palace Floor & Subtle Recessed Brass Floor Ring
  // =========================================================================
  const floorGeo = trackGeo(new THREE.CircleGeometry(13.2, 64));
  floorGeo.setAttribute("uv2", floorGeo.attributes.uv);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = SANCTUM_FLOOR_Y;
  floor.receiveShadow = true;
  group.add(floor);

  const floorRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(4.65, 0.022, 10, 96)),
    antiqueBrassMat,
  );
  floorRing.rotation.x = Math.PI / 2;
  floorRing.position.y = SANCTUM_FLOOR_Y + 0.012;
  group.add(floorRing);

  // =========================================================================
  // 3. Octagonal Scanned-Stone Chamber, Stained-Glass Windows & Real GLB Architecture
  // =========================================================================
  const hallRadius = 10.6;
  const wallHeight = 9.0;
  const sideWidth = 2 * hallRadius * Math.tan(Math.PI / 8) + 0.3;

  const windowGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: windowTex,
      emissiveMap: windowTex,
      emissive: new THREE.Color(0x9fb2ff),
      emissiveIntensity: 1.05,
      transparent: true,
      roughness: 0.22,
      metalness: 0.12,
    }),
  );

  const godRayMat = trackMat(createGodRayMaterial());
  const godRayGeo = trackGeo(new THREE.PlaneGeometry(2.75, 7.2));
  const solidWallGeo = trackGeo(new THREE.PlaneGeometry(sideWidth, wallHeight));
  solidWallGeo.setAttribute("uv2", solidWallGeo.attributes.uv);
  const windowFrameSideGeo = trackGeo(new THREE.BoxGeometry(2.75, wallHeight, 0.44));
  const windowSillGeo = trackGeo(new THREE.BoxGeometry(3.8, 1.55, 0.48));
  const windowTopGeo = trackGeo(new THREE.BoxGeometry(3.8, 1.65, 0.48));
  const windowPaneGeo = trackGeo(new THREE.PlaneGeometry(3.55, 5.95));
  const pierGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.46, wallHeight, 8));
  const pierCapGeo = trackGeo(new THREE.CylinderGeometry(0.58, 0.38, 0.42, 8));
  const flamePlaneGeo = trackGeo(new THREE.PlaneGeometry(0.16, 0.28));

  const lanternLights: THREE.PointLight[] = [];
  const wallCandelabraFlames: THREE.ShaderMaterial[] = [];

  for (let i = 0; i < 8; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 4;
    const bayGroup = new THREE.Group();
    bayGroup.position.set(
      Math.cos(angle) * hallRadius,
      SANCTUM_FLOOR_Y,
      Math.sin(angle) * hallRadius,
    );
    bayGroup.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));
    group.add(bayGroup);

    const isWindowBay = i % 2 === 0;
    if (isWindowBay) {
      // Stained-glass cathedral window framed in real scanned castle slate masonry
      const leftJamb = new THREE.Mesh(windowFrameSideGeo, stoneWallMat);
      leftJamb.position.set(-3.04, wallHeight / 2, 0);
      bayGroup.add(leftJamb);

      const rightJamb = new THREE.Mesh(windowFrameSideGeo, stoneWallMat);
      rightJamb.position.set(3.04, wallHeight / 2, 0);
      bayGroup.add(rightJamb);

      const sill = new THREE.Mesh(windowSillGeo, stoneWallMat);
      sill.position.set(0, 0.77, 0);
      bayGroup.add(sill);

      const lintel = new THREE.Mesh(windowTopGeo, stoneWallMat);
      lintel.position.set(0, wallHeight - 0.82, 0);
      bayGroup.add(lintel);

      const glass = new THREE.Mesh(windowPaneGeo, windowGlassMat);
      glass.position.set(0, 4.45, -0.04);
      bayGroup.add(glass);

      // Diagonal Volumetric God-Ray pouring from stained glass toward the council table
      const rayA = new THREE.Mesh(godRayGeo, godRayMat);
      rayA.position.set(0, 3.45, 3.5);
      rayA.rotation.x = 0.66;
      bayGroup.add(rayA);

      // On the north & south main window bays, place monumental veiled Gothic Guardian Statues flanking the arch!
      if (i === 0 || i === 4) {
        for (const side of [-1, 1]) {
          const statue = addClonedAsset(assets.gothicStatue);
          statue.traverse((obj) => {
            if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
              obj.material.roughness = Math.max(obj.material.roughness, 0.68);
              obj.material.metalness = Math.min(obj.material.metalness, 0.12);
            }
          });
          statue.scale.setScalar(1.38);
          statue.position.set(side * 2.55, 0.0, 1.15);
          statue.rotation.y = -side * 0.25;
          bayGroup.add(statue);
        }
      }
    } else {
      // Solid scanned castle slate wall adorned with REAL high-poly gothic furniture & hanging wrought-iron lanterns!
      const wall = new THREE.Mesh(solidWallGeo, stoneWallMat);
      wall.position.set(0, wallHeight / 2, 0);
      wall.receiveShadow = true;
      bayGroup.add(wall);

      if (i === 1) {
        // Massive arched iron-bound medieval castle doorway (large_castle_door.glb)
        const door = addClonedAsset(assets.castleDoor);
        door.scale.setScalar(1.52);
        door.position.set(0, 0, 0.16);
        bayGroup.add(door);
      } else {
        // Real carved GothicCabinet_01 + Ornate Baroque Mirror above + Grand 7-arm Brass Candelabra flanking!
        const cabinet = addClonedAsset(assets.gothicCabinet);
        cabinet.scale.setScalar(1.18);
        cabinet.position.set(0, 0, 0.72);
        bayGroup.add(cabinet);

        const mirror = addClonedAsset(assets.ornateMirror);
        mirror.scale.setScalar(2.35);
        mirror.position.set(0, 3.18, 0.12);
        bayGroup.add(mirror);

        // Grand 7-arm baroque brass candelabra standing beside the gothic cabinet
        const grandCandle = addClonedAsset(assets.candleGrand);
        grandCandle.scale.setScalar(1.75);
        grandCandle.position.set(1.82, 0, 1.25);
        bayGroup.add(grandCandle);

        const fMat = trackMat(createFlameMaterial());
        fMat.uniforms.uSeed.value = 30 + i * 2.7;
        fMat.uniforms.uIntensity.value = 0.85;
        wallCandelabraFlames.push(fMat);

        const fA = new THREE.Mesh(flamePlaneGeo, fMat);
        fA.position.set(1.82, 1.48, 1.25);
        const fB = new THREE.Mesh(flamePlaneGeo, fMat);
        fB.position.set(1.82, 1.48, 1.25);
        fB.rotation.y = Math.PI / 2;
        bayGroup.add(fA, fB);
      }

      // Real Hanging Wrought-Iron Gothic Lantern (lantern_chandelier_01.glb) suspended in front of each diagonal bay!
      const lantern = addClonedAsset(assets.gothicLantern);
      lantern.scale.setScalar(1.32);
      lantern.position.set(0, 5.75, 2.05);
      bayGroup.add(lantern);

      // Warm softly lit glass core inside the wrought-iron gothic lantern (calibrated below bloom blow-out)
      const bulbMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffd796,
          emissive: 0xffbe66,
          emissiveIntensity: 0.78,
          roughness: 0.35,
          metalness: 0.05,
        }),
      );
      const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.1, 10, 10)), bulbMat);
      bulb.position.set(0, 4.72, 2.05);
      bayGroup.add(bulb);

      if (enableExtraLights) {
        const lLight = new THREE.PointLight(0xffbf75, 1.35, 10.5, 1.5);
        lLight.position.set(0, 4.35, 2.48);
        bayGroup.add(lLight);
        lanternLights.push(lLight);
      }
    }

    // Corner Stone Pier & Ribbed Vault Arch curving up to the cathedral roof boss
    const cornerAngle = angle + Math.PI / 8;
    const pierR = hallRadius + 0.15;
    const px = Math.cos(cornerAngle) * pierR;
    const pz = Math.sin(cornerAngle) * pierR;

    const pier = new THREE.Mesh(pierGeo, darkStoneTrimMat);
    pier.position.set(px, SANCTUM_FLOOR_Y + wallHeight / 2, pz);
    group.add(pier);

    const cap = new THREE.Mesh(pierCapGeo, darkStoneTrimMat);
    cap.position.set(px, SANCTUM_FLOOR_Y + wallHeight - 1.1, pz);
    group.add(cap);

    const ribCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(px * 0.96, SANCTUM_FLOOR_Y + wallHeight - 1.1, pz * 0.96),
      new THREE.Vector3(px * 0.45, SANCTUM_FLOOR_Y + wallHeight + 0.65, pz * 0.45),
      new THREE.Vector3(0, SANCTUM_FLOOR_Y + wallHeight + 0.45, 0),
    );
    const rib = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(ribCurve, 16, 0.16, 6, false)),
      darkStoneTrimMat,
    );
    group.add(rib);
  }

  // Vaulted Stone Ceiling Cap
  const ceilingCap = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(12.2, 2.5, 8, 1, true)),
    darkStoneTrimMat,
  );
  ceilingCap.rotation.y = Math.PI / 8;
  ceilingCap.position.y = SANCTUM_FLOOR_Y + wallHeight - 0.1;
  ceilingCap.material.side = THREE.BackSide;
  group.add(ceilingCap);

  // =========================================================================
  // 4. REAL Multi-Tier Crystal & Brass Gothic Chandelier (Chandelier_03.glb)
  // =========================================================================
  const chandelierGroup = new THREE.Group();
  chandelierGroup.position.set(0, 7.15, 0);
  group.add(chandelierGroup);

  const chandelierModel = addClonedAsset(assets.chandelier);
  chandelierModel.scale.set(3.75, 3.65, 3.75);
  chandelierModel.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material) {
      const std = obj.material as THREE.MeshStandardMaterial;
      if (std.emissive && std.name.toLowerCase().includes("bulb")) {
        std.emissive.setHex(0xffd28a);
        std.emissiveIntensity = 0.78;
      }
    }
  });
  chandelierGroup.add(chandelierModel);

  // Mount the primary chandelier light cleanly beneath the crystal tiers on the static room root
  // so illumination stays rock-steady with zero crystal over-exposure or specular wobble.
  const chandelierLight = new THREE.PointLight(0xffd79b, 2.35, 16.5, 1.25);
  chandelierLight.position.set(0, 3.35, 0);
  group.add(chandelierLight);

  // =========================================================================
  // 5. REAL Carved Antique Mahogany Round Council Table (round_wooden_table_01.glb)
  // =========================================================================
  const realTable = addClonedAsset(assets.roundTable);
  realTable.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
      obj.material.roughness = Math.max(obj.material.roughness, 0.72);
      obj.material.envMapIntensity = 0.7;
    }
  });
  // Native radius 0.70m, height 1.004m -> scale to R=2.86m, H=0.86m so tabletop sits FLUSH at y = 0.0!
  realTable.scale.set(SANCTUM_TABLE_RADIUS / 0.7, Math.abs(SANCTUM_FLOOR_Y) / 1.004, SANCTUM_TABLE_RADIUS / 0.7);
  realTable.position.set(0, SANCTUM_FLOOR_Y, 0);
  group.add(realTable);

  // Delicate engraved obsidian & antique-gold astrolabe inlay disc resting flush on the mahogany surface
  // Satin honed finish (no glossy clearcoat mirror blobs catching point-light glare)
  const inlayMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tableInlayTex.map,
      roughnessMap: tableInlayTex.roughnessMap,
      bumpMap: tableInlayTex.bumpMap,
      bumpScale: 0.008,
      roughness: 0.88,
      metalness: 0.08,
      transparent: true,
      opacity: 0.72,
    }),
  );
  const inlayDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(2.58, 96)), inlayMat);
  inlayDisc.rotation.x = -Math.PI / 2;
  inlayDisc.position.y = 0.008;
  inlayDisc.receiveShadow = true;
  group.add(inlayDisc);

  // Machined antique brass concentric astrolabe rings inlaid gently above the table
  const astrolabeOuterRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(2.58, 0.014, 10, 96)),
    antiqueBrassMat,
  );
  astrolabeOuterRing.rotation.x = Math.PI / 2;
  astrolabeOuterRing.position.y = 0.014;
  group.add(astrolabeOuterRing);

  const astrolabeMidRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.48, 0.012, 10, 84)),
    brassMat,
  );
  astrolabeMidRing.rotation.x = Math.PI / 2;
  astrolabeMidRing.position.y = 0.016;
  group.add(astrolabeMidRing);

  const astrolabeInnerRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.96, 0.016, 12, 72)),
    brassMat,
  );
  astrolabeInnerRing.rotation.x = Math.PI / 2;
  astrolabeInnerRing.position.y = 0.018;
  group.add(astrolabeInnerRing);

  // =========================================================================
  // 6. Central Fate Relic, Countdown Ring & Live-Pivoting REAL Medieval Dagger
  // =========================================================================
  const countdownMat = trackMat(createCountdownArcMaterial());
  const dialPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.72, 1.72)), countdownMat);
  dialPlane.rotation.x = -Math.PI / 2;
  dialPlane.position.y = 0.024;
  group.add(dialPlane);

  // REAL Ornate Medieval Dagger resting on the table & rotating to point toward aimed targets!
  const daggerPivot = new THREE.Group();
  daggerPivot.position.set(0, 0.036, 0);
  group.add(daggerPivot);

  const daggerModel = addClonedAsset(assets.medievalDagger);
  daggerModel.scale.setScalar(2.35);
  daggerModel.rotation.x = Math.PI / 2; // Lay flat on table with blade pointing along +Z
  daggerModel.position.set(0, 0, 0.85);
  daggerPivot.add(daggerModel);

  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 0.44, 0);
  coreGroup.scale.setScalar(0.76);
  group.add(coreGroup);

  const crystalMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e1a2e,
      roughness: 0.12,
      metalness: 0.14,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.68,
      reflectivity: 0.88,
    }),
  );
  const coreCrystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.28, 0)), crystalMat);
  coreCrystal.scale.set(0.9, 1.28, 0.9);
  coreGroup.add(coreCrystal);

  const coreHeartMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf6d487,
      emissive: 0xf0c975,
      emissiveIntensity: 1.12,
      roughness: 0.24,
      metalness: 0.4,
    }),
  );
  const coreHeart = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.14, 1)), coreHeartMat);
  coreGroup.add(coreHeart);

  const gimbalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6c373,
      metalness: 0.94,
      roughness: 0.2,
      emissive: 0x473310,
      emissiveIntensity: 0.3,
    }),
  );

  const coreGimbalA = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.46, 0.014, 12, 64)), gimbalMat);
  coreGimbalA.rotation.x = Math.PI * 0.36;
  coreGroup.add(coreGimbalA);

  const coreGimbalB = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.56, 0.011, 12, 64)), gimbalMat);
  coreGimbalB.rotation.y = Math.PI * 0.25;
  coreGimbalB.rotation.x = -Math.PI * 0.28;
  coreGroup.add(coreGimbalB);

  // Drifting Low-Altitude Floor Mist swirling softly around the council table legs
  const mistMat = trackMat(createMistMaterial());
  const mistPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(16.5, 16.5)), mistMat);
  mistPlane.rotation.x = -Math.PI / 2;
  mistPlane.position.y = SANCTUM_FLOOR_Y + 0.22;
  group.add(mistPlane);

  return {
    group,
    skyMat,
    windowGlassMat,
    godRayMat,
    chandelierGroup,
    chandelierLight,
    lanternLights,
    wallCandelabraFlames,
    daggerPivot,
    astrolabeOuterRing,
    astrolabeMidRing,
    astrolabeInnerRing,
    coreGroup,
    coreCrystal,
    coreHeart,
    coreHeartMat,
    coreGimbalA,
    coreGimbalB,
    countdownMat,
    mistMat,
    brassTex,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      tableInlayTex.dispose();
      brassTex.dispose();
      windowTex.dispose();
    },
  };
}
