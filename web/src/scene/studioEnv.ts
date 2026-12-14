import * as THREE from "three";

export interface StudioEnvHandle {
  envMap: THREE.Texture;
  dispose: () => void;
}

/**
 * Generates an offline HDR studio environment map via PMREMGenerator.
 * Designed specifically for dark obsidian marble, brushed antique brass, and crystal:
 * a deep cathedral-obsidian interior lit by high-intensity warm gold linear softboxes,
 * a cool moonlight zenith halo, and low ember horizon accents so metallic surfaces catch
 * realistic specular ribbons without washing out shadows or fetching external HDR files.
 */
export function createArcaneStudioEnv(renderer: THREE.WebGLRenderer): StudioEnvHandle {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x050409);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const addLightPanel = (
    geo: THREE.BufferGeometry,
    colorHex: number,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0],
  ) => {
    geometries.push(geo);
    const col = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    materials.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
  };

  // Warm antique-gold key softbox (upper front-left) for rich brass edge highlights
  addLightPanel(new THREE.PlaneGeometry(14, 5.5), 0xffe2a6, 5.2, [-10, 9, 8]);

  // Sculpted pale champagne fill ribbon (upper right-back) for rim separation
  addLightPanel(new THREE.PlaneGeometry(16, 4.2), 0xf6d28b, 4.4, [11, 7.5, -8]);

  // Cool silver-violet moonlight zenith halo for deep obsidian marble reflections
  addLightPanel(new THREE.RingGeometry(3.2, 7.5, 48), 0x9aa6ff, 2.3, [0, 14, 0], [0, 0, 0]);

  // Low amber-crimson candlelight strips along the horizon for warm beveled undersides
  addLightPanel(new THREE.PlaneGeometry(18, 2.4), 0xe68b52, 2.4, [0, 1.8, 13]);
  addLightPanel(new THREE.PlaneGeometry(16, 2.0), 0x9d4462, 1.9, [-12, 2.2, -7]);

  // Crisp specular pin-lights for jewel/crystal glint as the camera moves
  const pinGeo = new THREE.CircleGeometry(0.95, 24);
  geometries.push(pinGeo);
  const pinPositions: Array<[number, number, number, number, number]> = [
    [6.5, 11.5, 6.5, 0xfff2cc, 9.0],
    [-7.5, 10.5, -5.5, 0xd8e0ff, 6.5],
    [10.5, 5.5, 4.5, 0xffc97a, 6.0],
    [-4.5, 12.0, 9.5, 0xffe6b3, 7.0],
  ];
  for (const [x, y, z, hex, boost] of pinPositions) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex).multiplyScalar(boost),
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    materials.push(mat);
    const pin = new THREE.Mesh(pinGeo, mat);
    pin.position.set(x, y, z);
    pin.lookAt(0, 0, 0);
    envScene.add(pin);
  }

  const renderTarget = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();

  for (const g of geometries) g.dispose();
  for (const m of materials) m.dispose();

  return {
    envMap: renderTarget.texture,
    dispose: () => {
      renderTarget.dispose();
    },
  };
}
