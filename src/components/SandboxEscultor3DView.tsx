/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Save, FolderOpen, Sparkles, Trash2 } from 'lucide-react';
import {
  downloadLuctCoordinateFile,
  readLuctCoordinateFile,
} from '../utils/luctCoordinateFileStorage';
import {
  getStoredStageActors,
  StageActor,
  NestedInvariantVoxel,
  getStoredInvariantVoxels,
  saveInvariantVoxels,
  clearInvariantGameCreations,
  worldCoordToDoomGrid,
  doomGridToWorldCoord,
  hexToRgbNorm,
  buildInvariantSphereSubNodes,
} from '../kernel/stage_store';
import { evaluateSandboxBoneOffsetO1 } from '../kernel/luct_mother_cell_engine';

export interface SandboxEscultor3DViewProps {
  onNavigateToPhoto3D?: () => void;
  onNavigateToStage?: () => void;
  onNavigateToOrigami56?: () => void;
}

// ============================================================================
// 03c. SANDBOX EN MODO HOLOGRÁFICO PURO · PÍXELES REALES DE CADA FIGURA
// + PLATAFORMAS SOBRE HOLOGRAMAS Y ESTRUCTURAS + FOTOGRAMAS 504 EN VIVO
// + SIN TEXTURAS 4K PESADAS NI CONTROLES DE ALIMENTO FUERA DE CONTEXTO
// ============================================================================

type GameToolMode = 'antenna_charge_shot' | 'magnet_color_selector' | 'gota_direct' | 'erase_cell';

type FireCadenceMode = 'glock_burst' | 'megaman_autoburst' | 'megaman_charge';

/** Modos visuales ultraligeros de alta velocidad (Modo Holográfico Real por defecto) */
type ModularTextureStyle =
  | 'holografico_real'
  | 'solido_puro'
  | 'cartoon_cel'
  | 'pixel_bloque'
  | 'neon_anillo';

interface StoppedAntennaCluster {
  id: string;
  parentCellId: string;
  x: number;
  y: number;
  z: number;
  localX: number;
  localY: number;
  localZ: number;
  boneIdx: number;
  chargeTier: number;
  pixelCount: number;
  colorHex: string;
  subNodes: { dx: number; dy: number; dz: number }[];
  cam1Face: string;
  cam2Face: string;
}

interface MathPoint3D {
  x: number;
  y: number;
  z: number;
  colorHex: string;
  boneIdx: number;
}

interface MathBone3D {
  id: number;
  name: string;
  restX: number;
  restY: number;
  restZ: number;
}

interface MagnetParticle {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  poleAngleRad: number;
  polaritySign: 1 | -1;
}

interface PhotogramWaypointGrid {
  label: string;
  gridX: number;
  gridY: number;
  baseZ: number;
}

interface CartoonHabitatActor {
  id: string;
  name: string;
  roleLabel: string;
  kind:
    | 'medusa_abisal'
    | 'auto_cyber'
    | 'arbol_profundidad'
    | 'escarabajo_solar'
    | 'custom_hoja03';
  color: string;
  secondaryColor: string;
  imageSrc?: string;
  extrusionFactor?: number;
  dualShellOffset?: number;
  x: number;
  y: number;
  zOffset: number;
  angle: number;
  pitch: number;
  magnet: MagnetParticle;
  basePoints: MathPoint3D[];
  bones: MathBone3D[];
  spatialKeyframes: PhotogramWaypointGrid[];
}

interface DualCameraLockedPoint {
  kind: 'grid_cell' | 'actor' | 'antenna_cluster';
  exactX: number;
  exactY: number;
  exactZ: number;
  colorHex: string;
  actorId?: string;
  boneIdx?: number;
  clusterId?: string;
  cam1Face: string;
  cam2Face: string;
  label: string;
}

interface FlyingPelletObject {
  id: number;
  mode: 'antenna_charge_shot' | 'magnet_color_selector';
  emitterX: number;
  emitterY: number;
  emitterZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  lockedTarget: DualCameraLockedPoint;
  chargeTier: number;
  pixelCount: number;
  subNodes: { dx: number; dy: number; dz: number }[];
  colorHex: string;
  distanceTraveled: number;
  maxDistanceToStop: number;
}

interface ProjectedCartoonCell {
  depth: number;
  screenX: number;
  screenY: number;
  sizePx: number;
  colorHex: string;
  shape: 'hologram_pixel' | 'cartoon_sphere' | 'floor_tile' | 'magnet_particle';
  isCrosshairTarget: boolean;
  magnetPoleSign?: 1 | -1;
  hitData?: {
    kind: 'grid_cell' | 'actor' | 'antenna_cluster';
    worldX: number;
    worldY: number;
    worldZ: number;
    colorHex: string;
    actorId?: string;
    boneIdx?: number;
    clusterId?: string;
    label: string;
  };
}

const MAP_SIZE = 28;

const CARTOON_PALETTE = [
  { name: 'Cian Holograma', hex: '#22d3ee' },
  { name: 'Verde Esmeralda', hex: '#34d399' },
  { name: 'Amarillo Sol', hex: '#facc15' },
  { name: 'Rosa Coral', hex: '#fb7185' },
  { name: 'Violeta Puro', hex: '#c084fc' },
  { name: 'Naranja Vivo', hex: '#fb923c' },
  { name: 'Azul Eléctrico', hex: '#38bdf8' },
  { name: 'Blanco Puro', hex: '#f8fafc' },
  { name: 'Rojo Carmesí', hex: '#ef4444' },
  { name: 'Lima Ácido', hex: '#a3e635' },
];

const TEXTURE_STYLES: { id: ModularTextureStyle; label: string; icon: string; desc: string }[] = [
  {
    id: 'holografico_real',
    label: 'Píxel Holográfico Real',
    icon: '✨',
    desc: 'Píxeles reales de cada figura (60 FPS puros sin sobrecarga)',
  },
  {
    id: 'solido_puro',
    label: 'Esfera Sólida Mate',
    icon: '🟣',
    desc: 'Esferas modulares de color sólido plano',
  },
  {
    id: 'cartoon_cel',
    label: 'Cartoon Cel-Shade',
    icon: '🎨',
    desc: 'Borde entintado + doble tono sólido',
  },
  {
    id: 'pixel_bloque',
    label: 'Cubo Vóxel Sólido',
    icon: '🧱',
    desc: 'Bloque cúbico con bisel superior',
  },
  {
    id: 'neon_anillo',
    label: 'Anillo Sólido Neón',
    icon: '💠',
    desc: 'Núcleo oscuro con corona luminosa',
  },
];

function shadeHexColor(hex: string, factor: number): string {
  const safeHex = typeof hex === 'string' && hex.length > 0 ? hex : '#22d3ee';
  const clean = safeHex.replace('#', '');
  const parsed = parseInt(clean.length === 6 ? clean : '22d3ee', 16);
  const num = Number.isFinite(parsed) ? parsed : 0x22d3ee;
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((num & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

function rgbToHexFast(r: number, g: number, b: number): string {
  const toH = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

function buildDefaultFloorGrid(): string[][] {
  const floorColors: string[][] = [];
  for (let y = 0; y < MAP_SIZE; y++) {
    const row: string[] = [];
    for (let x = 0; x < MAP_SIZE; x++) {
      const isBorder = x === 0 || y === 0 || x === MAP_SIZE - 1 || y === MAP_SIZE - 1;
      const checker = (x + y) % 2 === 0;
      row.push(isBorder ? '#334155' : checker ? '#1e293b' : '#0f172a');
    }
    floorColors.push(row);
  }
  return floorColors;
}

function computeDualCameraFaces(
  playerX: number,
  playerY: number,
  playerPitch: number,
  targetX: number,
  targetY: number,
  targetZ: number,
  magnetAngleRad: number
): { cam1Face: string; cam2Face: string } {
  const dx = playerX - targetX;
  const dy = playerY - targetY;
  const dist = Math.max(0.001, Math.hypot(dx, dy));
  const nx = dx / dist;
  const ny = dy / dist;

  const mx = Math.cos(magnetAngleRad);
  const my = Math.sin(magnetAngleRad);
  const dot = nx * mx + ny * my;
  const cross = mx * ny - my * nx;

  let cam1Face = 'Cara Frontal (Norte)';
  if (Math.abs(dot) >= Math.abs(cross)) {
    cam1Face = dot >= 0 ? 'Cara Frontal (Norte)' : 'Cara Posterior (Sur)';
  } else {
    cam1Face = cross >= 0 ? 'Cara Lateral Derecha (Este)' : 'Cara Lateral Izquierda (Oeste)';
  }

  let cam2Face = 'Cara Superior (Cenit +Z)';
  if (targetZ <= 0.1) {
    cam2Face = 'Plano Base de Grilla (Z=0)';
  } else if (playerPitch > 0.22) {
    cam2Face = 'Cara Inferior (Contrapicado -Z)';
  } else if (Math.abs(nx) > Math.abs(ny)) {
    cam2Face = nx > 0 ? 'Borde Superior-Este (+Z/+X)' : 'Borde Superior-Oeste (+Z/-X)';
  } else {
    cam2Face = ny > 0 ? 'Borde Superior-Sur (+Z/+Y)' : 'Borde Superior-Norte (+Z/-Y)';
  }

  return { cam1Face, cam2Face };
}

function interpolateActorPhotogramOnGrid(
  keyframes: PhotogramWaypointGrid[],
  step504: number
): { gridX: number; gridY: number; baseZ: number; keyframeLabel: string } {
  if (!keyframes || keyframes.length === 0) {
    return { gridX: 14, gridY: 14, baseZ: 1.05, keyframeLabel: 'K1' };
  }
  const n = keyframes.length;
  const normalized = (((step504 % 504) + 504) % 504) / 504;
  const floatIdx = normalized * n;
  const i0 = Math.floor(floatIdx) % n;
  const i1 = (i0 + 1) % n;
  const frac = floatIdx - Math.floor(floatIdx);
  const smooth = 0.5 - 0.5 * Math.cos(frac * Math.PI);

  const k0 = keyframes[i0];
  const k1 = keyframes[i1];
  return {
    gridX: k0.gridX + (k1.gridX - k0.gridX) * smooth,
    gridY: k0.gridY + (k1.gridY - k0.gridY) * smooth,
    baseZ: k0.baseZ + (k1.baseZ - k0.baseZ) * smooth,
    keyframeLabel: k0.label,
  };
}

function computeBonePhotogramOffset(
  kind: CartoonHabitatActor['kind'],
  boneIdx: number,
  ptX: number,
  ptY: number,
  _ptZ: number,
  step504: number
): { dx: number; dy: number; dz: number } {
  return evaluateSandboxBoneOffsetO1(kind, boneIdx, ptX, ptY, step504);
}

/**
 * Renderizador Ultraligero de Píxeles Holográficos Reales y Pelotitas (Sin clips pesados para 60 FPS)
 */
function drawModularCellWithTexture(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  colorHex: string,
  shape: ProjectedCartoonCell['shape'],
  textureStyle: ModularTextureStyle,
  isCrosshairTarget: boolean
) {
  const s = Math.max(2, Math.round(size));
  const half = s / 2;
  const x0 = Math.round(cx - half);
  const y0 = Math.round(cy - half);

  if (shape === 'floor_tile') {
    const tileW = Math.max(4, Math.round(s * 0.95));
    const tileH = Math.max(2, Math.round(s * 0.42));
    const tx = Math.round(cx - tileW / 2);
    const ty = Math.round(cy - tileH / 2);

    ctx.fillStyle = isCrosshairTarget ? shadeHexColor(colorHex, 1.35) : colorHex;
    ctx.fillRect(tx, ty, tileW, tileH);

    if (isCrosshairTarget) {
      ctx.strokeStyle = '#00ff44';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx - 1, ty - 1, tileW + 2, tileH + 2);
    }
    return;
  }

  // MODO 1 (POR DEFECTO): PÍXEL HOLOGRÁFICO REAL (Ultraligero y nítido: muestra la forma y color real de cada figura)
  if (textureStyle === 'holografico_real') {
    ctx.fillStyle = colorHex;
    ctx.fillRect(x0, y0, s, s);
    if (s >= 5) {
      const inner = Math.max(2, Math.round(s * 0.45));
      ctx.fillStyle = shadeHexColor(colorHex, 1.32);
      ctx.fillRect(Math.round(cx - inner / 2), Math.round(cy - inner / 2), inner, inner);
    }
    if (isCrosshairTarget) {
      ctx.strokeStyle = '#00ff44';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x0 - 1, y0 - 1, s + 2, s + 2);
    }
    return;
  }

  if (textureStyle === 'solido_puro') {
    ctx.beginPath();
    ctx.arc(cx, cy, half, 0, Math.PI * 2);
    ctx.fillStyle = colorHex;
    ctx.fill();
    if (isCrosshairTarget) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#00ff44';
      ctx.stroke();
    }
    return;
  }

  if (textureStyle === 'pixel_bloque') {
    const topBevel = Math.max(1, Math.round(s * 0.25));
    ctx.fillStyle = colorHex;
    ctx.fillRect(x0, y0 + topBevel, s, s - topBevel);
    ctx.fillStyle = shadeHexColor(colorHex, 1.25);
    ctx.fillRect(x0, y0, s, topBevel);
    if (isCrosshairTarget) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#00ff44';
      ctx.strokeRect(x0, y0, s, s);
    }
    return;
  }

  if (textureStyle === 'neon_anillo') {
    ctx.strokeStyle = isCrosshairTarget ? '#00ff44' : colorHex;
    ctx.lineWidth = Math.max(1.5, s * 0.28);
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1.5, half * 0.8), 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  // CARTOON CEL-SHADE
  ctx.beginPath();
  ctx.arc(cx, cy, half, 0, Math.PI * 2);
  ctx.fillStyle = colorHex;
  ctx.fill();
  ctx.lineWidth = isCrosshairTarget ? 2 : 1;
  ctx.strokeStyle = isCrosshairTarget ? '#00ff44' : '#090d16';
  ctx.stroke();
}

function drawCS16CenterCrosshair(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  recoilSpread: number,
  hasTargetUnderCrosshair: boolean,
  isCharging: boolean,
  chargeTier: number,
  activeColorHex: string,
  textureStyle: ModularTextureStyle
) {
  const gap = Math.round(5 + recoilSpread * 6 + (isCharging ? chargeTier * 2 : 0));
  const lineLen = 9;
  const mainColor = isCharging
    ? '#facc15'
    : hasTargetUnderCrosshair
    ? '#00ff44'
    : '#33ff66';

  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(centerX - gap - lineLen, centerY);
  ctx.lineTo(centerX - gap, centerY);
  ctx.moveTo(centerX + gap, centerY);
  ctx.lineTo(centerX + gap + lineLen, centerY);
  ctx.moveTo(centerX, centerY - gap - lineLen);
  ctx.lineTo(centerX, centerY - gap);
  ctx.moveTo(centerX, centerY + gap);
  ctx.lineTo(centerX, centerY + gap + lineLen);
  ctx.stroke();

  ctx.strokeStyle = mainColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(centerX - gap - lineLen, centerY);
  ctx.lineTo(centerX - gap, centerY);
  ctx.moveTo(centerX + gap, centerY);
  ctx.lineTo(centerX + gap + lineLen, centerY);
  ctx.moveTo(centerX, centerY - gap - lineLen);
  ctx.lineTo(centerX, centerY - gap);
  ctx.moveTo(centerX, centerY + gap);
  ctx.lineTo(centerX, centerY + gap + lineLen);
  ctx.stroke();

  if (isCharging && chargeTier > 1) {
    const ringCount = chargeTier * 4;
    const rad = gap + 12;
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2;
      const px = centerX + Math.cos(a) * rad;
      const py = centerY + Math.sin(a) * rad;
      drawModularCellWithTexture(
        ctx,
        px,
        py,
        5 + chargeTier,
        activeColorHex,
        'hologram_pixel',
        textureStyle,
        false
      );
    }
  }

  ctx.fillStyle = activeColorHex;
  ctx.fillRect(centerX - 2, centerY - 2, 4, 4);
  ctx.restore();
}

/**
 * Construye la nube de píxeles holográficos reales para cada figura del escenario.
 */
function buildDetailedCartoonActorArray(
  kind: CartoonHabitatActor['kind'],
  primaryHex: string,
  secondaryHex: string
): { points: MathPoint3D[]; bones: MathBone3D[] } {
  const points: MathPoint3D[] = [];
  const bones: MathBone3D[] = [];

  if (kind === 'medusa_abisal' || kind === 'custom_hoja03') {
    bones.push(
      { id: 0, name: 'Corona Ápice', restX: 0, restY: 0.75, restZ: 0 },
      { id: 1, name: 'Campana Media', restX: 0, restY: 0.38, restZ: 0 },
      { id: 2, name: 'Borde Umbrela Izq.', restX: -0.45, restY: 0.16, restZ: 0 },
      { id: 3, name: 'Borde Umbrela Der.', restX: 0.45, restY: 0.16, restZ: 0 },
      { id: 4, name: 'Tentáculo Axial', restX: 0, restY: -0.35, restZ: 0 },
      { id: 5, name: 'Tentáculo Izq.', restX: -0.32, restY: -0.48, restZ: 0 },
      { id: 6, name: 'Tentáculo Der.', restX: 0.32, restY: -0.48, restZ: 0 }
    );

    for (let ring = 0; ring <= 8; ring++) {
      const u = ring / 8;
      const lat = u * (Math.PI * 0.52);
      const rad = ring === 0 ? 0.08 : Math.sin(lat) * 0.6;
      const y = 0.15 + Math.cos(lat) * 0.6;
      const count = ring === 0 ? 10 : ring <= 3 ? 18 : 26;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + ring * 0.08;
        const px = Math.cos(ang) * rad;
        const pz = Math.sin(ang) * rad;
        const isAccent = i % 3 === 0 || ring === 0 || ring === 8;
        points.push({
          x: px,
          y,
          z: pz,
          colorHex: isAccent ? secondaryHex : primaryHex,
          boneIdx: ring <= 1 ? 0 : px < -0.18 ? 2 : px > 0.18 ? 3 : 1,
        });
      }
    }

    for (let t = 0; t < 10; t++) {
      const baseAng = (t / 10) * Math.PI * 2;
      const r = t % 2 === 0 ? 0.35 : 0.2;
      for (let s = 1; s <= 12; s++) {
        const v = s / 12;
        const px = Math.cos(baseAng + v * 0.85) * (r * (1 - v * 0.2));
        const pz = Math.sin(baseAng + v * 0.85) * (r * (1 - v * 0.2));
        const py = 0.12 - v * 0.94;
        points.push({
          x: px,
          y: py,
          z: pz,
          colorHex: s % 2 === 0 ? primaryHex : secondaryHex,
          boneIdx: px < -0.12 ? 5 : px > 0.12 ? 6 : 4,
        });
      }
    }
  } else if (kind === 'arbol_profundidad') {
    bones.push(
      { id: 0, name: 'Raíces y Base', restX: 0, restY: -0.6, restZ: 0 },
      { id: 1, name: 'Tronco Central', restX: 0, restY: -0.05, restZ: 0 },
      { id: 2, name: 'Ramas Laterales', restX: 0, restY: 0.45, restZ: 0 },
      { id: 3, name: 'Copa Bioluminiscente', restX: 0, restY: 0.9, restZ: 0 }
    );

    for (let h = 0; h < 14; h++) {
      const u = h / 13;
      const y = -0.68 + u * 1.02;
      const r = h < 3 ? 0.24 - h * 0.04 : 0.12;
      const cCount = h < 3 ? 10 : 7;
      for (let c = 0; c < cCount; c++) {
        const ang = (c / cCount) * Math.PI * 2 + u * 0.5;
        points.push({
          x: Math.cos(ang) * r,
          y,
          z: Math.sin(ang) * r,
          colorHex: '#d97706',
          boneIdx: u < 0.4 ? 0 : 1,
        });
      }
    }

    const clusters = [
      { cx: 0, cy: 0.88, cz: 0, rad: 0.38, b: 3 },
      { cx: -0.38, cy: 0.48, cz: 0.15, rad: 0.3, b: 2 },
      { cx: 0.38, cy: 0.48, cz: -0.15, rad: 0.3, b: 2 },
      { cx: 0.12, cy: 0.55, cz: 0.36, rad: 0.28, b: 2 },
      { cx: -0.12, cy: 0.55, cz: -0.36, rad: 0.28, b: 2 },
    ];
    clusters.forEach((cl, cIdx) => {
      for (let i = 0; i < 26; i++) {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / 26);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        points.push({
          x: cl.cx + Math.sin(phi) * Math.cos(theta) * cl.rad,
          y: cl.cy + Math.cos(phi) * cl.rad * 0.8,
          z: cl.cz + Math.sin(phi) * Math.sin(theta) * cl.rad,
          colorHex: (i + cIdx) % 3 === 0 ? secondaryHex : primaryHex,
          boneIdx: cl.b,
        });
      }
    });
  } else if (kind === 'auto_cyber') {
    bones.push(
      { id: 0, name: 'Chasis Deportivo', restX: 0, restY: -0.22, restZ: 0 },
      { id: 1, name: 'Cabina Cristal', restX: 0, restY: 0.08, restZ: 0 },
      { id: 2, name: 'Tren de Ruedas', restX: 0, restY: -0.45, restZ: 0 }
    );
    for (let ix = -6; ix <= 6; ix++) {
      for (let iz = -4; iz <= 4; iz++) {
        const x = ix * 0.11;
        const z = iz * 0.1;
        const isEdge = Math.abs(ix) === 6 || Math.abs(iz) === 4;
        points.push({
          x,
          y: -0.24,
          z,
          colorHex: isEdge ? '#facc15' : primaryHex,
          boneIdx: 0,
        });
      }
    }
    for (let ix = -3; ix <= 3; ix++) {
      for (let iz = -2; iz <= 2; iz++) {
        points.push({
          x: ix * 0.11,
          y: 0.02 + (3 - Math.abs(ix)) * 0.05,
          z: iz * 0.11,
          colorHex: secondaryHex,
          boneIdx: 1,
        });
      }
    }
    [-0.45, 0.45].forEach((wx) => {
      [-0.38, 0.38].forEach((wz) => {
        for (let a = 0; a < 12; a++) {
          const ang = (a / 12) * Math.PI * 2;
          points.push({
            x: wx + Math.cos(ang) * 0.15,
            y: -0.42 + Math.sin(ang) * 0.15,
            z: wz,
            colorHex: a % 2 === 0 ? '#f8fafc' : '#38bdf8',
            boneIdx: 2,
          });
        }
      });
    });
  } else {
    bones.push(
      { id: 0, name: 'Caparazón Solar', restX: 0, restY: 0, restZ: 0 },
      { id: 1, name: 'Ala Izquierda', restX: -0.48, restY: 0.18, restZ: 0 },
      { id: 2, name: 'Ala Derecha', restX: 0.48, restY: 0.18, restZ: 0 }
    );
    for (let ix = -4; ix <= 4; ix++) {
      for (let iz = -5; iz <= 5; iz++) {
        const x = ix * 0.085;
        const z = iz * 0.085;
        if (Math.hypot(x, z * 0.8) <= 0.38) {
          points.push({
            x,
            y: Math.cos(x * 3) * 0.16,
            z,
            colorHex: Math.abs(ix) === 0 ? '#fb7185' : primaryHex,
            boneIdx: 0,
          });
        }
      }
    }
    [-1, 1].forEach((dir) => {
      for (let u = 1; u <= 6; u++) {
        for (let v = -2; v <= 2; v++) {
          points.push({
            x: dir * (0.18 + u * 0.095),
            y: 0.12 + Math.sin((u / 6) * Math.PI) * 0.15,
            z: v * 0.075,
            colorHex: secondaryHex,
            boneIdx: dir < 0 ? 1 : 2,
          });
        }
      }
    });
  }

  return { points, bones };
}

/**
 * Extrae asíncronamente los Píxeles Reales de cualquier figura creada en 03. Estudio Holográfico
 * o en 03e. Origami 56×56 (a partir de su imageSrc) aplicando el replegado Origami de 4 cuadrantes.
 */
function extractRealHologramPixelsFromImage(
  imageSrc: string,
  extrusionFactor = 0.42,
  convergence = 0.75,
  onReady: (pts: MathPoint3D[]) => void
) {
  if (!imageSrc || typeof window === 'undefined') return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const res = 36; // 36×36 = 1,296 píxeles reales por figura en el juego a 60 FPS
    const off = document.createElement('canvas');
    off.width = res;
    off.height = res;
    const ctx = off.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(img, 0, 0, res, res);
    const data = ctx.getImageData(0, 0, res, res).data;
    const pts: MathPoint3D[] = [];
    const half = (res - 1) / 2;

    for (let gy = 0; gy < res; gy++) {
      for (let gx = 0; gx < res; gx++) {
        const idx = (gy * res + gx) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const a = data[idx + 3];
        const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

        if (a < 32 || luma < 0.06) continue;

        const normX = (gx - half) / half; // -1..+1
        const normY = (half - gy) / half; // +1..-1

        // Pliegue Origami de 4 cuadrantes por la Cruz Central
        const diag = Math.hypot(normX, normY);
        const foldZ = diag * 0.28 * convergence + (luma - 0.3) * extrusionFactor;
        const hex = rgbToHexFast(r, g, b);
        const boneIdx = normY > 0.3 ? 0 : normX < -0.25 ? 2 : normX > 0.25 ? 3 : 1;

        pts.push({
          x: normX * 0.68,
          y: normY * 0.68,
          z: foldZ,
          colorHex: hex,
          boneIdx,
        });
      }
    }

    if (pts.length > 20) {
      onReady(pts);
    }
  };
  img.src = imageSrc;
}

function buildActorSpatialKeyframesGrid(
  kind: CartoonHabitatActor['kind'],
  baseWx: number,
  baseWz: number
): PhotogramWaypointGrid[] {
  const toGrid = (wx: number, wz: number, baseZ: number, idx: number): PhotogramWaypointGrid => ({
    label: `K${idx + 1}`,
    gridX: Math.max(2.0, Math.min(MAP_SIZE - 2.0, worldCoordToDoomGrid(wx))),
    gridY: Math.max(2.0, Math.min(MAP_SIZE - 2.0, worldCoordToDoomGrid(wz))),
    baseZ,
  });

  if (kind === 'medusa_abisal') {
    const pts: [number, number, number][] = [
      [-2.2, 1.5, 1.25],
      [-1.3, 1.1, 1.65],
      [-0.2, 0.9, 1.35],
      [0.9, 1.2, 1.8],
      [1.8, 1.5, 1.4],
      [0.8, 1.7, 1.15],
      [-0.5, 1.6, 1.55],
      [-1.6, 1.5, 1.3],
    ];
    return pts.map((p, i) => toGrid(p[0], p[1], p[2], i));
  }

  if (kind === 'auto_cyber') {
    const pts: [number, number, number][] = [
      [-2.9, -1.2, 0.95],
      [-1.4, -1.0, 0.95],
      [0.1, -0.9, 0.95],
      [1.7, -1.0, 0.95],
      [2.8, -1.2, 0.95],
      [1.4, -1.4, 0.95],
      [-0.3, -1.4, 0.95],
      [-1.8, -1.3, 0.95],
    ];
    return pts.map((p, i) => toGrid(p[0], p[1], p[2], i));
  }

  if (kind === 'escarabajo_solar') {
    const pts: [number, number, number][] = [
      [2.5, 1.4, 1.55],
      [1.8, 0.3, 1.85],
      [0.7, -0.2, 1.6],
      [-0.4, 0.4, 1.9],
      [0.2, 1.5, 1.65],
      [1.3, 2.0, 1.85],
      [2.2, 1.9, 1.55],
      [2.6, 1.6, 1.7],
    ];
    return pts.map((p, i) => toGrid(p[0], p[1], p[2], i));
  }

  return Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return toGrid(baseWx + Math.cos(a) * 0.14, baseWz + Math.sin(a) * 0.14, 1.15, i);
  });
}

function createCartoonHabitatFromStage(
  storedActors: StageActor[],
  storedVoxels: NestedInvariantVoxel[]
): {
  floorColors: string[][];
  stoppedClusters: StoppedAntennaCluster[];
  actors: CartoonHabitatActor[];
  gridMotherMagnet: MagnetParticle;
} {
  const floorColors = buildDefaultFloorGrid();

  const stoppedClusters: StoppedAntennaCluster[] = storedVoxels.map((v) => ({
    id: v.id,
    parentCellId: v.targetActorId === 'world_grid' ? 'grid_cell' : v.targetActorId,
    x: v.gridX,
    y: v.gridY,
    z: Math.max(0.2, v.localY),
    localX: v.localX,
    localY: v.localY,
    localZ: v.localZ,
    boneIdx: v.boneIdx,
    chargeTier: v.chargeTier || 1,
    pixelCount: v.subNodes?.length || 1,
    colorHex: v.colorHex || '#22d3ee',
    subNodes: v.subNodes && v.subNodes.length > 0 ? v.subNodes : [{ dx: 0, dy: 0, dz: 0 }],
    cam1Face: 'Cara Frontal',
    cam2Face: 'Cara Superior',
  }));

  if (stoppedClusters.length === 0) {
    stoppedClusters.push({
      id: 'seed_antenna_node',
      parentCellId: 'grid_cell',
      x: 14.5,
      y: 11.5,
      z: 0.35,
      localX: 0,
      localY: 0.35,
      localZ: 0,
      boneIdx: 0,
      chargeTier: 2,
      pixelCount: 7,
      colorHex: '#22d3ee',
      subNodes: buildInvariantSphereSubNodes(2),
      cam1Face: 'Cara Frontal (Norte)',
      cam2Face: 'Plano Base de Grilla',
    });
  }

  const actorDefs: {
    id: string;
    name: string;
    roleLabel: string;
    kind: CartoonHabitatActor['kind'];
    color: string;
    secondaryColor: string;
    imageSrc?: string;
    extrusionFactor?: number;
    dualShellOffset?: number;
    wx: number;
    wz: number;
    poleAngleRad: number;
  }[] = [
    {
      id: 'actor_medusa_1',
      name: '01. Medusa Abisal (Mesa 03b)',
      roleLabel: 'Holograma en Fotogramas · Plataforma Flotante',
      kind: 'medusa_abisal',
      color: '#22d3ee',
      secondaryColor: '#e879f9',
      wx: -2.2,
      wz: 1.5,
      poleAngleRad: 0,
    },
    {
      id: 'actor_auto_2',
      name: '02. Auto Cyber-Modular (Mesa 03b)',
      roleLabel: 'Vehículo en Fotogramas · Súbete encima para viajar',
      kind: 'auto_cyber',
      color: '#fb923c',
      secondaryColor: '#38bdf8',
      wx: -2.9,
      wz: -1.2,
      poleAngleRad: Math.PI / 4,
    },
    {
      id: 'actor_arbol_cercano_3',
      name: '03. Árbol Bioluminiscente Cercano',
      roleLabel: 'Ancla Primer Plano · Plataforma Escalable',
      kind: 'arbol_profundidad',
      color: '#34d399',
      secondaryColor: '#10b981',
      wx: 0.0,
      wz: -2.6,
      poleAngleRad: Math.PI / 2,
    },
    {
      id: 'actor_arbol_lejano_4',
      name: '04. Árbol Bioluminiscente Fondo',
      roleLabel: 'Ancla de Profundidad · Plataforma Escalable',
      kind: 'arbol_profundidad',
      color: '#10b981',
      secondaryColor: '#facc15',
      wx: 3.1,
      wz: -2.5,
      poleAngleRad: -Math.PI / 2,
    },
    {
      id: 'actor_escarabajo_5',
      name: '05. Escarabajo Sagrado Solar',
      roleLabel: 'Vuelo Orbital por Fotogramas · Plataforma Aérea',
      kind: 'escarabajo_solar',
      color: '#facc15',
      secondaryColor: '#22d3ee',
      wx: 2.5,
      wz: 1.4,
      poleAngleRad: Math.PI,
    },
  ];

  storedActors.forEach((sa, idx) => {
    if (actorDefs.some((d) => d.id === sa.id)) return;
    actorDefs.push({
      id: sa.id,
      name: `★ ${sa.name}`,
      roleLabel: 'Holograma Replegado con Píxeles Reales',
      kind: 'custom_hoja03',
      color: sa.wireColor || '#22d3ee',
      secondaryColor: '#facc15',
      imageSrc: sa.imageSrc,
      extrusionFactor: sa.extrusionFactor ?? 0.42,
      dualShellOffset: sa.dualShellOffset ?? 0.75,
      wx: (idx % 3) * 1.5 - 1.5,
      wz: 0.1,
      poleAngleRad: 0,
    });
  });

  const actors: CartoonHabitatActor[] = actorDefs.map((def, idx) => {
    const { points, bones } = buildDetailedCartoonActorArray(
      def.kind,
      def.color,
      def.secondaryColor
    );
    const spatialKeyframes = buildActorSpatialKeyframesGrid(def.kind, def.wx, def.wz);
    return {
      id: def.id,
      name: def.name,
      roleLabel: def.roleLabel,
      kind: def.kind,
      color: def.color,
      secondaryColor: def.secondaryColor,
      imageSrc: def.imageSrc,
      extrusionFactor: def.extrusionFactor,
      dualShellOffset: def.dualShellOffset,
      x: worldCoordToDoomGrid(def.wx),
      y: worldCoordToDoomGrid(def.wz),
      zOffset: spatialKeyframes[0]?.baseZ ?? 1.05,
      angle: idx === 0 ? -Math.PI / 4 : 0,
      pitch: 0,
      magnet: {
        offsetX: Math.cos(def.poleAngleRad) * 0.55,
        offsetY: 0.45,
        offsetZ: Math.sin(def.poleAngleRad) * 0.55,
        poleAngleRad: def.poleAngleRad,
        polaritySign: 1,
      },
      basePoints: points,
      bones,
      spatialKeyframes,
    };
  });

  const gridMotherMagnet: MagnetParticle = {
    offsetX: 14.5,
    offsetY: 0.35,
    offsetZ: 14.5,
    poleAngleRad: -Math.PI / 2,
    polaritySign: 1,
  };

  return { floorColors, stoppedClusters, actors, gridMotherMagnet };
}

export const SandboxEscultor3DView: React.FC<SandboxEscultor3DViewProps> = ({
  onNavigateToPhoto3D,
  onNavigateToStage,
  onNavigateToOrigami56,
}) => {
  const fullscreenContainerRef = useRef<HTMLDivElement | null>(null);
  const cam1CanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cam2CanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [initialWorld] = useState(() =>
    createCartoonHabitatFromStage(getStoredStageActors(), getStoredInvariantVoxels())
  );
  const floorColorsRef = useRef<string[][]>(initialWorld.floorColors);
  const stoppedClustersRef = useRef<StoppedAntennaCluster[]>(initialWorld.stoppedClusters);
  const actorsRef = useRef<CartoonHabitatActor[]>(initialWorld.actors);
  const gridMotherMagnetRef = useRef<MagnetParticle>(initialWorld.gridMotherMagnet);

  const [habitedActorId, setHabitedActorId] = useState<string>(initialWorld.actors[0].id);
  const habitedActorIdRef = useRef<string>(initialWorld.actors[0].id);

  // Fotogramas en Movimiento (Célula 504: K1..K8 + Huesos en vivo dentro del juego)
  const [photogramsPlaying, setPhotogramsPlaying] = useState<boolean>(true);
  const photogramsPlayingRef = useRef<boolean>(true);
  const step504Ref = useRef<number>(0);
  const [currentKeyframeUI, setCurrentKeyframeUI] = useState<string>('K1');

  // Herramienta activa
  const [toolMode, setToolMode] = useState<GameToolMode>('antenna_charge_shot');
  const toolModeRef = useRef<GameToolMode>('antenna_charge_shot');

  // Cadencia de Disparo
  const [fireCadence, setFireCadence] = useState<FireCadenceMode>('glock_burst');
  const fireCadenceRef = useRef<FireCadenceMode>('glock_burst');

  const [glockBurstCount, setGlockBurstCount] = useState<1 | 2 | 3>(3);
  const glockBurstCountRef = useRef<1 | 2 | 3>(3);

  const [autoChargeEnabled, setAutoChargeEnabled] = useState<boolean>(false);
  const autoChargeEnabledRef = useRef<boolean>(false);
  const [autoChargePresetTier, setAutoChargePresetTier] = useState<number>(3);
  const autoChargePresetTierRef = useRef<number>(3);

  // Por defecto arranca en Modo Holográfico Real (píxeles reales de cada figura a 60 FPS)
  const [textureStyle, setTextureStyle] = useState<ModularTextureStyle>('holografico_real');
  const textureStyleRef = useRef<ModularTextureStyle>('holografico_real');

  // Física de Salto (Gravitón vertical), Soporte de Plataformas O(1) y Sprint (Correr)
  const playerJumpZRef = useRef<number>(0);
  const playerVelZRef = useRef<number>(0);
  const currentSupportZRef = useRef<number>(0);
  const [supportPlatformLabelUI, setSupportPlatformLabelUI] = useState<string>('Suelo Base (Z=0.0)');
  const [isJumpingUI, setIsJumpingUI] = useState<boolean>(false);
  const [isSprintingUI, setIsSprintingUI] = useState<boolean>(false);

  const isMouseDownRef = useRef<boolean>(false);
  const lastAutoBurstShotMsRef = useRef<number>(0);
  const burstQueueTimersRef = useRef<number[]>([]);

  const isChargingRef = useRef<boolean>(false);
  const chargeStartMsRef = useRef<number>(0);
  const currentChargeTierRef = useRef<number>(1);
  const [chargeTierUI, setChargeTierUI] = useState<number>(1);

  const dualLockedPointRef = useRef<DualCameraLockedPoint | null>(null);
  const [dualLockedUI, setDualLockedUI] = useState<{
    label: string;
    cam1Face: string;
    cam2Face: string;
    coords: string;
  }>({
    label: 'Célula Madre de Grilla',
    cam1Face: 'Cara Frontal (Norte)',
    cam2Face: 'Plano Base de Grilla (Z=0)',
    coords: '(14.5, 11.5, 0.4)',
  });

  const flyingPelletsRef = useRef<FlyingPelletObject[]>([]);

  const [selectedColor, setSelectedColor] = useState<string>(CARTOON_PALETTE[0].hex);
  const selectedColorRef = useRef<string>(CARTOON_PALETTE[0].hex);

  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const crosshairRecoilRef = useRef<number>(0);
  const keysPressedRef = useRef<Record<string, boolean>>({});

  const [statusBanner, setStatusBanner] = useState<string>(
    '✨ MODO HOLOGRÁFICO REAL ACTIVO: Píxeles reales de cada figura a 60 FPS + Plataformas escalables sobre hologramas.'
  );
  const [actorsListUI, setActorsListUI] = useState<CartoonHabitatActor[]>(initialWorld.actors);
  const [clustersCountUI, setClustersCountUI] = useState<number>(
    initialWorld.stoppedClusters.length
  );

  // Extraer píxeles reales de las fotos de los hologramas creados en 03. Estudio o 03e. Origami 56×56
  useEffect(() => {
    actorsRef.current.forEach((act) => {
      if (act.imageSrc) {
        extractRealHologramPixelsFromImage(
          act.imageSrc,
          act.extrusionFactor ?? 0.42,
          act.dualShellOffset ?? 0.75,
          (realPts) => {
            act.basePoints = realPts;
          }
        );
      }
    });
  }, []);

  useEffect(() => {
    habitedActorIdRef.current = habitedActorId;
  }, [habitedActorId]);

  useEffect(() => {
    photogramsPlayingRef.current = photogramsPlaying;
  }, [photogramsPlaying]);

  useEffect(() => {
    toolModeRef.current = toolMode;
  }, [toolMode]);

  useEffect(() => {
    fireCadenceRef.current = fireCadence;
  }, [fireCadence]);

  useEffect(() => {
    glockBurstCountRef.current = glockBurstCount;
  }, [glockBurstCount]);

  useEffect(() => {
    autoChargeEnabledRef.current = autoChargeEnabled;
  }, [autoChargeEnabled]);

  useEffect(() => {
    autoChargePresetTierRef.current = autoChargePresetTier;
  }, [autoChargePresetTier]);

  useEffect(() => {
    textureStyleRef.current = textureStyle;
  }, [textureStyle]);

  useEffect(() => {
    selectedColorRef.current = selectedColor;
  }, [selectedColor]);

  useEffect(() => {
    const onExternalVoxelSync = () => {
      const stored = getStoredInvariantVoxels();
      if (stored.length === 0) {
        stoppedClustersRef.current = [];
        floorColorsRef.current = buildDefaultFloorGrid();
        setClustersCountUI(0);
      }
    };
    window.addEventListener('luct_invariant_voxels_updated', onExternalVoxelSync);
    return () => window.removeEventListener('luct_invariant_voxels_updated', onExternalVoxelSync);
  }, []);

  useEffect(() => {
    return () => {
      burstQueueTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const syncClustersToInvariantStore = useCallback(() => {
    const voxels: NestedInvariantVoxel[] = stoppedClustersRef.current.map((c) => {
      const rgb = hexToRgbNorm(c.colorHex);
      return {
        id: c.id,
        targetActorId:
          c.parentCellId === 'world_grid' || c.parentCellId === 'grid_cell'
            ? 'world_grid'
            : c.parentCellId,
        boneIdx: c.boneIdx,
        localX: c.localX,
        localY: c.localY,
        localZ: c.localZ,
        gridX: c.x,
        gridY: c.y,
        worldX: doomGridToWorldCoord(c.x),
        worldY: -1.1 + c.z * 0.65,
        worldZ: doomGridToWorldCoord(c.y),
        chargeTier: c.chargeTier,
        pixelCount: c.pixelCount,
        maxPixels: c.pixelCount,
        colorHex: c.colorHex,
        r: rgb.r,
        g: rgb.g,
        b: rgb.b,
        subNodes: c.subNodes,
      };
    });
    saveInvariantVoxels(voxels);
    setClustersCountUI(stoppedClustersRef.current.length);
    setActorsListUI([...actorsRef.current]);
  }, []);

  const sandboxCoordinateFileInputRef = useRef<HTMLInputElement>(null);

  const handleExportSandboxCoordinateFile = useCallback(() => {
    downloadLuctCoordinateFile(
      'sandbox_coordenadas_invariantes',
      'sandbox3d',
      'Sandbox 3D Coordenadas Invariantes',
      {
        stoppedClusters: stoppedClustersRef.current,
        actorsCount: actorsRef.current.length,
      },
      {
        clustersCount: stoppedClustersRef.current.length,
      }
    );
    setStatusBanner('💾 COORDENADAS GUARDADAS: Archivo .luct descargado localmente a tu equipo.');
  }, []);

  const handleImportSandboxCoordinateFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const pkg = await readLuctCoordinateFile(file);
      if (pkg.coordinates?.stoppedClusters && Array.isArray(pkg.coordinates.stoppedClusters)) {
        stoppedClustersRef.current = pkg.coordinates.stoppedClusters;
        syncClustersToInvariantStore();
        setStatusBanner(`📂 COORDENADAS CARGADAS: ${pkg.coordinates.stoppedClusters.length} nodos importados desde ${file.name}.`);
      } else {
        setStatusBanner(`📂 Archivo "${file.name}" leído.`);
      }
    } catch (err: any) {
      setStatusBanner(`❌ Error al procesar archivo: ${err?.message || 'Formato no válido'}`);
    } finally {
      if (e.target) e.target.value = '';
    }
  }, [syncClustersToInvariantStore]);

  const handleResetGameCreations = useCallback(() => {
    clearInvariantGameCreations();
    stoppedClustersRef.current = [];
    flyingPelletsRef.current = [];
    floorColorsRef.current = buildDefaultFloorGrid();
    setClustersCountUI(0);
    setStatusBanner(
      '🧹 MAPA RESETEADO: Todas las pelotitas y pinturas creadas en el juego fueron limpiadas en 03b y 03c.'
    );
  }, []);

  const handleSpawnPlatformStaircase = useCallback(() => {
    const me =
      actorsRef.current.find((a) => a.id === habitedActorIdRef.current) || actorsRef.current[0];
    const dirX = Math.cos(me.angle);
    const dirY = Math.sin(me.angle);
    const newSteps: StoppedAntennaCluster[] = [];

    for (let step = 1; step <= 6; step++) {
      const dist = 1.6 + step * 1.05;
      const sx = Math.max(2.0, Math.min(MAP_SIZE - 2.0, me.x + dirX * dist));
      const sy = Math.max(2.0, Math.min(MAP_SIZE - 2.0, me.y + dirY * dist));
      const sz = step * 0.34;
      const col = CARTOON_PALETTE[(step - 1) % CARTOON_PALETTE.length].hex;
      newSteps.push({
        id: `stair_step_${Date.now()}_${step}`,
        parentCellId: 'grid_cell',
        x: sx,
        y: sy,
        z: sz,
        localX: 0,
        localY: sz,
        localZ: 0,
        boneIdx: 0,
        chargeTier: 3,
        pixelCount: 19,
        colorHex: col,
        subNodes: buildInvariantSphereSubNodes(3),
        cam1Face: 'Plataforma Escalón',
        cam2Face: 'Cara Superior (+Z)',
      });
    }

    stoppedClustersRef.current = [...stoppedClustersRef.current, ...newSteps];
    syncClustersToInvariantStore();
    setStatusBanner(
      '🪜 ESCALERA DE PLATAFORMAS CREADA: Camina o salta con [ESPACIO] hacia adelante para subir por los peldaños holográficos.'
    );
  }, [syncClustersToInvariantStore]);

  const getHabitedActor = useCallback((): CartoonHabitatActor => {
    return (
      actorsRef.current.find((a) => a.id === habitedActorIdRef.current) || actorsRef.current[0]
    );
  }, []);

  const toggleFullscreenMode = useCallback(() => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    if (next) {
      fullscreenContainerRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
  }, [isFullscreen]);

  const spawnPelletShot = useCallback(
    (tier: number, burstSpreadIndex = 0) => {
      const me = getHabitedActor();
      const eyeZ = 1.25 + playerJumpZRef.current;
      const subNodes = buildInvariantSphereSubNodes(tier);

      let target = dualLockedPointRef.current;
      if (!target) {
        const fallbackDist = 7.5;
        const tx = Math.max(
          1.5,
          Math.min(MAP_SIZE - 1.5, me.x + Math.cos(me.angle) * fallbackDist)
        );
        const ty = Math.max(
          1.5,
          Math.min(MAP_SIZE - 1.5, me.y + Math.sin(me.angle) * fallbackDist)
        );
        const tz = Math.max(0.2, eyeZ + Math.sin(me.pitch) * fallbackDist * 0.55);
        const faces = computeDualCameraFaces(
          me.x,
          me.y,
          me.pitch,
          tx,
          ty,
          tz,
          gridMotherMagnetRef.current.poleAngleRad
        );
        target = {
          kind: 'grid_cell',
          exactX: tx,
          exactY: ty,
          exactZ: tz,
          colorHex: selectedColorRef.current,
          cam1Face: faces.cam1Face,
          cam2Face: faces.cam2Face,
          label: `Grilla (${tx.toFixed(1)}, ${ty.toFixed(1)})`,
        };
      }

      const spreadOffset = burstSpreadIndex * 0.14;
      const sideX =
        -Math.sin(me.angle) * (burstSpreadIndex === 1 ? 0.08 : burstSpreadIndex === 2 ? -0.08 : 0);
      const sideY =
        Math.cos(me.angle) * (burstSpreadIndex === 1 ? 0.08 : burstSpreadIndex === 2 ? -0.08 : 0);

      const destX = target.exactX + sideX;
      const destY = target.exactY + sideY;
      const destZ = target.exactZ + spreadOffset;

      const dx = destX - me.x;
      const dy = destY - me.y;
      const dz = destZ - eyeZ;
      const totalDist = Math.max(0.3, Math.hypot(dx, dy, dz));
      const speed = 22.0;

      const clusterRadiusOffset = 0.18 + tier * 0.05;
      const stopDist = Math.max(0.28, totalDist - clusterRadiusOffset);

      crosshairRecoilRef.current = Math.min(1.4, crosshairRecoilRef.current + 0.45);

      const newPellet: FlyingPelletObject = {
        id: Date.now() + Math.random(),
        mode: 'antenna_charge_shot',
        emitterX: me.x,
        emitterY: me.y,
        emitterZ: eyeZ,
        x: me.x + (dx / totalDist) * 0.35,
        y: me.y + (dy / totalDist) * 0.35,
        z: eyeZ + (dz / totalDist) * 0.35,
        vx: (dx / totalDist) * speed,
        vy: (dy / totalDist) * speed,
        vz: (dz / totalDist) * speed,
        lockedTarget: {
          ...target,
          exactX: destX,
          exactY: destY,
          exactZ: destZ,
        },
        chargeTier: tier,
        pixelCount: subNodes.length,
        subNodes,
        colorHex: selectedColorRef.current,
        distanceTraveled: 0.35,
        maxDistanceToStop: stopDist,
      };

      flyingPelletsRef.current.push(newPellet);
    },
    [getHabitedActor]
  );

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const me = getHabitedActor();
    if (document.pointerLockElement === cam1CanvasRef.current || e.buttons === 0) {
      me.angle += e.movementX * 0.0042;
      me.pitch = Math.max(-0.58, Math.min(0.58, me.pitch - e.movementY * 0.0035));
    }
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = cam1CanvasRef.current;
    if (canvas && document.pointerLockElement !== canvas) {
      try {
        Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
      } catch {
        // Ignore pointer lock rejection in sandboxed iframe
      }
    }

    const me = getHabitedActor();
    const eyeZ = 1.25 + playerJumpZRef.current;
    const locked = dualLockedPointRef.current;
    const mode = toolModeRef.current;

    if (e.button === 2 && locked) {
      e.preventDefault();
      setSelectedColor(locked.colorHex);
      selectedColorRef.current = locked.colorHex;
      setStatusBanner(
        `🧲 IMÁN SELECTOR: Color ${locked.colorHex} absorbido desde "${locked.label}".`
      );
      return;
    }

    isMouseDownRef.current = true;

    if (mode === 'antenna_charge_shot') {
      const cadence = fireCadenceRef.current;

      if (cadence === 'glock_burst') {
        const count = glockBurstCountRef.current;
        const shotTier = autoChargeEnabledRef.current ? autoChargePresetTierRef.current : 1;
        spawnPelletShot(shotTier, 0);

        if (count >= 2) {
          const t1 = window.setTimeout(() => spawnPelletShot(shotTier, 1), 65);
          burstQueueTimersRef.current.push(t1);
        }
        if (count >= 3) {
          const t2 = window.setTimeout(() => spawnPelletShot(shotTier, 2), 130);
          burstQueueTimersRef.current.push(t2);
        }

        setStatusBanner(
          `🔫 RÁFAGA GLOCK (x${count} · Nivel ${shotTier}): Creando plataforma holográfica al instante.`
        );
        return;
      }

      if (cadence === 'megaman_autoburst') {
        const shotTier = autoChargeEnabledRef.current ? autoChargePresetTierRef.current : 1;
        spawnPelletShot(shotTier, 0);
        lastAutoBurstShotMsRef.current = performance.now();
        setStatusBanner(
          `⚡ AUTO-BURST MEGAMAN ACTIVO: Mantén presionado el clic para construir estructuras continuas.`
        );
        return;
      }

      if (autoChargeEnabledRef.current) {
        const preset = autoChargePresetTierRef.current;
        spawnPelletShot(preset, 0);
        setStatusBanner(
          `🔋 AUTO-CHARGE MEGAMAN (Nivel ${preset}): Esfera holográfica lanzada instantáneamente.`
        );
      } else {
        isChargingRef.current = true;
        chargeStartMsRef.current = performance.now();
        currentChargeTierRef.current = 1;
        setChargeTierUI(1);
      }
      return;
    }

    if (!locked) return;

    if (mode === 'magnet_color_selector') {
      crosshairRecoilRef.current = 0.9;
      const dx = locked.exactX - me.x;
      const dy = locked.exactY - me.y;
      const dz = locked.exactZ - eyeZ;
      const totalDist = Math.max(0.2, Math.hypot(dx, dy, dz));
      const speed = 24.0;

      flyingPelletsRef.current.push({
        id: Date.now() + Math.random(),
        mode: 'magnet_color_selector',
        emitterX: me.x,
        emitterY: me.y,
        emitterZ: eyeZ,
        x: me.x + (dx / totalDist) * 0.35,
        y: me.y + (dy / totalDist) * 0.35,
        z: eyeZ + (dz / totalDist) * 0.35,
        vx: (dx / totalDist) * speed,
        vy: (dy / totalDist) * speed,
        vz: (dz / totalDist) * speed,
        lockedTarget: locked,
        chargeTier: 1,
        pixelCount: 1,
        subNodes: [{ dx: 0, dy: 0, dz: 0 }],
        colorHex: locked.colorHex,
        distanceTraveled: 0.35,
        maxDistanceToStop: Math.max(0.3, totalDist - 0.16),
      });
      return;
    }

    if (mode === 'erase_cell') {
      if (locked.clusterId) {
        stoppedClustersRef.current = stoppedClustersRef.current.filter(
          (c) => c.id !== locked.clusterId
        );
        syncClustersToInvariantStore();
        setStatusBanner(`🔨 Nodo eliminado en ${locked.label}.`);
      }
      return;
    }

    if (mode === 'gota_direct') {
      const dx = me.x - locked.exactX;
      const dy = me.y - locked.exactY;
      const d = Math.max(0.001, Math.hypot(dx, dy));
      const stopX = locked.exactX + (dx / d) * 0.22;
      const stopY = locked.exactY + (dy / d) * 0.22;
      const stopZ = locked.exactZ <= 0.08 ? 0.22 : locked.exactZ;

      const gx = Math.floor(stopX);
      const gy = Math.floor(stopY);
      if (
        gx >= 0 &&
        gx < MAP_SIZE &&
        gy >= 0 &&
        gy < MAP_SIZE &&
        floorColorsRef.current[gy]
      ) {
        floorColorsRef.current[gy][gx] = selectedColorRef.current;
      }

      const parentActorObj =
        locked.kind === 'actor' && locked.actorId
          ? actorsRef.current.find((a) => a.id === locked.actorId)
          : null;

      const newCluster: StoppedAntennaCluster = {
        id: `gota_dual_${Date.now()}`,
        parentCellId: parentActorObj ? parentActorObj.id : 'grid_cell',
        x: stopX,
        y: stopY,
        z: stopZ,
        localX: parentActorObj ? (stopX - parentActorObj.x) / 1.25 : 0,
        localY: parentActorObj ? stopZ - parentActorObj.zOffset : stopZ,
        localZ: parentActorObj ? (stopY - parentActorObj.y) / 1.25 : 0,
        boneIdx: locked.boneIdx ?? 0,
        chargeTier: 1,
        pixelCount: 1,
        colorHex: selectedColorRef.current,
        subNodes: [{ dx: 0, dy: 0, dz: 0 }],
        cam1Face: locked.cam1Face,
        cam2Face: locked.cam2Face,
      };
      stoppedClustersRef.current = [...stoppedClustersRef.current, newCluster];
      syncClustersToInvariantStore();
      setStatusBanner(
        `💧 GOTA DIRECTA: Píxel holográfico anidado en [${locked.cam1Face} + ${locked.cam2Face}].`
      );
    }
  };

  const handleCanvasMouseUp = useCallback(() => {
    isMouseDownRef.current = false;
    if (!isChargingRef.current) return;
    isChargingRef.current = false;

    const tier = currentChargeTierRef.current;
    spawnPelletShot(tier, 0);
    setStatusBanner(
      `🔋 CARGA MEGAMAN LANZADA (Nivel ${tier}): Esfera de píxeles holográficos en vuelo.`
    );
  }, [spawnPelletShot]);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = ev.key.toLowerCase();
      keysPressedRef.current[k] = true;

      if (ev.code === 'Space') {
        ev.preventDefault();
        if (playerJumpZRef.current <= currentSupportZRef.current + 0.12) {
          playerVelZRef.current = 5.8;
          setIsJumpingUI(true);
        }
      } else if (ev.key === 'Shift') {
        setIsSprintingUI(true);
      } else if (k === 'p') {
        toggleFullscreenMode();
      } else if (k === 'm') {
        setPhotogramsPlaying((prev) => !prev);
      } else if (k === '1') {
        setToolMode('antenna_charge_shot');
      } else if (k === '2') {
        setToolMode('magnet_color_selector');
      } else if (k === '3') {
        setToolMode('gota_direct');
      } else if (k === '4') {
        setToolMode('erase_cell');
      } else if (k === 'f') {
        setFireCadence((prev) =>
          prev === 'glock_burst'
            ? 'megaman_autoburst'
            : prev === 'megaman_autoburst'
            ? 'megaman_charge'
            : 'glock_burst'
        );
      } else if (k === 'r') {
        setGlockBurstCount((prev) => (prev === 1 ? 2 : prev === 2 ? 3 : 1));
      } else if (k === 'c') {
        setAutoChargeEnabled((prev) => !prev);
      } else if (k === 't') {
        setTextureStyle((prev) => {
          const idx = TEXTURE_STYLES.findIndex((s) => s.id === prev);
          return TEXTURE_STYLES[(idx + 1) % TEXTURE_STYLES.length].id;
        });
      }
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      const k = ev.key.toLowerCase();
      keysPressedRef.current[k] = false;
      if (ev.key === 'Shift') {
        setIsSprintingUI(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [toggleFullscreenMode]);

  // ============================================================================
  // BUCLE PRINCIPAL 60 FPS: FOTOGRAMAS 504 + PLATAFORMAS O(1) + PÍXELES REALES
  // ============================================================================
  useEffect(() => {
    let animId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;

      const me = getHabitedActor();
      const keys = keysPressedRef.current;

      if (crosshairRecoilRef.current > 0) {
        crosshairRecoilRef.current = Math.max(0, crosshairRecoilRef.current - dt * 6.0);
      }

      if (photogramsPlayingRef.current) {
        step504Ref.current = (step504Ref.current + dt * 42) % 504;
      }
      const step504 = step504Ref.current;

      const prevActorPositions: Record<string, { x: number; y: number }> = {};
      actorsRef.current.forEach((act) => {
        prevActorPositions[act.id] = { x: act.x, y: act.y };
      });

      // Mover todos los actores NO habitados según sus 8 Fotogramas (K1..K8)
      if (photogramsPlayingRef.current) {
        let activeKfLabel = 'K1';
        actorsRef.current.forEach((act) => {
          if (act.id === me.id) return;
          const interp = interpolateActorPhotogramOnGrid(act.spatialKeyframes, step504);
          act.x = interp.gridX;
          act.y = interp.gridY;
          act.zOffset = interp.baseZ;
          activeKfLabel = interp.keyframeLabel;
        });
        if (Math.floor(now / 200) !== Math.floor((now - 16) / 200)) {
          setCurrentKeyframeUI(activeKfLabel);
        }
      }

      // 1. Evaluar en O(1) si bajo los pies del jugador (me.x, me.y) hay una Estructura o un Holograma Plataforma
      let targetSupportZ = 0;
      let targetSupportLabel = 'Suelo Base (Z=0.0)';
      let carrierActorId: string | null = null;
      const feetZ = playerJumpZRef.current;

      for (let i = 0; i < stoppedClustersRef.current.length; i++) {
        const c = stoppedClustersRef.current[i];
        let cx = c.x;
        let cy = c.y;
        let cz = c.z;
        if (c.parentCellId !== 'grid_cell' && c.parentCellId !== 'world_grid') {
          const parentAct = actorsRef.current.find((a) => a.id === c.parentCellId);
          if (parentAct) {
            cx = parentAct.x + c.localX * 1.25;
            cy = parentAct.y + c.localZ * 1.25;
            cz = parentAct.zOffset + c.localY * 1.15;
          }
        }
        const horizDist = Math.hypot(me.x - cx, me.y - cy);
        const platformRadius = 0.62 + (c.chargeTier || 1) * 0.14;
        if (horizDist <= platformRadius) {
          const topSurfaceZ = cz + 0.15 + (c.chargeTier || 1) * 0.06;
          if (feetZ + 0.45 >= topSurfaceZ && topSurfaceZ > targetSupportZ) {
            targetSupportZ = topSurfaceZ;
            targetSupportLabel = `Plataforma Estructura (Z=${topSurfaceZ.toFixed(2)})`;
            if (c.parentCellId !== 'grid_cell' && c.parentCellId !== 'world_grid') {
              carrierActorId = c.parentCellId;
            }
          }
        }
      }

      for (let i = 0; i < actorsRef.current.length; i++) {
        const act = actorsRef.current[i];
        if (act.id === me.id) continue;
        const horizDist = Math.hypot(me.x - act.x, me.y - act.y);
        if (horizDist <= 0.98) {
          const actorTopZ = act.zOffset + 0.35;
          if (feetZ + 0.48 >= actorTopZ && actorTopZ > targetSupportZ) {
            targetSupportZ = actorTopZ;
            targetSupportLabel = `Holograma Plataforma: ${act.name.slice(0, 18)} (Z=${actorTopZ.toFixed(2)})`;
            carrierActorId = act.id;
          }
        }
      }

      currentSupportZRef.current = targetSupportZ;

      if (carrierActorId && Math.abs(playerJumpZRef.current - targetSupportZ) <= 0.18) {
        const carrierNow = actorsRef.current.find((a) => a.id === carrierActorId);
        const carrierPrev = prevActorPositions[carrierActorId];
        if (carrierNow && carrierPrev) {
          me.x = Math.max(1.5, Math.min(MAP_SIZE - 1.5, me.x + (carrierNow.x - carrierPrev.x)));
          me.y = Math.max(1.5, Math.min(MAP_SIZE - 1.5, me.y + (carrierNow.y - carrierPrev.y)));
        }
      }

      if (
        playerJumpZRef.current > targetSupportZ ||
        playerVelZRef.current !== 0 ||
        playerJumpZRef.current < targetSupportZ
      ) {
        if (playerJumpZRef.current < targetSupportZ && playerVelZRef.current <= 0) {
          playerJumpZRef.current = Math.min(
            targetSupportZ,
            playerJumpZRef.current + 9.5 * dt
          );
        } else {
          playerJumpZRef.current += playerVelZRef.current * dt;
          playerVelZRef.current -= 13.5 * dt;
          if (playerJumpZRef.current <= targetSupportZ) {
            playerJumpZRef.current = targetSupportZ;
            playerVelZRef.current = 0;
            setIsJumpingUI(false);
          }
        }
      }

      if (Math.floor(now / 180) !== Math.floor((now - 16) / 180)) {
        setSupportPlatformLabelUI(targetSupportLabel);
      }

      const eyeZ = 1.25 + playerJumpZRef.current;

      // 2. Auto-Burst MegaMan
      if (
        isMouseDownRef.current &&
        toolModeRef.current === 'antenna_charge_shot' &&
        fireCadenceRef.current === 'megaman_autoburst'
      ) {
        const intervalMs = 115;
        if (now - lastAutoBurstShotMsRef.current >= intervalMs) {
          lastAutoBurstShotMsRef.current = now;
          const shotTier = autoChargeEnabledRef.current ? autoChargePresetTierRef.current : 1;
          spawnPelletShot(shotTier, 0);
        }
      }

      // 3. Actualizar suma de píxeles en modo Charge Manual
      if (isChargingRef.current) {
        const heldSec = (now - chargeStartMsRef.current) / 1000;
        const tier = Math.min(5, 1 + Math.floor(heldSec / 0.28));
        if (tier !== currentChargeTierRef.current) {
          currentChargeTierRef.current = tier;
          setChargeTierUI(tier);
        }
      }

      // 4. Movimiento WASD + Correr (Shift) + Giro Q/E
      const isSprinting = Boolean(keys['shift']);
      const moveSpeed = isSprinting ? 9.4 : 5.2;
      const rotSpeed = 2.3;
      if (keys['q'] || keys['arrowleft']) me.angle -= rotSpeed * dt;
      if (keys['e'] || keys['arrowright']) me.angle += rotSpeed * dt;

      let fwd = 0;
      let str = 0;
      if (keys['w'] || keys['arrowup']) fwd += 1;
      if (keys['s'] || keys['arrowdown']) fwd -= 1;
      if (keys['a']) str -= 1;
      if (keys['d']) str += 1;

      if (fwd !== 0 || str !== 0) {
        const norm = Math.hypot(fwd, str) || 1;
        const dx =
          ((Math.cos(me.angle) * fwd + Math.cos(me.angle + Math.PI / 2) * str) / norm) *
          moveSpeed *
          dt;
        const dy =
          ((Math.sin(me.angle) * fwd + Math.sin(me.angle + Math.PI / 2) * str) / norm) *
          moveSpeed *
          dt;
        me.x = Math.max(1.5, Math.min(MAP_SIZE - 1.5, me.x + dx));
        me.y = Math.max(1.5, Math.min(MAP_SIZE - 1.5, me.y + dy));
        me.magnet.poleAngleRad = me.angle;
        me.magnet.offsetX = Math.cos(me.angle) * 0.55;
        me.magnet.offsetZ = Math.sin(me.angle) * 0.55;
      }

      // 5. Actualizar pelotitas en vuelo
      if (flyingPelletsRef.current.length > 0) {
        let didAddCluster = false;
        const remaining: FlyingPelletObject[] = [];

        for (const ant of flyingPelletsRef.current) {
          const stepDist = Math.hypot(ant.vx * dt, ant.vy * dt, ant.vz * dt);
          ant.x += ant.vx * dt;
          ant.y += ant.vy * dt;
          ant.z += ant.vz * dt;
          ant.distanceTraveled += stepDist;

          if (ant.distanceTraveled >= ant.maxDistanceToStop) {
            const lt = ant.lockedTarget;
            if (ant.mode === 'magnet_color_selector') {
              setSelectedColor(lt.colorHex);
              selectedColorRef.current = lt.colorHex;
              setStatusBanner(
                `🧲 IMÁN SELECTOR: Absorbió el color ${lt.colorHex} de "${lt.label}".`
              );
            } else {
              const stopZ = Math.max(0.18, ant.z);
              const parentAct =
                lt.kind === 'actor' && lt.actorId
                  ? actorsRef.current.find((a) => a.id === lt.actorId)
                  : null;

              if (stopZ <= 0.45) {
                const gx = Math.floor(ant.x);
                const gy = Math.floor(ant.y);
                if (
                  gx >= 0 &&
                  gx < MAP_SIZE &&
                  gy >= 0 &&
                  gy < MAP_SIZE &&
                  floorColorsRef.current[gy]
                ) {
                  floorColorsRef.current[gy][gx] = ant.colorHex;
                }
              }

              const newCluster: StoppedAntennaCluster = {
                id: `pellet_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                parentCellId: parentAct ? parentAct.id : 'grid_cell',
                x: ant.x,
                y: ant.y,
                z: stopZ,
                localX: parentAct ? (ant.x - parentAct.x) / 1.25 : 0,
                localY: parentAct ? stopZ - parentAct.zOffset : stopZ,
                localZ: parentAct ? (ant.y - parentAct.y) / 1.25 : 0,
                boneIdx: lt.boneIdx ?? 0,
                chargeTier: ant.chargeTier,
                pixelCount: ant.pixelCount,
                colorHex: ant.colorHex,
                subNodes: ant.subNodes,
                cam1Face: lt.cam1Face,
                cam2Face: lt.cam2Face,
              };

              stoppedClustersRef.current.push(newCluster);
              didAddCluster = true;
            }
          } else {
            remaining.push(ant);
          }
        }

        flyingPelletsRef.current = remaining;
        if (didAddCluster) {
          syncClustersToInvariantStore();
        }
      }

      const activeTex = textureStyleRef.current;

      // ======================================================================
      // 6. RENDERIZAR CÁMARA 1 (1ª PERSONA CON PÍXELES HOLOGRÁFICOS REALES)
      // ======================================================================
      const cam1Canvas = cam1CanvasRef.current;
      if (cam1Canvas) {
        const ctx = cam1Canvas.getContext('2d');
        if (ctx) {
          const W = cam1Canvas.width;
          const H = cam1Canvas.height;
          const centerX = W / 2;
          const centerY = H / 2;
          const horizonY = Math.round(centerY + Math.tan(me.pitch) * 340);

          const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(10, horizonY));
          skyGrad.addColorStop(0, '#040812');
          skyGrad.addColorStop(1, '#0c162c');
          ctx.fillStyle = skyGrad;
          ctx.fillRect(0, 0, W, H);

          ctx.fillStyle = '#070c18';
          ctx.fillRect(0, Math.max(0, horizonY), W, H - Math.max(0, horizonY));

          const projectedList: ProjectedCartoonCell[] = [];

          const projectCam1 = (
            ax: number,
            ay: number,
            az: number
          ): { sx: number; sy: number; size: number; depth: number } | null => {
            const dx = ax - me.x;
            const dy = ay - me.y;
            const cosA = Math.cos(-me.angle);
            const sinA = Math.sin(-me.angle);

            const camZ = dx * cosA - dy * sinA;
            const camX = dx * sinA + dy * cosA;
            const camY = az - eyeZ;

            if (camZ < 0.35 || camZ > 26.0) return null;

            const focal = 420;
            const fovScale = focal / camZ;
            const sx = centerX + camX * fovScale;
            const sy = horizonY - camY * fovScale;
            const size = Math.min(34, Math.max(3, fovScale * 0.25));

            if (sx < -45 || sx > W + 45 || sy < -45 || sy > H + 45) return null;
            return { sx, sy, size, depth: camZ };
          };

          // A) Suelo de la Grilla
          for (let gy = 0; gy < MAP_SIZE; gy++) {
            for (let gx = 0; gx < MAP_SIZE; gx++) {
              const pr = projectCam1(gx + 0.5, gy + 0.5, 0);
              if (!pr) continue;
              const col = floorColorsRef.current[gy]?.[gx] || '#1e293b';
              projectedList.push({
                depth: pr.depth,
                screenX: pr.sx,
                screenY: pr.sy,
                sizePx: pr.size * 0.85,
                colorHex: col,
                shape: 'floor_tile',
                isCrosshairTarget: false,
                hitData: {
                  kind: 'grid_cell',
                  worldX: gx + 0.5,
                  worldY: gy + 0.5,
                  worldZ: 0,
                  colorHex: col,
                  label: `Grilla [${gx}, ${gy}]`,
                },
              });
            }
          }

          // B) Pelotitas detenidas en la Grilla
          stoppedClustersRef.current
            .filter((c) => c.parentCellId === 'grid_cell' || c.parentCellId === 'world_grid')
            .forEach((c) => {
              (c.subNodes || [{ dx: 0, dy: 0, dz: 0 }]).forEach((sn, sIdx) => {
                const wx = c.x + sn.dx * 1.4;
                const wy = c.y + sn.dz * 1.4;
                const wz = c.z + sn.dy * 1.4;
                const pr = projectCam1(wx, wy, wz);
                if (!pr) return;
                projectedList.push({
                  depth: pr.depth - sIdx * 0.002,
                  screenX: pr.sx,
                  screenY: pr.sy,
                  sizePx: Math.max(4, pr.size * 0.46),
                  colorHex: c.colorHex,
                  shape: 'hologram_pixel',
                  isCrosshairTarget: false,
                  hitData: {
                    kind: 'antenna_cluster',
                    worldX: wx,
                    worldY: wy,
                    worldZ: wz,
                    colorHex: c.colorHex,
                    clusterId: c.id,
                    label: `Plataforma (${c.pixelCount} px)`,
                  },
                });
              });
            });

          // C) Figuras Holográficas con sus Píxeles Reales + Fotogramas en Movimiento
          actorsRef.current.forEach((act) => {
            if (act.id === me.id) return;

            act.basePoints.forEach((pt) => {
              const boneOff = computeBonePhotogramOffset(
                act.kind,
                pt.boneIdx,
                pt.x,
                pt.y,
                pt.z,
                step504
              );
              const wx = act.x + (pt.x + boneOff.dx) * 1.25;
              const wy = act.y + (pt.z + boneOff.dz) * 1.25;
              const wz = act.zOffset + (pt.y + boneOff.dy) * 1.15;
              const pr = projectCam1(wx, wy, wz);
              if (!pr) return;

              projectedList.push({
                depth: pr.depth,
                screenX: pr.sx,
                screenY: pr.sy,
                sizePx: Math.max(3, pr.size * 0.34),
                colorHex: pt.colorHex,
                shape: 'hologram_pixel',
                isCrosshairTarget: false,
                hitData: {
                  kind: 'actor',
                  worldX: wx,
                  worldY: wy,
                  worldZ: wz,
                  colorHex: pt.colorHex,
                  actorId: act.id,
                  boneIdx: pt.boneIdx,
                  label: `${act.name.slice(0, 18)} · Hueso #${pt.boneIdx}`,
                },
              });
            });

            stoppedClustersRef.current
              .filter((c) => c.parentCellId === act.id)
              .forEach((c) => {
                const boneOff = computeBonePhotogramOffset(
                  act.kind,
                  c.boneIdx,
                  c.localX,
                  c.localY,
                  c.localZ,
                  step504
                );
                (c.subNodes || [{ dx: 0, dy: 0, dz: 0 }]).forEach((sn) => {
                  const wx = act.x + (c.localX + sn.dx + boneOff.dx) * 1.25;
                  const wy = act.y + (c.localZ + sn.dz + boneOff.dz) * 1.25;
                  const wz = act.zOffset + (c.localY + sn.dy + boneOff.dy) * 1.15;
                  const pr = projectCam1(wx, wy, wz);
                  if (!pr) return;
                  projectedList.push({
                    depth: pr.depth - 0.01,
                    screenX: pr.sx,
                    screenY: pr.sy,
                    sizePx: Math.max(4, pr.size * 0.42),
                    colorHex: c.colorHex,
                    shape: 'hologram_pixel',
                    isCrosshairTarget: false,
                    hitData: {
                      kind: 'actor',
                      worldX: wx,
                      worldY: wy,
                      worldZ: wz,
                      colorHex: c.colorHex,
                      actorId: act.id,
                      boneIdx: c.boneIdx,
                      clusterId: c.id,
                      label: `${act.name.slice(0, 14)} (Píxel Anidado)`,
                    },
                  });
                });
              });
          });

          projectedList.sort((a, b) => b.depth - a.depth);

          let bestCrossIdx = -1;
          let bestDist = 26;
          for (let i = projectedList.length - 1; i >= 0; i--) {
            const pc = projectedList[i];
            if (!pc.hitData) continue;
            const d = Math.hypot(pc.screenX - centerX, pc.screenY - centerY);
            const hitRad = Math.max(10, pc.sizePx * 0.75);
            if (d <= hitRad && d < bestDist) {
              bestDist = d;
              bestCrossIdx = i;
              break;
            }
          }

          if (bestCrossIdx >= 0 && projectedList[bestCrossIdx].hitData) {
            const hd = projectedList[bestCrossIdx].hitData!;
            projectedList[bestCrossIdx].isCrosshairTarget = true;

            const refMagnetAngle =
              hd.kind === 'actor' && hd.actorId
                ? actorsRef.current.find((a) => a.id === hd.actorId)?.magnet.poleAngleRad || 0
                : gridMotherMagnetRef.current.poleAngleRad;

            const faces = computeDualCameraFaces(
              me.x,
              me.y,
              me.pitch,
              hd.worldX,
              hd.worldY,
              hd.worldZ,
              refMagnetAngle
            );

            dualLockedPointRef.current = {
              kind: hd.kind,
              exactX: hd.worldX,
              exactY: hd.worldY,
              exactZ: hd.worldZ,
              colorHex: hd.colorHex,
              actorId: hd.actorId,
              boneIdx: hd.boneIdx,
              clusterId: hd.clusterId,
              cam1Face: faces.cam1Face,
              cam2Face: faces.cam2Face,
              label: hd.label,
            };

            if (Math.floor(now / 150) !== Math.floor((now - 16) / 150)) {
              setDualLockedUI({
                label: hd.label,
                cam1Face: faces.cam1Face,
                cam2Face: faces.cam2Face,
                coords: `(${hd.worldX.toFixed(1)}, ${hd.worldY.toFixed(1)}, Z=${hd.worldZ.toFixed(1)})`,
              });
            }
          }

          for (let i = 0; i < projectedList.length; i++) {
            const pc = projectedList[i];
            drawModularCellWithTexture(
              ctx,
              pc.screenX,
              pc.screenY,
              pc.sizePx,
              pc.colorHex,
              pc.shape,
              activeTex,
              pc.isCrosshairTarget
            );
          }

          for (const ant of flyingPelletsRef.current) {
            (ant.subNodes || [{ dx: 0, dy: 0, dz: 0 }]).forEach((sn) => {
              const prSub = projectCam1(
                ant.x + sn.dx * 1.4,
                ant.y + sn.dz * 1.4,
                ant.z + sn.dy * 1.4
              );
              if (prSub) {
                drawModularCellWithTexture(
                  ctx,
                  prSub.sx,
                  prSub.sy,
                  Math.max(4, prSub.size * 0.44),
                  ant.colorHex,
                  'hologram_pixel',
                  activeTex,
                  false
                );
              }
            });
          }

          const activeDisplayTier = autoChargeEnabledRef.current
            ? autoChargePresetTierRef.current
            : currentChargeTierRef.current;

          drawCS16CenterCrosshair(
            ctx,
            centerX,
            centerY,
            crosshairRecoilRef.current,
            bestCrossIdx >= 0,
            isChargingRef.current || autoChargeEnabledRef.current,
            activeDisplayTier,
            selectedColorRef.current,
            activeTex
          );
        }
      }

      // ======================================================================
      // 7. RENDERIZAR CÁMARA 2 (3ª PERSPECTIVA DE APOYO)
      // ======================================================================
      const cam2Canvas = cam2CanvasRef.current;
      if (cam2Canvas) {
        const c2 = cam2Canvas.getContext('2d');
        if (c2) {
          const CW = cam2Canvas.width;
          const CH = cam2Canvas.height;
          c2.fillStyle = '#050914';
          c2.fillRect(0, 0, CW, CH);

          const projectCam2ThirdPerson = (wx: number, wy: number, wz: number) => {
            const dx = wx - me.x;
            const dy = wy - me.y;
            const cosA = Math.cos(-me.angle);
            const sinA = Math.sin(-me.angle);

            const forwardZ = dx * cosA - dy * sinA;
            const sideX = dx * sinA + dy * cosA;

            const distFromCam2 = forwardZ + 5.5;
            if (distFromCam2 < 0.8) return null;

            const scale = 195 / distFromCam2;
            const sx = CW / 2 + sideX * scale;
            const sy = CH * 0.78 - forwardZ * scale * 0.42 - wz * scale * 0.75;
            return { sx, sy, size: Math.max(3, scale * 0.25) };
          };

          for (let gy = 0; gy < MAP_SIZE; gy += 2) {
            for (let gx = 0; gx < MAP_SIZE; gx += 2) {
              const pr = projectCam2ThirdPerson(gx + 0.5, gy + 0.5, 0);
              if (pr && pr.sx >= 0 && pr.sx <= CW && pr.sy >= 0 && pr.sy <= CH) {
                c2.fillStyle = floorColorsRef.current[gy]?.[gx] || '#1e293b';
                c2.fillRect(pr.sx - 2, pr.sy - 1, 4, 2);
              }
            }
          }

          actorsRef.current.forEach((act) => {
            if (act.id === me.id) return;
            const prAct = projectCam2ThirdPerson(act.x, act.y, act.zOffset);
            if (prAct) {
              drawModularCellWithTexture(
                c2,
                prAct.sx,
                prAct.sy,
                Math.max(6, prAct.size * 0.9),
                act.color,
                'hologram_pixel',
                activeTex,
                false
              );
            }
          });

          const prMe = projectCam2ThirdPerson(me.x, me.y, 0.8 + playerJumpZRef.current);
          if (prMe) {
            drawModularCellWithTexture(
              c2,
              prMe.sx,
              prMe.sy,
              12,
              me.color,
              'hologram_pixel',
              activeTex,
              false
            );
          }

          stoppedClustersRef.current.forEach((cl) => {
            const prC = projectCam2ThirdPerson(cl.x, cl.y, cl.z);
            if (prC) {
              drawModularCellWithTexture(
                c2,
                prC.sx,
                prC.sy,
                Math.max(4, prC.size * 0.75),
                cl.colorHex,
                'hologram_pixel',
                activeTex,
                false
              );
            }
          });
        }
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [getHabitedActor, spawnPelletShot, syncClustersToInvariantStore]);

  const currentTextureObj =
    TEXTURE_STYLES.find((t) => t.id === textureStyle) || TEXTURE_STYLES[0];

  return (
    <div
      ref={fullscreenContainerRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[9999] bg-slate-950 text-slate-100 flex flex-col p-3 overflow-hidden'
          : 'space-y-4 text-slate-100'
      }
    >
      {/* CABECERA CON RUTA COMPLETA DE HOLOGRAMAS REPLEGADOS */}
      <div className="bg-slate-900 border-2 border-cyan-500/50 rounded-xl p-3 shadow-lg shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <button
              onClick={onNavigateToPhoto3D}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-cyan-300 font-bold transition cursor-pointer"
            >
              03. Estudio Holográfico
            </button>
            {onNavigateToOrigami56 && (
              <>
                <span className="text-slate-400">➔</span>
                <button
                  onClick={onNavigateToOrigami56}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-amber-500/50 text-amber-300 font-bold transition cursor-pointer"
                >
                  📐 03e. Origami 56×56 (Cruz 4 Pliegues)
                </button>
              </>
            )}
            <span className="text-slate-400">➔</span>
            <button
              onClick={onNavigateToStage}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-emerald-300 font-bold transition cursor-pointer"
            >
              03b. Mesa de Trabajo
            </button>
            <span className="text-slate-400">➔</span>
            <span className="px-2.5 py-1 rounded bg-amber-400 text-slate-950 font-black">
              03c. Juego en Modo Holográfico (Píxeles Reales + Plataformas)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setPhotogramsPlaying((p) => !p)}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border transition cursor-pointer ${
                photogramsPlaying
                  ? 'bg-emerald-400 text-slate-950 border-white shadow'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              🎬 [M] Fotogramas {photogramsPlaying ? `ON (${currentKeyframeUI})` : 'PAUSA'}
            </button>

            <button
              onClick={handleExportSandboxCoordinateFile}
              className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-400/80 text-cyan-200 transition shadow cursor-pointer flex items-center gap-1"
              title="Descargar archivo de coordenadas .luct de Sandbox a tu equipo"
            >
              <Save className="w-3.5 h-3.5 text-cyan-300" />
              <span>💾 Guardar (.luct)</span>
            </button>

            <button
              onClick={() => sandboxCoordinateFileInputRef.current?.click()}
              className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-slate-900 hover:bg-slate-800 border border-cyan-500/50 text-cyan-100 transition shadow cursor-pointer flex items-center gap-1"
              title="Cargar archivo de coordenadas .luct de Sandbox"
            >
              <FolderOpen className="w-3.5 h-3.5 text-cyan-400" />
              <span>📂 Cargar (.luct)</span>
            </button>
            <input
              ref={sandboxCoordinateFileInputRef}
              type="file"
              accept=".luct,.json"
              onChange={handleImportSandboxCoordinateFile}
              className="hidden"
            />

            <button
              onClick={handleSpawnPlatformStaircase}
              className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-gradient-to-r from-cyan-500 to-teal-400 hover:from-cyan-400 hover:to-teal-300 text-slate-950 transition shadow cursor-pointer flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>✨ Cargar Escalera</span>
            </button>

            <button
              onClick={handleResetGameCreations}
              className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-500/60 transition shadow cursor-pointer flex items-center gap-1"
              title="Limpiar todas las creaciones del sandbox y dejar el mapa en blanco"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-300" />
              <span>🗑️ En Blanco ({clustersCountUI})</span>
            </button>

            <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-slate-950 text-emerald-300 border border-emerald-500/40">
              👟 {supportPlatformLabelUI}
            </span>

            <button
              onClick={toggleFullscreenMode}
              className={`px-3.5 py-1.5 rounded-lg font-black text-xs transition shadow cursor-pointer ${
                isFullscreen
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
              }`}
            >
              {isFullscreen ? '✖ SALIR PANTALLA COMPLETA (P)' : '🖥️ PANTALLA COMPLETA (P)'}
            </button>
          </div>
        </div>

        <div className="mt-2 px-3 py-1.5 rounded bg-slate-950 border border-emerald-500/40 text-emerald-200 text-xs font-mono flex flex-wrap items-center justify-between gap-2">
          <span>{statusBanner}</span>
          <span className="text-amber-300 font-bold">
            Modo: {currentTextureObj.icon} {currentTextureObj.label} · Nodos en Mapa:{' '}
            {clustersCountUI}
          </span>
        </div>
      </div>

      {/* CONTENEDOR PRINCIPAL */}
      <div
        className={
          isFullscreen
            ? 'flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0 mt-2'
            : 'grid grid-cols-1 lg:grid-cols-12 gap-4'
        }
      >
        {/* CÁMARA 1: PRIMERA PERSONA HOLOGRÁFICA (8 COLUMNAS) */}
        <div
          className={
            isFullscreen
              ? 'lg:col-span-8 bg-slate-900 border-2 border-slate-700 rounded-xl p-2 flex flex-col min-h-0'
              : 'lg:col-span-8 bg-slate-900 border-2 border-slate-700 rounded-xl p-3 flex flex-col gap-3'
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setToolMode('antenna_charge_shot')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  toolMode === 'antenna_charge_shot'
                    ? 'bg-emerald-400 text-slate-950 shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <span>🟢 [1] Cañón Holográfico</span>
              </button>
              <button
                onClick={() => setToolMode('magnet_color_selector')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  toolMode === 'magnet_color_selector'
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <span>🧲 [2] Imán Color</span>
              </button>
              <button
                onClick={() => setToolMode('gota_direct')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  toolMode === 'gota_direct'
                    ? 'bg-cyan-400 text-slate-950 shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <span>💧 [3] Gota Directa</span>
              </button>
              <button
                onClick={() => setToolMode('erase_cell')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  toolMode === 'erase_cell'
                    ? 'bg-rose-400 text-slate-950 shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <span>🔨 [4] Borrar</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setFireCadence('glock_burst')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  fireCadence === 'glock_burst'
                    ? 'bg-cyan-400 text-slate-950 shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                🔫 Ráfaga Glock (x{glockBurstCount})
              </button>
              {fireCadence === 'glock_burst' && (
                <div className="flex items-center bg-slate-950 rounded-lg p-0.5 border border-cyan-500/40">
                  {([1, 2, 3] as const).map((cnt) => (
                    <button
                      key={cnt}
                      onClick={() => setGlockBurstCount(cnt)}
                      className={`px-2 py-0.5 rounded text-[11px] font-black transition cursor-pointer ${
                        glockBurstCount === cnt
                          ? 'bg-cyan-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      x{cnt}
                    </button>
                  ))}
                </div>
              )}

              <button
                onClick={() => setFireCadence('megaman_autoburst')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  fireCadence === 'megaman_autoburst'
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                ⚡ Auto-Burst Rápido
              </button>

              <button
                onClick={() => setFireCadence('megaman_charge')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  fireCadence === 'megaman_charge'
                    ? 'bg-purple-400 text-slate-950 shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                🔋 Mega-Charge (
                {autoChargeEnabled ? `Auto Nv.${autoChargePresetTier}` : `Nv.${chargeTierUI}`})
              </button>
            </div>
          </div>

          <div
            className={
              isFullscreen
                ? 'relative flex-1 w-full bg-slate-950 rounded-lg overflow-hidden border-2 border-slate-800 select-none min-h-0'
                : 'relative w-full aspect-[16/9] bg-slate-950 rounded-lg overflow-hidden border-2 border-slate-800 select-none'
            }
          >
            <canvas
              ref={cam1CanvasRef}
              width={960}
              height={540}
              onMouseDown={handleCanvasMouseDown}
              onMouseUp={handleCanvasMouseUp}
              onMouseMove={handleCanvasMouseMove}
              onContextMenu={(e) => e.preventDefault()}
              className="w-full h-full cursor-none block"
            />

            <div className="absolute top-2.5 left-2.5 bg-slate-950/85 border border-slate-700 rounded-lg px-3 py-1.5 text-[11px] font-mono pointer-events-none space-y-0.5">
              <div className="text-emerald-300 font-bold">
                🎯 Mira CS 1.6: {dualLockedUI.label} {dualLockedUI.coords} · Fotograma:{' '}
                {currentKeyframeUI}
              </div>
              <div className="text-slate-300">
                [WASD] Mover · [ESPACIO] Saltar sobre Hologramas · [SHIFT] Correr · [M] Fotogramas · [T] Modo Visual
              </div>
            </div>
          </div>
        </div>

        {/* PANEL DERECHO LIMPIO (4 COLUMNAS): DISPARO + MODO HOLOGRÁFICO + COLORES + MONITOR 3ª PERSONA */}
        <div
          className={
            isFullscreen
              ? 'lg:col-span-4 flex flex-col gap-2.5 overflow-y-auto pr-1'
              : 'lg:col-span-4 flex flex-col gap-3'
          }
        >
          {/* PANEL 1: CONFIGURACIÓN DE DISPARO MEGAMAN / GLOCK & AUTO-CHARGE */}
          <div className="bg-slate-900 border-2 border-emerald-400/50 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-300 font-mono">
                ⚡ Mega-Buster &amp; Glock
              </span>
              <button
                onClick={() => setAutoChargeEnabled((v) => !v)}
                className={`px-2.5 py-1 rounded-md text-xs font-black transition cursor-pointer ${
                  autoChargeEnabled
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {autoChargeEnabled ? '🔋 AUTO-CHARGE: ON (C)' : '🔋 AUTO-CHARGE: OFF (C)'}
              </button>
            </div>

            {autoChargeEnabled && (
              <div className="flex items-center justify-between bg-slate-950 p-2 rounded-lg border border-amber-400/40 text-xs">
                <span className="text-amber-200 font-mono">Tamaño de Esfera:</span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((tier) => (
                    <button
                      key={tier}
                      onClick={() => setAutoChargePresetTier(tier)}
                      className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                        autoChargePresetTier === tier
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      Nv.{tier}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* PANEL 2: MODO HOLOGRÁFICO CON PÍXELES REALES DE CADA FIGURA */}
          <div className="bg-slate-900 border-2 border-cyan-400/50 rounded-xl p-3 space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-300 font-mono block">
              ✨ Visualizador Holográfico (Tecla T)
            </span>
            <div className="grid grid-cols-1 gap-1">
              {TEXTURE_STYLES.map((st) => (
                <button
                  key={st.id}
                  onClick={() => setTextureStyle(st.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-xs transition flex items-center justify-between cursor-pointer ${
                    textureStyle === st.id
                      ? 'bg-cyan-500/25 border-cyan-400 text-white font-bold'
                      : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300'
                  }`}
                >
                  <span>
                    {st.icon} {st.label}
                  </span>
                  <span className="text-[10px] text-slate-400 truncate max-w-[145px]">
                    {st.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* PANEL 3: PALETA DE COLORES SÓLIDOS E IMÁN SELECTOR */}
          <div className="bg-slate-900 border-2 border-amber-400/50 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-300 font-mono">
                🧲 Colores Sólidos (Clic Der = Robar)
              </span>
              <span
                className="px-2 py-0.5 rounded text-[11px] font-mono font-bold text-slate-950 border border-white"
                style={{ backgroundColor: selectedColor }}
              >
                {selectedColor}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {CARTOON_PALETTE.map((c) => (
                <button
                  key={c.hex}
                  onClick={() => setSelectedColor(c.hex)}
                  title={c.name}
                  className={`w-6 h-6 rounded-md border-2 transition cursor-pointer ${
                    selectedColor === c.hex
                      ? 'border-white scale-110 shadow'
                      : 'border-slate-950 opacity-85'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          {/* PANEL 4: MONITOR DE 3ª PERSPECTIVA Y SELECTOR DE PERSONAJE */}
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-cyan-300 font-bold">🎥 Monitor 3ª Perspectiva</span>
              <select
                value={habitedActorId}
                onChange={(e) => {
                  setHabitedActorId(e.target.value);
                  habitedActorIdRef.current = e.target.value;
                }}
                className="bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-[11px] text-emerald-300"
              >
                {actorsListUI.map((act) => (
                  <option key={act.id} value={act.id}>
                    Habitar: {act.name.slice(0, 24)}
                  </option>
                ))}
              </select>
            </div>
            <canvas
              ref={cam2CanvasRef}
              width={320}
              height={160}
              className="w-full h-32 rounded-lg border border-slate-700 bg-slate-950 block"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
