/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import {
  evaluateCardioPulmonaryPreset,
  CardioPulmonaryEvaluation,
} from '../kernel/stage_store';

export interface PepeEscarabajoViewProps {
  onNavigateToStage?: () => void;
  onNavigateToSandbox?: () => void;
  onNavigateToPhoto3D?: () => void;
}

export type HoloTextureStyle = 'voxels_4k' | 'points_4k' | 'hybrid_mesh';
export type Campo15RescueCondition = 'auto_rescue_contained' | 'no_rescue_allow_collapse';
export type Campo15HarmonyStatus =
  | 'IDLE_NORMAL'
  | 'JUMPING_LOAD_RISING'
  | 'HARMONIZING_BREATH_TO_LOWER_BPM'
  | 'CONTAINED_EQUILIBRIUM_ACHIEVED'
  | 'COLLAPSED_BY_FATIGUE';

// Rutas de las 3 imágenes 4K entregadas para la unión del Muñeco Anatómico y sus Órganos
export const PEPE_4K_BODY_URL = '/assets/aistudio/01M5R02XWSMQCBV7XB1RMH9F4P_9039d26d.png';
export const PEPE_4K_HEART_URL = '/assets/aistudio/image_2519e8fe.png';
export const PEPE_4K_LUNGS_URL = '/assets/aistudio/image_3bbbf846.png';

// Matriz mágica Lo Shu 3x3 (suma constante 15 por fila/columna/diagonal, total 45)
const LO_SHU_3X3_WEIGHTS = [4, 9, 2, 3, 5, 7, 8, 1, 6];
const LO_SHU_TOTAL_SUM = 45;

// Nodos Centrales de Disparo en Efecto Dominó (Coordenadas 3D en el Contenedor Anatómico)
const NODE_BODY_ROOT = { x: 0.0, y: 0.05, z: 0.0 };
const NODE_LUNG_LEFT = { x: -0.095, y: 0.34, z: 0.035 };
const NODE_LUNG_RIGHT = { x: 0.095, y: 0.34, z: 0.035 };
const NODE_HEART_CENTER = { x: 0.048, y: 0.29, z: 0.088 };

// Semiejes del Contenedor Torácico (Límite espacial para Pulmones y Corazón)
const THORAX_LIMIT_CENTER = { x: 0.0, y: 0.33, z: 0.045 };
const THORAX_BASE_RX = 0.225;
const THORAX_BASE_RY = 0.215;
const THORAX_BASE_RZ = 0.145;

interface VolumetricVoxelVertex {
  baseX: number;
  baseY: number;
  baseZ: number;
  r: number;
  g: number;
  b: number;
  region:
    | 'head'
    | 'thorax'
    | 'abdomen'
    | 'arm_l'
    | 'arm_r'
    | 'leg_l'
    | 'leg_r'
    | 'organ_l'
    | 'organ_r'
    | 'organ_c';
  isThoracicWindow?: boolean;
  // Distancia precalculada al Nodo Central de su capa para el Efecto Dominó píxel a píxel
  distFromLayerNode: number;
  // Vector unitario radial desde el Nodo Central para inflado por desplazamiento de vóxeles
  dirX: number;
  dirY: number;
  dirZ: number;
  // Distancia precalculada al Nodo Central del Corazón (para colisión por espacio Corazón -> Pulmón -> Tórax)
  distFromHeartNode: number;
  heartDirX: number;
  heartDirY: number;
  heartDirZ: number;
  // Factor de sujeción a la pared del contenedor torácico (0 = centro libre con mayor retraso gravitacional, 1 = sujeto a la pared)
  wallAttachmentFactor: number;
}

interface LayerHologramCloud {
  vertices: VolumetricVoxelVertex[];
  linePairs: [number, number][];
}

interface SymbiosisLiveTelemetry {
  pulsationsPerSec: number;       // P/s = BPM / 60
  heartBpm: number;               // Pulsaciones por minuto
  breathsPerSec: number;          // R/s = RPM / 60
  respRpm: number;                // Respiraciones por minuto
  oxygenIntakePctPerSec: number;  // % O2 transferido por segundo por la expansión pulmonar
  oxygenIntakeMlPerSec: number;   // mL O2/s equivalentes (escala fisiológica 250 mL/min basal)
  vagalCounterweightHz: number;   // Reducción en Hz que la respiración ejerce sobre el latido
  symbiosisRatioBpmRpm: number;   // Razón armónica BPM / RPM (óptimo ~ 4.0)
  heartRadiusCollision3D: number; // Radio instantáneo de colisión espacial del corazón
  lungInflation3DPct: number;     // % de inflado volumétrico por desplazamiento de vóxeles
  lungGravityLagY: number;        // Desfase vertical natural del pulmón respecto al contenedor
  heartGravityLagY: number;       // Desfase vertical natural del corazón respecto al contenedor
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Construye una nube volumétrica 3D de alta definición (4K color + relieve Lo Shu 3x3)
 * precalculando para cada vóxel su vector de desplazamiento desde su Nodo Central
 * y su distancia de colisión espacial hacia el Corazón y las paredes del Tórax.
 */
function build4KHologramLayerFromImage(
  img: HTMLImageElement,
  options: {
    gridW: number;
    gridH: number;
    spanX: number;
    spanY: number;
    centerX: number;
    centerY: number;
    centerZ: number;
    extrusionZ: number;
    layerRole: 'body' | 'lungs' | 'heart';
    doubleSidedShell: boolean;
  }
): LayerHologramCloud {
  const {
    gridW,
    gridH,
    spanX,
    spanY,
    centerX,
    centerY,
    centerZ,
    extrusionZ,
    layerRole,
    doubleSidedShell,
  } = options;

  const off = document.createElement('canvas');
  off.width = gridW;
  off.height = gridH;
  const ctx = off.getContext('2d');
  if (!ctx) {
    return { vertices: [], linePairs: [] };
  }

  ctx.clearRect(0, 0, gridW, gridH);
  const imgAspect = img.width / Math.max(1, img.height);
  const gridAspect = gridW / Math.max(1, gridH);
  let drawW = gridW;
  let drawH = gridH;
  let offsetX = 0;
  let offsetY = 0;
  if (imgAspect > gridAspect) {
    drawH = Math.round(gridW / imgAspect);
    offsetY = Math.round((gridH - drawH) * 0.5);
  } else {
    drawW = Math.round(gridH * imgAspect);
    offsetX = Math.round((gridW - drawW) * 0.5);
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

  const imgData = ctx.getImageData(0, 0, gridW, gridH).data;
  const totalPixels = gridW * gridH;

  // 1. Flood-Fill desde bordes para limpiar fondo blanco y halo gris neutro exterior
  const isExteriorBg = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let qHead = 0;
  let qTail = 0;

  const canFloodAsBackground = (idx: number): boolean => {
    const p = idx * 4;
    const r = imgData[p];
    const g = imgData[p + 1];
    const b = imgData[p + 2];
    const a = imgData[p + 3];
    if (a < 32) return true;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    if (layerRole === 'body') {
      const warmthRB = r - b;
      return sat < 26 && warmthRB < 16 && lum > 95;
    } else {
      return lum > 236 && sat < 28;
    }
  };

  const enqueueIfBg = (x: number, y: number) => {
    if (x < 0 || x >= gridW || y < 0 || y >= gridH) return;
    const idx = y * gridW + x;
    if (isExteriorBg[idx] === 1) return;
    if (canFloodAsBackground(idx)) {
      isExteriorBg[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  for (let x = 0; x < gridW; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, gridH - 1);
  }
  for (let y = 0; y < gridH; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(gridW - 1, y);
  }

  while (qHead < qTail) {
    const curr = queue[qHead++];
    const cx = curr % gridW;
    const cy = (curr - cx) / gridW;
    enqueueIfBg(cx + 1, cy);
    enqueueIfBg(cx - 1, cy);
    enqueueIfBg(cx, cy + 1);
    enqueueIfBg(cx, cy - 1);
  }

  const activeMask = new Uint8Array(totalPixels);
  const rawDepth = new Float32Array(totalPixels);

  for (let idx = 0; idx < totalPixels; idx++) {
    if (isExteriorBg[idx] === 1) continue;
    const p = idx * 4;
    const r = imgData[p];
    const g = imgData[p + 1];
    const b = imgData[p + 2];
    const a = imgData[p + 3];
    if (a < 35) continue;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const warmthRB = r - b;

    if (layerRole === 'body') {
      if (sat < 19 && warmthRB < 13 && lum > 105) continue;
    } else {
      if (lum > 240 && sat < 22) continue;
    }

    activeMask[idx] = 1;
    const lumNorm = lum / 255.0;
    const satNorm = sat / 255.0;
    rawDepth[idx] = Math.min(1.0, lumNorm * 0.65 + satNorm * 0.45);
  }

  if (layerRole === 'body') {
    const erodedMask = new Uint8Array(activeMask);
    for (let y = 1; y < gridH - 1; y++) {
      for (let x = 1; x < gridW - 1; x++) {
        const idx = y * gridW + x;
        if (!activeMask[idx]) continue;
        const p = idx * 4;
        const r = imgData[p];
        const b = imgData[p + 2];
        const touchesBg =
          !activeMask[idx - 1] ||
          !activeMask[idx + 1] ||
          !activeMask[idx - gridW] ||
          !activeMask[idx + gridW];
        if (touchesBg && r - b < 24) {
          erodedMask[idx] = 0;
        }
      }
    }
    activeMask.set(erodedMask);
  }

  // 2. Suavizado bilateral Lo Shu 3x3
  const smoothedDepth = new Float32Array(rawDepth);
  for (let pass = 0; pass < 2; pass++) {
    const nextDepth = new Float32Array(totalPixels);
    for (let y = 1; y < gridH - 1; y++) {
      for (let x = 1; x < gridW - 1; x++) {
        const idx = y * gridW + x;
        if (!activeMask[idx]) continue;
        let weightedSum = 0;
        let weightTotal = 0;
        const centerZ = smoothedDepth[idx];

        for (let ky = -1; ky <= 1; ky++) {
          const rowBase = (y + ky) * gridW;
          const mRow = (ky + 1) * 3;
          for (let kx = -1; kx <= 1; kx++) {
            const nIdx = rowBase + (x + kx);
            if (!activeMask[nIdx]) continue;
            const mWeight = LO_SHU_3X3_WEIGHTS[mRow + (kx + 1)];
            const zDiff = smoothedDepth[nIdx] - centerZ;
            const bilateral = 1.0 / (1.0 + zDiff * zDiff * 16.0);
            const wFinal = (mWeight / LO_SHU_TOTAL_SUM) * bilateral;
            weightedSum += smoothedDepth[nIdx] * wFinal;
            weightTotal += wFinal;
          }
        }
        nextDepth[idx] = weightTotal > 0 ? weightedSum / weightTotal : centerZ;
      }
    }
    smoothedDepth.set(nextDepth);
  }

  // 3. Generación de Vóxeles con vectores de Efecto Dominó y Colisión Espacial
  const vertices: VolumetricVoxelVertex[] = [];
  const linePairs: [number, number][] = [];
  const frontIndexMap = new Int32Array(totalPixels).fill(-1);

  const pushVoxel = (
    wx: number,
    wy: number,
    wz: number,
    r: number,
    g: number,
    b: number,
    region: VolumetricVoxelVertex['region'],
    isThoracicWindow: boolean
  ) => {
    // Nodo central de referencia según la capa/región para el inflado por desplazamiento de vóxeles
    let refNode = NODE_BODY_ROOT;
    if (layerRole === 'lungs') {
      refNode = wx < 0 ? NODE_LUNG_LEFT : NODE_LUNG_RIGHT;
    } else if (layerRole === 'heart') {
      refNode = NODE_HEART_CENTER;
    } else if (region === 'thorax') {
      refNode = THORAX_LIMIT_CENTER;
    }

    const dx = wx - refNode.x;
    const dy = wy - refNode.y;
    const dz = wz - refNode.z;
    const distFromLayerNode = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const invDist = distFromLayerNode > 1e-4 ? 1.0 / distFromLayerNode : 0.0;

    // Vector hacia el Nodo Central del Corazón (para colisión por espacio Corazón -> Pulmón y Corazón -> Tórax)
    const hdx = wx - NODE_HEART_CENTER.x;
    const hdy = wy - NODE_HEART_CENTER.y;
    const hdz = wz - NODE_HEART_CENTER.z;
    const distFromHeartNode = Math.sqrt(hdx * hdx + hdy * hdy + hdz * hdz);
    const invHeartDist = distFromHeartNode > 1e-4 ? 1.0 / distFromHeartNode : 0.0;

    // Sujeción a las paredes del contenedor torácico (0 en el núcleo del órgano, -> 1 cerca de la pared costal)
    const normTx = (wx - THORAX_LIMIT_CENTER.x) / THORAX_BASE_RX;
    const normTy = (wy - THORAX_LIMIT_CENTER.y) / THORAX_BASE_RY;
    const normTz = (wz - THORAX_LIMIT_CENTER.z) / THORAX_BASE_RZ;
    const radialEllipsoid = Math.sqrt(normTx * normTx + normTy * normTy + normTz * normTz);
    const wallAttachmentFactor = Math.max(0.15, Math.min(1.0, radialEllipsoid));

    vertices.push({
      baseX: wx,
      baseY: wy,
      baseZ: wz,
      r,
      g,
      b,
      region,
      isThoracicWindow,
      distFromLayerNode,
      dirX: dx * invDist,
      dirY: dy * invDist,
      dirZ: dz * invDist,
      distFromHeartNode,
      heartDirX: hdx * invHeartDist,
      heartDirY: hdy * invHeartDist,
      heartDirZ: hdz * invHeartDist,
      wallAttachmentFactor,
    });
  };

  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const idx = y * gridW + x;
      if (!activeMask[idx]) continue;

      const p = idx * 4;
      const r = imgData[p] / 255.0;
      const g = imgData[p + 1] / 255.0;
      const b = imgData[p + 2] / 255.0;

      const u = x / Math.max(1, gridW - 1) - 0.5;
      const v = 0.5 - y / Math.max(1, gridH - 1);

      const wx = centerX + u * spanX;
      const wy = centerY + v * spanY;
      const depthVal = smoothedDepth[idx];
      const wzFront = centerZ + (depthVal - 0.25) * extrusionZ;

      let region: VolumetricVoxelVertex['region'] = 'thorax';
      let isThoracicWindow = false;

      if (layerRole === 'body') {
        if (wy > 0.58) region = 'head';
        else if (wy < -0.14) region = wx < 0 ? 'leg_l' : 'leg_r';
        else if (Math.abs(wx) > 0.23) region = wx < 0 ? 'arm_l' : 'arm_r';
        else if (wy < 0.14) region = 'abdomen';
        else {
          region = 'thorax';
          if (Math.abs(wx) < 0.22 && wy >= 0.14 && wy <= 0.54) {
            isThoracicWindow = true;
          }
        }
      } else if (layerRole === 'lungs') {
        region = wx < centerX ? 'organ_l' : 'organ_r';
      } else {
        region = 'organ_c';
      }

      const vIdx = vertices.length;
      frontIndexMap[idx] = vIdx;
      pushVoxel(wx, wy, wzFront, r, g, b, region, isThoracicWindow);

      if (x > 0 && frontIndexMap[idx - 1] !== -1 && (x + y) % 2 === 0) {
        linePairs.push([frontIndexMap[idx - 1], vIdx]);
      }
      if (y > 0 && frontIndexMap[idx - gridW] !== -1 && (x + y) % 2 === 0) {
        linePairs.push([frontIndexMap[idx - gridW], vIdx]);
      }

      if (doubleSidedShell && (x + y) % 2 === 0) {
        const wzBack = centerZ - (depthVal - 0.18) * extrusionZ * 0.85;
        pushVoxel(wx, wy, wzBack, r * 0.82, g * 0.82, b * 0.82, region, false);
      }
    }
  }

  return { vertices, linePairs };
}

/**
 * Construye la Jaula / Contenedor Límite Torácico y los anillos de Nodos Centrales
 */
function buildThoracicContainerWireframe() {
  const verts: { x: number; y: number; z: number }[] = [];
  const lines: [number, number][] = [];
  const rings = 5;
  const segs = 18;

  for (let r = 0; r < rings; r++) {
    const v = (r / (rings - 1)) * Math.PI - Math.PI * 0.5;
    const cosV = Math.cos(v);
    const sinV = Math.sin(v);
    for (let s = 0; s < segs; s++) {
      const u = (s / segs) * Math.PI * 2;
      const x = THORAX_LIMIT_CENTER.x + THORAX_BASE_RX * cosV * Math.cos(u);
      const y = THORAX_LIMIT_CENTER.y + THORAX_BASE_RY * sinV;
      const z = THORAX_LIMIT_CENTER.z + THORAX_BASE_RZ * cosV * Math.sin(u);
      const idx = verts.length;
      verts.push({ x, y, z });
      const nextS = r * segs + ((s + 1) % segs);
      lines.push([idx, nextS]);
      if (r > 0) {
        lines.push([idx - segs, idx]);
      }
    }
  }
  return { verts, lines };
}

/**
 * Impone el Límite Espacial del Contenedor Torácico a cualquier vóxel de Pulmón o Corazón:
 * Si el inflado por desplazamiento de vóxeles alcanza la pared interna del tórax,
 * el vóxel queda contenido suavemente por la pared costal sin salirse del cuerpo.
 */
function clampVoxelInsideThoracicContainer(
  x: number,
  y: number,
  z: number,
  containerCenterY: number,
  rxLimit: number,
  ryLimit: number,
  rzLimit: number
): [number, number, number] {
  const dx = x - THORAX_LIMIT_CENTER.x;
  const dy = y - containerCenterY;
  const dz = z - THORAX_LIMIT_CENTER.z;

  const nx = dx / rxLimit;
  const ny = dy / ryLimit;
  const nz = dz / rzLimit;
  const rNorm = Math.sqrt(nx * nx + ny * ny + nz * nz);

  if (rNorm <= 1.0) {
    return [x, y, z];
  }
  // Compresión elástica suave contra la pared del contenedor (límite asintótico en 1.04)
  const clampedNorm = 1.0 + Math.tanh((rNorm - 1.0) * 2.5) * 0.04;
  const scale = clampedNorm / rNorm;
  return [
    THORAX_LIMIT_CENTER.x + dx * scale,
    containerCenterY + dy * scale,
    THORAX_LIMIT_CENTER.z + dz * scale,
  ];
}

function create4KVoxelPointsMaterial(pointSize: number, isSquareVoxel: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPointSize: { value: pointSize },
      uSquareMode: { value: isSquareVoxel ? 1.0 : 0.0 },
    },
    vertexShader: `
      attribute vec3 color;
      attribute float alphaAttr;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uPointSize;
      void main() {
        vColor = color;
        vAlpha = alphaAttr;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = uPointSize * (2.6 / max(0.6, -mvPosition.z));
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uSquareMode;
      void main() {
        if (vAlpha < 0.04) discard;
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        if (uSquareMode > 0.5) {
          float edge = max(abs(uv.x), abs(uv.y));
          if (edge > 0.96) discard;
          float bevel = 1.0 - smoothstep(0.72, 0.96, edge) * 0.22;
          float highlight = max(0.0, -uv.x * 0.12 - uv.y * 0.12);
          gl_FragColor = vec4((vColor + highlight) * bevel, vAlpha);
        } else {
          float r2 = dot(uv, uv);
          if (r2 > 1.0) discard;
          float shade = 1.0 - r2 * 0.28;
          gl_FragColor = vec4(vColor * shade, vAlpha);
        }
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });
}

export const PepeEscarabajoView: React.FC<PepeEscarabajoViewProps> = ({
  onNavigateToPhoto3D,
}) => {
  const mount3DRef = useRef<HTMLDivElement | null>(null);
  const oscCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputBodyRef = useRef<HTMLInputElement | null>(null);
  const fileInputLungsRef = useRef<HTMLInputElement | null>(null);
  const fileInputHeartRef = useRef<HTMLInputElement | null>(null);

  const bodyCloudRef = useRef<LayerHologramCloud>({ vertices: [], linePairs: [] });
  const lungsCloudRef = useRef<LayerHologramCloud>({ vertices: [], linePairs: [] });
  const heartCloudRef = useRef<LayerHologramCloud>({ vertices: [], linePairs: [] });
  const thoraxCageRef = useRef(buildThoracicContainerWireframe());

  const loadedImagesRef = useRef<{
    body: HTMLImageElement | null;
    lungs: HTMLImageElement | null;
    heart: HTMLImageElement | null;
  }>({
    body: null,
    lungs: null,
    heart: null,
  });

  const [isLoading4KPreset, setIsLoading4KPreset] = useState<boolean>(true);
  const [samplingRes, setSamplingRes] = useState<128 | 160 | 192>(192);
  const [textureStyle, setTextureStyle] = useState<HoloTextureStyle>('voxels_4k');
  // Mayor transparencia en el cuerpo y en la red del torso por defecto para no ocultar la imagen
  const [bodyGeneralAlpha, setBodyGeneralAlpha] = useState<number>(0.38);
  const [thoracicWindowAlpha, setThoracicWindowAlpha] = useState<number>(0.10);
  const [cageOpacity, setCageOpacity] = useState<number>(0.05); // 5% por defecto: sutil halo cristalino que no oculta la imagen
  const [cageColorHex, setCageColorHex] = useState<string>('#64748b'); // Pizarra cristal suave por defecto
  const [meshRebuildTrigger, setMeshRebuildTrigger] = useState<number>(0);

  const [showMotherBody, setShowMotherBody] = useState<boolean>(true);
  const [showThoraxLimits, setShowThoraxLimits] = useState<boolean>(true);
  const [showLungsHolo, setShowLungsHolo] = useState<boolean>(true);
  const [showHeartHolo, setShowHeartHolo] = useState<boolean>(true);

  const visibilityRef = useRef({
    showMotherBody: true,
    showThoraxLimits: true,
    showLungsHolo: true,
    showHeartHolo: true,
    textureStyle: 'voxels_4k' as HoloTextureStyle,
    bodyGeneralAlpha: 0.38,
    thoracicWindowAlpha: 0.10,
    cageOpacity: 0.05,
    cageColorHex: '#64748b',
  });

  useEffect(() => {
    visibilityRef.current = {
      showMotherBody,
      showThoraxLimits,
      showLungsHolo,
      showHeartHolo,
      textureStyle,
      bodyGeneralAlpha,
      thoracicWindowAlpha,
      cageOpacity,
      cageColorHex,
    };
  }, [
    showMotherBody,
    showThoraxLimits,
    showLungsHolo,
    showHeartHolo,
    textureStyle,
    bodyGeneralAlpha,
    thoracicWindowAlpha,
    cageOpacity,
    cageColorHex,
  ]);

  // ─── CONDICIÓN DE RESCATE POR CAMPO 15 (SIMBIOSIS PULMÓN -> CORAZÓN) ───
  const [rescueCondition, setRescueCondition] =
    useState<Campo15RescueCondition>('auto_rescue_contained');
  const [harmonyStatus, setHarmonyStatus] = useState<Campo15HarmonyStatus>('IDLE_NORMAL');
  const [rescueCount, setRescueCount] = useState<number>(0);

  // Parámetros fisiológicos y de control interactivo
  const [agitationPct, setAgitationPct] = useState<number>(28);
  const [oxygenPct, setOxygenPct] = useState<number>(97);
  const [energyReservePct, setEnergyReservePct] = useState<number>(100);
  const [bodyTempC, setBodyTempC] = useState<number>(36.6);
  const [isJumping, setIsJumping] = useState<boolean>(false);
  const [jumpMode] = useState<'vibrar_cansancio' | 'salto_impulso'>('vibrar_cansancio');
  const [containerUnits, setContainerUnits] = useState<2000 | 2500>(2000);
  const [drainMultiplier, setDrainMultiplier] = useState<1 | 3 | 8>(3);

  // Telemetría de Simbiosis Cardiorrespiratoria en Tiempo Real (Pulsaciones/s y Oxígeno/s)
  const [symbiosisTelemetry, setSymbiosisTelemetry] = useState<SymbiosisLiveTelemetry>({
    pulsationsPerSec: 1.12,
    heartBpm: 67,
    breathsPerSec: 0.25,
    respRpm: 15.0,
    oxygenIntakePctPerSec: 2.42,
    oxygenIntakeMlPerSec: 6.1,
    vagalCounterweightHz: 0.18,
    symbiosisRatioBpmRpm: 4.47,
    heartRadiusCollision3D: 0.11,
    lungInflation3DPct: 0,
    lungGravityLagY: 0,
    heartGravityLagY: 0,
  });

  const stateRef = useRef({
    agitationPct: 28,
    oxygenPct: 97,
    energyReservePct: 100,
    bodyTempC: 36.6,
    isJumping: false,
    jumpMode: 'vibrar_cansancio' as 'vibrar_cansancio' | 'salto_impulso',
    containerUnits: 2000 as 2000 | 2500,
    drainMultiplier: 3 as 1 | 3 | 8,
    rescueCondition: 'auto_rescue_contained' as Campo15RescueCondition,
    harmonyStatus: 'IDLE_NORMAL' as Campo15HarmonyStatus,
    respPhaseRad: 0,
    heartPhaseRad: 0,
    jumpPhaseRad: 0,
    activeTimeSec: 0,
    // Variables cinemáticas de Gravedad Natural y Arrastre por Paredes del Contenedor
    containerY: 0,
    containerVelY: 0,
    lungCenterOffsetY: 0,
    lungVelY: 0,
    heartCenterOffsetY: 0,
    heartVelY: 0,
  });

  useEffect(() => {
    stateRef.current.agitationPct = agitationPct;
  }, [agitationPct]);

  useEffect(() => {
    stateRef.current.oxygenPct = oxygenPct;
  }, [oxygenPct]);

  useEffect(() => {
    stateRef.current.containerUnits = containerUnits;
  }, [containerUnits]);

  useEffect(() => {
    stateRef.current.drainMultiplier = drainMultiplier;
  }, [drainMultiplier]);

  useEffect(() => {
    stateRef.current.rescueCondition = rescueCondition;
  }, [rescueCondition]);

  const [liveEval, setLiveEval] = useState<CardioPulmonaryEvaluation>(() =>
    evaluateCardioPulmonaryPreset(28, 97, 0, 0, 0, 0, 100, 0, 999, 'vibrar_cansancio', 36.6, 2000)
  );

  const historyRef = useRef<
    {
      lung: number;
      heart: number;
      bodyJump: number;
      heartLag: number;
    }[]
  >([]);

  const rebuildAll3Layers = useCallback((res: 128 | 160 | 192) => {
    const imgs = loadedImagesRef.current;
    if (imgs.body) {
      bodyCloudRef.current = build4KHologramLayerFromImage(imgs.body, {
        gridW: res,
        gridH: res,
        spanX: 1.38,
        spanY: 2.02,
        centerX: 0.0,
        centerY: 0.0,
        centerZ: 0.0,
        extrusionZ: 0.24,
        layerRole: 'body',
        doubleSidedShell: true,
      });
    }
    if (imgs.lungs) {
      const lungRes = Math.round(res * 0.64);
      lungsCloudRef.current = build4KHologramLayerFromImage(imgs.lungs, {
        gridW: lungRes,
        gridH: lungRes,
        spanX: 0.42,
        spanY: 0.40,
        centerX: 0.0,
        centerY: 0.34,
        centerZ: 0.035,
        extrusionZ: 0.14,
        layerRole: 'lungs',
        doubleSidedShell: true,
      });
    }
    if (imgs.heart) {
      const heartRes = Math.round(res * 0.54);
      heartCloudRef.current = build4KHologramLayerFromImage(imgs.heart, {
        gridW: heartRes,
        gridH: heartRes,
        spanX: 0.21,
        spanY: 0.23,
        centerX: 0.048,
        centerY: 0.29,
        centerZ: 0.088,
        extrusionZ: 0.12,
        layerRole: 'heart',
        doubleSidedShell: true,
      });
    }
    setMeshRebuildTrigger((v) => v + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsLoading4KPreset(true);
    Promise.all([
      loadImageElement(PEPE_4K_BODY_URL),
      loadImageElement(PEPE_4K_LUNGS_URL),
      loadImageElement(PEPE_4K_HEART_URL),
    ])
      .then(([bodyImg, lungsImg, heartImg]) => {
        if (cancelled) return;
        loadedImagesRef.current = {
          body: bodyImg,
          lungs: lungsImg,
          heart: heartImg,
        };
        rebuildAll3Layers(samplingRes);
        setIsLoading4KPreset(false);
      })
      .catch(() => {
        if (!cancelled) setIsLoading4KPreset(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChangeResolution = (newRes: 128 | 160 | 192) => {
    setSamplingRes(newRes);
    rebuildAll3Layers(newRes);
  };

  const handleReplaceLayerImage = (
    layerKey: 'body' | 'lungs' | 'heart',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        loadedImagesRef.current[layerKey] = img;
        rebuildAll3Layers(samplingRes);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleRestoreDefault3Images = useCallback(() => {
    Promise.all([
      loadImageElement(PEPE_4K_BODY_URL),
      loadImageElement(PEPE_4K_LUNGS_URL),
      loadImageElement(PEPE_4K_HEART_URL),
    ]).then(([bodyImg, lungsImg, heartImg]) => {
      loadedImagesRef.current = {
        body: bodyImg,
        lungs: lungsImg,
        heart: heartImg,
      };
      rebuildAll3Layers(samplingRes);
    });
  }, [rebuildAll3Layers, samplingRes]);

  const handleFeedHuman = useCallback(() => {
    stateRef.current.energyReservePct = 100;
    stateRef.current.bodyTempC = 36.6;
    stateRef.current.agitationPct = 20;
    stateRef.current.oxygenPct = 98;
    stateRef.current.activeTimeSec = 0;
    stateRef.current.harmonyStatus = 'IDLE_NORMAL';
    setEnergyReservePct(100);
    setBodyTempC(36.6);
    setAgitationPct(20);
    setOxygenPct(98);
    setHarmonyStatus('IDLE_NORMAL');
  }, []);

  const handleToggleJump = useCallback(() => {
    const next = !stateRef.current.isJumping;
    stateRef.current.isJumping = next;
    setIsJumping(next);
    if (next) {
      stateRef.current.harmonyStatus = 'JUMPING_LOAD_RISING';
      setHarmonyStatus('JUMPING_LOAD_RISING');
      if (stateRef.current.agitationPct < 65) {
        stateRef.current.agitationPct = 74;
        setAgitationPct(74);
      }
    } else {
      stateRef.current.harmonyStatus = 'IDLE_NORMAL';
      setHarmonyStatus('IDLE_NORMAL');
    }
  }, []);

  const handleDemonstrateCampo15HarmonyOrCollapse = useCallback(() => {
    if (stateRef.current.energyReservePct < 45) {
      stateRef.current.energyReservePct = 64;
      setEnergyReservePct(64);
    }
    stateRef.current.isJumping = true;
    stateRef.current.agitationPct = 86;
    stateRef.current.oxygenPct = 82;
    stateRef.current.bodyTempC = 37.85;
    stateRef.current.drainMultiplier = 3;
    stateRef.current.harmonyStatus = 'JUMPING_LOAD_RISING';
    setIsJumping(true);
    setAgitationPct(86);
    setOxygenPct(82);
    setBodyTempC(37.85);
    setDrainMultiplier(3);
    setHarmonyStatus('JUMPING_LOAD_RISING');
  }, []);

  // ==========================================================================
  // MOTOR WEBGL THREE.JS: EFECTO DOMINÓ PÍXEL A PÍXEL, COLISIÓN ESPACIAL Y SIMBIOSIS
  // ==========================================================================
  useEffect(() => {
    const container = mount3DRef.current;
    if (!container) return;

    const width = container.clientWidth || 680;
    const height = container.clientHeight || 480;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030712);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    let camYaw = 0.18;
    let camPitch = 0.08;
    let camDist = 2.65;

    const updateCameraPos = () => {
      camera.position.set(
        camDist * Math.sin(camYaw) * Math.cos(camPitch),
        0.04 + camDist * Math.sin(camPitch),
        camDist * Math.cos(camYaw) * Math.cos(camPitch)
      );
      camera.lookAt(0, 0.04, 0);
    };
    updateCameraPos();

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Plataforma Holográfica de Base (Eje 0)
    const gridRingGeo = new THREE.RingGeometry(0.18, 0.92, 48, 4);
    gridRingGeo.rotateX(-Math.PI / 2);
    const gridRingMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      wireframe: true,
      transparent: true,
      opacity: 0.25,
    });
    const floorRing = new THREE.Mesh(gridRingGeo, gridRingMat);
    floorRing.position.y = -0.99;
    scene.add(floorRing);

    const isSquareVoxel = visibilityRef.current.textureStyle !== 'points_4k';
    const pointScaleBase = samplingRes === 192 ? 4.4 : samplingRes === 160 ? 5.2 : 6.2;

    // ─── 1. CAPA 0: CUERPO MUSCULAR 4K (IMAGEN 1 — CONTENEDOR TRANSLÚCIDO) ───
    const bodyCloud = bodyCloudRef.current;
    const bodyCount = bodyCloud.vertices.length;
    const bodyPositions = new Float32Array(bodyCount * 3);
    const bodyColors = new Float32Array(bodyCount * 3);
    const bodyAlphas = new Float32Array(bodyCount);

    for (let i = 0; i < bodyCount; i++) {
      const v = bodyCloud.vertices[i];
      bodyPositions[i * 3] = v.baseX;
      bodyPositions[i * 3 + 1] = v.baseY;
      bodyPositions[i * 3 + 2] = v.baseZ;
      bodyColors[i * 3] = v.r;
      bodyColors[i * 3 + 1] = v.g;
      bodyColors[i * 3 + 2] = v.b;
      bodyAlphas[i] = v.isThoracicWindow
        ? visibilityRef.current.thoracicWindowAlpha
        : visibilityRef.current.bodyGeneralAlpha;
    }

    const bodyGeo = new THREE.BufferGeometry();
    bodyGeo.setAttribute('position', new THREE.BufferAttribute(bodyPositions, 3));
    bodyGeo.setAttribute('color', new THREE.BufferAttribute(bodyColors, 3));
    bodyGeo.setAttribute('alphaAttr', new THREE.BufferAttribute(bodyAlphas, 1));
    const bodyMat = create4KVoxelPointsMaterial(pointScaleBase, isSquareVoxel);
    const bodyPointsMesh = new THREE.Points(bodyGeo, bodyMat);
    bodyPointsMesh.renderOrder = 3;
    scene.add(bodyPointsMesh);

    // ─── 2. LÍMITE DEL CONTENEDOR TORÁCICO Y NODOS CENTRALES DE DISPARO DOMINÓ ───
    const cageData = thoraxCageRef.current;
    const cageLinePositions = new Float32Array(cageData.lines.length * 6);
    const cageLinesGeo = new THREE.BufferGeometry();
    cageLinesGeo.setAttribute('position', new THREE.BufferAttribute(cageLinePositions, 3));
    const cageLinesMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(visibilityRef.current.cageColorHex),
      transparent: true,
      opacity: visibilityRef.current.cageOpacity,
    });
    const cageLinesMesh = new THREE.LineSegments(cageLinesGeo, cageLinesMat);
    scene.add(cageLinesMesh);

    // 4 Nodos Centrales que disparan el Efecto Dominó: Cuerpo (0), Pulmón Izq (1), Pulmón Der (2), Corazón (3)
    const centralNodesPositions = new Float32Array(4 * 3);
    const centralNodesColors = new Float32Array([
      0.98, 0.8, 0.08,  // Nodo Central Cuerpo (Ámbar)
      0.13, 0.83, 0.93, // Nodo Central Pulmón Izq (Cian)
      0.13, 0.83, 0.93, // Nodo Central Pulmón Der (Cian)
      1.0, 0.25, 0.45,  // Nodo Central Corazón (Rosa)
    ]);
    const centralNodesGeo = new THREE.BufferGeometry();
    centralNodesGeo.setAttribute('position', new THREE.BufferAttribute(centralNodesPositions, 3));
    centralNodesGeo.setAttribute('color', new THREE.BufferAttribute(centralNodesColors, 3));
    const centralNodesMat = new THREE.PointsMaterial({
      size: 0.024,
      vertexColors: true,
      transparent: true,
      opacity: 0.35,
      depthTest: false,
    });
    const centralNodesMesh = new THREE.Points(centralNodesGeo, centralNodesMat);
    centralNodesMesh.renderOrder = 5;
    scene.add(centralNodesMesh);

    // ─── 3. CAPA 2: PULMONES BRONQUIALES 4K (INFLADO DE VÓXELES + LÍMITE TORÁCICO) ───
    const lungsCloud = lungsCloudRef.current;
    const lungsCount = lungsCloud.vertices.length;
    const lungsPositions = new Float32Array(lungsCount * 3);
    const lungsColors = new Float32Array(lungsCount * 3);
    const lungsAlphas = new Float32Array(lungsCount);

    for (let i = 0; i < lungsCount; i++) {
      const v = lungsCloud.vertices[i];
      lungsPositions[i * 3] = v.baseX;
      lungsPositions[i * 3 + 1] = v.baseY;
      lungsPositions[i * 3 + 2] = v.baseZ;
      lungsColors[i * 3] = v.r;
      lungsColors[i * 3 + 1] = v.g;
      lungsColors[i * 3 + 2] = v.b;
      lungsAlphas[i] = 0.96;
    }

    const lungsGeo = new THREE.BufferGeometry();
    lungsGeo.setAttribute('position', new THREE.BufferAttribute(lungsPositions, 3));
    lungsGeo.setAttribute('color', new THREE.BufferAttribute(lungsColors, 3));
    lungsGeo.setAttribute('alphaAttr', new THREE.BufferAttribute(lungsAlphas, 1));
    const lungsMat = create4KVoxelPointsMaterial(pointScaleBase * 1.12, isSquareVoxel);
    lungsMat.depthWrite = true;
    const lungsPointsMesh = new THREE.Points(lungsGeo, lungsMat);
    lungsPointsMesh.renderOrder = 1;
    scene.add(lungsPointsMesh);

    // ─── 4. CAPA 3: CORAZÓN SISTÓLICO 4K (PÁLPITO + COLISIÓN ESPACIAL HACIA PULMÓN Y TÓRAX) ───
    const heartCloud = heartCloudRef.current;
    const heartCount = heartCloud.vertices.length;
    const heartPositions = new Float32Array(heartCount * 3);
    const heartColors = new Float32Array(heartCount * 3);
    const heartAlphas = new Float32Array(heartCount);

    for (let i = 0; i < heartCount; i++) {
      const v = heartCloud.vertices[i];
      heartPositions[i * 3] = v.baseX;
      heartPositions[i * 3 + 1] = v.baseY;
      heartPositions[i * 3 + 2] = v.baseZ;
      heartColors[i * 3] = v.r;
      heartColors[i * 3 + 1] = v.g;
      heartColors[i * 3 + 2] = v.b;
      heartAlphas[i] = 1.0;
    }

    const heartGeo = new THREE.BufferGeometry();
    heartGeo.setAttribute('position', new THREE.BufferAttribute(heartPositions, 3));
    heartGeo.setAttribute('color', new THREE.BufferAttribute(heartColors, 3));
    heartGeo.setAttribute('alphaAttr', new THREE.BufferAttribute(heartAlphas, 1));
    const heartMat = create4KVoxelPointsMaterial(pointScaleBase * 1.2, isSquareVoxel);
    heartMat.depthWrite = true;
    const heartPointsMesh = new THREE.Points(heartGeo, heartMat);
    heartPointsMesh.renderOrder = 2;
    scene.add(heartPointsMesh);

    // Interacción de cámara con mouse
    let isPointerDown = false;
    let prevX = 0;
    let prevY = 0;

    const onMouseDown = (ev: MouseEvent) => {
      isPointerDown = true;
      prevX = ev.clientX;
      prevY = ev.clientY;
    };
    const onMouseUp = () => {
      isPointerDown = false;
    };
    const onMouseMove = (ev: MouseEvent) => {
      if (!isPointerDown) return;
      const dx = ev.clientX - prevX;
      const dy = ev.clientY - prevY;
      prevX = ev.clientX;
      prevY = ev.clientY;
      camYaw -= dx * 0.008;
      camPitch = Math.max(-0.68, Math.min(0.68, camPitch + dy * 0.006));
      updateCameraPos();
    };
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      camDist = Math.max(1.25, Math.min(4.8, camDist + ev.deltaY * 0.0018));
      updateCameraPos();
    };

    const domElem = renderer.domElement;
    domElem.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    domElem.addEventListener('wheel', onWheel, { passive: false });

    let animId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = stateRef.current;
      const vis = visibilityRef.current;

      const evaluation = evaluateCardioPulmonaryPreset(
        s.agitationPct,
        s.oxygenPct,
        s.respPhaseRad,
        s.heartPhaseRad,
        s.jumpPhaseRad,
        s.isJumping ? 1.0 : 0.0,
        s.energyReservePct,
        s.activeTimeSec,
        999.0,
        s.jumpMode,
        s.bodyTempC,
        s.containerUnits
      );

      // =========================================================================
      // 1. CONDICIÓN SIMBIÓTICA DE CAMPO 15: LA RESPIRACIÓN REGULARIZA EL PALPITAR
      // =========================================================================
      // En lugar de que el Campo 15 se agite al estabilizar las pulsaciones,
      // cada expansión pulmonar (lungExpansionNorm) transfiere oxígeno por segundo (O2/s)
      // y genera un CONTRAPESO VAGAL directo que frena de manera orgánica la frecuencia cardíaca.
      let effectiveRespFreqHz = evaluation.respFreqHz;
      let vagalCounterweightHz = 0.0;
      let oxygenIntakePctPerSec = 0.0;

      if (!evaluation.campo15State.isCollapsed) {
        const isFatigueOverload =
          evaluation.campo15State.campo15Load >= 13.8 ||
          s.energyReservePct <= 38 ||
          s.bodyTempC >= 38.0;

        if (s.isJumping && s.rescueCondition === 'auto_rescue_contained' && isFatigueOverload) {
          // Campo 15 detiene el salto por fatiga e inicia la regulación respiratoria serena
          s.isJumping = false;
          s.harmonyStatus = 'HARMONIZING_BREATH_TO_LOWER_BPM';
          setIsJumping(false);
          setHarmonyStatus('HARMONIZING_BREATH_TO_LOWER_BPM');
          setRescueCount((c) => c + 1);
        }

        // En modo de rescate o reposo, la frecuencia respiratoria NO se acelera:
        // se serena hacia un ritmo profundo y estable (~0.23 Hz = 13.8 RPM) que actúa como marcapasos regulador.
        if (s.harmonyStatus === 'HARMONIZING_BREATH_TO_LOWER_BPM') {
          effectiveRespFreqHz = 0.22 + 0.08 * (s.agitationPct / 100.0);
        }

        // Tasa instantánea de Oxígeno por Segundo (O2/s) inyectada por la expansión pulmonar actual:
        // Proporcional a la apertura alveolar (lungExpansionNorm) y a la frecuencia respiratoria.
        oxygenIntakePctPerSec =
          (0.65 + 1.85 * evaluation.lungExpansionNorm) * effectiveRespFreqHz * 4.2;

        // Contrapeso Simbiótico: el oxígeno entrante por segundo y la exhalación pulmonar
        // ejercen un freno natural sobre las pulsaciones por segundo (Hz) del corazón:
        const exhalationCalmFactor = 0.5 * (1.0 - Math.sin(s.respPhaseRad)); // Máximo al exhalar
        vagalCounterweightHz =
          (s.oxygenPct / 100.0) *
          (0.16 + 0.28 * exhalationCalmFactor) *
          (s.isJumping ? 0.35 : 1.15);

        if (s.harmonyStatus === 'HARMONIZING_BREATH_TO_LOWER_BPM') {
          // La respiración oxigena la sangre y el contrapeso simbiótico desacelera suavemente el ritmo cardíaco
          s.oxygenPct = Math.min(99, s.oxygenPct + oxygenIntakePctPerSec * dt * 0.85);
          const naturalBpmDecel = (4.8 + 6.5 * evaluation.lungExpansionNorm) * dt;
          s.agitationPct = Math.max(15, s.agitationPct - naturalBpmDecel);
          s.bodyTempC = Math.max(36.6, s.bodyTempC - dt * 0.32);

          if (s.agitationPct <= 18 && s.oxygenPct >= 96 && s.bodyTempC <= 36.85) {
            s.harmonyStatus = 'CONTAINED_EQUILIBRIUM_ACHIEVED';
            setHarmonyStatus('CONTAINED_EQUILIBRIUM_ACHIEVED');
          }
        }

        // Frecuencia cardíaca regulada por la simbiosis pulmonar (sin agitaciones bruscas)
        const regulatedHeartFreqHz = Math.max(
          0.95,
          evaluation.heartTotalFreqHz - vagalCounterweightHz
        );

        s.respPhaseRad =
          (s.respPhaseRad + dt * Math.PI * 2 * Math.max(0.12, effectiveRespFreqHz)) %
          (Math.PI * 2);
        s.heartPhaseRad =
          (s.heartPhaseRad + dt * Math.PI * 2 * regulatedHeartFreqHz) %
          (Math.PI * 2);

        if (s.isJumping) {
          s.jumpPhaseRad = (s.jumpPhaseRad + dt * 5.6) % (Math.PI * 2);
          s.activeTimeSec += dt;

          const drainRate =
            evaluation.campo15State.totalEnergyDrainPctPerSec * 0.22 * s.drainMultiplier;
          s.energyReservePct = Math.max(0, s.energyReservePct - drainRate * dt);

          const heatGain = evaluation.campo15State.pulseToHeatFluxCPerSec * 0.42;
          const lungCooling = effectiveRespFreqHz * 0.14;
          s.bodyTempC = Math.max(
            36.5,
            Math.min(41.5, s.bodyTempC + (heatGain - lungCooling) * dt)
          );
        } else {
          // Al detener el salto, la fase de salto decae suavemente a 0 por gravedad natural
          s.jumpPhaseRad = s.jumpPhaseRad * Math.max(0, 1.0 - dt * 6.0);
          s.bodyTempC = Math.max(36.6, s.bodyTempC - dt * 0.24);
        }
      } else {
        if (s.harmonyStatus !== 'COLLAPSED_BY_FATIGUE') {
          s.harmonyStatus = 'COLLAPSED_BY_FATIGUE';
          setHarmonyStatus('COLLAPSED_BY_FATIGUE');
        }
      }

      // =========================================================================
      // 2. GRAVEDAD NATURAL Y ARRASTRE SECUENCIAL POR PAREDES DEL CONTENEDOR
      // =========================================================================
      // El Nodo Central del Cuerpo dispara el salto Y_contenedor(t).
      // Los Pulmones y el Corazón están sujetos a las paredes del contenedor torácico
      // pero poseen masa e inercia gravitacional: caen por gravedad natural (-g) y son
      // arrastrados secuencialmente por las paredes del tórax sin salirse de sus límites.
      const fa = evaluation.fractalAnchor;
      const targetContainerY = s.isJumping ? fa.bodyDeltaY3D * 1.85 : 0.0;
      const prevContainerY = s.containerY;
      s.containerY += (targetContainerY - s.containerY) * Math.min(1.0, dt * 18.0);
      s.containerVelY = (s.containerY - prevContainerY) / Math.max(0.001, dt);

      const naturalGravity = 1.65; // Gravedad natural actuando sobre los órganos suspendidos
      // A) Pulmones: arrastrados por la pared del contenedor torácico (rigidez k=42, amortiguación c=9.5)
      const lungRelY = s.lungCenterOffsetY - s.containerY;
      const lungSpringForce = -42.0 * lungRelY - 9.5 * (s.lungVelY - s.containerVelY);
      const lungGravityEffect = s.isJumping ? -naturalGravity * 0.18 : - lungRelY * 12.0;
      s.lungVelY += (lungSpringForce + lungGravityEffect) * dt;
      s.lungCenterOffsetY += s.lungVelY * dt;
      // Límite de sujeción pleural dentro del contenedor torácico (±0.048 u)
      if (s.lungCenterOffsetY - s.containerY > 0.048) {
        s.lungCenterOffsetY = s.containerY + 0.048;
        s.lungVelY *= 0.4;
      } else if (s.lungCenterOffsetY - s.containerY < -0.048) {
        s.lungCenterOffsetY = s.containerY - 0.048;
        s.lungVelY *= 0.4;
      }

      // B) Corazón: arrastrado secuencialmente por los Pulmones y el Mediastino (efecto dominó Cuerpo -> Pulmón -> Corazón)
      const heartRelToLungY = s.heartCenterOffsetY - s.lungCenterOffsetY;
      const heartSpringForce = -34.0 * heartRelToLungY - 8.2 * (s.heartVelY - s.lungVelY);
      const heartGravityEffect = s.isJumping ? -naturalGravity * 0.24 : -heartRelToLungY * 10.0;
      s.heartVelY += (heartSpringForce + heartGravityEffect) * dt;
      s.heartCenterOffsetY += s.heartVelY * dt;
      // Límite de sujeción pericárdica dentro del contenedor torácico (±0.055 u respecto al pulmón)
      if (s.heartCenterOffsetY - s.lungCenterOffsetY > 0.055) {
        s.heartCenterOffsetY = s.lungCenterOffsetY + 0.055;
        s.heartVelY *= 0.4;
      } else if (s.heartCenterOffsetY - s.lungCenterOffsetY < -0.055) {
        s.heartCenterOffsetY = s.lungCenterOffsetY - 0.055;
        s.heartVelY *= 0.4;
      }

      historyRef.current.push({
        lung: evaluation.lungExpansionNorm,
        heart: evaluation.heartPulseNorm,
        bodyJump: Math.max(0, Math.min(1, s.containerY * 3.2)),
        heartLag: Math.max(0, Math.min(1, s.heartCenterOffsetY * 3.2)),
      });
      if (historyRef.current.length > 180) {
        historyRef.current.shift();
      }

      // =========================================================================
      // 3. INFLADO POR DESPLAZAMIENTO DE VÓXELES Y COLISIÓN POR ESPACIO (EFECTO DOMINÓ)
      // =========================================================================
      const isCollapsed = evaluation.campo15State.isCollapsed;

      // Límites dinámicos de la jaula torácica cuando los pulmones se inflan
      const breathInflation = evaluation.lungExpansionNorm;
      const currentThoraxRx = THORAX_BASE_RX * (1.0 + breathInflation * 0.22);
      const currentThoraxRy = THORAX_BASE_RY * (1.0 + breathInflation * 0.14);
      const currentThoraxRz = THORAX_BASE_RZ * (1.0 + breathInflation * 0.28);

      // Radio instantáneo de colisión por espacio del Corazón al palpitar:
      // El corazón se infla desde su Nodo Central y empuja todo lo que esté en su frontera espacial
      const heartPulse = evaluation.heartPulseNorm;
      const heartBaseRadius = 0.095;
      const heartCollisionRadius = heartBaseRadius * (1.0 + heartPulse * 0.44);
      const heartDisplacementAmp = 0.042 * heartPulse;

      // Amplitud de inflado por desplazamiento de vóxeles del Pulmón desde sus Nodos Bronquiales
      const lungVoxelInflationAmp = 0.058 * breathInflation;

      if (Math.floor(now / 120) !== Math.floor((now - 16) / 120)) {
        const regHz = Math.max(0.95, evaluation.heartTotalFreqHz - vagalCounterweightHz);
        const regBpm = regHz * 60.0;
        const effRpm = effectiveRespFreqHz * 60.0;
        setEnergyReservePct(Number(s.energyReservePct.toFixed(1)));
        setBodyTempC(Number(s.bodyTempC.toFixed(2)));
        setAgitationPct(Math.round(s.agitationPct));
        setOxygenPct(Math.round(s.oxygenPct));
        setLiveEval(evaluation);
        setSymbiosisTelemetry({
          pulsationsPerSec: Number(regHz.toFixed(2)),
          heartBpm: Math.round(regBpm),
          breathsPerSec: Number(effectiveRespFreqHz.toFixed(2)),
          respRpm: Number(effRpm.toFixed(1)),
          oxygenIntakePctPerSec: Number(oxygenIntakePctPerSec.toFixed(2)),
          oxygenIntakeMlPerSec: Number((oxygenIntakePctPerSec * 2.65).toFixed(1)),
          vagalCounterweightHz: Number(vagalCounterweightHz.toFixed(2)),
          symbiosisRatioBpmRpm: Number((regBpm / Math.max(1, effRpm)).toFixed(2)),
          heartRadiusCollision3D: Number(heartCollisionRadius.toFixed(3)),
          lungInflation3DPct: Math.round(breathInflation * 100),
          lungGravityLagY: Number((s.lungCenterOffsetY - s.containerY).toFixed(3)),
          heartGravityLagY: Number((s.heartCenterOffsetY - s.containerY).toFixed(3)),
        });
      }

      scene.background = new THREE.Color(
        isCollapsed
          ? 0x18060c
          : s.harmonyStatus === 'HARMONIZING_BREATH_TO_LOWER_BPM'
          ? 0x04131a
          : 0x030712
      );
      gridRingMat.color.setHex(
        isCollapsed
          ? 0xf43f5e
          : s.harmonyStatus === 'HARMONIZING_BREATH_TO_LOWER_BPM' ||
            s.harmonyStatus === 'CONTAINED_EQUILIBRIUM_ACHIEVED'
          ? 0x10b981
          : 0x0ea5e9
      );

      const squareModeVal = vis.textureStyle === 'points_4k' ? 0.0 : 1.0;
      bodyMat.uniforms.uSquareMode.value = squareModeVal;
      lungsMat.uniforms.uSquareMode.value = squareModeVal;
      heartMat.uniforms.uSquareMode.value = squareModeVal;

      bodyPointsMesh.visible = vis.showMotherBody;
      const isCageVisible = vis.showThoraxLimits && vis.cageOpacity > 0.005;
      cageLinesMesh.visible = isCageVisible;
      cageLinesMat.opacity = vis.cageOpacity;
      cageLinesMat.color.set(vis.cageColorHex);
      centralNodesMesh.visible = isCageVisible;
      centralNodesMat.opacity = Math.min(0.45, vis.cageOpacity * 5.0);
      lungsPointsMesh.visible = vis.showLungsHolo;
      heartPointsMesh.visible = vis.showHeartHolo;

      // Actualizar Posición de los 4 Nodos Centrales de Disparo Dominó
      centralNodesPositions[0] = NODE_BODY_ROOT.x;
      centralNodesPositions[1] = NODE_BODY_ROOT.y + s.containerY;
      centralNodesPositions[2] = NODE_BODY_ROOT.z;

      centralNodesPositions[3] = NODE_LUNG_LEFT.x;
      centralNodesPositions[4] = NODE_LUNG_LEFT.y + s.lungCenterOffsetY;
      centralNodesPositions[5] = NODE_LUNG_LEFT.z;

      centralNodesPositions[6] = NODE_LUNG_RIGHT.x;
      centralNodesPositions[7] = NODE_LUNG_RIGHT.y + s.lungCenterOffsetY;
      centralNodesPositions[8] = NODE_LUNG_RIGHT.z;

      centralNodesPositions[9] = NODE_HEART_CENTER.x;
      centralNodesPositions[10] = NODE_HEART_CENTER.y + s.heartCenterOffsetY;
      centralNodesPositions[11] = NODE_HEART_CENTER.z;
      centralNodesGeo.attributes.position.needsUpdate = true;

      // Actualizar Jaula de Límites del Contenedor Torácico
      if (cageLinesMesh.visible) {
        const scaleRx = currentThoraxRx / THORAX_BASE_RX;
        const scaleRy = currentThoraxRy / THORAX_BASE_RY;
        const scaleRz = currentThoraxRz / THORAX_BASE_RZ;
        for (let l = 0; l < cageData.lines.length; l++) {
          const [i0, i1] = cageData.lines[l];
          const v0 = cageData.verts[i0];
          const v1 = cageData.verts[i1];
          const b = l * 6;
          cageLinePositions[b] = THORAX_LIMIT_CENTER.x + (v0.x - THORAX_LIMIT_CENTER.x) * scaleRx;
          cageLinePositions[b + 1] =
            THORAX_LIMIT_CENTER.y + (v0.y - THORAX_LIMIT_CENTER.y) * scaleRy + s.containerY;
          cageLinePositions[b + 2] =
            THORAX_LIMIT_CENTER.z + (v0.z - THORAX_LIMIT_CENTER.z) * scaleRz;

          cageLinePositions[b + 3] =
            THORAX_LIMIT_CENTER.x + (v1.x - THORAX_LIMIT_CENTER.x) * scaleRx;
          cageLinePositions[b + 4] =
            THORAX_LIMIT_CENTER.y + (v1.y - THORAX_LIMIT_CENTER.y) * scaleRy + s.containerY;
          cageLinePositions[b + 5] =
            THORAX_LIMIT_CENTER.z + (v1.z - THORAX_LIMIT_CENTER.z) * scaleRz;
        }
        cageLinesGeo.attributes.position.needsUpdate = true;
      }

      // ─── A) CORAZÓN (CAPA 3): INFLADO SISTÓLICO POR DESPLAZAMIENTO DE VÓXELES DESDE SU NODO CENTRAL ───
      for (let i = 0; i < heartCount; i++) {
        const hv = heartCloud.vertices[i];
        if (isCollapsed) {
          heartPositions[i * 3] = hv.baseX;
          heartPositions[i * 3 + 1] = -0.52 + (hv.baseY - NODE_HEART_CENTER.y) * 0.6;
          heartPositions[i * 3 + 2] = hv.baseZ + 0.2;
          continue;
        }

        // Propagación dominó radial desde el Nodo Central del Corazón
        const dominoWave = Math.max(0.25, 1.0 - hv.distFromLayerNode * 2.2);
        const voxelPush = heartDisplacementAmp * dominoWave;

        // Arrastre secuencial píxel a píxel: los vóxeles más cercanos a la pared pericárdica siguen al contenedor,
        // los internos tienen la inercia gravitacional del corazón
        const pixelDragY =
          s.heartCenterOffsetY * (1.0 - 0.22 * (1.0 - hv.wallAttachmentFactor));

        const rawX = hv.baseX + hv.dirX * voxelPush;
        const rawY = hv.baseY + hv.dirY * voxelPush + pixelDragY;
        const rawZ = hv.baseZ + hv.dirZ * voxelPush + heartPulse * 0.018;

        // El corazón respeta el límite espacial del contenedor torácico
        const [cx, cy, cz] = clampVoxelInsideThoracicContainer(
          rawX,
          rawY,
          rawZ,
          THORAX_LIMIT_CENTER.y + s.containerY,
          currentThoraxRx * 0.88,
          currentThoraxRy * 0.88,
          currentThoraxRz * 0.92
        );

        heartPositions[i * 3] = cx;
        heartPositions[i * 3 + 1] = cy;
        heartPositions[i * 3 + 2] = cz;
      }
      heartGeo.attributes.position.needsUpdate = true;

      // ─── B) PULMONES (CAPA 2): INFLADO DE VÓXELES + COLISIÓN ESPACIAL DEL CORAZÓN + LÍMITE TORÁCICO ───
      for (let i = 0; i < lungsCount; i++) {
        const lv = lungsCloud.vertices[i];
        if (isCollapsed) {
          lungsPositions[i * 3] = lv.baseX;
          lungsPositions[i * 3 + 1] = -0.48 + (lv.baseY - THORAX_LIMIT_CENTER.y) * 0.6;
          lungsPositions[i * 3 + 2] = lv.baseZ + 0.18;
          continue;
        }

        // 1. Inflado por desplazamiento de vóxeles disparado desde el Nodo Central Bronquial (Izq o Der)
        // Los vóxeles se desplazan radialmente inflando el volumen pulmonar de forma orgánica
        const dominoBreathFactor = 0.55 + 0.45 * Math.sin(s.respPhaseRad - lv.distFromLayerNode * 3.5);
        const inflationPush = lungVoxelInflationAmp * (0.75 + 0.25 * dominoBreathFactor);

        let vx = lv.baseX + lv.dirX * inflationPush;
        let vy = lv.baseY + lv.dirY * (inflationPush * 0.78);
        let vz = lv.baseZ + lv.dirZ * (inflationPush * 1.15);

        // 2. Colisión por Espacio con el Corazón:
        // Si el vóxel del pulmón está cerca del radio de expansión sistólica del corazón,
        // el pálpito del corazón empuja físicamente esos vóxeles pulmonares en la misma proporción!
        if (lv.distFromHeartNode < heartCollisionRadius * 1.35) {
          const overlap = Math.max(0, 1.0 - lv.distFromHeartNode / (heartCollisionRadius * 1.35));
          const collisionPush = heartDisplacementAmp * overlap * 1.15;
          vx += lv.heartDirX * collisionPush;
          vy += lv.heartDirY * collisionPush;
          vz += lv.heartDirZ * collisionPush;
        }

        // 3. Arrastre secuencial píxel a píxel con gravedad natural:
        // Los vóxeles sujetos a la pared costal siguen a containerY; el interior del pulmón cae/sube con lungCenterOffsetY
        const pixelVerticalDrag =
          lv.wallAttachmentFactor * s.containerY +
          (1.0 - lv.wallAttachmentFactor) * s.lungCenterOffsetY;
        vy += pixelVerticalDrag;

        // 4. Límite del Contenedor Torácico: el pulmón se amolda a la pared interna de las costillas sin salirse
        const [clampedX, clampedY, clampedZ] = clampVoxelInsideThoracicContainer(
          vx,
          vy,
          vz,
          THORAX_LIMIT_CENTER.y + s.containerY,
          currentThoraxRx,
          currentThoraxRy,
          currentThoraxRz
        );

        lungsPositions[i * 3] = clampedX;
        lungsPositions[i * 3 + 1] = clampedY;
        lungsPositions[i * 3 + 2] = clampedZ;
      }
      lungsGeo.attributes.position.needsUpdate = true;

      // ─── C) CUERPO MUSCULAR (CAPA 0): PROPAGA SALTO PÍXEL A PÍXEL Y SE INFLA POR COLISIÓN DE PULMÓN Y CORAZÓN ───
      for (let i = 0; i < bodyCount; i++) {
        const v = bodyCloud.vertices[i];
        let x = v.baseX;
        let y = v.baseY;
        let z = v.baseZ;

        if (isCollapsed) {
          const sag = (v.baseY + 0.98) * 0.46;
          y = -0.95 + sag;
          z = v.baseZ + (v.region === 'head' || v.region === 'thorax' ? 0.22 : 0);
          x = v.baseX * 1.1;
        } else {
          // Desplazamiento vertical píxel a píxel desde el Nodo Central del Cuerpo:
          // cada fila de píxeles a distancia distFromLayerNode experimenta un micro-desfase de onda
          const pixelWaveLag = s.isJumping
            ? Math.sin(s.jumpPhaseRad - v.distFromLayerNode * 1.45) * 0.022
            : 0.0;
          y += s.containerY + pixelWaveLag;

          if (v.region === 'thorax') {
            // Efecto Dominó Pulmón -> Tórax:
            // Al inflarse los pulmones dentro de la caja torácica, empujan por colisión espacial
            // los vóxeles del pecho y costillas en la misma proporción!
            const chestInflationPush = lungVoxelInflationAmp * 0.88;
            x += v.dirX * chestInflationPush;
            y += v.dirY * (chestInflationPush * 0.35);
            z += v.dirZ * (chestInflationPush * 1.18);

            // Además, la zona precordial izquierda del pecho recibe el choque de punta del pálpito del Corazón
            if (v.distFromHeartNode < heartCollisionRadius * 1.45 && v.baseZ > 0) {
              const precordialImpact =
                Math.max(0, 1.0 - v.distFromHeartNode / (heartCollisionRadius * 1.45)) *
                heartDisplacementAmp *
                0.75;
              x += v.heartDirX * precordialImpact;
              z += Math.abs(v.heartDirZ) * precordialImpact;
            }
          } else if (v.region === 'abdomen') {
            // Respiración diafragmática suave hacia el abdomen superior
            if (v.baseY > -0.05) {
              z += Math.sign(z) * lungVoxelInflationAmp * 0.35;
            }
          } else if (v.region === 'arm_l' || v.region === 'arm_r') {
            const swing = s.isJumping ? Math.sin(s.jumpPhaseRad - v.distFromLayerNode * 1.8) * 0.08 : 0;
            y += swing;
            x += (v.region === 'arm_l' ? -1 : 1) * Math.abs(swing) * 0.14;
          } else if (v.region === 'leg_l' || v.region === 'leg_r') {
            const kneeFlex = s.isJumping ? Math.sin(s.jumpPhaseRad) * 0.06 : 0;
            if (v.baseY < -0.42) {
              z -= Math.abs(kneeFlex);
            }
          }
        }

        bodyPositions[i * 3] = x;
        bodyPositions[i * 3 + 1] = y;
        bodyPositions[i * 3 + 2] = z;
        bodyAlphas[i] = v.isThoracicWindow ? vis.thoracicWindowAlpha : vis.bodyGeneralAlpha;
      }
      bodyGeo.attributes.position.needsUpdate = true;
      bodyGeo.attributes.alphaAttr.needsUpdate = true;

      renderer.render(scene, camera);

      // Renderizar Osciloscopio de 4 canales
      const osc = oscCanvasRef.current;
      if (osc) {
        const octx = osc.getContext('2d');
        if (octx) {
          const OW = osc.width;
          const OH = osc.height;
          octx.fillStyle = '#050914';
          octx.fillRect(0, 0, OW, OH);

          octx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
          octx.lineWidth = 1;
          [0.25, 0.5, 0.75].forEach((f) => {
            octx.beginPath();
            octx.moveTo(0, OH * f);
            octx.lineTo(OW, OH * f);
            octx.stroke();
          });

          const hist = historyRef.current;
          if (hist.length > 1) {
            const drawTrace = (
              getter: (item: (typeof hist)[0]) => number,
              stroke: string,
              lineW: number
            ) => {
              octx.strokeStyle = stroke;
              octx.lineWidth = lineW;
              octx.beginPath();
              hist.forEach((h, idx) => {
                const x = (idx / 180) * OW;
                const y = OH - 10 - Math.max(0, Math.min(1, getter(h))) * (OH - 20);
                if (idx === 0) octx.moveTo(x, y);
                else octx.lineTo(x, y);
              });
              octx.stroke();
            };

            drawTrace((h) => h.lung, '#22d3ee', 2.0);
            drawTrace((h) => h.heart, '#f43f5e', 2.0);
            drawTrace((h) => h.bodyJump, '#facc15', 1.8);
            drawTrace((h) => h.heartLag, '#c084fc', 1.8);
          }
        }
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animId);
      domElem.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      domElem.removeEventListener('wheel', onWheel);
      bodyGeo.dispose();
      bodyMat.dispose();
      cageLinesGeo.dispose();
      cageLinesMat.dispose();
      centralNodesGeo.dispose();
      centralNodesMat.dispose();
      lungsGeo.dispose();
      lungsMat.dispose();
      heartGeo.dispose();
      heartMat.dispose();
      gridRingGeo.dispose();
      gridRingMat.dispose();
      renderer.dispose();
    };
  }, [meshRebuildTrigger, samplingRes]);

  const c15 = liveEval.campo15State;
  const verbs = liveEval.booleanVerbs;

  const total4KVoxels =
    bodyCloudRef.current.vertices.length +
    lungsCloudRef.current.vertices.length +
    heartCloudRef.current.vertices.length;

  return (
    <div className="space-y-5 text-slate-900">
      {/* CABECERA PRINCIPAL */}
      <div className="bg-slate-900 text-white border-2 border-cyan-500/60 rounded-2xl p-4 sm:p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400 text-cyan-200 text-xs font-mono font-bold">
                SIMBIOSIS PULMÓN ↔ CORAZÓN · COLISIÓN POR ESPACIO Y EFECTO DOMINÓ PÍXEL A PÍXEL
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-200 text-xs font-mono font-bold">
                Resolución {samplingRes}×{samplingRes} · {total4KVoxels.toLocaleString()} Vóxeles Volumétricos
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight mt-1.5 text-white">
              🧍🫀🫁 Sistema Anatómico Cardiorrespiratorio 4K: Inflado por Desplazamiento de Vóxeles, Límites Torácicos y Simbiosis Campo 15
            </h1>
            <p className="text-xs text-slate-300 font-mono mt-1">
              Cada movimiento nace desde <strong className="text-amber-300">Nodos Centrales</strong> en <strong className="text-cyan-300">Efecto Dominó</strong>: el Corazón palpita y empuja por colisión espacial al Pulmón; los Pulmones se inflan desplazando vóxeles dentro de los <strong className="text-sky-300">Límites del Tórax</strong> y expanden el pecho. Al saltar, las paredes del contenedor arrastran secuencialmente al Pulmón y al Corazón con <strong className="text-purple-300">gravedad natural</strong>, y la respiración regulariza el palpitar sin agitación.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputBodyRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleReplaceLayerImage('body', e)}
              className="hidden"
            />
            <input
              ref={fileInputLungsRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleReplaceLayerImage('lungs', e)}
              className="hidden"
            />
            <input
              ref={fileInputHeartRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleReplaceLayerImage('heart', e)}
              className="hidden"
            />

            <button
              onClick={() => fileInputBodyRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-amber-400/50 text-xs font-mono font-bold text-amber-200 cursor-pointer"
            >
              🧍 Cambiar Cuerpo
            </button>
            <button
              onClick={() => fileInputLungsRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-400/50 text-xs font-mono font-bold text-cyan-200 cursor-pointer"
            >
              🫁 Cambiar Pulmones
            </button>
            <button
              onClick={() => fileInputHeartRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-rose-400/50 text-xs font-mono font-bold text-rose-200 cursor-pointer"
            >
              🫀 Cambiar Corazón
            </button>
            <button
              onClick={handleRestoreDefault3Images}
              className="px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-mono font-black cursor-pointer shadow"
            >
              ↺ Restaurar 3 Imágenes 4K
            </button>
            {onNavigateToPhoto3D && (
              <button
                onClick={onNavigateToPhoto3D}
                className="px-2.5 py-1.5 rounded-lg bg-purple-500/30 hover:bg-purple-500/40 border border-purple-400 text-purple-200 text-xs font-mono font-bold cursor-pointer"
              >
                Ir a 03. Holograma →
              </button>
            )}
          </div>
        </div>

        {/* SELECTOR DESTACADO: CONDICIÓN DE SIMBIOSIS Y RESCATE POR CAMPO 15 */}
        <div className="mt-4 p-3.5 rounded-xl bg-slate-950/90 border-2 border-emerald-500/70 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-mono font-black text-emerald-300 flex items-center gap-2">
              <span>🛡️ CONDICIÓN DE SIMBIOSIS EN CAMPO 15 (LA RESPIRACIÓN REGULARIZA EL PALPITAR):</span>
              {rescueCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400 text-emerald-200 text-[11px]">
                  Estabilizaciones Simbióticas: {rescueCount}
                </span>
              )}
            </div>
            <button
              onClick={handleDemonstrateCampo15HarmonyOrCollapse}
              className="px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-mono text-xs font-black cursor-pointer shadow"
            >
              ▶ Probar Salto de Fatiga y Ver Simbiosis Respiración → Latido
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 font-mono text-xs">
            <button
              onClick={() => setRescueCondition('auto_rescue_contained')}
              className={`p-3 rounded-xl border-2 text-left transition cursor-pointer ${
                rescueCondition === 'auto_rescue_contained'
                  ? 'bg-emerald-950/80 border-emerald-400 text-emerald-100 shadow-lg'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between font-black text-sm">
                <span>✅ Opción 1: Rescate Simbiótico por Campo 15</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/30 text-emerald-200">
                  CONTRAPESO NATURAL
                </span>
              </div>
              <p className="text-[11px] text-slate-300 mt-1">
                Al detectar fatiga, el Campo 15 detiene el salto y <strong>la respiración se vuelve serena y profunda</strong> (sin agitarse), inyectando <strong>O₂ por segundo</strong> como contrapeso directo que desacelera las <strong>pulsaciones por segundo (P/s)</strong> del corazón.
              </p>
            </button>

            <button
              onClick={() => setRescueCondition('no_rescue_allow_collapse')}
              className={`p-3 rounded-xl border-2 text-left transition cursor-pointer ${
                rescueCondition === 'no_rescue_allow_collapse'
                  ? 'bg-rose-950/80 border-rose-400 text-rose-100 shadow-lg'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between font-black text-sm">
                <span>⚠️ Opción 2: Sin Rescate Automático (Forzar Fatiga)</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-rose-500/30 text-rose-200">
                  PERMITE COLAPSO 0%
                </span>
              </div>
              <p className="text-[11px] text-slate-300 mt-1">
                El modelo sigue saltando sin detenerse por Campo 15 hasta agotar la reserva basal en <strong>0% (Colapso Declarado)</strong>.
              </p>
            </button>
          </div>
        </div>
      </div>

      {/* CUERPO PRINCIPAL */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* COLUMNA IZQUIERDA (7 COLUMNAS): VISOR WEBGL 3D + TELEMETRÍA GRÁFICA DE SIMBIOSIS EN LIENZO */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="bg-slate-900 border-2 border-slate-700 rounded-2xl p-3 text-white shadow-lg">
            {/* BARRA SUPERIOR DEL VISOR */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 text-xs font-mono">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => setShowMotherBody((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer transition ${
                    showMotherBody
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-500'
                  }`}
                >
                  🧍 Cuerpo Contenedor
                </button>
                <button
                  onClick={() => setShowLungsHolo((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer transition ${
                    showLungsHolo
                      ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                      : 'bg-slate-950 border-slate-800 text-slate-500'
                  }`}
                >
                  🫁 Pulmones (Inflado Vóxeles)
                </button>
                <button
                  onClick={() => setShowHeartHolo((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer transition ${
                    showHeartHolo
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                      : 'bg-slate-950 border-slate-800 text-slate-500'
                  }`}
                >
                  🫀 Corazón (Colisión Espacial)
                </button>
                <button
                  onClick={() => setShowThoraxLimits((v) => !v)}
                  className={`px-2 py-1 rounded-lg border font-bold cursor-pointer transition ${
                    showThoraxLimits
                      ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                      : 'bg-slate-950 border-slate-800 text-slate-500'
                  }`}
                >
                  🕸️ Red Límite Tórax
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  value={samplingRes}
                  onChange={(e) => handleChangeResolution(Number(e.target.value) as 128 | 160 | 192)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-emerald-300 font-mono"
                >
                  <option value={192}>Resolución: 192 (4K)</option>
                  <option value={160}>Resolución: 160 (Alta)</option>
                  <option value={128}>Resolución: 128 (Rápida)</option>
                </select>

                <select
                  value={textureStyle}
                  onChange={(e) => setTextureStyle(e.target.value as HoloTextureStyle)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-cyan-300 font-mono"
                >
                  <option value="voxels_4k">Textura: Voxeles 4K</option>
                  <option value="points_4k">Textura: Esferas 4K</option>
                </select>
              </div>
            </div>

            {/* CONTROLES DE TRANSPARENCIA DEL CUERPO Y DE LA RED DEL TORSO */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-2 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-300">🧍 Opacidad Cuerpo:</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="range"
                    min={0.10}
                    max={0.95}
                    step={0.02}
                    value={bodyGeneralAlpha}
                    onChange={(e) => setBodyGeneralAlpha(Number(e.target.value))}
                    className="w-20 accent-amber-400"
                  />
                  <span className="text-amber-300 font-bold w-8">
                    {Math.round(bodyGeneralAlpha * 100)}%
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-300">🔍 Ventana Torácica:</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="range"
                    min={0.02}
                    max={0.80}
                    step={0.02}
                    value={thoracicWindowAlpha}
                    onChange={(e) => setThoracicWindowAlpha(Number(e.target.value))}
                    className="w-20 accent-cyan-400"
                  />
                  <span className="text-cyan-300 font-bold w-8">
                    {Math.round(thoracicWindowAlpha * 100)}%
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-300">🕸️ Transparencia Red:</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="range"
                    min={0.0}
                    max={0.30}
                    step={0.01}
                    value={cageOpacity}
                    onChange={(e) => setCageOpacity(Number(e.target.value))}
                    className="w-20 accent-sky-400"
                  />
                  <span className="text-sky-300 font-bold w-8">
                    {Math.round(cageOpacity * 100)}%
                  </span>
                </div>
              </div>
            </div>

            {/* PALETA DE COLOR DE LA RED DEL TORSO */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-2.5 py-1 rounded-lg bg-slate-950/70 border border-slate-800 text-[10px] font-mono">
              <span className="text-slate-400">Color Red Torácica:</span>
              <div className="flex flex-wrap items-center gap-1">
                {[
                  { label: 'Pizarra Cristal', hex: '#64748b' },
                  { label: 'Celeste Suave', hex: '#38bdf8' },
                  { label: 'Ámbar Tenue', hex: '#f59e0b' },
                  { label: 'Esmeralda', hex: '#10b981' },
                  { label: 'Violeta Aura', hex: '#a855f7' },
                ].map((col) => (
                  <button
                    key={col.hex}
                    onClick={() => setCageColorHex(col.hex)}
                    className={`px-2 py-0.5 rounded border transition cursor-pointer ${
                      cageColorHex === col.hex
                        ? 'border-white font-bold text-white bg-white/20'
                        : 'border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="inline-block w-2 h-2 rounded-full mr-1 align-middle"
                      style={{ backgroundColor: col.hex }}
                    />
                    {col.label}
                  </button>
                ))}
                <button
                  onClick={() => setCageOpacity(0.0)}
                  className={`px-2 py-0.5 rounded border text-[9px] cursor-pointer ${
                    cageOpacity === 0
                      ? 'bg-rose-500/20 border-rose-400 text-rose-300 font-bold'
                      : 'border-slate-800 text-slate-500 hover:text-slate-300'
                  }`}
                >
                  Ocultar Red (0%)
                </button>
              </div>
            </div>

            {/* LIENZO WEBGL THREE.JS CON CONTADOR GRÁFICO DE SIMBIOSIS INTEGRADO */}
            <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
              <div
                ref={mount3DRef}
                className="w-full h-[480px] cursor-grab active:cursor-grabbing"
              />

              {isLoading4KPreset && (
                <div className="absolute inset-0 bg-slate-950/85 flex items-center justify-center font-mono text-xs text-cyan-300">
                  Construyendo Holograma 4K con Nodos Centrales y Límites Torácicos...
                </div>
              )}

              {/* ═════════════════════════════════════════════════════════════════════════
                  CONTADOR GRÁFICO EN LIENZO: TELEMETRÍA DE SIMBIOSIS (PULSACIONES/S Y O2/S)
                 ═════════════════════════════════════════════════════════════════════════ */}
              <div className="absolute top-2.5 right-2.5 w-64 bg-slate-950/90 border border-cyan-500/50 rounded-xl p-2.5 text-[11px] font-mono shadow-2xl space-y-2 pointer-events-none">
                <div className="flex items-center justify-between border-b border-slate-800 pb-1">
                  <span className="font-black text-cyan-300 uppercase tracking-tight">
                    ⚡ Telemetría de Simbiosis (/s)
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold">
                    Razón {symbiosisTelemetry.symbiosisRatioBpmRpm}:1
                  </span>
                </div>

                {/* 1. Pulsaciones por Segundo (Corazón) */}
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-rose-300 font-bold">🫀 Pulsaciones / seg:</span>
                    <span className="text-white font-black">
                      {symbiosisTelemetry.pulsationsPerSec.toFixed(2)} P/s{' '}
                      <span className="text-rose-400 text-[10px]">
                        ({symbiosisTelemetry.heartBpm} BPM)
                      </span>
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-150"
                      style={{
                        width: `${Math.min(100, Math.round((symbiosisTelemetry.pulsationsPerSec / 2.8) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                {/* 2. Oxígeno por Segundo (Pulmones -> Sangre) */}
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-cyan-300 font-bold">🫁 Oxígeno / seg:</span>
                    <span className="text-white font-black">
                      +{symbiosisTelemetry.oxygenIntakePctPerSec.toFixed(2)} %O₂/s{' '}
                      <span className="text-cyan-400 text-[10px]">
                        ({symbiosisTelemetry.oxygenIntakeMlPerSec} mL/s)
                      </span>
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-600 to-emerald-400 transition-all duration-150"
                      style={{
                        width: `${Math.min(100, Math.round((symbiosisTelemetry.oxygenIntakePctPerSec / 3.8) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                {/* 3. Contrapeso Regulador (Respiración frena el Latido) */}
                <div className="pt-1 border-t border-slate-800/90 space-y-0.5 text-[10px]">
                  <div className="flex justify-between text-emerald-300">
                    <span>Contrapeso Respiratorio:</span>
                    <span className="font-bold">-{symbiosisTelemetry.vagalCounterweightHz.toFixed(2)} Hz al Latido</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Frecuencia Pulmonar:</span>
                    <span>
                      {symbiosisTelemetry.breathsPerSec.toFixed(2)} resp/s ({symbiosisTelemetry.respRpm} RPM)
                    </span>
                  </div>
                  <div className="flex justify-between text-amber-300">
                    <span>Radio Colisión Corazón:</span>
                    <span>R = {symbiosisTelemetry.heartRadiusCollision3D} u</span>
                  </div>
                </div>
              </div>

              {/* ETIQUETAS INFERIORES DE EFECTO DOMINÓ Y ARRASTRE GRAVITACIONAL */}
              <div className="absolute bottom-2.5 left-2.5 bg-slate-950/90 border border-slate-800 rounded-xl px-3 py-2 text-[11px] font-mono space-y-0.5 pointer-events-none max-w-md">
                <div className="text-amber-300 font-bold">
                  ● Dominó 1 (Nodo Cuerpo → Paredes Tórax): Salto Y={stateRef.current.containerY.toFixed(3)} u
                </div>
                <div className="text-cyan-300 font-bold">
                  ● Dominó 2 (Paredes → Pulmón con Gravedad): Inflado Vóxeles={symbiosisTelemetry.lungInflation3DPct}% · Desfase Grav ΔY={symbiosisTelemetry.lungGravityLagY} u
                </div>
                <div className="text-rose-400 font-bold">
                  ● Dominó 3 (Corazón ↔ Pulmón Colisión Espacial): {symbiosisTelemetry.pulsationsPerSec.toFixed(2)} P/s · Desfase Grav ΔY={symbiosisTelemetry.heartGravityLagY} u
                </div>
              </div>

              {harmonyStatus === 'HARMONIZING_BREATH_TO_LOWER_BPM' && !c15.isCollapsed && (
                <div className="absolute top-2.5 left-2.5 right-72 bg-emerald-950/95 border-2 border-emerald-400 text-emerald-100 px-3 py-2 rounded-xl shadow-2xl font-mono text-[11px]">
                  <div className="font-black text-emerald-300">
                    🛡️ SIMBIOSIS CAMPO 15 ACTIVA (SIN AGITACIÓN)
                  </div>
                  <div>
                    El salto se detuvo. La expansión pulmonar inyecta +{symbiosisTelemetry.oxygenIntakePctPerSec.toFixed(2)} %O₂/s y aplica un contrapeso de -{symbiosisTelemetry.vagalCounterweightHz.toFixed(2)} Hz regularizando el palpitar a {symbiosisTelemetry.pulsationsPerSec.toFixed(2)} P/s.
                  </div>
                </div>
              )}

              {c15.isCollapsed && (
                <div className="absolute top-2.5 left-2.5 right-72 bg-rose-600/95 border-2 border-white text-white px-3 py-2.5 rounded-xl shadow-2xl font-mono text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-black">
                      ⚠️ COLAPSO DECLARADO POR FATIGA (0 u)
                    </div>
                    <div className="text-[11px]">
                      Reserva agotada sin rescate automático. Pulsa Restaurar.
                    </div>
                  </div>
                  <button
                    onClick={handleFeedHuman}
                    className="px-2.5 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black cursor-pointer shrink-0"
                  >
                    🍎 Restaurar (+100%)
                  </button>
                </div>
              )}
            </div>

            {/* BOTONES DE ACCIÓN DIRECTA */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3">
              <button
                onClick={handleToggleJump}
                className={`px-3 py-2.5 rounded-xl font-mono text-xs font-black transition cursor-pointer shadow ${
                  isJumping
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                }`}
              >
                {isJumping ? '🦘 SALTANDO (Pausar Salto)' : '🦘 HACERLO SALTAR (Arrastre Gravitacional)'}
              </button>

              <button
                onClick={handleDemonstrateCampo15HarmonyOrCollapse}
                className="px-3 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-mono text-xs font-black transition cursor-pointer shadow"
              >
                🛡️ Simular Fatiga (Ver Simbiosis Campo 15)
              </button>

              <button
                onClick={handleFeedHuman}
                className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-emerald-400/60 text-emerald-300 font-mono text-xs font-black transition cursor-pointer shadow"
              >
                🍎 Dar Alimento (+100% Reserva)
              </button>
            </div>
          </div>

          {/* OSCILOSCOPIO DE 4 CANALES EN TIEMPO REAL */}
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-3 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs font-mono">
              <span className="font-bold text-slate-200">
                📈 Osciloscopio de Simbiosis y Arrastre Gravitacional en Efecto Dominó
              </span>
              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                <span className="text-cyan-300">■ Inflado Pulmón R(t)</span>
                <span className="text-rose-400">■ Pálpito Corazón C(t)</span>
                <span className="text-amber-300">■ Salto Contenedor</span>
                <span className="text-purple-300">■ Arrastre Gravitacional Corazón</span>
              </div>
            </div>
            <canvas
              ref={oscCanvasRef}
              width={680}
              height={120}
              className="w-full h-28 rounded-xl border border-slate-800 bg-slate-950 block"
            />
          </div>
        </div>

        {/* COLUMNA DERECHA (5 COLUMNAS): MECÁNICA DE COLISIÓN POR ESPACIO, CONTROLES Y VERBOS */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* PANEL EXPLICATIVO DEL MECANISMO DE COLISIÓN POR ESPACIO Y EFECTO DOMINÓ */}
          <div className="bg-slate-900 text-white border border-cyan-500/40 rounded-2xl p-4 space-y-2.5 text-xs font-mono">
            <div className="font-black text-cyan-300 text-sm">
              ⚙️ Cadena de Efecto Dominó y Colisión por Espacio [Base 10]
            </div>
            <div className="space-y-1.5 text-[11px] text-slate-300">
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <strong className="text-rose-300">1. Nodo Central Corazón → Pulmón (Colisión Espacial):</strong>{' '}
                Al palpitar ({symbiosisTelemetry.pulsationsPerSec.toFixed(2)} P/s), el corazón expande su radio a{' '}
                <strong>R = {symbiosisTelemetry.heartRadiusCollision3D} u</strong> y desplaza físicamente los vóxeles adyacentes del pulmón y de la pared precordial en la misma proporción.
              </div>
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <strong className="text-cyan-300">2. Nodos Bronquiales → Límite Torácico → Cuerpo:</strong>{' '}
                Los pulmones se inflan desplazando sus vóxeles desde los 2 nodos bronquiales dentro del elipsoide límite del tórax, empujando las costillas y el pecho del cuerpo translúcido.
              </div>
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <strong className="text-amber-300">3. Arrastre Secuencial con Gravedad Natural:</strong>{' '}
                Al saltar, el desplazamiento viaja píxel a píxel; las paredes del contenedor arrastran al pulmón (ΔY = {symbiosisTelemetry.lungGravityLagY} u) y al corazón (ΔY = {symbiosisTelemetry.heartGravityLagY} u) bajo gravedad natural.
              </div>
            </div>
          </div>

          <div className="bg-white border-2 border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black font-mono text-slate-900">
                🎛️ Controles de Simbiosis, Oxígeno y Reserva Basal
              </h2>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-[11px] font-mono">
                {([1, 3, 8] as const).map((mult) => (
                  <button
                    key={mult}
                    onClick={() => setDrainMultiplier(mult)}
                    className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                      drainMultiplier === mult
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Desgaste x{mult}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 text-xs font-mono">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-bold text-slate-700">
                    🍎 Reserva de Alimento / Energía Basal:
                  </span>
                  <span className="font-black text-emerald-700">
                    {energyReservePct.toFixed(1)}% ({c15.basalEnergyUnits} u)
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={energyReservePct}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    stateRef.current.energyReservePct = val;
                    setEnergyReservePct(val);
                  }}
                  className="w-full accent-emerald-600"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-bold text-slate-700">🏃 Exigencia / Agitación Metabólica:</span>
                  <span className="font-black text-amber-700">
                    {agitationPct}% ({symbiosisTelemetry.pulsationsPerSec.toFixed(2)} P/s · {symbiosisTelemetry.heartBpm} BPM)
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={agitationPct}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    stateRef.current.agitationPct = val;
                    setAgitationPct(val);
                  }}
                  className="w-full accent-amber-500"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-bold text-slate-700">🫁 Saturación de Oxígeno (O2):</span>
                  <span className="font-black text-cyan-700">
                    {oxygenPct}% (+{symbiosisTelemetry.oxygenIntakePctPerSec.toFixed(2)} %O₂/s)
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={100}
                  step={1}
                  value={oxygenPct}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    stateRef.current.oxygenPct = val;
                    setOxygenPct(val);
                  }}
                  className="w-full accent-cyan-600"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-bold text-slate-700">🌡️ Temperatura Corporal (Campo 15):</span>
                  <span className="font-black text-rose-700">{bodyTempC.toFixed(2)} °C</span>
                </div>
                <input
                  type="range"
                  min={36.0}
                  max={41.5}
                  step={0.1}
                  value={bodyTempC}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    stateRef.current.bodyTempC = val;
                    setBodyTempC(val);
                  }}
                  className="w-full accent-rose-600"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200 space-y-1.5 text-xs font-mono">
              <div className="font-bold text-slate-800">
                ⚖️ Contenedor de Hambre en Vector 37 (Regla CV3: Dos Lecturas)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setContainerUnits(2000)}
                  className={`p-2 rounded-xl border text-left cursor-pointer transition ${
                    containerUnits === 2000
                      ? 'bg-cyan-50 border-cyan-600 text-cyan-950 font-bold'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <div>Lectura A: 2000 u</div>
                  <div className="text-[10px] text-slate-500">37 × 54 = 1998 (+2 mod 37)</div>
                </button>
                <button
                  onClick={() => setContainerUnits(2500)}
                  className={`p-2 rounded-xl border text-left cursor-pointer transition ${
                    containerUnits === 2500
                      ? 'bg-purple-50 border-purple-600 text-purple-950 font-bold'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <div>Lectura B: 2500 u</div>
                  <div className="text-[10px] text-slate-500">37 × 67 = 2479 (+21 mod 37)</div>
                </button>
              </div>
              <div className="bg-slate-100 rounded-lg p-2 text-[11px] flex flex-wrap justify-between gap-2">
                <span>
                  Déficit Hambre: <strong>{c15.hungerDeficitUnits} u</strong>
                </span>
                <span>
                  Escalones V_37: <strong>{c15.vector37HungerSteps} / {c15.vector37MaxSteps}</strong>
                </span>
                <span>
                  Residuo mod 37: <strong>{c15.vector37ModRemainder}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* PANEL 3: MOTOR BOOLEANO DE VERBOS [BASE 2] */}
          <div className="bg-slate-900 text-white border border-slate-700 rounded-2xl p-4 space-y-2 text-xs font-mono">
            <div className="flex items-center justify-between">
              <span className="font-bold text-cyan-300">
                ⚡ Palabra Binaria de Verbos [Base 2]
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-cyan-500/40 text-amber-300 font-black">
                8-Bits: {verbs.palabraBinaria8Bits}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div
                className={`px-2 py-1 rounded border ${
                  verbs.VERBO_RESPIRAR
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-slate-950 border-slate-800 text-slate-500'
                }`}
              >
                VERBO_RESPIRAR: {verbs.VERBO_RESPIRAR ? '1' : '0'}
              </div>
              <div
                className={`px-2 py-1 rounded border ${
                  verbs.VERBO_LATIR
                    ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                    : 'bg-slate-950 border-slate-800 text-slate-500'
                }`}
              >
                VERBO_LATIR: {verbs.VERBO_LATIR ? '1' : '0'}
              </div>
              <div
                className={`px-2 py-1 rounded border ${
                  verbs.VERBO_VIBRAR_SALTAR
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-slate-950 border-slate-800 text-slate-500'
                }`}
              >
                VERBO_SALTAR: {verbs.VERBO_VIBRAR_SALTAR ? '1' : '0'}
              </div>
              <div
                className={`px-2 py-1 rounded border ${
                  verbs.CAMPO_15_EVITA_SALTO || harmonyStatus === 'HARMONIZING_BREATH_TO_LOWER_BPM'
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-500'
                }`}
              >
                SIMBIOSIS_CAMPO_15: {verbs.CAMPO_15_EVITA_SALTO || harmonyStatus === 'HARMONIZING_BREATH_TO_LOWER_BPM' ? '1' : '0'}
              </div>
              <div
                className={`px-2 py-1 rounded border ${
                  verbs.RESCATE_REINA_ACTIVO
                    ? 'bg-purple-500/20 border-purple-400 text-purple-200'
                    : 'bg-slate-950 border-slate-800 text-slate-500'
                }`}
              >
                RESCATE_REINA: {verbs.RESCATE_REINA_ACTIVO ? '1' : '0'}
              </div>
              <div
                className={`px-2 py-1 rounded border ${
                  verbs.COND_COLAPSO_DECLARADO
                    ? 'bg-rose-600 border-white text-white font-black'
                    : 'bg-slate-950 border-slate-800 text-slate-500'
                }`}
              >
                COLAPSO_DECLARADO: {verbs.COND_COLAPSO_DECLARADO ? '1' : '0'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
