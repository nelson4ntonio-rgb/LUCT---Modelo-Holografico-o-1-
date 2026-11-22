import React, { useState, useRef, useMemo } from 'react';
import {
  Save,
  Upload,
  KeyRound,
  Sparkles,
  Camera,
  Copy,
  CheckCircle2,
  Download,
  FileCode,
  Play,
  Layers,
  Compass,
  GitBranch,
} from 'lucide-react';
import {
  HologramPartLayer,
  ExoBoneNode,
  ExoKeyframe,
  CrispPixelStyle,
  SamplingResolution,
  ColorDepthMode,
  BgRemovalMode,
  PixelEditBuffer,
} from './HologramPhotoGeneratorView';

export interface SparseVoxelEditEntry {
  idx: number;
  dx: number;
  dy: number;
  dz: number;
  erased: number;
  scale: number;
  r: number;
  g: number;
  b: number;
  painted: number;
}

export interface StudioSaveFilePayload {
  magic: 'LUCT_STUDIO_SAVE_V1';
  version: number;
  savedAt: string;
  actorName: string;
  settings: {
    resolution: SamplingResolution;
    pixelStyle: CrispPixelStyle;
    pixelSize: number;
    pixelCrispness: number;
    colorMode: ColorDepthMode;
    colorDepthBoost: number;
    invertRelief: boolean;
    removeBg: boolean;
    bgRemoveMode: BgRemovalMode;
    bgThreshold: number;
    extrusionDepth: number;
    matrixWeights: number[];
  };
  layers: HologramPartLayer[];
  exoNodes: ExoBoneNode[];
  exoKeyframes: ExoKeyframe[];
  sparseEditsByLayer: Record<string, SparseVoxelEditEntry[]>;
}

export interface PointByPointMathModel {
  modelName: string;
  archetype: 'rings_tentacles' | 'fuselage_wings' | 'custom_points';
  points: Array<{
    x: number; // -1.0 .. +1.0
    y: number; // -1.0 .. +1.0
    z: number; // -1.0 .. +1.0 (profundidad)
    color: string; // #rrggbb
    radius: number; // 1.0 .. 5.0
  }>;
  exoNodes?: ExoBoneNode[];
  exoKeyframes?: ExoKeyframe[];
}

interface SaveAndPromptStudioModalProps {
  isOpen: boolean;
  initialTab?: 'save_snes' | 'prompt_math' | 'prompt_pixelart';
  onClose: () => void;
  actorName: string;
  setActorName: (name: string) => void;
  layers: HologramPartLayer[];
  exoNodes: ExoBoneNode[];
  exoKeyframes: ExoKeyframe[];
  pixelEditsRef: React.MutableRefObject<Record<string, PixelEditBuffer>>;
  settings: {
    resolution: SamplingResolution;
    pixelStyle: CrispPixelStyle;
    pixelSize: number;
    pixelCrispness: number;
    colorMode: ColorDepthMode;
    colorDepthBoost: number;
    invertRelief: boolean;
    removeBg: boolean;
    bgRemoveMode: BgRemovalMode;
    bgThreshold: number;
    extrusionDepth: number;
    matrixWeights: number[];
  };
  onRestoreSavePayload: (payload: StudioSaveFilePayload) => void;
  onApplyPointByPointModel: (model: PointByPointMathModel) => void;
  onSetupFrontBackLayers: (subjectName: string) => void;
}

// ─── SERIALIZACIÓN DISPERSA DE TRAZOS SINÁPTICOS / EDICIONES DE PÍXEL ────────
export function extractSparseEdits(
  editsMap: Record<string, PixelEditBuffer>
): Record<string, SparseVoxelEditEntry[]> {
  const result: Record<string, SparseVoxelEditEntry[]> = {};
  Object.entries(editsMap).forEach(([layerId, buf]) => {
    const entries: SparseVoxelEditEntry[] = [];
    const total = buf.erased.length;
    for (let i = 0; i < total; i++) {
      const dx = buf.deltaXYZ[i * 3];
      const dy = buf.deltaXYZ[i * 3 + 1];
      const dz = buf.deltaXYZ[i * 3 + 2];
      const erased = buf.erased[i];
      const scale = buf.voxelScale ? buf.voxelScale[i] : 1.0;
      const r = buf.customRGB ? buf.customRGB[i * 4] : 0;
      const g = buf.customRGB ? buf.customRGB[i * 4 + 1] : 0;
      const b = buf.customRGB ? buf.customRGB[i * 4 + 2] : 0;
      const painted = buf.customRGB ? buf.customRGB[i * 4 + 3] : 0;

      const hasDelta =
        Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4 || Math.abs(dz) > 1e-4;
      const hasScale = Math.abs(scale - 1.0) > 1e-3;
      if (hasDelta || erased === 1 || hasScale || painted === 1) {
        entries.push({
          idx: i,
          dx: Number(dx.toFixed(4)),
          dy: Number(dy.toFixed(4)),
          dz: Number(dz.toFixed(4)),
          erased,
          scale: Number(scale.toFixed(2)),
          r,
          g,
          b,
          painted,
        });
      }
    }
    if (entries.length > 0) {
      result[layerId] = entries;
    }
  });
  return result;
}

// ─── CODIFICADOR Y DECODIFICADOR DE PASSWORD SUPER NINTENDO (SNES-PASS) ──────
function encodeSnesPassword(payload: StudioSaveFilePayload): string {
  // Para que el Password de pantalla sea copiable como texto corto, guardamos
  // los Nodos (A -> B), las Poses, los ajustes de relieve y las referencias de capa
  // (las imágenes pesadas Base64 se guardan completas en el archivo .SAV / .JS).
  const compactLayers = payload.layers.map((l) => ({
    ...l,
    customImageDataUrl:
      l.customImageDataUrl && l.customImageDataUrl.length > 2048
        ? null
        : l.customImageDataUrl,
  }));
  const compactObj = {
    n: payload.actorName,
    s: payload.settings,
    l: compactLayers,
    e: payload.exoNodes,
    k: payload.exoKeyframes.map((kf) => ({
      id: kf.id,
      name: kf.name,
      nodeStates: kf.nodeStates,
    })),
  };
  const jsonStr = JSON.stringify(compactObj);
  const utf8Bytes = new TextEncoder().encode(jsonStr);
  let binary = '';
  for (let i = 0; i < utf8Bytes.length; i++) {
    binary += String.fromCharCode(utf8Bytes[i]);
  }
  const b64 = btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  // Checksum aritmético en Base 10 (módulo 999)
  let sum = 0;
  for (let i = 0; i < utf8Bytes.length; i++) {
    sum = (sum + utf8Bytes[i] * ((i % 9) + 1)) % 999;
  }
  const chk = String(sum).padStart(3, '0');
  return `SNES9B-${chk}-${b64}`;
}

function decodeSnesPassword(
  rawCode: string,
  fallbackSettings: StudioSaveFilePayload['settings']
): StudioSaveFilePayload | null {
  const cleaned = rawCode.trim().replace(/\s+/g, '');
  const match = cleaned.match(/^SNES9B-(\d{3})-(.+)$/);
  const b64Part = match ? match[2] : cleaned;
  try {
    const padded = b64Part.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const jsonStr = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(jsonStr);
    if (!parsed || !Array.isArray(parsed.e)) return null;
    return {
      magic: 'LUCT_STUDIO_SAVE_V1',
      version: 1,
      savedAt: new Date().toISOString(),
      actorName: parsed.n || 'Holograma Restaurado SNES',
      settings: { ...fallbackSettings, ...(parsed.s || {}) },
      layers:
        Array.isArray(parsed.l) && parsed.l.length > 0
          ? parsed.l
          : [
              {
                id: 'layer_main_1',
                name: parsed.n || 'Capa 1 Restaurada',
                sourceType: 'preset',
                presetId: 'jellyfish_poly',
                customImageDataUrl: null,
                visible: true,
                posX: 0,
                posY: 0,
                posZ: 0,
                rotX: 0,
                rotY: 0,
                rotZ: 0,
                scale: 1,
                extrusionMult: 1,
              },
            ],
      exoNodes: parsed.e,
      exoKeyframes: Array.isArray(parsed.k) ? parsed.k : [],
      sparseEditsByLayer: {},
    };
  } catch {
    return null;
  }
}

// ─── GENERADORES MATEMÁTICOS PUNTO A PUNTO DE DEMOSTRACIÓN (MEDUSA Y AVIÓN) ──
export function generateMathMedusa368Points(): PointByPointMathModel {
  const points: PointByPointMathModel['points'] = [];
  const rings = 9;
  const segments = 24;
  for (let r = 0; r <= rings; r++) {
    const u = r / rings;
    const domeAngle = u * (Math.PI * 0.56);
    const rad = Math.sin(domeAngle) * 0.72;
    const yBell = 0.18 + Math.cos(domeAngle) * 0.52;
    for (let s = 0; s < segments; s++) {
      const theta = (s / segments) * Math.PI * 2;
      const facetRipple = 1.0 + 0.06 * Math.cos(theta * 8);
      const vx = Math.cos(theta) * rad * facetRipple;
      const vz = Math.sin(theta) * rad * facetRipple;
      const color =
        u < 0.28
          ? '#f472b6'
          : u < 0.62
            ? '#c084fc'
            : u < 0.85
              ? '#22d3ee'
              : '#67e8f9';
      points.push({
        x: Number(vx.toFixed(4)),
        y: Number(yBell.toFixed(4)),
        z: Number(vz.toFixed(4)),
        color,
        radius: r === rings ? 3.4 : 2.8,
      });
    }
  }

  const tentacleCount = 8;
  const nodesPerTentacle = 16;
  for (let k = 0; k < tentacleCount; k++) {
    const baseTheta = (k / tentacleCount) * Math.PI * 2;
    const anchorRadius = k === 0 ? 0.0 : 0.42;
    const baseX = k === 0 ? 0 : Math.cos(baseTheta) * anchorRadius;
    const baseZ = k === 0 ? 0 : Math.sin(baseTheta) * anchorRadius;
    const baseY = 0.16;
    for (let n = 1; n <= nodesPerTentacle; n++) {
      const v = n / nodesPerTentacle;
      const wavePhase = -v * 2.8 + k * 0.45;
      const swayX = Math.sin(wavePhase) * 0.16 * v;
      const swayZ = Math.cos(wavePhase * 0.85) * 0.12 * v;
      const nx = baseX * (1 + 0.22 * v) + swayX;
      const ny = baseY - v * 0.96;
      const nz = baseZ * (1 + 0.22 * v) + swayZ;
      points.push({
        x: Number(nx.toFixed(4)),
        y: Number(ny.toFixed(4)),
        z: Number(nz.toFixed(4)),
        color: v < 0.4 ? '#f472b6' : v < 0.75 ? '#a855f7' : '#38bdf8',
        radius: Number(Math.max(1.8, 3.6 * (1 - v * 0.45)).toFixed(2)),
      });
    }
  }

  const exoNodes: ExoBoneNode[] = [
    { id: 'med_n1', name: '1. Ápice Campana', parentId: null, restX: 0, restY: 0.65, restZ: 0.12, radius: 0.48, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'med_n2', name: '2. Núcleo Umbrela', parentId: 'med_n1', restX: 0, restY: 0.32, restZ: 0.16, radius: 0.52, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'med_n3', name: '3. Borde Izquierdo', parentId: 'med_n2', restX: -0.44, restY: 0.20, restZ: 0.08, radius: 0.40, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'med_n4', name: '4. Borde Derecho', parentId: 'med_n2', restX: 0.44, restY: 0.20, restZ: 0.08, radius: 0.40, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'med_n5', name: '5. Tentáculo Izq Medio', parentId: 'med_n3', restX: -0.42, restY: -0.25, restZ: 0.04, radius: 0.42, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'med_n6', name: '6. Tentáculo Central Medio', parentId: 'med_n2', restX: 0, restY: -0.25, restZ: 0.08, radius: 0.42, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'med_n7', name: '7. Tentáculo Der Medio', parentId: 'med_n4', restX: 0.42, restY: -0.25, restZ: 0.04, radius: 0.42, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'med_n8', name: '8. Punta Izquierda', parentId: 'med_n5', restX: -0.46, restY: -0.72, restZ: 0.0, radius: 0.45, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'med_n9', name: '9. Punta Derecha', parentId: 'med_n7', restX: 0.46, restY: -0.72, restZ: 0.0, radius: 0.45, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
  ];

  const exoKeyframes: ExoKeyframe[] = [
    {
      id: 'kf_med_1',
      name: 'Pose 1 · Expansión Abisal',
      nodeStates: {
        med_n1: { dx: 0, dy: 0.04, dz: 0, rotZDeg: 0 },
        med_n2: { dx: 0, dy: 0.02, dz: 0, rotZDeg: 0 },
        med_n3: { dx: -0.06, dy: 0.02, dz: 0, rotZDeg: -8 },
        med_n4: { dx: 0.06, dy: 0.02, dz: 0, rotZDeg: 8 },
        med_n5: { dx: -0.08, dy: 0, dz: 0.04, rotZDeg: -12 },
        med_n6: { dx: 0.03, dy: 0, dz: 0.05, rotZDeg: 5 },
        med_n7: { dx: 0.08, dy: 0, dz: 0.04, rotZDeg: 12 },
        med_n8: { dx: -0.14, dy: 0.04, dz: 0.06, rotZDeg: -18 },
        med_n9: { dx: 0.14, dy: 0.04, dz: 0.06, rotZDeg: 18 },
      },
    },
    {
      id: 'kf_med_2',
      name: 'Pose 2 · Contracción e Impulso',
      nodeStates: {
        med_n1: { dx: 0, dy: 0.12, dz: 0.04, rotZDeg: 0 },
        med_n2: { dx: 0, dy: 0.08, dz: 0.04, rotZDeg: 0 },
        med_n3: { dx: 0.11, dy: -0.05, dz: 0.05, rotZDeg: 14 },
        med_n4: { dx: -0.11, dy: -0.05, dz: 0.05, rotZDeg: -14 },
        med_n5: { dx: 0.09, dy: -0.08, dz: -0.04, rotZDeg: 15 },
        med_n6: { dx: -0.04, dy: -0.09, dz: -0.04, rotZDeg: -6 },
        med_n7: { dx: -0.09, dy: -0.08, dz: -0.04, rotZDeg: -15 },
        med_n8: { dx: 0.16, dy: -0.12, dz: -0.08, rotZDeg: 22 },
        med_n9: { dx: -0.16, dy: -0.12, dz: -0.08, rotZDeg: -22 },
      },
    },
  ];

  return {
    modelName: 'Medusa Abisal Punto a Punto (368 Puntos)',
    archetype: 'rings_tentacles',
    points,
    exoNodes,
    exoKeyframes,
  };
}

export function generateMathJetFighterPoints(): PointByPointMathModel {
  const points: PointByPointMathModel['points'] = [];

  // 1. Fuselaje central aerodinámico (22 anillos desde morro y=+0.82 hasta toberas y=-0.78)
  for (let i = 0; i <= 21; i++) {
    const u = i / 21; // 0 = punta morro, 1 = tobera trasera
    const y = 0.82 - u * 1.60;
    const radiusProfile =
      u < 0.25
        ? (u / 0.25) * 0.16
        : u < 0.75
          ? 0.16 + Math.sin(((u - 0.25) / 0.5) * Math.PI) * 0.05
          : 0.15;
    const ringPts = 10;
    for (let s = 0; s < ringPts; s++) {
      const theta = (s / ringPts) * Math.PI * 2;
      const x = Math.cos(theta) * radiusProfile;
      const z = Math.sin(theta) * (radiusProfile * 0.85) + (u > 0.18 && u < 0.45 && Math.sin(theta) > 0 ? 0.12 : 0);
      const isCanopy = u > 0.18 && u < 0.45 && Math.sin(theta) > 0.2;
      const isAfterburner = u > 0.9;
      points.push({
        x: Number(x.toFixed(4)),
        y: Number(y.toFixed(4)),
        z: Number(z.toFixed(4)),
        color: isAfterburner ? '#f97316' : isCanopy ? '#38bdf8' : '#94a3b8',
        radius: isAfterburner ? 3.5 : 2.8,
      });
    }
  }

  // 2. Alas Delta Bilaterales (Izquierda y Derecha)
  for (let side of [-1, 1]) {
    for (let spanStep = 1; spanStep <= 12; spanStep++) {
      const w = spanStep / 12; // 0..1 hacia la punta del ala
      const x = side * (0.14 + w * 0.68);
      const yLeading = 0.25 - w * 0.52;
      const yTrailing = -0.48 - w * 0.12;
      const chordSteps = Math.max(3, Math.round(8 * (1 - w * 0.55)));
      for (let c = 0; c < chordSteps; c++) {
        const cu = chordSteps === 1 ? 0.5 : c / (chordSteps - 1);
        const y = yLeading + (yTrailing - yLeading) * cu;
        const z = (1 - w) * 0.08 * Math.sin(cu * Math.PI);
        const isWingtip = spanStep >= 11;
        points.push({
          x: Number(x.toFixed(4)),
          y: Number(y.toFixed(4)),
          z: Number(z.toFixed(4)),
          color: isWingtip ? '#22d3ee' : cu < 0.25 ? '#e2e8f0' : '#64748b',
          radius: isWingtip ? 3.2 : 2.6,
        });
      }
    }
  }

  // 3. Estabilizadores Verticales En Ángulo V (Cola Doble)
  for (let side of [-1, 1]) {
    for (let h = 1; h <= 6; h++) {
      const hu = h / 6;
      const x = side * (0.10 + hu * 0.14);
      const z = 0.08 + hu * 0.28;
      for (let c = 0; c < 4; c++) {
        const y = -0.42 - (c / 3) * 0.30 - hu * 0.08;
        points.push({
          x: Number(x.toFixed(4)),
          y: Number(y.toFixed(4)),
          z: Number(z.toFixed(4)),
          color: h === 6 ? '#f43f5e' : '#38bdf8',
          radius: 2.6,
        });
      }
    }
  }

  const exoNodes: ExoBoneNode[] = [
    { id: 'jet_nose_1', name: '1. Morro Radar Frontal', parentId: 'jet_core_2', restX: 0, restY: 0.72, restZ: 0.10, radius: 0.38, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'jet_core_2', name: '2. Cabina Central (Núcleo)', parentId: null, restX: 0, restY: 0.22, restZ: 0.18, radius: 0.45, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'jet_wing_l_3', name: '3. Ala Delta Izquierda (Raíz)', parentId: 'jet_core_2', restX: -0.36, restY: -0.08, restZ: 0.08, radius: 0.42, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'jet_wing_r_4', name: '4. Ala Delta Derecha (Raíz)', parentId: 'jet_core_2', restX: 0.36, restY: -0.08, restZ: 0.08, radius: 0.42, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'jet_tip_l_5', name: '5. Misil Punta Izquierda', parentId: 'jet_wing_l_3', restX: -0.74, restY: -0.28, restZ: 0.04, radius: 0.38, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'jet_tip_r_6', name: '6. Misil Punta Derecha', parentId: 'jet_wing_r_4', restX: 0.74, restY: -0.28, restZ: 0.04, radius: 0.38, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'jet_engine_7', name: '7. Bloque Bimotor Central', parentId: 'jet_core_2', restX: 0, restY: -0.35, restZ: 0.12, radius: 0.42, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'jet_tail_l_8', name: '8. Timón V Izquierdo', parentId: 'jet_engine_7', restX: -0.20, restY: -0.62, restZ: 0.25, radius: 0.36, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
    { id: 'jet_tail_r_9', name: '9. Timón V Derecho', parentId: 'jet_engine_7', restX: 0.20, restY: -0.62, restZ: 0.25, radius: 0.36, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
  ];

  const exoKeyframes: ExoKeyframe[] = [
    {
      id: 'kf_jet_1',
      name: 'Pose 1 · Vuelo Supersónico Nivelado',
      nodeStates: {
        jet_nose_1: { dx: 0, dy: 0.04, dz: 0.06, rotZDeg: 0 },
        jet_core_2: { dx: 0, dy: 0, dz: 0.04, rotZDeg: 0 },
        jet_wing_l_3: { dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        jet_wing_r_4: { dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        jet_tip_l_5: { dx: 0, dy: 0, dz: 0.04, rotZDeg: 0 },
        jet_tip_r_6: { dx: 0, dy: 0, dz: 0.04, rotZDeg: 0 },
        jet_engine_7: { dx: 0, dy: -0.02, dz: 0, rotZDeg: 0 },
        jet_tail_l_8: { dx: 0, dy: 0, dz: 0.05, rotZDeg: 0 },
        jet_tail_r_9: { dx: 0, dy: 0, dz: 0.05, rotZDeg: 0 },
      },
    },
    {
      id: 'kf_jet_2',
      name: 'Pose 2 · Maniobra de Alabeo Táctico',
      nodeStates: {
        jet_nose_1: { dx: 0.06, dy: 0.05, dz: 0.12, rotZDeg: 8 },
        jet_core_2: { dx: 0.03, dy: 0.02, dz: 0.06, rotZDeg: 6 },
        jet_wing_l_3: { dx: 0, dy: 0.04, dz: 0.16, rotZDeg: 10 },
        jet_wing_r_4: { dx: 0, dy: -0.04, dz: -0.16, rotZDeg: 10 },
        jet_tip_l_5: { dx: 0.04, dy: 0.08, dz: 0.28, rotZDeg: 14 },
        jet_tip_r_6: { dx: -0.04, dy: -0.08, dz: -0.28, rotZDeg: 14 },
        jet_engine_7: { dx: -0.02, dy: -0.03, dz: -0.04, rotZDeg: 5 },
        jet_tail_l_8: { dx: -0.05, dy: 0, dz: 0.14, rotZDeg: 12 },
        jet_tail_r_9: { dx: -0.05, dy: 0, dz: -0.08, rotZDeg: 12 },
      },
    },
  ];

  return {
    modelName: `Avión Caza Supersónico (${points.length} Puntos)`,
    archetype: 'fuselage_wings',
    points,
    exoNodes,
    exoKeyframes,
  };
}

// ─── CONVERSOR DE MODELO PUNTO-A-PUNTO A TEXTURA HOLOGRÁFICA Z + RGB ─────────
export function renderPointModelToDataUrl(
  model: PointByPointMathModel,
  invertRelief: boolean
): string {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Fondo neutro puro en las 4 esquinas para recorte limpio automático
  ctx.fillStyle = invertRelief ? '#ffffff' : '#020617';
  ctx.fillRect(0, 0, size, size);

  // Ordenar puntos de atrás hacia adelante en Z para que el frente domine
  const sorted = [...model.points].sort((a, b) => a.z - b.z);

  sorted.forEach((pt) => {
    const px = Math.round(((pt.x + 1.0) * 0.5) * (size - 24) + 12);
    const py = Math.round(((1.0 - (pt.y + 1.0) * 0.5)) * (size - 24) + 12);
    const rad = Math.max(2.5, (pt.radius || 2.8) * 1.65);

    // Modular brillo según coordenada Z (-1..+1) respetando la secuencia Oscuro al Frente / Blanco Atrás
    const normZ = Math.max(0, Math.min(1, (pt.z + 0.6) / 1.2));
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fillStyle = pt.color || '#22d3ee';
    ctx.fill();

    // Sombreado de cota Z para que el motor de relieve 3D recupere la altura Z exacta
    if (invertRelief) {
      // Oscuro al frente (+Z = más intenso/oscuro en luminancia relativa), claro atrás (-Z)
      const shadeAlpha = (1 - normZ) * 0.42;
      ctx.fillStyle = `rgba(255, 255, 255, ${shadeAlpha.toFixed(2)})`;
      ctx.fill();
    } else {
      const shadeAlpha = (1 - normZ) * 0.45;
      ctx.fillStyle = `rgba(0, 0, 0, ${shadeAlpha.toFixed(2)})`;
      ctx.fill();
    }
    ctx.restore();
  });

  return canvas.toDataURL('image/png');
}

export const SaveAndPromptStudioModal: React.FC<SaveAndPromptStudioModalProps> = ({
  isOpen,
  initialTab = 'save_snes',
  onClose,
  actorName,
  setActorName,
  layers,
  exoNodes,
  exoKeyframes,
  pixelEditsRef,
  settings,
  onRestoreSavePayload,
  onApplyPointByPointModel,
  onSetupFrontBackLayers,
}) => {
  const [activeTab, setActiveTab] = useState<'save_snes' | 'prompt_math' | 'prompt_pixelart'>(
    initialTab
  );
  const [copiedFeedback, setCopiedFeedback] = useState<string | null>(null);
  const [snesInputCode, setSnesInputCode] = useState<string>('');
  const [snesError, setSnesError] = useState<string | null>(null);
  const fileUploadRef = useRef<HTMLInputElement | null>(null);

  // Estado del Formulario 1: Prompt Punto a Punto (IA -> JSON Matemático)
  const [mathSubject, setMathSubject] = useState<string>('Avión Caza Supersónico / Medusa Abisal');
  const [mathArchetype, setMathArchetype] = useState<'rings_tentacles' | 'fuselage_wings' | 'custom_points'>('rings_tentacles');
  const [mathTargetPoints, setMathTargetPoints] = useState<number>(368);
  const [mathNodesCount, setMathNodesCount] = useState<number>(9);
  const [pastedAiJson, setPastedAiJson] = useState<string>('');
  const [jsonImportError, setJsonImportError] = useState<string | null>(null);

  // Estado del Formulario 2: Prompt Fotos Pixel-Art (Delantera + Trasera + Puntos de Fuga)
  const [pixelSubject, setPixelSubject] = useState<string>('Nave Caza / Criatura Bioluminiscente');
  const [pixelViewMode, setPixelViewMode] = useState<'front_and_back_sheet' | 'single_front_ortho' | 'isometric_36deg'>('front_and_back_sheet');
  const [vanishingPointMode, setVanishingPointMode] = useState<'central_1vp_ramp' | 'zero_vp_ortho' | 'diagonal_2vp'>('central_1vp_ramp');
  const [pixelGridSize, setPixelGridSize] = useState<number>(96);

  React.useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const currentPayload = useMemo<StudioSaveFilePayload>(() => {
    return {
      magic: 'LUCT_STUDIO_SAVE_V1',
      version: 1,
      savedAt: new Date().toISOString(),
      actorName: actorName || 'Proyecto Holograma 3D',
      settings,
      layers,
      exoNodes,
      exoKeyframes,
      sparseEditsByLayer: isOpen ? extractSparseEdits(pixelEditsRef.current) : {},
    };
  }, [actorName, settings, layers, exoNodes, exoKeyframes, pixelEditsRef, isOpen]);

  const generatedSnesPassword = useMemo(
    () => (isOpen ? encodeSnesPassword(currentPayload) : ''),
    [currentPayload, isOpen]
  );

  if (!isOpen) return null;

  const triggerCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedFeedback(label);
    setTimeout(() => setCopiedFeedback(null), 2800);
  };

  // Descargar como archivo .SAV o .JS
  const handleDownloadSaveFile = (format: 'sav' | 'js') => {
    const cleanSlug = (actorName || 'holograma_3d')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_');

    const content =
      format === 'sav'
        ? JSON.stringify(currentPayload, null, 2)
        : `// ARCHIVO DE GUARDADO DE NODOS Y HOLOGRAMA 3D (.JS)\n// Puedes volver a cargarlo en el Estudio Holográfico en cualquier momento.\nwindow.LUCT_SAVED_HOLOGRAM = ${JSON.stringify(currentPayload, null, 2)};\nexport default window.LUCT_SAVED_HOLOGRAM;\n`;

    const blob = new Blob([content], {
      type: format === 'sav' ? 'application/octet-stream' : 'application/javascript',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cleanSlug}_nodos_y_trabajo.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Subir archivo .SAV, .JS o .JSON
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const rawText = String(ev.target?.result || '');
      try {
        // Si es un archivo .js que tiene window.LUCT_SAVED_HOLOGRAM = {...}; extraemos el bloque JSON
        const firstBrace = rawText.indexOf('{');
        const lastBrace = rawText.lastIndexOf('}');
        if (firstBrace === -1 || lastBrace === -1) {
          setSnesError('El archivo no contiene una estructura JSON/SAV válida.');
          return;
        }
        const jsonSlice = rawText.slice(firstBrace, lastBrace + 1);
        const parsed = JSON.parse(jsonSlice) as StudioSaveFilePayload;
        if (!parsed.exoNodes || !Array.isArray(parsed.exoNodes)) {
          setSnesError('El archivo no contiene nodos de exoesqueleto válidos.');
          return;
        }
        setSnesError(null);
        onRestoreSavePayload(parsed);
        onClose();
      } catch {
        setSnesError('No se pudo leer el archivo .SAV / .JS. Verifica que no esté truncado.');
      }
    };
    reader.readAsText(file);
  };

  // Restaurar desde Password Super Nintendo
  const handleRestoreFromSnesPassword = (codeToUse?: string) => {
    const target = codeToUse ?? snesInputCode;
    if (!target.trim()) {
      setSnesError('Pega primero tu Password estilo Super Nintendo en la casilla.');
      return;
    }
    const decoded = decodeSnesPassword(target, settings);
    if (!decoded) {
      setSnesError('Password inválido o incompleto. Verifica haber copiado todos los bloques.');
      return;
    }
    setSnesError(null);
    onRestoreSavePayload(decoded);
    onClose();
  };

  // Prompt Maestro 1: Punto a Punto Matemático + Exoesqueleto
  const mathPromptText = `ACTÚA COMO UN GENERADOR GEOMÉTRICO PUNTO A PUNTO Y DE EXOESQUELETO 3D.
Analiza la foto o el sujeto "${mathSubject}" y devuélveme ÚNICAMENTE un bloque JSON válido (sin texto adicional fuera del JSON) que reconstruya la figura punto por punto en coordenadas normalizadas [-1.0 a +1.0] siguiendo estas reglas aritméticas:

1. ARQUETIPO GEOMÉTRICO (${mathArchetype}):
${
  mathArchetype === 'rings_tentacles'
    ? `- Construye la cúpula/cuerpo superior mediante anillos concéntricos (r = 0..9) con 24 segmentos radiales por anillo.
- Construye las extremidades o tentáculos mediante cadenas articuladas (n = 1..16) donde cada eslabón aplica un desfase progresivo v = n / 16.`
    : mathArchetype === 'fuselage_wings'
      ? `- Construye el fuselaje central mediante secciones transversales a lo largo del eje Y (+0.85 en el morro hasta -0.80 en la cola).
- Construye las alas, aletas o extremidades con simetría bilateral exacta en X (-X izquierda, +X derecha) y perfil de elevación en Z.`
      : `- Extrae ${mathTargetPoints} puntos representativos de la silueta y relieve interno asignando a cada punto su coordenada (x, y, z), su color hexadecimal (#rrggbb) y su radio (1.8 a 4.0).`
}

2. CANTIDAD DE PUNTOS OBJETIVO: Aproximadamente ${mathTargetPoints} puntos en el arreglo "points".
3. REGLA DE PROFUNDIDAD Z:
- Asigna z entre -0.50 (fondo lejano) y +0.50 (primer plano frontal).
4. EXOESQUELETO DE ${mathNodesCount} NODOS CONECTADOS (A -> B):
- Incluye un arreglo "exoNodes" con ${mathNodesCount} nodos estratégicos (cabeza/ápice, núcleo central, extremidades izquierdas y derechas) donde cada nodo hijo referencia el "id" de su nodo padre en "parentId".
- Incluye 2 poses en "exoKeyframes" ("Pose 1" y "Pose 2") con desplazamientos suaves (dx, dy, dz, rotZDeg) para que el modelo cobre vida al pulsar Play.

FORMATO JSON EXACTO REQUERIDO:
{
  "modelName": "${mathSubject}",
  "archetype": "${mathArchetype}",
  "points": [
    { "x": 0.0, "y": 0.5, "z": 0.2, "color": "#22d3ee", "radius": 2.8 }
  ],
  "exoNodes": [
    { "id": "node_1", "name": "1. Núcleo Central", "parentId": null, "restX": 0.0, "restY": 0.2, "restZ": 0.15, "radius": 0.45, "dx": 0, "dy": 0, "dz": 0, "rotZDeg": 0 },
    { "id": "node_2", "name": "2. Ala / Extremidad Izq", "parentId": "node_1", "restX": -0.4, "restY": 0.0, "restZ": 0.08, "radius": 0.40, "dx": 0, "dy": 0, "dz": 0, "rotZDeg": 0 }
  ],
  "exoKeyframes": [
    {
      "id": "kf_1",
      "name": "Pose 1 · Base",
      "nodeStates": {
        "node_1": { "dx": 0, "dy": 0, "dz": 0, "rotZDeg": 0 },
        "node_2": { "dx": -0.05, "dy": 0.04, "dz": 0.08, "rotZDeg": -10 }
      }
    },
    {
      "id": "kf_2",
      "name": "Pose 2 · Impulso",
      "nodeStates": {
        "node_1": { "dx": 0, "dy": 0.06, "dz": 0.04, "rotZDeg": 0 },
        "node_2": { "dx": 0.08, "dy": -0.06, "dz": -0.06, "rotZDeg": 14 }
      }
    }
  ]
}`;

  // Prompt Maestro 2: Fotos Pixel-Art (Delantera + Trasera + Puntos de Fuga para Relieve Z)
  const pixelArtPromptText = `GENERA UNA IMAGEN PIXEL-ART TÉCNICA OPTIMIZADA PARA EXTRUSIÓN HOLOGRÁFICA 3D:
Sujeto: "${pixelSubject}"
Resolución de rejilla visual: ${pixelGridSize}x${pixelGridSize} píxeles nítidos (Crisp Pixel Art, sin desenfoque gaussiano ni ruido en el fondo).

1. DISPOSICIÓN DE VISTAS (${
    pixelViewMode === 'front_and_back_sheet'
      ? 'DÍPTICO DELANTERA + TRASERA'
      : pixelViewMode === 'single_front_ortho'
        ? 'VISTA FRONTAL SIMÉTRICA'
        : 'VISTA ISOMÉTRICA 3/4 (36 GRADOS)'
  }):
${
  pixelViewMode === 'front_and_back_sheet'
    ? `- Presenta 2 vistas perfectamente alineadas en altura:
  * Izquierda: VISTA DELANTERA (Front View) mirando de frente.
  * Derecha: VISTA TRASERA (Back View) mostrando espalda/toberas/dorso en la misma escala exacta.
  (Así podré cargar la vista delantera en la Capa 1 [Z = +0.10] y la vista trasera en la Capa 2 [Z = -0.10] para cerrar el volumen 360°).`
    : pixelViewMode === 'single_front_ortho'
      ? `- Vista frontal centrada con simetría bilateral limpia para facilitar el anclaje de los 9 Nodos del Exoesqueleto (A -> B).`
      : `- Proyección en ángulo de 36 grados (3/4) alineada con el eje de sombra desfasada.`
}

2. GEOMETRÍA DE PUNTOS DE FUGA Y RAMPA DE PROFUNDIDAD Z:
${
  vanishingPointMode === 'central_1vp_ramp'
    ? `- Utiliza 1 PUNTO DE FUGA CENTRAL detrás del sujeto: las superficies que se alejan hacia el punto de fuga deben seguir un gradiente continuo de luminancia (sin saltos bruscos de tono), de modo que el lector holográfico convierta esa rampa tonal en una pendiente tridimensional suave en el eje Z.`
    : vanishingPointMode === 'zero_vp_ortho'
      ? `- Utiliza PROYECCIÓN ORTOGRÁFICA (0 puntos de fuga en silueta) pero aplica sombreado volumétrico por distancia al observador (Depth-Cue Shading).`
      : `- Utiliza 2 PUNTOS DE FUGA LATERALES a 36° para acentuar las aristas frontales hacia el observador.`
}

3. REGLA ESTRICTA DE LUMINANCIA (${
    settings.invertRelief
      ? 'SECUENCIA OSCURO AL FRENTE (+Z) / BLANCO AL FONDO (-Z)'
      : 'SECUENCIA CLARO AL FRENTE (+Z) / OSCURO AL FONDO (-Z)'
  }):
${
  settings.invertRelief
    ? `- Fondo 100% BLANCO PURO (#FFFFFF) uniforme en las 4 esquinas para recorte automático instantáneo.
- Las zonas más cercanas a la cámara (nariz, cabina frontal, pecho, bordes delanteros) deben tener tonos más intensos y oscuros/saturados; las zonas más lejanas hacia atrás deben aclararse progresivamente.`
    : `- Fondo 100% NEGRO PURO (#000000) uniforme en las 4 esquinas.
- Las zonas más cercanas a la cámara deben ser más brillantes y claras; las zonas lejanas más oscuras.`
}`;

  const handleImportPastedJson = () => {
    if (!pastedAiJson.trim()) {
      setJsonImportError('Pega primero el bloque JSON generado por la IA o pulsa uno de los botones de ejemplo.');
      return;
    }
    try {
      const firstBrace = pastedAiJson.indexOf('{');
      const lastBrace = pastedAiJson.lastIndexOf('}');
      const cleanJson =
        firstBrace !== -1 && lastBrace !== -1
          ? pastedAiJson.slice(firstBrace, lastBrace + 1)
          : pastedAiJson;
      const parsed = JSON.parse(cleanJson) as PointByPointMathModel;
      if (!parsed.points || !Array.isArray(parsed.points) || parsed.points.length === 0) {
        setJsonImportError('El JSON no contiene el arreglo "points" con coordenadas (x, y, z).');
        return;
      }
      setJsonImportError(null);
      onApplyPointByPointModel(parsed);
      onClose();
    } catch {
      setJsonImportError('Error de sintaxis en el JSON pegado. Verifica que comience con { y termine con }.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-xs overflow-y-auto flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-slate-900 border border-cyan-500/70 rounded-2xl shadow-2xl max-w-4xl w-full p-4 sm:p-6 text-white font-mono text-xs space-y-4 my-auto max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera del Centro de Guardado y Prompts */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-400 flex items-center justify-center text-cyan-300 font-bold">
              SAV
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white uppercase">
                Guardado (.SAV / Password SNES) &amp; Laboratorio de Prompts Punto a Punto
              </h3>
              <p className="text-[11px] text-slate-400">
                Conserva tus Nodos A→B, Poses y Trazos sin perder tu trabajo, o recrea criaturas/aviones con IA
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
          >
            ✕ Cerrar
          </button>
        </div>

        {/* Selector de las 3 Pestañas */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-950 p-1.5 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab('save_snes')}
            className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              activeTab === 'save_snes'
                ? 'bg-emerald-500 text-slate-950 shadow'
                : 'text-slate-300 hover:bg-slate-900'
            }`}
          >
            <Save className="w-4 h-4" />
            <span>1. Guardar .SAV &amp; Password SNES</span>
          </button>

          <button
            onClick={() => setActiveTab('prompt_math')}
            className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              activeTab === 'prompt_math'
                ? 'bg-cyan-400 text-slate-950 shadow'
                : 'text-slate-300 hover:bg-slate-900'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>2. Formulario Punto a Punto (IA→3D)</span>
          </button>

          <button
            onClick={() => setActiveTab('prompt_pixelart')}
            className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              activeTab === 'prompt_pixelart'
                ? 'bg-amber-400 text-slate-950 shadow'
                : 'text-slate-300 hover:bg-slate-900'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>3. Prompt Pixel-Art (Frente/Dorso + Fuga)</span>
          </button>
        </div>

        {copiedFeedback && (
          <div className="p-2.5 rounded-lg bg-emerald-950 border border-emerald-500 text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{copiedFeedback}</span>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════════
            PESTAÑA 1: ARCHIVO .SAV / .JS + PASSWORD ESTILO SUPER NINTENDO
           ═══════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'save_snes' && (
          <div className="space-y-4">
            <input
              ref={fileUploadRef}
              type="file"
              accept=".sav,.js,.json,text/plain,application/json"
              onChange={handleFileUpload}
              className="hidden"
            />

            {/* Bloque A: Descargar y Subir Archivo .SAV / .JS */}
            <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-emerald-400 font-bold uppercase block text-xs">
                    A. Archivo de Guardado Completo (.SAV o .JS)
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Guarda tus {exoNodes.length} Nodos (A→B), {exoKeyframes.length} Poses, {layers.length} Capas y Trazos del Lápiz Sináptico.
                  </span>
                </div>
                <div className="text-[11px] text-amber-300 font-bold">
                  Celdas editadas guardadas: {Object.values(currentPayload.sparseEditsByLayer).reduce((a, b) => a + b.length, 0)}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="flex-1">
                  <label className="text-[10px] text-slate-400 uppercase block mb-1">
                    Nombre de tu Proyecto / Criatura:
                  </label>
                  <input
                    type="text"
                    value={actorName}
                    onChange={(e) => setActorName(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs"
                    placeholder="Ej. Medusa Abisal v1"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 sm:pt-4">
                  <button
                    onClick={() => handleDownloadSaveFile('sav')}
                    className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer shadow"
                  >
                    <Download className="w-4 h-4" />
                    <span>Descargar .SAV</span>
                  </button>

                  <button
                    onClick={() => handleDownloadSaveFile('js')}
                    className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer shadow"
                  >
                    <FileCode className="w-4 h-4" />
                    <span>Descargar .JS</span>
                  </button>

                  <button
                    onClick={() => fileUploadRef.current?.click()}
                    className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer shadow"
                  >
                    <Upload className="w-4 h-4" />
                    <span>📂 Abrir Archivo (.SAV / .JS)</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Bloque B: Password de Pantalla estilo Super Nintendo */}
            <div className="p-4 rounded-xl bg-slate-950 border border-cyan-500/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-cyan-400" />
                  <span className="text-cyan-300 font-bold uppercase text-xs">
                    B. Password de Pantalla (Estilo Super Nintendo — Regenera Nodos y Poses al Instante)
                  </span>
                </div>
                <button
                  onClick={() =>
                    triggerCopy(
                      generatedSnesPassword,
                      '¡Password SNES copiado al portapapeles! Guárdalo en tus notas para continuar cuando quieras.'
                    )
                  }
                  className="px-3 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar Mi Password Actual</span>
                </button>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-[10px] text-cyan-200 break-all max-h-20 overflow-y-auto select-all">
                {generatedSnesPassword}
              </div>

              <div className="pt-2 border-t border-slate-800 space-y-2">
                <label className="text-[11px] text-amber-300 font-bold block">
                  🎮 ¿Tienes un Password guardado? Pégalo aquí para regenerar tus Nodos y Poses:
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={snesInputCode}
                    onChange={(e) => setSnesInputCode(e.target.value)}
                    placeholder="Pega aquí tu código SNES9B-..."
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs"
                  />
                  <button
                    onClick={() => handleRestoreFromSnesPassword()}
                    className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold cursor-pointer shrink-0"
                  >
                    ⚡ Regenerar desde Password
                  </button>
                </div>
                {snesError && (
                  <p className="text-rose-400 text-[11px] font-bold">{snesError}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════════
            PESTAÑA 2: FORMULARIO PUNTO A PUNTO (PEDIR CÓDIGO A IA Y RECREAR EN 3D)
           ═══════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'prompt_math' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-950 border border-cyan-500/40 space-y-3">
              <div className="text-cyan-300 font-bold uppercase text-xs">
                Paso 1 · Configura qué quieres que una IA convierta a Puntos Matemáticos + Nodos A→B
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] text-slate-400 uppercase block mb-1">
                    Objeto o Criatura de tu Foto:
                  </label>
                  <input
                    type="text"
                    value={mathSubject}
                    onChange={(e) => setMathSubject(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-xs"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 uppercase block mb-1">
                    Patrón Matemático:
                  </label>
                  <select
                    value={mathArchetype}
                    onChange={(e) =>
                      setMathArchetype(
                        e.target.value as 'rings_tentacles' | 'fuselage_wings' | 'custom_points'
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-cyan-200 text-xs"
                  >
                    <option value="rings_tentacles">
                      Anillos + Tentáculos Desfasados (Medusa / Flora)
                    </option>
                    <option value="fuselage_wings">
                      Fuselaje + Alas Simétricas (Avión / Ave / Insecto)
                    </option>
                    <option value="custom_points">
                      Malla Libre de Puntos (x, y, z) desde Silueta
                    </option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400 uppercase block mb-1">
                      N° Puntos:
                    </label>
                    <input
                      type="number"
                      min={120}
                      max={2048}
                      step={16}
                      value={mathTargetPoints}
                      onChange={(e) => setMathTargetPoints(Number(e.target.value) || 368)}
                      className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-amber-300 font-bold text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 uppercase block mb-1">
                      Nodos A→B:
                    </label>
                    <input
                      type="number"
                      min={3}
                      max={18}
                      value={mathNodesCount}
                      onChange={(e) => setMathNodesCount(Number(e.target.value) || 9)}
                      className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-emerald-300 font-bold text-xs"
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] text-slate-400 uppercase">
                    Paso 2 · Copia este Prompt y entrégaselo a cualquier IA junto con tu foto:
                  </span>
                  <button
                    onClick={() =>
                      triggerCopy(
                        mathPromptText,
                        'Prompt Punto a Punto copiado. Pégalo en tu IA junto con la foto de tu objeto.'
                      )
                    }
                    className="px-3 py-1 rounded bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar Prompt para IA</span>
                  </button>
                </div>
                <textarea
                  readOnly
                  value={mathPromptText}
                  rows={6}
                  className="w-full p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-300 font-mono"
                />
              </div>
            </div>

            {/* Paso 3: Receptor de Código JSON + Botones de Recreación Instantánea (Medusa / Avión) */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-emerald-400 font-bold uppercase text-xs">
                  Paso 3 · Pega aquí el JSON que te respondió la IA (o prueba un modelo Punto a Punto ahora mismo):
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => {
                      const medusaModel = generateMathMedusa368Points();
                      setPastedAiJson(JSON.stringify(medusaModel, null, 2));
                      onApplyPointByPointModel(medusaModel);
                      onClose();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    <span>🪼 Recrear Medusa (368 pts + 9 Nodos)</span>
                  </button>

                  <button
                    onClick={() => {
                      const jetModel = generateMathJetFighterPoints();
                      setPastedAiJson(JSON.stringify(jetModel, null, 2));
                      onApplyPointByPointModel(jetModel);
                      onClose();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    <span>✈️ Recrear Avión Caza (Puntos + 9 Nodos)</span>
                  </button>
                </div>
              </div>

              <textarea
                value={pastedAiJson}
                onChange={(e) => setPastedAiJson(e.target.value)}
                placeholder='Pega aquí el bloque { "modelName": "...", "points": [...], "exoNodes": [...] } que te entregue la IA...'
                rows={5}
                className="w-full p-2.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-emerald-200 font-mono"
              />

              {jsonImportError && (
                <p className="text-rose-400 text-[11px] font-bold">{jsonImportError}</p>
              )}

              <div className="flex justify-end">
                <button
                  onClick={handleImportPastedJson}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer shadow"
                >
                  <GitBranch className="w-4 h-4" />
                  <span>⚡ Construir Holograma Punto a Punto y Conectar Nodos A→B</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════════
            PESTAÑA 3: PROMPT PARA FOTOS PIXEL-ART (DELANTERA/TRASERA + PUNTOS DE FUGA)
           ═══════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'prompt_pixelart' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-950 border border-amber-500/40 space-y-3">
              <div className="text-amber-300 font-bold uppercase text-xs">
                Generador de Prompt Óptico para Pedir Fotos Pixel-Art (Delantera + Trasera + Puntos de Fuga)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] text-slate-400 uppercase block mb-1">
                    Personaje / Vehículo / Criatura:
                  </label>
                  <input
                    type="text"
                    value={pixelSubject}
                    onChange={(e) => setPixelSubject(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-xs"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 uppercase block mb-1">
                    Posición de Cámara (Capas 3D):
                  </label>
                  <select
                    value={pixelViewMode}
                    onChange={(e) =>
                      setPixelViewMode(
                        e.target.value as
                          | 'front_and_back_sheet'
                          | 'single_front_ortho'
                          | 'isometric_36deg'
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-amber-200 text-xs"
                  >
                    <option value="front_and_back_sheet">
                      Delantera + Trasera (Para 2 Capas 360°)
                    </option>
                    <option value="single_front_ortho">
                      Frontal Simétrica Pura (1 Capa + Nodos)
                    </option>
                    <option value="isometric_36deg">
                      Ángulo 3/4 a 36° (Alineado con Sombra)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 uppercase block mb-1">
                    Técnica de Puntos de Fuga (Relieve Z):
                  </label>
                  <select
                    value={vanishingPointMode}
                    onChange={(e) =>
                      setVanishingPointMode(
                        e.target.value as
                          | 'central_1vp_ramp'
                          | 'zero_vp_ortho'
                          | 'diagonal_2vp'
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-cyan-200 text-xs"
                  >
                    <option value="central_1vp_ramp">
                      1 Punto de Fuga Central (Rampa Z Suave)
                    </option>
                    <option value="zero_vp_ortho">
                      0 Puntos de Fuga (Ortográfica por Brillo)
                    </option>
                    <option value="diagonal_2vp">
                      2 Puntos de Fuga Laterales (Arista Frontal)
                    </option>
                  </select>
                </div>
              </div>

              {/* Explicación aritmética de cómo los Puntos de Fuga y Frente/Dorso mejoran el acabado */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                  <div className="text-cyan-300 font-bold flex items-center gap-1">
                    <Compass className="w-3.5 h-3.5" />
                    <span>¿Por qué el Punto de Fuga mejora el relieve Z?</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    El motor calcula la altura <code className="text-amber-300">Z = L × Profundidad</code> en cada celda. Cuando las líneas convergen a 1 punto de fuga con degradado tonal continuo, las celdas vecinas tienen diferencias suaves (<code className="text-emerald-300">ΔZ ≈ 0.02</code>), creando rampas 3D inclinadas en lugar de bloques planos.
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                  <div className="text-amber-300 font-bold flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5" />
                    <span>¿Cómo armar Delantera + Trasera en el Estudio?</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    Colocas la foto <strong>Delantera</strong> en la Capa 1 (<code className="text-cyan-300">posZ = +0.10</code>) y la foto <strong>Trasera</strong> en la Capa 2 (<code className="text-cyan-300">posZ = -0.10, rotY = 180°</code>). Ambas comparten el mismo Exoesqueleto de 9 Nodos y se mueven unidas.
                  </p>
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <span className="text-[10px] text-slate-400 uppercase">
                    Prompt Óptico Listo para Copiar en tu Generador de Imágenes:
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        onSetupFrontBackLayers(pixelSubject);
                        onClose();
                      }}
                      className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center gap-1 cursor-pointer"
                      title="Crea automáticamente la Capa 1 (Delantera en Z=+0.10) y la Capa 2 (Trasera en Z=-0.10) listas para subir tus 2 fotos"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Preparar 2 Capas (Delantera + Trasera) en Estudio</span>
                    </button>

                    <button
                      onClick={() =>
                        triggerCopy(
                          pixelArtPromptText,
                          'Prompt de Fotos Pixel-Art (Frente/Dorso + Punto de Fuga) copiado.'
                        )
                      }
                      className="px-3 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar Prompt Pixel-Art</span>
                    </button>
                  </div>
                </div>
                <textarea
                  readOnly
                  value={pixelArtPromptText}
                  rows={7}
                  className="w-full p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-300 font-mono"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
