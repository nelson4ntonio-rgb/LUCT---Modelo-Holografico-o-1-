/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Visualizador 3D Transparente de Flujos Internos y Partícula-Bit (Three.js + InstancedMesh):
 * - Planos 3D translúcidos por partición 4/3 (Piso 1 [F1..F4], Piso 2 [F5..F8], Piso 3 [F9..F12])
 *   y bloques de columnas (C1..C3, C4..C6, C7..C9) para ver el interior sin oclusión.
 * - Partículas-bit girando en órbita local según los bits reales de cada celda.
 * - Paquetes luminosos viajando en tiempo real sobre trayectorias reales del kernel:
 *   Cruz ADN (C5 ∪ F6), ductos C3/C6, alas {C2,C4}/{C7,C8}, Pedaleo F5↔F7 saltando F6,
 *   lazo F12→F1 y puentes inter-cuadrante (F6, C5) Q→Q+1.
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  HEX_432_CONTAINERS,
  HEX_C3_SAT_BIT,
  HEX_C9_CLK_MASK,
  HEX_PAYLOAD_MASK,
  HEX_ROWS,
  HEX_ROW_F1,
  HEX_ROW_F5,
  HEX_ROW_F6,
  HEX_ROW_F7,
  HEX_ROW_F8,
  HEX_ROW_F12,
  HEX_SECTORS,
  HEX_SECTOR_BYTE_OFF,
  Hex432State,
  hexByteOff,
} from '../kernel/luct_hexagonal_9b_108b_engine';
import {
  TELAR_CENTER_COL,
  TELAR_COLS,
  TELAR_DUCT_L_COL,
  TELAR_DUCT_R_COL,
  TELAR_ROWS,
  TELAR_ROW_F11,
  TELAR_ROW_F6,
  Telar432GridState,
  TelarSwapArrowKind,
  isTelarCellActive,
  isTelarRowActive,
  rowSumGrid,
} from '../kernel/luct_telar_toroidal_108b_engine';

export type Hex3DViewMode = 'grid_432b' | 'single_108b' | 'voxel_666_hex';
export type GridFlowModel = 'telar_updated' | 'hex_guard_f7';

interface Hexagonal108bVolume3DProps {
  simState: Hex432State;
  telarState?: Telar432GridState;
  gridFlowModel?: GridFlowModel;
  renderVersion: number;
  viewMode: Hex3DViewMode;
  selectedContainer: number;
  selectedRow: number;
  isPlaying?: boolean;
  onSelectContainer?: (container: number) => void;
  onSelectRow?: (row: number) => void;
  onChangeViewMode?: (mode: Hex3DViewMode) => void;
}

const TOTAL_CELLS_432 = HEX_432_CONTAINERS * TELAR_ROWS * TELAR_COLS; // 432
const BITS_PER_CELL = 6;
const TOTAL_BIT_SATELLITES = TOTAL_CELLS_432 * BITS_PER_CELL; // 2592
const MAX_FLOW_PACKETS = 420;
const SINGLE_SCALE = 1.32;

// Posiciones en tablero 2x2 de paridad alternada (u + v) mod 2
const CONTAINER_OFFSETS_2X2: readonly (readonly [number, number, number])[] = [
  [-2.45, 0, -2.25], // Q0 (u=0, v=0)
  [2.45, 0, -2.25],  // Q1 (u=1, v=0)
  [2.45, 0, 2.25],   // Q2 (u=1, v=1)
  [-2.45, 0, 2.25],  // Q3 (u=0, v=1)
];

// Coordenadas locales de una celda (r=0..11, c=0..8) dentro de la partición 4/3 transparente
function computeLocalCellCoords(row: number, col: number, scale: number, out: THREE.Vector3): THREE.Vector3 {
  const piso = Math.floor(row / 4); // 0: F1..F4, 1: F5..F8, 2: F9..F12
  const subRow = row % 4;            // 0..3
  const block = Math.floor(col / 3); // 0: C1..C3, 1: C4..C6, 2: C7..C9

  const lx = ((col - 4) * 0.34 + (block - 1) * 0.17) * scale;
  const ly = (1 - piso) * 1.48 * scale;
  const lz = (subRow - 1.5) * 0.74 * scale;
  return out.set(lx, ly, lz);
}

function computeWorldCellCoords(
  containerIdx: number,
  row: number,
  col: number,
  isSingle: boolean,
  out: THREE.Vector3
): THREE.Vector3 {
  const scale = isSingle ? SINGLE_SCALE : 1.0;
  computeLocalCellCoords(row, col, scale, out);
  if (!isSingle) {
    const off = CONTAINER_OFFSETS_2X2[containerIdx];
    out.x += off[0];
    out.y += off[1];
    out.z += off[2];
  }
  return out;
}

interface FlowEdge {
  p0x: number;
  p0y: number;
  p0z: number;
  p1x: number;
  p1y: number;
  p1z: number;
  p2x: number;
  p2y: number;
  p2z: number;
  colorHex: number;
  speed: number;
  scale: number;
  phaseOffset: number;
}

function colorForArrowKind(kind: TelarSwapArrowKind): number {
  switch (kind) {
    case 'c5_to_duct':
      return 0x22d3ee; // cian
    case 'duct_to_wing':
      return 0x34d399; // esmeralda
    case 'pedaleo':
      return 0xfbbf24; // oro
    case 'overpressure_f6':
      return 0xfb7185; // rosa/sobrepresion
    case 'retorno_b':
      return 0x2dd4bf; // verde azulado retorno B
    case 'disparo_c5':
      return 0xfde047; // disparo puente amarillo brillante
    case 'pulmon_f11':
      return 0xa78bfa; // violeta F11
    case 'expansion':
      return 0xc084fc; // expansion nivel
    case 'loop':
    default:
      return 0x38bdf8; // cielo loop vertical
  }
}

export const Hexagonal108bVolume3D: React.FC<Hexagonal108bVolume3DProps> = ({
  simState,
  telarState,
  gridFlowModel = 'telar_updated',
  renderVersion,
  viewMode,
  selectedContainer,
  selectedRow,
  isPlaying = true,
  onSelectContainer,
  onSelectRow,
  onChangeViewMode,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [diagAlignTick, setDiagAlignTick] = useState<number>(0);

  const stateRef = useRef({
    simState,
    telarState,
    gridFlowModel,
    viewMode,
    selectedContainer,
    selectedRow,
    isPlaying,
    onSelectContainer,
    onSelectRow,
  });
  stateRef.current = {
    simState,
    telarState,
    gridFlowModel,
    viewMode,
    selectedContainer,
    selectedRow,
    isPlaying,
    onSelectContainer,
    onSelectRow,
  };

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rebuildFlowsRef = useRef<(() => void) | null>(null);

  // Reencuadrar cámara suavemente al cambiar de vista
  useEffect(() => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    if (viewMode === 'grid_432b') {
      cam.position.set(7.4, 5.4, 8.2);
      ctrl.target.set(0, 0, 0);
    } else if (viewMode === 'single_108b') {
      cam.position.set(4.3, 2.7, 4.9);
      ctrl.target.set(0, 0, 0);
    } else {
      cam.position.set(3.9, 2.8, 4.3);
      ctrl.target.set(0, 0, 0);
    }
    ctrl.update();
  }, [viewMode]);

  useEffect(() => {
    if (diagAlignTick === 0) return;
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    cam.position.set(4.8, 4.8, 4.8);
    ctrl.target.set(0, 0, 0);
    ctrl.update();
  }, [diagAlignTick]);

  useEffect(() => {
    rebuildFlowsRef.current?.();
  }, [renderVersion, viewMode, gridFlowModel, selectedContainer, selectedRow]);

  useEffect(() => {
    const containerEl = mountRef.current;
    if (!containerEl) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) ?? '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(320, containerEl.clientWidth);
    const height = Math.max(360, containerEl.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    containerEl.innerHTML = '';
    containerEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060911');
    scene.fog = new THREE.FogExp2('#060911', 0.022);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(7.4, 5.4, 8.2);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.1;
    controls.maxDistance = 24;
    controls.target.set(0, 0, 0);
    controls.update();
    controlsRef.current = controls;

    // Iluminación limpia de laboratorio sin sombras opacas que ensucien las transparencias
    const hemi = new THREE.HemisphereLight('#cffafe', '#0f172a', 0.75);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight('#ffffff', 1.65);
    keyLight.position.set(6, 10, 7);
    scene.add(keyLight);
    const rimCyan = new THREE.DirectionalLight('#22d3ee', 0.9);
    rimCyan.position.set(-7, 3, -6);
    scene.add(rimCyan);
    const rimEmerald = new THREE.DirectionalLight('#34d399', 0.65);
    rimEmerald.position.set(5, -6, 6);
    scene.add(rimEmerald);

    const floorGrid = new THREE.GridHelper(16, 20, '#1e293b', '#0b1220');
    floorGrid.position.y = -2.35;
    scene.add(floorGrid);

    // =========================================================================
    // GRUPO A: ARQUITECTURA DE PLANOS 3D TRANSPARENTES (4×108 B / 108 B)
    // =========================================================================
    const gridGroup = new THREE.Group();
    scene.add(gridGroup);

    const planeGeom = new THREE.PlaneGeometry(3.46, 2.66);
    planeGeom.rotateX(-Math.PI / 2);

    const planeEdgeGeom = new THREE.EdgesGeometry(new THREE.BoxGeometry(3.46, 0.014, 2.66));
    const f7BarrierGeom = new THREE.BoxGeometry(3.38, 0.04, 0.56);
    const selRowBarGeom = new THREE.BoxGeometry(3.4, 0.055, 0.24);

    // Sub-rejilla 4/3 reutilizable por plano (3 bloques de columnas + 4 filas de profundidad)
    const buildPlaneWirePositions = () => {
      const pts: number[] = [];
      const xs = [-1.52, -1.18, -0.84, -0.34, 0, 0.34, 0.84, 1.18, 1.52];
      const zs = [-1.11, -0.37, 0.37, 1.11];
      for (const x of xs) {
        pts.push(x, 0, -1.25, x, 0, 1.25);
      }
      for (const z of zs) {
        pts.push(-1.66, 0, z, 1.66, 0, z);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      return g;
    };
    const planeGridLineGeom = buildPlaneWirePositions();

    // Rieles internos de conductos (Cruz ADN C5∪F6, Ductos C3/C6, Lazo F12→F1)
    const buildConduitLinesGeom = () => {
      const pts: number[] = [];
      const vA = new THREE.Vector3();
      const vB = new THREE.Vector3();
      // Espina C5 conectando F1..F12
      for (let r = 0; r < TELAR_ROWS - 1; r++) {
        computeLocalCellCoords(r, TELAR_CENTER_COL, 1, vA);
        computeLocalCellCoords(r + 1, TELAR_CENTER_COL, 1, vB);
        pts.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z);
      }
      // Lazo retorno F12 -> F1
      computeLocalCellCoords(11, TELAR_CENTER_COL, 1, vA);
      computeLocalCellCoords(0, TELAR_CENTER_COL, 1, vB);
      pts.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      return g;
    };
    const spineC5Geom = buildConduitLinesGeom();

    const buildDuctGeom = (col: number) => {
      const pts: number[] = [];
      const vA = new THREE.Vector3();
      const vB = new THREE.Vector3();
      for (let r = 0; r < TELAR_ROWS - 1; r++) {
        computeLocalCellCoords(r, col, 1, vA);
        computeLocalCellCoords(r + 1, col, 1, vB);
        pts.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      return g;
    };
    const ductC3Geom = buildDuctGeom(TELAR_DUCT_L_COL);
    const ductC6Geom = buildDuctGeom(TELAR_DUCT_R_COL);

    const f6BarGeom = new THREE.CylinderGeometry(0.022, 0.022, 3.12, 8);
    f6BarGeom.rotateZ(Math.PI / 2);

    const planeMatDefault = new THREE.MeshBasicMaterial({
      color: '#0ea5e9',
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const planeMatSelected = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.09,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const planeEdgeMatDim = new THREE.LineBasicMaterial({
      color: '#1e293b',
      transparent: true,
      opacity: 0.65,
    });
    const planeEdgeMatSel = new THREE.LineBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.9,
    });
    const planeGridMat = new THREE.LineBasicMaterial({
      color: '#1e293b',
      transparent: true,
      opacity: 0.52,
    });
    const spineC5LineMat = new THREE.LineBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.72,
    });
    const ductC3LineMat = new THREE.LineBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.55,
    });
    const ductC6LineMat = new THREE.LineBasicMaterial({
      color: '#2dd4bf',
      transparent: true,
      opacity: 0.55,
    });
    const f7BarrierMat = new THREE.MeshBasicMaterial({
      color: '#334155',
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const selRowBarMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });

    interface ContainerPlaneRig {
      root: THREE.Group;
      floorMeshes: THREE.Mesh[];
      floorEdges: THREE.LineSegments[];
      f6Bar: THREE.Mesh;
      f6BarMat: THREE.MeshStandardMaterial;
      f7Barrier: THREE.Mesh;
      selRowBar: THREE.Mesh;
    }
    const containerRigs: ContainerPlaneRig[] = [];

    const tmpPos = new THREE.Vector3();
    for (let c = 0; c < HEX_432_CONTAINERS; c++) {
      const root = new THREE.Group();
      gridGroup.add(root);

      const floorMeshes: THREE.Mesh[] = [];
      const floorEdges: THREE.LineSegments[] = [];
      for (let p = 0; p < 3; p++) {
        const y = (1 - p) * 1.48;
        const pMesh = new THREE.Mesh(planeGeom, planeMatDefault);
        pMesh.position.y = y;
        const pEdges = new THREE.LineSegments(planeEdgeGeom, planeEdgeMatDim);
        pEdges.position.y = y;
        const pGrid = new THREE.LineSegments(planeGridLineGeom, planeGridMat);
        pGrid.position.y = y;
        root.add(pMesh, pEdges, pGrid);
        floorMeshes.push(pMesh);
        floorEdges.push(pEdges);
      }

      const spineLines = new THREE.LineSegments(spineC5Geom, spineC5LineMat);
      const ductL = new THREE.LineSegments(ductC3Geom, ductC3LineMat);
      const ductR = new THREE.LineSegments(ductC6Geom, ductC6LineMat);
      root.add(spineLines, ductL, ductR);

      const f6BarMat = new THREE.MeshStandardMaterial({
        color: '#34d399',
        emissive: '#059669',
        emissiveIntensity: 0.75,
        roughness: 0.25,
        metalness: 0.5,
        transparent: true,
        opacity: 0.72,
      });
      const f6Bar = new THREE.Mesh(f6BarGeom, f6BarMat);
      computeLocalCellCoords(TELAR_ROW_F6, TELAR_CENTER_COL, 1, tmpPos);
      f6Bar.position.set(0, tmpPos.y, tmpPos.z);
      root.add(f6Bar);

      const f7Barrier = new THREE.Mesh(f7BarrierGeom, f7BarrierMat);
      computeLocalCellCoords(HEX_ROW_F7, TELAR_CENTER_COL, 1, tmpPos);
      f7Barrier.position.set(0, tmpPos.y, tmpPos.z);
      root.add(f7Barrier);

      const selRowBar = new THREE.Mesh(selRowBarGeom, selRowBarMat);
      root.add(selRowBar);

      containerRigs.push({
        root,
        floorMeshes,
        floorEdges,
        f6Bar,
        f6BarMat,
        f7Barrier,
        selRowBar,
      });
    }

    // Puentes translúcidos (F6, C5) entre cuadrantes Q0 -> Q1 -> Q2 -> Q3 -> Q0
    const bridgeRailGeoms: THREE.BufferGeometry[] = [];
    const bridgeRailMats: THREE.LineBasicMaterial[] = [];
    const bridgeRails: THREE.Line[] = [];
    const pStartBridge = new THREE.Vector3();
    const pEndBridge = new THREE.Vector3();
    for (let q = 0; q < 4; q++) {
      const nextQ = (q + 1) & 3;
      computeWorldCellCoords(q, TELAR_ROW_F6, TELAR_CENTER_COL, false, pStartBridge);
      computeWorldCellCoords(nextQ, TELAR_ROW_F6, TELAR_CENTER_COL, false, pEndBridge);
      const mid = pStartBridge.clone().lerp(pEndBridge, 0.5);
      mid.y += 0.32;
      const curve = new THREE.QuadraticBezierCurve3(pStartBridge.clone(), mid, pEndBridge.clone());
      const bg = new THREE.BufferGeometry().setFromPoints(curve.getPoints(20));
      const bm = new THREE.LineBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.45,
      });
      const line = new THREE.Line(bg, bm);
      gridGroup.add(line);
      bridgeRailGeoms.push(bg);
      bridgeRailMats.push(bm);
      bridgeRails.push(line);
    }

    // -------------------------------------------------------------------------
    // 3 INSTANCED MESHES: NÚCLEOS DE CELDA + BITS EN ESPÍN + PAQUETES EN FLUJO
    // -------------------------------------------------------------------------
    const coreGeom = new THREE.OctahedronGeometry(0.105, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.24,
      metalness: 0.35,
      emissive: '#0891b2',
      emissiveIntensity: 0.28,
    });
    const cellCoreMesh = new THREE.InstancedMesh(coreGeom, coreMat, TOTAL_CELLS_432);
    cellCoreMesh.frustumCulled = false;
    gridGroup.add(cellCoreMesh);

    const bitGeom = new THREE.BoxGeometry(0.036, 0.036, 0.036);
    const bitMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const bitOrbitMesh = new THREE.InstancedMesh(bitGeom, bitMat, TOTAL_BIT_SATELLITES);
    bitOrbitMesh.frustumCulled = false;
    gridGroup.add(bitOrbitMesh);

    const packetGeom = new THREE.OctahedronGeometry(0.068, 0);
    const packetMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const flowPacketMesh = new THREE.InstancedMesh(packetGeom, packetMat, MAX_FLOW_PACKETS);
    flowPacketMesh.frustumCulled = false;
    gridGroup.add(flowPacketMesh);

    // =========================================================================
    // GRUPO B: PARTÍCULA-BIT GIRANDO 3D (Cámara transparente de inspección)
    // =========================================================================
    const bitSpinGroup = new THREE.Group();
    bitSpinGroup.visible = false;
    scene.add(bitSpinGroup);

    const cageEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(3.1, 3.1, 3.1)),
      new THREE.LineBasicMaterial({ color: '#334155', transparent: true, opacity: 0.42 })
    );
    bitSpinGroup.add(cageEdges);

    // Eje diagonal P1=(1,2,3)->P2=(4,5,6)->P3=(7,8,9) en línea fina semitransparente
    const diagLinePts = [new THREE.Vector3(-1.55, -1.55, -1.55), new THREE.Vector3(1.55, 1.55, 1.55)];
    const diagLineGeom = new THREE.BufferGeometry().setFromPoints(diagLinePts);
    const diagLineMat = new THREE.LineBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.55,
    });
    bitSpinGroup.add(new THREE.Line(diagLineGeom, diagLineMat));

    // Tres anillos ortogonales / hexagonales transparentes de la partícula-bit
    const rotorRingGeom = new THREE.TorusGeometry(1.18, 0.018, 8, 48);
    const rotorRingMatA = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.55,
    });
    const rotorRingMatB = new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.4,
    });
    const rotorRingEq = new THREE.Mesh(rotorRingGeom, rotorRingMatA);
    rotorRingEq.rotation.x = Math.PI / 2;
    const rotorRingTilt = new THREE.Mesh(rotorRingGeom, rotorRingMatB);
    rotorRingTilt.rotation.x = Math.PI / 4;
    rotorRingTilt.rotation.y = Math.PI / 6;
    bitSpinGroup.add(rotorRingEq, rotorRingTilt);

    // Núcleo central giratorio del bit/byte
    const rotorCoreGeom = new THREE.OctahedronGeometry(0.36, 0);
    const rotorCoreMat = new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: '#0891b2',
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.35,
      transparent: true,
      opacity: 0.88,
    });
    const rotorCoreMesh = new THREE.Mesh(rotorCoreGeom, rotorCoreMat);
    bitSpinGroup.add(rotorCoreMesh);

    const rotorCoreWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.46, 0)),
      new THREE.LineBasicMaterial({ color: '#67e8f9', transparent: true, opacity: 0.7 })
    );
    bitSpinGroup.add(rotorCoreWire);

    // 6 satélites Z7* + 2 polos (bits 0..7) orbitando dentro del volumen transparente
    const rotorOrbitContainer = new THREE.Group();
    bitSpinGroup.add(rotorOrbitContainer);
    const satGeom = new THREE.OctahedronGeometry(0.11, 0);
    const satMats: THREE.MeshStandardMaterial[] = [];
    const satMeshes: THREE.Mesh[] = [];
    const satLines: THREE.Line[] = [];
    const satLineGeoms: THREE.BufferGeometry[] = [];
    const satLineMats: THREE.LineBasicMaterial[] = [];

    for (let b = 0; b < 8; b++) {
      const m = new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#06b6d4',
        emissiveIntensity: 0.7,
        roughness: 0.25,
        metalness: 0.4,
      });
      const mesh = new THREE.Mesh(satGeom, m);
      if (b < 6) {
        const ang = (b * Math.PI * 2) / 6;
        mesh.position.set(Math.cos(ang) * 1.18, 0, Math.sin(ang) * 1.18);
      } else {
        mesh.position.set(0, b === 6 ? 1.18 : -1.18, 0);
      }
      rotorOrbitContainer.add(mesh);
      satMats.push(m);
      satMeshes.push(mesh);

      const lg = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        mesh.position.clone(),
      ]);
      const lm = new THREE.LineBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.4,
      });
      const ln = new THREE.Line(lg, lm);
      rotorOrbitContainer.add(ln);
      satLines.push(ln);
      satLineGeoms.push(lg);
      satLineMats.push(lm);
    }

    // Pool pre-asignado de trayectorias de flujo (cero GC en hot loop)
    const flowEdges: FlowEdge[] = [];
    const pushFlowEdge = (
      p0: THREE.Vector3,
      p1: THREE.Vector3,
      p2: THREE.Vector3,
      colorHex: number,
      speed: number,
      scale: number,
      copies = 1
    ) => {
      for (let k = 0; k < copies; k++) {
        if (flowEdges.length >= MAX_FLOW_PACKETS) return;
        flowEdges.push({
          p0x: p0.x,
          p0y: p0.y,
          p0z: p0.z,
          p1x: p1.x,
          p1y: p1.y,
          p1z: p1.z,
          p2x: p2.x,
          p2y: p2.y,
          p2z: p2.z,
          colorHex,
          speed,
          scale,
          phaseOffset: k / Math.max(1, copies),
        });
      }
    };

    const _p0 = new THREE.Vector3();
    const _p1 = new THREE.Vector3();
    const _p2 = new THREE.Vector3();
    const _vPos = new THREE.Vector3();
    const _vTan = new THREE.Vector3();
    const _vScale = new THREE.Vector3();
    const _quat = new THREE.Quaternion();
    const _quatSpin = new THREE.Quaternion();
    const _mat4 = new THREE.Matrix4();
    const _upAxis = new THREE.Vector3(0, 1, 0);
    const _zAxis = new THREE.Vector3(0, 0, 1);
    const _color = new THREE.Color();

    // Caché por celda de carga / bits / color para animar a 60 FPS sin re-escanear reglas
    const cellValCache = new Uint8Array(TOTAL_CELLS_432);
    const cellBitMaskCache = new Uint8Array(TOTAL_CELLS_432);
    const cellActiveCache = new Uint8Array(TOTAL_CELLS_432);
    const cellColorCache = new Uint32Array(TOTAL_CELLS_432);
    const cellPosX = new Float32Array(TOTAL_CELLS_432);
    const cellPosY = new Float32Array(TOTAL_CELLS_432);
    const cellPosZ = new Float32Array(TOTAL_CELLS_432);

    const rebuildSnapshotFromKernel = () => {
      const {
        simState: st,
        telarState: telarSt,
        gridFlowModel: flowModel,
        viewMode: vm,
        selectedContainer: selC,
        selectedRow: selR,
      } = stateRef.current;

      const isTelar = flowModel === 'telar_updated' && Boolean(telarSt);
      const isSingle = vm === 'single_108b';
      const scaleRoot = isSingle ? SINGLE_SCALE : 1.0;

      flowEdges.length = 0;

      if (vm === 'voxel_666_hex') {
        gridGroup.visible = false;
        bitSpinGroup.visible = true;

        const cIdx = Math.max(0, Math.min(HEX_432_CONTAINERS - 1, selC));
        const rIdx = Math.max(0, Math.min(TELAR_ROWS - 1, selR));
        let byteMask = 0;
        let rowLoad = 0;

        if (isTelar && telarSt) {
          const cont = telarSt.containers[cIdx];
          for (let col = 0; col < TELAR_COLS; col++) {
            const v = cont.grid[rIdx * TELAR_COLS + col];
            rowLoad += v;
            if (v > 0 && col > 0 && col < 8) {
              // Mapear C2..C8 (7 columnas) + actividad C5 a los 8 satélites
              const bitPos = col <= 4 ? col - 1 : col - 1; // bits 0..6
              byteMask |= 1 << bitPos;
            }
          }
          if (cont.lastModeB === 1 || cont.lastDisparo > 0) {
            byteMask |= 1 << 7;
          }
          rotorCoreMat.color.set(rIdx === TELAR_ROW_F6 ? '#34d399' : '#22d3ee');
          rotorCoreMat.emissive.set(cont.lastDisparo > 0 ? '#eab308' : '#0891b2');
        } else {
          for (let s = 0; s < HEX_SECTORS; s++) {
            const raw = st.buf[hexByteOff(cIdx, rIdx, HEX_SECTOR_BYTE_OFF[s])] & HEX_PAYLOAD_MASK;
            rowLoad += raw;
            if (raw > 0) byteMask |= 1 << s;
          }
          const clk = st.buf[hexByteOff(cIdx, HEX_ROW_F1, 8)] & HEX_C9_CLK_MASK;
          if (clk > 0) byteMask |= 1 << 6;
          if (st.respiroState[cIdx] === 56) byteMask |= 1 << 7;
          rotorCoreMat.color.set(rIdx === HEX_ROW_F7 ? '#334155' : '#22d3ee');
          rotorCoreMat.emissive.set(rIdx === HEX_ROW_F7 ? '#0f172a' : '#0891b2');
        }

        const normScale = 0.65 + Math.min(1, rowLoad / 72) * 0.55;
        rotorCoreMesh.scale.setScalar(normScale);
        rotorCoreWire.scale.setScalar(normScale);

        for (let b = 0; b < 8; b++) {
          const active = ((byteMask >> b) & 1) !== 0;
          const m = satMats[b];
          const lm = satLineMats[b];
          if (active) {
            const hex = b >= 6 ? 0xfde047 : b < 3 ? 0x22d3ee : 0x34d399;
            m.color.setHex(hex);
            m.emissive.setHex(hex);
            m.emissiveIntensity = 0.95;
            satMeshes[b].scale.setScalar(1.18);
            lm.color.setHex(hex);
            lm.opacity = 0.65;
          } else {
            m.color.setHex(0x1e293b);
            m.emissive.setHex(0x000000);
            m.emissiveIntensity = 0.05;
            satMeshes[b].scale.setScalar(0.55);
            lm.color.setHex(0x1e293b);
            lm.opacity = 0.14;
          }
        }
        return;
      }

      gridGroup.visible = true;
      bitSpinGroup.visible = false;

      // Posicionar los 4 contenedores de planos transparentes
      for (let c = 0; c < HEX_432_CONTAINERS; c++) {
        const showC = !isSingle || c === selC;
        const rig = containerRigs[c];
        rig.root.visible = showC;
        const off = isSingle ? ([0, 0, 0] as const) : CONTAINER_OFFSETS_2X2[c];
        rig.root.position.set(off[0], off[1], off[2]);
        rig.root.scale.setScalar(scaleRoot);

        const isSelC = c === selC;
        for (let p = 0; p < 3; p++) {
          rig.floorMeshes[p].material = isSelC ? planeMatSelected : planeMatDefault;
          rig.floorEdges[p].material = isSelC ? planeEdgeMatSel : planeEdgeMatDim;
        }
        rig.f7Barrier.visible = !isTelar;
        rig.selRowBar.visible = isSelC;
        if (isSelC) {
          computeLocalCellCoords(selR, TELAR_CENTER_COL, 1, _p0);
          rig.selRowBar.position.set(0, _p0.y, _p0.z);
        }

        if (isTelar && telarSt) {
          const cont = telarSt.containers[c];
          const f6Val = rowSumGrid(cont.grid, TELAR_ROW_F6);
          if (cont.lastDisparo > 0) {
            rig.f6BarMat.color.setHex(0xfde047);
            rig.f6BarMat.emissive.setHex(0xeab308);
            rig.f6BarMat.emissiveIntensity = 1.2;
          } else if (cont.lastModeB === 1 && cont.lastTransfer > 0) {
            rig.f6BarMat.color.setHex(0x2dd4bf);
            rig.f6BarMat.emissive.setHex(0x0d9488);
            rig.f6BarMat.emissiveIntensity = 1.0;
          } else if (f6Val > 0) {
            rig.f6BarMat.color.setHex(f6Val >= 45 ? 0xfb7185 : 0xfb923c);
            rig.f6BarMat.emissive.setHex(f6Val >= 45 ? 0xbe123c : 0xea580c);
            rig.f6BarMat.emissiveIntensity = 0.9;
          } else {
            rig.f6BarMat.color.setHex(0x34d399);
            rig.f6BarMat.emissive.setHex(0x059669);
            rig.f6BarMat.emissiveIntensity = 0.45;
          }
        } else {
          const c3Byte = st.buf[hexByteOff(c, HEX_ROW_F6, 2)];
          const isSat = (c3Byte & HEX_C3_SAT_BIT) !== 0;
          rig.f6BarMat.color.setHex(isSat ? 0xfb7185 : 0x34d399);
          rig.f6BarMat.emissive.setHex(isSat ? 0xbe123c : 0x059669);
          rig.f6BarMat.emissiveIntensity = st.respiroState[c] === 56 ? 1.15 : 0.55;
        }
      }

      // Puentes Q->Q+1 solo en vista 432B
      for (let b = 0; b < 4; b++) {
        bridgeRails[b].visible = !isSingle;
        if (isTelar && telarSt) {
          const pulse = telarSt.lastBridgeAmount > 0 && telarSt.lastBridgeFrom === b;
          bridgeRailMats[b].color.setHex(pulse ? 0xfde047 : 0x22d3ee);
          bridgeRailMats[b].opacity = pulse ? 0.95 : 0.35;
        } else {
          bridgeRailMats[b].color.setHex(0x34d399);
          bridgeRailMats[b].opacity = st.respiroState[b] === 56 ? 0.9 : 0.3;
        }
      }

      // Llenar caché por celda (432 celdas) y construir trayectorias reales de flujo
      for (let c = 0; c < HEX_432_CONTAINERS; c++) {
        const showC = !isSingle || c === selC;
        const telarCont = isTelar && telarSt ? telarSt.containers[c] : null;

        for (let r = 0; r < TELAR_ROWS; r++) {
          for (let col = 0; col < TELAR_COLS; col++) {
            const idx = (c * TELAR_ROWS + r) * TELAR_COLS + col;
            if (!showC) {
              cellActiveCache[idx] = 0;
              cellValCache[idx] = 0;
              cellBitMaskCache[idx] = 0;
              continue;
            }

            computeWorldCellCoords(c, r, col, isSingle, _p0);
            cellPosX[idx] = _p0.x;
            cellPosY[idx] = _p0.y;
            cellPosZ[idx] = _p0.z;
            cellActiveCache[idx] = 1;

            if (isTelar && telarCont) {
              const val = telarCont.grid[r * TELAR_COLS + col];
              const isUnlocked = isTelarCellActive(telarCont.nivel, r, col);
              cellValCache[idx] = val;
              // Bits activos reales del byte (6 bits bajos; si >=64 iluminar los 6 bits)
              cellBitMaskCache[idx] = val >= 64 ? 0x3f : val & 0x3f;

              const isCruz = col === TELAR_CENTER_COL || r === TELAR_ROW_F6;
              const isDuct = col === TELAR_DUCT_L_COL || col === TELAR_DUCT_R_COL;
              const isWall = col === 0 || col === 8;
              const isF11 = r === TELAR_ROW_F11;

              if (!isUnlocked && val === 0) {
                cellColorCache[idx] = 0x0f172a;
              } else if (val === 0) {
                cellColorCache[idx] = isCruz ? 0x064e3b : isDuct ? 0x083344 : isWall ? 0x1e293b : 0x172554;
              } else if (r === TELAR_ROW_F6 && col === TELAR_CENTER_COL) {
                cellColorCache[idx] = val >= 45 ? 0xfb7185 : 0xfde047;
              } else if (isF11 && col === TELAR_CENTER_COL) {
                cellColorCache[idx] = 0xa78bfa;
              } else if (isCruz) {
                cellColorCache[idx] = 0x34d399;
              } else if (col === TELAR_DUCT_L_COL) {
                cellColorCache[idx] = 0x22d3ee;
              } else if (col === TELAR_DUCT_R_COL) {
                cellColorCache[idx] = 0x2dd4bf;
              } else if (col < 4) {
                cellColorCache[idx] = 0x38bdf8;
              } else if (col > 4 && col < 8) {
                cellColorCache[idx] = 0xfb923c;
              } else {
                cellColorCache[idx] = 0x94a3b8;
              }
            } else {
              const raw = st.buf[hexByteOff(c, r, col)];
              const isF7 = r === HEX_ROW_F7;
              const isClk = col === 8;
              const isGroove = col === 2 || col === 5;
              const val = isF7 ? 0 : isClk ? raw & HEX_C9_CLK_MASK : raw & HEX_PAYLOAD_MASK;

              cellValCache[idx] = val;
              cellBitMaskCache[idx] = isF7 ? 0 : raw & 0x3f;

              if (isF7) {
                cellColorCache[idx] = 0x0f172a;
              } else if (val === 0) {
                cellColorCache[idx] = isGroove ? 0x083344 : isClk ? 0x2e1065 : 0x1e293b;
              } else if (r === HEX_ROW_F6) {
                cellColorCache[idx] = (st.buf[hexByteOff(c, HEX_ROW_F6, 2)] & HEX_C3_SAT_BIT) !== 0 ? 0xfb7185 : 0x34d399;
              } else if (isClk) {
                cellColorCache[idx] = 0xc084fc;
              } else if (isGroove) {
                cellColorCache[idx] = 0x22d3ee;
              } else if (col < 4) {
                cellColorCache[idx] = 0x38bdf8;
              } else {
                cellColorCache[idx] = 0xfb923c;
              }
            }
          }
        }

        if (!showC) continue;

        // Trayectorias vivas para este contenedor
        if (isTelar && telarCont) {
          // 1. Flechas reales SWAP emitidas en el último tick del kernel
          for (let a = 0; a < telarCont.lastArrows.length; a++) {
            const arr = telarCont.lastArrows[a];
            if (arr.amount <= 0) continue;
            computeWorldCellCoords(c, arr.fromRow, arr.fromCol, isSingle, _p0);
            computeWorldCellCoords(c, arr.toRow, arr.toCol, isSingle, _p2);

            _p1.copy(_p0).lerp(_p2, 0.5);
            if (arr.kind === 'pedaleo') {
              // Arco visible saltando sobre/bajo F6
              _p1.y += (arr.fromRow < arr.toRow ? 0.58 : -0.58) * scaleRoot;
            } else if (arr.fromRow === 11 && arr.toRow === 0) {
              // Retorno toroidal exterior F12 -> F1
              _p1.z += 0.85 * scaleRoot;
              _p1.x += 0.35 * scaleRoot;
            } else if (arr.kind === 'disparo_c5') {
              if (!isSingle) {
                const nextQ = (c + 1) & 3;
                computeWorldCellCoords(nextQ, TELAR_ROW_F6, TELAR_CENTER_COL, false, _p2);
                _p1.copy(_p0).lerp(_p2, 0.5);
                _p1.y += 0.62;
              } else {
                _p1.y += 0.65 * scaleRoot;
              }
            } else {
              _p1.y += 0.16 * scaleRoot;
            }

            const hex = colorForArrowKind(arr.kind);
            const copies = arr.amount >= 8 ? 3 : 2;
            const spd = arr.kind === 'disparo_c5' ? 1.45 : arr.kind === 'pedaleo' ? 1.15 : 0.95;
            pushFlowEdge(_p0, _p1, _p2, hex, spd, 0.95 + Math.min(0.45, arr.amount / 24), copies);
          }

          // 2. Corriente de circulación toroidal continua en columnas con masa activa
          for (let col = 1; col <= 7; col++) {
            if (col === 2 || col === 5) continue; // ductos ya reflejados por arrows o C5
            for (let r = 0; r < TELAR_ROWS; r++) {
              if (!isTelarRowActive(telarCont.nivel, r)) continue;
              const v = telarCont.grid[r * TELAR_COLS + col];
              if (v <= 0) continue;
              const nextR = r === 4 ? 6 : r === 11 ? 0 : r === 5 ? 5 : r + 1;
              if (nextR === r) continue;
              computeWorldCellCoords(c, r, col, isSingle, _p0);
              computeWorldCellCoords(c, nextR, col, isSingle, _p2);
              _p1.copy(_p0).lerp(_p2, 0.5);
              if (r === 4 && nextR === 6) {
                _p1.y += 0.45 * scaleRoot;
              } else if (r === 11 && nextR === 0) {
                _p1.z += 0.65 * scaleRoot;
              } else {
                _p1.y += 0.1 * scaleRoot;
              }
              const hex = col === 4 ? 0x34d399 : col < 4 ? 0x38bdf8 : 0xfb923c;
              pushFlowEdge(_p0, _p1, _p2, hex, 0.72, 0.72, 1);
            }
          }
        } else {
          // Modelo previo Hex 6+2+1: flujo direccional Z7* evitando F7 = 0x00 + puente F6 Respiro
          const fwdCols = [0, 1, 3]; // C1, C2, C4
          const retCols = [4, 6, 7]; // C5, C7, C8
          for (const col of fwdCols) {
            for (let r = 0; r <= 4; r++) {
              const v = st.buf[hexByteOff(c, r, col)] & HEX_PAYLOAD_MASK;
              if (v <= 0) continue;
              computeWorldCellCoords(c, r, col, isSingle, _p0);
              computeWorldCellCoords(c, r + 1, col, isSingle, _p2);
              _p1.copy(_p0).lerp(_p2, 0.5);
              _p1.y += 0.12 * scaleRoot;
              pushFlowEdge(_p0, _p1, _p2, 0x22d3ee, 0.85, 0.8, 1);
            }
          }
          for (const col of retCols) {
            for (let r = 5; r < TELAR_ROWS; r++) {
              if (r === HEX_ROW_F7) continue; // F7 = 0x00 aislante
              const v = st.buf[hexByteOff(c, r, col)] & HEX_PAYLOAD_MASK;
              if (v <= 0) continue;
              const nextR = r === HEX_ROW_F6 ? HEX_ROW_F8 : r === HEX_ROW_F12 ? HEX_ROW_F1 : r + 1;
              computeWorldCellCoords(c, r, col, isSingle, _p0);
              computeWorldCellCoords(c, nextR, col, isSingle, _p2);
              _p1.copy(_p0).lerp(_p2, 0.5);
              if (r === HEX_ROW_F6) {
                _p1.y += 0.45 * scaleRoot; // salto sobre F7=0x00
              } else if (r === HEX_ROW_F12) {
                _p1.z += 0.7 * scaleRoot;
              }
              pushFlowEdge(_p0, _p1, _p2, 0xfb923c, 0.85, 0.8, 1);
            }
          }
          if (!isSingle && st.respiroState[c] === 56) {
            const partner = c ^ 1;
            computeWorldCellCoords(c, HEX_ROW_F6, 4, false, _p0);
            computeWorldCellCoords(partner, HEX_ROW_F6, 4, false, _p2);
            _p1.copy(_p0).lerp(_p2, 0.5);
            _p1.y += 0.55;
            pushFlowEdge(_p0, _p1, _p2, 0x34d399, 1.35, 1.05, 3);
          }
        }
      }
    };

    rebuildFlowsRef.current = rebuildSnapshotFromKernel;
    rebuildSnapshotFromKernel();

    // Raycasting en click sobre los núcleos de celda para seleccionar Estación Q y Fila F
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };
    const handlePointerUp = (ev: PointerEvent) => {
      const dx = ev.clientX - pointerDownPos.x;
      const dy = ev.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 25) return;
      if (stateRef.current.viewMode === 'voxel_666_hex') return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(cellCoreMesh, false);
      if (hits.length > 0 && hits[0].instanceId !== undefined) {
        const inst = hits[0].instanceId;
        const c = Math.floor(inst / (TELAR_ROWS * TELAR_COLS));
        const r = Math.floor((inst % (TELAR_ROWS * TELAR_COLS)) / TELAR_COLS);
        stateRef.current.onSelectContainer?.(c);
        stateRef.current.onSelectRow?.(r);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Loop continuo con Three.Clock y protección afterDraw en software WebGL
    const clock = new THREE.Clock();
    let spinElapsed = 0;
    let flowElapsed = 0;
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 75);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const renderFrame = () => {
      if (disposed) return;
      const dt = Math.min(0.08, clock.getDelta());
      const { viewMode: vm, isPlaying: playing, selectedRow: selR, selectedContainer: selC } = stateRef.current;

      // Mantener giro suave de partícula-bit y avanzar flujo cuando está activo
      const spinRate = playing ? 1.0 : 0.28;
      spinElapsed += dt * spinRate;
      if (playing) {
        flowElapsed += dt;
      }

      if (vm === 'voxel_666_hex') {
        rotorCoreMesh.rotation.y = spinElapsed * 1.4;
        rotorCoreMesh.rotation.x = spinElapsed * 0.65;
        rotorCoreWire.rotation.y = -spinElapsed * 0.9;
        rotorCoreWire.rotation.z = spinElapsed * 0.5;
        rotorOrbitContainer.rotation.y = spinElapsed * 1.15;
        rotorOrbitContainer.rotation.x = Math.sin(spinElapsed * 0.45) * 0.22;
        rotorRingEq.rotation.z = spinElapsed * 0.4;
        rotorRingTilt.rotation.z = -spinElapsed * 0.35;
      } else {
        const isSingle = vm === 'single_108b';
        const scaleRoot = isSingle ? SINGLE_SCALE : 1.0;

        // 1. Actualizar los 432 núcleos de celda + sus 2592 bits orbitales girando
        for (let idx = 0; idx < TOTAL_CELLS_432; idx++) {
          if (cellActiveCache[idx] === 0) {
            _vPos.set(0, -999, 0);
            _vScale.setScalar(0.0001);
            _quat.identity();
            _mat4.compose(_vPos, _quat, _vScale);
            cellCoreMesh.setMatrixAt(idx, _mat4);
            const baseBit = idx * BITS_PER_CELL;
            for (let b = 0; b < BITS_PER_CELL; b++) {
              bitOrbitMesh.setMatrixAt(baseBit + b, _mat4);
            }
            continue;
          }

          const val = cellValCache[idx];
          const c = Math.floor(idx / (TELAR_ROWS * TELAR_COLS));
          const r = Math.floor((idx % (TELAR_ROWS * TELAR_COLS)) / TELAR_COLS);
          const isFocus = c === selC && r === selR;

          _vPos.set(cellPosX[idx], cellPosY[idx], cellPosZ[idx]);
          const spinAng = val > 0 ? spinElapsed * (1.2 + Math.min(2.2, val * 0.05)) + idx * 0.23 : 0;
          _quat.setFromAxisAngle(_upAxis, spinAng);
          const coreS =
            val > 0
              ? (0.55 + Math.min(1.05, val / 28)) * scaleRoot * (isFocus ? 1.15 : 1.0)
              : 0.24 * scaleRoot;
          _vScale.setScalar(coreS);
          _mat4.compose(_vPos, _quat, _vScale);
          cellCoreMesh.setMatrixAt(idx, _mat4);

          _color.setHex(cellColorCache[idx]);
          if (val > 0) {
            _color.offsetHSL(0, 0, Math.min(0.14, val * 0.003));
          }
          cellCoreMesh.setColorAt(idx, _color);

          // 6 satélites bit girando alrededor de la celda si hay carga > 0
          const mask = cellBitMaskCache[idx];
          const baseBit = idx * BITS_PER_CELL;
          const orbitR = (0.14 + Math.min(0.08, val * 0.002)) * scaleRoot;
          const orbitSpeed = 2.1 + Math.min(2.4, val * 0.05);
          for (let b = 0; b < BITS_PER_CELL; b++) {
            const bitIdx = baseBit + b;
            if (val === 0 || ((mask >> b) & 1) === 0) {
              _vScale.setScalar(0.0001);
              _vPos.set(0, -999, 0);
              _quatSpin.identity();
              _mat4.compose(_vPos, _quatSpin, _vScale);
              bitOrbitMesh.setMatrixAt(bitIdx, _mat4);
            } else {
              const theta = (b * Math.PI) / 3 + spinElapsed * orbitSpeed + idx * 0.37;
              const tiltY = Math.sin(theta + b) * 0.055 * scaleRoot;
              _vPos.set(
                cellPosX[idx] + Math.cos(theta) * orbitR,
                cellPosY[idx] + tiltY,
                cellPosZ[idx] + Math.sin(theta) * orbitR
              );
              _quatSpin.setFromAxisAngle(_upAxis, theta * 2);
              _vScale.setScalar(scaleRoot * (isFocus ? 1.2 : 0.95));
              _mat4.compose(_vPos, _quatSpin, _vScale);
              bitOrbitMesh.setMatrixAt(bitIdx, _mat4);
              bitOrbitMesh.setColorAt(bitIdx, _color);
            }
          }
        }

        // 2. Actualizar paquetes viajando a lo largo de las rutas reales del kernel
        const edgeCount = Math.min(MAX_FLOW_PACKETS, flowEdges.length);
        for (let i = 0; i < MAX_FLOW_PACKETS; i++) {
          if (i >= edgeCount) {
            _vPos.set(0, -999, 0);
            _vScale.setScalar(0.0001);
            _quat.identity();
            _mat4.compose(_vPos, _quat, _vScale);
            flowPacketMesh.setMatrixAt(i, _mat4);
            continue;
          }
          const e = flowEdges[i];
          const t = (flowElapsed * e.speed + e.phaseOffset) % 1;
          const inv = 1 - t;

          // Curva cuadrática Bezier B(t)
          const bx = inv * inv * e.p0x + 2 * inv * t * e.p1x + t * t * e.p2x;
          const by = inv * inv * e.p0y + 2 * inv * t * e.p1y + t * t * e.p2y;
          const bz = inv * inv * e.p0z + 2 * inv * t * e.p1z + t * t * e.p2z;
          _vPos.set(bx, by, bz);

          // Tangente dB/dt para orientar y hacer girar la partícula en vuelo
          const tx = 2 * inv * (e.p1x - e.p0x) + 2 * t * (e.p2x - e.p1x);
          const ty = 2 * inv * (e.p1y - e.p0y) + 2 * t * (e.p2y - e.p1y);
          const tz = 2 * inv * (e.p1z - e.p0z) + 2 * t * (e.p2z - e.p1z);
          _vTan.set(tx, ty, tz);
          if (_vTan.lengthSq() > 1e-6) {
            _vTan.normalize();
            _quat.setFromUnitVectors(_zAxis, _vTan);
            _quatSpin.setFromAxisAngle(_zAxis, flowElapsed * 7.5 + i);
            _quat.multiply(_quatSpin);
          } else {
            _quat.identity();
          }

          // Suave fade-in / fade-out en extremos del trayecto
          const arcPulse = Math.sin(t * Math.PI);
          const s = (0.45 + 0.75 * arcPulse) * e.scale * scaleRoot;
          _vScale.set(s * 0.85, s * 0.85, s * 1.45);
          _mat4.compose(_vPos, _quat, _vScale);
          flowPacketMesh.setMatrixAt(i, _mat4);

          _color.setHex(e.colorHex);
          flowPacketMesh.setColorAt(i, _color);
        }

        cellCoreMesh.instanceMatrix.needsUpdate = true;
        if (cellCoreMesh.instanceColor) cellCoreMesh.instanceColor.needsUpdate = true;
        bitOrbitMesh.instanceMatrix.needsUpdate = true;
        if (bitOrbitMesh.instanceColor) bitOrbitMesh.instanceColor.needsUpdate = true;
        flowPacketMesh.instanceMatrix.needsUpdate = true;
        if (flowPacketMesh.instanceColor) flowPacketMesh.instanceColor.needsUpdate = true;
      }

      controls.update();
      renderer.render(scene, camera);

      if (!disposed) {
        if (isSoftwareGl) {
          afterDraw(() => {
            if (!disposed) {
              frameId = window.requestAnimationFrame(renderFrame);
            }
          });
        } else {
          frameId = window.requestAnimationFrame(renderFrame);
        }
      }
    };

    frameId = window.requestAnimationFrame(renderFrame);

    const resizeObs = new ResizeObserver(() => {
      if (disposed || !containerEl) return;
      const nw = Math.max(320, containerEl.clientWidth);
      const nh = Math.max(360, containerEl.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    resizeObs.observe(containerEl);

    return () => {
      disposed = true;
      rebuildFlowsRef.current = null;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();

      planeGeom.dispose();
      planeEdgeGeom.dispose();
      planeGridLineGeom.dispose();
      spineC5Geom.dispose();
      ductC3Geom.dispose();
      ductC6Geom.dispose();
      f6BarGeom.dispose();
      f7BarrierGeom.dispose();
      selRowBarGeom.dispose();
      planeMatDefault.dispose();
      planeMatSelected.dispose();
      planeEdgeMatDim.dispose();
      planeEdgeMatSel.dispose();
      planeGridMat.dispose();
      spineC5LineMat.dispose();
      ductC3LineMat.dispose();
      ductC6LineMat.dispose();
      f7BarrierMat.dispose();
      selRowBarMat.dispose();
      containerRigs.forEach((rig) => rig.f6BarMat.dispose());
      bridgeRailGeoms.forEach((g) => g.dispose());
      bridgeRailMats.forEach((m) => m.dispose());

      coreGeom.dispose();
      coreMat.dispose();
      bitGeom.dispose();
      bitMat.dispose();
      packetGeom.dispose();
      packetMat.dispose();

      cageEdges.geometry.dispose();
      (cageEdges.material as THREE.Material).dispose();
      diagLineGeom.dispose();
      diagLineMat.dispose();
      rotorRingGeom.dispose();
      rotorRingMatA.dispose();
      rotorRingMatB.dispose();
      rotorCoreGeom.dispose();
      rotorCoreMat.dispose();
      rotorCoreWire.geometry.dispose();
      (rotorCoreWire.material as THREE.Material).dispose();
      satGeom.dispose();
      satMats.forEach((m) => m.dispose());
      satLineGeoms.forEach((g) => g.dispose());
      satLineMats.forEach((m) => m.dispose());

      envTex.dispose();
      renderer.dispose();
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, []);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeViewMode?.('grid_432b')}
            className={`px-2.5 py-1.5 rounded-md text-xs font-mono cursor-pointer transition-colors ${
              viewMode === 'grid_432b'
                ? 'bg-cyan-500 text-slate-950 font-bold'
                : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            Flujos 3D 432 B (4 Planos 12×9)
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode?.('single_108b')}
            className={`px-2.5 py-1.5 rounded-md text-xs font-mono cursor-pointer transition-colors ${
              viewMode === 'single_108b'
                ? 'bg-emerald-400 text-slate-950 font-bold'
                : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            Planos 3D Abiertos 108 B (Q{selectedContainer})
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode?.('voxel_666_hex')}
            className={`px-2.5 py-1.5 rounded-md text-xs font-mono cursor-pointer transition-colors ${
              viewMode === 'voxel_666_hex'
                ? 'bg-amber-400 text-slate-950 font-bold'
                : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            Partícula-Bit Girando 3D (Q{selectedContainer}·F{selectedRow + 1})
          </button>
        </div>

        {viewMode === 'voxel_666_hex' && (
          <button
            type="button"
            onClick={() => setDiagAlignTick((t) => t + 1)}
            className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-amber-500/50 text-amber-300 text-xs font-mono font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            Alinear Eje P1→P3
          </button>
        )}
      </div>

      <div className="relative rounded-lg border border-slate-800 bg-[#060911] overflow-hidden h-[430px] sm:h-[470px]">
        <div ref={mountRef} className="w-full h-full" />
        <div className="pointer-events-none absolute left-3 bottom-2.5 right-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-300 bg-slate-950/85 border border-slate-800/80 rounded px-2.5 py-1.5">
          <span>
            Arrastra para rotar · Rueda para zoom · Clic en nodo para inspeccionar (Q{selectedContainer} · F
            {selectedRow + 1})
          </span>
          <span className="text-cyan-300">
            {viewMode === 'voxel_666_hex'
              ? 'Satélites girando = bits activos de F' + (selectedRow + 1) + ' · Centro = carga acumulada'
              : gridFlowModel === 'telar_updated'
              ? 'Esmeralda: Cruz ADN (C5∪F6) · Cian/Turquesa: C3/C6 · Oro: Pedaleo/Puente Q→Q+1 · Satélites: bits en espín'
              : 'Planos transparentes 4/3 · Cian: Z7* Ida · Ámbar: Retorno · Gris oscuro: Guarda F7=0x00'}
          </span>
        </div>
      </div>
    </div>
  );
};
