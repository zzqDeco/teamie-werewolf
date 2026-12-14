import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ROLE_ARCANA, TAROT_BACK_IMAGE } from "../tarotArt";
import type { Phase, Role, SeatView } from "../types";
import {
  createBrushedBrassTextures,
  createEnamelCrestTexture,
  createObsidianTableTextures,
  createSoftGlowTexture,
} from "./proceduralTextures";
import {
  CinematicFinishShader,
  createAimArcMaterial,
  createCountdownArcMaterial,
  createFlameMaterial,
  createMistMaterial,
  createVolumetricBeamMaterial,
} from "./shaders";
import { createArcaneStudioEnv } from "./studioEnv";

export type RenderQuality = "ultra" | "balanced";
export type SceneLayoutMode = "panoramic" | "stacked";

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
  seats: RoundtableSeatVisual[];
  currentSpeakerSeat?: number;
  aimedSeat: number | null;
  isDangerAim: boolean;
  showTimer: boolean;
  countdownPct: number;
  isUrgent: boolean;
  winner?: "WOLF" | "GOOD";
  layoutMode: SceneLayoutMode;
  quality: RenderQuality;
}

export interface RoundtableEngineCallbacks {
  onSeatClick: (seatNum: number) => void;
  onSeatHover?: (seatNum: number | null) => void;
  onContextLost?: () => void;
  getBadgeElement: (seatNum: number) => HTMLElement | null;
  getCoreElement: () => HTMLElement | null;
}

interface SeatRig {
  seatNum: number;
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  pedestalMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  plaquePivot: THREE.Group;
  plaqueFaceMat: THREE.MeshStandardMaterial;
  runeRing: THREE.Mesh;
  runeMat: THREE.MeshBasicMaterial;
  candleGroup: THREE.Group;
  candleWax: THREE.Mesh;
  flameMesh: THREE.Group;
  flameMat: THREE.ShaderMaterial;
  worldPos: THREE.Vector3;
  badgeAnchor: THREE.Vector3;
  currentLift: number;
  targetLift: number;
  currentPlaqueTilt: number;
  targetPlaqueTilt: number;
  currentFlameIntensity: number;
  targetFlameIntensity: number;
  textureKey: string;
  interactive: boolean;
}

interface PhaseMood {
  bg: THREE.Color;
  fog: THREE.Color;
  keyColor: THREE.Color;
  keyIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  fillColor: THREE.Color;
  fillIntensity: number;
  coreColor: THREE.Color;
  mistColor: THREE.Color;
  mistOpacity: number;
  particleColor: THREE.Color;
  candleOuter: THREE.Color;
  polarOffset: number;
}

const PHASE_MOODS: Record<Phase, PhaseMood> = {
  LOBBY: {
    bg: new THREE.Color(0x0c0b13),
    fog: new THREE.Color(0x0c0b13),
    keyColor: new THREE.Color(0xffdfa3),
    keyIntensity: 2.55,
    rimColor: new THREE.Color(0xd4a45a),
    rimIntensity: 1.65,
    fillColor: new THREE.Color(0x766cb8),
    fillIntensity: 0.72,
    coreColor: new THREE.Color(0xf0c975),
    mistColor: new THREE.Color(0xc89f54),
    mistOpacity: 0.14,
    particleColor: new THREE.Color(0xf2d38a),
    candleOuter: new THREE.Color(0xff9f42),
    polarOffset: 0.0,
  },
  NIGHT: {
    bg: new THREE.Color(0x07060d),
    fog: new THREE.Color(0x080712),
    keyColor: new THREE.Color(0x8fa4ff),
    keyIntensity: 1.55,
    rimColor: new THREE.Color(0xd9445b),
    rimIntensity: 2.25,
    fillColor: new THREE.Color(0x6d56c4),
    fillIntensity: 0.95,
    coreColor: new THREE.Color(0xa68cf8),
    mistColor: new THREE.Color(0x6c52c9),
    mistOpacity: 0.34,
    particleColor: new THREE.Color(0xc59eff),
    candleOuter: new THREE.Color(0xc86bff),
    polarOffset: -0.06,
  },
  DAY_ANNOUNCE: {
    bg: new THREE.Color(0x100d15),
    fog: new THREE.Color(0x100d15),
    keyColor: new THREE.Color(0xffe7b8),
    keyIntensity: 3.1,
    rimColor: new THREE.Color(0xf0bd6a),
    rimIntensity: 1.85,
    fillColor: new THREE.Color(0x887ec2),
    fillIntensity: 0.78,
    coreColor: new THREE.Color(0xffdf8c),
    mistColor: new THREE.Color(0xd9ae62),
    mistOpacity: 0.12,
    particleColor: new THREE.Color(0xffe39e),
    candleOuter: new THREE.Color(0xffa748),
    polarOffset: 0.02,
  },
  DAY_SPEECH: {
    bg: new THREE.Color(0x0e0c14),
    fog: new THREE.Color(0x0e0c14),
    keyColor: new THREE.Color(0xffe1a8),
    keyIntensity: 2.75,
    rimColor: new THREE.Color(0xe6b663),
    rimIntensity: 1.75,
    fillColor: new THREE.Color(0x7c74b8),
    fillIntensity: 0.72,
    coreColor: new THREE.Color(0xf4d282),
    mistColor: new THREE.Color(0xcba258),
    mistOpacity: 0.11,
    particleColor: new THREE.Color(0xf8db95),
    candleOuter: new THREE.Color(0xff9e3d),
    polarOffset: 0.01,
  },
  DAY_VOTE: {
    bg: new THREE.Color(0x11090e),
    fog: new THREE.Color(0x11090e),
    keyColor: new THREE.Color(0xffcda0),
    keyIntensity: 2.45,
    rimColor: new THREE.Color(0xe6485b),
    rimIntensity: 2.55,
    fillColor: new THREE.Color(0x9a4c6b),
    fillIntensity: 0.85,
    coreColor: new THREE.Color(0xe85668),
    mistColor: new THREE.Color(0xc23c52),
    mistOpacity: 0.24,
    particleColor: new THREE.Color(0xff967d),
    candleOuter: new THREE.Color(0xff6a4a),
    polarOffset: -0.02,
  },
  GAME_OVER: {
    bg: new THREE.Color(0x0d0b14),
    fog: new THREE.Color(0x0d0b14),
    keyColor: new THREE.Color(0xffe9b5),
    keyIntensity: 3.15,
    rimColor: new THREE.Color(0x7ce0a8),
    rimIntensity: 2.0,
    fillColor: new THREE.Color(0x9a8cd4),
    fillIntensity: 0.9,
    coreColor: new THREE.Color(0x7ce0a8),
    mistColor: new THREE.Color(0x62c48c),
    mistOpacity: 0.22,
    particleColor: new THREE.Color(0xffe8a3),
    candleOuter: new THREE.Color(0xffbe5c),
    polarOffset: 0.03,
  },
};

const BASE_POLAR_ANGLE = 0.86; // ~49 degrees from vertical: architectural & commanding tabletop angle
const MIN_POLAR_ANGLE = 0.48;
const MAX_POLAR_ANGLE = 1.12;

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
  private tableTex: ReturnType<typeof createObsidianTableTextures>;
  private brassTex: ReturnType<typeof createBrushedBrassTextures>;
  private glowTex: THREE.CanvasTexture;
  private roleTextures = new Map<string, THREE.Texture>();
  private enamelTextures = new Map<string, THREE.CanvasTexture>();
  private textureLoader = new THREE.TextureLoader();

  // Shared geometries & materials for cleanup
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];
  private seatGeos: THREE.BufferGeometry[] = [];
  private seatSharedMats: THREE.Material[] = [];

  // Lighting
  private ambientLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private fillLight: THREE.PointLight;
  private coreLight: THREE.PointLight;
  private speakerLight: THREE.PointLight;

  // Dynamic Scene Groups
  private astrolabeOuterRing!: THREE.Mesh;
  private astrolabeMidRing!: THREE.Mesh;
  private astrolabeInnerRing!: THREE.Mesh;
  private coreGroup!: THREE.Group;
  private coreCrystal!: THREE.Mesh;
  private coreHeart!: THREE.Mesh;
  private coreHeartMat!: THREE.MeshStandardMaterial;
  private coreGimbalA!: THREE.Mesh;
  private coreGimbalB!: THREE.Mesh;
  private countdownMat!: THREE.ShaderMaterial;
  private mistMat!: THREE.ShaderMaterial;
  private beamMesh!: THREE.Mesh;
  private beamMat!: THREE.ShaderMaterial;
  private aimArcMesh: THREE.Mesh | null = null;
  private aimArcMat!: THREE.ShaderMaterial;
  private aimArcKey = "";
  private particlePoints!: THREE.Points;
  private particleMat!: THREE.PointsMaterial;
  private particleSpeeds!: Float32Array;
  private particlePhases!: Float32Array;
  private particleCount = 160;

  // Seat Rigs
  private seatsGroup = new THREE.Group();
  private seatRigs = new Map<number, SeatRig>();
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

  // Camera orbit & parallax
  private targetAzimuth = 0;
  private currentAzimuth = 0;
  private targetPolar = BASE_POLAR_ANGLE;
  private currentPolar = BASE_POLAR_ANGLE;
  private targetDistance = 10.5;
  private currentDistance = 10.5;
  private pointerParallax = new THREE.Vector2(0, 0);
  private smoothParallax = new THREE.Vector2(0, 0);
  private targetViewOffsetX = 0;
  private currentViewOffsetX = 0;
  private targetViewOffsetY = 0;
  private currentViewOffsetY = 0;

  // Live mood colors (damped every frame)
  private curBg = new THREE.Color(0x0c0b13);
  private curFog = new THREE.Color(0x0c0b13);
  private curCoreCol = new THREE.Color(0xf0c975);
  private curMistCol = new THREE.Color(0xc89f54);
  private curMistOpacity = 0.14;
  private curBeamOpacity = 0;
  private curBeamPos = new THREE.Vector3(0, 0, 0);
  private curAimOpacity = 0;

  // Pointer interaction (click vs drag orbit)
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private hoveredSeat: number | null = null;
  private isPointerDown = false;
  private isDraggingOrbit = false;
  private downPos = new THREE.Vector2();
  private lastDragPos = new THREE.Vector2();

  // Temp vectors for zero-GC RAF loop
  private tmpVec = new THREE.Vector3();

  // Bound event listeners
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

    // 1. WebGLRenderer with ACESFilmic tone mapping
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = this.quality === "ultra";
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(this.getTargetDpr());
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.domElement.className = "ww-3d-canvas";
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Fog & Procedural Studio IBL
    this.scene = new THREE.Scene();
    this.scene.background = this.curBg.clone();
    this.scene.fog = new THREE.FogExp2(this.curFog.getHex(), 0.042);

    this.envHandle = createArcaneStudioEnv(this.renderer);
    this.scene.environment = this.envHandle.envMap;
    this.scene.environmentIntensity = 1.08;

    // 3. Telephoto-cinematic PerspectiveCamera
    this.camera = new THREE.PerspectiveCamera(36, this.width / this.height, 0.2, 60);

    // 4. Procedural PBR Textures
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.tableTex = createObsidianTableTextures(maxAniso);
    this.brassTex = createBrushedBrassTextures(Math.min(4, maxAniso));
    this.glowTex = createSoftGlowTexture();
    this.preloadTarotTextures(maxAniso);

    // 5. Three-point + core + speaker architectural lighting
    this.ambientLight = new THREE.HemisphereLight(0x9b92d8, 0x16121f, 0.62);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xffdfa3, 2.55);
    this.keyLight.position.set(-4.8, 8.6, 5.2);
    this.keyLight.castShadow = this.quality === "ultra";
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 22;
    this.keyLight.shadow.camera.left = -5.5;
    this.keyLight.shadow.camera.right = 5.5;
    this.keyLight.shadow.camera.top = 5.5;
    this.keyLight.shadow.camera.bottom = -5.5;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xd4a45a, 1.65);
    this.rimLight.position.set(5.4, 5.2, -5.8);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.PointLight(0x766cb8, 0.85, 16, 1.6);
    this.fillLight.position.set(0, 3.8, 0);
    this.scene.add(this.fillLight);

    this.coreLight = new THREE.PointLight(0xf0c975, 2.2, 7.5, 1.8);
    this.coreLight.position.set(0, 1.05, 0);
    this.scene.add(this.coreLight);

    this.speakerLight = new THREE.PointLight(0xffe19c, 0, 5.2, 1.8);
    this.speakerLight.position.set(0, 2.1, 0);
    this.scene.add(this.speakerLight);

    // 6. Build Sanctum Environment, Roundtable, Core, Mist, Beam & Particles
    this.buildSanctumArchitecture();
    this.buildTableAndAstrolabe();
    this.buildCentralRelicCore();
    this.buildAtmosphereAndEffects();
    this.scene.add(this.seatsGroup);

    // 7. Setup Post-Processing Composer if ultra quality
    this.rebuildComposer();

    // 8. Sync initial game state
    this.updateState(initialState);
    this.currentViewOffsetX = this.targetViewOffsetX;
    this.currentViewOffsetY = this.targetViewOffsetY;
    this.currentDistance = this.targetDistance;
    this.applyCameraTransform();

    // 9. Attach DOM & Resize Listeners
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

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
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

  private buildSanctumArchitecture() {
    // Deep matte obsidian floor receiving soft shadows beneath the altar table
    const floorGeo = this.trackGeo(new THREE.CircleGeometry(18, 64));
    const floorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x09080f,
        roughness: 0.72,
        metalness: 0.18,
      }),
    );
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.98;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Stepped circular obsidian sanctum dais under the table
    const daisGeo = this.trackGeo(new THREE.CylinderGeometry(4.45, 4.75, 0.22, 64));
    const daisMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x100e19,
        roughness: 0.48,
        metalness: 0.24,
      }),
    );
    const dais = new THREE.Mesh(daisGeo, daisMat);
    dais.position.y = -0.87;
    dais.receiveShadow = true;
    this.scene.add(dais);

    // Subtle brass floor trim encircling the dais
    const daisRimGeo = this.trackGeo(new THREE.TorusGeometry(4.46, 0.024, 12, 96));
    const daisRimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc29848,
        metalness: 0.9,
        roughness: 0.34,
      }),
    );
    const daisRim = new THREE.Mesh(daisRimGeo, daisRimMat);
    daisRim.rotation.x = Math.PI / 2;
    daisRim.position.y = -0.76;
    this.scene.add(daisRim);

    // Sculptural central pedestal pillar supporting the roundtable
    const pillarGeo = this.trackGeo(new THREE.CylinderGeometry(1.15, 1.55, 0.78, 32));
    const pillarMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x12101c,
        roughness: 0.42,
        metalness: 0.3,
      }),
    );
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.y = -0.39;
    pillar.receiveShadow = true;
    this.scene.add(pillar);

    // Distant gothic obsidian sanctum colonnade + gilded capital trims (adds upper depth in panoramic framing)
    const colGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.32, 7.6, 8));
    const colMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x100e1a,
        roughness: 0.56,
        metalness: 0.28,
      }),
    );
    const capGeo = this.trackGeo(new THREE.TorusGeometry(0.28, 0.025, 10, 8));
    const capMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb89045,
        metalness: 0.9,
        roughness: 0.32,
      }),
    );
    // Rear cathedral apse colonnade (positioned behind/flanking the roundtable so no pillar obstructs foreground)
    const apseAngles = [-Math.PI * 0.92, -Math.PI * 0.71, -Math.PI * 0.5, -Math.PI * 0.29, -Math.PI * 0.08];
    const colR = 7.15;
    for (const a of apseAngles) {
      const cx = Math.cos(a) * colR;
      const cz = Math.sin(a) * colR;
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(cx, 2.75, cz);
      this.scene.add(col);

      const cap = new THREE.Mesh(capGeo, capMat);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(cx, 3.35, cz);
      this.scene.add(cap);
    }

    // Subtle elevated celestial dome ring framing the sanctum space above the table
    const crownHalo = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(7.05, 0.022, 10, 96)),
      capMat,
    );
    crownHalo.rotation.x = Math.PI / 2;
    crownHalo.position.y = 3.4;
    this.scene.add(crownHalo);
  }

  private buildTableAndAstrolabe() {
    // Main beveled obsidian marble tabletop
    const tableTopGeo = this.trackGeo(new THREE.CylinderGeometry(3.26, 3.14, 0.24, 96));
    const tableSideMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x151220,
        roughness: 0.38,
        metalness: 0.45,
        roughnessMap: this.brassTex.roughnessMap,
      }),
    );
    const tableTopMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: this.tableTex.map,
        roughnessMap: this.tableTex.roughnessMap,
        bumpMap: this.tableTex.bumpMap,
        bumpScale: 0.016,
        roughness: 0.85,
        metalness: 0.16,
        clearcoat: 0.46,
        clearcoatRoughness: 0.22,
        reflectivity: 0.72,
      }),
    );
    const tableMesh = new THREE.Mesh(tableTopGeo, [tableSideMat, tableTopMat, tableSideMat]);
    tableMesh.position.y = 0.0;
    tableMesh.receiveShadow = true;
    tableMesh.castShadow = true;
    this.scene.add(tableMesh);

    const brassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9b364,
        metalness: 0.92,
        roughness: 0.26,
        roughnessMap: this.brassTex.roughnessMap,
        bumpMap: this.brassTex.bumpMap,
        bumpScale: 0.008,
      }),
    );

    const antiqueBrassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa6813a,
        metalness: 0.88,
        roughness: 0.34,
        roughnessMap: this.brassTex.roughnessMap,
      }),
    );

    // Upper & lower sculpted brass molding rings around the marble circumference
    const upperRim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(3.26, 0.048, 16, 112)),
      brassMat,
    );
    upperRim.rotation.x = Math.PI / 2;
    upperRim.position.y = 0.125;
    upperRim.castShadow = true;
    this.scene.add(upperRim);

    const lowerRim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(3.16, 0.032, 12, 96)),
      antiqueBrassMat,
    );
    lowerRim.rotation.x = Math.PI / 2;
    lowerRim.position.y = -0.105;
    this.scene.add(lowerRim);

    // 12 decorative brass compass studs around the outer rim
    const studGeo = this.trackGeo(new THREE.OctahedronGeometry(0.055, 0));
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      const stud = new THREE.Mesh(studGeo, brassMat);
      stud.position.set(Math.cos(a) * 3.26, 0.145, Math.sin(a) * 3.26);
      stud.scale.set(1, 0.55, 1);
      stud.rotation.y = -a;
      this.scene.add(stud);
    }

    // Concentric floating counter-rotating machined astrolabe rings
    this.astrolabeOuterRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(2.96, 0.018, 12, 96)),
      antiqueBrassMat,
    );
    this.astrolabeOuterRing.rotation.x = Math.PI / 2;
    this.astrolabeOuterRing.position.y = 0.138;
    this.scene.add(this.astrolabeOuterRing);

    this.astrolabeMidRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(1.78, 0.016, 12, 84)),
      brassMat,
    );
    this.astrolabeMidRing.rotation.x = Math.PI / 2;
    this.astrolabeMidRing.position.y = 0.142;
    this.scene.add(this.astrolabeMidRing);

    this.astrolabeInnerRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(1.12, 0.022, 14, 72)),
      brassMat,
    );
    this.astrolabeInnerRing.rotation.x = Math.PI / 2;
    this.astrolabeInnerRing.position.y = 0.145;
    this.scene.add(this.astrolabeInnerRing);
  }

  private buildCentralRelicCore() {
    // Raised central obsidian socket + brass bezel
    const socket = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.92, 1.04, 0.12, 48)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x13111d,
          roughness: 0.32,
          metalness: 0.35,
        }),
      ),
    );
    socket.position.y = 0.16;
    socket.receiveShadow = true;
    this.scene.add(socket);

    // Luminous 3D Countdown Dial Ring inlaid around the central relic
    this.countdownMat = this.trackMat(createCountdownArcMaterial());
    const dialPlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.94, 1.94)),
      this.countdownMat,
    );
    dialPlane.rotation.x = -Math.PI / 2;
    dialPlane.position.y = 0.228;
    this.scene.add(dialPlane);

    // Levitating Crystal Fate Core + Dual Armillary Gyroscope Rings
    this.coreGroup = new THREE.Group();
    this.coreGroup.position.set(0, 0.86, 0);
    this.scene.add(this.coreGroup);

    const crystalMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e1a2e,
        roughness: 0.08,
        metalness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        transparent: true,
        opacity: 0.72,
        reflectivity: 0.95,
      }),
    );
    this.coreCrystal = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.36, 0)),
      crystalMat,
    );
    this.coreCrystal.scale.set(0.92, 1.32, 0.92);
    this.coreGroup.add(this.coreCrystal);

    this.coreHeartMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf6d487,
        emissive: 0xf0c975,
        emissiveIntensity: 1.65,
        roughness: 0.2,
        metalness: 0.4,
      }),
    );
    this.coreHeart = new THREE.Mesh(
      this.trackGeo(new THREE.IcosahedronGeometry(0.17, 1)),
      this.coreHeartMat,
    );
    this.coreGroup.add(this.coreHeart);

    const gimbalMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6c373,
        metalness: 0.94,
        roughness: 0.2,
        emissive: 0x473310,
        emissiveIntensity: 0.35,
      }),
    );

    this.coreGimbalA = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.54, 0.015, 12, 64)),
      gimbalMat,
    );
    this.coreGimbalA.rotation.x = Math.PI * 0.36;
    this.coreGroup.add(this.coreGimbalA);

    this.coreGimbalB = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.66, 0.012, 12, 64)),
      gimbalMat,
    );
    this.coreGimbalB.rotation.y = Math.PI * 0.25;
    this.coreGimbalB.rotation.x = -Math.PI * 0.28;
    this.coreGroup.add(this.coreGimbalB);
  }

  private buildAtmosphereAndEffects() {
    // 1. Drifting Low-Altitude Arcane Mist Plane
    this.mistMat = this.trackMat(createMistMaterial());
    const mistPlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(13.5, 13.5)),
      this.mistMat,
    );
    mistPlane.rotation.x = -Math.PI / 2;
    mistPlane.position.y = -0.32;
    this.scene.add(mistPlane);

    // 2. Volumetric Cathedral Speaker Spotlight Cone
    this.beamMat = this.trackMat(createVolumetricBeamMaterial());
    const beamGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.88, 4.9, 32, 1, true));
    beamGeo.translate(0, 2.45, 0);
    this.beamMesh = new THREE.Mesh(beamGeo, this.beamMat);
    this.beamMesh.position.y = 0.13;
    this.beamMesh.visible = false;
    this.scene.add(this.beamMesh);

    // 3. Shared Aiming Energy Arc Material
    this.aimArcMat = this.trackMat(createAimArcMaterial());

    // 4. Floating Golden Dust / Arcane Ember Particle Cloud
    this.particleCount = this.quality === "ultra" ? 160 : 84;
    const positions = new Float32Array(this.particleCount * 3);
    this.particleSpeeds = new Float32Array(this.particleCount);
    this.particlePhases = new Float32Array(this.particleCount);

    for (let i = 0; i < this.particleCount; i++) {
      const r = 0.6 + Math.random() * 5.2;
      const a = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = -0.4 + Math.random() * 4.8;
      positions[i * 3 + 2] = Math.sin(a) * r;
      this.particleSpeeds[i] = 0.14 + Math.random() * 0.28;
      this.particlePhases[i] = Math.random() * Math.PI * 2;
    }

    const particleGeo = this.trackGeo(new THREE.BufferGeometry());
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    this.particleMat = this.trackMat(
      new THREE.PointsMaterial({
        size: 0.12,
        map: this.glowTex,
        color: 0xf2d38a,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      }),
    );

    this.particlePoints = new THREE.Points(particleGeo, this.particleMat);
    this.scene.add(this.particlePoints);
  }

  private rebuildSeats(totalSlots: number) {
    // Clean up existing seat rigs
    for (const rig of this.seatRigs.values()) {
      rig.pedestalMat.dispose();
      rig.rimMat.dispose();
      rig.plaqueFaceMat.dispose();
      rig.runeMat.dispose();
      rig.flameMat.dispose();
    }
    this.seatRigs.clear();
    for (const g of this.seatGeos) g.dispose();
    for (const m of this.seatSharedMats) m.dispose();
    this.seatGeos = [];
    this.seatSharedMats = [];
    while (this.seatsGroup.children.length > 0) {
      this.seatsGroup.remove(this.seatsGroup.children[0]);
    }

    this.currentTotalSlots = totalSlots;
    const isNine = totalSlots > 6;
    const orbitRadius = isNine ? 2.54 : 2.4;
    const plaqueScale = isNine ? 0.86 : 1.0;

    const trackSeatGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.seatGeos.push(g);
      return g;
    };
    const trackSeatMat = <T extends THREE.Material>(m: T): T => {
      this.seatSharedMats.push(m);
      return m;
    };

    // Shared seat geometries for instanced efficiency
    const baseGeo = trackSeatGeo(new THREE.CylinderGeometry(0.41 * plaqueScale, 0.47 * plaqueScale, 0.13, 6));
    const rimGeo = trackSeatGeo(new THREE.TorusGeometry(0.43 * plaqueScale, 0.02, 10, 6));
    const hitGeo = trackSeatGeo(new THREE.CylinderGeometry(0.56 * plaqueScale, 0.56 * plaqueScale, 1.15, 12));
    const runeGeo = trackSeatGeo(new THREE.RingGeometry(0.49 * plaqueScale, 0.58 * plaqueScale, 32));
    const plaqueGeo = trackSeatGeo(
      new THREE.BoxGeometry(0.6 * plaqueScale, 0.8 * plaqueScale, 0.05),
    );
    const waxGeo = trackSeatGeo(new THREE.CylinderGeometry(0.056, 0.064, 0.24, 12));
    const saucerGeo = trackSeatGeo(new THREE.CylinderGeometry(0.11, 0.085, 0.03, 14));
    const flamePlaneGeo = trackSeatGeo(new THREE.PlaneGeometry(0.15, 0.25));

    const goldEdgeMat = trackSeatMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9b364,
        metalness: 0.92,
        roughness: 0.24,
      }),
    );
    const backCardMat = trackSeatMat(
      new THREE.MeshStandardMaterial({
        map: this.roleTextures.get("BACK") ?? null,
        roughness: 0.42,
        metalness: 0.28,
      }),
    );
    const waxMat = trackSeatMat(
      new THREE.MeshStandardMaterial({
        color: 0xefe3c8,
        roughness: 0.72,
        metalness: 0.02,
      }),
    );
    const invisibleHitMat = trackSeatMat(
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );

    for (let idx = 0; idx < totalSlots; idx++) {
      const seatNum = idx + 1;
      // Seat 1 at 12 o'clock (-Z on table), proceeding clockwise (+X -> +Z -> -X)
      const angle = -Math.PI / 2 + (idx * Math.PI * 2) / totalSlots;
      const sx = Math.cos(angle) * orbitRadius;
      const sz = Math.sin(angle) * orbitRadius;

      const root = new THREE.Group();
      root.position.set(sx, 0.13, sz);
      this.seatsGroup.add(root);

      // Invisible generous raycast hit cylinder
      const hitMesh = new THREE.Mesh(hitGeo, invisibleHitMat);
      hitMesh.position.y = 0.52;
      hitMesh.userData.seatNum = seatNum;
      root.add(hitMesh);

      // Hexagonal beveled obsidian pedestal
      const pedestalMat = new THREE.MeshStandardMaterial({
        color: 0x181524,
        roughness: 0.34,
        metalness: 0.32,
      });
      const base = new THREE.Mesh(baseGeo, pedestalMat);
      base.position.y = 0.065;
      base.castShadow = true;
      base.receiveShadow = true;
      base.userData.seatNum = seatNum;
      root.add(base);

      // Gold rim collar around pedestal
      const rimMat = new THREE.MeshStandardMaterial({
        color: 0xd4af63,
        metalness: 0.92,
        roughness: 0.24,
        emissive: 0x261a08,
        emissiveIntensity: 0.25,
      });
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.128;
      root.add(rim);

      // Table-level glowing status rune ring
      const runeMat = new THREE.MeshBasicMaterial({
        color: 0xd4af63,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const runeRing = new THREE.Mesh(runeGeo, runeMat);
      runeRing.rotation.x = -Math.PI / 2;
      runeRing.position.y = 0.012;
      root.add(runeRing);

      // Standing 3D Tarot / Enamel Totem Plaque (gently angled inward while facing viewer)
      const plaquePivot = new THREE.Group();
      plaquePivot.position.set(0, 0.13, 0);
      plaquePivot.rotation.y = -(sx / orbitRadius) * 0.34;
      root.add(plaquePivot);

      const plaqueFaceMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 0.28,
        roughness: 0.32,
        metalness: 0.16,
      });
      // BoxGeometry face order: +x, -x, +y, -y, +z (front), -z (back)
      const plaqueMesh = new THREE.Mesh(plaqueGeo, [
        goldEdgeMat,
        goldEdgeMat,
        goldEdgeMat,
        goldEdgeMat,
        plaqueFaceMat,
        backCardMat,
      ]);
      plaqueMesh.position.y = 0.43 * plaqueScale;
      plaqueMesh.castShadow = true;
      plaqueMesh.userData.seatNum = seatNum;
      plaquePivot.add(plaqueMesh);

      // Physical Ritual Wax Candle beside the pedestal
      const candleGroup = new THREE.Group();
      const tangentX = -Math.sin(angle) * 0.44 * plaqueScale;
      const tangentZ = Math.cos(angle) * 0.44 * plaqueScale;
      candleGroup.position.set(tangentX, 0.015, tangentZ);
      root.add(candleGroup);

      const saucer = new THREE.Mesh(saucerGeo, goldEdgeMat);
      saucer.position.y = 0.015;
      candleGroup.add(saucer);

      const candleWax = new THREE.Mesh(waxGeo, waxMat);
      candleWax.position.y = 0.14;
      candleWax.castShadow = true;
      candleGroup.add(candleWax);

      const flameMat = createFlameMaterial();
      flameMat.uniforms.uSeed.value = seatNum * 1.73;

      const flameMesh = new THREE.Group();
      flameMesh.position.y = 0.35;
      const fA = new THREE.Mesh(flamePlaneGeo, flameMat);
      const fB = new THREE.Mesh(flamePlaneGeo, flameMat);
      fB.rotation.y = Math.PI / 2;
      flameMesh.add(fA, fB);
      candleGroup.add(flameMesh);

      this.seatRigs.set(seatNum, {
        seatNum,
        root,
        hitMesh,
        pedestalMat,
        rimMat,
        plaquePivot,
        plaqueFaceMat,
        runeRing,
        runeMat,
        candleGroup,
        candleWax,
        flameMesh,
        flameMat,
        worldPos: new THREE.Vector3(sx, 0.13, sz),
        // Anchor crisp DOM nameplate slightly below the pedestal lip so 3D tarot plaque & candle stay unobstructed
        badgeAnchor: new THREE.Vector3(sx * 1.11, -0.02, sz * 1.11 + 0.22),
        currentLift: 0,
        targetLift: 0,
        currentPlaqueTilt: -0.22,
        targetPlaqueTilt: -0.22,
        currentFlameIntensity: 0,
        targetFlameIntensity: 0,
        textureKey: "",
        interactive: false,
      });
    }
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

    const start = new THREE.Vector3(0, 0.86, 0);
    const end = new THREE.Vector3(rig.worldPos.x, 0.56, rig.worldPos.z);
    const mid = new THREE.Vector3(end.x * 0.52, 1.72, end.z * 0.52);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.026, 8, false);

    this.aimArcMat.uniforms.uColor.value.setHex(isDangerAim ? 0xf24e62 : 0xf6d58b);
    this.aimArcMesh = new THREE.Mesh(tubeGeo, this.aimArcMat);
    this.scene.add(this.aimArcMesh);
  }

  public updateState(next: RoundtableSceneState) {
    const prevQuality = this.quality;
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

    // Update each seat rig's visual targets
    for (const item of next.seats) {
      const rig = this.seatRigs.get(item.seatNum);
      if (!rig) continue;

      rig.interactive = item.interactive;
      const isEmpty = !item.seat;
      const isAlive = Boolean(item.seat?.alive);
      const isHovered = this.hoveredSeat === item.seatNum && item.interactive;

      // Pedestal elevation & plaque tilt choreography
      rig.targetLift = item.isAimed
        ? 0.14
        : item.isSpeaking
          ? 0.11
          : isHovered
            ? 0.075
            : !isAlive && !isEmpty
              ? -0.045
              : 0;

      rig.targetPlaqueTilt = isEmpty
        ? -0.58
        : !isAlive
          ? -0.82 // Fallen/eliminated plaque tilts dramatically down
          : item.isAimed || item.isSpeaking
            ? -0.14 // Stands taller and prouder when spotlighted
            : -0.24;

      rig.targetFlameIntensity = isEmpty ? 0 : isAlive ? (item.isSpeaking || item.isAimed ? 1.38 : 1.0) : 0;
      rig.candleGroup.visible = !isEmpty;
      rig.candleWax.scale.y = isAlive ? 1.0 : 0.48;
      rig.candleWax.position.y = isAlive ? 0.14 : 0.08;

      // Pedestal & Rim emphasis colors
      if (item.isAimed) {
        const col = item.isDangerAim ? 0xe5485b : 0xf4d489;
        rig.rimMat.color.setHex(col);
        rig.rimMat.emissive.setHex(col);
        rig.rimMat.emissiveIntensity = 0.85;
        rig.runeMat.color.setHex(col);
        rig.runeMat.opacity = 0.88;
      } else if (item.isSpeaking) {
        rig.rimMat.color.setHex(0xffe094);
        rig.rimMat.emissive.setHex(0xf0c96f);
        rig.rimMat.emissiveIntensity = 0.72;
        rig.runeMat.color.setHex(0xffe094);
        rig.runeMat.opacity = 0.78;
      } else if (item.isMe || item.isInspected) {
        rig.rimMat.color.setHex(0xead08e);
        rig.rimMat.emissive.setHex(0x6e511c);
        rig.rimMat.emissiveIntensity = 0.42;
        rig.runeMat.color.setHex(0xd4af63);
        rig.runeMat.opacity = 0.46;
      } else if (!isAlive && !isEmpty) {
        rig.rimMat.color.setHex(0x4b4658);
        rig.rimMat.emissive.setHex(0x000000);
        rig.rimMat.emissiveIntensity = 0;
        rig.runeMat.color.setHex(0x524b60);
        rig.runeMat.opacity = 0.12;
      } else {
        rig.rimMat.color.setHex(0xc8a356);
        rig.rimMat.emissive.setHex(0x281c08);
        rig.rimMat.emissiveIntensity = isHovered ? 0.5 : 0.2;
        rig.runeMat.color.setHex(0xd4af63);
        rig.runeMat.opacity = isHovered ? 0.58 : isEmpty ? 0.08 : 0.22;
      }

      // Plaque face texture (real Tarot artwork if knownRole visible, else cloisonné enamel crest)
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
          rig.plaqueFaceMat.emissiveIntensity = isAlive ? 0.34 : 0.1;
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

    // Update 3D aim arc geometry
    this.updateAimArc(next.aimedSeat, next.isDangerAim);

    // Update countdown dial shader uniforms
    this.countdownMat.uniforms.uProgress.value = next.showTimer
      ? Math.min(1, Math.max(0, next.countdownPct / 100))
      : 1.0;
    this.countdownMat.uniforms.uColor.value.setHex(
      next.isUrgent ? 0xf25264 : next.phase === "NIGHT" ? 0xb79eff : 0xf3d48c,
    );
    this.countdownMat.uniforms.uOpacity.value = next.showTimer ? 0.96 : 0.42;

    this.recomputeCameraFraming();
  }

  private recomputeCameraFraming() {
    const layoutMode = this.state?.layoutMode ?? "stacked";
    const isPanoramic = layoutMode === "panoramic";

    // In panoramic mode (Plan A >= 660px), the roundtable sits gracefully centered in the left ~54% theater column
    const stageWidth = isPanoramic ? this.width * 0.54 : this.width;
    const stageHeight = isPanoramic ? Math.max(260, this.height - 96) : this.height;

    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = this.width / Math.max(1, this.height);
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

    // Table + seat pedestals + floating labels bounding radius in world units
    const worldRadius = this.currentTotalSlots > 6 ? 3.95 : 3.82;
    const widthRatio = stageWidth / Math.max(1, this.width);
    const heightRatio = stageHeight / Math.max(1, this.height);

    const distForHeight = worldRadius / (Math.tan(vFovRad / 2) * heightRatio * 0.88);
    const distForWidth = worldRadius / (Math.tan(hFovRad / 2) * widthRatio * 0.88);

    this.targetDistance = Math.max(distForHeight, distForWidth, 9.6);
    this.targetViewOffsetX = isPanoramic ? this.width * 0.215 : 0;
    // Gentle upward optical lift so the circular perspective & lower dais balance cleanly with bottom inspector
    this.targetViewOffsetY = isPanoramic ? this.height * 0.055 : this.height * 0.04;
  }

  private applyCameraTransform() {
    const sinP = Math.sin(this.currentPolar);
    const cosP = Math.cos(this.currentPolar);
    const az = this.currentAzimuth + this.smoothParallax.x * 0.14;
    const pol = THREE.MathUtils.clamp(
      this.currentPolar + this.smoothParallax.y * 0.08,
      MIN_POLAR_ANGLE,
      MAX_POLAR_ANGLE,
    );

    const r = this.currentDistance;
    this.camera.position.set(
      Math.sin(az) * Math.sin(pol) * r,
      Math.cos(pol) * r + 0.15,
      Math.cos(az) * Math.sin(pol) * r,
    );
    // Keep lookAt centered slightly above tabletop plane so pedestals frame cleanly
    this.camera.lookAt(0, 0.24 + (sinP - cosP) * 0.02, 0);

    if (Math.abs(this.currentViewOffsetX) > 0.5 || Math.abs(this.currentViewOffsetY) > 0.5) {
      this.camera.setViewOffset(
        this.width,
        this.height,
        this.currentViewOffsetX,
        this.currentViewOffsetY,
        this.width,
        this.height,
      );
    } else {
      this.camera.clearViewOffset();
      this.camera.aspect = this.width / Math.max(1, this.height);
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

    const renderPass = new RenderPass(this.scene, this.camera);
    composer.addPass(renderPass);

    // High-threshold selective bloom so ONLY flames, energy arcs, beams & crystal core glow
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      0.42,
      0.56,
      0.78,
    );
    composer.addPass(bloomPass);

    // Apply ACESFilmicToneMapping + sRGB encoding properly
    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    // Subtle cinematic edge vignette & whisper film finish
    const finishPass = new ShaderPass(CinematicFinishShader);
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
    this.renderer.setPixelRatio(this.getTargetDpr());
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setPixelRatio(this.getTargetDpr());
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(w, h);
    }
    this.recomputeCameraFraming();
  }

  public resetCameraAngle() {
    this.targetAzimuth = 0;
    this.targetPolar = BASE_POLAR_ANGLE;
  }

  private pickSeatAtClientPoint(clientX: number, clientY: number): number | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const targets: THREE.Object3D[] = [];
    for (const rig of this.seatRigs.values()) {
      targets.push(rig.hitMesh);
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
      if (!this.isDraggingOrbit && this.downPos.distanceTo(new THREE.Vector2(e.clientX, e.clientY)) > 5) {
        this.isDraggingOrbit = true;
        this.renderer.domElement.style.cursor = "grabbing";
      }
      if (this.isDraggingOrbit) {
        this.targetAzimuth -= dx * 0.0085;
        this.targetPolar = THREE.MathUtils.clamp(
          this.targetPolar - dy * 0.006,
          MIN_POLAR_ANGLE,
          MAX_POLAR_ANGLE,
        );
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
    this.isDraggingOrbit = false;
    this.downPos.set(e.clientX, e.clientY);
    this.lastDragPos.set(e.clientX, e.clientY);
  }

  private onPointerUp(e: PointerEvent) {
    if (!this.isPointerDown) return;
    const wasDragging = this.isDraggingOrbit;
    this.isPointerDown = false;
    this.isDraggingOrbit = false;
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
    // 1. Project each seat's 3D anchor to crisp DOM overlay badge coordinates
    for (const [seatNum, rig] of this.seatRigs.entries()) {
      const el = this.callbacks.getBadgeElement(seatNum);
      if (!el) continue;

      this.tmpVec.copy(rig.badgeAnchor);
      this.tmpVec.y += rig.currentLift;
      this.tmpVec.project(this.camera);

      const visible = this.tmpVec.z >= -1 && this.tmpVec.z <= 1;
      const x = (this.tmpVec.x * 0.5 + 0.5) * this.width;
      const y = (-this.tmpVec.y * 0.5 + 0.5) * this.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      el.style.opacity = visible ? "1" : "0";
    }

    // 2. Project central relic base anchor to crisp timer/status core pill (just below floating crystal)
    const coreEl = this.callbacks.getCoreElement();
    if (coreEl) {
      this.tmpVec.set(0, 0.08, 0.56);
      this.tmpVec.project(this.camera);
      const x = (this.tmpVec.x * 0.5 + 0.5) * this.width;
      const y = (-this.tmpVec.y * 0.5 + 0.5) * this.height;
      coreEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  }

  private animate = () => {
    if (this.disposed) return;
    this.rafId = window.requestAnimationFrame(this.animate);
    if (this.paused) return;

    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;
    const damp = 1 - Math.exp(-6.0 * dt);
    const slowDamp = 1 - Math.exp(-3.0 * dt);

    // 1. Smooth atmospheric phase transition
    const phase = this.state?.phase ?? "LOBBY";
    const baseMood = PHASE_MOODS[phase];
    const targetCoreCol =
      phase === "GAME_OVER" && this.state?.winner === "WOLF"
        ? new THREE.Color(0xef485c)
        : baseMood.coreColor;

    this.curBg.lerp(baseMood.bg, slowDamp);
    this.curFog.lerp(baseMood.fog, slowDamp);
    this.scene.background = this.curBg;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.curFog);
    }

    this.keyLight.color.lerp(baseMood.keyColor, slowDamp);
    this.keyLight.intensity = THREE.MathUtils.lerp(
      this.keyLight.intensity,
      baseMood.keyIntensity,
      slowDamp,
    );
    this.rimLight.color.lerp(baseMood.rimColor, slowDamp);
    this.rimLight.intensity = THREE.MathUtils.lerp(
      this.rimLight.intensity,
      baseMood.rimIntensity,
      slowDamp,
    );
    this.fillLight.color.lerp(baseMood.fillColor, slowDamp);
    this.fillLight.intensity = THREE.MathUtils.lerp(
      this.fillLight.intensity,
      baseMood.fillIntensity,
      slowDamp,
    );

    this.curCoreCol.lerp(targetCoreCol, slowDamp);
    this.coreHeartMat.color.copy(this.curCoreCol);
    this.coreHeartMat.emissive.copy(this.curCoreCol);
    this.coreHeartMat.emissiveIntensity = 1.55 + Math.sin(this.elapsed * 2.6) * 0.28;
    this.coreLight.color.copy(this.curCoreCol);

    this.curMistCol.lerp(baseMood.mistColor, slowDamp);
    this.curMistOpacity = THREE.MathUtils.lerp(this.curMistOpacity, baseMood.mistOpacity, slowDamp);
    this.mistMat.uniforms.uTime.value = this.elapsed;
    this.mistMat.uniforms.uColor.value.copy(this.curMistCol);
    this.mistMat.uniforms.uOpacity.value = this.curMistOpacity;
    this.particleMat.color.lerp(baseMood.particleColor, slowDamp);

    // 2. Astrolabe & Central Crystal Choreography
    this.astrolabeOuterRing.rotation.z = this.elapsed * 0.07;
    this.astrolabeMidRing.rotation.z = -this.elapsed * 0.13;
    this.astrolabeInnerRing.rotation.z = this.elapsed * 0.21;

    this.coreGroup.position.y = 0.86 + Math.sin(this.elapsed * 1.8) * 0.055;
    this.coreCrystal.rotation.y = this.elapsed * 0.42;
    this.coreHeart.rotation.y = -this.elapsed * 0.78;
    this.coreHeart.rotation.x = this.elapsed * 0.45;
    this.coreGimbalA.rotation.z = this.elapsed * 0.55;
    this.coreGimbalA.rotation.y = this.elapsed * 0.32;
    this.coreGimbalB.rotation.z = -this.elapsed * 0.48;
    this.coreGimbalB.rotation.x = -Math.PI * 0.28 + Math.sin(this.elapsed * 0.6) * 0.18;

    this.countdownMat.uniforms.uTime.value = this.elapsed;

    // 3. Per-Seat Pedestal Lift, Plaque Tilt & Flickering Ritual Candles
    for (const rig of this.seatRigs.values()) {
      rig.currentLift = THREE.MathUtils.lerp(rig.currentLift, rig.targetLift, damp);
      rig.root.position.y = 0.13 + rig.currentLift;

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
        rig.flameMat.uniforms.uOuterColor.value.lerp(baseMood.candleOuter, slowDamp);
      }

      rig.runeRing.rotation.z = this.elapsed * (rig.targetLift > 0.1 ? 0.9 : 0.25);
    }

    // 4. Volumetric Speaker Spotlight Cone Tracking
    const speakerRig =
      phase === "DAY_SPEECH" && this.state?.currentSpeakerSeat
        ? this.seatRigs.get(this.state.currentSpeakerSeat)
        : undefined;
    const targetBeamOp = speakerRig ? 0.46 : 0;
    this.curBeamOpacity = THREE.MathUtils.lerp(this.curBeamOpacity, targetBeamOp, damp);
    if (speakerRig) {
      this.curBeamPos.lerp(speakerRig.worldPos, damp);
    }
    this.beamMesh.visible = this.curBeamOpacity > 0.01;
    if (this.beamMesh.visible) {
      this.beamMesh.position.set(this.curBeamPos.x, 0.13, this.curBeamPos.z);
      this.beamMat.uniforms.uTime.value = this.elapsed;
      this.beamMat.uniforms.uOpacity.value = this.curBeamOpacity;
      this.speakerLight.position.set(this.curBeamPos.x, 2.05, this.curBeamPos.z);
      this.speakerLight.intensity = this.curBeamOpacity * 5.2;
    } else {
      this.speakerLight.intensity = 0;
    }

    // 5. Flowing 3D Aiming Energy Arc
    const targetAimOp = this.aimArcMesh ? 0.95 : 0;
    this.curAimOpacity = THREE.MathUtils.lerp(this.curAimOpacity, targetAimOp, damp);
    if (this.aimArcMesh) {
      this.aimArcMat.uniforms.uTime.value = this.elapsed;
      this.aimArcMat.uniforms.uOpacity.value = this.curAimOpacity;
    }

    // 6. Floating Atmospheric Dust / Ember Motes
    const posAttr = this.particlePoints.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < this.particleCount; i++) {
      const ix = i * 3;
      arr[ix + 1] += this.particleSpeeds[i] * dt;
      arr[ix] += Math.sin(this.elapsed * 0.7 + this.particlePhases[i]) * 0.08 * dt;
      arr[ix + 2] += Math.cos(this.elapsed * 0.6 + this.particlePhases[i]) * 0.08 * dt;
      if (arr[ix + 1] > 4.4) {
        arr[ix + 1] = -0.35;
      }
    }
    posAttr.needsUpdate = true;

    // 7. Smooth Camera Orbit, Framing & Pointer Parallax
    this.currentAzimuth = THREE.MathUtils.lerp(this.currentAzimuth, this.targetAzimuth, damp);
    this.currentPolar = THREE.MathUtils.lerp(
      this.currentPolar,
      THREE.MathUtils.clamp(this.targetPolar + baseMood.polarOffset, MIN_POLAR_ANGLE, MAX_POLAR_ANGLE),
      damp,
    );
    this.currentDistance = THREE.MathUtils.lerp(this.currentDistance, this.targetDistance, damp);
    this.currentViewOffsetX = THREE.MathUtils.lerp(
      this.currentViewOffsetX,
      this.targetViewOffsetX,
      damp,
    );
    this.currentViewOffsetY = THREE.MathUtils.lerp(
      this.currentViewOffsetY,
      this.targetViewOffsetY,
      damp,
    );
    this.smoothParallax.lerp(this.pointerParallax, damp * 0.7);
    this.applyCameraTransform();

    // 8. Render Frame (Selective Bloom Composer in Ultra, direct ACESFilmic in Balanced)
    if (this.composer && this.quality === "ultra") {
      if (this.finishPass) {
        this.finishPass.uniforms.uTime.value = this.elapsed;
        this.finishPass.uniforms.uEdgeTint.value.copy(this.curBg);
      }
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // 9. Update 3D-to-2D Projected HUD Overlay Badges directly on DOM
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
    for (const rig of this.seatRigs.values()) {
      rig.pedestalMat.dispose();
      rig.rimMat.dispose();
      rig.plaqueFaceMat.dispose();
      rig.runeMat.dispose();
      rig.flameMat.dispose();
    }
    this.seatRigs.clear();

    for (const g of this.seatGeos) g.dispose();
    for (const m of this.seatSharedMats) m.dispose();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.roleTextures.values()) t.dispose();
    for (const t of this.enamelTextures.values()) t.dispose();
    this.roleTextures.clear();
    this.enamelTextures.clear();

    this.tableTex.dispose();
    this.brassTex.dispose();
    this.glowTex.dispose();
    this.envHandle.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
