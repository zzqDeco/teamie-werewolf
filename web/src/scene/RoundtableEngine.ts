import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ROLE_ARCANA, TAROT_BACK_IMAGE } from "../tarotArt";
import type { Phase, Role, SeatView } from "../types";
import { loadSanctumAssets } from "./assetLoader";
import type { SanctumAssetTemplates } from "./assetLoader";
import { buildGothicCouncilHall, SANCTUM_FLOOR_Y } from "./GothicHallBuilder";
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
  onAssetsReady?: () => void;
  onContextLost?: () => void;
  getBadgeElement: (seatNum: number) => HTMLElement | null;
  getCoreElement: () => HTMLElement | null;
}

interface PhaseAtmosphere {
  bg: THREE.Color;
  fog: THREE.Color;
  fogDensity: number;
  envIntensity: number;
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
  lanternIntensity: number;
  coreColor: THREE.Color;
  mistColor: THREE.Color;
  mistOpacity: number;
  particleColor: THREE.Color;
  candleOuter: THREE.Color;
}

const PHASE_ATMOSPHERES: Record<Phase, PhaseAtmosphere> = {
  LOBBY: {
    bg: new THREE.Color(0x0b0b12),
    fog: new THREE.Color(0x0d0d16),
    fogDensity: 0.02,
    envIntensity: 0.5,
    skyZenith: new THREE.Color(0x0b1024),
    skyHorizon: new THREE.Color(0x28223e),
    moonColor: new THREE.Color(0xf4deb0),
    nightFactor: 0.72,
    windowGlow: new THREE.Color(0xb8ace6),
    windowGlowIntensity: 0.82,
    godRayColor: new THREE.Color(0xe6cc94),
    godRayOpacity: 0.055,
    keyColor: new THREE.Color(0xffe4b8),
    keyIntensity: 1.65,
    rimColor: new THREE.Color(0xd2aa68),
    rimIntensity: 0.95,
    chandelierIntensity: 2.35,
    lanternIntensity: 1.35,
    coreColor: new THREE.Color(0xf0c975),
    mistColor: new THREE.Color(0xb89658),
    mistOpacity: 0.03,
    particleColor: new THREE.Color(0xf4dca0),
    candleOuter: new THREE.Color(0xffa64d),
  },
  NIGHT: {
    bg: new THREE.Color(0x060710),
    fog: new THREE.Color(0x090b18),
    fogDensity: 0.026,
    envIntensity: 0.34,
    skyZenith: new THREE.Color(0x050818),
    skyHorizon: new THREE.Color(0x161b3a),
    moonColor: new THREE.Color(0xc8d8ff),
    nightFactor: 1.0,
    windowGlow: new THREE.Color(0x92aaff),
    windowGlowIntensity: 1.05,
    godRayColor: new THREE.Color(0x8fa8ff),
    godRayOpacity: 0.085,
    keyColor: new THREE.Color(0x9cb6ff),
    keyIntensity: 1.38,
    rimColor: new THREE.Color(0x7088cc),
    rimIntensity: 1.0,
    chandelierIntensity: 1.68,
    lanternIntensity: 1.05,
    coreColor: new THREE.Color(0xa68cf8),
    mistColor: new THREE.Color(0x6355b8),
    mistOpacity: 0.05,
    particleColor: new THREE.Color(0xc2b2ff),
    candleOuter: new THREE.Color(0xffa84c),
  },
  DAY_ANNOUNCE: {
    bg: new THREE.Color(0x110e16),
    fog: new THREE.Color(0x14111b),
    fogDensity: 0.018,
    envIntensity: 0.62,
    skyZenith: new THREE.Color(0x282a4a),
    skyHorizon: new THREE.Color(0xa6704c),
    moonColor: new THREE.Color(0xffe09c),
    nightFactor: 0.15,
    windowGlow: new THREE.Color(0xffda9e),
    windowGlowIntensity: 1.08,
    godRayColor: new THREE.Color(0xffdd98),
    godRayOpacity: 0.085,
    keyColor: new THREE.Color(0xffe8be),
    keyIntensity: 2.05,
    rimColor: new THREE.Color(0xe6ba74),
    rimIntensity: 1.05,
    chandelierIntensity: 2.6,
    lanternIntensity: 1.25,
    coreColor: new THREE.Color(0xffdf8c),
    mistColor: new THREE.Color(0xd1ab68),
    mistOpacity: 0.025,
    particleColor: new THREE.Color(0xffe8b0),
    candleOuter: new THREE.Color(0xffa748),
  },
  DAY_SPEECH: {
    bg: new THREE.Color(0x0f0d16),
    fog: new THREE.Color(0x12101a),
    fogDensity: 0.019,
    envIntensity: 0.56,
    skyZenith: new THREE.Color(0x242848),
    skyHorizon: new THREE.Color(0x8a664c),
    moonColor: new THREE.Color(0xffe4a8),
    nightFactor: 0.12,
    windowGlow: new THREE.Color(0xf5d2a4),
    windowGlowIntensity: 1.0,
    godRayColor: new THREE.Color(0xf7d898),
    godRayOpacity: 0.07,
    keyColor: new THREE.Color(0xffe4b4),
    keyIntensity: 1.85,
    rimColor: new THREE.Color(0xdeb36e),
    rimIntensity: 1.0,
    chandelierIntensity: 2.4,
    lanternIntensity: 1.3,
    coreColor: new THREE.Color(0xf4d282),
    mistColor: new THREE.Color(0xc4a05e),
    mistOpacity: 0.025,
    particleColor: new THREE.Color(0xf8de9c),
    candleOuter: new THREE.Color(0xffa244),
  },
  DAY_VOTE: {
    bg: new THREE.Color(0x100a10),
    fog: new THREE.Color(0x130c12),
    fogDensity: 0.024,
    envIntensity: 0.42,
    skyZenith: new THREE.Color(0x1a0e1d),
    skyHorizon: new THREE.Color(0x6c2836),
    moonColor: new THREE.Color(0xff848e),
    nightFactor: 0.55,
    windowGlow: new THREE.Color(0xe6848e),
    windowGlowIntensity: 0.96,
    godRayColor: new THREE.Color(0xe67c86),
    godRayOpacity: 0.07,
    keyColor: new THREE.Color(0xffd2a8),
    keyIntensity: 1.62,
    rimColor: new THREE.Color(0xd4856e),
    rimIntensity: 1.15,
    chandelierIntensity: 2.05,
    lanternIntensity: 1.4,
    coreColor: new THREE.Color(0xe85e6f),
    mistColor: new THREE.Color(0xb04c5e),
    mistOpacity: 0.04,
    particleColor: new THREE.Color(0xffb49a),
    candleOuter: new THREE.Color(0xff8654),
  },
  GAME_OVER: {
    bg: new THREE.Color(0x0d0c15),
    fog: new THREE.Color(0x100e19),
    fogDensity: 0.02,
    envIntensity: 0.58,
    skyZenith: new THREE.Color(0x182040),
    skyHorizon: new THREE.Color(0x4c6858),
    moonColor: new THREE.Color(0xffe8a6),
    nightFactor: 0.35,
    windowGlow: new THREE.Color(0xa6ecc8),
    windowGlowIntensity: 1.02,
    godRayColor: new THREE.Color(0x9be2bc),
    godRayOpacity: 0.075,
    keyColor: new THREE.Color(0xffe9bc),
    keyIntensity: 1.95,
    rimColor: new THREE.Color(0x82d6a8),
    rimIntensity: 1.1,
    chandelierIntensity: 2.55,
    lanternIntensity: 1.3,
    coreColor: new THREE.Color(0x7ce0a8),
    mistColor: new THREE.Color(0x62b88a),
    mistOpacity: 0.035,
    particleColor: new THREE.Color(0xffeaa8),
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
  private hdriRenderTarget: THREE.WebGLRenderTarget | null = null;
  private assets: SanctumAssetTemplates | null = null;
  private hall: GothicHallRefs | null = null;
  private glowTex: THREE.CanvasTexture;
  private roleTextures = new Map<string, THREE.Texture>();
  private enamelTextures = new Map<string, THREE.CanvasTexture>();
  private textureLoader = new THREE.TextureLoader();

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

  // Seated Figures & Real Carved ArmChairs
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

  // Camera Director
  private currentCamPos = new THREE.Vector3(0, 4.4, 7.6);
  private targetCamPos = new THREE.Vector3(0, 4.4, 7.6);
  private currentLookAt = new THREE.Vector3(0, 0.72, 0);
  private targetLookAt = new THREE.Vector3(0, 0.72, 0);
  private currentFov = 48;
  private targetFov = 48;

  private overviewAzimuth = 0;
  private overviewPolar = OVERVIEW_BASE_POLAR;
  private seatedYawOffset = 0;
  private seatedPitchOffset = 0;
  private pointerParallax = new THREE.Vector2(0, 0);
  private smoothParallax = new THREE.Vector2(0, 0);

  // Live damped atmosphere state (separate steady base intensities so lights never compound/strobe)
  private curBg = new THREE.Color(0x0b0b12);
  private curFog = new THREE.Color(0x0d0d16);
  private curCoreCol = new THREE.Color(0xf0c975);
  private curMistCol = new THREE.Color(0xb89658);
  private curMistOpacity = 0.03;
  private curChandelierBase = 2.35;
  private curLanternBase = 1.35;
  private curBeamOpacity = 0;
  private curBeamPos = new THREE.Vector3(0, 0, 0);
  private curAimOpacity = 0;
  private currentDaggerYaw = 0;

  // Pointer interaction
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private hoveredSeat: number | null = null;
  private isPointerDown = false;
  private isDraggingCamera = false;
  private downPos = new THREE.Vector2();
  private lastDragPos = new THREE.Vector2();

  private tmpVec = new THREE.Vector3();
  private tmpVec2 = new THREE.Vector3();
  private tmpDeadCol = new THREE.Color(0x3a3742);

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
    this.state = initialState;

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
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = this.quality === "ultra";
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(this.getTargetDpr());
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.domElement.className = "ww-3d-canvas";
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Fog & Fallback Studio IBL (upgraded to real Abbey Cloister HDRI once loaded!)
    this.scene = new THREE.Scene();
    this.scene.background = this.curBg.clone();
    this.scene.fog = new THREE.FogExp2(this.curFog.getHex(), 0.028);

    this.envHandle = createArcaneStudioEnv(this.renderer);
    this.scene.environment = this.envHandle.envMap;
    this.scene.environmentIntensity = 0.56;

    // 3. Camera
    this.camera = new THREE.PerspectiveCamera(48, this.width / this.height, 0.15, 65);

    // 4. Preload local Tarot artwork textures + particle sprite
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.glowTex = createSoftGlowTexture();
    this.preloadTarotTextures(maxAniso);

    // 5. Core Architectural Lighting Rig (clean, steady studio-balanced cathedral light)
    this.ambientLight = new THREE.HemisphereLight(0xa4add8, 0x1e1a28, 0.56);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xffe4b8, 1.65);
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

    this.rimLight = new THREE.DirectionalLight(0xd2aa68, 0.95);
    this.rimLight.position.set(5.2, 5.6, -6.2);
    this.scene.add(this.rimLight);

    this.coreLight = new THREE.PointLight(0xf0c975, 0.65, 5.8, 2.0);
    this.coreLight.position.set(0, 0.78, 0);
    this.scene.add(this.coreLight);

    this.speakerLight = new THREE.PointLight(0xffe19c, 0, 5.5, 1.8);
    this.speakerLight.position.set(0, 2.4, 0);
    this.scene.add(this.speakerLight);

    // 6. Dynamic Effects & Seats Root
    this.buildDynamicEffects();
    this.scene.add(this.seatsGroup);

    // 7. Selective Bloom Post-Processing Pipeline
    this.rebuildComposer();

    // 8. Asynchronously load all 12 real Poly Haven CC0 photogrammetry GLBs + scanned PBR maps + HDRI!
    void loadSanctumAssets(maxAniso)
      .then((loaded) => {
        if (this.disposed) return;
        this.assets = loaded;

        // Bake real Poly Haven Abbey Cloister HDRI into PMREM environment map for photorealistic reflections!
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        pmrem.compileEquirectangularShader();
        this.hdriRenderTarget = pmrem.fromEquirectangular(loaded.envEquirect);
        pmrem.dispose();
        this.scene.environment = this.hdriRenderTarget.texture;

        this.hall = buildGothicCouncilHall(loaded, maxAniso, this.quality === "ultra");
        this.scene.add(this.hall.group);

        if (this.state) {
          this.updateState(this.state);
          this.computeTargetCamera();
          this.currentCamPos.copy(this.targetCamPos);
          this.currentLookAt.copy(this.targetLookAt);
          this.currentFov = this.targetFov;
          this.applyCamera();
        }
        this.callbacks.onAssetsReady?.();
      })
      .catch(() => {
        if (!this.disposed) {
          this.callbacks.onContextLost?.();
        }
      });

    // 9. Listeners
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
    this.beamMat = createVolumetricBeamMaterial();
    this.disposableMats.push(this.beamMat);
    const beamGeo = new THREE.CylinderGeometry(0.24, 1.18, 6.2, 32, 1, true);
    beamGeo.translate(0, 3.1, 0);
    this.disposableGeos.push(beamGeo);
    this.beamMesh = new THREE.Mesh(beamGeo, this.beamMat);
    this.beamMesh.position.y = SANCTUM_FLOOR_Y;
    this.beamMesh.visible = false;
    this.scene.add(this.beamMesh);

    this.aimArcMat = createAimArcMaterial();
    this.disposableMats.push(this.aimArcMat);

    this.particleCount = this.quality === "ultra" ? 42 : 24;
    const positions = new Float32Array(this.particleCount * 3);
    this.particleSpeeds = new Float32Array(this.particleCount);
    this.particlePhases = new Float32Array(this.particleCount);

    for (let i = 0; i < this.particleCount; i++) {
      const r = 2.6 + Math.random() * 6.4;
      const a = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = 0.8 + Math.random() * 4.8;
      positions[i * 3 + 2] = Math.sin(a) * r;
      this.particleSpeeds[i] = 0.06 + Math.random() * 0.12;
      this.particlePhases[i] = Math.random() * Math.PI * 2;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.disposableGeos.push(pGeo);

    this.particleMat = new THREE.PointsMaterial({
      size: 0.036,
      map: this.glowTex,
      color: 0xf4dca0,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.disposableMats.push(this.particleMat);

    this.particlePoints = new THREE.Points(pGeo, this.particleMat);
    this.scene.add(this.particlePoints);
  }

  private rebuildSeats(totalSlots: number) {
    if (!this.assets || !this.hall) return;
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
      this.assets,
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

    const start = new THREE.Vector3(0, 0.48, 0);
    const end = new THREE.Vector3(rig.seatWorldPos.x, 0.42, rig.seatWorldPos.z);
    const mid = new THREE.Vector3(end.x * 0.52, 1.44, end.z * 0.52);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.025, 8, false);

    this.aimArcMat.uniforms.uColor.value.setHex(isDangerAim ? 0xf24e62 : 0xf6d58b);
    this.aimArcMesh = new THREE.Mesh(tubeGeo, this.aimArcMat);
    this.scene.add(this.aimArcMesh);
  }

  private isSeatedPOVActive(): boolean {
    if (!this.state) return false;
    return (
      this.state.cameraMode === "seated" &&
      this.state.mySeat !== undefined &&
      this.seatRigs.has(this.state.mySeat)
    );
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

    if (!this.assets || !this.hall) return;

    if (next.totalSlots !== this.currentTotalSlots) {
      this.rebuildSeats(next.totalSlots);
    }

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

      // Hide own armchair, sculpted bust & upright plaque/easel when sitting inside that seat!
      rig.chairGroup.visible = !isOwnChairInSeatedPov;
      rig.figureGroup.visible = !isEmpty && !isOwnChairInSeatedPov;
      rig.plaquePivot.visible = !isOwnChairInSeatedPov;
      rig.easelMesh.visible = !isOwnChairInSeatedPov;

      rig.targetChairPull = isEmpty ? 0.42 : 0.0;

      // Sculpted classical council bust posture, stone patina & emissive spotlight response
      if (!isAlive && !isEmpty) {
        rig.targetLean = -0.24;
        rig.targetGobletTip = Math.PI * 0.48; // Knocked-over gold goblet signals elimination!
        for (const bm of rig.bustMaterials) {
          bm.color.copy(this.tmpDeadCol);
          bm.emissive.setHex(0x000000);
          bm.emissiveIntensity = 0;
        }
      } else {
        rig.targetLean = item.isSpeaking ? 0.12 : item.isAimed ? 0.06 : isHovered ? 0.03 : 0;
        rig.targetGobletTip = 0;
        for (const bm of rig.bustMaterials) {
          bm.color.copy(rig.baseBustTint);
          if (item.isAimed) {
            bm.emissive.setHex(item.isDangerAim ? 0x52121d : 0x45320f);
            bm.emissiveIntensity = 0.52;
          } else if (item.isSpeaking) {
            bm.emissive.setHex(0x3f2e0e);
            bm.emissiveIntensity = 0.44;
          } else {
            bm.emissive.setHex(0x000000);
            bm.emissiveIntensity = 0;
          }
        }
      }

      // Standing tabletop plaque tilt & candlestick flame / extinguished smoke wisp
      rig.targetPlaqueTilt = isEmpty
        ? -0.62
        : !isAlive
          ? -0.92
          : item.isAimed || item.isSpeaking
            ? -0.16
            : -0.26;

      rig.candleGroup.visible = !isEmpty;
      rig.gobletGroup.visible = !isEmpty;
      rig.targetFlameIntensity = isEmpty ? 0 : isAlive ? (item.isSpeaking || item.isAimed ? 1.05 : 0.85) : 0;
      rig.targetSmokeOpacity = !isEmpty && !isAlive ? 0.36 : 0;

      for (const fm of rig.candleBuiltInFlameMats) {
        fm.visible = isAlive && !isEmpty;
        fm.emissiveIntensity = isAlive ? 0.72 : 0;
      }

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

      // Tabletop plaque face artwork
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

  private computeTargetCamera() {
    const aspect = this.width / Math.max(1, this.height);
    const isPortrait = aspect < 0.92;

    if (this.isSeatedPOVActive() && this.state?.mySeat !== undefined) {
      const myRig = this.seatRigs.get(this.state.mySeat)!;
      const a = myRig.seatAngle;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);

      const camR = isPortrait ? 5.65 : 5.2;
      const camY = isPortrait ? 2.55 : 2.24;
      this.targetCamPos.set(cosA * camR, camY, sinA * camR);

      const baseLookYaw = Math.atan2(-cosA, -sinA);
      const yaw = baseLookYaw + this.seatedYawOffset - this.smoothParallax.x * 0.15;
      const pitch = THREE.MathUtils.clamp(
        -0.25 + this.seatedPitchOffset - this.smoothParallax.y * 0.08,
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

    const baseAz = this.overviewAzimuth + this.smoothParallax.x * 0.14;
    const pol = THREE.MathUtils.clamp(
      this.overviewPolar + this.smoothParallax.y * 0.08,
      OVERVIEW_MIN_POLAR,
      OVERVIEW_MAX_POLAR,
    );

    const dist = isPortrait ? 9.3 : aspect < 1.35 ? 8.5 : 7.8;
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
      0.14,
      0.3,
      1.08,
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    const finishPass = new ShaderPass(CinematicFinishShader);
    finishPass.uniforms.uVignetteStrength.value = 0.22;
    finishPass.uniforms.uGrainAmount.value = 0.0;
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

    // 1. Atmosphere & HDRI Environment Intensity Interpolation
    this.curBg.lerp(mood.bg, slowDamp);
    this.curFog.lerp(mood.fog, slowDamp);
    this.scene.background = this.curBg;
    this.scene.environmentIntensity = THREE.MathUtils.lerp(
      this.scene.environmentIntensity,
      mood.envIntensity,
      slowDamp,
    );
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.curFog);
      this.scene.fog.density = THREE.MathUtils.lerp(
        this.scene.fog.density,
        mood.fogDensity,
        slowDamp,
      );
    }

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

    if (this.hall) {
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

      // Steady architectural chandelier & wall lantern illumination (no compounding flicker feedback loop!)
      this.hall.chandelierGroup.rotation.z = Math.sin(this.elapsed * 0.32) * 0.004;
      this.hall.chandelierGroup.rotation.x = Math.cos(this.elapsed * 0.25) * 0.003;
      this.curChandelierBase = THREE.MathUtils.lerp(
        this.curChandelierBase,
        mood.chandelierIntensity,
        slowDamp,
      );
      this.hall.chandelierLight.intensity = this.curChandelierBase;

      this.curLanternBase = THREE.MathUtils.lerp(
        this.curLanternBase,
        mood.lanternIntensity,
        slowDamp,
      );
      for (let i = 0; i < this.hall.lanternLights.length; i++) {
        this.hall.lanternLights[i].intensity = this.curLanternBase;
      }

      for (const wf of this.hall.wallCandelabraFlames) {
        wf.uniforms.uTime.value = this.elapsed;
        wf.uniforms.uOuterColor.value.lerp(mood.candleOuter, slowDamp);
      }

      // Central Crystal, Astrolabe Rings, Mist & Live-Pivoting Medieval Dagger
      this.curCoreCol.lerp(targetCoreCol, slowDamp);
      this.hall.coreHeartMat.color.copy(this.curCoreCol);
      this.hall.coreHeartMat.emissive.copy(this.curCoreCol);
      this.hall.coreHeartMat.emissiveIntensity = 0.92 + Math.sin(this.elapsed * 1.4) * 0.06;
      this.coreLight.color.copy(this.curCoreCol);

      this.curMistCol.lerp(mood.mistColor, slowDamp);
      this.curMistOpacity = THREE.MathUtils.lerp(this.curMistOpacity, mood.mistOpacity, slowDamp);
      this.hall.mistMat.uniforms.uTime.value = this.elapsed;
      this.hall.mistMat.uniforms.uColor.value.copy(this.curMistCol);
      this.hall.mistMat.uniforms.uOpacity.value = this.curMistOpacity;
      this.particleMat.color.lerp(mood.particleColor, slowDamp);

      this.hall.astrolabeOuterRing.rotation.z = this.elapsed * 0.05;
      this.hall.astrolabeMidRing.rotation.z = -this.elapsed * 0.1;
      this.hall.astrolabeInnerRing.rotation.z = this.elapsed * 0.18;

      this.hall.coreGroup.position.y = 0.44 + Math.sin(this.elapsed * 1.8) * 0.036;
      this.hall.coreCrystal.rotation.y = this.elapsed * 0.4;
      this.hall.coreHeart.rotation.y = -this.elapsed * 0.78;
      this.hall.coreGimbalA.rotation.z = this.elapsed * 0.55;
      this.hall.coreGimbalA.rotation.y = this.elapsed * 0.3;
      this.hall.coreGimbalB.rotation.z = -this.elapsed * 0.45;
      this.hall.countdownMat.uniforms.uTime.value = this.elapsed;
    }

    // 2. Sculpted Council Busts: Gaze Tracking toward Speaker, Medieval Dagger Aim Rotation, Candles & Goblets
    const speakerRig =
      phase === "DAY_SPEECH" && this.state?.currentSpeakerSeat
        ? this.seatRigs.get(this.state.currentSpeakerSeat)
        : undefined;
    const aimedRig = this.state?.aimedSeat ? this.seatRigs.get(this.state.aimedSeat) : undefined;
    const focusRig = aimedRig ?? speakerRig;

    if (this.hall && focusRig) {
      const targetYaw = Math.atan2(focusRig.seatWorldPos.x, focusRig.seatWorldPos.z);
      const diff = normalizeAngle(targetYaw - this.currentDaggerYaw);
      this.currentDaggerYaw += diff * damp;
      this.hall.daggerPivot.rotation.y = this.currentDaggerYaw;
    }

    for (const rig of this.seatRigs.values()) {
      rig.currentChairPull = THREE.MathUtils.lerp(rig.currentChairPull, rig.targetChairPull, damp);
      const rChair = 3.48 + rig.currentChairPull;
      rig.chairGroup.position.set(
        Math.cos(rig.seatAngle) * rChair,
        SANCTUM_FLOOR_Y,
        Math.sin(rig.seatAngle) * rChair,
      );

      rig.currentLean = THREE.MathUtils.lerp(rig.currentLean, rig.targetLean, damp);
      const subtleBreath = Math.sin(this.elapsed * 1.45 + rig.seatNum * 1.37) * 0.012;
      rig.bustPivot.rotation.x = rig.currentLean + subtleBreath;

      // Turn sculpted classical bust smoothly toward the speaker or aimed target
      const gazeRig = speakerRig ?? aimedRig;
      if (gazeRig && gazeRig.seatNum !== rig.seatNum && rig.targetLean > -0.15) {
        this.tmpVec2.subVectors(gazeRig.chairWorldPos, rig.chairWorldPos);
        const worldYawToTarget = Math.atan2(this.tmpVec2.x, this.tmpVec2.z);
        const relYaw = normalizeAngle(worldYawToTarget - rig.chairGroup.rotation.y);
        const weight = speakerRig ? 0.85 : 0.45;
        rig.targetHeadYaw = THREE.MathUtils.clamp(relYaw * weight, -0.78, 0.78);
      } else {
        rig.targetHeadYaw = Math.sin(this.elapsed * 0.4 + rig.seatNum * 2.1) * 0.12;
      }
      rig.currentHeadYaw = THREE.MathUtils.lerp(rig.currentHeadYaw, rig.targetHeadYaw, slowDamp);
      rig.bustPivot.rotation.y = rig.currentHeadYaw;

      // Goblet tips over smoothly when player is eliminated
      rig.currentGobletTip = THREE.MathUtils.lerp(rig.currentGobletTip, rig.targetGobletTip, slowDamp);
      rig.gobletGroup.rotation.z = rig.currentGobletTip;
      rig.gobletGroup.position.y = rig.currentGobletTip > 0.2 ? 0.065 : 0.0;

      rig.currentPlaqueTilt = THREE.MathUtils.lerp(
        rig.currentPlaqueTilt,
        rig.targetPlaqueTilt,
        damp,
      );
      rig.plaquePivot.rotation.x = rig.currentPlaqueTilt;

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

      rig.runeRing.rotation.z = this.elapsed * (rig.targetLean > 0.08 ? 0.85 : 0.22);
    }

    // 3. Volumetric Speaker Spotlight Cone
    const targetBeamOp = speakerRig ? 0.48 : 0;
    this.curBeamOpacity = THREE.MathUtils.lerp(this.curBeamOpacity, targetBeamOp, damp);
    if (speakerRig) {
      this.curBeamPos.lerp(speakerRig.chairWorldPos, damp);
    }
    this.beamMesh.visible = this.curBeamOpacity > 0.01;
    if (this.beamMesh.visible) {
      this.beamMesh.position.set(this.curBeamPos.x, SANCTUM_FLOOR_Y, this.curBeamPos.z);
      this.beamMat.uniforms.uTime.value = this.elapsed;
      this.beamMat.uniforms.uOpacity.value = this.curBeamOpacity;
      this.speakerLight.position.set(this.curBeamPos.x, 2.35, this.curBeamPos.z);
      this.speakerLight.intensity = this.curBeamOpacity * 6.0;
    } else {
      this.speakerLight.intensity = 0;
    }

    // 4. Glowing 3D Aiming Energy Arc
    const targetAimOp = this.aimArcMesh ? 0.95 : 0;
    this.curAimOpacity = THREE.MathUtils.lerp(this.curAimOpacity, targetAimOp, damp);
    if (this.aimArcMesh) {
      this.aimArcMat.uniforms.uTime.value = this.elapsed;
      this.aimArcMat.uniforms.uOpacity.value = this.curAimOpacity;
    }

    // 5. Drifting Cathedral Dust Motes (subtle, elevated away from foreground lens)
    const posAttr = this.particlePoints.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < this.particleCount; i++) {
      const ix = i * 3;
      arr[ix + 1] += this.particleSpeeds[i] * dt;
      arr[ix] += Math.sin(this.elapsed * 0.45 + this.particlePhases[i]) * 0.04 * dt;
      arr[ix + 2] += Math.cos(this.elapsed * 0.38 + this.particlePhases[i]) * 0.04 * dt;
      if (arr[ix + 1] > 5.6) {
        arr[ix + 1] = 0.8;
      }
    }
    posAttr.needsUpdate = true;

    // 6. Camera Director
    if (!this.isSeatedPOVActive() && !this.isDraggingCamera && phase === "LOBBY" && !this.state?.mySeat) {
      this.overviewAzimuth += dt * 0.055;
    }
    this.smoothParallax.lerp(this.pointerParallax, damp * 0.7);
    this.computeTargetCamera();
    this.currentCamPos.lerp(this.targetCamPos, damp * 0.85);
    this.currentLookAt.lerp(this.targetLookAt, damp * 0.85);
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, this.targetFov, damp);
    this.applyCamera();

    // 7. Render
    if (this.composer && this.quality === "ultra") {
      if (this.finishPass) {
        this.finishPass.uniforms.uTime.value = this.elapsed;
        this.finishPass.uniforms.uEdgeTint.value.copy(this.curBg);
      }
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // 8. Project crisp 3D-to-2D Floating Nameplates & Core Pill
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
    this.hall?.dispose();
    this.hdriRenderTarget?.dispose();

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
