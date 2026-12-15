import * as THREE from "three";
import {
  createBrushedBrassTextures,
  createCarvedWalnutTextures,
  createFlagstoneFloorTextures,
  createObsidianTableTextures,
  createStainedGlassWindowTexture,
  createStoneAshlarTextures,
} from "./proceduralTextures";
import {
  createCountdownArcMaterial,
  createFlameMaterial,
  createGodRayMaterial,
  createMistMaterial,
  createSkyDomeMaterial,
} from "./shaders";

export interface GothicHallRefs {
  group: THREE.Group;
  skyMat: THREE.ShaderMaterial;
  windowGlassMat: THREE.MeshStandardMaterial;
  godRayMat: THREE.ShaderMaterial;
  chandelierGroup: THREE.Group;
  chandelierFlames: THREE.ShaderMaterial[];
  chandelierLight: THREE.PointLight;
  brazierFlames: THREE.ShaderMaterial[];
  brazierLights: THREE.PointLight[];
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
  walnutTex: ReturnType<typeof createCarvedWalnutTextures>;
  brassTex: ReturnType<typeof createBrushedBrassTextures>;
  dispose: () => void;
}

/**
 * Constructs a complete 360-degree Gothic Cathedral Council Chamber:
 * - Octagonal cut-stone hall with ribbed ceiling arches & slate flagstone floor
 * - 4 grand pointed-arch stained-glass cathedral windows + diagonal volumetric god-rays
 * - Starry moonlit/dawn exterior sky dome visible beyond the arched glass
 * - 4 hanging crimson-and-gold council banners + 4 flaming wrought-iron floor braziers
 * - Hanging 12-candle wrought-iron gothic ring chandelier gently swaying overhead
 * - Massive carved walnut & obsidian marble council table with astrolabe rings & floating crystal core
 */
export function buildGothicCouncilHall(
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

  // Procedural architectural PBR textures
  const stoneTex = createStoneAshlarTextures(maxAnisotropy);
  const floorTex = createFlagstoneFloorTextures(maxAnisotropy);
  const walnutTex = createCarvedWalnutTextures(maxAnisotropy);
  const tableTex = createObsidianTableTextures(maxAnisotropy);
  const brassTex = createBrushedBrassTextures(Math.min(4, maxAnisotropy));
  const windowTex = createStainedGlassWindowTexture();

  // Shared materials
  const stoneWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      roughnessMap: stoneTex.roughnessMap,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.045,
      roughness: 0.9,
      metalness: 0.08,
    }),
  );

  const darkStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161420,
      roughnessMap: stoneTex.roughnessMap,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.03,
      roughness: 0.78,
      metalness: 0.16,
    }),
  );

  const walnutMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: walnutTex.map,
      roughnessMap: walnutTex.roughnessMap,
      bumpMap: walnutTex.bumpMap,
      bumpScale: 0.018,
      roughness: 0.65,
      metalness: 0.12,
    }),
  );

  const wroughtIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e1d26,
      roughness: 0.44,
      metalness: 0.84,
      roughnessMap: brassTex.roughnessMap,
    }),
  );

  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9b364,
      metalness: 0.92,
      roughness: 0.26,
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

  const bannerVelvetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b1522,
      roughness: 0.86,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
  );

  const waxMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1e5cc,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );

  // =========================================================================
  // 1. Exterior Starry Moonlit / Dawn Sky Dome
  // =========================================================================
  const skyMat = trackMat(createSkyDomeMaterial());
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(28, 32, 20)), skyMat);
  group.add(skyDome);

  // =========================================================================
  // 2. Gothic Slate Flagstone Floor & Central Stepped Stone Dais
  // =========================================================================
  const floorY = -0.82;
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex.map,
      roughnessMap: floorTex.roughnessMap,
      bumpMap: floorTex.bumpMap,
      bumpScale: 0.025,
      roughness: 0.82,
      metalness: 0.14,
    }),
  );
  const floor = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(13.2, 64)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = floorY;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle recessed circular slate dais under the council table & chairs
  const dais = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(4.65, 4.88, 0.09, 64)),
    darkStoneMat,
  );
  dais.position.y = floorY + 0.045;
  dais.receiveShadow = true;
  group.add(dais);

  const daisRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(4.66, 0.026, 12, 96)),
    antiqueBrassMat,
  );
  daisRim.rotation.x = Math.PI / 2;
  daisRim.position.y = floorY + 0.092;
  group.add(daisRim);

  // =========================================================================
  // 3. Octagonal Gothic Chamber Walls, Stained-Glass Windows & Vault Ribs
  // =========================================================================
  const hallRadius = 11.4;
  const wallHeight = 9.2;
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
  const wainscotGeo = trackGeo(new THREE.BoxGeometry(sideWidth - 0.5, 2.05, 0.16));
  const windowFrameSideGeo = trackGeo(new THREE.BoxGeometry(3.15, wallHeight, 0.42));
  const windowSillGeo = trackGeo(new THREE.BoxGeometry(3.9, 1.65, 0.46));
  const windowTopGeo = trackGeo(new THREE.BoxGeometry(3.9, 1.75, 0.46));
  const windowPaneGeo = trackGeo(new THREE.PlaneGeometry(3.55, 6.0));
  const pierGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.44, wallHeight, 8));
  const pierCapGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.36, 0.42, 8));
  const bannerGeo = trackGeo(new THREE.PlaneGeometry(1.55, 3.65));
  const bannerRodGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 1.85, 10));
  const brazierStandGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.34, 1.18, 8));
  const brazierBowlGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.22, 0.28, 12));
  const brazierCoalsGeo = trackGeo(new THREE.SphereGeometry(0.34, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5));
  const brazierFlameGeo = trackGeo(new THREE.PlaneGeometry(0.58, 0.92));

  const coalsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b130a,
      emissive: 0xff5a1f,
      emissiveIntensity: 1.5,
      roughness: 0.8,
    }),
  );

  const brazierFlames: THREE.ShaderMaterial[] = [];
  const brazierLights: THREE.PointLight[] = [];

  for (let i = 0; i < 8; i++) {
    // Cardinal walls (0,2,4,6 -> N,E,S,W) hold grand stained-glass windows so every seat faces windows!
    const angle = -Math.PI / 2 + (i * Math.PI) / 4;
    const bayGroup = new THREE.Group();
    bayGroup.position.set(Math.cos(angle) * hallRadius, floorY, Math.sin(angle) * hallRadius);
    bayGroup.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));
    group.add(bayGroup);

    const isWindowBay = i % 2 === 0;
    if (isWindowBay) {
      // Flanking stone jambs + sill + upper arch header framing the tall glowing stained-glass window
      const leftJamb = new THREE.Mesh(windowFrameSideGeo, stoneWallMat);
      leftJamb.position.set(-3.26, wallHeight / 2, 0);
      bayGroup.add(leftJamb);

      const rightJamb = new THREE.Mesh(windowFrameSideGeo, stoneWallMat);
      rightJamb.position.set(3.26, wallHeight / 2, 0);
      bayGroup.add(rightJamb);

      const sill = new THREE.Mesh(windowSillGeo, stoneWallMat);
      sill.position.set(0, 0.82, 0);
      bayGroup.add(sill);

      const lintel = new THREE.Mesh(windowTopGeo, stoneWallMat);
      lintel.position.set(0, wallHeight - 0.86, 0);
      bayGroup.add(lintel);

      const glass = new THREE.Mesh(windowPaneGeo, windowGlassMat);
      glass.position.set(0, 4.55, -0.04);
      bayGroup.add(glass);

      // Diagonal Volumetric God-Ray pouring from stained-glass window toward the council table
      const rayA = new THREE.Mesh(godRayGeo, godRayMat);
      rayA.position.set(0, 3.55, 3.65);
      rayA.rotation.x = 0.68;
      bayGroup.add(rayA);

      const rayB = new THREE.Mesh(godRayGeo, godRayMat);
      rayB.position.set(0, 3.55, 3.65);
      rayB.rotation.x = 0.68;
      rayB.rotation.y = 0.35;
      bayGroup.add(rayB);
    } else {
      // Solid cut-stone masonry wall + dark walnut wainscoting + velvet tapestry banner + iron floor brazier
      const wall = new THREE.Mesh(solidWallGeo, stoneWallMat);
      wall.position.set(0, wallHeight / 2, 0);
      wall.receiveShadow = true;
      bayGroup.add(wall);

      const wainscot = new THREE.Mesh(wainscotGeo, walnutMat);
      wainscot.position.set(0, 1.02, 0.08);
      bayGroup.add(wainscot);

      const banner = new THREE.Mesh(bannerGeo, bannerVelvetMat);
      banner.position.set(0, 4.55, 0.16);
      bayGroup.add(banner);

      const bannerRod = new THREE.Mesh(bannerRodGeo, brassMat);
      bannerRod.rotation.z = Math.PI / 2;
      bannerRod.position.set(0, 6.4, 0.18);
      bayGroup.add(bannerRod);

      // Gold tapestry border stripes
      const trimGeo = trackGeo(new THREE.PlaneGeometry(1.42, 0.06));
      const trimTop = new THREE.Mesh(trimGeo, brassMat);
      trimTop.position.set(0, 6.26, 0.18);
      bayGroup.add(trimTop);
      const trimBot = new THREE.Mesh(trimGeo, brassMat);
      trimBot.position.set(0, 2.86, 0.18);
      bayGroup.add(trimBot);

      // Standing Wrought-Iron Floor Brazier positioned in front of the tapestry
      const brazier = new THREE.Group();
      brazier.position.set(0, 0, 2.25);
      bayGroup.add(brazier);

      const stand = new THREE.Mesh(brazierStandGeo, wroughtIronMat);
      stand.position.y = 0.59;
      brazier.add(stand);

      const bowl = new THREE.Mesh(brazierBowlGeo, wroughtIronMat);
      bowl.position.y = 1.24;
      brazier.add(bowl);

      const bowlRim = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.46, 0.03, 10, 18)),
        antiqueBrassMat,
      );
      bowlRim.rotation.x = Math.PI / 2;
      bowlRim.position.y = 1.38;
      brazier.add(bowlRim);

      const coals = new THREE.Mesh(brazierCoalsGeo, coalsMat);
      coals.position.y = 1.22;
      brazier.add(coals);

      const bFlameMat = trackMat(createFlameMaterial());
      bFlameMat.uniforms.uSeed.value = i * 3.17;
      bFlameMat.uniforms.uIntensity.value = 1.25;
      brazierFlames.push(bFlameMat);

      const bFlameA = new THREE.Mesh(brazierFlameGeo, bFlameMat);
      bFlameA.position.y = 1.72;
      const bFlameB = new THREE.Mesh(brazierFlameGeo, bFlameMat);
      bFlameB.position.y = 1.72;
      bFlameB.rotation.y = Math.PI / 2;
      brazier.add(bFlameA, bFlameB);

      if (enableExtraLights) {
        const bLight = new THREE.PointLight(0xff9c48, 2.6, 11, 1.7);
        bLight.position.set(0, 1.95, 0);
        brazier.add(bLight);
        brazierLights.push(bLight);
      }
    }

    // Corner Stone Pier & Ribbed Vault Arch curving up to the cathedral roof boss
    const cornerAngle = angle + Math.PI / 8;
    const pierR = hallRadius + 0.15;
    const px = Math.cos(cornerAngle) * pierR;
    const pz = Math.sin(cornerAngle) * pierR;

    const pier = new THREE.Mesh(pierGeo, darkStoneMat);
    pier.position.set(px, floorY + wallHeight / 2, pz);
    group.add(pier);

    const cap = new THREE.Mesh(pierCapGeo, darkStoneMat);
    cap.position.set(px, floorY + wallHeight - 1.1, pz);
    group.add(cap);

    const capRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.48, 0.032, 10, 8)),
      antiqueBrassMat,
    );
    capRing.rotation.x = Math.PI / 2;
    capRing.position.set(px, floorY + wallHeight - 1.32, pz);
    group.add(capRing);

    // Ribbed gothic ceiling arch strut sweeping inward to the central stone boss
    const ribCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(px * 0.96, floorY + wallHeight - 1.1, pz * 0.96),
      new THREE.Vector3(px * 0.45, floorY + wallHeight + 0.65, pz * 0.45),
      new THREE.Vector3(0, floorY + wallHeight + 0.45, 0),
    );
    const rib = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(ribCurve, 16, 0.16, 6, false)),
      darkStoneMat,
    );
    group.add(rib);
  }

  // Vaulted Stone Ceiling Cap
  const ceilingCap = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(12.8, 2.5, 8, 1, true)),
    darkStoneMat,
  );
  ceilingCap.rotation.y = Math.PI / 8;
  ceilingCap.position.y = floorY + wallHeight - 0.1;
  ceilingCap.material.side = THREE.BackSide;
  group.add(ceilingCap);

  // =========================================================================
  // 4. Grand Hanging 12-Candle Wrought-Iron Ring Chandelier
  // =========================================================================
  const chandelierGroup = new THREE.Group();
  chandelierGroup.position.set(0, 7.6, 0); // Pivot at ceiling boss so it sways realistically!
  group.add(chandelierGroup);

  const ringY = -4.05; // Hangs at y = 3.55m above table (framed majestically in upper Seated & Overview POV!)
  const chandelierRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.92, 0.055, 12, 48)),
    wroughtIronMat,
  );
  chandelierRing.rotation.x = Math.PI / 2;
  chandelierRing.position.y = ringY;
  chandelierGroup.add(chandelierRing);

  const chandelierBrassTrim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.92, 0.022, 10, 48)),
    brassMat,
  );
  chandelierBrassTrim.rotation.x = Math.PI / 2;
  chandelierBrassTrim.position.y = ringY + 0.045;
  chandelierGroup.add(chandelierBrassTrim);

  // 4 suspension iron rods from ceiling boss down to chandelier hoop
  const chainGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 4.48, 6));
  for (let c = 0; c < 4; c++) {
    const a = (c * Math.PI) / 2 + Math.PI / 4;
    const rod = new THREE.Mesh(chainGeo, wroughtIronMat);
    const rx = Math.cos(a) * 0.96;
    const rz = Math.sin(a) * 0.96;
    rod.position.set(rx, ringY / 2, rz);
    rod.lookAt(0, 0, 0);
    rod.rotateX(Math.PI / 2);
    chandelierGroup.add(rod);
  }

  // 12 tall flickering wax tapers around the iron chandelier
  const chCupGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.06, 0.04, 10));
  const chWaxGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.042, 0.28, 8));
  const chFlameGeo = trackGeo(new THREE.PlaneGeometry(0.14, 0.24));
  const chandelierFlames: THREE.ShaderMaterial[] = [];

  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI * 2) / 12;
    const cx = Math.cos(a) * 1.92;
    const cz = Math.sin(a) * 1.92;

    const cup = new THREE.Mesh(chCupGeo, antiqueBrassMat);
    cup.position.set(cx, ringY + 0.06, cz);
    chandelierGroup.add(cup);

    const taper = new THREE.Mesh(chWaxGeo, waxMat);
    taper.position.set(cx, ringY + 0.21, cz);
    chandelierGroup.add(taper);

    const fMat = trackMat(createFlameMaterial());
    fMat.uniforms.uSeed.value = 10 + k * 2.13;
    chandelierFlames.push(fMat);

    const fA = new THREE.Mesh(chFlameGeo, fMat);
    fA.position.set(cx, ringY + 0.42, cz);
    const fB = new THREE.Mesh(chFlameGeo, fMat);
    fB.position.set(cx, ringY + 0.42, cz);
    fB.rotation.y = Math.PI / 2;
    chandelierGroup.add(fA, fB);
  }

  const chandelierLight = new THREE.PointLight(0xffcf82, 4.4, 15, 1.55);
  chandelierLight.position.set(0, ringY - 0.15, 0);
  chandelierGroup.add(chandelierLight);

  // =========================================================================
  // 5. Massive Carved Walnut & Obsidian Marble Council Table + Astrolabe
  // =========================================================================
  const tableR = 2.98;
  const tableTopGeo = trackGeo(new THREE.CylinderGeometry(tableR, tableR - 0.1, 0.18, 96));
  const tableTopMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: tableTex.map,
      roughnessMap: tableTex.roughnessMap,
      bumpMap: tableTex.bumpMap,
      bumpScale: 0.016,
      roughness: 0.84,
      metalness: 0.14,
      clearcoat: 0.28,
      clearcoatRoughness: 0.38,
      reflectivity: 0.62,
    }),
  );

  // Top surface sits cleanly at y = 0.0
  const tableMesh = new THREE.Mesh(tableTopGeo, [walnutMat, tableTopMat, walnutMat]);
  tableMesh.position.y = -0.09;
  tableMesh.receiveShadow = true;
  tableMesh.castShadow = true;
  group.add(tableMesh);

  // Sculpted walnut pedestal base & 4 heavy carved buttress legs standing on floor dais
  const pedestalCore = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.95, 1.38, 0.64, 24)),
    walnutMat,
  );
  pedestalCore.position.y = -0.46;
  pedestalCore.receiveShadow = true;
  group.add(pedestalCore);

  const legGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.68, 1.05));
  for (let l = 0; l < 4; l++) {
    const a = (l * Math.PI) / 2 + Math.PI / 4;
    const leg = new THREE.Mesh(legGeo, walnutMat);
    leg.position.set(Math.cos(a) * 1.48, -0.45, Math.sin(a) * 1.48);
    leg.rotation.y = -a + Math.PI / 2;
    group.add(leg);
  }

  // Sculpted antique brass rim molding & 12 brass studs
  const upperRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(tableR, 0.044, 14, 112)),
    brassMat,
  );
  upperRim.rotation.x = Math.PI / 2;
  upperRim.position.y = 0.005;
  group.add(upperRim);

  const lowerRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(tableR - 0.1, 0.028, 12, 96)),
    antiqueBrassMat,
  );
  lowerRim.rotation.x = Math.PI / 2;
  lowerRim.position.y = -0.175;
  group.add(lowerRim);

  const studGeo = trackGeo(new THREE.OctahedronGeometry(0.048, 0));
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const stud = new THREE.Mesh(studGeo, brassMat);
    stud.position.set(Math.cos(a) * tableR, 0.025, Math.sin(a) * tableR);
    stud.scale.set(1, 0.55, 1);
    stud.rotation.y = -a;
    group.add(stud);
  }

  // Concentric rotating machined brass astrolabe rings inlaid slightly above the tabletop
  const astrolabeOuterRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(2.74, 0.016, 10, 96)),
    antiqueBrassMat,
  );
  astrolabeOuterRing.rotation.x = Math.PI / 2;
  astrolabeOuterRing.position.y = 0.015;
  group.add(astrolabeOuterRing);

  const astrolabeMidRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.58, 0.014, 10, 84)),
    brassMat,
  );
  astrolabeMidRing.rotation.x = Math.PI / 2;
  astrolabeMidRing.position.y = 0.018;
  group.add(astrolabeMidRing);

  const astrolabeInnerRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.02, 0.02, 12, 72)),
    brassMat,
  );
  astrolabeInnerRing.rotation.x = Math.PI / 2;
  astrolabeInnerRing.position.y = 0.02;
  group.add(astrolabeInnerRing);

  // =========================================================================
  // 6. Central Fate Relic Socket, Countdown Ring & Levitating Crystal Core
  // =========================================================================
  const socket = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.84, 0.96, 0.09, 48)),
    darkStoneMat,
  );
  socket.position.y = 0.035;
  socket.receiveShadow = true;
  group.add(socket);

  const countdownMat = trackMat(createCountdownArcMaterial());
  const dialPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.78, 1.78)), countdownMat);
  dialPlane.rotation.x = -Math.PI / 2;
  dialPlane.position.y = 0.088;
  group.add(dialPlane);

  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 0.48, 0);
  coreGroup.scale.setScalar(0.8);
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
      emissiveIntensity: 1.15,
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
      emissiveIntensity: 0.35,
    }),
  );

  const coreGimbalA = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.46, 0.014, 12, 64)), gimbalMat);
  coreGimbalA.rotation.x = Math.PI * 0.36;
  coreGroup.add(coreGimbalA);

  const coreGimbalB = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.56, 0.011, 12, 64)), gimbalMat);
  coreGimbalB.rotation.y = Math.PI * 0.25;
  coreGimbalB.rotation.x = -Math.PI * 0.28;
  coreGroup.add(coreGimbalB);

  // Drifting Low-Altitude Floor Mist swirling softly around the council table
  const mistMat = trackMat(createMistMaterial());
  const mistPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(16.5, 16.5)), mistMat);
  mistPlane.rotation.x = -Math.PI / 2;
  mistPlane.position.y = floorY + 0.24;
  group.add(mistPlane);

  return {
    group,
    skyMat,
    windowGlassMat,
    godRayMat,
    chandelierGroup,
    chandelierFlames,
    chandelierLight,
    brazierFlames,
    brazierLights,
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
    walnutTex,
    brassTex,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      stoneTex.dispose();
      floorTex.dispose();
      walnutTex.dispose();
      tableTex.dispose();
      brassTex.dispose();
      windowTex.dispose();
    },
  };
}
