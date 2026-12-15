import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { TAROT_BACK_IMAGE } from "../tarotArt";
import type { RoleArcanaMeta } from "../tarotArt";
import { createFoilTarotMaterial } from "./shaders";
import { createArcaneStudioEnv } from "./studioEnv";
import { isWebGLAvailable } from "./webglDetect";

export interface TarotCard3DModalProps {
  arcana: RoleArcanaMeta;
  onClose: () => void;
}

/**
 * Interactive 3D Foil-Stamped Tarot Inspection Modal.
 * Renders the engraved Tarot artwork on a physical gilded-edge 3D card with a view-dependent
 * metallic gold-foil shimmer shader. Supports pointer hover tilt, click-and-drag 360° flip
 * to inspect the card back, and seamless fallback to the 2D card frame when WebGL is unavailable.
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
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.className = "ww-tarot3d-canvas";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envHandle = createArcaneStudioEnv(renderer);
    scene.environment = envHandle.envMap;

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 30);
    camera.position.set(0, 0, 5.85);

    const loader = new THREE.TextureLoader();
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const frontTex = loader.load(arcana.image);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.anisotropy = maxAniso;

    const backTex = loader.load(TAROT_BACK_IMAGE);
    backTex.colorSpace = THREE.SRGBColorSpace;
    backTex.anisotropy = maxAniso;

    const frontFoilMat = createFoilTarotMaterial(frontTex);
    const backFoilMat = createFoilTarotMaterial(backTex);

    // Gilded metallic gold-leaf card thickness rim
    const goldRimMat = new THREE.MeshStandardMaterial({
      color: 0xe6c16d,
      metalness: 0.96,
      roughness: 0.18,
      emissive: 0x3b2809,
      emissiveIntensity: 0.35,
    });

    // Physical Tarot Card (3:4 proportion with thin metallic gold edge)
    const cardGeo = new THREE.BoxGeometry(2.04, 2.72, 0.055);
    const cardMesh = new THREE.Mesh(cardGeo, [
      goldRimMat,
      goldRimMat,
      goldRimMat,
      goldRimMat,
      frontFoilMat,
      backFoilMat,
    ]);

    // Delicate floating outer brass halo ring framing the levitating card cleanly inside stage bounds
    const haloGeo = new THREE.TorusGeometry(1.62, 0.009, 10, 96);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xd4af63,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.position.z = -0.35;
    scene.add(haloMesh);

    const cardPivot = new THREE.Group();
    cardPivot.add(cardMesh);
    scene.add(cardPivot);

    // Warm key & rim lights for metallic gold card edge catchlights
    const keyLight = new THREE.DirectionalLight(0xffe6b3, 2.8);
    keyLight.position.set(3, 4, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa393f5, 1.4);
    rimLight.position.set(-4, -2, -3);
    scene.add(rimLight);

    // Interactive tilt & drag rotation state
    let dragYaw = 0;
    let dragPitch = 0;
    let hoverX = 0;
    let hoverY = 0;
    let curYaw = 0;
    let curPitch = 0;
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

      // Gentle return of drag pitch while preserving manual flip + hover sheen
      if (!dragging) {
        dragPitch = THREE.MathUtils.lerp(dragPitch, 0, 1 - Math.exp(-3.0 * dt));
      }

      const flipTarget = flippedRef.current ? Math.PI : 0;
      const targetYaw = flipTarget + dragYaw + hoverX * 0.28 + Math.sin(t * 0.7) * 0.05;
      const targetPitch = dragPitch + hoverY * 0.22 + Math.cos(t * 0.55) * 0.03;

      curYaw = THREE.MathUtils.lerp(curYaw, targetYaw, damp);
      curPitch = THREE.MathUtils.lerp(curPitch, targetPitch, damp);

      cardPivot.rotation.y = curYaw;
      cardPivot.rotation.x = curPitch;
      cardPivot.position.y = Math.sin(t * 1.45) * 0.075;
      haloMesh.rotation.z = t * 0.16;

      frontFoilMat.uniforms.uTime.value = t;
      frontFoilMat.uniforms.uTilt.value.set(
        Math.sin(curYaw) + hoverX * 0.6,
        Math.sin(curPitch) + hoverY * 0.6,
      );
      backFoilMat.uniforms.uTime.value = t;
      backFoilMat.uniforms.uTilt.value.set(
        -Math.sin(curYaw) + hoverX * 0.6,
        Math.sin(curPitch) + hoverY * 0.6,
      );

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
      haloGeo.dispose();
      haloMat.dispose();
      goldRimMat.dispose();
      frontFoilMat.dispose();
      backFoilMat.dispose();
      frontTex.dispose();
      backTex.dispose();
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
