/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  BeetlePose3D,
  Burrow3D,
  EYE_TEX_HEIGHT,
  EYE_TEX_WIDTH,
  EyeRetinaExtraction,
  FallingObject3D,
  FoodSource3D,
  Obstacle3D,
  PriorityWaypointState,
  ROOM_HALF_SIZE,
  ROOM_HEIGHT,
  RoomLightState,
  TactileProbesReading,
  WaterBowl3D,
  extractRetina5x3FromRgbaBuffer,
} from '../kernel/luct_3d_dotfly_world';
import {
  ACCION_FRENAR_ESQUIVAR,
  ACCION_GIRO_DER,
  ACCION_GIRO_IZQ,
  LuctPortSnapshot,
} from '../kernel/luct_ports_engine';
import {
  CAP_CELL_SIZE_M,
  CAP_MAP_COLS,
  CAP_MAP_ROWS,
  CapacitiveMemoryState,
} from '../kernel/luct_capacitive_map';
import { SixLegsBridgeState } from '../kernel/luct_legs_chip_bridge';
import {
  ODOR_CELL_SIZE_M,
  ODOR_CONC_DIVISOR,
  ODOR_GRID_CELLS,
  ODOR_GRID_SIZE,
  ODOR_MAX_CONC,
  OdorCaloricExtraction,
  OdorGridState,
  extractOdorCaloric5x3FromRgbaBuffer,
  paintOdorFloorRgbaTexture,
} from '../kernel/luct_odor_grid';
import { WindTurbulenceState } from '../kernel/luct_flight_elytra';

export type CameraViewMode = 'chase' | 'orbit_beetle' | 'spectator' | 'topdown' | 'fpv';

export function getCameraModeLabel(mode: CameraViewMode): string {
  switch (mode) {
    case 'spectator':
      return 'Espectador (WASD+Q/E)';
    case 'orbit_beetle':
      return 'Órbita Escarabajo';
    case 'topdown':
      return 'Cenital 90°';
    case 'fpv':
      return 'FPV Dorsal';
    case 'chase':
    default:
      return 'Persecución';
  }
}

export interface TrailPoint3D {
  x: number;
  z: number;
}

export interface FrameVisionPayload {
  left: EyeRetinaExtraction;
  right: EyeRetinaExtraction;
  odor: OdorCaloricExtraction;
}

interface Escarabajo3DDotFlyViewportProps {
  obstacles: readonly Obstacle3D[];
  poseRef: React.MutableRefObject<BeetlePose3D>;
  snapshotRef: React.MutableRefObject<LuctPortSnapshot>;
  trailRef: React.MutableRefObject<TrailPoint3D[]>;
  capMemoryRef: React.MutableRefObject<CapacitiveMemoryState>;
  foodsRef: React.MutableRefObject<FoodSource3D[]>;
  waterBowlsRef: React.MutableRefObject<WaterBowl3D[]>;
  odorGridRef: React.MutableRefObject<OdorGridState>;
  legsBridgeRef: React.MutableRefObject<SixLegsBridgeState>;
  roomLightRef?: React.MutableRefObject<RoomLightState>;
  windRef?: React.MutableRefObject<WindTurbulenceState>;
  tactileRef?: React.MutableRefObject<TactileProbesReading>;
  priorityWaypointRef?: React.MutableRefObject<PriorityWaypointState>;
  burrowRef?: React.MutableRefObject<Burrow3D>;
  fallingObjectsRef?: React.MutableRefObject<FallingObject3D[]>;
  showOdorFloor: boolean;
  onToggleOdorFloor: () => void;
  cameraMode: CameraViewMode;
  isRunning: boolean;
  motorActivo: boolean;
  colisionesActivas: boolean;
  collisionFlash: boolean;
  hitLabel: string | null;
  pasoActual: number;
  pesoPorBit: number;
  deltaMasa: number;
  bitsL: number;
  bitsR: number;
  activeLabel: string;
  dorsalLux: number;
  inShadow: boolean;
  bodyBitCols?: number;
  blockEditorEnabled: boolean;
  onToggleBlockEditor: () => void;
  placementMode?: 'NINGUNO' | 'COMIDA' | 'AGUA';
  onChangePlacementMode?: (mode: 'NINGUNO' | 'COMIDA' | 'AGUA') => void;
  onRelocateResourceAtPoint?: (kind: 'COMIDA' | 'AGUA', x: number, y: number, z: number) => void;
  onFloorAddObstacle: (x: number, z: number) => void;
  onRemoveObstacleById: (id: string) => void;
  onToggleCamera: () => void;
  onTogglePause: () => void;
  onToggleCollisions: () => void;
  onResetPose: () => void;
  onVisionStep: (vision: FrameVisionPayload) => void;
  onPhysicsStep: (dtSec: number) => void;
}

const LINEAR_TO_SRGB_LUT = Uint8Array.from({ length: 256 }, (_, i) =>
  Math.min(255, Math.round(Math.pow(i / 255, 1 / 2.2) * 255))
);

function buildProceduralFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base gris piedra claro neutro (croma < 10 y luminancia > 140 para no disparar falsa lectura sombra)
  ctx.fillStyle = '#C4C0B8';
  ctx.fillRect(0, 0, 512, 512);

  // Listones claros + cuadrícula métrica sutil
  const plankH = 64;
  for (let row = 0; row < 8; row++) {
    const shade = 186 + ((row * 5) % 12);
    ctx.fillStyle = `rgb(${shade + 2}, ${shade}, ${shade - 3})`;
    ctx.fillRect(0, row * plankH, 512, plankH - 2);
    ctx.fillStyle = 'rgba(120, 124, 132, 0.25)';
    ctx.fillRect(0, (row + 1) * plankH - 2, 512, 2);

    const offset = (row % 2) * 128;
    for (let x = offset; x < 512; x += 256) {
      ctx.fillRect(x, row * plankH, 2, plankH);
    }
  }

  ctx.strokeStyle = 'rgba(100, 108, 120, 0.16)';
  ctx.lineWidth = 1;
  for (let g = 0; g <= 512; g += 128) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(512, g);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildProceduralWallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Muro perimetral completo (y = 0..2,80 m) con contraste azul-pizarra visible a toda altura
  // (tierra, mirada arriba y vuelo) cuando está dentro de eyeFog (< 1,85 m), nunca confundible con sombra en piso
  ctx.fillStyle = '#1E3A5F';
  ctx.fillRect(0, 0, 256, 256);

  // Franjas estructurales horizontales para lectura nítida en las 3 filas u=0,1,2 a cualquier altitud
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? '#162C46' : '#26466D';
    ctx.fillRect(0, y, 256, 26);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(0, y + 26, 256, 4);
  }

  // Juntas verticales arquitectónicas
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }

  // Zócalo inferior reforzado (y = 0..0,65 m)
  ctx.fillStyle = '#0F2942';
  ctx.fillRect(0, 196, 256, 60);
  ctx.fillStyle = '#22D3EE';
  ctx.fillRect(0, 192, 256, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildObstacleGeometryAndMesh(obs: Obstacle3D): THREE.Group {
  const group = new THREE.Group();
  const baseY = obs.elevationY ?? 0;
  group.position.set(obs.x, baseY, obs.z);
  group.userData = { obstacleId: obs.id };

  const bodyMat = new THREE.MeshStandardMaterial({
    color: obs.colorHex,
    roughness: 0.42,
    metalness: 0.16,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: obs.accentHex,
    emissive: obs.accentHex,
    emissiveIntensity: 0.28,
    roughness: 0.35,
    metalness: 0.25,
  });

  if (obs.shape === 'cylinder') {
    const geom = new THREE.CylinderGeometry(obs.radius, obs.radius, obs.height, 28);
    const mesh = new THREE.Mesh(geom, bodyMat);
    mesh.position.y = obs.height / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    const ringGeom = new THREE.CylinderGeometry(
      obs.radius + 0.025,
      obs.radius + 0.025,
      0.12,
      28
    );
    const ring = new THREE.Mesh(ringGeom, accentMat);
    ring.position.y = 0.26;
    group.add(ring);
  } else if (obs.shape === 'hex') {
    const geom = new THREE.CylinderGeometry(obs.radius, obs.radius, obs.height, 6);
    const mesh = new THREE.Mesh(geom, bodyMat);
    mesh.position.y = obs.height / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    const capGeom = new THREE.CylinderGeometry(
      obs.radius * 0.9,
      obs.radius * 0.9,
      0.08,
      6
    );
    const cap = new THREE.Mesh(capGeom, accentMat);
    cap.position.y = 0.28;
    group.add(cap);
  } else if (obs.shape === 'triangular_cave') {
    const halfW = obs.width / 2;
    const innerHalfW = halfW * 0.59;
    const innerApex = obs.height * 0.63;
    const outerShape = new THREE.Shape();
    outerShape.moveTo(-halfW, 0);
    outerShape.lineTo(-innerHalfW, 0);
    outerShape.lineTo(0, innerApex);
    outerShape.lineTo(innerHalfW, 0);
    outerShape.lineTo(halfW, 0);
    outerShape.lineTo(0, obs.height);
    outerShape.closePath();

    const extrudeGeom = new THREE.ExtrudeGeometry(outerShape, {
      depth: obs.depth,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    extrudeGeom.translate(0, 0, -obs.depth / 2);
    const mesh = new THREE.Mesh(extrudeGeom, bodyMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Moldura de contraste en el frente y dorso del hastial triangular (legible en 5×3 como 00100/01010/10001)
    const trimShape = new THREE.Shape();
    trimShape.moveTo(-halfW, 0.01);
    trimShape.lineTo(-halfW + 0.08, 0.01);
    trimShape.lineTo(0, obs.height - 0.08);
    trimShape.lineTo(halfW - 0.08, 0.01);
    trimShape.lineTo(halfW, 0.01);
    trimShape.lineTo(0, obs.height + 0.01);
    trimShape.closePath();
    const trimGeom = new THREE.ExtrudeGeometry(trimShape, {
      depth: 0.035,
      bevelEnabled: false,
    });
    const frontTrim = new THREE.Mesh(trimGeom, accentMat);
    frontTrim.position.z = obs.depth / 2;
    group.add(frontTrim);
    const backTrim = new THREE.Mesh(trimGeom, accentMat);
    backTrim.position.z = -obs.depth / 2 - 0.035;
    group.add(backTrim);
  } else if (obs.shape === 'pyramid') {
    const geom = new THREE.ConeGeometry(obs.radius, obs.height, 4);
    const mesh = new THREE.Mesh(geom, bodyMat);
    mesh.position.y = obs.height / 2;
    mesh.rotation.y = Math.PI / 4;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    const baseGeom = new THREE.BoxGeometry(obs.radius * 1.46, 0.14, obs.radius * 1.46);
    const base = new THREE.Mesh(baseGeom, accentMat);
    base.position.y = 0.07;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);
  } else {
    const geom = new THREE.BoxGeometry(obs.width, obs.height, obs.depth);
    const mesh = new THREE.Mesh(geom, bodyMat);
    mesh.position.y = obs.height / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    const isLow = obs.height <= 0.45;
    const bandH = isLow ? 0.05 : 0.1;
    const bandGeom = new THREE.BoxGeometry(obs.width + 0.03, bandH, obs.depth + 0.03);
    const band = new THREE.Mesh(bandGeom, accentMat);
    band.position.y = isLow ? Math.max(0.03, obs.height - 0.03) : 0.25;
    group.add(band);
  }

  group.traverse((child) => {
    child.userData = { obstacleId: obs.id };
  });

  return group;
}

function buildFoodSourceMesh(food: FoodSource3D): THREE.Group {
  const group = new THREE.Group();
  group.position.set(food.x, food.y ?? 0, food.z);
  group.userData = { foodId: food.id };

  const ringGeom = new THREE.TorusGeometry(food.radius * 1.15, 0.022, 8, 24);
  ringGeom.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshStandardMaterial({
    color: '#10B981',
    emissive: '#059669',
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const ring = new THREE.Mesh(ringGeom, ringMat);
  ring.position.y = 0.024;
  group.add(ring);

  const crystalGeom = new THREE.OctahedronGeometry(food.radius * 0.44, 0);
  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#34D399',
    emissive: '#10B981',
    emissiveIntensity: 1.1,
    roughness: 0.18,
    metalness: 0.2,
  });
  const crystal = new THREE.Mesh(crystalGeom, crystalMat);
  crystal.position.y = 0.08;
  crystal.name = 'crystal';
  group.add(crystal);

  // Grilla discreta 5×3 = 15 micro-celdas GEP sobre el pedestal de la comida (15 -> 0 bits en SWAP)
  const gepCellGeom = new THREE.BoxGeometry(0.044, 0.022, 0.044);
  const gepGroup = new THREE.Group();
  gepGroup.name = 'gep5x3';
  gepGroup.position.y = 0.04;
  for (let u = 0; u < 3; u++) {
    for (let v = 0; v < 5; v++) {
      const idx = u * 5 + v;
      const cellMat = new THREE.MeshStandardMaterial({
        color: '#34D399',
        emissive: '#10B981',
        emissiveIntensity: 0.95,
        roughness: 0.25,
      });
      const cellMesh = new THREE.Mesh(gepCellGeom, cellMat);
      cellMesh.position.set((v - 2) * 0.052, 0, (u - 1) * 0.052);
      cellMesh.name = `gepCell_${idx}`;
      gepGroup.add(cellMesh);
    }
  }
  group.add(gepGroup);

  return group;
}

function buildWaterBowlMesh(bowl: WaterBowl3D): THREE.Group {
  const group = new THREE.Group();
  group.position.set(bowl.x, 0, bowl.z);
  group.userData = { waterId: bowl.id };

  // Pocillo de cerámica oscura con borde ancho y agua cian brillante en anillo
  const rimGeom = new THREE.CylinderGeometry(bowl.radius + 0.045, bowl.radius + 0.065, 0.11, 28, 1, true);
  const rimMat = new THREE.MeshStandardMaterial({
    color: '#0EA5E9',
    emissive: '#0369A1',
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
  const rim = new THREE.Mesh(rimGeom, rimMat);
  rim.position.y = 0.055;
  group.add(rim);

  const waterRingGeom = new THREE.RingGeometry(bowl.radius * 0.32, bowl.radius * 0.98, 28);
  waterRingGeom.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#00D8FF',
    emissive: '#0284C7',
    emissiveIntensity: 1.05,
    roughness: 0.15,
    metalness: 0.1,
  });
  const waterMesh = new THREE.Mesh(waterRingGeom, waterMat);
  waterMesh.position.y = 0.075;
  waterMesh.name = 'waterSurface';
  group.add(waterMesh);

  // Centro hueco del pocillo (contraste de anillo en el sello 5×3)
  const centerHubGeom = new THREE.CylinderGeometry(bowl.radius * 0.28, bowl.radius * 0.28, 0.072, 18);
  const centerHubMat = new THREE.MeshStandardMaterial({
    color: '#0F172A',
    roughness: 0.7,
  });
  const hub = new THREE.Mesh(centerHubGeom, centerHubMat);
  hub.position.y = 0.036;
  group.add(hub);

  return group;
}

interface BeetleRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  headGroup: THREE.Group;
  elytronLeftPivot: THREE.Group;
  elytronRightPivot: THREE.Group;
  wingLeftPivot: THREE.Group;
  wingRightPivot: THREE.Group;
  wingLeftMat: THREE.MeshStandardMaterial;
  wingRightMat: THREE.MeshStandardMaterial;
  seamMesh: THREE.Mesh;
  eyeLeftMesh: THREE.Mesh;
  eyeRightMesh: THREE.Mesh;
  eyeLeftMat: THREE.MeshStandardMaterial;
  eyeRightMat: THREE.MeshStandardMaterial;
  carapaceMat: THREE.MeshStandardMaterial;
  bumperMat: THREE.MeshStandardMaterial;
  hornMat: THREE.MeshStandardMaterial;
  legPivots: THREE.Group[];
  legMats: THREE.MeshStandardMaterial[];
  eyeCamL: THREE.PerspectiveCamera;
  eyeCamR: THREE.PerspectiveCamera;
  odorCam: THREE.PerspectiveCamera;
}

function buildArticulatedBeetleRig(): BeetleRig {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const carapaceMat = new THREE.MeshStandardMaterial({
    color: '#1D4ED8',
    emissive: '#0B2A6F',
    emissiveIntensity: 0.28,
    roughness: 0.24,
    metalness: 0.55,
    side: THREE.DoubleSide,
  });
  const innerAbdomenMat = new THREE.MeshStandardMaterial({
    color: '#172554',
    roughness: 0.48,
    metalness: 0.4,
  });
  const pronotumMat = new THREE.MeshStandardMaterial({
    color: '#1E40AF',
    emissive: '#172554',
    emissiveIntensity: 0.22,
    roughness: 0.3,
    metalness: 0.5,
  });
  const limbMat = new THREE.MeshStandardMaterial({
    color: '#94A3B8',
    roughness: 0.55,
    metalness: 0.35,
  });
  const eyeLeftMat = new THREE.MeshStandardMaterial({
    color: '#22D3EE',
    emissive: '#06B6D4',
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const eyeRightMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B',
    emissive: '#D97706',
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  // Abdomen interno (visible al abrir los élitros 54 B + 54 B en vuelo)
  const abdomenInnerGeom = new THREE.SphereGeometry(0.102, 18, 12);
  abdomenInnerGeom.scale(0.86, 0.50, 1.24);
  const abdomenInner = new THREE.Mesh(abdomenInnerGeom, innerAbdomenMat);
  abdomenInner.position.set(0, 0.088, 0.042);
  abdomenInner.castShadow = true;
  chassisGroup.add(abdomenInner);

  // Élitros articulados Izquierdo (-X, C3 54 B) y Derecho (+X, C6 54 B) anclados al escudo torácico
  const elytronLeftPivot = new THREE.Group();
  elytronLeftPivot.position.set(-0.022, 0.134, -0.042);
  chassisGroup.add(elytronLeftPivot);

  const elytronRightPivot = new THREE.Group();
  elytronRightPivot.position.set(0.022, 0.134, -0.042);
  chassisGroup.add(elytronRightPivot);

  // En Three.js SphereGeometry: x = -r cos(phi) sin(theta) -> phi ∈ [-π/2, +π/2] es mitad Izq (-X), [π/2, 3π/2] es Der (+X)
  const elytronShellGeomL = new THREE.SphereGeometry(
    0.112,
    16,
    12,
    -Math.PI / 2,
    Math.PI,
    0,
    Math.PI * 0.62
  );
  elytronShellGeomL.scale(0.96, 0.60, 1.38);
  const elytronLeftMesh = new THREE.Mesh(elytronShellGeomL, carapaceMat);
  elytronLeftMesh.position.set(0.022, -0.039, 0.082);
  elytronLeftMesh.castShadow = true;
  elytronLeftPivot.add(elytronLeftMesh);

  const elytronShellGeomR = new THREE.SphereGeometry(
    0.112,
    16,
    12,
    Math.PI / 2,
    Math.PI,
    0,
    Math.PI * 0.62
  );
  elytronShellGeomR.scale(0.96, 0.60, 1.38);
  const elytronRightMesh = new THREE.Mesh(elytronShellGeomR, carapaceMat);
  elytronRightMesh.position.set(-0.022, -0.039, 0.082);
  elytronRightMesh.castShadow = true;
  elytronRightPivot.add(elytronRightMesh);

  // Membranas alares internas translúcidas (desplegadas al abrir los élitros en vuelo)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.11, 0.05, 0.25, 0.02);
  wingShape.quadraticCurveTo(0.27, -0.04, 0.16, -0.085);
  wingShape.quadraticCurveTo(0.06, -0.075, 0, -0.025);
  wingShape.closePath();
  const wingGeomR = new THREE.ShapeGeometry(wingShape, 10);
  wingGeomR.rotateX(-Math.PI / 2);

  const wingGeomL = wingGeomR.clone();
  wingGeomL.scale(-1, 1, 1);

  const wingLeftMat = new THREE.MeshStandardMaterial({
    color: '#67E8F9',
    emissive: '#0284C7',
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.15,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const wingRightMat = new THREE.MeshStandardMaterial({
    color: '#FDE68A',
    emissive: '#D97706',
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.15,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const wingLeftPivot = new THREE.Group();
  wingLeftPivot.position.set(-0.025, 0.125, -0.035);
  wingLeftPivot.visible = false;
  const wingLeftMesh = new THREE.Mesh(wingGeomL, wingLeftMat);
  wingLeftPivot.add(wingLeftMesh);
  chassisGroup.add(wingLeftPivot);

  const wingRightPivot = new THREE.Group();
  wingRightPivot.position.set(0.025, 0.125, -0.035);
  wingRightPivot.visible = false;
  const wingRightMesh = new THREE.Mesh(wingGeomR, wingRightMat);
  wingRightPivot.add(wingRightMesh);
  chassisGroup.add(wingRightPivot);

  // Sutura dorsal luminosa (visible cerrada en tierra, se atenúa al abrir los élitros)
  const seamGeom = new THREE.BoxGeometry(0.012, 0.018, 0.25);
  const seamMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    emissive: '#0EA5E9',
    emissiveIntensity: 0.45,
  });
  const seamMesh = new THREE.Mesh(seamGeom, seamMat);
  seamMesh.position.set(0, 0.155, 0.04);
  chassisGroup.add(seamMesh);

  // Pronoto / Tórax
  const thoraxGeom = new THREE.SphereGeometry(0.08, 18, 12);
  thoraxGeom.scale(1.0, 0.65, 0.9);
  const thorax = new THREE.Mesh(thoraxGeom, pronotumMat);
  thorax.position.set(0, 0.095, -0.095);
  thorax.castShadow = true;
  chassisGroup.add(thorax);

  // Anillo táctil / bumper frontal (z = -0.15 m, borde de contacto del chasis de 30 cm)
  const bumperMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    emissive: '#0284C7',
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });
  const bumperGeom = new THREE.TorusGeometry(0.082, 0.008, 8, 16, Math.PI);
  const bumperMesh = new THREE.Mesh(bumperGeom, bumperMat);
  bumperMesh.position.set(0, 0.075, -0.095);
  bumperMesh.rotation.x = Math.PI / 2;
  bumperMesh.rotation.z = Math.PI;
  chassisGroup.add(bumperMesh);

  // Cabeza articulada independiente de las 6 patas Celula9B (pivote cervical en z = -0.145 m)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.095, -0.145);
  chassisGroup.add(headGroup);

  const headGeom = new THREE.SphereGeometry(0.052, 16, 12);
  headGeom.scale(1.05, 0.72, 0.95);
  const head = new THREE.Mesh(headGeom, pronotumMat);
  head.position.set(0, 0, -0.02);
  head.castShadow = true;
  headGroup.add(head);

  // Ojos compuestos Izquierdo (-X) y Derecho (+X) solidarios a la cabeza rotatoria
  const eyeGeom = new THREE.SphereGeometry(0.022, 12, 10);
  const eyeLeftMesh = new THREE.Mesh(eyeGeom, eyeLeftMat);
  eyeLeftMesh.position.set(-0.042, 0.015, -0.032);
  headGroup.add(eyeLeftMesh);

  const eyeRightMesh = new THREE.Mesh(eyeGeom, eyeRightMat);
  eyeRightMesh.position.set(0.042, 0.015, -0.032);
  headGroup.add(eyeRightMesh);

  // Cuerno táctil delantero (tipo martillo, z = -0.145 m en cabeza ≈ 0.29 m al frente del centro)
  const hornMat = new THREE.MeshStandardMaterial({
    color: '#60A5FA',
    emissive: '#2563EB',
    emissiveIntensity: 0.32,
    roughness: 0.28,
    metalness: 0.58,
  });
  const hornStemGeom = new THREE.CylinderGeometry(0.008, 0.011, 0.115, 8);
  const hornStem = new THREE.Mesh(hornStemGeom, hornMat);
  hornStem.position.set(0, 0.012, -0.092);
  hornStem.rotation.x = Math.PI / 2;
  hornStem.castShadow = true;
  headGroup.add(hornStem);

  const hornHammerGeom = new THREE.BoxGeometry(0.155, 0.018, 0.022);
  const hornHammer = new THREE.Mesh(hornHammerGeom, hornMat);
  hornHammer.position.set(0, 0.012, -0.145);
  hornHammer.castShadow = true;
  headGroup.add(hornHammer);

  const hornTipGeom = new THREE.SphereGeometry(0.013, 10, 8);
  const hornTipL = new THREE.Mesh(hornTipGeom, hornMat);
  hornTipL.position.set(-0.078, 0.012, -0.145);
  headGroup.add(hornTipL);
  const hornTipR = new THREE.Mesh(hornTipGeom, hornMat);
  hornTipR.position.set(0.078, 0.012, -0.145);
  headGroup.add(hornTipR);

  // Cámaras oculares L/R montadas en headGroup sin conos wireframe visibles para una apariencia natural
  const aspect = EYE_TEX_WIDTH / EYE_TEX_HEIGHT;
  const eyeCamL = new THREE.PerspectiveCamera(54, aspect, 0.035, 3.25);
  eyeCamL.position.set(-0.055, 0.025, -0.01);
  eyeCamL.rotation.set(-0.06, 0.10, 0, 'YXZ');
  headGroup.add(eyeCamL);

  const eyeCamR = new THREE.PerspectiveCamera(54, aspect, 0.035, 3.25);
  eyeCamR.position.set(0.055, 0.025, -0.01);
  eyeCamR.rotation.set(-0.06, -0.10, 0, 'YXZ');
  headGroup.add(eyeCamR);

  // 6 Patas articuladas (3 izq, 3 der) con material individual por pata
  const legPivots: THREE.Group[] = [];
  const legMats: THREE.MeshStandardMaterial[] = [];
  const zOffsets = [-0.06, 0.02, 0.1];
  const legUpperGeom = new THREE.CylinderGeometry(0.009, 0.007, 0.095, 8);
  const legLowerGeom = new THREE.CylinderGeometry(0.007, 0.005, 0.09, 8);

  zOffsets.forEach((zOff) => {
    [-1, 1].forEach((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.075, 0.07, zOff);

      const perLegMat = new THREE.MeshStandardMaterial({
        color: '#94A3B8',
        roughness: 0.55,
        metalness: 0.35,
      });
      legMats.push(perLegMat);

      const upper = new THREE.Mesh(legUpperGeom, perLegMat);
      upper.position.set(side * 0.04, 0.01, 0);
      upper.rotation.z = side * -1.15;
      upper.castShadow = true;
      pivot.add(upper);

      const lower = new THREE.Mesh(legLowerGeom, perLegMat);
      lower.position.set(side * 0.085, -0.035, 0);
      lower.rotation.z = side * -0.22;
      lower.castShadow = true;
      pivot.add(lower);

      chassisGroup.add(pivot);
      legPivots.push(pivot);
    });
  });

  // 3.ª cámara WebGL de Núcleo Único & Sellos 5×3 (30×18 px) gran angular (116°V) para ver suelo y plataformas altas
  const odorCam = new THREE.PerspectiveCamera(96, aspect, 0.12, 24.0);
  odorCam.position.set(0, 0.28, 0.04);
  odorCam.rotation.set(0, 0, 0, 'YXZ');
  root.add(odorCam);

  return {
    root,
    chassisGroup,
    headGroup,
    elytronLeftPivot,
    elytronRightPivot,
    wingLeftPivot,
    wingRightPivot,
    wingLeftMat,
    wingRightMat,
    seamMesh,
    eyeLeftMesh,
    eyeRightMesh,
    eyeLeftMat,
    eyeRightMat,
    carapaceMat,
    bumperMat,
    hornMat,
    legPivots,
    legMats,
    eyeCamL,
    eyeCamR,
    odorCam,
  };
}

function drawIsometricMiniMap(
  canvas: HTMLCanvasElement | null,
  obstacles: readonly Obstacle3D[],
  pose: BeetlePose3D,
  trail: readonly TrailPoint3D[],
  collisionFlash: boolean,
  capMemory?: CapacitiveMemoryState | null,
  foods?: readonly FoodSource3D[] | null,
  odorGrid?: OdorGridState | null,
  waterBowls?: readonly WaterBowl3D[] | null,
  roomLight?: RoomLightState | null,
  burrow?: Burrow3D | null
): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(7, 10, 18, 0.88)';
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.56;
  const scale = 12.2;

  const iso = (x: number, y: number, z: number): [number, number] => {
    const sx = cx + (x - z) * 0.866 * scale;
    const sy = cy + (x + z) * 0.44 * scale - y * scale;
    return [sx, sy];
  };

  const R = ROOM_HALF_SIZE;
  const H = 2.4;

  // Piso isométrico
  const floorPts = [
    iso(-R, 0, -R),
    iso(R, 0, -R),
    iso(R, 0, R),
    iso(-R, 0, R),
  ];
  ctx.beginPath();
  ctx.moveTo(floorPts[0][0], floorPts[0][1]);
  floorPts.slice(1).forEach(([px, py]) => ctx.lineTo(px, py));
  ctx.closePath();
  ctx.fillStyle = 'rgba(30, 41, 59, 0.35)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Rastro radial de olor acromático 36×36 en el minimapa (entre más oscuro = mayor concentración)
  if (odorGrid && odorGrid.activeCellsCount > 0) {
    const halfCell = ODOR_CELL_SIZE_M * 0.52;
    for (let r = 0; r < ODOR_GRID_SIZE; r++) {
      for (let c = 0; c < ODOR_GRID_SIZE; c++) {
        const idx = r * ODOR_GRID_SIZE + c;
        const raw = odorGrid.grid[idx];
        if (raw <= 2) continue;
        const conc = Math.max(1, Math.min(ODOR_MAX_CONC, Math.floor(raw / ODOR_CONC_DIVISOR)));
        const wx = -R + (c + 0.5) * ODOR_CELL_SIZE_M;
        const wz = -R + (r + 0.5) * ODOR_CELL_SIZE_M;
        const p0 = iso(wx - halfCell, 0.01, wz - halfCell);
        const p1 = iso(wx + halfCell, 0.01, wz - halfCell);
        const p2 = iso(wx + halfCell, 0.01, wz + halfCell);
        const p3 = iso(wx - halfCell, 0.01, wz + halfCell);
        const darkness = Math.min(0.82, 0.14 + (conc / ODOR_MAX_CONC) * 0.68);
        ctx.fillStyle = `rgba(2, 6, 14, ${darkness.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(p0[0], p0[1]);
        ctx.lineTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.lineTo(p3[0], p3[1]);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Celdas de Memoria Capacitiva Espejo 36×36 (muros, recorrido y sombra 0..63)
  if (capMemory) {
    const cellHalf = CAP_CELL_SIZE_M * 0.46;
    for (let r = 0; r < CAP_MAP_ROWS; r++) {
      for (let c = 0; c < CAP_MAP_COLS; c++) {
        const idx = r * CAP_MAP_COLS + c;
        const mVal = capMemory.muros[idx];
        const recVal = capMemory.recorrido[idx];
        const somVal = capMemory.sombra[idx];
        if (mVal <= 2 && recVal <= 2 && somVal <= 2) continue;
        const wx = -R + (c + 0.5) * CAP_CELL_SIZE_M;
        const wz = -R + (r + 0.5) * CAP_CELL_SIZE_M;
        const p0 = iso(wx - cellHalf, 0.02, wz - cellHalf);
        const p1 = iso(wx + cellHalf, 0.02, wz - cellHalf);
        const p2 = iso(wx + cellHalf, 0.02, wz + cellHalf);
        const p3 = iso(wx - cellHalf, 0.02, wz + cellHalf);
        ctx.beginPath();
        ctx.moveTo(p0[0], p0[1]);
        ctx.lineTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.lineTo(p3[0], p3[1]);
        ctx.closePath();
        if (mVal >= recVal && mVal > 2) {
          const alpha = Math.min(0.65, 0.12 + (mVal / 63) * 0.55);
          ctx.fillStyle = `rgba(244, 63, 94, ${alpha.toFixed(2)})`;
        } else if (somVal >= 4 && somVal >= recVal) {
          const alpha = Math.min(0.6, 0.15 + (somVal / 63) * 0.45);
          ctx.fillStyle = `rgba(129, 140, 248, ${alpha.toFixed(2)})`;
        } else {
          const alpha = Math.min(0.45, 0.08 + (recVal / 63) * 0.38);
          ctx.fillStyle = `rgba(56, 189, 248, ${alpha.toFixed(2)})`;
        }
        ctx.fill();
      }
    }
  }

  // Contorno superior de la caja
  const topPts = [
    iso(-R, H, -R),
    iso(R, H, -R),
    iso(R, H, R),
    iso(-R, H, R),
  ];
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
  ctx.beginPath();
  ctx.moveTo(topPts[0][0], topPts[0][1]);
  topPts.slice(1).forEach(([px, py]) => ctx.lineTo(px, py));
  ctx.closePath();
  ctx.stroke();

  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(floorPts[i][0], floorPts[i][1]);
    ctx.lineTo(topPts[i][0], topPts[i][1]);
    ctx.stroke();
  }

  // Obstáculos en wireframe isométrico (soporta elevationY para puentes/techos)
  obstacles.forEach((obs) => {
    const baseY = obs.elevationY ?? 0;
    const [bx, by] = iso(obs.x, baseY, obs.z);
    const [tx, ty] = iso(obs.x, baseY + Math.min(2.1, obs.height), obs.z);
    const rad = Math.max(4, obs.radius * scale * 0.88);
    ctx.fillStyle = `${obs.colorHex}aa`;
    ctx.strokeStyle = obs.accentHex;
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.ellipse(bx, by, rad, rad * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (obs.shape === 'triangular_cave') {
      const [lx, ly] = iso(obs.x - obs.width / 2, baseY, obs.z);
      const [rx, ry] = iso(obs.x + obs.width / 2, baseY, obs.z);
      const [ax, ay] = iso(obs.x, baseY + obs.height, obs.z);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(ax, ay);
      ctx.lineTo(rx, ry);
      ctx.stroke();
      return;
    }

    ctx.beginPath();
    ctx.ellipse(tx, ty, obs.shape === 'pyramid' ? 2 : rad, obs.shape === 'pyramid' ? 1.5 : rad * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(bx - rad, by);
    ctx.lineTo(tx - (obs.shape === 'pyramid' ? 0 : rad), ty);
    ctx.moveTo(bx + rad, by);
    ctx.lineTo(tx + (obs.shape === 'pyramid' ? 0 : rad), ty);
    ctx.stroke();
  });

  // Fuentes de comida 3D (esmeralda si activas, aro gris si agotada) y Pocillo de Agua (anillo cian hueco)
  if (foods) {
    foods.forEach((f) => {
      const [fx, fy] = iso(f.x, 0.08, f.z);
      if (f.active) {
        ctx.fillStyle = '#34D399';
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(fx, fy, 5.2, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
  }
  if (waterBowls) {
    waterBowls.forEach((w) => {
      if (!w.active) return;
      const [wx, wy] = iso(w.x, 0.08, w.z);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(wx, wy, 4.4, 0, Math.PI * 2);
      ctx.stroke();
    });
  }
  if (burrow) {
    const [mx, my] = iso(burrow.x, 0.12, burrow.z);
    ctx.fillStyle = 'rgba(217, 70, 239, 0.25)';
    ctx.strokeStyle = '#D946EF';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(mx, my, 5.6, Math.PI, Math.PI * 2);
    ctx.lineTo(mx + 5.6, my + 3.2);
    ctx.lineTo(mx - 5.6, my + 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F0ABFC';
    ctx.beginPath();
    ctx.arc(mx, my + 0.5, 2.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luz espacial móvil (vector solar + foco de barrido si está activo)
  if (roomLight) {
    if (roomLight.spotActive) {
      const [spx, spy] = iso(roomLight.spotX, 0.03, roomLight.spotZ);
      const spRad = roomLight.spotRadiusM * scale * 0.72;
      ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(spx, spy, spRad, spRad * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    const len = Math.hypot(roomLight.x, roomLight.z) || 1;
    const sunX = (roomLight.x / len) * (R * 1.04);
    const sunZ = (roomLight.z / len) * (R * 1.04);
    const sunY = Math.min(H, Math.max(0.45, (roomLight.elevationDeg / 65) * H));
    const [sx, sy] = iso(sunX, sunY, sunZ);
    const [cx0, cy0] = iso(0, 0.08, 0);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(cx0, cy0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Trayectoria luminosa (bright = recent)
  if (trail.length > 1) {
    for (let i = 1; i < trail.length; i++) {
      const tNorm = i / trail.length;
      const [x0, y0] = iso(trail[i - 1].x, 0.08, trail[i - 1].z);
      const [x1, y1] = iso(trail[i].x, 0.08, trail[i].z);
      ctx.strokeStyle =
        tNorm > 0.72
          ? `rgba(251, 191, 36, ${0.4 + tNorm * 0.6})`
          : `rgba(34, 211, 238, ${0.15 + tNorm * 0.55})`;
      ctx.lineWidth = tNorm > 0.8 ? 2 : 1.25;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }

  // Posición y rumbo actual del escarabajo (cuerpo 30×18 cm + cabeza rotatoria)
  const [ex, ey] = iso(pose.x, pose.y + 0.12, pose.z);
  const hx = pose.x - Math.sin(pose.yaw) * 0.48;
  const hz = pose.z - Math.cos(pose.yaw) * 0.48;
  const [hx2, hy2] = iso(hx, pose.y + 0.12, hz);

  ctx.strokeStyle = collisionFlash ? '#FB7185' : '#22D3EE';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(hx2, hy2);
  ctx.stroke();

  if (Math.abs(pose.headYaw) > 0.04) {
    const gx = pose.x - Math.sin(pose.yaw + pose.headYaw) * 0.62;
    const gz = pose.z - Math.cos(pose.yaw + pose.headYaw) * 0.62;
    const [gx2, gy2] = iso(gx, pose.y + 0.12, gz);
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(gx2, gy2);
    ctx.stroke();
  }

  ctx.fillStyle = collisionFlash ? '#F43F5E' : '#FDE047';
  ctx.beginPath();
  ctx.arc(ex, ey, 3.0, 0, Math.PI * 2);
  ctx.fill();
}

export const Escarabajo3DDotFlyViewport: React.FC<Escarabajo3DDotFlyViewportProps> = ({
  obstacles,
  poseRef,
  snapshotRef,
  trailRef,
  capMemoryRef,
  foodsRef,
  waterBowlsRef,
  odorGridRef,
  legsBridgeRef,
  roomLightRef,
  windRef,
  tactileRef,
  priorityWaypointRef,
  burrowRef,
  fallingObjectsRef,
  showOdorFloor,
  onToggleOdorFloor,
  cameraMode,
  isRunning,
  motorActivo,
  colisionesActivas,
  collisionFlash,
  hitLabel,
  pasoActual,
  pesoPorBit,
  deltaMasa,
  bitsL,
  bitsR,
  activeLabel,
  dorsalLux,
  inShadow,
  bodyBitCols = 3,
  blockEditorEnabled,
  onToggleBlockEditor,
  placementMode = 'NINGUNO',
  onChangePlacementMode,
  onRelocateResourceAtPoint,
  onFloorAddObstacle,
  onRemoveObstacleById,
  onToggleCamera,
  onTogglePause,
  onToggleCollisions,
  onResetPose,
  onVisionStep,
  onPhysicsStep,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const miniCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const obstacleGroupRef = useRef<THREE.Group | null>(null);
  const foodGroupRef = useRef<THREE.Group | null>(null);
  const waterGroupRef = useRef<THREE.Group | null>(null);
  const obstaclesRef = useRef(obstacles);
  obstaclesRef.current = obstacles;

  const showOdorFloorRef = useRef(showOdorFloor);
  showOdorFloorRef.current = showOdorFloor;

  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;

  const isRunningRef = useRef(isRunning);
  isRunningRef.current = isRunning;

  const motorActivoRef = useRef(motorActivo);
  motorActivoRef.current = motorActivo;

  const collisionFlashRef = useRef(collisionFlash);
  collisionFlashRef.current = collisionFlash;

  const bitsRef = useRef({ l: bitsL, r: bitsR });
  bitsRef.current = { l: bitsL, r: bitsR };

  const blockEditorEnabledRef = useRef(blockEditorEnabled);
  blockEditorEnabledRef.current = blockEditorEnabled;

  const placementModeRef = useRef(placementMode);
  placementModeRef.current = placementMode;

  const onRelocateResourceAtPointRef = useRef(onRelocateResourceAtPoint);
  onRelocateResourceAtPointRef.current = onRelocateResourceAtPoint;

  const onFloorAddObstacleRef = useRef(onFloorAddObstacle);
  onFloorAddObstacleRef.current = onFloorAddObstacle;

  const onRemoveObstacleByIdRef = useRef(onRemoveObstacleById);
  onRemoveObstacleByIdRef.current = onRemoveObstacleById;

  const onVisionStepRef = useRef(onVisionStep);
  onVisionStepRef.current = onVisionStep;

  const onPhysicsStepRef = useRef(onPhysicsStep);
  onPhysicsStepRef.current = onPhysicsStep;

  // Escena principal Three.js + WebGLRenderTarget(30, 18) para Ojo Izq y Ojo Der
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(320, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const mainBgColor = new THREE.Color('#B9C2CE');
    const eyeBgColor = new THREE.Color('#E2E6EC');
    const odorBgColor = new THREE.Color('#FFFFFF');
    const mainFog = new THREE.Fog('#B9C2CE', 12, 24);
    const eyeFog = new THREE.Fog('#E2E6EC', 0.45, 1.85);

    const scene = new THREE.Scene();
    scene.background = mainBgColor;
    scene.fog = mainFog;

    // Iluminación de estudio con contraste nítido de sombras reales en piso + luz espacial dinámica
    const hemiLight = new THREE.HemisphereLight('#F8FAFC', '#334155', 0.56);
    hemiLight.position.set(0, ROOM_HEIGHT + 2, 0);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight('#FFFBEB', 2.1);
    dirLight.position.set(4.5, 8.2, 5.2);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 26;
    dirLight.shadow.camera.left = -8;
    dirLight.shadow.camera.right = 8;
    dirLight.shadow.camera.top = 8;
    dirLight.shadow.camera.bottom = -8;
    dirLight.shadow.bias = -0.0005;
    dirLight.shadow.normalBias = 0.02;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight('#93C5FD', 0.22);
    fillLight.position.set(-5, 4, -4);
    scene.add(fillLight);

    // Foco puntual de barrido cenital (activo en modo FOCO_BARRIDO o al exponer refugios)
    const spotLight = new THREE.SpotLight('#FEF3C7', 0, 10, Math.PI / 4.2, 0.32, 1.1);
    spotLight.position.set(0, 2.85, 0);
    spotLight.castShadow = true;
    spotLight.shadow.mapSize.set(512, 512);
    spotLight.shadow.camera.near = 0.4;
    spotLight.shadow.camera.far = 9;
    scene.add(spotLight);
    scene.add(spotLight.target);

    // Indicadores visuales del foco/sol (ocultos durante el render de las cámaras del escarabajo)
    const lightVisualGroup = new THREE.Group();
    const sunOrbGroup = new THREE.Group();
    const sunOrbMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#FDE68A' })
    );
    const sunHaloMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.26, 0.36, 20),
      new THREE.MeshBasicMaterial({
        color: '#F59E0B',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    sunOrbGroup.add(sunOrbMesh);
    sunOrbGroup.add(sunHaloMesh);
    lightVisualGroup.add(sunOrbGroup);

    const sunRayGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(4.5, 3.2, 4.5),
      new THREE.Vector3(0, 0.15, 0),
    ]);
    const sunRayLine = new THREE.Line(
      sunRayGeo,
      new THREE.LineBasicMaterial({
        color: '#FBBF24',
        transparent: true,
        opacity: 0.38,
      })
    );
    lightVisualGroup.add(sunRayLine);

    const spotVisualGroup = new THREE.Group();
    const spotConeMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 1.55, 2.8, 28, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#FEF08A',
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    spotConeMesh.position.y = 1.4;
    const spotRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.46, 1.56, 32),
      new THREE.MeshBasicMaterial({
        color: '#FBBF24',
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    spotRingMesh.rotation.x = -Math.PI / 2;
    spotRingMesh.position.y = 0.018;
    spotVisualGroup.add(spotConeMesh);
    spotVisualGroup.add(spotRingMesh);
    spotVisualGroup.visible = false;
    lightVisualGroup.add(spotVisualGroup);
    scene.add(lightVisualGroup);

    // Piso y paredes del contenedor cerrado
    const floorTex = buildProceduralFloorTexture();
    const wallTex = buildProceduralWallTexture();

    const floorGeo = new THREE.PlaneGeometry(ROOM_HALF_SIZE * 2, ROOM_HALF_SIZE * 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.78,
      metalness: 0.06,
    });
    // Material de piso sin niebla exclusivo para eyeCamL/R: permite ver y triangular sombras reales en toda la sala
    const floorEyeMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.78,
      metalness: 0.06,
      fog: false,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Capa 36×36 de rastro radial oscuro de olor (unlit acromático: croma = 0, invisible para eyeCamL/R)
    const odorRgbaData = new Uint8Array(ODOR_GRID_CELLS * 4);
    odorRgbaData.fill(255);
    const odorDataTex = new THREE.DataTexture(
      odorRgbaData,
      ODOR_GRID_SIZE,
      ODOR_GRID_SIZE,
      THREE.RGBAFormat
    );
    odorDataTex.flipY = true;
    odorDataTex.colorSpace = THREE.SRGBColorSpace;
    odorDataTex.magFilter = THREE.LinearFilter;
    odorDataTex.minFilter = THREE.LinearFilter;
    odorDataTex.needsUpdate = true;

    const odorFloorMat = new THREE.MeshBasicMaterial({
      map: odorDataTex,
      blending: THREE.MultiplyBlending,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
    });
    const odorFloorGeo = new THREE.PlaneGeometry(ROOM_HALF_SIZE * 2, ROOM_HALF_SIZE * 2);
    const odorFloorMesh = new THREE.Mesh(odorFloorGeo, odorFloorMat);
    odorFloorMesh.rotation.x = -Math.PI / 2;
    odorFloorMesh.position.y = 0.008;
    odorFloorMesh.visible = showOdorFloorRef.current;
    scene.add(odorFloorMesh);

    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.85,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    const wallLen = ROOM_HALF_SIZE * 2;
    const wallGeo = new THREE.PlaneGeometry(wallLen, ROOM_HEIGHT);

    const wallNorth = new THREE.Mesh(wallGeo, wallMat);
    wallNorth.position.set(0, ROOM_HEIGHT / 2, -ROOM_HALF_SIZE);
    wallNorth.receiveShadow = true;
    scene.add(wallNorth);

    const wallSouth = new THREE.Mesh(wallGeo, wallMat);
    wallSouth.position.set(0, ROOM_HEIGHT / 2, ROOM_HALF_SIZE);
    wallSouth.rotation.y = Math.PI;
    wallSouth.receiveShadow = true;
    scene.add(wallSouth);

    const wallWest = new THREE.Mesh(wallGeo, wallMat);
    wallWest.position.set(-ROOM_HALF_SIZE, ROOM_HEIGHT / 2, 0);
    wallWest.rotation.y = Math.PI / 2;
    wallWest.receiveShadow = true;
    scene.add(wallWest);

    const wallEast = new THREE.Mesh(wallGeo, wallMat);
    wallEast.position.set(ROOM_HALF_SIZE, ROOM_HEIGHT / 2, 0);
    wallEast.rotation.y = -Math.PI / 2;
    wallEast.receiveShadow = true;
    scene.add(wallEast);

    const wallsGroup = [wallNorth, wallSouth, wallWest, wallEast];

    // Grupo dinámico de obstáculos geométricos y fuentes de alimento 3D
    const obstacleGroup = new THREE.Group();
    obstaclesRef.current.forEach((obs) => {
      obstacleGroup.add(buildObstacleGeometryAndMesh(obs));
    });
    scene.add(obstacleGroup);
    obstacleGroupRef.current = obstacleGroup;

    const foodGroup = new THREE.Group();
    foodsRef.current.forEach((food) => {
      foodGroup.add(buildFoodSourceMesh(food));
    });
    scene.add(foodGroup);
    foodGroupRef.current = foodGroup;

    const waterGroup = new THREE.Group();
    waterBowlsRef.current.forEach((bowl) => {
      waterGroup.add(buildWaterBowlMesh(bowl));
    });
    scene.add(waterGroup);
    waterGroupRef.current = waterGroup;

    // Marcador visual de Punto Fijado por Prioridad (solo cámara espectador; oculto en cámaras ópticas del insecto)
    const waypointBeaconGroup = new THREE.Group();
    const wpRingMat = new THREE.MeshBasicMaterial({
      color: '#34D399',
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });
    const wpRing = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.31, 32), wpRingMat);
    wpRing.rotation.x = -Math.PI / 2;
    wpRing.position.y = 0.03;
    waypointBeaconGroup.add(wpRing);

    const wpPinMat = new THREE.MeshBasicMaterial({
      color: '#34D399',
      transparent: true,
      opacity: 0.45,
    });
    const wpPin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.65, 8), wpPinMat);
    wpPin.position.y = 0.34;
    waypointBeaconGroup.add(wpPin);
    waypointBeaconGroup.visible = false;
    scene.add(waypointBeaconGroup);

    // Madriguera física 3D (Núcleo Ch3 · destino único de retorno)
    const burrowVisualGroup = new THREE.Group();
    const burrowDomeMat = new THREE.MeshStandardMaterial({
      color: '#1E1B2E',
      roughness: 0.82,
      metalness: 0.14,
      side: THREE.DoubleSide,
    });
    // Cúpula abierta de madriguera (semiesfera ahuecada con arco frontal)
    const burrowDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.64, 22, 12, 0, Math.PI * 1.48, 0, Math.PI * 0.52),
      burrowDomeMat
    );
    burrowDome.scale.set(1.12, 0.92, 1.08);
    burrowDome.rotation.y = Math.PI * 0.76;
    burrowDome.castShadow = true;
    burrowDome.receiveShadow = true;
    burrowVisualGroup.add(burrowDome);

    // Arco de entrada violeta (Canal 3 del Núcleo)
    const burrowArch = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.048, 12, 24, Math.PI),
      new THREE.MeshStandardMaterial({
        color: '#A855F7',
        emissive: '#9333EA',
        emissiveIntensity: 0.55,
        roughness: 0.35,
      })
    );
    burrowArch.position.set(0, 0.02, 0.44);
    burrowArch.castShadow = true;
    burrowVisualGroup.add(burrowArch);

    // Suelo interior de reposo + anillo luminoso
    const burrowPad = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 28),
      new THREE.MeshStandardMaterial({
        color: '#140B24',
        roughness: 0.9,
      })
    );
    burrowPad.rotation.x = -Math.PI / 2;
    burrowPad.position.y = 0.012;
    burrowPad.receiveShadow = true;
    burrowVisualGroup.add(burrowPad);

    const burrowRim = new THREE.Mesh(
      new THREE.RingGeometry(0.52, 0.59, 32),
      new THREE.MeshBasicMaterial({
        color: '#D946EF',
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
      })
    );
    burrowRim.rotation.x = -Math.PI / 2;
    burrowRim.position.y = 0.018;
    burrowVisualGroup.add(burrowRim);

    // Baliza cristalina del 3.er canal del Núcleo en el arco superior
    const burrowCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.095, 0),
      new THREE.MeshStandardMaterial({
        color: '#F0ABFC',
        emissive: '#D946EF',
        emissiveIntensity: 0.95,
        roughness: 0.2,
      })
    );
    burrowCrystal.position.set(0, 0.58, 0.16);
    burrowCrystal.name = 'burrowCrystal';
    burrowVisualGroup.add(burrowCrystal);
    burrowVisualGroup.visible = false;
    scene.add(burrowVisualGroup);

    // Grupo transitorio de objetos aleatorios cayendo por gravedad (hasta asentarse en obstacles)
    const fallingGroup = new THREE.Group();
    const fallingMeshMap = new Map<string, THREE.Group>();
    scene.add(fallingGroup);

    // Marcadores puros de núcleo único & sello 5×3 visibles SOLO para la 3.ª cámara (fondo 255)
    const coreSealCamGroup = new THREE.Group();
    coreSealCamGroup.visible = false;

    const foodSealGroup = new THREE.Group();
    const foodCoreGeom = new THREE.BoxGeometry(0.46, 0.46, 0.08);
    const foodCoreMat = new THREE.MeshBasicMaterial({ color: '#000000' });
    foodSealGroup.add(new THREE.Mesh(foodCoreGeom, foodCoreMat));
    coreSealCamGroup.add(foodSealGroup);

    const waterSealGroup = new THREE.Group();
    const waterRingSealGeom = new THREE.RingGeometry(0.14, 0.40, 24);
    const waterRingSealMat = new THREE.MeshBasicMaterial({
      color: '#585858',
      side: THREE.DoubleSide,
    });
    waterSealGroup.add(new THREE.Mesh(waterRingSealGeom, waterRingSealMat));
    const waterHoleSealGeom = new THREE.CircleGeometry(0.13, 20);
    const waterHoleSealMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      side: THREE.DoubleSide,
    });
    const waterHoleMesh = new THREE.Mesh(waterHoleSealGeom, waterHoleSealMat);
    waterHoleMesh.position.z = 0.01;
    waterSealGroup.add(waterHoleMesh);
    coreSealCamGroup.add(waterSealGroup);

    // Canal 3 del Núcleo (Madriguera): tamaño físico FIJO (1,05 × 0,68 m, escala 1.0)
    // para que el Foco de Percepción mida distancia real por ley inversa 1/d² en sub-cuadros 6×6
    const burrowSealGroup = new THREE.Group();
    const burrowSealMat = new THREE.MeshBasicMaterial({
      color: '#D946EF',
      side: THREE.DoubleSide,
    });
    const burrowSealMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.68), burrowSealMat);
    burrowSealGroup.add(burrowSealMesh);
    burrowSealGroup.visible = false;
    coreSealCamGroup.add(burrowSealGroup);

    scene.add(coreSealCamGroup);

    // Rig del escarabajo 3D
    const rig = buildArticulatedBeetleRig();
    scene.add(rig.root);

    // Proyección de sombra ventral en el suelo durante el vuelo (oculta en cámaras sensoriales)
    const flightShadowGroup = new THREE.Group();
    const flightShadowDiscMat = new THREE.MeshBasicMaterial({
      color: '#020617',
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const flightShadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 20),
      flightShadowDiscMat
    );
    flightShadowDisc.rotation.x = -Math.PI / 2;
    flightShadowDisc.position.y = 0.014;
    flightShadowGroup.add(flightShadowDisc);

    const flightShadowRingMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const flightShadowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.175, 0.205, 24),
      flightShadowRingMat
    );
    flightShadowRing.rotation.x = -Math.PI / 2;
    flightShadowRing.position.y = 0.016;
    flightShadowGroup.add(flightShadowRing);
    flightShadowGroup.visible = false;
    scene.add(flightShadowGroup);

    // Estelas 3D de viento/turbulencia (ocultas durante render de eyeCamL/R y odorCam)
    const WIND_STREAK_COUNT = 26;
    const windSeeds = Array.from({ length: WIND_STREAK_COUNT }, (_, i) => ({
      x: (((i * 37) % 100) / 100 - 0.5) * 8.4,
      y: 0.32 + (((i * 53) % 100) / 100) * 2.1,
      z: (((i * 71) % 100) / 100 - 0.5) * 8.4,
    }));
    const windPosArray = new Float32Array(WIND_STREAK_COUNT * 2 * 3);
    const windGeo = new THREE.BufferGeometry();
    windGeo.setAttribute('position', new THREE.BufferAttribute(windPosArray, 3));
    const windMat = new THREE.LineBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const windStreaksMesh = new THREE.LineSegments(windGeo, windMat);
    windStreaksMesh.visible = false;
    scene.add(windStreaksMesh);

    // Cámara principal: en 'orbit_beetle' arranca centrada en el escarabajo con encuadre orbital 3/4 cómodo
    const initPose = poseRef.current;
    const initFx = -Math.sin(initPose.yaw);
    const initFz = -Math.cos(initPose.yaw);
    const mainCamera = new THREE.PerspectiveCamera(54, width / height, 0.08, 40);
    const startOrbit = cameraModeRef.current === 'orbit_beetle';
    if (startOrbit) {
      mainCamera.position.set(
        initPose.x + 2.1,
        2.15,
        initPose.z + 2.65
      );
    } else {
      mainCamera.position.set(
        initPose.x - initFx * 1.65,
        0.92,
        initPose.z - initFz * 1.65
      );
    }
    const smoothedTarget = new THREE.Vector3(
      startOrbit ? initPose.x : initPose.x + initFx * 1.15,
      startOrbit ? initPose.y + 0.16 : 0.22,
      startOrbit ? initPose.z : initPose.z + initFz * 1.15
    );
    mainCamera.lookAt(smoothedTarget);

    const controls = new OrbitControls(mainCamera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 0.55;
    controls.maxDistance = 14.5;
    controls.target.copy(smoothedTarget);
    controls.enabled = startOrbit;
    if (startOrbit) {
      controls.update();
    }

    // Estado de cámara espectador libre (WASD + Q/E + arrastrar ratón) y editor de bloques por clic
    const spectatorKeys = new Set<string>();
    const specEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    let specYaw = initPose.yaw;
    let specPitch = -0.35;
    let isDraggingSpec = false;
    let downClientX = 0;
    let downClientY = 0;
    let lastClientX = 0;
    let lastClientY = 0;
    let prevCamMode: CameraViewMode = cameraModeRef.current;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const onKeyDownSpec = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      spectatorKeys.add(e.code);
    };
    const onKeyUpSpec = (e: KeyboardEvent) => {
      spectatorKeys.delete(e.code);
    };
    const onPointerDown = (e: PointerEvent) => {
      downClientX = e.clientX;
      downClientY = e.clientY;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      if (cameraModeRef.current === 'spectator' && e.button === 0) {
        isDraggingSpec = true;
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingSpec || cameraModeRef.current !== 'spectator') return;
      const dx = e.clientX - lastClientX;
      const dy = e.clientY - lastClientY;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      specYaw -= dx * 0.0055;
      specPitch = Math.max(-1.45, Math.min(1.25, specPitch - dy * 0.0055));
    };
    const onPointerUp = (e: PointerEvent) => {
      isDraggingSpec = false;
      const movedDist = Math.hypot(e.clientX - downClientX, e.clientY - downClientY);
      if (movedDist >= 5 || e.button !== 0) return;

      const activePlace = placementModeRef.current;
      if (activePlace !== 'NINGUNO' && onRelocateResourceAtPointRef.current) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, mainCamera);
        // Para comida, permitir colocar también sobre la cara superior de plataformas elevadas
        if (activePlace === 'COMIDA') {
          const obsHits = raycaster.intersectObjects(obstacleGroup.children, true);
          if (obsHits.length > 0) {
            const topHit = obsHits[0];
            const normalY = topHit.face?.normal ? topHit.face.normal.y : 0;
            if (normalY > 0.55 && topHit.point.y >= 0.12) {
              onRelocateResourceAtPointRef.current(
                'COMIDA',
                topHit.point.x,
                topHit.point.y,
                topHit.point.z
              );
              return;
            }
          }
        }
        const floorHits = raycaster.intersectObject(floorMesh, false);
        if (floorHits.length > 0) {
          const pt = floorHits[0].point;
          onRelocateResourceAtPointRef.current(activePlace, pt.x, 0, pt.z);
        }
        return;
      }

      if (blockEditorEnabledRef.current) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, mainCamera);
        const obsHits = raycaster.intersectObjects(obstacleGroup.children, true);
        if (obsHits.length > 0) {
          const hitId = obsHits[0].object.userData?.obstacleId as string | undefined;
          if (hitId) {
            onRemoveObstacleByIdRef.current(hitId);
            return;
          }
        }
        const floorHits = raycaster.intersectObject(floorMesh, false);
        if (floorHits.length > 0) {
          const pt = floorHits[0].point;
          onFloorAddObstacleRef.current(pt.x, pt.z);
        }
      }
    };

    window.addEventListener('keydown', onKeyDownSpec);
    window.addEventListener('keyup', onKeyUpSpec);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Render targets offscreen 30×18 px para Ojo Izq, Ojo Der y 3.ª Cámara Calórica de Olor
    const rtLeft = new THREE.WebGLRenderTarget(EYE_TEX_WIDTH, EYE_TEX_HEIGHT, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
    });
    const rtRight = new THREE.WebGLRenderTarget(EYE_TEX_WIDTH, EYE_TEX_HEIGHT, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
    });
    const rtOdor = new THREE.WebGLRenderTarget(EYE_TEX_WIDTH, EYE_TEX_HEIGHT, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
    });

    const rawBufL = new Uint8Array(EYE_TEX_WIDTH * EYE_TEX_HEIGHT * 4);
    const rawBufR = new Uint8Array(EYE_TEX_WIDTH * EYE_TEX_HEIGHT * 4);
    const rawBufOdor = new Uint8Array(EYE_TEX_WIDTH * EYE_TEX_HEIGHT * 4);
    const srgbBufL = new Uint8Array(EYE_TEX_WIDTH * EYE_TEX_HEIGHT * 4);
    const srgbBufR = new Uint8Array(EYE_TEX_WIDTH * EYE_TEX_HEIGHT * 4);
    const srgbBufOdor = new Uint8Array(EYE_TEX_WIDTH * EYE_TEX_HEIGHT * 4);

    // ResizeObserver
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(320, Math.floor(entry.contentRect.width));
        const h = Math.max(320, Math.floor(entry.contentRect.height));
        mainCamera.aspect = w / h;
        mainCamera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    let rafId = 0;
    let lastMs = performance.now();
    let frameAccumulator = 0.05;
    const chaseTarget = new THREE.Vector3();
    const chasePos = new THREE.Vector3();
    const specFwd = new THREE.Vector3();
    const specRight = new THREE.Vector3();
    const camDirVec = new THREE.Vector3();

    const animate = (nowMs: number) => {
      rafId = window.requestAnimationFrame(animate);
      const dtSec = Math.min(0.05, Math.max(0.004, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      // Cinemática continua a 60 Hz usando el último snapshot luct-c99 (sin micro-saltos)
      if (isRunningRef.current) {
        onPhysicsStepRef.current(dtSec);
      }

      // Sincronizar luz espacial móvil (direccional + foco de barrido + indicadores visuales)
      const activeLight = roomLightRef?.current;
      if (activeLight) {
        dirLight.position.set(activeLight.x, activeLight.y, activeLight.z);
        dirLight.intensity = activeLight.intensity;
        const lightDist = Math.hypot(activeLight.x, activeLight.y, activeLight.z) || 1;
        const rimScale = 5.2 / lightDist;
        const sx = activeLight.x * rimScale;
        const sy = Math.max(0.95, Math.min(3.55, activeLight.y * rimScale));
        const sz = activeLight.z * rimScale;
        sunOrbGroup.position.set(sx, sy, sz);
        sunOrbGroup.lookAt(0, 0.15, 0);
        const rayPos = sunRayLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        rayPos.setXYZ(0, sx, sy, sz);
        rayPos.setXYZ(1, 0, 0.15, 0);
        rayPos.needsUpdate = true;

        if (activeLight.spotActive) {
          spotLight.intensity = 18;
          spotLight.position.set(activeLight.spotX, 2.85, activeLight.spotZ);
          spotLight.target.position.set(activeLight.spotX, 0, activeLight.spotZ);
          spotLight.target.updateMatrixWorld();
          spotVisualGroup.visible = true;
          spotVisualGroup.position.set(activeLight.spotX, 0, activeLight.spotZ);
        } else {
          spotLight.intensity = 0;
          spotVisualGroup.visible = false;
        }
      }

      const pose = poseRef.current;
      rig.root.position.set(pose.x, pose.y, pose.z);
      rig.root.rotation.y = pose.yaw;
      rig.chassisGroup.rotation.x = pose.pitchRad ?? 0;
      rig.chassisGroup.rotation.z = pose.rollRad ?? 0;

      // Gimbal cervical estabilizado: sube mirada a u=0 en tierra y mira hacia abajo en vuelo para identificar comida desde arriba
      const headPitch = pose.headPitchRad ?? 0;
      rig.headGroup.rotation.order = 'YXZ';
      rig.headGroup.rotation.y = pose.headYaw;
      rig.headGroup.rotation.x = headPitch - (pose.pitchRad ?? 0) * 0.85;
      rig.headGroup.rotation.z = -(pose.rollRad ?? 0);
      rig.odorCam.rotation.set(headPitch * 0.85, 0, 0, 'YXZ');

      // Élitros articulados (54 B izq + 54 B der): se levantan hacia arriba (-X) y abren lateralmente sin separarse
      const elytraOpen = Math.max(0, Math.min(1, pose.elytraOpen ?? 0));
      const wingPhase = pose.wingBeatPhase ?? 0;
      rig.elytronLeftPivot.rotation.set(
        -elytraOpen * 0.46,
        -elytraOpen * 0.50,
        -elytraOpen * 0.22
      );
      rig.elytronRightPivot.rotation.set(
        -elytraOpen * 0.46,
        elytraOpen * 0.50,
        elytraOpen * 0.22
      );
      rig.seamMesh.visible = elytraOpen < 0.18;

      const showWings = elytraOpen > 0.08;
      rig.wingLeftPivot.visible = showWings;
      rig.wingRightPivot.visible = showWings;
      if (showWings) {
        const wingScale = 0.35 + 0.65 * elytraOpen;
        const flap = Math.sin(wingPhase) * 0.46 * elytraOpen;
        const sweep = Math.cos(wingPhase) * 0.14 * elytraOpen;
        rig.wingLeftPivot.scale.setScalar(wingScale);
        rig.wingRightPivot.scale.setScalar(wingScale);
        rig.wingLeftPivot.rotation.set(0.08 + sweep, -0.18 * elytraOpen, 0.12 + flap);
        rig.wingRightPivot.rotation.set(0.08 + sweep, 0.18 * elytraOpen, -0.12 - flap);
        const wingAlpha = 0.24 + 0.32 * elytraOpen;
        rig.wingLeftMat.opacity = wingAlpha;
        rig.wingRightMat.opacity = wingAlpha;
      }

      // Sombra proyectada en el piso para legibilidad inmediata de la altitud en vuelo
      const showFlightShadow = pose.y > 0.05;
      flightShadowGroup.visible = showFlightShadow;
      if (showFlightShadow) {
        flightShadowGroup.position.set(pose.x, 0, pose.z);
        const altNorm = Math.min(1, pose.y / 2.2);
        const shadowScale = 1.0 + altNorm * 0.55;
        flightShadowGroup.scale.setScalar(shadowScale);
        flightShadowDiscMat.opacity = Math.max(0.12, 0.38 - altNorm * 0.22);
        flightShadowRingMat.opacity = Math.max(0.18, 0.52 - altNorm * 0.24);
      }

      // Actualizar estelas 3D visibles de viento / ráfagas cuando hay turbulencia activa
      const windNow = windRef?.current;
      const windMag = windNow
        ? Math.hypot(windNow.windX, windNow.windY, windNow.windZ)
        : 0;
      const showWindStreaks = windMag > 0.18;
      windStreaksMesh.visible = showWindStreaks;
      if (showWindStreaks && windNow) {
        if (windNow.windY >= 0.85) {
          windMat.color.set('#38BDF8');
        } else if (windNow.windY <= -0.85) {
          windMat.color.set('#FB7185');
        } else {
          windMat.color.set('#FBBF24');
        }
        windMat.opacity = Math.min(0.75, 0.26 + windMag * 0.08);
        const invMag = 1 / Math.max(0.25, windMag);
        const dirX = windNow.windX * invMag;
        const dirY = windNow.windY * invMag;
        const dirZ = windNow.windZ * invMag;
        const streakLen = Math.min(0.95, 0.28 + windMag * 0.11);
        const speedAdv = Math.min(6.5, 1.4 + windMag * 0.85);
        const posAttr = windGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < WIND_STREAK_COUNT; i++) {
          const s = windSeeds[i];
          s.x += dirX * speedAdv * dtSec;
          s.y += dirY * speedAdv * dtSec;
          s.z += dirZ * speedAdv * dtSec;
          if (s.x > 4.2) s.x -= 8.4;
          if (s.x < -4.2) s.x += 8.4;
          if (s.z > 4.2) s.z -= 8.4;
          if (s.z < -4.2) s.z += 8.4;
          if (s.y > 2.48) s.y -= 2.2;
          if (s.y < 0.28) s.y += 2.2;
          const v0 = i * 2;
          posAttr.setXYZ(v0, s.x, s.y, s.z);
          posAttr.setXYZ(
            v0 + 1,
            s.x - dirX * streakLen,
            s.y - dirY * streakLen,
            s.z - dirZ * streakLen
          );
        }
        posAttr.needsUpdate = true;
      }

      rig.root.updateMatrixWorld(true);

      // Animación de patas, bumper táctil, cuerno martillo y brillo ocular
      const flash = collisionFlashRef.current;
      const tactile = tactileRef?.current;
      const hornActive = (tactile?.hornBit ?? 0) === 1;
      const legLeftMask3 = tactile?.legLeftMask3 ?? 0;
      const legRightMask3 = tactile?.legRightMask3 ?? 0;

      rig.carapaceMat.color.set(
        flash ? '#7F1D1D' : motorActivoRef.current ? '#1D4ED8' : '#3B5278'
      );
      rig.bumperMat.color.set(flash ? '#FB7185' : '#38BDF8');
      rig.bumperMat.emissive.set(flash ? '#E11D48' : '#0284C7');
      rig.bumperMat.emissiveIntensity = flash ? 1.8 : 0.35;

      rig.hornMat.color.set(hornActive ? '#FB7185' : '#60A5FA');
      rig.hornMat.emissive.set(hornActive ? '#E11D48' : '#2563EB');
      rig.hornMat.emissiveIntensity = hornActive ? 1.9 : 0.32;

      rig.eyeLeftMat.emissiveIntensity = bitsRef.current.l > 0 ? 1.8 : 0.35;
      rig.eyeRightMat.emissiveIntensity = bitsRef.current.r > 0 ? 1.8 : 0.35;

      // Cinemática de las 6 patas desde puente paralelo Celula9B (al volar se pliegan hacia abajo bajo el tórax)
      const legsTel = legsBridgeRef.current.legs;
      const tuckedForFlight = legsBridgeRef.current.legsTuckedForFlight;
      const legTuckDamp = 1 - Math.exp(-10.0 * dtSec);
      rig.legPivots.forEach((pivot, idx) => {
        const leg = legsTel[idx];
        const mat = rig.legMats[idx];
        if (!leg) return;
        const sideSign = idx % 2 === 0 ? -1 : 1;
        const rowIdx = Math.floor(idx / 2);
        const legTactileContact =
          idx % 2 === 0 ? ((legLeftMask3 >> rowIdx) & 1) === 1 : ((legRightMask3 >> rowIdx) & 1) === 1;
        const targetTuckZ = tuckedForFlight ? -sideSign * 0.50 : 0;
        pivot.rotation.z += (targetTuckZ - pivot.rotation.z) * legTuckDamp;
        pivot.rotation.y = leg.sweepRad;
        pivot.position.y = tuckedForFlight ? 0.064 : 0.07 + leg.swingLiftM * 0.5;
        if (mat) {
          if (leg.muted) {
            mat.color.set('#FB7185');
            mat.emissive.set('#881337');
            mat.emissiveIntensity = 0.65;
          } else if (tuckedForFlight) {
            mat.color.set('#38BDF8');
            mat.emissive.set('#0284C7');
            mat.emissiveIntensity = 0.4;
          } else if (legTactileContact) {
            mat.color.set('#34D399');
            mat.emissive.set('#059669');
            mat.emissiveIntensity = 1.25;
          } else if (leg.anchorLock) {
            mat.color.set('#38BDF8');
            mat.emissive.set('#0C4A6E');
            mat.emissiveIntensity = 0.25;
          } else {
            mat.color.set('#94A3B8');
            mat.emissive.set('#000000');
            mat.emissiveIntensity = 0;
          }
        }
      });

      // Actualizar estado visual de las fuentes de alimento (posición 3D real con altura y, escala GEP 15->0 bits)
      foodGroup.children.forEach((child, idx) => {
        const food = foodsRef.current[idx];
        if (!food) return;
        child.visible = food.active;
        child.position.set(food.x, food.y ?? 0, food.z);
        if (food.active) {
          const gepRatio = food.gep.activeBits / Math.max(1, food.gep.initialBits);
          const lifeRatio = food.internalEnergy / Math.max(1, food.maxEnergy);
          // Conservar núcleo sólido visible incluso con los últimos 4 bits remanentes tras el 1.er ciclo
          const crystalScale = Math.max(0.44, 0.44 + 0.56 * gepRatio * (0.45 + 0.55 * lifeRatio));
          const crystal = child.getObjectByName('crystal');
          if (crystal) {
            crystal.rotation.y += dtSec * 1.8;
            crystal.scale.setScalar(crystalScale);
          }
          const gepGroup = child.getObjectByName('gep5x3');
          if (gepGroup) {
            for (let b = 0; b < 15; b++) {
              const cellMesh = gepGroup.getObjectByName(`gepCell_${b}`) as THREE.Mesh | undefined;
              if (!cellMesh) continue;
              const activeBit = food.gep.gepL[b] === 1;
              const mat = cellMesh.material as THREE.MeshStandardMaterial;
              if (activeBit) {
                mat.color.set('#34D399');
                mat.emissive.set('#10B981');
                mat.emissiveIntensity = 0.9;
                cellMesh.scale.setScalar(1);
              } else {
                // Bit ya transferido: neutro claro y bajo para no simular un anillo hueco oscuro en 2D
                mat.color.set('#94A3B8');
                mat.emissive.set('#000000');
                mat.emissiveIntensity = 0;
                cellMesh.scale.set(0.65, 0.14, 0.65);
              }
            }
          }
        }
      });

      // Actualizar marcadores 3D de comida y pocillo en su altura real (visibles a cualquier distancia y altura en 3.ª cámara)
      const primaryFood = foodsRef.current[0];
      if (primaryFood) {
        foodSealGroup.visible = primaryFood.active;
        const distF = Math.hypot(
          primaryFood.x - pose.x,
          (primaryFood.y ?? 0) - pose.y,
          primaryFood.z - pose.z
        );
        const scaleF = Math.max(1.0, Math.min(4.8, distF * 0.44));
        const foodSameDeck = Math.abs((primaryFood.y ?? 0) - pose.y) <= 0.34;
        // En el mismo nivel (suelo o plataforma), mantener el sello bajo odorCam (0,28 m) para no disparar targetElevatedAbove falso en 0,42..0,55 m
        const sealY = foodSameDeck
          ? (primaryFood.y ?? 0) + 0.18
          : (primaryFood.y ?? 0) + 0.24 * Math.min(1.5, scaleF);
        foodSealGroup.scale.setScalar(scaleF);
        foodSealGroup.position.set(primaryFood.x, sealY, primaryFood.z);
        foodSealGroup.lookAt(pose.x, pose.y + 0.28, pose.z);
      } else {
        foodSealGroup.visible = false;
      }

      waterGroup.children.forEach((child, idx) => {
        const bowl = waterBowlsRef.current[idx];
        if (!bowl) return;
        child.visible = bowl.active;
        child.position.set(bowl.x, 0, bowl.z);
      });
      const primaryWater = waterBowlsRef.current[0];
      if (primaryWater && primaryWater.active) {
        waterSealGroup.visible = true;
        const distW = Math.hypot(primaryWater.x - pose.x, -pose.y, primaryWater.z - pose.z);
        const scaleW = Math.max(1.0, Math.min(4.8, distW * 0.44));
        const sealWY = 0.24 * Math.min(1.6, scaleW);
        waterSealGroup.scale.setScalar(scaleW);
        waterSealGroup.position.set(primaryWater.x, sealWY, primaryWater.z);
        waterSealGroup.lookAt(pose.x, pose.y + 0.28, pose.z);
      } else {
        waterSealGroup.visible = false;
      }

      // Actualizar textura 36×36 de huella en memoria (sin expansión de olor)
      paintOdorFloorRgbaTexture(odorGridRef.current, odorRgbaData);
      odorDataTex.needsUpdate = true;

      // Actualizar baliza 3D del Punto Fijado por Prioridad (COMIDA=verde, AGUA=celeste, REFUGIO=violeta)
      const activeWp = priorityWaypointRef?.current;
      const showWpBeacon = Boolean(activeWp && activeWp.hasPoint);
      waypointBeaconGroup.visible = showWpBeacon;
      if (showWpBeacon && activeWp) {
        waypointBeaconGroup.position.set(activeWp.x, activeWp.y, activeWp.z);
        const wpColor =
          activeWp.priority === 'COMIDA'
            ? '#34D399'
            : activeWp.priority === 'AGUA'
              ? '#38BDF8'
              : '#A78BFA';
        wpRingMat.color.set(wpColor);
        wpPinMat.color.set(wpColor);
        const pulseScale = 1 + 0.1 * Math.sin(performance.now() * 0.006);
        wpRing.scale.setScalar(pulseScale);
      }

      // Sincronizar la Madriguera 3D y su emisor fijo del 3.er canal del Núcleo (#D946EF, escala 1.0)
      const activeBurrow = burrowRef?.current ?? null;
      const hasBurrow = Boolean(activeBurrow);
      burrowVisualGroup.visible = hasBurrow;
      if (activeBurrow) {
        burrowVisualGroup.position.set(activeBurrow.x, activeBurrow.y, activeBurrow.z);
        burrowVisualGroup.rotation.y = activeBurrow.facingYaw;
        const crystal = burrowVisualGroup.getObjectByName('burrowCrystal');
        if (crystal) {
          crystal.rotation.y = performance.now() * 0.0022;
        }
        burrowSealGroup.visible = true;
        burrowSealGroup.position.set(activeBurrow.x, activeBurrow.y + 0.34, activeBurrow.z);
        burrowSealGroup.scale.set(1, 1, 1);
        burrowSealGroup.lookAt(pose.x, pose.y + 0.28, pose.z);
      } else {
        burrowSealGroup.visible = false;
      }

      // Sincronizar mallas de objetos aleatorios cayendo por gravedad (sin reconstruir la escena entera)
      const fallingList = fallingObjectsRef?.current ?? [];
      if (fallingList.length === 0 && fallingMeshMap.size > 0) {
        fallingMeshMap.forEach((grp) => {
          fallingGroup.remove(grp);
          grp.traverse((sub) => {
            if (sub instanceof THREE.Mesh) {
              sub.geometry.dispose();
              if (Array.isArray(sub.material)) {
                sub.material.forEach((m) => m.dispose());
              } else {
                sub.material.dispose();
              }
            }
          });
        });
        fallingMeshMap.clear();
      } else if (fallingList.length > 0) {
        const activeIds = new Set<string>();
        for (let i = 0; i < fallingList.length; i++) {
          const item = fallingList[i];
          activeIds.add(item.obstacle.id);
          let meshGrp = fallingMeshMap.get(item.obstacle.id);
          if (!meshGrp) {
            meshGrp = buildObstacleGeometryAndMesh(item.obstacle);
            fallingMeshMap.set(item.obstacle.id, meshGrp);
            fallingGroup.add(meshGrp);
          }
          meshGrp.position.set(
            item.obstacle.x,
            item.obstacle.elevationY ?? item.targetBaseY,
            item.obstacle.z
          );
        }
        fallingMeshMap.forEach((grp, id) => {
          if (!activeIds.has(id)) {
            fallingGroup.remove(grp);
            grp.traverse((sub) => {
              if (sub instanceof THREE.Mesh) {
                sub.geometry.dispose();
                if (Array.isArray(sub.material)) {
                  sub.material.forEach((m) => m.dispose());
                } else {
                  sub.material.dispose();
                }
              }
            });
            fallingMeshMap.delete(id);
          }
        });
      }

      // Muestreo de cámaras oculares + 3.ª cámara de núcleo único y sellos (~20 Hz)
      frameAccumulator += dtSec;
      if (frameAccumulator >= 0.05) {
        frameAccumulator = 0;

        // 1) Pasada ocular L/R: mantener ojos conectados a plataformas/obstáculos y sombras reales en piso sin borrado por niebla
        eyeFog.far = pose.y > 0.22 ? 3.05 : 1.85;
        floorMesh.material = floorEyeMat;
        rig.root.visible = false;
        flightShadowGroup.visible = false;
        windStreaksMesh.visible = false;
        lightVisualGroup.visible = false;
        waypointBeaconGroup.visible = false;
        burrowVisualGroup.visible = false;
        foodGroup.visible = true;
        waterGroup.visible = true;
        odorFloorMesh.visible = false;
        coreSealCamGroup.visible = false;
        scene.fog = eyeFog;
        scene.background = eyeBgColor;

        renderer.setRenderTarget(rtLeft);
        renderer.render(scene, rig.eyeCamL);
        renderer.readRenderTargetPixels(
          rtLeft,
          0,
          0,
          EYE_TEX_WIDTH,
          EYE_TEX_HEIGHT,
          rawBufL
        );

        renderer.setRenderTarget(rtRight);
        renderer.render(scene, rig.eyeCamR);
        renderer.readRenderTargetPixels(
          rtRight,
          0,
          0,
          EYE_TEX_WIDTH,
          EYE_TEX_HEIGHT,
          rawBufR
        );

        // 2) Pasada de 3.ª Cámara de Núcleo Único (30×18 acromática pura, sin muros ni mallas 3D de comida/agua)
        floorMesh.visible = false;
        obstacleGroup.visible = false;
        fallingGroup.visible = false;
        burrowVisualGroup.visible = false;
        foodGroup.visible = false;
        waterGroup.visible = false;
        wallsGroup.forEach((w) => {
          w.visible = false;
        });
        odorFloorMesh.visible = false;
        coreSealCamGroup.visible = true;
        scene.fog = null;
        scene.background = odorBgColor;
        const prevToneMapping = renderer.toneMapping;
        renderer.toneMapping = THREE.NoToneMapping;

        renderer.setRenderTarget(rtOdor);
        renderer.render(scene, rig.odorCam);
        renderer.readRenderTargetPixels(
          rtOdor,
          0,
          0,
          EYE_TEX_WIDTH,
          EYE_TEX_HEIGHT,
          rawBufOdor
        );

        // 3) Restaurar escena principal 3D
        renderer.toneMapping = prevToneMapping;
        renderer.setRenderTarget(null);
        coreSealCamGroup.visible = false;
        floorMesh.material = floorMat;
        floorMesh.visible = true;
        obstacleGroup.visible = true;
        fallingGroup.visible = true;
        wallsGroup.forEach((w) => {
          w.visible = true;
        });
        odorFloorMesh.visible = showOdorFloorRef.current;
        scene.fog = mainFog;
        scene.background = mainBgColor;
        rig.root.visible = true;
        flightShadowGroup.visible = pose.y > 0.05;
        windStreaksMesh.visible = showWindStreaks;
        lightVisualGroup.visible = true;
        waypointBeaconGroup.visible = showWpBeacon;
        burrowVisualGroup.visible = hasBurrow;
        foodGroup.visible = true;
        waterGroup.visible = true;

        for (let i = 0; i < rawBufL.length; i += 4) {
          srgbBufL[i] = LINEAR_TO_SRGB_LUT[rawBufL[i]];
          srgbBufL[i + 1] = LINEAR_TO_SRGB_LUT[rawBufL[i + 1]];
          srgbBufL[i + 2] = LINEAR_TO_SRGB_LUT[rawBufL[i + 2]];
          srgbBufL[i + 3] = 255;

          srgbBufR[i] = LINEAR_TO_SRGB_LUT[rawBufR[i]];
          srgbBufR[i + 1] = LINEAR_TO_SRGB_LUT[rawBufR[i + 1]];
          srgbBufR[i + 2] = LINEAR_TO_SRGB_LUT[rawBufR[i + 2]];
          srgbBufR[i + 3] = 255;

          srgbBufOdor[i] = LINEAR_TO_SRGB_LUT[rawBufOdor[i]];
          srgbBufOdor[i + 1] = LINEAR_TO_SRGB_LUT[rawBufOdor[i + 1]];
          srgbBufOdor[i + 2] = LINEAR_TO_SRGB_LUT[rawBufOdor[i + 2]];
          srgbBufOdor[i + 3] = 255;
        }

        const leftExt = extractRetina5x3FromRgbaBuffer(srgbBufL);
        const rightExt = extractRetina5x3FromRgbaBuffer(srgbBufR);
        const odorExt = extractOdorCaloric5x3FromRgbaBuffer(
          srgbBufOdor,
          snapshotRef.current.hambre_gate,
          pose.evasionSign,
          snapshotRef.current.sed_gate,
          snapshotRef.current.estomago_masa,
          snapshotRef.current.agua_masa
        );

        if (isRunningRef.current) {
          onVisionStepRef.current({ left: leftExt, right: rightExt, odor: odorExt });
        }
      } else {
        odorFloorMesh.visible = showOdorFloorRef.current;
      }

      // Actualizar cámara principal según uno de los 5 modos (chase, orbit_beetle, spectator, topdown, fpv)
      const camModeNow = cameraModeRef.current;
      if (camModeNow !== prevCamMode) {
        if (camModeNow === 'spectator') {
          mainCamera.getWorldDirection(camDirVec);
          specYaw = Math.atan2(-camDirVec.x, -camDirVec.z);
          specPitch = Math.asin(Math.max(-0.98, Math.min(0.98, camDirVec.y)));
        } else if (camModeNow === 'orbit_beetle') {
          controls.target.set(pose.x, pose.y + 0.24, pose.z);
          if (mainCamera.position.distanceTo(controls.target) > 9 || mainCamera.position.y > 8) {
            const fx = -Math.sin(pose.yaw);
            const fz = -Math.cos(pose.yaw);
            mainCamera.position.set(pose.x - fx * 3.1, pose.y + 1.85, pose.z - fz * 3.1);
          }
        }
        prevCamMode = camModeNow;
      }

      if (camModeNow === 'chase') {
        controls.enabled = false;
        rig.root.visible = true;
        const fx = -Math.sin(pose.yaw);
        const fz = -Math.cos(pose.yaw);
        chasePos.set(
          pose.x - fx * 1.65,
          Math.min(3.55, 0.92 + pose.y),
          pose.z - fz * 1.65
        );
        chaseTarget.set(pose.x + fx * 1.15, 0.22 + pose.y, pose.z + fz * 1.15);

        const clampLim = ROOM_HALF_SIZE - 0.25;
        chasePos.x = Math.max(-clampLim, Math.min(clampLim, chasePos.x));
        chasePos.z = Math.max(-clampLim, Math.min(clampLim, chasePos.z));

        const alpha = 1 - Math.exp(-8.5 * dtSec);
        mainCamera.position.lerp(chasePos, alpha);
        smoothedTarget.lerp(chaseTarget, alpha);
        mainCamera.lookAt(smoothedTarget);
      } else if (camModeNow === 'orbit_beetle') {
        rig.root.visible = true;
        controls.enabled = true;
        chaseTarget.set(pose.x, pose.y + 0.14, pose.z);
        controls.target.lerp(chaseTarget, 1 - Math.exp(-10 * dtSec));
        controls.update();
      } else if (camModeNow === 'topdown') {
        controls.enabled = false;
        rig.root.visible = true;
        chasePos.set(0, 12.6, 0.01);
        chaseTarget.set(0, 0, 0);
        const alpha = 1 - Math.exp(-8.0 * dtSec);
        mainCamera.position.lerp(chasePos, alpha);
        smoothedTarget.lerp(chaseTarget, alpha);
        mainCamera.lookAt(smoothedTarget);
      } else if (camModeNow === 'fpv') {
        controls.enabled = false;
        rig.root.visible = false; // Ocultar propio caparazón para visión de cabeza (y = 0.20 m)
        const gazeYaw = pose.yaw + pose.headYaw;
        const fx = -Math.sin(gazeYaw);
        const fz = -Math.cos(gazeYaw);
        mainCamera.position.set(pose.x + fx * 0.08, pose.y + 0.20, pose.z + fz * 0.08);
        chaseTarget.set(pose.x + fx * 2.8, pose.y + 0.15, pose.z + fz * 2.8);
        mainCamera.lookAt(chaseTarget);
      } else {
        // Modo Espectador libre: WASD + Q/E + arrastrar ratón
        controls.enabled = false;
        rig.root.visible = true;
        specEuler.set(specPitch, specYaw, 0, 'YXZ');
        mainCamera.quaternion.setFromEuler(specEuler);

        const moveSpeed = (spectatorKeys.has('ShiftLeft') || spectatorKeys.has('ShiftRight') ? 6.8 : 4.2) * dtSec;
        specFwd.set(-Math.sin(specYaw), 0, -Math.cos(specYaw));
        specRight.set(Math.cos(specYaw), 0, -Math.sin(specYaw));

        if (spectatorKeys.has('KeyW') || spectatorKeys.has('ArrowUp')) {
          mainCamera.position.addScaledVector(specFwd, moveSpeed);
        }
        if (spectatorKeys.has('KeyS') || spectatorKeys.has('ArrowDown')) {
          mainCamera.position.addScaledVector(specFwd, -moveSpeed);
        }
        if (spectatorKeys.has('KeyD') || spectatorKeys.has('ArrowRight')) {
          mainCamera.position.addScaledVector(specRight, moveSpeed);
        }
        if (spectatorKeys.has('KeyA') || spectatorKeys.has('ArrowLeft')) {
          mainCamera.position.addScaledVector(specRight, -moveSpeed);
        }
        if (spectatorKeys.has('KeyE')) {
          mainCamera.position.y += moveSpeed;
        }
        if (spectatorKeys.has('KeyQ')) {
          mainCamera.position.y -= moveSpeed;
        }
        const specLim = ROOM_HALF_SIZE + 2.2;
        mainCamera.position.x = Math.max(-specLim, Math.min(specLim, mainCamera.position.x));
        mainCamera.position.z = Math.max(-specLim, Math.min(specLim, mainCamera.position.z));
        mainCamera.position.y = Math.max(0.28, Math.min(12.5, mainCamera.position.y));
      }

      renderer.render(scene, mainCamera);
      rig.root.visible = true;

      drawIsometricMiniMap(
        miniCanvasRef.current,
        obstaclesRef.current,
        poseRef.current,
        trailRef.current,
        flash,
        capMemoryRef.current,
        foodsRef.current,
        odorGridRef.current,
        waterBowlsRef.current,
        roomLightRef?.current,
        burrowRef?.current
      );
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDownSpec);
      window.removeEventListener('keyup', onKeyUpSpec);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      ro.disconnect();
      controls.dispose();
      rtLeft.dispose();
      rtRight.dispose();
      rtOdor.dispose();
      odorDataTex.dispose();
      floorTex.dispose();
      wallTex.dispose();
      floorEyeMat.dispose();

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });

      fallingMeshMap.clear();
      renderer.dispose();
    };
  }, [burrowRef, capMemoryRef, fallingObjectsRef, foodsRef, legsBridgeRef, odorGridRef, poseRef, roomLightRef, snapshotRef, trailRef, windRef]);

  // Reconstruir los obstáculos y fuentes de alimento 3D en vivo cuando cambia el preset
  useEffect(() => {
    const grp = obstacleGroupRef.current;
    if (grp) {
      while (grp.children.length > 0) {
        const child = grp.children[0];
        grp.remove(child);
        child.traverse((sub) => {
          if (sub instanceof THREE.Mesh) {
            sub.geometry.dispose();
            if (Array.isArray(sub.material)) {
              sub.material.forEach((m) => m.dispose());
            } else {
              sub.material.dispose();
            }
          }
        });
      }

      obstacles.forEach((obs) => {
        grp.add(buildObstacleGeometryAndMesh(obs));
      });
    }

    const fGrp = foodGroupRef.current;
    if (fGrp) {
      while (fGrp.children.length > 0) {
        const child = fGrp.children[0];
        fGrp.remove(child);
        child.traverse((sub) => {
          if (sub instanceof THREE.Mesh) {
            sub.geometry.dispose();
            if (Array.isArray(sub.material)) {
              sub.material.forEach((m) => m.dispose());
            } else {
              sub.material.dispose();
            }
          }
        });
      }

      foodsRef.current.forEach((food) => {
        fGrp.add(buildFoodSourceMesh(food));
      });
    }

    const wGrp = waterGroupRef.current;
    if (wGrp) {
      while (wGrp.children.length > 0) {
        const child = wGrp.children[0];
        wGrp.remove(child);
        child.traverse((sub) => {
          if (sub instanceof THREE.Mesh) {
            sub.geometry.dispose();
            if (Array.isArray(sub.material)) {
              sub.material.forEach((m) => m.dispose());
            } else {
              sub.material.dispose();
            }
          }
        });
      }

      waterBowlsRef.current.forEach((bowl) => {
        wGrp.add(buildWaterBowlMesh(bowl));
      });
    }
  }, [foodsRef, obstacles, waterBowlsRef]);

  // Atajos de teclado [C] cámara y [Space] pausa
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        onTogglePause();
      } else if (e.key === 'c' || e.key === 'C') {
        onToggleCamera();
      } else if (e.key === 'r' || e.key === 'R') {
        onResetPose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onResetPose, onToggleCamera, onTogglePause]);

  const snap = snapshotRef.current;
  const smellGuiding =
    snap.f6 === 0 &&
    snap.f6_tacto === 0 &&
    snap.f6_brecha === 0 &&
    (snap.disparos_olfato_izq > 0 || snap.disparos_olfato_der > 0);
  const accionTag =
    snap.estomago_masa <= 0
      ? 'LETARGO (SIN ENERGÍA)'
      : poseRef.current.cornerScanActive
        ? 'CABEZA: BARRIDO ESQUINA (PATAS QUIETAS)'
        : snap.hambre_gate === 0 && snap.sed_gate === 0 && inShadow
          ? 'REFUGIO SOMBRA (REPOSO)'
          : snap.hambre_gate === 0 && snap.sed_gate === 0
            ? 'SACIADO -> BUSCA SOMBRA'
            : snap.f6_tacto > 0
              ? 'TACTO_BUMPER (RETRO+ROTAR)'
              : snap.f6_brecha > 0
                ? `BRECHA < ${bodyBitCols}b (ROTAR)`
                : snap.accion === ACCION_FRENAR_ESQUIVAR
                  ? 'FRENAR_ESQUIVAR (F6)'
                  : snap.accion === ACCION_GIRO_IZQ
                    ? smellGuiding
                      ? snap.sed_gate === 1 && snap.hambre_gate === 0
                        ? 'SELLO→IZQ (AGUA)'
                        : 'NÚCLEO→IZQ (COMIDA)'
                      : 'GIRO_IZQ (C6>C3)'
                    : snap.accion === ACCION_GIRO_DER
                      ? smellGuiding
                        ? snap.sed_gate === 1 && snap.hambre_gate === 0
                          ? 'SELLO→DER (AGUA)'
                          : 'NÚCLEO→DER (COMIDA)'
                        : 'GIRO_DER (C3>C6)'
                      : snap.sed_gate === 1 && snap.hambre_gate === 0
                        ? 'EXPLORA (SED)'
                        : 'EXPLORA (HAMBRE)';

  return (
    <div className="relative w-full h-[540px] lg:h-full lg:min-h-[640px] rounded-xl overflow-hidden border border-slate-800 bg-[#070A12]">
      {/* Canvas 3D Principal */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Overlay HUD Monospace Superior limpio estilo dotFly */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 px-3.5 py-2.5 bg-gradient-to-b from-slate-950/90 via-slate-950/60 to-transparent font-mono text-[11px] leading-snug text-slate-200 tabular-nums space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span className="text-cyan-300 font-bold">
              LUCT · 1.188 celdas + 6×9B patas
            </span>
            <span className="text-slate-400">
              paso <strong className="text-white">{pasoActual}</strong>
            </span>
            <span className="text-slate-400">
              Δ <strong className={deltaMasa === 0 ? 'text-emerald-400' : 'text-rose-400'}>{deltaMasa}</strong>
            </span>
            <span className={inShadow ? 'text-cyan-300 font-semibold' : 'text-amber-200'}>
              {inShadow ? 'SOMBRA' : 'LUZ'} ({dorsalLux})
            </span>
            {roomLightRef?.current && (
              <span className="text-amber-300/90">
                sol {Math.round(roomLightRef.current.azimuthDeg)}°/{Math.round(roomLightRef.current.elevationDeg)}°
                {roomLightRef.current.spotActive ? ' +FOCO' : ''}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-amber-200 font-semibold">{accionTag}</span>
            {collisionFlash && (
              <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                COLISIÓN {hitLabel ? `(${hitLabel})` : ''}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-slate-300">
          <button
            type="button"
            onClick={onTogglePause}
            className="pointer-events-auto hover:text-cyan-300 cursor-pointer underline decoration-slate-600"
          >
            [Space] {isRunning ? 'corriendo' : 'pausado'}
          </button>
          <button
            type="button"
            onClick={onToggleCamera}
            className="pointer-events-auto hover:text-cyan-300 cursor-pointer underline decoration-slate-600"
          >
            [C] {getCameraModeLabel(cameraMode)}
          </button>
          <button
            type="button"
            onClick={onToggleCollisions}
            className="pointer-events-auto hover:text-cyan-300 cursor-pointer underline decoration-slate-600"
          >
            colisiones: {colisionesActivas ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={onToggleOdorFloor}
            className="pointer-events-auto hover:text-cyan-300 cursor-pointer underline decoration-slate-600"
          >
            huella 3D: {showOdorFloor ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={onToggleBlockEditor}
            className={`pointer-events-auto cursor-pointer underline decoration-slate-600 ${
              blockEditorEnabled ? 'text-amber-300 font-bold' : 'hover:text-cyan-300'
            }`}
          >
            editor bloques: {blockEditorEnabled ? 'ON' : 'OFF'}
          </button>
          {onChangePlacementMode && (
            <>
              <button
                type="button"
                onClick={() =>
                  onChangePlacementMode(placementMode === 'COMIDA' ? 'NINGUNO' : 'COMIDA')
                }
                className={`pointer-events-auto cursor-pointer underline decoration-slate-600 ${
                  placementMode === 'COMIDA' ? 'text-emerald-300 font-bold' : 'hover:text-emerald-300'
                }`}
                title="Haz clic sobre el piso o la plataforma aérea para mover la comida en vivo sin reiniciar"
              >
                mover comida: {placementMode === 'COMIDA' ? 'CLIC 3D' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onChangePlacementMode(placementMode === 'AGUA' ? 'NINGUNO' : 'AGUA')
                }
                className={`pointer-events-auto cursor-pointer underline decoration-slate-600 ${
                  placementMode === 'AGUA' ? 'text-sky-300 font-bold' : 'hover:text-sky-300'
                }`}
                title="Haz clic sobre el piso para mover el pocillo de agua en vivo sin reiniciar"
              >
                mover agua: {placementMode === 'AGUA' ? 'CLIC 3D' : 'OFF'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onResetPose}
            className="pointer-events-auto hover:text-cyan-300 cursor-pointer underline decoration-slate-600"
          >
            [R] reiniciar
          </button>
          <span className="text-slate-400">
            · {activeLabel} · motor{' '}
            <strong className={motorActivo ? 'text-emerald-400' : 'text-rose-400'}>
              {motorActivo ? 'ON' : 'OFF'}
            </strong>
          </span>
        </div>

        {placementMode !== 'NINGUNO' && (
          <div className="text-[10px] text-emerald-300 font-semibold">
            Reubicar {placementMode === 'COMIDA' ? 'COMIDA (piso o plataforma)' : 'POCILLO DE AGUA (piso)'}: haz clic directo en el visor 3D sin reiniciar
          </div>
        )}
        {blockEditorEnabled && placementMode === 'NINGUNO' && (
          <div className="text-[10px] text-amber-300 font-semibold">
            Editor activo: clic en el suelo agrega bloque · clic sobre un bloque lo elimina
          </div>
        )}
        {cameraMode === 'spectator' && (
          <div className="text-[10px] text-cyan-300">
            Espectador libre: W/A/S/D mover · Q/E altura · arrastrar ratón para rotar vista
          </div>
        )}
      </div>

      {/* Guía discreta inferior izquierda para visitantes */}
      <div className="pointer-events-none hidden sm:block absolute bottom-3 left-3 px-2.5 py-1.5 rounded-lg border border-slate-800/90 bg-[#070A12]/80 font-mono text-[10px] text-slate-400">
        Prueba: «Iluminar refugio» fuerza migración · «Hambre/Sed» activa núcleos 5×3 · «Editor» edita paredes
      </div>

      {/* Mini-mapa Isométrico Inferior Derecho estilo dotFly */}
      <div className="pointer-events-none absolute bottom-3 right-3 w-[220px] rounded-lg border border-slate-700/90 bg-[#070A12]/90 overflow-hidden shadow-lg">
        <div className="px-2 py-1 border-b border-slate-800 font-mono text-[9.5px] text-slate-300 flex items-center justify-between">
          <span>recinto isométrico · luz + ruta</span>
        </div>
        <canvas
          ref={miniCanvasRef}
          width={220}
          height={150}
          className="block w-[220px] h-[150px]"
        />
        <div className="px-2 py-1 border-t border-slate-800 font-mono text-[9.5px] text-slate-400 flex items-center justify-between tabular-nums">
          <span>
            x={poseRef.current.x.toFixed(1)} z={poseRef.current.z.toFixed(1)}
          </span>
          <span>
            L:{bitsL}b R:{bitsR}b
          </span>
        </div>
      </div>
    </div>
  );
};
