import * as THREE from "three";
import { cloneAssetWithUniqueMaterials } from "./assetLoader";
import type { SanctumAssetTemplates } from "./assetLoader";
import {
  createBrushedBrassTextures,
  createContactShadowTexture,
  createGoldAstrolabeOverlayTexture,
  createGothicCarpetTexture,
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
  compassNeedle: THREE.Object3D | null;
  astrolabeOuterRing: THREE.Mesh;
  astrolabeMidRing: THREE.Mesh;
  astrolabeInnerRing: THREE.Mesh;
  countdownMat: THREE.ShaderMaterial;
  mistMat: THREE.ShaderMaterial;
  brassTex: ReturnType<typeof createBrushedBrassTextures>;
  contactShadowTex: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Constructs a cinema-grade 360° Gothic Manor Council Chamber using real CC0 photogrammetry
 * GLB assets & scanned PBR textures:
 * - Real 3D-scanned castle slate walls (wall_slates) with carved stone wainscoting baseboards
 *   & multi-tier pier plinths + scanned marble-mosaic floor framed by a deep oxblood-crimson & gold
 *   woven Gothic circular tapestry rug + grounded contact shadows under all furniture & statues
 * - 4 deep recessed 3D Gothic pointed-arch cathedral windows with sculpted 3D stone mullions,
 *   transoms, rose tracery, and subtle volumetric moon/dawn shafts
 * - Real multi-tier crystal & brass chandelier (Chandelier_03) & wrought-iron gothic lanterns
 * - Real iron-bound arched castle doorway, carved GothicCabinets, aged smoked-glass ornate mirrors
 *   (no blown-out reflection glitch), grand 7-arm brass candelabras, and weathered limestone guardian statues
 * - Real carved mahogany round council table (round_wooden_table_01) with transparent gold-filigree
 *   astrolabe inlay letting the real wood grain shine through, topped by a REAL photogrammetry
 *   antique brass compass relic (seadogs_compass) and live-pivoting engraved silver dagger!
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

  // Bespoke high-craft overlays: transparent gold astrolabe filigree, circular gothic rug & AO shadow
  const goldOverlayTex = createGoldAstrolabeOverlayTexture(maxAnisotropy);
  const carpetTex = createGothicCarpetTexture(maxAnisotropy);
  const contactShadowTex = createContactShadowTexture();
  const brassTex = createBrushedBrassTextures(Math.min(4, maxAnisotropy));
  const windowTex = createStainedGlassWindowTexture();

  // Real 3D-scanned photogrammetry masonry walls & mosaic floor (cool aristocratic slate for crisp warm/cool depth)
  const stoneWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x565a6e,
      map: assets.wallSlates.map,
      normalMap: assets.wallSlates.normalMap,
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughnessMap: assets.wallSlates.armMap,
      aoMap: assets.wallSlates.armMap,
      aoMapIntensity: 0.72,
      roughness: 0.96,
      metalness: 0.02,
    }),
  );

  const darkStoneTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c2e3c,
      map: assets.wallSlates.map,
      normalMap: assets.wallSlates.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughnessMap: assets.wallSlates.armMap,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );

  const traceryStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c1c26,
      roughness: 0.88,
      metalness: 0.12,
    }),
  );

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b4c5e,
      map: assets.floorMosaic.map,
      normalMap: assets.floorMosaic.normalMap,
      normalScale: new THREE.Vector2(0.48, 0.48),
      roughnessMap: assets.floorMosaic.armMap,
      aoMap: assets.floorMosaic.armMap,
      aoMapIntensity: 0.78,
      roughness: 0.84,
      metalness: 0.04,
    }),
  );

  const carpetMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: carpetTex.map,
      bumpMap: carpetTex.bumpMap,
      bumpScale: 0.015,
      transparent: true,
      roughness: 0.94,
      metalness: 0.02,
    }),
  );

  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
    }),
  );

  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4ae62,
      metalness: 0.88,
      roughness: 0.28,
      roughnessMap: brassTex.roughnessMap,
      bumpMap: brassTex.bumpMap,
      bumpScale: 0.008,
    }),
  );

  const antiqueBrassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x997636,
      metalness: 0.84,
      roughness: 0.36,
      roughnessMap: brassTex.roughnessMap,
    }),
  );

  const addContactShadow = (parentObj: THREE.Object3D, x: number, y: number, z: number, radiusX: number, radiusZ = radiusX) => {
    const sh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2)), contactShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(x, y, z);
    parentObj.add(sh);
  };

  // =========================================================================
  // 1. Exterior Starry Moonlit / Dawn Sky Dome
  // =========================================================================
  const skyMat = trackMat(createSkyDomeMaterial());
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(28, 32, 20)), skyMat);
  group.add(skyDome);

  // =========================================================================
  // 2. Scanned Slate-Mosaic Floor + Royal Dark-Crimson Gothic Circular Rug
  // =========================================================================
  const floorGeo = trackGeo(new THREE.CircleGeometry(13.2, 64));
  floorGeo.setAttribute("uv2", floorGeo.attributes.uv);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = SANCTUM_FLOOR_Y;
  floor.receiveShadow = true;
  group.add(floor);

  // Deep oxblood & gold Gothic circular woven tapestry rug grounding the council table & chairs
  const carpetMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(4.95, 72)), carpetMat);
  carpetMesh.rotation.x = -Math.PI / 2;
  carpetMesh.position.y = SANCTUM_FLOOR_Y + 0.006;
  carpetMesh.receiveShadow = true;
  group.add(carpetMesh);

  // Grounded AO shadow beneath the massive round mahogany table
  addContactShadow(group, 0, SANCTUM_FLOOR_Y + 0.012, 0, 2.75);

  // =========================================================================
  // 3. Octagonal Scanned-Stone Chamber, 3D Recessed Stained-Glass Windows & Real GLB Props
  // =========================================================================
  const hallRadius = 10.6;
  const wallHeight = 9.0;
  const sideWidth = 2 * hallRadius * Math.tan(Math.PI / 8) + 0.3;

  const windowGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: windowTex,
      emissiveMap: windowTex,
      emissive: new THREE.Color(0x9fb2ff),
      emissiveIntensity: 0.92,
      transparent: true,
      roughness: 0.25,
      metalness: 0.08,
    }),
  );

  const godRayMat = trackMat(createGodRayMaterial());
  const godRayGeo = trackGeo(new THREE.PlaneGeometry(2.65, 7.0));
  const solidWallGeo = trackGeo(new THREE.PlaneGeometry(sideWidth, wallHeight));
  solidWallGeo.setAttribute("uv2", solidWallGeo.attributes.uv);
  const baseboardGeo = trackGeo(new THREE.BoxGeometry(sideWidth, 0.44, 0.28));
  const baseboardCapGeo = trackGeo(new THREE.BoxGeometry(sideWidth, 0.1, 0.34));

  // Deep 3D stone window embrasure framing (0.84m deep architectural wall recess!)
  const windowFrameSideGeo = trackGeo(new THREE.BoxGeometry(2.78, wallHeight, 0.84));
  const windowSillGeo = trackGeo(new THREE.BoxGeometry(3.84, 1.56, 0.86));
  const windowSillLedgeGeo = trackGeo(new THREE.BoxGeometry(4.06, 0.14, 1.04));
  const windowTopGeo = trackGeo(new THREE.BoxGeometry(3.84, 1.64, 0.84));
  const windowPaneGeo = trackGeo(new THREE.PlaneGeometry(3.52, 5.92));

  // 3D Gothic window stone tracery (mullions, transoms, pointed arch molding & rose ring)
  const mullionCenterGeo = trackGeo(new THREE.BoxGeometry(0.11, 4.15, 0.14));
  const mullionSideGeo = trackGeo(new THREE.BoxGeometry(0.075, 4.05, 0.12));
  const transomGeo = trackGeo(new THREE.BoxGeometry(3.56, 0.1, 0.14));
  const roseRingGeo = trackGeo(new THREE.TorusGeometry(0.66, 0.055, 8, 28));
  const roseSpokeGeo = trackGeo(new THREE.BoxGeometry(1.3, 0.045, 0.08));
  const archLeftCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-1.72, 4.95, 0.18),
    new THREE.Vector3(-1.68, 6.65, 0.18),
    new THREE.Vector3(0, 7.36, 0.18),
  );
  const archRightCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(1.72, 4.95, 0.18),
    new THREE.Vector3(1.68, 6.65, 0.18),
    new THREE.Vector3(0, 7.36, 0.18),
  );
  const archLeftGeo = trackGeo(new THREE.TubeGeometry(archLeftCurve, 18, 0.12, 8, false));
  const archRightGeo = trackGeo(new THREE.TubeGeometry(archRightCurve, 18, 0.12, 8, false));

  // Sculpted stone corner piers with multi-tier octagonal plinth bases & gothic capitals
  const pierGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.42, wallHeight, 8));
  const pierBaseLowGeo = trackGeo(new THREE.CylinderGeometry(0.62, 0.68, 0.42, 8));
  const pierBaseMidGeo = trackGeo(new THREE.CylinderGeometry(0.5, 0.58, 0.28, 8));
  const pierCapGeo = trackGeo(new THREE.CylinderGeometry(0.58, 0.36, 0.44, 8));
  const flamePlaneGeo = trackGeo(new THREE.PlaneGeometry(0.14, 0.25));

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

    // Molded dark-stone baseboard plinth running seamlessly along every wall bay
    const baseboard = new THREE.Mesh(baseboardGeo, darkStoneTrimMat);
    baseboard.position.set(0, 0.22, 0.1);
    const baseboardCap = new THREE.Mesh(baseboardCapGeo, darkStoneTrimMat);
    baseboardCap.position.set(0, 0.47, 0.12);
    bayGroup.add(baseboard, baseboardCap);

    const isWindowBay = i % 2 === 0;
    if (isWindowBay) {
      // Deeply recessed 3D cathedral stained-glass window with stone arch moldings & 3D mullions
      const leftJamb = new THREE.Mesh(windowFrameSideGeo, stoneWallMat);
      leftJamb.position.set(-3.04, wallHeight / 2, -0.04);
      const rightJamb = new THREE.Mesh(windowFrameSideGeo, stoneWallMat);
      rightJamb.position.set(3.04, wallHeight / 2, -0.04);
      const sill = new THREE.Mesh(windowSillGeo, stoneWallMat);
      sill.position.set(0, 0.78, -0.04);
      const sillLedge = new THREE.Mesh(windowSillLedgeGeo, darkStoneTrimMat);
      sillLedge.position.set(0, 1.56, 0.08);
      const lintel = new THREE.Mesh(windowTopGeo, stoneWallMat);
      lintel.position.set(0, wallHeight - 0.82, -0.04);
      bayGroup.add(leftJamb, rightJamb, sill, sillLedge, lintel);

      // Recessed stained glass pane set back inside the thick stone wall embrasure
      const glass = new THREE.Mesh(windowPaneGeo, windowGlassMat);
      glass.position.set(0, 4.46, -0.24);
      bayGroup.add(glass);

      // 3D Stone Arch Molding & Wrought-Iron Mullion Tracery standing proud of the glass
      const archL = new THREE.Mesh(archLeftGeo, darkStoneTrimMat);
      const archR = new THREE.Mesh(archRightGeo, darkStoneTrimMat);
      const mCenter = new THREE.Mesh(mullionCenterGeo, traceryStoneMat);
      mCenter.position.set(0, 3.64, -0.1);
      const mLeft = new THREE.Mesh(mullionSideGeo, traceryStoneMat);
      mLeft.position.set(-0.84, 3.62, -0.1);
      const mRight = new THREE.Mesh(mullionSideGeo, traceryStoneMat);
      mRight.position.set(0.84, 3.62, -0.1);
      const tLow = new THREE.Mesh(transomGeo, traceryStoneMat);
      tLow.position.set(0, 2.72, -0.1);
      const tMid = new THREE.Mesh(transomGeo, traceryStoneMat);
      tMid.position.set(0, 4.18, -0.1);
      const tHigh = new THREE.Mesh(transomGeo, traceryStoneMat);
      tHigh.position.set(0, 5.45, -0.1);
      const roseRing = new THREE.Mesh(roseRingGeo, traceryStoneMat);
      roseRing.position.set(0, 6.18, -0.08);
      bayGroup.add(archL, archR, mCenter, mLeft, mRight, tLow, tMid, tHigh, roseRing);

      for (let s = 0; s < 4; s++) {
        const spoke = new THREE.Mesh(roseSpokeGeo, traceryStoneMat);
        spoke.position.set(0, 6.18, -0.09);
        spoke.rotation.z = (s * Math.PI) / 4;
        bayGroup.add(spoke);
      }

      // Soft diagonal volumetric shaft pouring subtly through the stained glass
      const rayA = new THREE.Mesh(godRayGeo, godRayMat);
      rayA.position.set(0, 3.45, 3.4);
      rayA.rotation.x = 0.66;
      bayGroup.add(rayA);

      // Monumental weathered limestone Gothic Guardian Statues flanking north & south arches
      if (i === 0 || i === 4) {
        for (const side of [-1, 1]) {
          const statue = addClonedAsset(assets.gothicStatue);
          statue.traverse((obj) => {
            if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
              // Authentic matte carved cathedral limestone (fixes metallic greenish tin-foil glint in daytime!)
              obj.material.color.setHex(0x7c7884);
              obj.material.roughness = 0.88;
              obj.material.metalness = 0.04;
              obj.material.envMapIntensity = 0.35;
            }
          });
          statue.scale.setScalar(1.36);
          statue.position.set(side * 2.6, 0.0, 1.18);
          statue.rotation.y = -side * 0.24;
          bayGroup.add(statue);

          // Grounded AO shadow beneath each statue plinth
          addContactShadow(bayGroup, side * 2.6, 0.012, 1.18, 1.25);
        }
      }
    } else {
      // Solid scanned castle slate wall adorned with REAL high-poly gothic furniture & hanging wrought-iron lanterns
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
        // Real carved GothicCabinet_01 + Aged Smoked-Glass Ornate Baroque Mirror + Grand 7-arm Brass Candelabra
        const cabinet = addClonedAsset(assets.gothicCabinet);
        cabinet.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
            obj.material.roughness = Math.max(obj.material.roughness, 0.72);
            obj.material.envMapIntensity = 0.55;
          }
        });
        cabinet.scale.setScalar(1.18);
        cabinet.position.set(0, 0, 0.72);
        bayGroup.add(cabinet);
        addContactShadow(bayGroup, 0, 0.012, 0.72, 1.65, 1.05);

        const mirror = addClonedAsset(assets.ornateMirror);
        mirror.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
            const m = obj.material;
            const lname = `${obj.name} ${m.name}`.toLowerCase();
            // Fix blown-out white HDRI reflection rectangle on mirror glass -> aged smoked antique silvered glass!
            const isGlassPane =
              lname.includes("glass") ||
              lname.includes("mirror") ||
              (m.metalness > 0.72 && m.roughness < 0.22);
            if (isGlassPane && !lname.includes("frame")) {
              m.color.setHex(0x161622);
              m.roughness = 0.38;
              m.metalness = 0.42;
              m.envMapIntensity = 0.22;
            } else {
              m.roughness = Math.max(m.roughness, 0.42);
              m.envMapIntensity = 0.55;
            }
          }
        });
        mirror.scale.setScalar(2.35);
        mirror.position.set(0, 3.24, 0.12);
        bayGroup.add(mirror);

        // Grand 7-arm baroque brass candelabra standing beside the gothic cabinet
        const grandCandle = addClonedAsset(assets.candleGrand);
        grandCandle.scale.setScalar(1.72);
        grandCandle.position.set(1.85, 0, 1.25);
        bayGroup.add(grandCandle);
        addContactShadow(bayGroup, 1.85, 0.012, 1.25, 0.72);

        const fMat = trackMat(createFlameMaterial());
        fMat.uniforms.uSeed.value = 30 + i * 2.7;
        fMat.uniforms.uIntensity.value = 0.82;
        wallCandelabraFlames.push(fMat);

        const fA = new THREE.Mesh(flamePlaneGeo, fMat);
        fA.position.set(1.85, 1.46, 1.25);
        const fB = new THREE.Mesh(flamePlaneGeo, fMat);
        fB.position.set(1.85, 1.46, 1.25);
        fB.rotation.y = Math.PI / 2;
        bayGroup.add(fA, fB);
      }

      // Real Hanging Wrought-Iron Gothic Lantern (lantern_chandelier_01.glb) suspended in front of each diagonal bay
      const lantern = addClonedAsset(assets.gothicLantern);
      lantern.scale.setScalar(1.3);
      lantern.position.set(0, 5.78, 2.05);
      bayGroup.add(lantern);

      const bulbMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffd796,
          emissive: 0xffbe66,
          emissiveIntensity: 0.75,
          roughness: 0.35,
          metalness: 0.05,
        }),
      );
      const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.095, 10, 10)), bulbMat);
      bulb.position.set(0, 4.74, 2.05);
      bayGroup.add(bulb);

      if (enableExtraLights) {
        const lLight = new THREE.PointLight(0xffbd72, 1.25, 10.5, 1.5);
        lLight.position.set(0, 4.35, 2.48);
        bayGroup.add(lLight);
        lanternLights.push(lLight);
      }
    }

    // Corner Stone Pier with sculpted octagonal plinth base, capital & ribbed vault arch
    const cornerAngle = angle + Math.PI / 8;
    const pierR = hallRadius + 0.12;
    const px = Math.cos(cornerAngle) * pierR;
    const pz = Math.sin(cornerAngle) * pierR;

    const pier = new THREE.Mesh(pierGeo, darkStoneTrimMat);
    pier.position.set(px, SANCTUM_FLOOR_Y + wallHeight / 2, pz);
    const pierBaseLow = new THREE.Mesh(pierBaseLowGeo, darkStoneTrimMat);
    pierBaseLow.position.set(px, SANCTUM_FLOOR_Y + 0.21, pz);
    const pierBaseMid = new THREE.Mesh(pierBaseMidGeo, darkStoneTrimMat);
    pierBaseMid.position.set(px, SANCTUM_FLOOR_Y + 0.56, pz);
    const cap = new THREE.Mesh(pierCapGeo, darkStoneTrimMat);
    cap.position.set(px, SANCTUM_FLOOR_Y + wallHeight - 1.1, pz);
    group.add(pier, pierBaseLow, pierBaseMid, cap);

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
  chandelierGroup.position.set(0, 7.18, 0);
  group.add(chandelierGroup);

  const chandelierModel = addClonedAsset(assets.chandelier);
  chandelierModel.scale.set(3.75, 3.65, 3.75);
  chandelierModel.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material) {
      const std = obj.material as THREE.MeshStandardMaterial;
      if (std.emissive && std.name.toLowerCase().includes("bulb")) {
        std.emissive.setHex(0xffd28a);
        std.emissiveIntensity = 0.74;
      }
    }
  });
  chandelierGroup.add(chandelierModel);

  const chandelierLight = new THREE.PointLight(0xffd496, 2.25, 16.5, 1.25);
  chandelierLight.position.set(0, 3.35, 0);
  group.add(chandelierLight);

  // =========================================================================
  // 5. REAL Carved Antique Mahogany Round Council Table (round_wooden_table_01.glb)
  // =========================================================================
  const realTable = addClonedAsset(assets.roundTable);
  realTable.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
      obj.material.roughness = Math.max(obj.material.roughness, 0.72);
      obj.material.envMapIntensity = 0.65;
    }
  });
  realTable.scale.set(
    SANCTUM_TABLE_RADIUS / 0.7,
    Math.abs(SANCTUM_FLOOR_Y) / 1.004,
    SANCTUM_TABLE_RADIUS / 0.7,
  );
  realTable.position.set(0, SANCTUM_FLOOR_Y, 0);
  group.add(realTable);

  // Transparent antique-gold astrolabe filigree overlay so real carved mahogany wood shines cleanly underneath!
  const inlayMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: goldOverlayTex.map,
      roughness: 0.76,
      metalness: 0.35,
      transparent: true,
      depthWrite: false,
    }),
  );
  const inlayDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(2.58, 96)), inlayMat);
  inlayDisc.rotation.x = -Math.PI / 2;
  inlayDisc.position.y = 0.009;
  inlayDisc.receiveShadow = true;
  group.add(inlayDisc);

  // Delicate machined antique brass astrolabe rings inlaid flush onto the wood table
  const astrolabeOuterRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(2.58, 0.011, 10, 96)),
    antiqueBrassMat,
  );
  astrolabeOuterRing.rotation.x = Math.PI / 2;
  astrolabeOuterRing.position.y = 0.012;
  group.add(astrolabeOuterRing);

  const astrolabeMidRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.48, 0.009, 10, 84)),
    brassMat,
  );
  astrolabeMidRing.rotation.x = Math.PI / 2;
  astrolabeMidRing.position.y = 0.013;
  group.add(astrolabeMidRing);

  const astrolabeInnerRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.94, 0.012, 12, 72)),
    brassMat,
  );
  astrolabeInnerRing.rotation.x = Math.PI / 2;
  astrolabeInnerRing.position.y = 0.014;
  group.add(astrolabeInnerRing);

  // =========================================================================
  // 6. Centerpiece: REAL Photogrammetry Antique Brass Compass (seadogs_compass)
  //    + Hairline Gold Countdown Dial + Live-Pivoting REAL Engraved Medieval Dagger!
  // =========================================================================
  const countdownMat = trackMat(createCountdownArcMaterial());
  const dialPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.76, 1.76)), countdownMat);
  dialPlane.rotation.x = -Math.PI / 2;
  dialPlane.position.y = 0.018;
  group.add(dialPlane);

  // Low dark-obsidian & brass relic pedestal supporting the real photogrammetry antique compass
  const compassPlinthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16141d,
      roughness: 0.45,
      metalness: 0.25,
    }),
  );
  const compassPlinth = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 0.045, 36)),
    compassPlinthMat,
  );
  compassPlinth.position.y = 0.024;
  compassPlinth.receiveShadow = true;
  group.add(compassPlinth);

  const compassPlinthRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.45, 0.012, 10, 48)),
    brassMat,
  );
  compassPlinthRim.rotation.x = Math.PI / 2;
  compassPlinthRim.position.y = 0.042;
  group.add(compassPlinthRim);

  // REAL 3D-scanned Antique Brass Compass (replaces cheap plastic octahedron/sphere!)
  const realCompass = addClonedAsset(assets.brassCompass);
  realCompass.scale.setScalar(6.4);
  realCompass.position.set(0, 0.046, 0);
  realCompass.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
      obj.material.roughness = Math.max(obj.material.roughness, 0.32);
      obj.material.envMapIntensity = 0.85;
    }
  });
  group.add(realCompass);

  const compassNeedle = realCompass.getObjectByName("seadogs_compass_needle") ?? null;

  // REAL Ornate Medieval Dagger resting on the mahogany table & smoothly rotating to point at aimed targets
  const daggerPivot = new THREE.Group();
  daggerPivot.position.set(0, 0.032, 0);
  group.add(daggerPivot);

  const daggerModel = addClonedAsset(assets.medievalDagger);
  daggerModel.scale.setScalar(2.4);
  daggerModel.rotation.x = Math.PI / 2;
  daggerModel.position.set(0, 0, 0.94);
  daggerPivot.add(daggerModel);

  // Ultra-subtle low-altitude floor mist only visible softly in NIGHT / VOTE phases
  const mistMat = trackMat(createMistMaterial());
  const mistPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(16.0, 16.0)), mistMat);
  mistPlane.rotation.x = -Math.PI / 2;
  mistPlane.position.y = SANCTUM_FLOOR_Y + 0.16;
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
    compassNeedle,
    astrolabeOuterRing,
    astrolabeMidRing,
    astrolabeInnerRing,
    countdownMat,
    mistMat,
    brassTex,
    contactShadowTex,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      goldOverlayTex.dispose();
      carpetTex.dispose();
      contactShadowTex.dispose();
      brassTex.dispose();
      windowTex.dispose();
    },
  };
}
