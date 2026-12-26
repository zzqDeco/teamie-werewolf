import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { TAROT_BACK_IMAGE } from "../tarotArt";
import type { RoleArcanaMeta } from "../tarotArt";
import { createSoftGlowTexture } from "./proceduralTextures";
import { createArcaneStudioEnv } from "./studioEnv";
import { isWebGLAvailable } from "./webglDetect";

export interface TarotCard3DModalProps {
  arcana: RoleArcanaMeta;
  onClose: () => void;
}

/**
 * Generates physical gold-foil PBR maps (albedo + embossed metalness/roughness/bump) directly
 * from an engraved dark-gold Tarot image so gilded linework gleams like real stamped gold leaf
 * under studio lighting while the dark parchment background stays velvety matte.
 */
function buildFoilCardMaterial(
  url: string,
  anisotropy: number,
  onReady?: () => void,
): { material: THREE.MeshPhysicalMaterial; dispose: () => void } {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.88,
    clearcoat: 0.24,
    clearcoatRoughness: 0.28,
    envMapIntensity: 1.35,
  });

  const textures: THREE.Texture[] = [];
  let disposed = false;

  const img = new Image();
  img.crossOrigin = "anonymous";

  const populateFromImage = () => {
    if (disposed || img.naturalWidth === 0 || img.naturalHeight === 0) return;

    const w = Math.min(768, img.naturalWidth);
    const h = Math.min(1024, img.naturalHeight);

    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = w;
    colorCanvas.height = h;
    const cCtx = colorCanvas.getContext("2d")!;
    cCtx.drawImage(img, 0, 0, w, h);

    const src = cCtx.getImageData(0, 0, w, h).data;

    const metalCanvas = document.createElement("canvas");
    metalCanvas.width = w;
    metalCanvas.height = h;
    const mCtx = metalCanvas.getContext("2d")!;
    const mImg = mCtx.createImageData(w, h);

    const roughCanvas = document.createElement("canvas");
    roughCanvas.width = w;
    roughCanvas.height = h;
    const rCtx = roughCanvas.getContext("2d")!;
    const rImg = rCtx.createImageData(w, h);

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = w;
    bumpCanvas.height = h;
    const bCtx = bumpCanvas.getContext("2d")!;
    const bImg = bCtx.createImageData(w, h);

    for (let i = 0; i < src.length; i += 4) {
      const r = src[i] / 255;
      const g = src[i + 1] / 255;
      const b = src[i + 2] / 255;

      // Detect engraved gold-leaf pixels via perceptual luminance + warm R > B chroma
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const warmth = Math.max(0, Math.min(1, (r - b) * 2.4));
      const foil = Math.max(
        0,
        Math.min(1, ((luma - 0.18) / 0.45) * (0.42 + 0.58 * warmth)),
      );

      // Gold lines -> metallic (245), glossy (48), raised embossed bump (225)
      // Dark parchment -> non-metallic (14), velvet matte (218), recessed base (118)
      const metalByte = Math.round(14 + foil * 236);
      const roughByte = Math.round(218 - foil * 172);
      const bumpByte = Math.round(118 + foil * 112);

      mImg.data[i] = metalByte;
      mImg.data[i + 1] = metalByte;
      mImg.data[i + 2] = metalByte;
      mImg.data[i + 3] = 255;

      rImg.data[i] = roughByte;
      rImg.data[i + 1] = roughByte;
      rImg.data[i + 2] = roughByte;
      rImg.data[i + 3] = 255;

      bImg.data[i] = bumpByte;
      bImg.data[i + 1] = bumpByte;
      bImg.data[i + 2] = bumpByte;
      bImg.data[i + 3] = 255;
    }

    mCtx.putImageData(mImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);

    const mapTex = new THREE.CanvasTexture(colorCanvas);
    mapTex.colorSpace = THREE.SRGBColorSpace;
    mapTex.anisotropy = anisotropy;

    const metalTex = new THREE.CanvasTexture(metalCanvas);
    metalTex.anisotropy = anisotropy;

    const roughTex = new THREE.CanvasTexture(roughCanvas);
    roughTex.anisotropy = anisotropy;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.anisotropy = anisotropy;

    textures.push(mapTex, metalTex, roughTex, bumpTex);

    mat.map = mapTex;
    mat.emissiveMap = mapTex;
    mat.emissive.setHex(0xffe4aa);
    mat.emissiveIntensity = 0.24;
    mat.metalnessMap = metalTex;
    mat.roughnessMap = roughTex;
    mat.bumpMap = bumpTex;
    mat.bumpScale = 0.018;
    mat.needsUpdate = true;
    onReady?.();
  };

  img.onload = populateFromImage;
  img.src = url;
  if (img.complete && img.naturalWidth > 0) {
    populateFromImage();
  }

  return {
    material: mat,
    dispose: () => {
      disposed = true;
      for (const t of textures) t.dispose();
      mat.dispose();
    },
  };
}

/**
 * Interactive 3D Foil-Stamped Tarot Inspection Modal.
 * Renders the engraved Tarot artwork on a physical gilded-edge 3D card with real embossed
 * metallic gold-foil PBR maps, beveled brass outer trim, dual counter-rotating astrolabe halos,
 * and drifting golden dust motes.
 */
export function TarotCard3DModal({ arcana, onClose }: TarotCard3DModalProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [flippedBack, setFlippedBack] = useState(false);
  const [webglFailed, setWebglFailed] = useState<boolean>(() => !isWebGLAvailable());
  const flippedRef = useRef(flippedBack);
  flippedRef.current = flippedBack;

  useEffect(() => {
    if (webglFailed) return;
    const container = stageRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const rect = container.getBoundingClientRect();
    let width = Math.max(220, rect.width || 320);
    let height = Math.max(280, rect.height || 400);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.className = "ww-tarot3d-canvas";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envHandle = createArcaneStudioEnv(renderer);
    scene.environment = envHandle.envMap;
    scene.environmentIntensity = 0.95;

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 30);
    camera.position.set(0, 0, 5.95);

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const frontCard = buildFoilCardMaterial(arcana.image, maxAniso);
    const backCard = buildFoilCardMaterial(TAROT_BACK_IMAGE, maxAniso);

    // Forged metallic antique gold-leaf card thickness rim
    const goldRimMat = new THREE.MeshStandardMaterial({
      color: 0xebc674,
      metalness: 0.94,
      roughness: 0.22,
      emissive: 0x4f360c,
      emissiveIntensity: 0.36,
    });

    // Physical Tarot Card (3:4 proportion with substantial forged gold edge)
    const cardW = 2.12;
    const cardH = 2.84;
    const cardD = 0.086;
    const cardGeo = new THREE.BoxGeometry(cardW, cardH, cardD);
    const cardMesh = new THREE.Mesh(cardGeo, [
      goldRimMat,
      goldRimMat,
      goldRimMat,
      goldRimMat,
      frontCard.material,
      backCard.material,
    ]);

    // Delicate raised metallic gold edge bevel bars framing the card silhouette in 3D
    const bevelGeos: THREE.BufferGeometry[] = [];
    const cardPivot = new THREE.Group();
    cardPivot.add(cardMesh);

    const barTopBotGeo = new THREE.BoxGeometry(cardW + 0.036, 0.028, cardD + 0.016);
    const barSideGeo = new THREE.BoxGeometry(0.028, cardH + 0.036, cardD + 0.016);
    bevelGeos.push(barTopBotGeo, barSideGeo);

    const topBar = new THREE.Mesh(barTopBotGeo, goldRimMat);
    topBar.position.y = cardH / 2 + 0.008;
    const botBar = new THREE.Mesh(barTopBotGeo, goldRimMat);
    botBar.position.y = -(cardH / 2 + 0.008);
    const leftBar = new THREE.Mesh(barSideGeo, goldRimMat);
    leftBar.position.x = -(cardW / 2 + 0.008);
    const rightBar = new THREE.Mesh(barSideGeo, goldRimMat);
    rightBar.position.x = cardW / 2 + 0.008;
    cardPivot.add(topBar, botBar, leftBar, rightBar);

    scene.add(cardPivot);

    // Dual counter-rotating engraved antique-brass astrolabe halos behind the levitating Tarot card
    const haloGeo = new THREE.TorusGeometry(1.76, 0.012, 10, 96);
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0xe6c478,
      metalness: 0.92,
      roughness: 0.24,
      emissive: 0x453210,
      emissiveIntensity: 0.32,
      transparent: true,
      opacity: 0.68,
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.position.z = -0.45;
    scene.add(haloMesh);

    const innerHaloGeo = new THREE.TorusGeometry(1.5, 0.006, 8, 84);
    const innerHaloMat = new THREE.MeshBasicMaterial({
      color: 0xd4af63,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
    });
    const innerHaloMesh = new THREE.Mesh(innerHaloGeo, innerHaloMat);
    innerHaloMesh.position.z = -0.38;
    scene.add(innerHaloMesh);

    // Floating golden foil dust motes drifting softly around the collector stage
    const glowTex = createSoftGlowTexture();
    const moteCount = 64;
    const motePositions = new Float32Array(moteCount * 3);
    const motePhases = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.85 + Math.random() * 1.9;
      motePositions[i * 3] = Math.cos(a) * r;
      motePositions[i * 3 + 1] = (Math.random() - 0.5) * 3.4;
      motePositions[i * 3 + 2] = -0.9 + Math.random() * 1.1;
      motePhases[i] = Math.random() * Math.PI * 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      size: 0.052,
      map: glowTex,
      color: 0xf4d58d,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motePoints = new THREE.Points(moteGeo, moteMat);
    scene.add(motePoints);

    // Balanced studio lighting rig so gold-foil lines & beveled edges shimmer brilliantly
    const hemiLight = new THREE.HemisphereLight(0xfff0d0, 0x201c32, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe8b8, 2.8);
    keyLight.position.set(2.8, 3.6, 5.2);
    scene.add(keyLight);

    const sweepLight = new THREE.PointLight(0xffdfa0, 3.2, 12, 1.4);
    sweepLight.position.set(-1.8, 1.4, 3.4);
    scene.add(sweepLight);

    const rimLight = new THREE.DirectionalLight(0x88a0f8, 1.65);
    rimLight.position.set(-4.0, -1.6, -2.2);
    scene.add(rimLight);

    // Interactive tilt & drag rotation state (starts immediately at sculpted 3D showcase angle!)
    let dragYaw = 0;
    let dragPitch = 0;
    let hoverX = 0;
    let hoverY = 0;
    let curYaw = -0.26;
    let curPitch = -0.06;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      e.stopPropagation();
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        hoverX = ((e.clientX - r.left) / r.width) * 2 - 1;
        hoverY = ((e.clientY - r.top) / r.height) * 2 - 1;
      }
      if (dragging) {
        dragYaw += (e.clientX - lastX) * 0.012;
        dragPitch = THREE.MathUtils.clamp(dragPitch + (e.clientY - lastY) * 0.008, -0.55, 0.55);
        lastX = e.clientX;
        lastY = e.clientY;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      renderer.domElement.releasePointerCapture?.(e.pointerId);
    };

    const onPointerLeave = () => {
      hoverX = 0;
      hoverY = 0;
    };

    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", onPointerDown);
    dom.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    dom.addEventListener("pointerleave", onPointerLeave);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          width = Math.max(200, Math.round(entry.contentRect.width));
          height = Math.max(240, Math.round(entry.contentRect.height));
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
          renderer.setSize(width, height, false);
        }
      });
      ro.observe(container);
    }

    const clock = new THREE.Clock();
    let rafId = 0;
    let disposed = false;

    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      const damp = 1 - Math.exp(-7.5 * dt);

      if (!dragging) {
        dragPitch = THREE.MathUtils.lerp(dragPitch, 0, 1 - Math.exp(-3.0 * dt));
      }

      const flipTarget = flippedRef.current ? Math.PI : 0;
      // Showcases the lit +X forged gold side edge + diagonal specular foil shimmer immediately!
      const idleShowcaseYaw = -0.26 + Math.sin(t * 0.72) * 0.08;
      const idleShowcasePitch = -0.05 + Math.cos(t * 0.52) * 0.035;
      const targetYaw = flipTarget + dragYaw + hoverX * 0.34 + idleShowcaseYaw;
      const targetPitch = dragPitch + hoverY * 0.24 + idleShowcasePitch;

      curYaw = THREE.MathUtils.lerp(curYaw, targetYaw, damp);
      curPitch = THREE.MathUtils.lerp(curPitch, targetPitch, damp);

      cardPivot.rotation.y = curYaw;
      cardPivot.rotation.x = curPitch;
      cardPivot.position.y = Math.sin(t * 1.4) * 0.068;

      // Gently sweep studio specular catchlight across the embossed gold leaf lines
      sweepLight.position.x = Math.sin(t * 0.85) * 2.4 + hoverX * 1.4;
      sweepLight.position.y = Math.cos(t * 0.65) * 1.6 - hoverY * 1.2;

      haloMesh.rotation.z = t * 0.14;
      haloMesh.rotation.x = Math.sin(t * 0.4) * 0.12;
      innerHaloMesh.rotation.z = -t * 0.2;
      innerHaloMesh.rotation.y = Math.cos(t * 0.35) * 0.15;

      const mPos = moteGeo.getAttribute("position") as THREE.BufferAttribute;
      const mArr = mPos.array as Float32Array;
      for (let i = 0; i < moteCount; i++) {
        mArr[i * 3 + 1] += 0.14 * dt;
        mArr[i * 3] += Math.sin(t * 0.7 + motePhases[i]) * 0.06 * dt;
        if (mArr[i * 3 + 1] > 1.75) mArr[i * 3 + 1] = -1.75;
      }
      mPos.needsUpdate = true;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      dom.removeEventListener("pointerdown", onPointerDown);
      dom.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      dom.removeEventListener("pointerleave", onPointerLeave);
      cardGeo.dispose();
      for (const g of bevelGeos) g.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      innerHaloGeo.dispose();
      innerHaloMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      glowTex.dispose();
      goldRimMat.dispose();
      frontCard.dispose();
      backCard.dispose();
      envHandle.dispose();
      renderer.dispose();
      if (dom.parentElement === container) {
        container.removeChild(dom);
      }
    };
  }, [arcana.image, webglFailed]);

  return (
    <div
      className="ww-tarot-modal"
      role="dialog"
      aria-modal="true"
      aria-label="底牌立绘鉴赏"
      onClick={onClose}
    >
      <div className="ww-arcana-latin">{arcana.latinTitle}</div>

      {webglFailed ? (
        <div
          className="ww-modal-card-frame"
          onClick={(e) => e.stopPropagation()}
        >
          <img
            src={flippedBack ? TAROT_BACK_IMAGE : arcana.image}
            alt={flippedBack ? "塔罗牌背" : arcana.cnTitle}
          />
        </div>
      ) : (
        <div
          ref={stageRef}
          className="ww-tarot3d-stage"
          onClick={(e) => e.stopPropagation()}
          title="移动或拖拽以鉴赏 3D 烫金浮雕反光"
        />
      )}

      <div className="ww-modal-card-title">{arcana.cnTitle}</div>
      <div className="ww-modal-card-motto">{arcana.motto}</div>

      <div className="ww-modal-actions" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="ww-ghost-chip"
          onClick={() => setFlippedBack((v) => !v)}
        >
          {flippedBack ? "翻回牌面" : "翻转牌背"}
        </button>
        <button
          type="button"
          className="ww-ghost-chip"
          autoFocus
          onClick={onClose}
        >
          收起立绘 · Esc
        </button>
      </div>
    </div>
  );
}
