import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

import armchairUrl from "../assets/3d/armchair.glb";
import brassCompassUrl from "../assets/3d/brass_compass.glb";
import candleholdersUrl from "../assets/3d/candleholders.glb";
import castleDoorUrl from "../assets/3d/castle_door.glb";
import chandelierUrl from "../assets/3d/chandelier.glb";
import cloakJacquardArmUrl from "../assets/3d/cloak_jacquard_arm.webp";
import cloakJacquardDiffUrl from "../assets/3d/cloak_jacquard_diff.webp";
import cloakJacquardNorUrl from "../assets/3d/cloak_jacquard_nor.webp";
import floorMosaicArmUrl from "../assets/3d/floor_mosaic_arm.webp";
import floorMosaicDiffUrl from "../assets/3d/floor_mosaic_diff.webp";
import floorMosaicNorUrl from "../assets/3d/floor_mosaic_nor.webp";
import gobletsUrl from "../assets/3d/goblets.glb";
import gothicCabinetUrl from "../assets/3d/gothic_cabinet.glb";
import gothicLanternUrl from "../assets/3d/gothic_lantern.glb";
import gothicStatueUrl from "../assets/3d/gothic_statue.glb";
import medievalDaggerUrl from "../assets/3d/medieval_dagger.glb";
import ornateMirrorUrl from "../assets/3d/ornate_mirror.glb";
import roundTableUrl from "../assets/3d/round_table.glb";
import sanctumEnvHdrUrl from "../assets/3d/sanctum_env.hdr";
import wallSlatesArmUrl from "../assets/3d/wall_slates_arm.webp";
import wallSlatesDiffUrl from "../assets/3d/wall_slates_diff.webp";
import wallSlatesNorUrl from "../assets/3d/wall_slates_nor.webp";

export interface ScannedPBRSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  armMap: THREE.Texture;
}

export interface SanctumAssetTemplates {
  roundTable: THREE.Object3D;
  armchair: THREE.Object3D;
  chandelier: THREE.Object3D;
  gothicLantern: THREE.Object3D;
  candleSingle: THREE.Object3D;
  candleTriple: THREE.Object3D;
  candleGrand: THREE.Object3D;
  goblet: THREE.Object3D;
  medievalDagger: THREE.Object3D;
  gothicCabinet: THREE.Object3D;
  castleDoor: THREE.Object3D;
  ornateMirror: THREE.Object3D;
  gothicStatue: THREE.Object3D;
  brassCompass: THREE.Object3D;
  wallSlates: ScannedPBRSet;
  floorMosaic: ScannedPBRSet;
  cloakJacquard: ScannedPBRSet;
  envEquirect: THREE.DataTexture;
}

let cachedPromise: Promise<SanctumAssetTemplates> | null = null;

function enableShadowsAndAnisotropy(root: THREE.Object3D, maxAniso: number) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.anisotropy = maxAniso;
        if (std.normalMap) std.normalMap.anisotropy = maxAniso;
        if (std.roughnessMap) std.roughnessMap.anisotropy = maxAniso;
      }
    }
  });
}

/**
 * Extracts a single named child from a multi-prop Poly Haven GLTF (e.g., brass_candleholder_01
 * or brass_goblet_01) and normalizes its local X/Z center to 0 and bottom Y to 0.
 */
function extractNormalizedPart(root: THREE.Object3D, childName: string): THREE.Group {
  const found = root.getObjectByName(childName) ?? root;
  const clone = found.clone(true);
  clone.position.set(0, 0, 0);
  clone.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(clone);
  const center = box.getCenter(new THREE.Vector3());
  clone.position.set(-center.x, -box.min.y, -center.z);

  const wrapper = new THREE.Group();
  wrapper.name = childName;
  wrapper.add(clone);
  return wrapper;
}

/**
 * Normalizes a full GLTF scene so X/Z are centered at 0 and the bottom rests cleanly at Y = 0
 * (unless `anchorTop` is true, e.g., for ceiling chandeliers whose hook rests at Y = 0).
 */
function normalizeWholeAsset(root: THREE.Object3D, anchorTop = false): THREE.Group {
  const clone = root.clone(true);
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const center = box.getCenter(new THREE.Vector3());
  clone.position.set(-center.x, anchorTop ? -box.max.y : -box.min.y, -center.z);

  const wrapper = new THREE.Group();
  wrapper.add(clone);
  return wrapper;
}

function loadRepeatTexture(
  loader: THREE.TextureLoader,
  url: string,
  repeatX: number,
  repeatY: number,
  srgb: boolean,
  aniso: number,
): Promise<THREE.Texture> {
  return loader.loadAsync(url).then((tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = aniso;
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return tex;
  });
}

/**
 * Loads and caches all 12 Poly Haven CC0 photogrammetry GLB models, 2 scanned PBR texture sets,
 * and the Abbey Cloister HDRI once per browser session. Subsequent mounts clone lightweight
 * scene graph handles sharing GPU geometries and textures with zero extra network traffic.
 */
export function loadSanctumAssets(maxAnisotropy = 4): Promise<SanctumAssetTemplates> {
  if (cachedPromise) return cachedPromise;

  const gltfLoader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();
  const rgbeLoader = new RGBELoader();

  const loadGlb = (url: string) =>
    gltfLoader.loadAsync(url).then((gltf) => {
      enableShadowsAndAnisotropy(gltf.scene, maxAnisotropy);
      return gltf.scene;
    });

  cachedPromise = Promise.all([
    loadGlb(roundTableUrl),
    loadGlb(armchairUrl),
    loadGlb(chandelierUrl),
    loadGlb(gothicLanternUrl),
    loadGlb(candleholdersUrl),
    loadGlb(gobletsUrl),
    loadGlb(medievalDaggerUrl),
    loadGlb(gothicCabinetUrl),
    loadGlb(castleDoorUrl),
    loadGlb(ornateMirrorUrl),
    loadGlb(gothicStatueUrl),
    loadGlb(brassCompassUrl),
    loadRepeatTexture(texLoader, wallSlatesDiffUrl, 3, 2, true, maxAnisotropy),
    loadRepeatTexture(texLoader, wallSlatesNorUrl, 3, 2, false, maxAnisotropy),
    loadRepeatTexture(texLoader, wallSlatesArmUrl, 3, 2, false, maxAnisotropy),
    loadRepeatTexture(texLoader, floorMosaicDiffUrl, 5, 5, true, maxAnisotropy),
    loadRepeatTexture(texLoader, floorMosaicNorUrl, 5, 5, false, maxAnisotropy),
    loadRepeatTexture(texLoader, floorMosaicArmUrl, 5, 5, false, maxAnisotropy),
    loadRepeatTexture(texLoader, cloakJacquardDiffUrl, 4, 4, true, maxAnisotropy),
    loadRepeatTexture(texLoader, cloakJacquardNorUrl, 4, 4, false, maxAnisotropy),
    loadRepeatTexture(texLoader, cloakJacquardArmUrl, 4, 4, false, maxAnisotropy),
    rgbeLoader.loadAsync(sanctumEnvHdrUrl),
  ])
    .then(
      ([
        roundTableRaw,
        armchairRaw,
        chandelierRaw,
        gothicLanternRaw,
        candleholdersRaw,
        gobletsRaw,
        medievalDaggerRaw,
        gothicCabinetRaw,
        castleDoorRaw,
        ornateMirrorRaw,
        gothicStatueRaw,
        brassCompassRaw,
        wallDiff,
        wallNor,
        wallArm,
        floorDiff,
        floorNor,
        floorArm,
        cloakDiff,
        cloakNor,
        cloakArm,
        envEquirect,
      ]) => {
        envEquirect.mapping = THREE.EquirectangularReflectionMapping;

        return {
          roundTable: normalizeWholeAsset(roundTableRaw, false),
          armchair: normalizeWholeAsset(armchairRaw, false),
          chandelier: normalizeWholeAsset(chandelierRaw, true),
          gothicLantern: normalizeWholeAsset(gothicLanternRaw, true),
          candleSingle: extractNormalizedPart(candleholdersRaw, "brass_candleholder_01"),
          candleTriple: extractNormalizedPart(candleholdersRaw, "brass_candleholder_02"),
          candleGrand: extractNormalizedPart(candleholdersRaw, "brass_candleholder_03"),
          goblet: extractNormalizedPart(gobletsRaw, "brass_goblet_01"),
          medievalDagger: extractNormalizedPart(medievalDaggerRaw, "ornate_medieval_dagger"),
          gothicCabinet: normalizeWholeAsset(gothicCabinetRaw, false),
          castleDoor: normalizeWholeAsset(castleDoorRaw, false),
          ornateMirror: normalizeWholeAsset(ornateMirrorRaw, false),
          gothicStatue: normalizeWholeAsset(gothicStatueRaw, false),
          brassCompass: normalizeWholeAsset(brassCompassRaw, false),
          wallSlates: { map: wallDiff, normalMap: wallNor, armMap: wallArm },
          floorMosaic: { map: floorDiff, normalMap: floorNor, armMap: floorArm },
          cloakJacquard: { map: cloakDiff, normalMap: cloakNor, armMap: cloakArm },
          envEquirect,
        };
      },
    )
    .catch((err) => {
      cachedPromise = null;
      throw err;
    });

  return cachedPromise;
}

/**
 * Clones a GLB template while cloning each Mesh's material independently so callers can
 * safely tint/emissive-modulate per seat without mutating shared template materials.
 */
export function cloneAssetWithUniqueMaterials(template: THREE.Object3D): {
  root: THREE.Object3D;
  materials: THREE.Material[];
} {
  const root = template.clone(true);
  const materials: THREE.Material[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (Array.isArray(obj.material)) {
        const cloned = obj.material.map((m) => {
          const c = m.clone();
          materials.push(c);
          return c;
        });
        obj.material = cloned;
      } else if (obj.material) {
        const c = obj.material.clone();
        materials.push(c);
        obj.material = c;
      }
    }
  });
  return { root, materials };
}
