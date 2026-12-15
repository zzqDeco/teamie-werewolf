import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ROLE_ARCANA, TAROT_BACK_IMAGE } from "../tarotArt";
import type { Phase, Role, SeatView } from "../types";
import { buildGothicCouncilHall } from "./GothicHallBuilder";
import type { GothicHallRefs } from "./GothicHallBuilder";
import { createEnamelCrestTexture, createSoftGlowTexture } from "./proceduralTextures";
import { buildSeatedCouncilRigs } from "./SeatedFiguresBuilder";
import type { SeatedPlayerRig, SeatsBuildResult } from "./SeatedFiguresBuilder";
import {
  CinematicFinishShader,
  createAimArcMaterial,
  createVolumetricBeamMaterial,
} from "./shaders";
import { createArcaneStudioEnv } from "./studioEnv";

export type RenderQuality = "ultra" | "balanced";
export type CameraPOVMode = "seated" | "overview";

export interface RoundtableSeatVisual {
  seatNum: number;
  seat: SeatView | null;
  initials: string;
  enamelHex: string;
  showPortrait: boolean;
  knownRole?: Role;
  interactive: boolean;
  isAimed: boolean;
  isDangerAim: boolean;
  isInspected: boolean;
  isSpeaking: boolean;
  isMe: boolean;
}

export interface RoundtableSceneState {
  phase: Phase;
  totalSlots: number;
  mySeat?: number;
  seats: RoundtableSeatVisual[];
  currentSpeakerSeat?: number;
  aimedSeat: number | null;
  isDangerAim: boolean;
  showTimer: boolean;
  countdownPct: number;
  isUrgent: boolean;
  winner?: "WOLF" | "GOOD";
  cameraMode: CameraPOVMode;
  quality: RenderQuality;
}

export interface RoundtableEngineCallbacks {
  onSeatClick: (seatNum: number) => void;
  onSeatHover?: (seatNum: number | null) => void;
  onContextLost?: () => void;
  getBadgeElement: (seatNum: number) => HTMLElement | null;
  getCoreElement: () => HTMLElement | null;
}

interface PhaseAtmosphere {
  bg: THREE.Color;
  fog: THREE.Color;
  fogDensity: number;
  skyZenith: THREE.Color;
  skyHorizon: THREE.Color;
  moonColor: THREE.Color;
  nightFactor: number;
  windowGlow: THREE.Color;
  windowGlowIntensity: number;
  godRayColor: THREE.Color;
  godRayOpacity: number;
  keyColor: THREE.Color;
  keyIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  chandelierIntensity: number;
  brazierIntensity: number;
  coreColor: THREE.Color;
  mistColor: THREE.Color;
  mistOpacity: number;
  particleColor: THREE.Color;
  candleOuter: THREE.Color;
}

const PHASE_ATMOSPHERES: Record<Phase, PhaseAtmosphere> = {
  LOBBY: {
    bg: new THREE.Color(0x0b0a12),
    fog: new THREE.Color(0x0d0b14),
    fogDensity: 0.032,
    skyZenith: new THREE.Color(0x0b1024),
    skyHorizon: new THREE.Color(0x28213e),
    moonColor: new THREE.Color(0xf4deb0),
    nightFactor: 0.72,
    windowGlow: new THREE.Color(0xb8a8e6),
    windowGlowIntensity: 0.95,
    godRayColor: new THREE.Color(0xe6c88a),
    godRayOpacity: 0.16,
    keyColor: new THREE.Color(0xffdfa6),
    keyIntensity: 2.35,
    rimColor: new THREE.Color(0xd9a85c),
    rimIntensity: 1.45,
    chandelierIntensity: 4.8,
    brazierIntensity: 2.9,
    coreColor: new THREE.Color(0xf0c975),
    mistColor: new THREE.Color(0xc89f54),
    mistOpacity: 0.12,
    particleColor: new THREE.Color(0xf6d98e),
    candleOuter: new THREE.Color(0xff9f42),
  },
  NIGHT: {
    bg: new THREE.Color(0x05060e),
    fog: new THREE.Color(0x080916),
    fogDensity: 0.044,
    skyZenith: new THREE.Color(0x040716),
    skyHorizon: new THREE.Color(0x16183a),
    moonColor: new THREE.Color(0xc8d8ff),
    nightFactor: 1.0,
    windowGlow: new THREE.Color(0x8ea6ff),
    windowGlowIntensity: 1.45,
    godRayColor: new THREE.Color(0x88a2ff),
    godRayOpacity: 0.28,
    keyColor: new THREE.Color(0x8da6ff),
    keyIntensity: 1.65,
    rimColor: new THREE.Color(0xd9445b),
    rimIntensity: 1.95,
    chandelierIntensity: 1.75,
    brazierIntensity: 1.8,
    coreColor: new THREE.Color(0xa68cf8),
    mistColor: new THREE.Color(0x6c52c9),
    mistOpacity: 0.34,
    particleColor: new THREE.Color(0xc5a2ff),
    candleOuter: new THREE.Color(0xc270ff),
  },
  DAY_ANNOUNCE: {
    bg: new THREE.Color(0x120e15),
    fog: new THREE.Color(0x141019),
    fogDensity: 0.026,
    skyZenith: new THREE.Color(0x28294a),
    skyHorizon: new THREE.Color(0xa86c48),
    moonColor: new THREE.Color(0xffe09c),
    nightFactor: 0.15,
    windowGlow: new THREE.Color(0xffd796),
    windowGlowIntensity: 1.65,
    godRayColor: new THREE.Color(0xffda8c),
    godRayOpacity: 0.3,
    keyColor: new THREE.Color(0xffe8b8),
    keyIntensity: 3.15,
    rimColor: new THREE.Color(0xf0bd6a),
    rimIntensity: 1.75,
    chandelierIntensity: 5.2,
    brazierIntensity: 2.4,
    coreColor: new THREE.Color(0xffdf8c),
    mistColor: new THREE.Color(0xd9ae62),
    mistOpacity: 0.1,
    particleColor: new THREE.Color(0xffe6a6),
    candleOuter: new THREE.Color(0xffa748),
  },
  DAY_SPEECH: {
    bg: new THREE.Color(0x0f0d16),
    fog: new THREE.Color(0x120f19),
    fogDensity: 0.028,
    skyZenith: new THREE.Color(0x242848),
    skyHorizon: new THREE.Color(0x8c6348),
    moonColor: new THREE.Color(0xffe4a8),
    nightFactor: 0.12,
    windowGlow: new THREE.Color(0xf5cfa0),
    windowGlowIntensity: 1.45,
    godRayColor: new THREE.Color(0xf7d48e),
    godRayOpacity: 0.24,
    keyColor: new THREE.Color(0xffe2ac),
    keyIntensity: 2.75,
    rimColor: new THREE.Color(0xe6b663),
    rimIntensity: 1.65,
    chandelierIntensity: 4.5,
    brazierIntensity: 2.6,
    coreColor: new THREE.Color(0xf4d282),
    mistColor: new THREE.Color(0xcba258),
    mistOpacity: 0.09,
    particleColor: new THREE.Color(0xf8db95),
    candleOuter: new THREE.Color(0xff9e3d),
  },
  DAY_VOTE: {
    bg: new THREE.Color(0x11080d),
    fog: new THREE.Color(0x140a10),
    fogDensity: 0.036,
    skyZenith: new THREE.Color(0x180b18),
    skyHorizon: new THREE.Color(0x6e1f2d),
    moonColor: new THREE.Color(0xff6b7a),
    nightFactor: 0.6,
    windowGlow: new THREE.Color(0xe86e7e),
    windowGlowIntensity: 1.35,
    godRayColor: new THREE.Color(0xe85a6a),
    godRayOpacity: 0.25,
    keyColor: new THREE.Color(0xffcba0),
    keyIntensity: 2.4,
    rimColor: new THREE.Color(0xe6485b),
    rimIntensity: 2.45,
    chandelierIntensity: 3.1,
    brazierIntensity: 3.4,
    coreColor: new THREE.Color(0xe85668),
    mistColor: new THREE.Color(0xc23c52),
    mistOpacity: 0.24,
    particleColor: new THREE.Color(0xff967d),
    candleOuter: new THREE.Color(0xff6a4a),
  },
  GAME_OVER: {
    bg: new THREE.Color(0x0d0b14),
    fog: new THREE.Color(0x0f0d18),
    fogDensity: 0.028,
    skyZenith: new THREE.Color(0x182040),
    skyHorizon: new THREE.Color(0x4c6858),
    moonColor: new THREE.Color(0xffe8a6),
    nightFactor: 0.35,
    windowGlow: new THREE.Color(0xa6f0c8),
    windowGlowIntensity: 1.5,
    godRayColor: new THREE.Color(0x9be8bd),
    godRayOpacity: 0.26,
    keyColor: new THREE.Color(0xffe9b5),
    keyIntensity: 3.0,
    rimColor: new THREE.Color(0x7ce0a8),
    rimIntensity: 2.0,
    chandelierIntensity: 5.5,
    brazierIntensity: 2.8,
    coreColor: new THREE.Color(0x7ce0a8),
    mistColor: new THREE.Color(0x62c48c),
    mistOpacity: 0.2,
    particleColor: new THREE.Color(0xffe8a3),
    candleOuter: new THREE.Color(0xffbe5c),
  },
};

const OVERVIEW_BASE_POLAR = 1.08;
const OVERVIEW_MIN_POLAR = 0.56;
const OVERVIEW_MAX_POLAR = 1.28;

function normalizeAngle(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

export class RoundtableEngine {
  private container: HTMLElement;
  private callbacks: RoundtableEngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private finishPass: ShaderPass | null = null;

  private envHandle: { envMap: THREE.Texture; dispose: () => void };
  private hall: GothicHallRefs;
  private glowTex: THREE.CanvasTexture;
  private roleTextures = new Map<string, THREE.Texture>();
  private enamelTextures = new Map<string, THREE.CanvasTexture>();
  private textureLoader = new THREE.TextureLoader();

  // Dynamic Effect Resources
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  // Lighting
  private ambientLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private coreLight: THREE.PointLight;
  private speakerLight: THREE.PointLight;

  // Dynamic Scene Effects
  private beamMesh!: THREE.Mesh;
  private beamMat!: THREE.ShaderMaterial;
  private aimArcMesh: THREE.Mesh | null = null;
  private aimArcMat!: THREE.ShaderMaterial;
  private aimArcKey = "";
  private particlePoints!: THREE.Points;
  private particleMat!: THREE.PointsMaterial;
  private particleSpeeds!: Float32Array;
  private particlePhases!: Float32Array;
  private particleCount = 190;

  // Seated Figures & Gothic Chairs
  private seatsGroup = new THREE.Group();
  private seatsBuild: SeatsBuildResult | null = null;
  private seatRigs = new Map<number, SeatedPlayerRig>();
  private currentTotalSlots = 0;

  // State & Animation
  private state: RoundtableSceneState | null = null;
  private quality: RenderQuality;
  private width = 400;
  private height = 400;
  private rafId = 0;
  private disposed = false;
  private paused = false;
  private clock = new THREE.Clock();
  private elapsed = 0;

  // Camera Director (Smooth interpolation between First-Person Seated POV & Elevated Hall Overview)
  private currentCamPos = new THREE.Vector3(0, 4.8, 7.6);
  private targetCamPos = new THREE.Vector3(0, 4.8, 7.6);
  private currentLookAt = new THREE.Vector3(0, 0.45, 0);
  private targetLookAt = new THREE.Vector3(0, 0.45, 0);
  private currentFov = 46;
  private targetFov = 46;

  // User camera offsets (orbit in overview, head-look in seated POV)
  private overviewAzimuth = 0;
  private overviewPolar = OVERVIEW_BASE_POLAR;
  private seatedYawOffset = 0;
  private seatedPitchOffset = 0;
  private pointerParallax = new THREE.Vector2(0, 0);
  private smoothParallax = new THREE.Vector2(0, 0);

  // Live damped atmosphere state
  private curBg = new THREE.Color(0x0b0a12);
  private curFog = new THREE.Color(0x0d0b14);
  private curCoreCol = new THREE.Color(0xf0c975);
  private curMistCol = new THREE.Color(0xc89f54);
  private curMistOpacity = 0.12;
  private curBeamOpacity = 0;
  private curBeamPos = new THREE.Vector3(0, 0, 0);
  private curAimOpacity = 0;

  // Pointer interaction (short click selects seat; drag looks around / orbits)
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private hoveredSeat: number | null = null;
  private isPointerDown = false;
  private isDraggingCamera = false;
  private downPos = new THREE.Vector2();
  private lastDragPos = new THREE.Vector2();

  // Temp vectors for zero-GC animation frames
  private tmpVec = new THREE.Vector3();
  private tmpVec2 = new THREE.Vector3();

  // Listeners
  private resizeObserver: ResizeObserver | null = null;
  private boundOnPointerMove: (e: PointerEvent) => void;
  private boundOnPointerDown: (e: PointerEvent) => void;
  private boundOnPointerUp: (e: PointerEvent) => void;
  private boundOnPointerLeave: () => void;
  private boundOnDoubleClick: () => void;
  private boundOnVisibilityChange: () => void;
  private boundOnContextLost: (e: Event) => void;

  constructor(
    container: HTMLElement,
    initialState: RoundtableSceneState,
    callbacks: RoundtableEngineCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.quality = initialState.quality;

    const rect = container.getBoundingClientRect();
    this.width = Math.max(240, rect.width || 400);
    this.height = Math.max(240, rect.height || 400);

    // 1. WebGLRenderer (ACESFilmic Tone Mapping + PCFSoft Shadows)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = this.quality === "ultra";
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(this.getTargetDpr());
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.domElement.className = "ww-3d-canvas";
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Fog & Procedural Offline HDR Studio IBL
    this.scene = new THREE.Scene();
    this.scene.background = this.curBg.clone();
    this.scene.fog = new THREE.FogExp2(this.curFog.getHex(), 0.032);

    this.envHandle = createArcaneStudioEnv(this.renderer);
    this.scene.environment = this.envHandle.envMap;
    this.scene.environmentIntensity = 1.05;

    // 3. Camera
    this.camera = new THREE.PerspectiveCamera(46, this.width / this.height, 0.15, 65);

    // 4. Preload local Tarot artwork textures + soft particle sprite
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.glowTex = createSoftGlowTexture();
    this.preloadTarotTextures(maxAniso);

    // 5. Build Complete 360° Gothic Cathedral Council Hall
    this.hall = buildGothicCouncilHall(maxAniso, this.quality === "ultra");
    this.scene.add(this.hall.group);

    // 6. Core Architectural Lighting Rig
    this.ambientLight = new THREE.HemisphereLight(0xa49de2, 0x1a1420, 0.72);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xffdfa6, 2.35);
    this.keyLight.position.set(-4.5, 8.2, 5.0);
    this.keyLight.castShadow = this.quality === "ultra";
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 24;
    this.keyLight.shadow.camera.left = -6.5;
    this.keyLight.shadow.camera.right = 6.5;
    this.keyLight.shadow.camera.top = 6.5;
    this.keyLight.shadow.camera.bottom = -6.5;
    this.keyLight.shadow.bias = -0.0006;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xd9a85c, 1.45);
    this.rimLight.position.set(5.2, 5.6, -6.2);
    this.scene.add(this.rimLight);

    this.coreLight = new THREE.PointLight(0xf0c975, 1.35, 8.5, 1.75);
    this.coreLight.position.set(0, 0.85, 0);
    this.scene.add(this.coreLight);

    this.speakerLight = new THREE.PointLight(0xffe19c, 0, 6.2, 1.6);
    this.speakerLight.position.set(0, 2.4, 0);
    this.scene.add(this.speakerLight);

    // 7. Build Volumetric Speaker Beam, Aim Arc & Floating Cathedral Dust Motes
    this.buildDynamicEffects();
    this.scene.add(this.seatsGroup);

    // 8. Build Selective Bloom Post-Processing Pipeline
    this.rebuildComposer();

    // 9. Sync initial state & snap initial camera cleanly without jarring fly-in on first frame
    this.updateState(initialState);
    this.computeTargetCamera();
    this.currentCamPos.copy(this.targetCamPos);
    this.currentLookAt.copy(this.targetLookAt);
    this.currentFov = this.targetFov;
    this.applyCamera();

    // 10. Events & ResizeObserver
    this.boundOnPointerMove = this.onPointerMove.bind(this);
    this.boundOnPointerDown = this.onPointerDown.bind(this);
    this.boundOnPointerUp = this.onPointerUp.bind(this);
    this.boundOnPointerLeave = this.onPointerLeave.bind(this);
    this.boundOnDoubleClick = this.resetCameraAngle.bind(this);
    this.boundOnVisibilityChange = this.onVisibilityChange.bind(this);
    this.boundOnContextLost = this.onContextLost.bind(this);

    const dom = this.renderer.domElement;
    dom.addEventListener("pointermove", this.boundOnPointerMove);
    dom.addEventListener("pointerdown", this.boundOnPointerDown);
    window.addEventListener("pointerup", this.boundOnPointerUp);
    dom.addEventListener("pointerleave", this.boundOnPointerLeave);
    dom.addEventListener("dblclick", this.boundOnDoubleClick);
    dom.addEventListener("webglcontextlost", this.boundOnContextLost, false);
    document.addEventListener("visibilitychange", this.boundOnVisibilityChange);

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          this.resize(entry.contentRect.width, entry.contentRect.height);
        }
      });
      this.resizeObserver.observe(this.container);
    }

    this.clock.start();
    this.animate();
  }

  private getTargetDpr(): number {
    const raw = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    return this.quality === "ultra" ? Math.min(raw, 2) : Math.min(raw, 1.5);
  }

  private preloadTarotTextures(anisotropy: number) {
    const loadOne = (key: string, url: string) => {
      const tex = this.textureLoader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = anisotropy;
      this.roleTextures.set(key, tex);
    };
    loadOne("BACK", TAROT_BACK_IMAGE);
    for (const [role, meta] of Object.entries(ROLE_ARCANA)) {
      loadOne(role, meta.image);
    }
  }

  private buildDynamicEffects() {
    // Volumetric cathedral spotlight beam illuminating active speaker
    this.beamMat = createVolumetricBeamMaterial();
    this.disposableMats.push(this.beamMat);
    const beamGeo = new THREE.CylinderGeometry(0.24, 1.18, 6.2, 32, 1, true);
    beamGeo.translate(0, 3.1, 0);
    this.disposableGeos.push(beamGeo);
    this.beamMesh = new THREE.Mesh(beamGeo, this.beamMat);
    this.beamMesh.position.y = -0.82;
    this.beamMesh.visible = false;
    this.scene.add(this.beamMesh);

    // Glowing Bezier aiming arc material
    this.aimArcMat = createAimArcMaterial();
    this.disposableMats.push(this.aimArcMat);

    // Floating Cathedral Dust / Arcane Sparks filling the entire hall
    this.particleCount = this.quality === "ultra" ? 190 : 96;
    const positions = new Float32Array(this.particleCount * 3);
    this.particleSpeeds = new Float32Array(this.particleCount);
    this.particlePhases = new Float32Array(this.particleCount);

    for (let i = 0; i < this.particleCount; i++) {
      const r = 0.6 + Math.random() * 8.2;
      const a = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = -0.6 + Math.random() * 6.4;
      positions[i * 3 + 2] = Math.sin(a) * r;
      this.particleSpeeds[i] = 0.12 + Math.random() * 0.24;
      this.particlePhases[i] = Math.random() * Math.PI * 2;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.disposableGeos.push(pGeo);

    this.particleMat = new THREE.PointsMaterial({
      size: 0.11,
      map: this.glowTex,
      color: 0xf6d98e,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.disposableMats.push(this.particleMat);

    this.particlePoints = new THREE.Points(pGeo, this.particleMat);
    this.scene.add(this.particlePoints);
  }

  private rebuildSeats(totalSlots: number) {
    if (this.seatsBuild) {
      this.seatsBuild.dispose();
      this.seatsBuild = null;
    }
    this.seatRigs.clear();
    while (this.seatsGroup.children.length > 0) {
      this.seatsGroup.remove(this.seatsGroup.children[0]);
    }

    this.currentTotalSlots = totalSlots;
    const built = buildSeatedCouncilRigs(
      this.seatsGroup,
      totalSlots,
      this.hall.walnutTex,
      this.hall.brassTex,
      this.roleTextures.get("BACK") ?? null,
    );
    this.seatsBuild = built;
    this.seatRigs = built.rigs;
  }

  private getOrCreateEnamelTexture(
    initials: string,
    enamelHex: string,
    alive: boolean,
    empty: boolean,
  ): THREE.CanvasTexture {
    const key = `${empty ? "E" : alive ? "A" : "D"}:${enamelHex}:${initials}`;
    let tex = this.enamelTextures.get(key);
    if (!tex) {
      tex = createEnamelCrestTexture(initials, enamelHex, alive, empty);
      this.enamelTextures.set(key, tex);
    }
    return tex;
  }

  private updateAimArc(aimedSeat: number | null, isDangerAim: boolean) {
    const key = aimedSeat ? `${aimedSeat}:${isDangerAim ? "D" : "G"}` : "";
    if (key === this.aimArcKey) return;
    this.aimArcKey = key;

    if (this.aimArcMesh) {
      this.scene.remove(this.aimArcMesh);
      this.aimArcMesh.geometry.dispose();
      this.aimArcMesh = null;
    }

    if (!aimedSeat) return;
    const rig = this.seatRigs.get(aimedSeat);
    if (!rig) return;

    const start = new THREE.Vector3(0, 0.52, 0);
    const end = new THREE.Vector3(rig.seatWorldPos.x, 0.42, rig.seatWorldPos.z);
    const mid = new THREE.Vector3(end.x * 0.52, 1.48, end.z * 0.52);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.025, 8, false);

    this.aimArcMat.uniforms.uColor.value.setHex(isDangerAim ? 0xf24e62 : 0xf6d58b);
    this.aimArcMesh = new THREE.Mesh(tubeGeo, this.aimArcMat);
    this.scene.add(this.aimArcMesh);
  }

  private isSeatedPOVActive(): boolean {
    if (!this.state) return false;
    return this.state.cameraMode === "seated" && this.state.mySeat !== undefined && this.seatRigs.has(this.state.mySeat);
  }

  public updateState(next: RoundtableSceneState) {
    const prevQuality = this.quality;
    const prevSeatedSeat = this.state?.mySeat;
    const prevCamMode = this.state?.cameraMode;
    this.state = next;

    if (next.quality !== prevQuality) {
      this.quality = next.quality;
      this.renderer.setPixelRatio(this.getTargetDpr());
      this.renderer.shadowMap.enabled = this.quality === "ultra";
      this.keyLight.castShadow = this.quality === "ultra";
      this.rebuildComposer();
    }

    if (next.totalSlots !== this.currentTotalSlots) {
      this.rebuildSeats(next.totalSlots);
    }

    // Reset user look offsets when switching POV mode or newly sitting down
    if (next.cameraMode !== prevCamMode || next.mySeat !== prevSeatedSeat) {
      this.seatedYawOffset = 0;
      this.seatedPitchOffset = 0;
    }

    const seatedPov = this.isSeatedPOVActive();

    for (const item of next.seats) {
      const rig = this.seatRigs.get(item.seatNum);
      if (!rig) continue;

      rig.interactive = item.interactive;
      const isEmpty = !item.seat;
      const isAlive = Boolean(item.seat?.alive);
      const isHovered = this.hoveredSeat === item.seatNum && item.interactive;
      const isOwnChairInSeatedPov = seatedPov && next.mySeat === item.seatNum;

      // Hide own gothic chair, figure & foreground plaque back when sitting in that chair in Seated POV!
      rig.chairGroup.visible = !isOwnChairInSeatedPov;
      rig.figureGroup.visible = !isEmpty && !isOwnChairInSeatedPov;
      rig.plaquePivot.visible = !isOwnChairInSeatedPov;

      // Chair slides slightly outward when empty, tucked cleanly to table when seated
      rig.targetChairPull = isEmpty ? 0.42 : 0.0;

      // Cloaked figure dramatic posture & glowing eyes
      if (!isAlive && !isEmpty) {
        // Eliminated: slumped quietly back with extinguished eyes & rising smoke wisp
        rig.targetLean = -0.34;
        rig.eyeLeftMat.color.setHex(0x16141d);
        rig.eyeRightMat.color.setHex(0x16141d);
        rig.cloakMat.emissive.setHex(0x000000);
        rig.cloakMat.emissiveIntensity = 0;
      } else {
        rig.targetLean = item.isSpeaking ? 0.16 : item.isAimed ? 0.07 : isHovered ? 0.04 : 0;
        const eyeCol =
          item.showPortrait && item.knownRole === "WEREWOLF"
            ? 0xff5a6e
            : item.isSpeaking
              ? 0xfff0b8
              : item.isAimed
                ? item.isDangerAim
                  ? 0xff6b7c
                  : 0xffe49e
                : 0xe6c87e;
        rig.eyeLeftMat.color.setHex(eyeCol);
        rig.eyeRightMat.color.setHex(eyeCol);
        rig.cloakMat.emissive.setHex(item.isAimed ? (item.isDangerAim ? 0x3b0c15 : 0x2f230a) : item.isSpeaking ? 0x261d0b : 0x000000);
        rig.cloakMat.emissiveIntensity = item.isAimed || item.isSpeaking ? 0.5 : 0;
      }

      // Standing tabletop plaque tilt & personal candlestick flame / smoke state
      rig.targetPlaqueTilt = isEmpty
        ? -0.62
        : !isAlive
          ? -0.92
          : item.isAimed || item.isSpeaking
            ? -0.16
            : -0.26;

      rig.candleGroup.visible = !isEmpty;
      rig.candleWax.scale.y = isAlive ? 1.0 : 0.46;
      rig.candleWax.position.y = isAlive ? 0.14 : 0.08;
      rig.targetFlameIntensity = isEmpty ? 0 : isAlive ? (item.isSpeaking || item.isAimed ? 1.42 : 1.05) : 0;
      rig.targetSmokeOpacity = !isEmpty && !isAlive ? 0.44 : 0;

      // Tabletop rune ring emphasis
      if (item.isAimed) {
        const col = item.isDangerAim ? 0xe84b5f : 0xf6d58b;
        rig.runeMat.color.setHex(col);
        rig.runeMat.opacity = 0.92;
      } else if (item.isSpeaking) {
        rig.runeMat.color.setHex(0xffe094);
        rig.runeMat.opacity = 0.82;
      } else if (item.isMe || item.isInspected) {
        rig.runeMat.color.setHex(0xd4af63);
        rig.runeMat.opacity = 0.46;
      } else if (!isAlive && !isEmpty) {
        rig.runeMat.color.setHex(0x4b4658);
        rig.runeMat.opacity = 0.12;
      } else {
        rig.runeMat.color.setHex(0xd4af63);
        rig.runeMat.opacity = isHovered ? 0.62 : isEmpty ? 0.08 : 0.22;
      }

      // Tabletop plaque face artwork (Tarot portrait when revealed, else cloisonné enamel crest)
      const desiredKey =
        item.showPortrait && item.knownRole
          ? `ROLE:${item.knownRole}:${isAlive ? 1 : 0}`
          : `ENAMEL:${isEmpty ? "E" : isAlive ? "A" : "D"}:${item.enamelHex}:${item.initials}`;

      if (desiredKey !== rig.textureKey) {
        rig.textureKey = desiredKey;
        if (item.showPortrait && item.knownRole) {
          const roleTex = this.roleTextures.get(item.knownRole) ?? null;
          rig.plaqueFaceMat.map = roleTex;
          rig.plaqueFaceMat.emissiveMap = roleTex;
          rig.plaqueFaceMat.emissiveIntensity = isAlive ? 0.36 : 0.1;
          rig.plaqueFaceMat.color.setHex(isAlive ? 0xffffff : 0x7c7688);
        } else {
          const enamelTex = this.getOrCreateEnamelTexture(
            item.initials,
            item.enamelHex,
            isAlive,
            isEmpty,
          );
          rig.plaqueFaceMat.map = enamelTex;
          rig.plaqueFaceMat.emissiveMap = enamelTex;
          rig.plaqueFaceMat.emissiveIntensity = isEmpty ? 0.12 : isAlive ? 0.3 : 0.1;
          rig.plaqueFaceMat.color.setHex(0xffffff);
        }
        rig.plaqueFaceMat.needsUpdate = true;
      }
    }

    this.updateAimArc(next.aimedSeat, next.isDangerAim);

    this.hall.countdownMat.uniforms.uProgress.value = next.showTimer
      ? Math.min(1, Math.max(0, next.countdownPct / 100))
      : 1.0;
    this.hall.countdownMat.uniforms.uColor.value.setHex(
      next.isUrgent ? 0xf25264 : next.phase === "NIGHT" ? 0xb79eff : 0xf3d48c,
    );
    this.hall.countdownMat.uniforms.uOpacity.value = next.showTimer ? 0.96 : 0.42;
  }

  /**
   * Computes camera target position, look-at point, and dynamic FOV for:
   * 1) Seated First-Person POV: seated directly in `mySeat`, gazing across the candlelit council
   *    table at the opposite cloaked councilors, chandelier, and moonlit cathedral windows.
   * 2) Elevated Hall Overview: dramatic 3/4 panoramic orbit staying comfortably inside the 11.4m stone hall.
   */
  private computeTargetCamera() {
    const aspect = this.width / Math.max(1, this.height);
    const isPortrait = aspect < 0.92;

    if (this.isSeatedPOVActive() && this.state?.mySeat !== undefined) {
      const myRig = this.seatRigs.get(this.state.mySeat)!;
      const a = myRig.seatAngle;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);

      // Elevated seated over-the-shoulder perspective: sees ALL opposite & flanking cloaked players,
      // the candlelit table, glowing tall stained-glass arches, AND the hanging 12-candle iron chandelier!
      const camR = isPortrait ? 5.85 : 5.35;
      const camY = isPortrait ? 2.65 : 2.34;
      this.targetCamPos.set(cosA * camR, camY, sinA * camR);

      const baseLookYaw = Math.atan2(-cosA, -sinA);
      const yaw = baseLookYaw + this.seatedYawOffset - this.smoothParallax.x * 0.15;
      const pitch = THREE.MathUtils.clamp(
        -0.26 + this.seatedPitchOffset - this.smoothParallax.y * 0.08,
        -0.54,
        0.38,
      );

      const lookDist = 6.0;
      this.targetLookAt.set(
        this.targetCamPos.x + Math.sin(yaw) * Math.cos(pitch) * lookDist,
        this.targetCamPos.y + Math.sin(pitch) * lookDist,
        this.targetCamPos.z + Math.cos(yaw) * Math.cos(pitch) * lookDist,
      );

      this.targetFov = isPortrait ? 60 : aspect < 1.35 ? 55 : 52;
      return;
    }

    // Elevated Hall Overview POV (cinematic 28° cathedral diorama showing table + seated figures + stained-glass windows + chandelier!)
    const baseAz = this.overviewAzimuth + this.smoothParallax.x * 0.14;
    const pol = THREE.MathUtils.clamp(
      this.overviewPolar + this.smoothParallax.y * 0.08,
      OVERVIEW_MIN_POLAR,
      OVERVIEW_MAX_POLAR,
    );

    const dist = isPortrait ? 9.6 : aspect < 1.35 ? 8.8 : 8.1;
    this.targetCamPos.set(
      Math.sin(baseAz) * Math.sin(pol) * dist,
      Math.cos(pol) * dist + 0.55,
      Math.cos(baseAz) * Math.sin(pol) * dist,
    );
    this.targetLookAt.set(0, 0.72, 0);
    this.targetFov = isPortrait ? 58 : 48;
  }

  private applyCamera() {
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private rebuildComposer() {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
      this.finishPass = null;
    }

    if (this.quality !== "ultra") return;

    const composer = new EffectComposer(this.renderer);
    composer.setPixelRatio(this.getTargetDpr());
    composer.setSize(this.width, this.height);

    composer.addPass(new RenderPass(this.scene, this.camera));

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      0.35,
      0.52,
      0.85,
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    const finishPass = new ShaderPass(CinematicFinishShader);
    finishPass.uniforms.uVignetteStrength.value = 0.34;
    composer.addPass(finishPass);

    this.composer = composer;
    this.bloomPass = bloomPass;
    this.finishPass = finishPass;
  }

  public resize(nextWidth: number, nextHeight: number) {
    const w = Math.max(220, Math.round(nextWidth));
    const h = Math.max(220, Math.round(nextHeight));
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.getTargetDpr());
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setPixelRatio(this.getTargetDpr());
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(w, h);
    }
  }

  public resetCameraAngle() {
    this.overviewAzimuth = 0;
    this.overviewPolar = OVERVIEW_BASE_POLAR;
    this.seatedYawOffset = 0;
    this.seatedPitchOffset = 0;
  }

  private pickSeatAtClientPoint(clientX: number, clientY: number): number | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const targets: THREE.Object3D[] = [];
    for (const rig of this.seatRigs.values()) {
      if (!rig.chairGroup.visible && this.isSeatedPOVActive() && this.state?.mySeat === rig.seatNum) {
        continue;
      }
      targets.push(...rig.hitMeshes);
    }
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return null;
    const seatNum = hits[0].object.userData.seatNum;
    return typeof seatNum === "number" ? seatNum : null;
  }

  private onPointerMove(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      this.pointerParallax.set(nx, ny);
    }

    if (this.isPointerDown) {
      const dx = e.clientX - this.lastDragPos.x;
      const dy = e.clientY - this.lastDragPos.y;
      if (
        !this.isDraggingCamera &&
        this.downPos.distanceTo(new THREE.Vector2(e.clientX, e.clientY)) > 5
      ) {
        this.isDraggingCamera = true;
        this.renderer.domElement.style.cursor = "grabbing";
      }
      if (this.isDraggingCamera) {
        if (this.isSeatedPOVActive()) {
          // Turn head smoothly left/right & slightly up/down inside the gothic chamber
          this.seatedYawOffset = THREE.MathUtils.clamp(
            this.seatedYawOffset + dx * 0.0065,
            -1.08,
            1.08,
          );
          this.seatedPitchOffset = THREE.MathUtils.clamp(
            this.seatedPitchOffset - dy * 0.0045,
            -0.28,
            0.48,
          );
        } else {
          this.overviewAzimuth -= dx * 0.0075;
          this.overviewPolar = THREE.MathUtils.clamp(
            this.overviewPolar - dy * 0.0055,
            OVERVIEW_MIN_POLAR,
            OVERVIEW_MAX_POLAR,
          );
        }
        this.lastDragPos.set(e.clientX, e.clientY);
      }
      return;
    }

    const picked = this.pickSeatAtClientPoint(e.clientX, e.clientY);
    if (picked !== this.hoveredSeat) {
      this.hoveredSeat = picked;
      const rig = picked !== null ? this.seatRigs.get(picked) : undefined;
      this.renderer.domElement.style.cursor = rig?.interactive ? "pointer" : "grab";
      if (this.state) this.updateState(this.state);
      this.callbacks.onSeatHover?.(picked);
    }
  }

  private onPointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    this.isPointerDown = true;
    this.isDraggingCamera = false;
    this.downPos.set(e.clientX, e.clientY);
    this.lastDragPos.set(e.clientX, e.clientY);
  }

  private onPointerUp(e: PointerEvent) {
    if (!this.isPointerDown) return;
    const wasDragging = this.isDraggingCamera;
    this.isPointerDown = false;
    this.isDraggingCamera = false;
    this.renderer.domElement.style.cursor = "grab";

    if (!wasDragging) {
      const picked = this.pickSeatAtClientPoint(e.clientX, e.clientY);
      if (picked !== null) {
        const rig = this.seatRigs.get(picked);
        if (rig?.interactive) {
          this.callbacks.onSeatClick(picked);
        }
      }
    }
  }

  private onPointerLeave() {
    this.pointerParallax.set(0, 0);
    if (this.hoveredSeat !== null) {
      this.hoveredSeat = null;
      if (this.state) this.updateState(this.state);
      this.callbacks.onSeatHover?.(null);
    }
  }

  private onVisibilityChange() {
    this.paused = document.hidden;
    if (!this.paused && !this.disposed) {
      this.clock.getDelta();
    }
  }

  private onContextLost(e: Event) {
    e.preventDefault();
    this.callbacks.onContextLost?.();
  }

  private projectHudOverlays() {
    const seatedPov = this.isSeatedPOVActive();
    const mySeat = this.state?.mySeat;

    for (const [seatNum, rig] of this.seatRigs.entries()) {
      const el = this.callbacks.getBadgeElement(seatNum);
      if (!el) continue;

      if (seatedPov && seatNum === mySeat) {
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
        continue;
      }

      // In Seated POV, float the nameplate cleanly above the hooded figure's head;
      // in Overview POV, float near the tabletop station / chair crest
      if (seatedPov) {
        this.tmpVec.copy(rig.badgeAnchor);
      } else {
        this.tmpVec.set(rig.seatWorldPos.x * 1.18, 0.92, rig.seatWorldPos.z * 1.18);
      }
      this.tmpVec.project(this.camera);

      const inFront = this.tmpVec.z >= -1 && this.tmpVec.z <= 1;
      const inBounds =
        inFront &&
        this.tmpVec.x >= -0.96 &&
        this.tmpVec.x <= 0.96 &&
        this.tmpVec.y >= -0.82 &&
        this.tmpVec.y <= 0.88;

      const x = (this.tmpVec.x * 0.5 + 0.5) * this.width;
      const y = (-this.tmpVec.y * 0.5 + 0.5) * this.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      el.style.opacity = inBounds ? "1" : "0";
      el.style.pointerEvents = inBounds && rig.interactive ? "auto" : "none";
    }

    const coreEl = this.callbacks.getCoreElement();
    if (coreEl) {
      this.tmpVec.set(0, 0.14, 0);
      this.tmpVec.project(this.camera);
      const visible = this.tmpVec.z >= -1 && this.tmpVec.z <= 1;
      const x = (this.tmpVec.x * 0.5 + 0.5) * this.width;
      const y = (-this.tmpVec.y * 0.5 + 0.5) * this.height;
      coreEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      coreEl.style.opacity = visible ? "1" : "0";
    }
  }

  private animate = () => {
    if (this.disposed) return;
    this.rafId = window.requestAnimationFrame(this.animate);
    if (this.paused) return;

    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;
    const damp = 1 - Math.exp(-5.8 * dt);
    const slowDamp = 1 - Math.exp(-2.8 * dt);

    const phase = this.state?.phase ?? "LOBBY";
    const mood = PHASE_ATMOSPHERES[phase];
    const targetCoreCol =
      phase === "GAME_OVER" && this.state?.winner === "WOLF"
        ? new THREE.Color(0xef485c)
        : mood.coreColor;

    // 1. Living Cathedral Atmosphere Interpolation (Sky, Windows, God-Rays, Chandelier, Braziers, Mist)
    this.curBg.lerp(mood.bg, slowDamp);
    this.curFog.lerp(mood.fog, slowDamp);
    this.scene.background = this.curBg;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.curFog);
      this.scene.fog.density = THREE.MathUtils.lerp(
        this.scene.fog.density,
        mood.fogDensity,
        slowDamp,
      );
    }

    this.hall.skyMat.uniforms.uTime.value = this.elapsed;
    this.hall.skyMat.uniforms.uZenithColor.value.lerp(mood.skyZenith, slowDamp);
    this.hall.skyMat.uniforms.uHorizonColor.value.lerp(mood.skyHorizon, slowDamp);
    this.hall.skyMat.uniforms.uMoonColor.value.lerp(mood.moonColor, slowDamp);
    this.hall.skyMat.uniforms.uNightFactor.value = THREE.MathUtils.lerp(
      this.hall.skyMat.uniforms.uNightFactor.value,
      mood.nightFactor,
      slowDamp,
    );

    this.hall.windowGlassMat.emissive.lerp(mood.windowGlow, slowDamp);
    this.hall.windowGlassMat.emissiveIntensity = THREE.MathUtils.lerp(
      this.hall.windowGlassMat.emissiveIntensity,
      mood.windowGlowIntensity,
      slowDamp,
    );

    this.hall.godRayMat.uniforms.uTime.value = this.elapsed;
    this.hall.godRayMat.uniforms.uColor.value.lerp(mood.godRayColor, slowDamp);
    this.hall.godRayMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
      this.hall.godRayMat.uniforms.uOpacity.value,
      mood.godRayOpacity,
      slowDamp,
    );

    this.keyLight.color.lerp(mood.keyColor, slowDamp);
    this.keyLight.intensity = THREE.MathUtils.lerp(
      this.keyLight.intensity,
      mood.keyIntensity,
      slowDamp,
    );
    this.rimLight.color.lerp(mood.rimColor, slowDamp);
    this.rimLight.intensity = THREE.MathUtils.lerp(
      this.rimLight.intensity,
      mood.rimIntensity,
      slowDamp,
    );

    // Chandelier gentle cathedral pendulum sway + organic candlelight flicker
    this.hall.chandelierGroup.rotation.z = Math.sin(this.elapsed * 0.48) * 0.014;
    this.hall.chandelierGroup.rotation.x = Math.cos(this.elapsed * 0.37) * 0.011;
    const flicker = 1 + Math.sin(this.elapsed * 9.3) * 0.04 + Math.sin(this.elapsed * 16.7) * 0.025;
    this.hall.chandelierLight.intensity =
      THREE.MathUtils.lerp(this.hall.chandelierLight.intensity, mood.chandelierIntensity, slowDamp) *
      flicker;

    for (const fMat of this.hall.chandelierFlames) {
      fMat.uniforms.uTime.value = this.elapsed;
      fMat.uniforms.uIntensity.value = phase === "NIGHT" ? 0.72 : 1.15;
    }
    for (let i = 0; i < this.hall.brazierFlames.length; i++) {
      const bf = this.hall.brazierFlames[i];
      bf.uniforms.uTime.value = this.elapsed;
      bf.uniforms.uOuterColor.value.lerp(mood.candleOuter, slowDamp);
      const bl = this.hall.brazierLights[i];
      if (bl) {
        const bFlicker = 1 + Math.sin(this.elapsed * 8.1 + i * 2.1) * 0.09;
        bl.intensity =
          THREE.MathUtils.lerp(bl.intensity, mood.brazierIntensity, slowDamp) * bFlicker;
      }
    }

    // 2. Central Crystal Relic, Astrolabe Rings & Floor Mist
    this.curCoreCol.lerp(targetCoreCol, slowDamp);
    this.hall.coreHeartMat.color.copy(this.curCoreCol);
    this.hall.coreHeartMat.emissive.copy(this.curCoreCol);
    this.hall.coreHeartMat.emissiveIntensity = 1.12 + Math.sin(this.elapsed * 2.6) * 0.18;
    this.coreLight.color.copy(this.curCoreCol);

    this.curMistCol.lerp(mood.mistColor, slowDamp);
    this.curMistOpacity = THREE.MathUtils.lerp(this.curMistOpacity, mood.mistOpacity, slowDamp);
    this.hall.mistMat.uniforms.uTime.value = this.elapsed;
    this.hall.mistMat.uniforms.uColor.value.copy(this.curMistCol);
    this.hall.mistMat.uniforms.uOpacity.value = this.curMistOpacity;
    this.particleMat.color.lerp(mood.particleColor, slowDamp);

    this.hall.astrolabeOuterRing.rotation.z = this.elapsed * 0.06;
    this.hall.astrolabeMidRing.rotation.z = -this.elapsed * 0.12;
    this.hall.astrolabeInnerRing.rotation.z = this.elapsed * 0.2;

    this.hall.coreGroup.position.y = 0.48 + Math.sin(this.elapsed * 1.8) * 0.04;
    this.hall.coreCrystal.rotation.y = this.elapsed * 0.4;
    this.hall.coreHeart.rotation.y = -this.elapsed * 0.78;
    this.hall.coreGimbalA.rotation.z = this.elapsed * 0.55;
    this.hall.coreGimbalA.rotation.y = this.elapsed * 0.3;
    this.hall.coreGimbalB.rotation.z = -this.elapsed * 0.45;
    this.hall.countdownMat.uniforms.uTime.value = this.elapsed;

    // 3. Living Cloaked Council Members: Breathing, Chair Pull, Speaker Gaze-Tracking, Candles & Smoke
    const speakerRig =
      phase === "DAY_SPEECH" && this.state?.currentSpeakerSeat
        ? this.seatRigs.get(this.state.currentSpeakerSeat)
        : undefined;
    const aimedRig = this.state?.aimedSeat ? this.seatRigs.get(this.state.aimedSeat) : undefined;
    const focusRig = speakerRig ?? aimedRig;

    for (const rig of this.seatRigs.values()) {
      // Smooth chair tuck-in / pull-out
      rig.currentChairPull = THREE.MathUtils.lerp(rig.currentChairPull, rig.targetChairPull, damp);
      const rChair = 3.55 + rig.currentChairPull;
      rig.chairGroup.position.set(
        Math.cos(rig.seatAngle) * rChair,
        -0.82,
        Math.sin(rig.seatAngle) * rChair,
      );

      // Subtle living idle breathing + lean forward when speaking
      rig.currentLean = THREE.MathUtils.lerp(rig.currentLean, rig.targetLean, damp);
      const breath = Math.sin(this.elapsed * 1.7 + rig.seatNum * 1.37) * 0.014;
      rig.torsoGroup.rotation.x = rig.currentLean + breath * 0.6;
      rig.torsoGroup.scale.y = 1 + breath;

      // Social gaze tracking: turn hooded head toward current speaker (or glance at aimed target)
      if (focusRig && focusRig.seatNum !== rig.seatNum && rig.targetLean > -0.2) {
        this.tmpVec2.subVectors(focusRig.chairWorldPos, rig.chairWorldPos);
        const worldYawToTarget = Math.atan2(this.tmpVec2.x, this.tmpVec2.z);
        const relYaw = normalizeAngle(worldYawToTarget - rig.chairGroup.rotation.y);
        const weight = speakerRig ? 0.88 : 0.42;
        rig.targetHeadYaw = THREE.MathUtils.clamp(relYaw * weight, -0.82, 0.82);
      } else {
        rig.targetHeadYaw = Math.sin(this.elapsed * 0.45 + rig.seatNum * 2.3) * 0.14;
      }
      rig.currentHeadYaw = THREE.MathUtils.lerp(rig.currentHeadYaw, rig.targetHeadYaw, slowDamp);
      rig.headGroup.rotation.y = rig.currentHeadYaw;

      // Plaque tilt
      rig.currentPlaqueTilt = THREE.MathUtils.lerp(
        rig.currentPlaqueTilt,
        rig.targetPlaqueTilt,
        damp,
      );
      rig.plaquePivot.rotation.x = rig.currentPlaqueTilt;

      // Personal wax candle flame vs extinguished rising smoke wisp
      rig.currentFlameIntensity = THREE.MathUtils.lerp(
        rig.currentFlameIntensity,
        rig.targetFlameIntensity,
        damp,
      );
      rig.flameMesh.visible = rig.currentFlameIntensity > 0.02;
      if (rig.flameMesh.visible) {
        rig.flameMat.uniforms.uTime.value = this.elapsed;
        rig.flameMat.uniforms.uIntensity.value = rig.currentFlameIntensity;
        rig.flameMat.uniforms.uOuterColor.value.lerp(mood.candleOuter, slowDamp);
      }

      rig.currentSmokeOpacity = THREE.MathUtils.lerp(
        rig.currentSmokeOpacity,
        rig.targetSmokeOpacity,
        slowDamp,
      );
      rig.smokeMesh.visible = rig.currentSmokeOpacity > 0.015;
      if (rig.smokeMesh.visible) {
        rig.smokeMat.uniforms.uTime.value = this.elapsed;
        rig.smokeMat.uniforms.uOpacity.value = rig.currentSmokeOpacity;
      }

      rig.runeRing.rotation.z = this.elapsed * (rig.targetLean > 0.1 ? 0.9 : 0.25);
    }

    // 4. Volumetric Speaker Spotlight Cone
    const targetBeamOp = speakerRig ? 0.48 : 0;
    this.curBeamOpacity = THREE.MathUtils.lerp(this.curBeamOpacity, targetBeamOp, damp);
    if (speakerRig) {
      this.curBeamPos.lerp(speakerRig.chairWorldPos, damp);
    }
    this.beamMesh.visible = this.curBeamOpacity > 0.01;
    if (this.beamMesh.visible) {
      this.beamMesh.position.set(this.curBeamPos.x, -0.82, this.curBeamPos.z);
      this.beamMat.uniforms.uTime.value = this.elapsed;
      this.beamMat.uniforms.uOpacity.value = this.curBeamOpacity;
      this.speakerLight.position.set(this.curBeamPos.x, 2.35, this.curBeamPos.z);
      this.speakerLight.intensity = this.curBeamOpacity * 6.0;
    } else {
      this.speakerLight.intensity = 0;
    }

    // 5. Glowing 3D Aiming Energy Arc
    const targetAimOp = this.aimArcMesh ? 0.95 : 0;
    this.curAimOpacity = THREE.MathUtils.lerp(this.curAimOpacity, targetAimOp, damp);
    if (this.aimArcMesh) {
      this.aimArcMat.uniforms.uTime.value = this.elapsed;
      this.aimArcMat.uniforms.uOpacity.value = this.curAimOpacity;
    }

    // 6. Drifting Cathedral Dust / Arcane Sparks
    const posAttr = this.particlePoints.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < this.particleCount; i++) {
      const ix = i * 3;
      arr[ix + 1] += this.particleSpeeds[i] * dt;
      arr[ix] += Math.sin(this.elapsed * 0.65 + this.particlePhases[i]) * 0.09 * dt;
      arr[ix + 2] += Math.cos(this.elapsed * 0.55 + this.particlePhases[i]) * 0.09 * dt;
      if (arr[ix + 1] > 5.8) {
        arr[ix + 1] = -0.6;
      }
    }
    posAttr.needsUpdate = true;

    // 7. Smooth Cinematic Camera Director (Seated POV <-> Elevated Overview)
    if (!this.isSeatedPOVActive() && !this.isDraggingCamera && phase === "LOBBY" && !this.state?.mySeat) {
      // Gentle welcoming showcase orbit in LOBBY before sitting down
      this.overviewAzimuth += dt * 0.06;
    }
    this.smoothParallax.lerp(this.pointerParallax, damp * 0.7);
    this.computeTargetCamera();
    this.currentCamPos.lerp(this.targetCamPos, damp * 0.85);
    this.currentLookAt.lerp(this.targetLookAt, damp * 0.85);
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, this.targetFov, damp);
    this.applyCamera();

    // 8. Render Frame
    if (this.composer && this.quality === "ultra") {
      if (this.finishPass) {
        this.finishPass.uniforms.uTime.value = this.elapsed;
        this.finishPass.uniforms.uEdgeTint.value.copy(this.curBg);
      }
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // 9. Project crisp 3D-to-2D Floating Nameplates & Core Pill directly to DOM
    this.projectHudOverlays();
  };

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    window.cancelAnimationFrame(this.rafId);

    this.resizeObserver?.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointermove", this.boundOnPointerMove);
    dom.removeEventListener("pointerdown", this.boundOnPointerDown);
    window.removeEventListener("pointerup", this.boundOnPointerUp);
    dom.removeEventListener("pointerleave", this.boundOnPointerLeave);
    dom.removeEventListener("dblclick", this.boundOnDoubleClick);
    dom.removeEventListener("webglcontextlost", this.boundOnContextLost);
    document.removeEventListener("visibilitychange", this.boundOnVisibilityChange);

    if (this.aimArcMesh) {
      this.aimArcMesh.geometry.dispose();
    }
    this.seatsBuild?.dispose();
    this.hall.dispose();

    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.roleTextures.values()) t.dispose();
    for (const t of this.enamelTextures.values()) t.dispose();
    this.roleTextures.clear();
    this.enamelTextures.clear();

    this.glowTex.dispose();
    this.envHandle.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
