/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Play,
  Pause,
  RotateCcw,
  Layers,
  Sparkles,
  Eye,
  EyeOff,
  Sun,
  Compass,
  Maximize2,
  Minimize2,
  Upload,
  Plus,
  Trash2,
  ArrowUpRight,
  Grid,
  Zap,
  Pin,
  PinOff,
  FolderOpen,
  Image as ImageIcon,
  Sliders,
  RefreshCw,
  Save,
  Video,
  Camera,
  Copy,
} from 'lucide-react';
import {
  downloadLuctCoordinateFile,
  readLuctCoordinateFile,
} from '../utils/luctCoordinateFileStorage';
import {
  getStoredStageActors,
  StageActor,
  NpcMotionMode,
  NpcRuntimeProfile,
  getStoredInvariantVoxels,
  getStoredActorEraseCounts,
  clearInvariantGameCreations,
  NestedInvariantVoxel,
} from '../kernel/stage_store';
import {
  HIGHER_ORDER_MOTHER_CELLS,
  MotherCellVerbId,
  SecondaryExecutionCell,
  getStoredEcosystemSecondaryCells,
  attachOrUpdateSecondaryCellInEcosystem,
  toggleSecondaryCellBit9Order,
  spawnSecondaryExecutionCell,
  evaluateSecondaryCellAtStep504,
  SIN_TABLE_504,
  COS_TABLE_504,
  NestedExoskeletonBoneCell,
  NestedConstellationRAMBuffer,
  getOrBuildNestedConstellationRAM,
  buildNestedConstellationFromPackedVoxels,
  evaluateNestedConstellationInRAM,
  evaluateNpcArticulatedRAM,
  ManualLimbPoseAngles,
} from '../kernel/luct_mother_cell_engine';

// ============================================================================
// TIPOS DEL ESCENARIO ESPACIAL 4D (HOJA 07 - CONTRAPARTE ESPACIAL DE 04. HOLOGRAMA)
// ============================================================================

export type BuiltinStagePresetKind =
  | 'utero_holografico'
  | 'medusa_abisal'
  | 'auto_cyber'
  | 'arbol_profundidad'
  | 'escarabajo_solar'
  | 'npc_articulado'
  | 'proyectil_matrix'
  | 'balon_futbol'
  | 'arco_futbol'
  | 'dron_camara'
  | 'sol_toroide_binario'
  | 'planeta_holo_jupiter'
  | 'planeta_holo_saturno'
  | 'planeta_holo_urano'
  | 'planeta_holo_neptuno'
  | 'planeta_holo_tierra'
  | 'planeta_holo_venus'
  | 'planeta_holo_mercurio'
  | 'planeta_holo_marte'
  | 'ondulado_doppler'
  | 'custom_hoja03'
  | 'custom_image_layer';

export type SlowMoSubdivisionMode = 1 | 8 | 64; // 504 pasos | 4,032 micro-pasos | 32,256 ultra-micro-pasos

export type Backdrop2DStyle =
  | 'cyber_horizon'
  | 'abyssal_nebula'
  | 'fractal_forest'
  | 'womb_sanctuary'
  | 'architectural_blueprint'
  | 'solar_desert'
  | 'matrix_code'
  | 'custom_image'
  | 'none';

export type BackgroundProjectionGeometryMode =
  | 'cylindrical_quadrant' // Cuadrante Cilíndrico Curvo (Proyección Afuera -> Adentro)
  | 'rotating_cube_4faces'; // Cubo de 4 Caras Planas (Envolvente Circular en Perspectiva)

export type BackgroundQuadrantSlotId = 'north' | 'east' | 'south' | 'west';

export interface BackgroundQuadrantSlot {
  id: BackgroundQuadrantSlotId;
  label: string;
  cardinalAngleDeg: number; // 0 (Norte/Fondo), 90 (Este/Der), 180 (Sur/Frente), 270 (Oeste/Izq)
  style: Backdrop2DStyle;
  customImageSrc?: string;
  opacity: number;
  enabled: boolean;
}

export type SunEnvironmentSyncMode = 'cycle_synced' | 'fixed_manual';

export type SunColorPresetMode =
  | 'auto_day_night'
  | 'warm_gold'
  | 'calypso_cyan'
  | 'zenith_white'
  | 'womb_rose';

export interface SunEnvironmentLayerState {
  enabled: boolean;
  syncMode: SunEnvironmentSyncMode;
  cycleMultiplierX: number; // Cuántos ciclos solares por cada vuelta de 504 pasos
  manualAzimuthDeg: number; // 0..360°
  manualElevationDeg: number; // 5..85°
  intensity: number; // 0.2..2.5
  colorPreset: SunColorPresetMode;
  showSolarOrbAndRays: boolean;
  castFloorShadows: boolean;
}

export type LayerMemoryOrbEffectId =
  | 'none'
  | 'orb_maternal_womb'
  | 'orb_supernova_burst'
  | 'orb_levitation_spiral'
  | 'orb_toroidal_vortex';

export interface SpatialKeyframePose {
  posX: number;
  posY: number;
  posZ: number;
  rotX?: number;
  rotY: number;
  rotZ?: number;
  scale: number;
  visible?: boolean;
  freezeTime?: boolean;
  limbPose?: ManualLimbPoseAngles;
}

export type DroneAimMode = 'selected_layer' | 'center_stage' | 'manual_lookat';

export interface DroneKeyframePose {
  posX: number;
  posY: number;
  posZ: number;
  aimMode: DroneAimMode;
  lookAtX: number;
  lookAtY: number;
  lookAtZ: number;
  fovDeg: number;
}

export type InternalExoskeletonBone = NestedExoskeletonBoneCell;

export type GravitonVerbMode =
  | 'reposo_natural'
  | 'salto_252'
  | 'pendulo_0'
  | 'catenaria_menique';

export type HoloVisualStyleMode =
  | 'points_glow'
  | 'holo_wire_net'
  | 'solid_voxel_tex';

const CELESTIAL_VIEW_KINDS = new Set<BuiltinStagePresetKind>([
  'sol_toroide_binario',
  'planeta_holo_jupiter',
  'planeta_holo_saturno',
  'planeta_holo_urano',
  'planeta_holo_neptuno',
  'planeta_holo_tierra',
  'planeta_holo_venus',
  'planeta_holo_mercurio',
  'planeta_holo_marte',
  'ondulado_doppler',
]);

export interface CelestialOrbitalConfig {
  orbitCenterX: number;
  orbitCenterZ: number;
  orbitAroundActorId?: string;
  orbitRadius: number;
  startAngleDeg: number;
  revolutionsPerCycle: number;
  baseOrbitY?: number; // Altura base Y del plano orbital (ej. 3.20u para contrapeso libre sin tocar el suelo)
  verticalOscAmp?: number; // Amplitud de oscilación vertical en eje Y (onda senoidal)
  verticalOscPhaseDeg?: number; // Desfase vertical (0° = onda senoidal)
  orbitalPlaneTiltGain?: number; // Inclinación del plano orbital inducida por la onda senoidal de Júpiter
  dynamicAxisPrecessionDeg?: number; // Precesión e inclinación dinámica del eje de rotación (no fijo en Y)
  selfSpinRevPerCycle?: number;
  lockFacingActorId?: string; // Cara emisora +X apunta siempre al actor destino (ej. Tierra)
  followTangentFromActorId?: string; // Sigue posición y tangente de movimiento (Ondas Doppler)
  jupiterPerturbationGain?: number; // Intensidad del tirón gravitacional 3D de marea hacia Júpiter
}

export interface Stage4DActor {
  id: string;
  name: string;
  roleLabel: string;
  kind: BuiltinStagePresetKind;
  accentHex: string;
  visible: boolean;
  showExoskeleton: boolean;
  internalPulsePlaying: boolean;
  internalPulseSpeed: number;
  freezeInTime?: boolean;
  holoVisualStyle?: HoloVisualStyleMode;
  orbitalMotion?: CelestialOrbitalConfig;
  // Efecto independiente de Esfera de Recuerdo O(1) por capa
  memoryOrbEffect?: LayerMemoryOrbEffectId;
  memoryOrbIntensity?: number;
  // Rotación local adicional en ejes X y Z para manipulación espacial completa
  localRotXDeg?: number;
  localRotZDeg?: number;
  // 8 Fotogramas espaciales (K1..K8) a lo largo de la Célula 504 (cada 63 pasos)
  spatialKeyframes: SpatialKeyframePose[];
  sourceStageActor?: StageActor;
  npcConfig?: NpcRuntimeProfile;
  customImageUrl?: string;
  // Propiedades del Núcleo Antigravedad "GRAVITÓN"
  gravitonVerbMode?: GravitonVerbMode;
  gravitonPrimaryBoneIdx?: number;
  gravitonSecondaryEnabled?: boolean;
  gravitonImpulseHeight?: number;
  armDriveForce?: number;
  inertiaThreshold?: number;
  // Asignar Visión desde un nodo interno (Cabeza/Lente, Centro, Mano, Pie)
  visionAssigned?: boolean;
  visionNodeAnchor?: 'head' | 'center' | 'hand' | 'foot';
  visionYawOffsetDeg?: number;
}

interface MesaTrabajoViewProps {
  onEditActorInHoja06: (actorId: string) => void;
  onCreateNewInHoja06: () => void;
  onOpenSandbox3D?: () => void;
}

type StudioActiveTab =
  | 'capas_espaciales'
  | 'fondos_4_posiciones'
  | 'capa_sol_entorno'
  | 'trayectorias_4d';

// ============================================================================
// CONSTELACIONES Y EXOESQUELETOS ALIMENTADOS DESDE EL MOTOR CENTRAL DE CÉLULAS MADRES
// (9 Huesos Madres × 9 Sub-Anillos = 81 Posiciones de Anidación en RAM O(1))
// ============================================================================


// ============================================================================
// ESCENA POR DEFECTO EN PAUSA Y CATÁLOGO DE EJEMPLOS BASE FUNCIONANDO
// ============================================================================

function mapStoredActorToStage4DActor(
  sa: StageActor,
  idPrefix: string = 'imported_sheet'
): Stage4DActor {
  const isNpc = sa.presetType === 'npc_articulado' || Boolean(sa.npcConfig);
  const npcConfig: NpcRuntimeProfile | undefined = isNpc
    ? sa.npcConfig || {
        presetId: 'humanoide_3d',
        tibiaLeftLen: 0.35,
        tibiaRightLen: 0.35,
        motionMode: 'normal_caminar',
        assignedVerbs: [],
      }
    : undefined;
  const baseX = sa.posX ?? 0;
  const baseY = sa.posY ?? (isNpc ? -0.32 : 0.25);
  const baseZ = sa.posZ ?? 0;
  const baseRotY = sa.rotY ?? 0;
  const baseScale = sa.scale ?? 1.0;

  return {
    id: `${idPrefix}_${sa.id}`,
    name: `★ ${sa.name}`,
    roleLabel: isNpc
      ? `NPC Articulado (${npcConfig?.motionMode || 'normal_caminar'}) · Transferido`
      : sa.packedVoxels
      ? `Holograma 3D Real (${Math.floor((sa.packedVoxels.positions.length || 0) / 3)} vóxeles)`
      : 'Capa Sincronizada desde Hojas 1 / 3',
    kind: isNpc ? 'npc_articulado' : 'custom_hoja03',
    accentHex: isNpc ? '#22c55e' : '#38bdf8',
    visible: true,
    showExoskeleton: isNpc,
    internalPulsePlaying: sa.isAnimPlaying ?? false,
    internalPulseSpeed: 1.0,
    memoryOrbEffect: 'none',
    memoryOrbIntensity: 1.0,
    sourceStageActor: sa,
    npcConfig,
    visionAssigned: Boolean(sa.visionAssigned),
    visionNodeAnchor: sa.visionNodeAnchor || (isNpc ? 'head' : 'center'),
    spatialKeyframes: Array.from({ length: 8 }, () => ({
      posX: Number(baseX.toFixed(2)),
      posY: Number(baseY.toFixed(2)),
      posZ: Number(baseZ.toFixed(2)),
      rotX: 0,
      rotY: Math.round(baseRotY),
      rotZ: 0,
      scale: Number(baseScale.toFixed(2)),
      visible: true,
    })),
  };
}

function createDefaultPausedStageActors(): Stage4DActor[] {
  const stored = getStoredStageActors();
  const customFromHoja03: Stage4DActor[] = stored
    .slice(0, 6)
    .map((sa) => mapStoredActorToStage4DActor(sa, 'imported_sheet'));

  const builtinActors: Stage4DActor[] = [
    {
      id: 'actor_utero_central',
      name: '01. Útero Holográfico Materno-Fetal (3 Sub-Capas)',
      roleLabel: 'Preset Insignia de 04. Holograma · Cuna Amniótica + Bebé',
      kind: 'utero_holografico',
      accentHex: '#f43f5e',
      visible: true,
      showExoskeleton: false,
      internalPulsePlaying: false, // EN PAUSA POR DEFECTO
      internalPulseSpeed: 1.0,
      memoryOrbEffect: 'orb_maternal_womb',
      memoryOrbIntensity: 1.0,
      spatialKeyframes: [
        { posX: 0.0, posY: 0.35, posZ: 0.0, rotY: 0, scale: 1.25 },
        { posX: 0.25, posY: 0.48, posZ: 0.2, rotY: 12, scale: 1.28 },
        { posX: 0.0, posY: 0.58, posZ: 0.35, rotY: 0, scale: 1.32 },
        { posX: -0.25, posY: 0.48, posZ: 0.2, rotY: -12, scale: 1.28 },
        { posX: 0.0, posY: 0.35, posZ: 0.0, rotY: 0, scale: 1.25 },
        { posX: 0.2, posY: 0.28, posZ: -0.2, rotY: 8, scale: 1.22 },
        { posX: 0.0, posY: 0.22, posZ: -0.3, rotY: 0, scale: 1.20 },
        { posX: -0.2, posY: 0.28, posZ: -0.2, rotY: -8, scale: 1.22 },
      ],
    },
    {
      id: 'actor_medusa_1',
      name: '02. Medusa Bioluminiscente Abisal',
      roleLabel: 'Órbita Espacial Superior · Hidrodinámica A→B',
      kind: 'medusa_abisal',
      accentHex: '#22d3ee',
      visible: true,
      showExoskeleton: false,
      internalPulsePlaying: false, // EN PAUSA POR DEFECTO
      internalPulseSpeed: 1.15,
      memoryOrbEffect: 'orb_levitation_spiral',
      memoryOrbIntensity: 0.85,
      spatialKeyframes: [
        { posX: -2.4, posY: 0.65, posZ: 0.8, rotY: 20, scale: 0.95 },
        { posX: -1.2, posY: 1.05, posZ: 0.4, rotY: 10, scale: 1.0 },
        { posX: 0.2, posY: 1.25, posZ: -0.2, rotY: 0, scale: 1.05 },
        { posX: 1.8, posY: 0.95, posZ: -0.5, rotY: -15, scale: 1.0 },
        { posX: 2.5, posY: 0.55, posZ: 0.2, rotY: -25, scale: 0.95 },
        { posX: 1.2, posY: 0.35, posZ: 0.9, rotY: -10, scale: 0.92 },
        { posX: -0.4, posY: 0.25, posZ: 1.1, rotY: 5, scale: 0.95 },
        { posX: -1.8, posY: 0.45, posZ: 1.0, rotY: 15, scale: 0.95 },
      ],
    },
    {
      id: 'actor_arbol_3',
      name: '03. Árbol Fractal de Profundidad (Oeste)',
      roleLabel: 'Ancla de Escala Cercana (Z = +1.85)',
      kind: 'arbol_profundidad',
      accentHex: '#10b981',
      visible: true,
      showExoskeleton: false,
      internalPulsePlaying: false, // EN PAUSA POR DEFECTO
      internalPulseSpeed: 0.8,
      memoryOrbEffect: 'none',
      memoryOrbIntensity: 1.0,
      spatialKeyframes: Array.from({ length: 8 }, (_, k) => ({
        posX: -2.95,
        posY: -0.68,
        posZ: 1.85,
        rotY: k * 4,
        scale: 1.15,
      })),
    },
    {
      id: 'actor_arbol_4',
      name: '04. Árbol Fractal de Horizonte (Este)',
      roleLabel: 'Ancla de Profundidad Lejana (Z = -2.40)',
      kind: 'arbol_profundidad',
      accentHex: '#34d399',
      visible: true,
      showExoskeleton: false,
      internalPulsePlaying: false, // EN PAUSA POR DEFECTO
      internalPulseSpeed: 0.75,
      memoryOrbEffect: 'none',
      memoryOrbIntensity: 1.0,
      spatialKeyframes: Array.from({ length: 8 }, (_, k) => ({
        posX: 2.75,
        posY: -0.68,
        posZ: -2.4,
        rotY: -k * 4,
        scale: 0.95,
      })),
    },
  ];

  return [...builtinActors, ...customFromHoja03];
}

const DEFAULT_DRONE_KEYFRAMES: DroneKeyframePose[] = Array.from({ length: 8 }, (_, k) => {
  const ang = ((k - 3.5) / 8) * Math.PI * 0.45;
  return {
    posX: Number((Math.sin(ang) * 9.5).toFixed(2)),
    posY: Number((1.85 + Math.sin((k / 7) * Math.PI) * 0.65).toFixed(2)),
    posZ: Number((Math.cos(ang) * 9.5).toFixed(2)),
    aimMode: 'selected_layer',
    lookAtX: 0,
    lookAtY: 0.35,
    lookAtZ: 0,
    fovDeg: 48,
  };
});

const DEFAULT_4_QUADRANT_SLOTS: BackgroundQuadrantSlot[] = [
  {
    id: 'north',
    label: 'Posición 1 · Norte (Fondo Central 0°)',
    cardinalAngleDeg: 0,
    style: 'womb_sanctuary',
    opacity: 0.72,
    enabled: true,
  },
  {
    id: 'east',
    label: 'Posición 2 · Este (Flanco Derecho 90°)',
    cardinalAngleDeg: 90,
    style: 'abyssal_nebula',
    opacity: 0.68,
    enabled: true,
  },
  {
    id: 'south',
    label: 'Posición 3 · Sur (Contraplano Frontal 180°)',
    cardinalAngleDeg: 180,
    style: 'cyber_horizon',
    opacity: 0.48,
    enabled: true,
  },
  {
    id: 'west',
    label: 'Posición 4 · Oeste (Flanco Izquierdo 270°)',
    cardinalAngleDeg: 270,
    style: 'fractal_forest',
    opacity: 0.68,
    enabled: true,
  },
];

// ============================================================================
// GENERADOR DE TEXTURAS 2D PROCEDURALES PARA LOS 4 CUADRANTES Y EL FONDO
// ============================================================================

function createBackdrop2DTexture(
  style: Backdrop2DStyle,
  vpX: number,
  vpY: number,
  slotLabel?: string
): THREE.CanvasTexture | null {
  if (style === 'none') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w * 0.5 + (vpX / 4.5) * (w * 0.35);
  const cy = h * 0.55 - (vpY / 3.0) * (h * 0.35);

  if (style === 'womb_sanctuary') {
    const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 340);
    grad.addColorStop(0, '#fff1f2');
    grad.addColorStop(0.28, '#fb7185');
    grad.addColorStop(0.65, '#881337');
    grad.addColorStop(1, '#1e0514');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Anillos concéntricos de resonancia amniótica
    for (let r = 40; r <= 280; r += 36) {
      ctx.strokeStyle = 'rgba(254, 205, 211, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (style === 'cyber_horizon') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.52, '#083344');
    grad.addColorStop(0.56, '#155e75');
    grad.addColorStop(1, '#042f2e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const sunGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 130);
    sunGrad.addColorStop(0, 'rgba(250, 204, 21, 0.95)');
    sunGrad.addColorStop(0.35, 'rgba(34, 211, 238, 0.55)');
    sunGrad.addColorStop(1, 'rgba(8, 51, 68, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 130, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'abyssal_nebula') {
    const grad = ctx.createRadialGradient(cx, cy, 15, cx, cy, 320);
    grad.addColorStop(0, '#164e63');
    grad.addColorStop(0.45, '#1e1b4b');
    grad.addColorStop(1, '#020617');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 72; i++) {
      const sx = ((i * 73) % 500) + 6;
      const sy = ((i * 137) % 480) + 10;
      ctx.fillStyle = i % 3 === 0 ? '#67e8f9' : i % 2 === 0 ? '#f472b6' : '#fde047';
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3) + 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'fractal_forest') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.62, '#064e3b');
    grad.addColorStop(1, '#022c22');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.42)';
    ctx.lineWidth = 2.5;
    for (let t = -4; t <= 4; t++) {
      if (t === 0) continue;
      const tx = cx + t * 52;
      ctx.beginPath();
      ctx.moveTo(tx, h);
      ctx.lineTo(tx, cy - Math.abs(t) * 18);
      ctx.stroke();
    }
  } else if (style === 'solar_desert') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#451a03');
    grad.addColorStop(0.5, '#b45309');
    grad.addColorStop(0.55, '#f59e0b');
    grad.addColorStop(1, '#78350f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const sunGrad = ctx.createRadialGradient(cx, cy - 30, 12, cx, cy - 30, 110);
    sunGrad.addColorStop(0, '#fef08a');
    sunGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.6)');
    sunGrad.addColorStop(1, 'rgba(180, 83, 9, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(cx, cy - 30, 110, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'matrix_code') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#010804');
    grad.addColorStop(0.5, '#02160a');
    grad.addColorStop(1, '#010804');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Columnas de código holográfico Matrix / LUCT 504
    const glyphs = ['0', '1', '8', '9', '5', '0', '4', '3', '6', 'A', 'B', 'λ', 'Δ', 'Ω', '▓', '█'];
    ctx.font = 'bold 14px monospace';
    for (let col = 0; col < 32; col++) {
      const xCol = col * 16 + 4;
      const headRow = (col * 7 + 5) % 28;
      for (let row = 0; row < 30; row++) {
        const dist = (headRow - row + 30) % 30;
        if (dist > 15) continue;
        const ch = glyphs[(col * 13 + row * 7) % glyphs.length];
        if (dist === 0) {
          ctx.fillStyle = '#d9f99d';
        } else if (dist < 4) {
          ctx.fillStyle = '#4ade80';
        } else {
          const alpha = Math.max(0.08, 1 - dist / 15);
          ctx.fillStyle = `rgba(16, 185, 129, ${alpha.toFixed(2)})`;
        }
        ctx.fillText(ch, xCol, row * 17 + 16);
      }
    }
    // Líneas de escaneo horizontal holográfico
    ctx.fillStyle = 'rgba(34, 197, 94, 0.08)';
    for (let sy = 0; sy < h; sy += 6) {
      ctx.fillRect(0, sy, w, 1);
    }
  } else {
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, w, h);
  }

  // Retícula de perspectiva desde el borde exterior hacia el centro (Afuera -> Adentro)
  ctx.strokeStyle = style === 'matrix_code' ? 'rgba(74, 222, 128, 0.24)' : 'rgba(45, 212, 191, 0.34)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * 420, cy + Math.sin(ang) * 420);
    ctx.stroke();
  }

  // Marco perimetral y diana del Punto de Fuga
  ctx.strokeStyle = style === 'matrix_code' ? 'rgba(74, 222, 128, 0.65)' : 'rgba(56, 189, 248, 0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.strokeStyle = style === 'matrix_code' ? '#4ade80' : '#facc15';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.stroke();

  if (slotLabel) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.fillRect(14, 14, 250, 28);
    ctx.fillStyle = style === 'matrix_code' ? '#4ade80' : '#5eead4';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(slotLabel, 22, 33);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// COMPONENTE PRINCIPAL: MESA DE TRABAJO 4D (CONTRAPARTE DE 04. HOLOGRAMA)
// ============================================================================

export const MesaTrabajoView: React.FC<MesaTrabajoViewProps> = ({
  onEditActorInHoja06,
  onCreateNewInHoja06,
  onOpenSandbox3D,
}) => {
  // ─── 1. POR DEFECTO TODO EN PAUSA (REGLA EXPLÍCITA DE NELSON) ─────────────
  const [actors, setActors] = useState<Stage4DActor[]>(() =>
    createDefaultPausedStageActors()
  );
  const [selectedActorId, setSelectedActorId] = useState<string>('actor_utero_central');
  const [activeKeyframeIdx, setActiveKeyframeIdx] = useState<number>(0); // 0..7 (K1..K8)
  const [isPlayingScene, setIsPlayingScene] = useState<boolean>(false); // SIEMPRE EN PAUSA POR DEFECTO
  const [slowMoDivision, setSlowMoDivision] = useState<SlowMoSubdivisionMode>(1);
  const [microStep, setMicroStep] = useState<number>(0);
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const fullScreenContainerRef = useRef<HTMLDivElement | null>(null);
  const [isCleanRecordingMode, setIsCleanRecordingMode] = useState<boolean>(false);
  const [cleanHudState, setCleanHudState] = useState<'expanded' | 'minimized' | 'hidden'>('expanded');
  const [areEditorPanelsMinimized, setAreEditorPanelsMinimized] = useState<boolean>(false);
  const [activeCameraOrientationLabel, setActiveCameraOrientationLabel] = useState<string>('Frente 0° (Público)');
  const [savedStartPoseA, setSavedStartPoseA] = useState<SpatialKeyframePose | null>(null);
  const [theaterToast, setTheaterToast] = useState<string | null>(null);

  const handleToggleFullScreen = () => {
    setIsFullScreen((prev) => {
      const next = !prev;
      if (next) {
        const el = fullScreenContainerRef.current;
        if (el && el.requestFullscreen) {
          el.requestFullscreen().catch(() => {});
        }
      } else if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullScreen) {
        setIsFullScreen(false);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      }
    };
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && isFullScreen) {
        // Mantiene sincronía si el usuario salió con ESC del navegador
        setIsFullScreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [isFullScreen]);

  // ─── 2. NAVEGACIÓN ESTILO 04. HOLOGRAMA + PANEL AVANZADO + DRON DE CÁMARA ───
  const [activeStudioTab, setActiveStudioTab] = useState<StudioActiveTab>('capas_espaciales');
  const [showAdvancedInspector, setShowAdvancedInspector] = useState<boolean>(false);
  const [cameraFollowMode, setCameraFollowMode] = useState<'layer_center' | 'spatial_free'>('layer_center');
  const [cameraViewSource, setCameraViewSource] = useState<'outside_director' | 'drone_lens'>('outside_director');
  const [showDroneInOutsideView, setShowDroneInOutsideView] = useState<boolean>(true);
  const [droneKeyframes, setDroneKeyframes] = useState<DroneKeyframePose[]>(() =>
    DEFAULT_DRONE_KEYFRAMES.map((k) => ({ ...k }))
  );
  const [isPanelPinnedToCanvas, setIsPanelPinnedToCanvas] = useState<boolean>(false);
  const [pinnedPanelPos, setPinnedPanelPos] = useState<{ x: number; y: number }>({
    x: 18,
    y: 56,
  });
  const isDraggingPinnedRef = useRef<boolean>(false);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  // ─── 3. MODAL / GALERÍA DE EJEMPLOS BASE FUNCIONANDO ───────────────────────
  const [showWorkingExamplesModal, setShowWorkingExamplesModal] = useState<boolean>(false);
  const [activeExampleTitle, setActiveExampleTitle] = useState<string>(
    'Modo Estudio en Pausa (Selecciona un Ejemplo Base o trae tus Hologramas / NPC)'
  );

  // ─── 4. FONDOS EN LAS 4 POSICIONES + CUADRANTE CILÍNDRICO AMPLIADO + CICLO X ───
  const [projectionGeometryMode, setProjectionGeometryMode] =
    useState<BackgroundProjectionGeometryMode>('cylindrical_quadrant');
  const [quadrantSlots, setQuadrantSlots] = useState<BackgroundQuadrantSlot[]>(
    () => DEFAULT_4_QUADRANT_SLOTS
  );
  const [rotateBackgroundsInCycleX, setRotateBackgroundsInCycleX] =
    useState<boolean>(true);
  const [backgroundCycleMultiplierX, setBackgroundCycleMultiplierX] =
    useState<number>(1);
  const [manualBackgroundRotationDeg, setManualBackgroundRotationDeg] =
    useState<number>(0);
  const [cylinderRadius, setCylinderRadius] = useState<number>(18.0);
  const [cylinderHeight, setCylinderHeight] = useState<number>(11.5);
  const [quadrantArcApertureDeg, setQuadrantArcApertureDeg] =
    useState<number>(84);
  const [showInwardPerspectiveRays, setShowInwardPerspectiveRays] =
    useState<boolean>(true);

  // Grilla Replegable Suelo -> Fondo y Punto de Fuga
  const [foldAngleDeg, setFoldAngleDeg] = useState<number>(85);
  const [vanishingPointX, setVanishingPointX] = useState<number>(0.0);
  const [vanishingPointY, setVanishingPointY] = useState<number>(1.35);
  const [showFloorGrid, setShowFloorGrid] = useState<boolean>(true);
  const [showActorLabels, setShowActorLabels] = useState<boolean>(true);
  const [hideCameraGuideLines, setHideCameraGuideLines] = useState<boolean>(false);
  const [naturalFloatingMode, setNaturalFloatingMode] = useState<boolean>(false);
  const preRecordingGuidesRef = useRef<{ hideLines: boolean; floatNatural: boolean } | null>(null);

  const handleEnterCleanRecording = () => {
    preRecordingGuidesRef.current = {
      hideLines: hideCameraGuideLines,
      floatNatural: naturalFloatingMode,
    };
    setHideCameraGuideLines(true);
    setNaturalFloatingMode(true);
    setCleanHudState('expanded');
    setIsCleanRecordingMode(true);
  };

  const handleExitCleanRecording = () => {
    setIsCleanRecordingMode(false);
    setCleanHudState('expanded');
    if (preRecordingGuidesRef.current) {
      setHideCameraGuideLines(preRecordingGuidesRef.current.hideLines);
      setNaturalFloatingMode(preRecordingGuidesRef.current.floatNatural);
      preRecordingGuidesRef.current = null;
    }
  };

  // ─── 5. CAPA DE ENTORNO: SOL & ILUMINACIÓN ASOCIADA AL CICLO DE ESCENA ─────
  const [sunLayer, setSunLayer] = useState<SunEnvironmentLayerState>({
    enabled: true,
    syncMode: 'cycle_synced',
    cycleMultiplierX: 1,
    manualAzimuthDeg: 45,
    manualElevationDeg: 52,
    intensity: 1.45,
    colorPreset: 'auto_day_night',
    showSolarOrbAndRays: true,
    castFloorShadows: true,
  });

  // ─── 6. PROYECTOR 4D DE ESQUINAS Y CARRUSEL DE FOTOGRAMAS ──────────────────
  const [showProjector4D, setShowProjector4D] = useState<boolean>(true);
  const [projector4DHeight, setProjector4DHeight] = useState<number>(4.2);
  const [projector4DDepthZ, setProjector4DDepthZ] = useState<number>(5.4);
  const [orbitKeyframesIn4DCone, setOrbitKeyframesIn4DCone] = useState<boolean>(true);

  // Texturas personalizadas subidas para cada una de las 4 posiciones (Norte, Este, Sur, Oeste)
  const slotTextureRefs = useRef<Record<BackgroundQuadrantSlotId, THREE.Texture | null>>({
    north: null,
    east: null,
    south: null,
    west: null,
  });
  const [slotTextureVersion, setSlotTextureVersion] = useState<number>(0);
  const slotFileInputRefs = useRef<Record<BackgroundQuadrantSlotId, HTMLInputElement | null>>({
    north: null,
    east: null,
    south: null,
    west: null,
  });
  const newLayerImageInputRef = useRef<HTMLInputElement | null>(null);

  // ─── 6B. PISO HOLOGRÁFICO EN LA GRILLA + SUBIR FOTO + CRECER MAPA (1x..4x) ───
  const [mapScaleFactor, setMapScaleFactor] = useState<number>(1); // 1x (9x9), 2x (18x18), 3x (27x27), 4x (36x36)
  const [floorHoloPreset, setFloorHoloPreset] = useState<
    'desierto_dunas' | 'nieve_polar' | 'oceano_bioluminiscente' | 'cristal_cuantico' | 'custom_photo' | 'none'
  >('desierto_dunas');
  const [floorHoloReliefAmp, setFloorHoloReliefAmp] = useState<number>(0.42);
  const [floorHoloOpacity, setFloorHoloOpacity] = useState<number>(0.82);
  const [floorCustomPhotoName, setFloorCustomPhotoName] = useState<string>('');
  const [floorCustomPhotoVersion, setFloorCustomPhotoVersion] = useState<number>(0);
  const floorCustomPixelsRef = useRef<{
    w: number;
    h: number;
    rgb: Float32Array;
    luma: Float32Array;
  } | null>(null);
  const floorPhotoInputRef = useRef<HTMLInputElement | null>(null);

  // ─── 6C. PUNTOS DE FUGA DESDE UN FOCO DIRIGIDO ("MUNDO ILUSIÓN" VIVO) ────────
  const [illusionFocusMode, setIllusionFocusMode] = useState<
    'off' | 'corner_fixed' | 'follow_character'
  >('follow_character');
  const [illusionCornerId, setIllusionCornerId] = useState<'NE' | 'NW' | 'SE' | 'SW'>('NE');
  const [illusionTargetActorId, setIllusionTargetActorId] = useState<string>('actor_medusa_der');
  const [illusionDistortionStrength, setIllusionDistortionStrength] = useState<number>(0.68);
  const liveActorPositionsRef = useRef<
    Record<
      string,
      {
        x: number;
        y: number;
        z: number;
        rotYRad: number;
        nodeCamX: number;
        nodeCamY: number;
        nodeCamZ: number;
        nodeLookX: number;
        nodeLookY: number;
        nodeLookZ: number;
      }
    >
  >({});

  // ─── 6D. MODO SANDBOX CON "OJO" (FUNCIÓN VISTA / POSESIÓN DE CÁMARA) ─────────
  const [eyeModeActorId, setEyeModeActorId] = useState<string | null>(null);
  const [eyeYawOffsetDeg, setEyeYawOffsetDeg] = useState<number>(0);
  const [eyePitchDeg, setEyePitchDeg] = useState<number>(-4);
  const [eyeHeightOffset, setEyeHeightOffset] = useState<number>(0.55);

  // ─── 6E. DESHACER / REHACER (UNDO / REDO) Y PORTAPAPELES DE FOTOGRAMAS ──────
  interface MesaHistorySnapshot {
    actors: Stage4DActor[];
    droneKeyframes: DroneKeyframePose[];
    selectedActorId: string;
    activeKeyframeIdx: number;
    mapScaleFactor: number;
    floorHoloPreset: 'desierto_dunas' | 'nieve_polar' | 'oceano_bioluminiscente' | 'cristal_cuantico' | 'custom_photo' | 'none';
    floorHoloReliefAmp: number;
    illusionFocusMode: 'off' | 'corner_fixed' | 'follow_character';
    illusionCornerId: 'NE' | 'NW' | 'SE' | 'SW';
    illusionTargetActorId: string;
    illusionDistortionStrength: number;
    foldAngleDeg: number;
    vanishingPointX: number;
    vanishingPointY: number;
  }
  const undoStackRef = useRef<MesaHistorySnapshot[]>([]);
  const redoStackRef = useRef<MesaHistorySnapshot[]>([]);
  const [historyCountsUI, setHistoryCountsUI] = useState<{ undo: number; redo: number }>({
    undo: 0,
    redo: 0,
  });
  const [copiedPoseClipboard, setCopiedPoseClipboard] =
    useState<SpatialKeyframePose | null>(null);
  const sceneJsonInputRef = useRef<HTMLInputElement | null>(null);

  const captureCurrentSnapshot = (): MesaHistorySnapshot => ({
    actors: JSON.parse(JSON.stringify(actors)),
    droneKeyframes: JSON.parse(JSON.stringify(droneKeyframes)),
    selectedActorId,
    activeKeyframeIdx,
    mapScaleFactor,
    floorHoloPreset,
    floorHoloReliefAmp,
    illusionFocusMode,
    illusionCornerId,
    illusionTargetActorId,
    illusionDistortionStrength,
    foldAngleDeg,
    vanishingPointX,
    vanishingPointY,
  });

  const pushUndoSnapshot = () => {
    const snap = captureCurrentSnapshot();
    undoStackRef.current.push(snap);
    if (undoStackRef.current.length > 64) {
      undoStackRef.current.shift();
    }
    redoStackRef.current = [];
    setHistoryCountsUI({
      undo: undoStackRef.current.length,
      redo: 0,
    });
  };

  const applyHistorySnapshot = (snap: MesaHistorySnapshot) => {
    setActors(snap.actors);
    if (Array.isArray(snap.droneKeyframes) && snap.droneKeyframes.length === 8) {
      setDroneKeyframes(snap.droneKeyframes);
    }
    setSelectedActorId(snap.selectedActorId);
    setActiveKeyframeIdx(snap.activeKeyframeIdx);
    setMapScaleFactor(snap.mapScaleFactor);
    setFloorHoloPreset(snap.floorHoloPreset);
    setFloorHoloReliefAmp(snap.floorHoloReliefAmp);
    setIllusionFocusMode(snap.illusionFocusMode);
    setIllusionCornerId(snap.illusionCornerId);
    setIllusionTargetActorId(snap.illusionTargetActorId);
    setIllusionDistortionStrength(snap.illusionDistortionStrength);
    setFoldAngleDeg(snap.foldAngleDeg);
    setVanishingPointX(snap.vanishingPointX);
    setVanishingPointY(snap.vanishingPointY);
  };

  const handleUndoStage = () => {
    if (undoStackRef.current.length === 0) return;
    const prevSnap = undoStackRef.current.pop()!;
    redoStackRef.current.push(captureCurrentSnapshot());
    applyHistorySnapshot(prevSnap);
    setHistoryCountsUI({
      undo: undoStackRef.current.length,
      redo: redoStackRef.current.length,
    });
  };

  const handleRedoStage = () => {
    if (redoStackRef.current.length === 0) return;
    const nextSnap = redoStackRef.current.pop()!;
    undoStackRef.current.push(captureCurrentSnapshot());
    applyHistorySnapshot(nextSnap);
    setHistoryCountsUI({
      undo: undoStackRef.current.length,
      redo: redoStackRef.current.length,
    });
  };

  const handleUploadFloorHoloPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    pushUndoSnapshot();
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      const img = new Image();
      img.onload = () => {
        const w = 64;
        const h = 64;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h).data;
        const rgb = new Float32Array(w * h * 3);
        const luma = new Float32Array(w * h);
        for (let i = 0; i < w * h; i++) {
          const r = imgData[i * 4] / 255;
          const g = imgData[i * 4 + 1] / 255;
          const b = imgData[i * 4 + 2] / 255;
          rgb[i * 3] = r;
          rgb[i * 3 + 1] = g;
          rgb[i * 3 + 2] = b;
          luma[i] = 0.299 * r + 0.587 * g + 0.114 * b;
        }
        floorCustomPixelsRef.current = { w, h, rgb, luma };
        setFloorCustomPhotoName(file.name);
        setFloorHoloPreset('custom_photo');
        setFloorCustomPhotoVersion((v) => v + 1);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleExportCompleteSceneJson = () => {
    const coords = {
      actors,
      droneKeyframes,
      cameraViewSource,
      ecosystemSecondaryCells,
      mapScaleFactor,
      floorHoloPreset,
      floorHoloReliefAmp,
      floorHoloOpacity,
      illusionFocusMode,
      illusionCornerId,
      illusionTargetActorId,
      illusionDistortionStrength,
      foldAngleDeg,
      vanishingPointX,
      vanishingPointY,
      showFloorGrid,
      projectionGeometryMode,
      quadrantSlots,
      rotateBackgroundsInCycleX,
      backgroundCycleMultiplierX,
      manualBackgroundRotationDeg,
      cylinderRadius,
      cylinderHeight,
      quadrantArcApertureDeg,
      showInwardPerspectiveRays,
      sunLayer,
      showProjector4D,
      projector4DHeight,
      projector4DDepthZ,
      orbitKeyframesIn4DCone,
    };
    downloadLuctCoordinateFile(
      'escena_4d_mesa_trabajo',
      'stage',
      activeExampleTitle || 'Escena 4D Mesa de Trabajo',
      coords
    );
  };

  const handleClearStageBlank = () => {
    pushUndoSnapshot();
    setActors([]);
    setSelectedActorId('');
    clearInvariantGameCreations();
    setIsPlayingScene(false);
    setActiveExampleTitle('Lienzo en Blanco (Escena Limpia)');
  };

  const handleImportCompleteSceneJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    pushUndoSnapshot();
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '{}'));
        if (Array.isArray(parsed.actors) && parsed.actors.length > 0) {
          setActors(parsed.actors);
          setSelectedActorId(parsed.actors[0].id);
        }
        if (Array.isArray(parsed.droneKeyframes) && parsed.droneKeyframes.length === 8) {
          setDroneKeyframes(parsed.droneKeyframes);
        }
        if (parsed.cameraViewSource === 'drone_lens' || parsed.cameraViewSource === 'outside_director') {
          setCameraViewSource(parsed.cameraViewSource);
        }
        if (typeof parsed.mapScaleFactor === 'number') setMapScaleFactor(parsed.mapScaleFactor);
        if (parsed.floorHoloPreset) setFloorHoloPreset(parsed.floorHoloPreset);
        if (typeof parsed.floorHoloReliefAmp === 'number') setFloorHoloReliefAmp(parsed.floorHoloReliefAmp);
        if (typeof parsed.floorHoloOpacity === 'number') setFloorHoloOpacity(parsed.floorHoloOpacity);
        if (parsed.illusionFocusMode) setIllusionFocusMode(parsed.illusionFocusMode);
        if (parsed.illusionCornerId) setIllusionCornerId(parsed.illusionCornerId);
        if (parsed.illusionTargetActorId) setIllusionTargetActorId(parsed.illusionTargetActorId);
        if (typeof parsed.illusionDistortionStrength === 'number') {
          setIllusionDistortionStrength(parsed.illusionDistortionStrength);
        }
        if (typeof parsed.foldAngleDeg === 'number') setFoldAngleDeg(parsed.foldAngleDeg);
        if (typeof parsed.vanishingPointX === 'number') setVanishingPointX(parsed.vanishingPointX);
        if (typeof parsed.vanishingPointY === 'number') setVanishingPointY(parsed.vanishingPointY);
        if (Array.isArray(parsed.quadrantSlots)) setQuadrantSlots(parsed.quadrantSlots);
        if (parsed.sunLayer) setSunLayer(parsed.sunLayer);
        if (parsed.activeExampleTitle) setActiveExampleTitle(parsed.activeExampleTitle);
      } catch {
        // Ignorar archivo JSON inválido
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Locomoción Sandbox para el personaje poseído con "OJO" (solo si NO es estático como un Árbol)
  const handleMovePossessedEyeActor = (dx: number, dz: number, dYawDeg: number = 0) => {
    if (!eyeModeActorId) return;
    const targetActor = actors.find((a) => a.id === eyeModeActorId);
    if (!targetActor) return;
    if (dYawDeg !== 0) {
      setEyeYawOffsetDeg((prev) => (prev + dYawDeg + 360) % 360);
    }
    // Si es un Árbol Fractal, su velocidad de traslación es v = 0 (solo observa 360°)
    if (targetActor.kind === 'arbol_profundidad') return;
    if (dx === 0 && dz === 0) return;

    const boundLimit = 4.2 * mapScaleFactor;
    setActors((prev) =>
      prev.map((a) => {
        if (a.id !== eyeModeActorId) return a;
        return {
          ...a,
          spatialKeyframes: a.spatialKeyframes.map((kf) => ({
            ...kf,
            posX: Math.max(-boundLimit, Math.min(boundLimit, Number((kf.posX + dx).toFixed(2)))),
            posZ: Math.max(-boundLimit, Math.min(boundLimit, Number((kf.posZ + dz).toFixed(2)))),
          })),
        };
      })
    );
  };

  // Atajos de teclado: Ctrl+Z / Ctrl+Y (Undo/Redo) + WASD/Q/E cuando el modo OJO está activo
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (ev.key === 'Escape' && isCleanRecordingMode) {
        ev.preventDefault();
        handleExitCleanRecording();
        return;
      }

      if (isCleanRecordingMode && (ev.key === 'h' || ev.key === 'H')) {
        ev.preventDefault();
        setCleanHudState((prev) => (prev === 'hidden' ? 'expanded' : 'hidden'));
        return;
      }

      if ((isCleanRecordingMode || isFullScreen) && ev.code === 'Space') {
        ev.preventDefault();
        if (isPlayingScene) {
          handlePauseAllScene();
        } else {
          handleResumeAllScene();
        }
        return;
      }

      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && !ev.shiftKey) {
        ev.preventDefault();
        handleUndoStage();
        return;
      }
      if (
        (ev.ctrlKey || ev.metaKey) &&
        (ev.key.toLowerCase() === 'y' || (ev.shiftKey && ev.key.toLowerCase() === 'z'))
      ) {
        ev.preventDefault();
        handleRedoStage();
        return;
      }

      if (eyeModeActorId) {
        const step = 0.28;
        if (ev.key === 'q' || ev.key === 'Q' || ev.key === 'ArrowLeft') {
          ev.preventDefault();
          setEyeYawOffsetDeg((p) => (p - 12 + 360) % 360);
        } else if (ev.key === 'e' || ev.key === 'E' || ev.key === 'ArrowRight') {
          ev.preventDefault();
          setEyeYawOffsetDeg((p) => (p + 12) % 360);
        } else if (ev.key === 'w' || ev.key === 'W' || ev.key === 'ArrowUp') {
          ev.preventDefault();
          const rad = (eyeYawOffsetDeg * Math.PI) / 180;
          handleMovePossessedEyeActor(Math.sin(rad) * step, -Math.cos(rad) * step, 0);
        } else if (ev.key === 's' || ev.key === 'S' || ev.key === 'ArrowDown') {
          ev.preventDefault();
          const rad = (eyeYawOffsetDeg * Math.PI) / 180;
          handleMovePossessedEyeActor(-Math.sin(rad) * step, Math.cos(rad) * step, 0);
        } else if (ev.key === 'a' || ev.key === 'A') {
          ev.preventDefault();
          const rad = ((eyeYawOffsetDeg - 90) * Math.PI) / 180;
          handleMovePossessedEyeActor(Math.sin(rad) * step, -Math.cos(rad) * step, 0);
        } else if (ev.key === 'd' || ev.key === 'D') {
          ev.preventDefault();
          const rad = ((eyeYawOffsetDeg + 90) * Math.PI) / 180;
          handleMovePossessedEyeActor(Math.sin(rad) * step, -Math.cos(rad) * step, 0);
        } else if (ev.key === 'Escape') {
          setEyeModeActorId(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Sincronizar actores enviados en tiempo real desde 01. Holograma o 03. Hombre Basal & NPC
  useEffect(() => {
    const syncCrossSheetActors = () => {
      const stored = getStoredStageActors();
      if (stored.length === 0) return;
      setActors((prev) => {
        const nextList = [...prev];
        let changed = false;
        stored.forEach((sa) => {
          const targetId = `imported_sheet_${sa.id}`;
          const mapped = mapStoredActorToStage4DActor(sa, 'imported_sheet');
          const existingIdx = nextList.findIndex(
            (a) => a.id === targetId || a.sourceStageActor?.id === sa.id
          );
          if (existingIdx >= 0) {
            const existing = nextList[existingIdx];
            nextList[existingIdx] = {
              ...existing,
              name: mapped.name,
              roleLabel: mapped.roleLabel,
              kind: mapped.kind,
              npcConfig: mapped.npcConfig || existing.npcConfig,
              sourceStageActor: sa,
            };
            changed = true;
          } else {
            nextList.push(mapped);
            changed = true;
          }
        });
        return changed ? nextList : prev;
      });
    };

    syncCrossSheetActors();
    window.addEventListener('luct_stage_actors_updated', syncCrossSheetActors);
    return () => {
      window.removeEventListener('luct_stage_actors_updated', syncCrossSheetActors);
    };
  }, []);

  // Presets guardados en localStorage desde 04. Holograma (Módulo 3/4)
  const [savedHoloPresetsList, setSavedHoloPresetsList] = useState<
    { id: string; name: string; imageSrc?: string }[]
  >([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('luct_holo_studio_custom_presets_v2');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSavedHoloPresetsList(
            parsed
              .filter(Boolean)
              .map((p: any, i: number) => ({
                id: p.id || `custom_preset_${i}`,
                name: p.name || `Preset Guardado ${i + 1}`,
                imageSrc: p.imageSrc,
              }))
          );
        }
      }
    } catch {
      // Ignorar errores de lectura de localStorage
    }
  }, []);

  // Vóxeles/Píxeles Invariantes Anidados desde 03c. Sandbox DOOM
  const invariantVoxelsRef = useRef<NestedInvariantVoxel[]>(getStoredInvariantVoxels());
  const actorEraseCountsRef = useRef<Record<string, number>>(getStoredActorEraseCounts());
  const [gameVoxelsCountUI, setGameVoxelsCountUI] = useState<number>(
    () => getStoredInvariantVoxels().length
  );

  // Células Secundarias de Orden y Ejecución (8+1=9) adheridas desde el Ecosistema de Células Madres
  const [ecosystemSecondaryCells, setEcosystemSecondaryCells] = useState<
    SecondaryExecutionCell[]
  >(() => getStoredEcosystemSecondaryCells());
  const ecosystemSecondaryCellsRef = useRef<SecondaryExecutionCell[]>(
    ecosystemSecondaryCells
  );
  ecosystemSecondaryCellsRef.current = ecosystemSecondaryCells;

  useEffect(() => {
    const syncVoxels = () => {
      const latest = getStoredInvariantVoxels();
      invariantVoxelsRef.current = latest;
      actorEraseCountsRef.current = getStoredActorEraseCounts();
      setGameVoxelsCountUI(latest.length);
    };
    const syncEcosystemCells = () => {
      const latestCells = getStoredEcosystemSecondaryCells();
      ecosystemSecondaryCellsRef.current = latestCells;
      setEcosystemSecondaryCells(latestCells);
    };
    window.addEventListener('luct_invariant_voxels_updated', syncVoxels);
    window.addEventListener('luct_ecosystem_cells_updated', syncEcosystemCells);
    return () => {
      window.removeEventListener('luct_invariant_voxels_updated', syncVoxels);
      window.removeEventListener('luct_ecosystem_cells_updated', syncEcosystemCells);
    };
  }, []);

  const handleResetGameCreations = () => {
    clearInvariantGameCreations();
    invariantVoxelsRef.current = [];
    actorEraseCountsRef.current = {};
    setGameVoxelsCountUI(0);
  };

  // Pre-cargar la textura del Útero Holográfico para que pueda proyectarse en cuadrantes o capas
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    loader.load(
      '/assets/aistudio/images_90e6f5c1.jpeg',
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        slotTextureRefs.current.north = tex;
        setSlotTextureVersion((v) => v + 1);
      },
      undefined,
      () => {
        // Si no carga, usa el generador procedural womb_sanctuary
      }
    );
  }, []);

  // ─── REFERENCIAS THREE.JS Y SINCRONIZACIÓN EN TIEMPO REAL ─────────────────
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  const stateRef = useRef({
    actors,
    selectedActorId,
    activeKeyframeIdx,
    isPlayingScene,
    slowMoDivision,
    microStep,
    foldAngleDeg,
    vanishingPointX,
    vanishingPointY,
    showFloorGrid,
    projectionGeometryMode,
    quadrantSlots,
    rotateBackgroundsInCycleX,
    backgroundCycleMultiplierX,
    manualBackgroundRotationDeg,
    cylinderRadius,
    cylinderHeight,
    quadrantArcApertureDeg,
    showInwardPerspectiveRays,
    sunLayer,
    showProjector4D,
    projector4DHeight,
    projector4DDepthZ,
    orbitKeyframesIn4DCone,
    slotTextureVersion,
    mapScaleFactor,
    floorHoloPreset,
    floorHoloReliefAmp,
    floorHoloOpacity,
    floorCustomPhotoVersion,
    illusionFocusMode,
    illusionCornerId,
    illusionTargetActorId,
    illusionDistortionStrength,
    eyeModeActorId,
    eyeYawOffsetDeg,
    eyePitchDeg,
    eyeHeightOffset,
    cameraFollowMode,
    cameraViewSource,
    showDroneInOutsideView,
    droneKeyframes,
    showActorLabels,
    hideCameraGuideLines,
    naturalFloatingMode,
  });

  stateRef.current = {
    actors,
    selectedActorId,
    activeKeyframeIdx,
    isPlayingScene,
    slowMoDivision,
    microStep,
    foldAngleDeg,
    vanishingPointX,
    vanishingPointY,
    showFloorGrid,
    projectionGeometryMode,
    quadrantSlots,
    rotateBackgroundsInCycleX,
    backgroundCycleMultiplierX,
    manualBackgroundRotationDeg,
    cylinderRadius,
    cylinderHeight,
    quadrantArcApertureDeg,
    showInwardPerspectiveRays,
    sunLayer,
    showProjector4D,
    projector4DHeight,
    projector4DDepthZ,
    orbitKeyframesIn4DCone,
    slotTextureVersion,
    mapScaleFactor,
    floorHoloPreset,
    floorHoloReliefAmp,
    floorHoloOpacity,
    floorCustomPhotoVersion,
    illusionFocusMode,
    illusionCornerId,
    illusionTargetActorId,
    illusionDistortionStrength,
    eyeModeActorId,
    eyeYawOffsetDeg,
    eyePitchDeg,
    eyeHeightOffset,
    cameraFollowMode,
    cameraViewSource,
    showDroneInOutsideView,
    droneKeyframes,
    showActorLabels,
    hideCameraGuideLines,
    naturalFloatingMode,
  };

  const selectedActor = useMemo(
    () => actors.find((a) => a.id === selectedActorId) || actors[0],
    [actors, selectedActorId]
  );

  const totalCycleSteps = 504 * slowMoDivision;
  const currentStep504 = Math.floor((microStep / slowMoDivision) % 504);

  // Motor WebGL de Cero Asignación por Fotograma (RAM TypedArrays + Buffers Persistentes en GPU)
  // ─── MOTOR WEBGL THREE.JS: CUADRANTE CILÍNDRICO + SOL + CAPAS 4D (60 FPS O(1)) ───
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020617);
    scene.fog = new THREE.FogExp2(0x020617, 0.0075);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 320);
    camera.position.set(0, 3.0, 11.5);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    rendererRef.current = renderer;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 0.25, 0);
    controls.maxDistance = 120;
    controls.minDistance = 1.6;
    controlsRef.current = controls;

    // Iluminación conectada a la Capa de Entorno Solar
    const ambientLight = new THREE.AmbientLight(0xbae6fd, 0.55);
    scene.add(ambientLight);

    const sunDirectionalLight = new THREE.DirectionalLight(0xfef08a, 1.45);
    sunDirectionalLight.position.set(4, 6, 4);
    scene.add(sunDirectionalLight);

    const sunPointLight = new THREE.PointLight(0x38bdf8, 1.1, 24);
    sunPointLight.position.set(0, 3.5, 2.0);
    scene.add(sunPointLight);

    // Grupos jerárquicos de la escena
    const stageEnvironmentGroup = new THREE.Group();
    scene.add(stageEnvironmentGroup);

    const backgroundQuadrantsGroup = new THREE.Group();
    scene.add(backgroundQuadrantsGroup);

    const sunEnvironmentGroup = new THREE.Group();
    scene.add(sunEnvironmentGroup);

    const projector4DGroup = new THREE.Group();
    scene.add(projector4DGroup);

    const actorsGroup = new THREE.Group();
    scene.add(actorsGroup);

    // Textura circular suave para los nodos luminosos (1 sola vez en VRAM)
    const createNodeSpriteTexture = () => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.85)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c);
      t.needsUpdate = true;
      return t;
    };
    const nodeSpriteTex = createNodeSpriteTexture();

    const planetTexCache = new Map<string, THREE.CanvasTexture>();
    const labelTexCache = new Map<string, THREE.CanvasTexture>();
    const backdropTexCache = new Map<string, THREE.CanvasTexture>();
    const preservedTextures = new Set<THREE.Texture>([nodeSpriteTex]);

    const getOrCreateLabelTexture = (
      rawName: string,
      accentHex: string
    ): THREE.CanvasTexture => {
      const cleanName = rawName.trim() || 'Elemento';
      const key = `${cleanName}__${accentHex}`;
      const cached = labelTexCache.get(key);
      if (cached) return cached;

      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 112;
      const ctx = c.getContext('2d')!;
      ctx.clearRect(0, 0, c.width, c.height);

      ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
      ctx.strokeStyle = accentHex || '#2dd4bf';
      ctx.lineWidth = 5;
      const pad = 10;
      const r = 24;
      const w = c.width - pad * 2;
      const h = c.height - pad * 2;
      ctx.beginPath();
      ctx.moveTo(pad + r, pad);
      ctx.lineTo(pad + w - r, pad);
      ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
      ctx.lineTo(pad + w, pad + h - r);
      ctx.quadraticCurveTo(pad + w, pad + h, pad + w - r, pad + h);
      ctx.lineTo(pad + r, pad + h);
      ctx.quadraticCurveTo(pad, pad + h, pad, pad + h - r);
      ctx.lineTo(pad, pad + r);
      ctx.quadraticCurveTo(pad, pad, pad + r, pad);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 31px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const maxChars = 28;
      const displayTxt =
        cleanName.length > maxChars ? `${cleanName.slice(0, maxChars - 1)}…` : cleanName;
      ctx.fillText(displayTxt, c.width / 2, c.height / 2 + 1);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      labelTexCache.set(key, tex);
      preservedTextures.add(tex);
      return tex;
    };

    const getOrCreatePlanetTexture = (
      planetKey:
        | 'jupiter'
        | 'saturno'
        | 'urano'
        | 'neptuno'
        | 'tierra'
        | 'venus'
        | 'marte'
        | 'mercurio'
        | 'sol_luz'
        | 'disco_2d'
    ): THREE.CanvasTexture => {
      const cached = planetTexCache.get(planetKey);
      if (cached) return cached;

      const c = document.createElement('canvas');
      c.width = planetKey === 'disco_2d' ? 256 : 512;
      c.height = planetKey === 'disco_2d' ? 256 : 256;
      const ctx = c.getContext('2d')!;
      const W = c.width;
      const H = c.height;

      if (planetKey === 'jupiter') {
        const bands = [
          { y: 0.0, h: 0.1, col: '#b45309' },
          { y: 0.1, h: 0.09, col: '#fde68a' },
          { y: 0.19, h: 0.11, col: '#ea580c' },
          { y: 0.3, h: 0.08, col: '#fffbeb' },
          { y: 0.38, h: 0.13, col: '#c2410c' },
          { y: 0.51, h: 0.11, col: '#fef3c7' },
          { y: 0.62, h: 0.12, col: '#d97706' },
          { y: 0.74, h: 0.09, col: '#fed7aa' },
          { y: 0.83, h: 0.17, col: '#9a3412' },
        ];
        bands.forEach((b) => {
          ctx.fillStyle = b.col;
          ctx.fillRect(0, b.y * H, W, b.h * H + 2);
        });
        for (let i = 0; i < 42; i++) {
          const sy = ((i * 37) % 230) + 12;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,220,0.22)' : 'rgba(124,45,18,0.25)';
          ctx.fillRect(0, sy, W, 3);
        }
        const grsGrad = ctx.createRadialGradient(W * 0.62, H * 0.62, 4, W * 0.62, H * 0.62, 34);
        grsGrad.addColorStop(0, '#ef4444');
        grsGrad.addColorStop(0.55, '#dc2626');
        grsGrad.addColorStop(1, 'rgba(194,65,12,0)');
        ctx.fillStyle = grsGrad;
        ctx.beginPath();
        ctx.ellipse(W * 0.62, H * 0.62, 34, 20, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (planetKey === 'saturno') {
        const satBands = [
          '#a16207',
          '#fde68a',
          '#eab308',
          '#fef3c7',
          '#ca8a04',
          '#fef9c3',
          '#b45309',
          '#fde047',
        ];
        satBands.forEach((col, idx) => {
          ctx.fillStyle = col;
          ctx.fillRect(0, (idx / satBands.length) * H, W, H / satBands.length + 2);
        });
      } else if (planetKey === 'urano') {
        const uGrad = ctx.createLinearGradient(0, 0, 0, H);
        uGrad.addColorStop(0, '#67e8f9');
        uGrad.addColorStop(0.5, '#22d3ee');
        uGrad.addColorStop(1, '#0891b2');
        ctx.fillStyle = uGrad;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(207,250,254,0.28)';
        ctx.fillRect(0, H * 0.35, W, 16);
        ctx.fillRect(0, H * 0.62, W, 12);
      } else if (planetKey === 'neptuno') {
        const nGrad = ctx.createLinearGradient(0, 0, 0, H);
        nGrad.addColorStop(0, '#1d4ed8');
        nGrad.addColorStop(0.5, '#2563eb');
        nGrad.addColorStop(1, '#1e3a8a');
        ctx.fillStyle = nGrad;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(147,197,253,0.34)';
        for (let i = 0; i < 8; i++) {
          ctx.fillRect(0, 24 + i * 28, W, 4);
        }
      } else if (planetKey === 'venus') {
        const vGrad = ctx.createLinearGradient(0, 0, 0, H);
        vGrad.addColorStop(0, '#d97706');
        vGrad.addColorStop(0.45, '#fde047');
        vGrad.addColorStop(1, '#b45309');
        ctx.fillStyle = vGrad;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(255,251,235,0.42)';
        for (let i = 0; i < 16; i++) {
          ctx.beginPath();
          ctx.ellipse((i * 71) % W, (i * 29) % H, 65, 14, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
        // Banda asimétrica para hacer visible el giro retrógrado sobre su eje
        ctx.fillStyle = 'rgba(120,53,15,0.68)';
        ctx.beginPath();
        ctx.ellipse(W * 0.28, H * 0.5, 42, 76, -0.35, 0, Math.PI * 2);
        ctx.fill();
      } else if (planetKey === 'tierra') {
        const oceanGrad = ctx.createLinearGradient(0, 0, 0, H);
        oceanGrad.addColorStop(0, '#1d4ed8');
        oceanGrad.addColorStop(0.5, '#0284c7');
        oceanGrad.addColorStop(1, '#1e40af');
        ctx.fillStyle = oceanGrad;
        ctx.fillRect(0, 0, W, H);
        const continents = [
          { x: 110, y: 85, rx: 52, ry: 34, rot: 0.25, col: '#16a34a' },
          { x: 145, y: 155, rx: 28, ry: 44, rot: -0.2, col: '#22c55e' },
          { x: 285, y: 78, rx: 72, ry: 36, rot: -0.1, col: '#15803d' },
          { x: 300, y: 142, rx: 38, ry: 46, rot: 0.15, col: '#ca8a04' },
          { x: 420, y: 165, rx: 34, ry: 22, rot: 0.3, col: '#65a30d' },
        ];
        continents.forEach((ct) => {
          ctx.save();
          ctx.translate(ct.x, ct.y);
          ctx.rotate(ct.rot);
          ctx.fillStyle = ct.col;
          ctx.beginPath();
          ctx.ellipse(0, 0, ct.rx, ct.ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, W, 18);
        ctx.fillRect(0, H - 18, W, 18);
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        for (let i = 0; i < 18; i++) {
          ctx.beginPath();
          ctx.ellipse((i * 79) % W, 32 + ((i * 43) % (H - 64)), 42, 7, 0.1, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (planetKey === 'marte') {
        const marsGrad = ctx.createLinearGradient(0, 0, 0, H);
        marsGrad.addColorStop(0, '#c2410c');
        marsGrad.addColorStop(0.5, '#ea580c');
        marsGrad.addColorStop(1, '#9a3412');
        ctx.fillStyle = marsGrad;
        ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 24; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(124,45,18,0.45)' : 'rgba(251,146,60,0.3)';
          ctx.beginPath();
          ctx.arc((i * 67) % W, 24 + ((i * 53) % (H - 48)), 10 + (i % 4) * 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#fef2f2';
        ctx.fillRect(0, 0, W, 12);
        ctx.fillRect(0, H - 12, W, 12);
      } else if (planetKey === 'mercurio') {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 36; i++) {
          const cx = (i * 59) % W;
          const cy = 16 + ((i * 41) % (H - 32));
          const r = 6 + (i % 5) * 4;
          ctx.fillStyle = '#475569';
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      } else if (planetKey === 'sol_luz') {
        const sunGrad = ctx.createRadialGradient(W * 0.5, H * 0.5, 12, W * 0.5, H * 0.5, W * 0.5);
        sunGrad.addColorStop(0, '#ffffff');
        sunGrad.addColorStop(0.4, '#fef08a');
        sunGrad.addColorStop(0.75, '#f59e0b');
        sunGrad.addColorStop(1, '#ea580c');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 35; i++) {
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath();
          ctx.arc((i * 83) % W, (i * 47) % H, 8 + (i % 3) * 6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.clearRect(0, 0, W, H);
        const discGrad = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W / 2);
        discGrad.addColorStop(0, 'rgba(255,255,255,0.92)');
        discGrad.addColorStop(0.58, 'rgba(34,211,238,0.75)');
        discGrad.addColorStop(0.84, 'rgba(250,204,21,0.95)');
        discGrad.addColorStop(0.95, 'rgba(168,85,247,0.85)');
        discGrad.addColorStop(1, 'rgba(168,85,247,0)');
        ctx.fillStyle = discGrad;
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, W * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      planetTexCache.set(planetKey, tex);
      preservedTextures.add(tex);
      return tex;
    };

    const getCachedBackdropTexture = (
      style: Backdrop2DStyle,
      vpX: number,
      vpY: number,
      slotLabel: string
    ): THREE.CanvasTexture | null => {
      if (style === 'none') return null;
      const key = `${style}_${vpX.toFixed(2)}_${vpY.toFixed(2)}_${slotLabel}`;
      const existing = backdropTexCache.get(key);
      if (existing) return existing;
      const created = createBackdrop2DTexture(style, vpX, vpY, slotLabel);
      if (created) {
        backdropTexCache.set(key, created);
        preservedTextures.add(created);
      }
      return created;
    };

    const disposeAndClearGroup = (group: THREE.Group) => {
      while (group.children.length > 0) {
        const child = group.children[0];
        child.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) {
            mesh.geometry.dispose();
          }
          if (mesh.material) {
            const mats = Array.isArray(mesh.material)
              ? mesh.material
              : [mesh.material];
            mats.forEach((m: any) => {
              if (
                m.map &&
                !preservedTextures.has(m.map) &&
                m.map !== slotTextureRefs.current.north &&
                m.map !== slotTextureRefs.current.east &&
                m.map !== slotTextureRefs.current.south &&
                m.map !== slotTextureRefs.current.west &&
                typeof m.map.dispose === 'function'
              ) {
                m.map.dispose();
              }
              if (typeof m.dispose === 'function') {
                m.dispose();
              }
            });
          }
        });
        group.remove(child);
      }
    };

    // ─── OBJETOS PERSISTENTES EN RAM/VRAM PARA LA CAPA SOLAR (0 ALLOCS POR FRAME) ───
    const sunOrbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const sunOrbMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 16),
      sunOrbMat
    );
    sunEnvironmentGroup.add(sunOrbMesh);

    const sunHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
    });
    const sunHaloMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 14, 14),
      sunHaloMat
    );
    sunEnvironmentGroup.add(sunHaloMesh);

    const sunRayBuffer = new Float32Array(6);
    const sunRayAttr = new THREE.BufferAttribute(sunRayBuffer, 3);
    sunRayAttr.setUsage(THREE.DynamicDrawUsage);
    const sunRayGeo = new THREE.BufferGeometry();
    sunRayGeo.setAttribute('position', sunRayAttr);
    const sunRayMat = new THREE.LineBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.45,
    });
    const sunRayLine = new THREE.Line(sunRayGeo, sunRayMat);
    sunEnvironmentGroup.add(sunRayLine);

    const scratchSunColor = new THREE.Color();

    // ─── OBJETOS PERSISTENTES EN RAM/VRAM PARA EL PROYECTOR 4D (0 ALLOCS POR FRAME) ───
    const emitterMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshBasicMaterial({ color: 0x2dd4bf, wireframe: true })
    );
    projector4DGroup.add(emitterMesh);

    const beamBuffer = new Float32Array(24); // 4 rayos × 2 vértices × 3 coords
    const beamAttr = new THREE.BufferAttribute(beamBuffer, 3);
    beamAttr.setUsage(THREE.DynamicDrawUsage);
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute('position', beamAttr);
    const beamLines = new THREE.LineSegments(
      beamGeo,
      new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.28,
      })
    );
    projector4DGroup.add(beamLines);

    const orbitRingGroup = new THREE.Group();
    projector4DGroup.add(orbitRingGroup);

    const ringBuffer = new Float32Array(49 * 3);
    const ringAttr = new THREE.BufferAttribute(ringBuffer, 3);
    ringAttr.setUsage(THREE.DynamicDrawUsage);
    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute('position', ringAttr);
    const ringLine = new THREE.Line(
      ringGeo,
      new THREE.LineBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.5,
      })
    );
    orbitRingGroup.add(ringLine);

    const sharedUnitSphereGeo = new THREE.SphereGeometry(1, 10, 10);
    const kSphereMeshes: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
    for (let k = 0; k < 8; k++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf });
      const mesh = new THREE.Mesh(sharedUnitSphereGeo, mat);
      mesh.scale.setScalar(0.075);
      orbitRingGroup.add(mesh);
      kSphereMeshes.push({ mesh, mat });
    }
    let lastProjectorGeomSig = '';

    // ─── DRON DE CÁMARA 3D PARA TOMAS CAMEO (BULLET-TIME / TRAJECTORIA K1..K8) ──
    // Nota Three.js: Object3D.lookAt orienta su eje local +Z hacia el blanco.
    const cameraDroneGroup = new THREE.Group();
    scene.add(cameraDroneGroup);

    const droneBodyMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.16, 0.56),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, wireframe: false })
    );
    cameraDroneGroup.add(droneBodyMesh);

    const droneChassisWire = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.19, 0.59),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true })
    );
    cameraDroneGroup.add(droneChassisWire);

    const droneLensBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.24, 14),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true })
    );
    droneLensBarrel.rotation.x = Math.PI / 2;
    droneLensBarrel.position.set(0, 0, 0.34);
    cameraDroneGroup.add(droneLensBarrel);

    const droneLensEye = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9 })
    );
    droneLensEye.position.set(0, 0, 0.44);
    cameraDroneGroup.add(droneLensEye);

    const droneRotors: THREE.Mesh[] = [];
    const rotorCoords: [number, number, number][] = [
      [-0.36, 0.1, -0.32],
      [0.36, 0.1, -0.32],
      [-0.36, 0.1, 0.32],
      [0.36, 0.1, 0.32],
    ];
    const sharedRotorRingGeo = new THREE.TorusGeometry(0.16, 0.018, 6, 16);
    rotorCoords.forEach(([rx, ry, rz]) => {
      const armGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(rx, ry, rz),
      ]);
      cameraDroneGroup.add(
        new THREE.Line(
          armGeo,
          new THREE.LineBasicMaterial({ color: 0x94a3b8 })
        )
      );
      const rotorMesh = new THREE.Mesh(
        sharedRotorRingGeo,
        new THREE.MeshBasicMaterial({ color: 0x34d399 })
      );
      rotorMesh.rotation.x = Math.PI / 2;
      rotorMesh.position.set(rx, ry + 0.02, rz);
      cameraDroneGroup.add(rotorMesh);
      droneRotors.push(rotorMesh);
    });

    // Pirámide visual de encuadre del lente (apuntando hacia +Z)
    const frustumPts = [
      0, 0, 0.42, -0.85, 0.52, 2.2,
      0, 0, 0.42, 0.85, 0.52, 2.2,
      0, 0, 0.42, 0.85, -0.52, 2.2,
      0, 0, 0.42, -0.85, -0.52, 2.2,
      -0.85, 0.52, 2.2, 0.85, 0.52, 2.2,
      0.85, 0.52, 2.2, 0.85, -0.52, 2.2,
      0.85, -0.52, 2.2, -0.85, -0.52, 2.2,
      -0.85, -0.52, 2.2, -0.85, 0.52, 2.2,
    ];
    const droneFrustumGeo = new THREE.BufferGeometry();
    droneFrustumGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(frustumPts, 3)
    );
    cameraDroneGroup.add(
      new THREE.LineSegments(
        droneFrustumGeo,
        new THREE.LineBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.48,
        })
      )
    );

    const droneTrajBuffer = new Float32Array(9 * 3);
    const droneTrajAttr = new THREE.BufferAttribute(droneTrajBuffer, 3);
    droneTrajAttr.setUsage(THREE.DynamicDrawUsage);
    const droneTrajGeo = new THREE.BufferGeometry();
    droneTrajGeo.setAttribute('position', droneTrajAttr);
    const droneTrajLine = new THREE.Line(
      droneTrajGeo,
      new THREE.LineBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.65,
      })
    );
    scene.add(droneTrajLine);

    const droneAimRayBuffer = new Float32Array(6);
    const droneAimRayAttr = new THREE.BufferAttribute(droneAimRayBuffer, 3);
    droneAimRayAttr.setUsage(THREE.DynamicDrawUsage);
    const droneAimRayGeo = new THREE.BufferGeometry();
    droneAimRayGeo.setAttribute('position', droneAimRayAttr);
    const droneAimRayLine = new THREE.Line(
      droneAimRayGeo,
      new THREE.LineBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.45,
      })
    );
    scene.add(droneAimRayLine);

    // ─── TENSIÓN FIJA BINARIA (SOL <-> PUNTO INMATERIAL B <-> JÚPITER) Y TIRÓN GRAVITACIONAL ───
    const binaryTensionGroup = new THREE.Group();
    binaryTensionGroup.visible = false;
    scene.add(binaryTensionGroup);

    const baryCoreMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
      })
    );
    baryCoreMesh.position.set(0, 1.0, 0);
    binaryTensionGroup.add(baryCoreMesh);

    const baryRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.44, 28),
      new THREE.MeshBasicMaterial({
        color: 0xe879f9,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      })
    );
    baryRingMesh.rotation.x = Math.PI / 2;
    baryRingMesh.position.set(0, 1.0, 0);
    binaryTensionGroup.add(baryRingMesh);

    const tensionAxisBuffer = new Float32Array(6);
    const tensionAxisAttr = new THREE.BufferAttribute(tensionAxisBuffer, 3);
    tensionAxisAttr.setUsage(THREE.DynamicDrawUsage);
    const tensionAxisGeo = new THREE.BufferGeometry();
    tensionAxisGeo.setAttribute('position', tensionAxisAttr);
    const tensionAxisLine = new THREE.Line(
      tensionAxisGeo,
      new THREE.LineBasicMaterial({
        color: 0xe879f9,
        transparent: true,
        opacity: 0.72,
      })
    );
    binaryTensionGroup.add(tensionAxisLine);

    const pullRaysBuffer = new Float32Array(10 * 6);
    const pullRaysAttr = new THREE.BufferAttribute(pullRaysBuffer, 3);
    pullRaysAttr.setUsage(THREE.DynamicDrawUsage);
    const pullRaysGeo = new THREE.BufferGeometry();
    pullRaysGeo.setAttribute('position', pullRaysAttr);
    const pullRaysLines = new THREE.LineSegments(
      pullRaysGeo,
      new THREE.LineBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.85,
      })
    );
    binaryTensionGroup.add(pullRaysLines);

    const computeJupiterTidalPull = (
      px0: number,
      py0: number,
      pz0: number,
      cx: number,
      cy: number,
      cz: number,
      jx: number,
      jy: number,
      jz: number,
      orbitRadius: number,
      gain: number,
      out: { dx: number; dy: number; dz: number; mag: number }
    ) => {
      const toJx = jx - px0;
      const toJy = jy - py0;
      const toJz = jz - pz0;
      const d2 = toJx * toJx + toJy * toJy + toJz * toJz + 1.2;
      const d = Math.sqrt(d2);
      const invD3 = 1 / (d2 * d);

      const refToJx = jx - cx;
      const refToJy = jy - cy;
      const refToJz = jz - cz;
      const r2 = refToJx * refToJx + refToJy * refToJy + refToJz * refToJz + 1.2;
      const r = Math.sqrt(r2);
      const invR3 = 1 / (r2 * r);

      let shiftX = gain * (toJx * invD3 - refToJx * invR3);
      let shiftY = gain * (toJy * invD3 - refToJy * invR3);
      let shiftZ = gain * (toJz * invD3 - refToJz * invR3);
      const mag = Math.sqrt(shiftX * shiftX + shiftY * shiftY + shiftZ * shiftZ);
      const cap = Math.min(orbitRadius * 0.24, Math.max(0.25, d * 0.35));
      if (mag > cap && mag > 1e-6) {
        const s = cap / mag;
        shiftX *= s;
        shiftY *= s;
        shiftZ *= s;
        out.mag = cap;
      } else {
        out.mag = mag;
      }
      out.dx = shiftX;
      out.dy = shiftY;
      out.dz = shiftZ;
    };
    const scratchTidal = { dx: 0, dy: 0, dz: 0, mag: 0 };

    const outsideCamCache = {
      saved: false,
      pos: new THREE.Vector3(0, 3.0, 11.5),
      target: new THREE.Vector3(0, 0.25, 0),
    };

    // ─── SLOTS PERSISTENTES EN RAM/VRAM PARA CAPAS HOLOGRÁFICAS (POSICIÓN DE ANIDACIÓN 9×9=81) ───
    const sharedPointsMat = new THREE.PointsMaterial({
      size: 0.11,
      map: nodeSpriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sharedWireNetMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
    });
    const sharedVoxelBoxGeo = new THREE.BoxGeometry(0.068, 0.068, 0.068);
    const sharedVoxelBoxMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.15,
    });
    const sharedBoneLineMat = new THREE.LineBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.9,
    });
    const sharedSelRingMat = new THREE.LineBasicMaterial({ color: 0x2dd4bf });
    const sharedTrajLineMat = new THREE.LineBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.42,
    });
    const sharedShadowMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const sharedShadowGeo = new THREE.CircleGeometry(0.55, 24);

    // Anillo selector compartido (33 puntos en plano XZ)
    const sharedSelRingBuffer = new Float32Array(33 * 3);
    for (let s = 0; s <= 32; s++) {
      const step504Idx = Math.floor((s / 32) * 504) % 504;
      sharedSelRingBuffer[s * 3] = COS_TABLE_504[step504Idx] * 0.68;
      sharedSelRingBuffer[s * 3 + 1] = -0.82;
      sharedSelRingBuffer[s * 3 + 2] = SIN_TABLE_504[step504Idx] * 0.68;
    }
    const sharedSelRingGeo = new THREE.BufferGeometry();
    sharedSelRingGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(sharedSelRingBuffer, 3)
    );

    const CELESTIAL_KINDS = CELESTIAL_VIEW_KINDS;

    interface CelestialVisualHandles {
      root: THREE.Group;
      solidPartsGroup: THREE.Group;
      wireCageGroup: THREE.Group;
      planetSpinGroup?: THREE.Group;
      ouroborosSpinner?: THREE.Group;
      bhVortexSpinner?: THREE.Group;
      photonStreamDots?: THREE.Mesh[];
      labelYOffset: number;
    }

    const buildCelestialVisualGroup = (
      kind: BuiltinStagePresetKind
    ): CelestialVisualHandles | null => {
      if (!CELESTIAL_KINDS.has(kind)) return null;
      const root = new THREE.Group();
      const solidPartsGroup = new THREE.Group();
      const wireCageGroup = new THREE.Group();
      root.add(solidPartsGroup);
      root.add(wireCageGroup);

      if (kind === 'sol_toroide_binario') {
        const coreR = 2.05; // Sol > Júpiter (1.345u) para respetar visualmente que la estrella supera al gigante gaseoso
        const lightHalfGeo = new THREE.SphereGeometry(
          coreR,
          36,
          24,
          Math.PI * 0.5,
          Math.PI,
          0,
          Math.PI
        );
        const lightHalfMat = new THREE.MeshBasicMaterial({
          map: getOrCreatePlanetTexture('sol_luz'),
          color: 0xfef08a,
          side: THREE.DoubleSide,
        });
        solidPartsGroup.add(new THREE.Mesh(lightHalfGeo, lightHalfMat));

        const lightWireGeo = new THREE.SphereGeometry(
          coreR * 1.06,
          16,
          12,
          Math.PI * 0.5,
          Math.PI,
          0,
          Math.PI
        );
        wireCageGroup.add(
          new THREE.Mesh(
            lightWireGeo,
            new THREE.MeshBasicMaterial({
              color: 0xfacc15,
              wireframe: true,
              transparent: true,
              opacity: 0.72,
            })
          )
        );

        // Haces largos de fotones (+X) para ver claramente hacia dónde gira la cara luminosa del Sol
        const photonStreamDots: THREE.Mesh[] = [];
        const rayConeGeo = new THREE.ConeGeometry(0.14, 1.35, 8);
        const rayMat = new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.88,
        });
        for (let r = 0; r < 9; r++) {
          const ang = ((r - 4) / 4) * 0.72;
          const beam = new THREE.Mesh(rayConeGeo, rayMat);
          beam.rotation.z = -Math.PI / 2 + ang * 0.45;
          beam.position.set(2.45 + (r % 2) * 0.25, Math.sin(ang) * 1.15, Math.cos(r * 1.3) * 0.55);
          solidPartsGroup.add(beam);
          photonStreamDots.push(beam);
        }

        // Hemisferio Agujero Negro (-X) con garganta oscura + VÓRTICE CÓNICO ROTATORIO
        const bhHalfGeo = new THREE.SphereGeometry(
          coreR * 0.72,
          28,
          20,
          -Math.PI * 0.5,
          Math.PI,
          0,
          Math.PI
        );
        const bhHalfMat = new THREE.MeshBasicMaterial({
          color: 0x000000,
          side: THREE.DoubleSide,
        });
        const bhPitMesh = new THREE.Mesh(bhHalfGeo, bhHalfMat);
        bhPitMesh.position.x = -0.10;
        root.add(bhPitMesh);

        // Vórtice giratorio de succión hacia el agujero negro (-X)
        const bhVortexSpinner = new THREE.Group();
        const vortexRingSpecs = [
          { x: -0.24, r: 2.12, tube: 0.055, col: 0xc084fc, op: 0.85 },
          { x: -0.70, r: 1.68, tube: 0.048, col: 0xa855f7, op: 0.82 },
          { x: -1.16, r: 1.25, tube: 0.042, col: 0x7c3aed, op: 0.78 },
          { x: -1.62, r: 0.86, tube: 0.036, col: 0x6366f1, op: 0.76 },
          { x: -2.08, r: 0.52, tube: 0.030, col: 0x38bdf8, op: 0.72 },
          { x: -2.52, r: 0.26, tube: 0.024, col: 0x22d3ee, op: 0.68 },
        ];
        vortexRingSpecs.forEach((vr) => {
          const ringMesh = new THREE.Mesh(
            new THREE.TorusGeometry(vr.r, vr.tube, 10, 44),
            new THREE.MeshBasicMaterial({
              color: vr.col,
              transparent: true,
              opacity: vr.op,
            })
          );
          ringMesh.rotation.y = Math.PI / 2;
          ringMesh.position.x = vr.x;
          bhVortexSpinner.add(ringMesh);
        });

        const vortexDotGeo = new THREE.SphereGeometry(0.075, 8, 8);
        for (let arm = 0; arm < 4; arm++) {
          const baseArmAng = (arm / 4) * Math.PI * 2;
          const armPts: THREE.Vector3[] = [];
          const steps = 28;
          for (let s = 0; s <= steps; s++) {
            const t = s / steps; // 0 (boca r=2.16) -> 1 (garganta r=0.20)
            const vx = -0.18 - t * 2.40;
            const vr = 2.16 * Math.pow(1 - t * 0.88, 1.15);
            const theta = baseArmAng + t * Math.PI * 4.4;
            const vy = Math.cos(theta) * vr;
            const vz = Math.sin(theta) * vr;
            armPts.push(new THREE.Vector3(vx, vy, vz));
            if (s > 1 && s % 5 === 0) {
              const pDot = new THREE.Mesh(
                vortexDotGeo,
                new THREE.MeshBasicMaterial({
                  color: s < 16 ? 0xc084fc : 0x38bdf8,
                })
              );
              pDot.position.set(vx, vy, vz);
              bhVortexSpinner.add(pDot);
            }
          }
          const armGeo = new THREE.BufferGeometry().setFromPoints(armPts);
          bhVortexSpinner.add(
            new THREE.Line(
              armGeo,
              new THREE.LineBasicMaterial({
                color: arm % 2 === 0 ? 0xa855f7 : 0x38bdf8,
                transparent: true,
                opacity: 0.86,
              })
            )
          );
        }
        root.add(bhVortexSpinner);

        // Cubo Foco Proyector de Fotones (4.60x4.60x4.60, con el Sol y 1-Vóxel Inicial en el centro exacto)
        const solarCubeEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(4.60, 4.60, 4.60));
        const solarCubeLines = new THREE.LineSegments(
          solarCubeEdges,
          new THREE.LineBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.44,
          })
        );
        wireCageGroup.add(solarCubeLines);

        const cubeCornerGeo = new THREE.SphereGeometry(0.09, 8, 8);
        const cubeCornerMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
        for (const cx of [-2.30, 2.30]) {
          for (const cy of [-2.30, 2.30]) {
            for (const cz of [-2.30, 2.30]) {
              const cNode = new THREE.Mesh(cubeCornerGeo, cubeCornerMat);
              cNode.position.set(cx, cy, cz);
              wireCageGroup.add(cNode);
            }
          }
        }

        // PUNTO INICIAL: 1 VÓXEL DE INFORMACIÓN en el origen (0, 0, 0) dentro del foco del Cubo
        const originVoxelMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.96,
          depthTest: false,
        });
        const originVoxelMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.22, 0.22),
          originVoxelMat
        );
        originVoxelMesh.renderOrder = 10;
        root.add(originVoxelMesh);
        const originVoxelWire = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(0.36, 0.36, 0.36)),
          new THREE.LineBasicMaterial({
            color: 0x22d3ee,
            transparent: true,
            opacity: 0.95,
            depthTest: false,
          })
        );
        originVoxelWire.renderOrder = 11;
        root.add(originVoxelWire);

        // División casi 2D exacta en el meridiano X = 0
        const divDiscGeo = new THREE.CircleGeometry(2.60, 48);
        const divDiscMesh = new THREE.Mesh(
          divDiscGeo,
          new THREE.MeshBasicMaterial({
            map: getOrCreatePlanetTexture('disco_2d'),
            transparent: true,
            opacity: 0.88,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        divDiscMesh.rotation.y = Math.PI / 2;
        root.add(divDiscMesh);

        const divRingMesh = new THREE.Mesh(
          new THREE.RingGeometry(coreR + 0.05, 2.56, 48),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.62,
            side: THREE.DoubleSide,
          })
        );
        divRingMesh.rotation.y = Math.PI / 2;
        root.add(divRingMesh);

        // Anillo UROBOROS rotando sobre sí mismo
        const ouroborosSpinner = new THREE.Group();
        const ouroTorus = new THREE.Mesh(
          new THREE.TorusGeometry(2.38, 0.072, 12, 56),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            wireframe: true,
            transparent: true,
            opacity: 0.62,
          })
        );
        ouroborosSpinner.add(ouroTorus);

        const beadGeo = new THREE.SphereGeometry(0.135, 12, 10);
        const beadCount = 16;
        for (let i = 0; i < beadCount; i++) {
          const ang = (i / beadCount) * Math.PI * 2;
          const isLightHalf = Math.cos(ang) >= 0;
          const beadMat = new THREE.MeshBasicMaterial({
            color: isLightHalf ? 0xfef08a : 0xa855f7,
          });
          const bead = new THREE.Mesh(beadGeo, beadMat);
          bead.position.set(Math.cos(ang) * 2.38, Math.sin(ang) * 2.38, 0);
          ouroborosSpinner.add(bead);
        }
        root.add(ouroborosSpinner);

        return {
          root,
          solidPartsGroup,
          wireCageGroup,
          ouroborosSpinner,
          bhVortexSpinner,
          photonStreamDots,
          labelYOffset: 3.15,
        };
      }

      if (
        kind === 'planeta_holo_jupiter' ||
        kind === 'planeta_holo_saturno' ||
        kind === 'planeta_holo_urano' ||
        kind === 'planeta_holo_neptuno' ||
        kind === 'planeta_holo_tierra' ||
        kind === 'planeta_holo_venus' ||
        kind === 'planeta_holo_marte' ||
        kind === 'planeta_holo_mercurio'
      ) {
        // Proporciones planetarias exactas respecto a Tierra = 1.000 (unidad base = 0.12u -> Sol 2.05u > Júpiter 1.345u)
        const radius =
          kind === 'planeta_holo_jupiter'
            ? 1.345
            : kind === 'planeta_holo_saturno'
            ? 1.134
            : kind === 'planeta_holo_urano'
            ? 0.481
            : kind === 'planeta_holo_neptuno'
            ? 0.466
            : kind === 'planeta_holo_tierra'
            ? 0.120
            : kind === 'planeta_holo_venus'
            ? 0.114
            : kind === 'planeta_holo_marte'
            ? 0.064
            : 0.046;
        const texKey =
          kind === 'planeta_holo_jupiter'
            ? 'jupiter'
            : kind === 'planeta_holo_saturno'
            ? 'saturno'
            : kind === 'planeta_holo_urano'
            ? 'urano'
            : kind === 'planeta_holo_neptuno'
            ? 'neptuno'
            : kind === 'planeta_holo_tierra'
            ? 'tierra'
            : kind === 'planeta_holo_venus'
            ? 'venus'
            : kind === 'planeta_holo_marte'
            ? 'marte'
            : 'mercurio';
        const wireHex =
          kind === 'planeta_holo_jupiter'
            ? 0xfb923c
            : kind === 'planeta_holo_saturno'
            ? 0xfde047
            : kind === 'planeta_holo_urano'
            ? 0x22d3ee
            : kind === 'planeta_holo_neptuno'
            ? 0x3b82f6
            : kind === 'planeta_holo_tierra'
            ? 0x38bdf8
            : kind === 'planeta_holo_venus'
            ? 0xfbbf24
            : kind === 'planeta_holo_marte'
            ? 0xf87171
            : 0xe2e8f0;

        const planetSpinGroup = new THREE.Group();
        const sphereMesh = new THREE.Mesh(
          new THREE.SphereGeometry(radius, 36, 24),
          new THREE.MeshStandardMaterial({
            map: getOrCreatePlanetTexture(texKey),
            roughness: 0.52,
            metalness: 0.08,
            emissive: new THREE.Color(wireHex),
            emissiveIntensity: 0.16,
          })
        );
        solidPartsGroup.add(planetSpinGroup);
        planetSpinGroup.add(sphereMesh);

        const cageMesh = new THREE.Mesh(
          new THREE.SphereGeometry(radius * 1.04, 18, 12),
          new THREE.MeshBasicMaterial({
            color: wireHex,
            wireframe: true,
            transparent: true,
            opacity: 0.36,
          })
        );
        wireCageGroup.add(cageMesh);

        // Anillo localizador holográfico para planetas rocosos pequeños (respeta el radio real de la esfera)
        if (radius < 0.25) {
          const locatorRing = new THREE.Mesh(
            new THREE.RingGeometry(Math.max(radius * 1.6, 0.18), Math.max(radius * 2.2, 0.26), 28),
            new THREE.MeshBasicMaterial({
              color: wireHex,
              transparent: true,
              opacity: 0.68,
              side: THREE.DoubleSide,
            })
          );
          locatorRing.rotation.x = Math.PI / 2;
          root.add(locatorRing);
        }

        if (kind === 'planeta_holo_venus') {
          // Inclinación axial real retrógrada (~177.36°) + flecha ecuatorial de contrarrotación
          planetSpinGroup.rotation.z = (177.36 * Math.PI) / 180;
          wireCageGroup.rotation.z = (177.36 * Math.PI) / 180;
        } else if (kind === 'planeta_holo_urano') {
          // Inclinación axial lateral real (~97.77°)
          planetSpinGroup.rotation.z = (97.77 * Math.PI) / 180;
          wireCageGroup.rotation.z = (97.77 * Math.PI) / 180;
        }

        if (kind === 'planeta_holo_jupiter' || kind === 'planeta_holo_saturno' || kind === 'planeta_holo_urano') {
          const innerR = kind === 'planeta_holo_saturno' ? radius * 1.28 : radius * 1.24;
          const outerR = kind === 'planeta_holo_saturno' ? radius * 1.88 : radius * 1.48;
          const ringTilt = kind === 'planeta_holo_urano' ? (97.77 * Math.PI) / 180 : Math.PI / 2 - 0.22;
          const ringColor = kind === 'planeta_holo_saturno' ? 0xfef08a : kind === 'planeta_holo_urano' ? 0x67e8f9 : 0xfdba74;
          const pRing = new THREE.Mesh(
            new THREE.RingGeometry(innerR, outerR, 56),
            new THREE.MeshBasicMaterial({
              color: ringColor,
              transparent: true,
              opacity: kind === 'planeta_holo_saturno' ? 0.62 : 0.36,
              side: THREE.DoubleSide,
            })
          );
          pRing.rotation.x = ringTilt;
          solidPartsGroup.add(pRing);

          const pRingWire = new THREE.Mesh(
            new THREE.TorusGeometry((innerR + outerR) * 0.5, 0.025, 8, 56),
            new THREE.MeshBasicMaterial({
              color: wireHex,
              transparent: true,
              opacity: 0.5,
            })
          );
          pRingWire.rotation.x = ringTilt;
          wireCageGroup.add(pRingWire);
        }

        return {
          root,
          solidPartsGroup,
          wireCageGroup,
          planetSpinGroup,
          labelYOffset: Math.max(0.58, radius + 0.48),
        };
      }

      if (kind === 'ondulado_doppler') {
        for (let r = 1; r <= 4; r++) {
          const rad = 1.05 + r * 0.55;
          const zShift = -r * 0.32;
          const frontArc = new THREE.Mesh(
            new THREE.TorusGeometry(rad, 0.03, 8, 32, Math.PI),
            new THREE.MeshBasicMaterial({
              color: 0x38bdf8,
              transparent: true,
              opacity: 0.78 - r * 0.1,
            })
          );
          frontArc.rotation.x = Math.PI / 2;
          frontArc.position.z = zShift;
          wireCageGroup.add(frontArc);

          const backArc = new THREE.Mesh(
            new THREE.TorusGeometry(rad, 0.03, 8, 32, Math.PI),
            new THREE.MeshBasicMaterial({
              color: 0xf87171,
              transparent: true,
              opacity: 0.78 - r * 0.1,
            })
          );
          backArc.rotation.x = Math.PI / 2;
          backArc.rotation.z = Math.PI;
          backArc.position.z = zShift;
          wireCageGroup.add(backArc);
        }
        return {
          root,
          solidPartsGroup,
          wireCageGroup,
          labelYOffset: -1.15,
        };
      }

      return null;
    };

    const MAX_SOLID_VOXEL_INSTANCES = 1400;
    const scratchDummyMat = new THREE.Matrix4();
    const scratchVoxelPos = new THREE.Vector3();
    const scratchVoxelQuat = new THREE.Quaternion();
    const scratchVoxelScale = new THREE.Vector3(1, 1, 1);
    const scratchVoxelCol = new THREE.Color();

    interface ActorPersistentSlot {
      id: string;
      kind: BuiltinStagePresetKind;
      sourceSig: string;
      labelKey: string;
      container: THREE.Group;
      pointsMesh: THREE.Points;
      pointsGeo: THREE.BufferGeometry;
      wireNetLines: THREE.LineSegments;
      wireNetGeo: THREE.BufferGeometry;
      wireNetPosBuffer: Float32Array;
      wireNetColBuffer: Float32Array;
      wireNetPosAttr: THREE.BufferAttribute;
      wireNetColAttr: THREE.BufferAttribute;
      solidInstancedMesh: THREE.InstancedMesh;
      celestialHandles: CelestialVisualHandles | null;
      labelSprite: THREE.Sprite;
      posBuffer: Float32Array;
      colBuffer: Float32Array;
      posAttr: THREE.BufferAttribute;
      colAttr: THREE.BufferAttribute;
      capacity: number;
      colorsSyncedForExtraCount: number;
      exoskeletonGroup: THREE.Group;
      jointMeshes: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[];
      boneLineBuffer: Float32Array;
      boneLineAttr: THREE.BufferAttribute;
      boneLineGeo: THREE.BufferGeometry;
      selRingLine: THREE.Line;
      shadowMesh: THREE.Mesh;
      trajBuffer: Float32Array;
      trajAttr: THREE.BufferAttribute;
      trajLine: THREE.Line;
    }

    const actorSlotsMap = new Map<string, ActorPersistentSlot>();
    const customRamCache = new Map<string, NestedConstellationRAMBuffer>();
    const tmpNodeLocalPos = new THREE.Vector3();
    const tmpEyeForward = new THREE.Vector3();

    const disposeActorSlot = (slot: ActorPersistentSlot) => {
      actorsGroup.remove(slot.container);
      actorsGroup.remove(slot.shadowMesh);
      actorsGroup.remove(slot.trajLine);
      actorsGroup.remove(slot.labelSprite);
      slot.pointsGeo.dispose();
      slot.wireNetGeo.dispose();
      slot.solidInstancedMesh.dispose();
      slot.boneLineGeo.dispose();
      slot.trajLine.geometry.dispose();
      (slot.labelSprite.material as THREE.SpriteMaterial).dispose();
      slot.jointMeshes.forEach((jm) => jm.mat.dispose());
      if (slot.celestialHandles) {
        slot.celestialHandles.root.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (m.material) {
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mt: any) => {
              if (mt.map && !preservedTextures.has(mt.map) && typeof mt.map.dispose === 'function') {
                mt.map.dispose();
              }
              if (typeof mt.dispose === 'function') mt.dispose();
            });
          }
        });
      }
    };

    const getOrCreateActorSlot = (
      actor: Stage4DActor,
      requiredCapacity: number
    ): ActorPersistentSlot => {
      const existing = actorSlotsMap.get(actor.id);
      if (
        existing &&
        existing.kind === actor.kind &&
        existing.capacity >= requiredCapacity
      ) {
        const nextLabelKey = `${actor.name}__${actor.accentHex}`;
        if (existing.labelKey !== nextLabelKey) {
          existing.labelKey = nextLabelKey;
          const spMat = existing.labelSprite.material as THREE.SpriteMaterial;
          spMat.map = getOrCreateLabelTexture(actor.name, actor.accentHex);
          spMat.needsUpdate = true;
        }
        return existing;
      }

      if (existing) {
        disposeActorSlot(existing);
        actorSlotsMap.delete(actor.id);
      }

      const cap = Math.max(requiredCapacity + 128, 1024);
      const posBuffer = new Float32Array(cap * 3);
      const colBuffer = new Float32Array(cap * 3);
      const posAttr = new THREE.BufferAttribute(posBuffer, 3);
      posAttr.setUsage(THREE.DynamicDrawUsage);
      const colAttr = new THREE.BufferAttribute(colBuffer, 3);
      colAttr.setUsage(THREE.DynamicDrawUsage);

      const pointsGeo = new THREE.BufferGeometry();
      pointsGeo.setAttribute('position', posAttr);
      pointsGeo.setAttribute('color', colAttr);

      const container = new THREE.Group();
      const pointsMesh = new THREE.Points(pointsGeo, sharedPointsMat);
      container.add(pointsMesh);

      const wireMaxVerts = cap * 4;
      const wireNetPosBuffer = new Float32Array(wireMaxVerts * 3);
      const wireNetColBuffer = new Float32Array(wireMaxVerts * 3);
      const wireNetPosAttr = new THREE.BufferAttribute(wireNetPosBuffer, 3);
      wireNetPosAttr.setUsage(THREE.DynamicDrawUsage);
      const wireNetColAttr = new THREE.BufferAttribute(wireNetColBuffer, 3);
      wireNetColAttr.setUsage(THREE.DynamicDrawUsage);
      const wireNetGeo = new THREE.BufferGeometry();
      wireNetGeo.setAttribute('position', wireNetPosAttr);
      wireNetGeo.setAttribute('color', wireNetColAttr);
      const wireNetLines = new THREE.LineSegments(wireNetGeo, sharedWireNetMat);
      wireNetLines.visible = false;
      container.add(wireNetLines);

      const solidInstancedMesh = new THREE.InstancedMesh(
        sharedVoxelBoxGeo,
        sharedVoxelBoxMat,
        MAX_SOLID_VOXEL_INSTANCES
      );
      solidInstancedMesh.frustumCulled = false;
      solidInstancedMesh.visible = false;
      container.add(solidInstancedMesh);

      const celestialHandles = buildCelestialVisualGroup(actor.kind);
      if (celestialHandles) {
        container.add(celestialHandles.root);
      }

      const labelKey = `${actor.name}__${actor.accentHex}`;
      const labelSpriteMat = new THREE.SpriteMaterial({
        map: getOrCreateLabelTexture(actor.name, actor.accentHex),
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });
      const labelSprite = new THREE.Sprite(labelSpriteMat);
      labelSprite.renderOrder = 20;
      labelSprite.scale.set(2.8, 0.62, 1);

      const exoskeletonGroup = new THREE.Group();
      const jointMeshes: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
      for (let b = 0; b < 9; b++) {
        const jMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        const jMesh = new THREE.Mesh(sharedUnitSphereGeo, jMat);
        jMesh.scale.setScalar(0.035);
        exoskeletonGroup.add(jMesh);
        jointMeshes.push({ mesh: jMesh, mat: jMat });
      }

      const boneLineBuffer = new Float32Array(16 * 3);
      const boneLineAttr = new THREE.BufferAttribute(boneLineBuffer, 3);
      boneLineAttr.setUsage(THREE.DynamicDrawUsage);
      const boneLineGeo = new THREE.BufferGeometry();
      boneLineGeo.setAttribute('position', boneLineAttr);
      const boneSegments = new THREE.LineSegments(boneLineGeo, sharedBoneLineMat);
      exoskeletonGroup.add(boneSegments);
      container.add(exoskeletonGroup);

      const selRingLine = new THREE.Line(sharedSelRingGeo, sharedSelRingMat);
      container.add(selRingLine);

      const shadowMesh = new THREE.Mesh(sharedShadowGeo, sharedShadowMat);
      shadowMesh.rotation.x = -Math.PI / 2;

      const trajBuffer = new Float32Array(49 * 3);
      const trajAttr = new THREE.BufferAttribute(trajBuffer, 3);
      trajAttr.setUsage(THREE.DynamicDrawUsage);
      const trajGeo = new THREE.BufferGeometry();
      trajGeo.setAttribute('position', trajAttr);
      const trajLine = new THREE.Line(trajGeo, sharedTrajLineMat);

      actorsGroup.add(container);
      actorsGroup.add(shadowMesh);
      actorsGroup.add(trajLine);
      actorsGroup.add(labelSprite);

      const slot: ActorPersistentSlot = {
        id: actor.id,
        kind: actor.kind,
        sourceSig: '',
        labelKey,
        container,
        pointsMesh,
        pointsGeo,
        wireNetLines,
        wireNetGeo,
        wireNetPosBuffer,
        wireNetColBuffer,
        wireNetPosAttr,
        wireNetColAttr,
        solidInstancedMesh,
        celestialHandles,
        labelSprite,
        posBuffer,
        colBuffer,
        posAttr,
        colAttr,
        capacity: cap,
        colorsSyncedForExtraCount: -1,
        exoskeletonGroup,
        jointMeshes,
        boneLineBuffer,
        boneLineAttr,
        boneLineGeo,
        selRingLine,
        shadowMesh,
        trajBuffer,
        trajAttr,
        trajLine,
      };
      actorSlotsMap.set(actor.id, slot);
      return slot;
    };

    let lastEnvSignature = '';
    let lastQuadrantsSignature = '';
    let lastActorsPauseSig = '';

    // ─── A. RECONSTRUCCIÓN DE LA GRILLA DEL SUELO, PISO HOLOGRÁFICO Y CRECIMIENTO DE MAPA ───
    const updateFloorAndFoldGrid = () => {
      const st = stateRef.current;
      const sig = `${st.foldAngleDeg.toFixed(1)}_${st.vanishingPointX.toFixed(2)}_${st.vanishingPointY.toFixed(2)}_${st.showFloorGrid}_${st.mapScaleFactor}_${st.floorHoloPreset}_${st.floorHoloReliefAmp.toFixed(2)}_${st.floorHoloOpacity.toFixed(2)}_${st.floorCustomPhotoVersion}_${st.illusionFocusMode}_${st.illusionCornerId}_${st.illusionDistortionStrength.toFixed(2)}`;
      if (sig === lastEnvSignature) return;
      lastEnvSignature = sig;

      disposeAndClearGroup(stageEnvironmentGroup);

      const scaleK = Math.max(1, st.mapScaleFactor);
      const floorY = -1.5;
      const halfWidth = 10.0 * scaleK;
      const foldZ = -10.0 * scaleK;
      const frontZ = 10.0 * scaleK;
      const gridDivs = 12 * scaleK;
      const foldStep504 =
        (((Math.round((st.foldAngleDeg / 360) * 504) % 504) + 504) % 504);
      const sinFold = SIN_TABLE_504[foldStep504];
      const cosFold = COS_TABLE_504[foldStep504];

      let cornerTargetX = 0;
      let cornerTargetZ = foldZ;
      if (st.illusionFocusMode === 'corner_fixed') {
        cornerTargetX =
          st.illusionCornerId === 'NE' || st.illusionCornerId === 'SE'
            ? halfWidth
            : -halfWidth;
        cornerTargetZ =
          st.illusionCornerId === 'NE' || st.illusionCornerId === 'NW'
            ? foldZ
            : frontZ;
      }

      const getWallPoint = (x: number, s: number) => {
        const pull =
          st.illusionFocusMode === 'corner_fixed'
            ? (s / (5.0 * scaleK)) * st.illusionDistortionStrength * 0.45
            : 0;
        const wx = x * (1 - pull) + cornerTargetX * pull;
        const wy = floorY + sinFold * s;
        const wz = foldZ - cosFold * s;
        return new THREE.Vector3(wx, wy, wz);
      };

      if (st.showFloorGrid) {
        const floorPositions: number[] = [];
        const stepSize = (halfWidth * 2) / gridDivs;
        for (let i = 0; i <= gridDivs; i++) {
          const x = -halfWidth + i * stepSize;
          const z = frontZ - i * stepSize;
          floorPositions.push(x, floorY, frontZ, x, floorY, foldZ);
          floorPositions.push(-halfWidth, floorY, z, halfWidth, floorY, z);
        }
        const floorGeo = new THREE.BufferGeometry();
        floorGeo.setAttribute(
          'position',
          new THREE.Float32BufferAttribute(floorPositions, 3)
        );
        stageEnvironmentGroup.add(
          new THREE.LineSegments(
            floorGeo,
            new THREE.LineBasicMaterial({
              color: 0x0ea5e9,
              transparent: true,
              opacity: 0.36,
            })
          )
        );

        const wallPositions: number[] = [];
        const wallHeight = 9.0 * scaleK;
        for (let i = 0; i <= 9; i++) {
          const x = -halfWidth + (i / 9) * (halfWidth * 2);
          const pStart = getWallPoint(x, 0);
          const pEnd = getWallPoint(x, wallHeight);
          wallPositions.push(pStart.x, pStart.y, pStart.z, pEnd.x, pEnd.y, pEnd.z);

          const s = (i / 9) * wallHeight;
          const pLeft = getWallPoint(-halfWidth, s);
          const pRight = getWallPoint(halfWidth, s);
          wallPositions.push(pLeft.x, pLeft.y, pLeft.z, pRight.x, pRight.y, pRight.z);
        }
        const wallGeo = new THREE.BufferGeometry();
        wallGeo.setAttribute(
          'position',
          new THREE.Float32BufferAttribute(wallPositions, 3)
        );
        stageEnvironmentGroup.add(
          new THREE.LineSegments(
            wallGeo,
            new THREE.LineBasicMaterial({
              color: 0x14b8a6,
              transparent: true,
              opacity: 0.28,
            })
          )
        );
      }

      if (st.floorHoloPreset !== 'none') {
        const res = 56;
        const totalPts = res * res;
        const holoPos = new Float32Array(totalPts * 3);
        const holoCol = new Float32Array(totalPts * 3);
        const customPix = floorCustomPixelsRef.current;

        let ptr = 0;
        for (let gz = 0; gz < res; gz++) {
          const v = gz / (res - 1);
          const wz = -halfWidth + v * (halfWidth * 2);
          for (let gx = 0; gx < res; gx++) {
            const u = gx / (res - 1);
            const wx = -halfWidth + u * (halfWidth * 2);

            let elev = 0;
            let r = 0.1;
            let g = 0.8;
            let b = 0.9;

            const stepU = (((Math.round(u * 504 * 2) % 504) + 504) % 504);
            const stepV = (((Math.round(v * 504 * 2) % 504) + 504) % 504);
            const stepDiag = (((Math.round((u + v) * 504) % 504) + 504) % 504);

            if (st.floorHoloPreset === 'custom_photo' && customPix) {
              const px = Math.min(customPix.w - 1, Math.floor(u * customPix.w));
              const py = Math.min(customPix.h - 1, Math.floor(v * customPix.h));
              const idx = py * customPix.w + px;
              const luma = customPix.luma[idx];
              elev = luma * st.floorHoloReliefAmp * 1.35;
              r = customPix.rgb[idx * 3] * 0.65 + 0.12;
              g = customPix.rgb[idx * 3 + 1] * 0.85 + 0.25 * luma;
              b = customPix.rgb[idx * 3 + 2] * 0.85 + 0.35 * luma;
            } else if (st.floorHoloPreset === 'desierto_dunas') {
              const duneWave =
                0.55 * SIN_TABLE_504[stepDiag] +
                0.45 * COS_TABLE_504[(stepU + 63) % 504];
              elev = (duneWave * 0.5 + 0.5) * st.floorHoloReliefAmp;
              const hNorm = elev / Math.max(0.01, st.floorHoloReliefAmp);
              r = 0.78 + 0.22 * hNorm;
              g = 0.45 + 0.38 * hNorm;
              b = 0.12 + 0.25 * hNorm;
            } else if (st.floorHoloPreset === 'nieve_polar') {
              const snowWave =
                0.5 * COS_TABLE_504[stepU] * SIN_TABLE_504[stepV] +
                0.5 * SIN_TABLE_504[stepDiag];
              elev = (snowWave * 0.5 + 0.5) * st.floorHoloReliefAmp * 0.85;
              const hNorm = elev / Math.max(0.01, st.floorHoloReliefAmp);
              r = 0.68 + 0.32 * hNorm;
              g = 0.88 + 0.12 * hNorm;
              b = 0.96 + 0.04 * hNorm;
            } else if (st.floorHoloPreset === 'oceano_bioluminiscente') {
              const distCenter = Math.sqrt((u - 0.5) * (u - 0.5) + (v - 0.5) * (v - 0.5));
              const rippleStep = Math.round(distCenter * 504 * 3) % 504;
              elev = (0.5 + 0.5 * SIN_TABLE_504[rippleStep]) * st.floorHoloReliefAmp * 0.75;
              const hNorm = elev / Math.max(0.01, st.floorHoloReliefAmp);
              r = 0.06 + 0.24 * hNorm;
              g = 0.62 + 0.36 * hNorm;
              b = 0.78 + 0.22 * hNorm;
            } else {
              const crystal =
                Math.abs(SIN_TABLE_504[stepU]) * Math.abs(COS_TABLE_504[stepV]);
              elev = crystal * st.floorHoloReliefAmp * 1.1;
              r = 0.55 + 0.4 * crystal;
              g = 0.25 + 0.65 * crystal;
              b = 0.88 + 0.12 * crystal;
            }

            holoPos[ptr] = wx;
            holoPos[ptr + 1] = floorY + 0.02 + elev;
            holoPos[ptr + 2] = wz;

            holoCol[ptr] = r;
            holoCol[ptr + 1] = g;
            holoCol[ptr + 2] = b;
            ptr += 3;
          }
        }

        const holoFloorGeo = new THREE.BufferGeometry();
        holoFloorGeo.setAttribute('position', new THREE.BufferAttribute(holoPos, 3));
        holoFloorGeo.setAttribute('color', new THREE.BufferAttribute(holoCol, 3));
        const holoFloorMat = new THREE.PointsMaterial({
          size: 0.11 * Math.sqrt(scaleK),
          map: nodeSpriteTex,
          vertexColors: true,
          transparent: true,
          opacity: st.floorHoloOpacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        stageEnvironmentGroup.add(new THREE.Points(holoFloorGeo, holoFloorMat));

        const contourVerts: number[] = [];
        for (let gz = 0; gz < res; gz += 4) {
          for (let gx = 0; gx < res - 1; gx++) {
            const idxA = (gz * res + gx) * 3;
            const idxB = (gz * res + (gx + 1)) * 3;
            contourVerts.push(
              holoPos[idxA],
              holoPos[idxA + 1],
              holoPos[idxA + 2],
              holoPos[idxB],
              holoPos[idxB + 1],
              holoPos[idxB + 2]
            );
          }
        }
        const contourGeo = new THREE.BufferGeometry();
        contourGeo.setAttribute(
          'position',
          new THREE.Float32BufferAttribute(contourVerts, 3)
        );
        stageEnvironmentGroup.add(
          new THREE.LineSegments(
            contourGeo,
            new THREE.LineBasicMaterial({
              color:
                st.floorHoloPreset === 'desierto_dunas'
                  ? 0xf59e0b
                  : st.floorHoloPreset === 'nieve_polar'
                  ? 0xbae6fd
                  : 0x2dd4bf,
              transparent: true,
              opacity: st.floorHoloOpacity * 0.35,
            })
          )
        );
      }

      if (st.illusionFocusMode === 'corner_fixed') {
        const cornerRays: number[] = [];
        const focalX = cornerTargetX;
        const focalY = floorY + 2.2 * scaleK * st.illusionDistortionStrength;
        const focalZ = cornerTargetZ;
        for (let i = 0; i <= 8; i++) {
          const t = -halfWidth + (i / 8) * (halfWidth * 2);
          cornerRays.push(-halfWidth, floorY, t, focalX, focalY, focalZ);
          cornerRays.push(halfWidth, floorY, t, focalX, focalY, focalZ);
          cornerRays.push(t, floorY, frontZ, focalX, focalY, focalZ);
          cornerRays.push(t, floorY, foldZ, focalX, focalY, focalZ);
        }
        const cRayGeo = new THREE.BufferGeometry();
        cRayGeo.setAttribute(
          'position',
          new THREE.Float32BufferAttribute(cornerRays, 3)
        );
        stageEnvironmentGroup.add(
          new THREE.LineSegments(
            cRayGeo,
            new THREE.LineBasicMaterial({
              color: 0xe879f9,
              transparent: true,
              opacity: 0.42,
            })
          )
        );
      }
    };

    // ─── B. RECONSTRUCCIÓN DE LOS 4 FONDOS (ESCALABLES CON EL MAPA Y PUNTO DE FUGA) ───
    const updateFourQuadrantBackdrops = () => {
      const st = stateRef.current;
      const slotsKey = st.quadrantSlots
        .map((s) => `${s.id}:${s.enabled}:${s.style}:${s.opacity.toFixed(2)}:${Boolean(s.customImageSrc)}`)
        .join('|');
      const sig = `${st.projectionGeometryMode}_${slotsKey}_${st.cylinderRadius.toFixed(2)}_${st.cylinderHeight.toFixed(2)}_${st.quadrantArcApertureDeg}_${st.vanishingPointX.toFixed(2)}_${st.vanishingPointY.toFixed(2)}_${st.showInwardPerspectiveRays}_${st.hideCameraGuideLines}_${st.naturalFloatingMode}_${st.slotTextureVersion}_${st.mapScaleFactor}`;
      if (sig === lastQuadrantsSignature) return;
      lastQuadrantsSignature = sig;

      disposeAndClearGroup(backgroundQuadrantsGroup);

      const scaleK = Math.max(1, st.mapScaleFactor);
      const R = st.cylinderRadius * Math.pow(scaleK, 0.85);
      const H = st.cylinderHeight * Math.pow(scaleK, 0.65);
      const centerY = -1.5 + H * 0.5;
      const arcRad = (st.quadrantArcApertureDeg * Math.PI) / 180;

      const slotCenterThetas: Record<BackgroundQuadrantSlotId, number> = {
        north: Math.PI,
        east: Math.PI * 0.5,
        south: 0,
        west: Math.PI * 1.5,
      };

      st.quadrantSlots.forEach((slot) => {
        if (!slot.enabled || slot.style === 'none') return;

        const customTex =
          slotTextureRefs.current[slot.id] ||
          slotTextureRefs.current.north ||
          slotTextureRefs.current.east ||
          slotTextureRefs.current.south ||
          slotTextureRefs.current.west;
        const tex =
          (slot.style === 'custom_image' || (slot.id === 'north' && slot.style === 'womb_sanctuary')) &&
          customTex
            ? customTex
            : getCachedBackdropTexture(
                slot.style,
                st.vanishingPointX,
                st.vanishingPointY,
                slot.label.split('·')[0].trim()
              );

        if (!tex) return;

        const centerTheta = slotCenterThetas[slot.id];

        if (st.projectionGeometryMode === 'cylindrical_quadrant') {
          const thetaStart = centerTheta - arcRad * 0.5;
          const cylGeo = new THREE.CylinderGeometry(
            R,
            R,
            H,
            40,
            1,
            true,
            thetaStart,
            arcRad
          );
          const cylMat = new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            opacity: slot.opacity,
            side: THREE.BackSide, // Solo cara interior visible: nunca obstruye la cámara desde afuera
            depthWrite: false,
          });
          const cylMesh = new THREE.Mesh(cylGeo, cylMat);
          cylMesh.position.set(0, centerY, 0);
          backgroundQuadrantsGroup.add(cylMesh);

          const topArcPts: THREE.Vector3[] = [];
          const botArcPts: THREE.Vector3[] = [];
          for (let s = 0; s <= 24; s++) {
            const a = thetaStart + (s / 24) * arcRad;
            const step504 =
              (((Math.round((a / (Math.PI * 2)) * 504) % 504) + 504) % 504);
            const px = SIN_TABLE_504[step504] * R;
            const pz = COS_TABLE_504[step504] * R;
            topArcPts.push(new THREE.Vector3(px, centerY + H * 0.5, pz));
            botArcPts.push(new THREE.Vector3(px, centerY - H * 0.5, pz));
          }
          const borderMat = new THREE.LineBasicMaterial({
            color: 0x2dd4bf,
            transparent: true,
            opacity: 0.55,
          });
          backgroundQuadrantsGroup.add(
            new THREE.Line(new THREE.BufferGeometry().setFromPoints(topArcPts), borderMat)
          );
          backgroundQuadrantsGroup.add(
            new THREE.Line(new THREE.BufferGeometry().setFromPoints(botArcPts), borderMat)
          );
        } else {
          const wallWidth = R * 1.45;
          const planeGeo = new THREE.PlaneGeometry(wallWidth, H);
          const planeMat = new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            opacity: slot.opacity,
            side: THREE.FrontSide, // Al usar lookAt(0, centerY, 0) el frente apunta adentro; espalda invisible para la cámara
            depthWrite: false,
          });
          const planeMesh = new THREE.Mesh(planeGeo, planeMat);
          const step504 =
            (((Math.round((centerTheta / (Math.PI * 2)) * 504) % 504) + 504) % 504);
          const px = SIN_TABLE_504[step504] * R;
          const pz = COS_TABLE_504[step504] * R;
          planeMesh.position.set(px, centerY, pz);
          planeMesh.lookAt(0, centerY, 0);
          backgroundQuadrantsGroup.add(planeMesh);
        }

        if (st.showInwardPerspectiveRays && !st.hideCameraGuideLines && !st.naturalFloatingMode) {
          const focalTarget = new THREE.Vector3(
            st.vanishingPointX * 0.4,
            -0.2 + st.vanishingPointY * 0.45,
            0
          );
          const rayVerts: number[] = [];
          for (let rIdx = -2; rIdx <= 2; rIdx++) {
            const subAngle = centerTheta + (rIdx / 2) * (arcRad * 0.42);
            const step504 =
              (((Math.round((subAngle / (Math.PI * 2)) * 504) % 504) + 504) % 504);
            const ox = SIN_TABLE_504[step504] * R;
            const oz = COS_TABLE_504[step504] * R;
            const oyTop = centerY + H * 0.42;
            const oyBot = centerY - H * 0.42;
            rayVerts.push(ox, oyTop, oz, focalTarget.x, focalTarget.y, focalTarget.z);
            rayVerts.push(ox, oyBot, oz, focalTarget.x, focalTarget.y, focalTarget.z);
          }
          const rayGeo = new THREE.BufferGeometry();
          rayGeo.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(rayVerts, 3)
          );
          backgroundQuadrantsGroup.add(
            new THREE.LineSegments(
              rayGeo,
              new THREE.LineBasicMaterial({
                color: 0xfacc15,
                transparent: true,
                opacity: 0.22,
              })
            )
          );
        }
      });

      if (st.projectionGeometryMode === 'rotating_cube_4faces') {
        const circlePts: THREE.Vector3[] = [];
        for (let i = 0; i <= 64; i++) {
          const step504 = Math.floor((i / 64) * 504) % 504;
          circlePts.push(
            new THREE.Vector3(
              COS_TABLE_504[step504] * R,
              -1.48,
              SIN_TABLE_504[step504] * R
            )
          );
        }
        backgroundQuadrantsGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(circlePts),
            new THREE.LineBasicMaterial({
              color: 0xf59e0b,
              transparent: true,
              opacity: 0.65,
            })
          )
        );
      }
    };

    // Bucle de animación en tiempo real (60 FPS constantes, 0 bytes de VRAM recreados por frame)
    let animFrameId = 0;
    let lastTick = performance.now();
    const sunDirXZ = new THREE.Vector2(0, 0);
    let prevFollowActorId = '';
    let prevFollowPos: { x: number; y: number; z: number } | null = null;

    const animate = (now: number) => {
      animFrameId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTick) / 1000);
      lastTick = now;

      updateFloorAndFoldGrid();
      updateFourQuadrantBackdrops();

      const st = stateRef.current;
      const hideCamGuides = st.hideCameraGuideLines || st.naturalFloatingMode;
      const floatNatural = st.naturalFloatingMode;
      stageEnvironmentGroup.visible = !floatNatural;
      backgroundQuadrantsGroup.visible = !floatNatural;

      // Cascada vertical sutil en pantallas holográficas Matrix Code
      backdropTexCache.forEach((tex, key) => {
        if (key.startsWith('matrix_code_')) {
          tex.offset.y = (tex.offset.y - dt * (st.isPlayingScene ? 0.24 : 0.06)) % 1;
        }
      });

      // Avance del reloj 4D (solo avanza cuando isPlayingScene === true; por defecto está en Pausa)
      const totalSteps = 504 * st.slowMoDivision;
      let curMicro = st.microStep;
      if (st.isPlayingScene) {
        const stepIncrement = st.slowMoDivision === 1 ? dt * 72 : 1;
        curMicro = (curMicro + stepIncrement) % totalSteps;
        stateRef.current.microStep = curMicro;
        if (Math.floor(now / 65) !== Math.floor((now - 16) / 65)) {
          setMicroStep(Math.floor(curMicro));
          const kIdx = Math.floor(((curMicro / totalSteps) * 8) % 8);
          setActiveKeyframeIdx(kIdx);
        }
      }

      const globalPhase01 = (curMicro % totalSteps) / totalSteps; // [0..1)
      const exactStep504Float = globalPhase01 * 504;
      const exactKeyframeFloat = globalPhase01 * 8;
      const kIdxA = Math.floor(exactKeyframeFloat) % 8;
      const kIdxB = (kIdxA + 1) % 8;
      const localT = exactKeyframeFloat - Math.floor(exactKeyframeFloat);
      // Interpolación cosenoidal desde LUT 504: 0.5 * (1 - cos(pi * localT))
      const halfTurnStep = Math.min(252, Math.max(0, Math.round(localT * 252)));
      const smoothT = 0.5 * (1 - COS_TABLE_504[halfTurnStep]);

      // ─── 1. ROTACIÓN EN CICLO X DE LAS 4 POSICIONES DE FONDO ────────────────
      const manualBgRad = (st.manualBackgroundRotationDeg * Math.PI) / 180;
      const cycleBgRad = st.rotateBackgroundsInCycleX
        ? globalPhase01 * Math.PI * 2 * st.backgroundCycleMultiplierX
        : 0;
      backgroundQuadrantsGroup.rotation.y = manualBgRad + cycleBgRad;

      // ─── 2. CAPA DE ENTORNO: SOL & ILUMINACIÓN EN RAM (SIN RECREAR MESHES) ──
      if (st.sunLayer.enabled) {
        const sunCycleStep504 =
          (((Math.round(
            (st.sunLayer.syncMode === 'cycle_synced'
              ? globalPhase01 * st.sunLayer.cycleMultiplierX * 504
              : 0) +
              (st.sunLayer.manualAzimuthDeg / 360) * 504
          ) %
            504) +
            504) %
            504);

        const sinAz = SIN_TABLE_504[sunCycleStep504];
        const cosAz = COS_TABLE_504[sunCycleStep504];

        const elevDeg =
          st.sunLayer.syncMode === 'cycle_synced'
            ? 38 +
              28 *
                SIN_TABLE_504[
                  Math.round(globalPhase01 * st.sunLayer.cycleMultiplierX * 504) %
                    504
                ]
            : st.sunLayer.manualElevationDeg;
        const elevStep504 =
          (((Math.round((elevDeg / 360) * 504) % 504) + 504) % 504);
        const sinEl = SIN_TABLE_504[elevStep504];
        const cosEl = COS_TABLE_504[elevStep504];

        const sunDist = Math.max(4.5, st.cylinderRadius - 0.5);
        const sunX = cosEl * sinAz * sunDist;
        const sunY = Math.max(0.5, sinEl * sunDist);
        const sunZ = cosEl * cosAz * sunDist;

        sunDirXZ.set(sunX, sunZ).normalize();

        let sunColorHex = 0xfef08a;
        if (st.sunLayer.colorPreset === 'auto_day_night') {
          const dayWave = 0.5 + 0.5 * sinAz;
          scratchSunColor.setHSL(
            0.08 + dayWave * 0.42,
            0.88,
            0.55 + dayWave * 0.2
          );
          sunColorHex = scratchSunColor.getHex();
        } else if (st.sunLayer.colorPreset === 'calypso_cyan') {
          sunColorHex = 0x2dd4bf;
        } else if (st.sunLayer.colorPreset === 'womb_rose') {
          sunColorHex = 0xfb7185;
        } else if (st.sunLayer.colorPreset === 'zenith_white') {
          sunColorHex = 0xf8fafc;
        } else {
          sunColorHex = 0xfacc15;
        }

        sunDirectionalLight.color.setHex(sunColorHex);
        sunDirectionalLight.intensity = st.sunLayer.intensity;
        sunDirectionalLight.position.set(sunX, sunY, sunZ);

        sunPointLight.color.setHex(sunColorHex);
        sunPointLight.intensity = st.sunLayer.intensity * 0.85;
        sunPointLight.position.set(sunX * 0.7, sunY * 0.7, sunZ * 0.7);

        sunEnvironmentGroup.visible = st.sunLayer.showSolarOrbAndRays && !floatNatural;
        sunRayLine.visible = st.sunLayer.showSolarOrbAndRays && !hideCamGuides && !floatNatural;
        if (st.sunLayer.showSolarOrbAndRays && !floatNatural) {
          sunOrbMesh.position.set(sunX, sunY, sunZ);
          sunOrbMat.color.setHex(sunColorHex);

          sunHaloMesh.position.set(sunX, sunY, sunZ);
          sunHaloMesh.rotation.y = globalPhase01 * Math.PI * 4;
          sunHaloMat.color.setHex(sunColorHex);

          if (!hideCamGuides) {
            sunRayBuffer[0] = sunX;
            sunRayBuffer[1] = sunY;
            sunRayBuffer[2] = sunZ;
            sunRayBuffer[3] = 0;
            sunRayBuffer[4] = 0;
            sunRayBuffer[5] = 0;
            sunRayAttr.needsUpdate = true;
            sunRayMat.color.setHex(sunColorHex);
          }
        }
      } else {
        sunEnvironmentGroup.visible = false;
        sunDirectionalLight.intensity = 0.2;
        sunPointLight.intensity = 0.2;
        sunDirXZ.set(0, 0);
      }

      // ─── 3. PROYECTOR 4D DE ESQUINAS Y ANILLO EN RAM (SIN RECREAR MESHES) ───
      projector4DGroup.visible = st.showProjector4D && !hideCamGuides;
      if (st.showProjector4D && !hideCamGuides) {
        const focalY = st.projector4DHeight;
        const focalZ = st.projector4DDepthZ;

        emitterMesh.position.set(0, focalY, focalZ);
        emitterMesh.rotation.y = globalPhase01 * Math.PI * 4;

        const projGeomSig = `${focalY.toFixed(2)}_${focalZ.toFixed(2)}`;
        if (projGeomSig !== lastProjectorGeomSig) {
          lastProjectorGeomSig = projGeomSig;
          const cornerCoords = [
            [-9.5, -1.5, 9.5],
            [9.5, -1.5, 9.5],
            [-9.5, -1.5, -9.5],
            [9.5, -1.5, -9.5],
          ];
          for (let c = 0; c < 4; c++) {
            const base = c * 6;
            beamBuffer[base] = 0;
            beamBuffer[base + 1] = focalY;
            beamBuffer[base + 2] = focalZ;
            beamBuffer[base + 3] = cornerCoords[c][0];
            beamBuffer[base + 4] = cornerCoords[c][1];
            beamBuffer[base + 5] = cornerCoords[c][2];
          }
          beamAttr.needsUpdate = true;

          const rcY = focalY - 1.15;
          const rcZ = focalZ - 2.2;
          const ringRadius = 1.65;
          for (let s = 0; s <= 48; s++) {
            const step504 = Math.floor((s / 48) * 504) % 504;
            ringBuffer[s * 3] = COS_TABLE_504[step504] * ringRadius;
            ringBuffer[s * 3 + 1] = rcY + SIN_TABLE_504[step504] * 0.35;
            ringBuffer[s * 3 + 2] = rcZ + SIN_TABLE_504[step504] * ringRadius * 0.65;
          }
          ringAttr.needsUpdate = true;
        }

        orbitRingGroup.visible = st.orbitKeyframesIn4DCone;
        if (st.orbitKeyframesIn4DCone) {
          const rcY = focalY - 1.15;
          const rcZ = focalZ - 2.2;
          const ringRadius = 1.65;
          for (let k = 0; k < 8; k++) {
            const step4D =
              (((Math.round(k * 63 - exactStep504Float + 126) % 504) + 504) % 504);
            const kx = COS_TABLE_504[step4D] * ringRadius;
            const ky = rcY + SIN_TABLE_504[step4D] * 0.35;
            const kz = rcZ + SIN_TABLE_504[step4D] * ringRadius * 0.65;
            const isCurrentK = k === kIdxA;

            const kSlot = kSphereMeshes[k];
            kSlot.mesh.position.set(kx, ky, kz);
            kSlot.mesh.scale.setScalar(isCurrentK ? 0.13 : 0.075);
            kSlot.mat.color.setHex(isCurrentK ? 0xfacc15 : 0x2dd4bf);
          }
        }
      }

      // ─── 4. CAPAS HOLOGRÁFICAS EVALUADAS POR POSICIÓN DE ANIDACIÓN (9×9=81 EN RAM) ───
      // Firma de estado para evitar recalcular cuando la escena está en Pausa y sin cambios
      const actorsStateKey = st.actors
        .map((a) => {
          const kfA = a.spatialKeyframes[kIdxA] || a.spatialKeyframes[0];
          const kfB = a.spatialKeyframes[kIdxB] || a.spatialKeyframes[0];
          const lpA = kfA?.limbPose;
          const lpB = kfB?.limbPose;
          return `${a.id}:${a.kind}:${a.visible}:${a.freezeInTime}:${a.holoVisualStyle || 'default'}:${a.showExoskeleton}:${a.internalPulsePlaying}:${a.internalPulseSpeed}:${a.memoryOrbEffect}:${a.memoryOrbIntensity}:${a.localRotXDeg}:${a.localRotZDeg}:${a.gravitonVerbMode}:${a.gravitonPrimaryBoneIdx}:${a.gravitonSecondaryEnabled}:${a.gravitonImpulseHeight}:${a.armDriveForce}:${a.inertiaThreshold}:${a.npcConfig?.motionMode}:${a.npcConfig?.tibiaLeftLen}:${a.npcConfig?.tibiaRightLen}:${a.sourceStageActor?.packedVoxels?.positions?.length || 0}:${kfA?.posX}:${kfA?.posY}:${kfA?.posZ}:${kfA?.rotX}:${kfA?.rotY}:${kfA?.rotZ}:${kfA?.scale}:${kfA?.visible}:${kfA?.freezeTime}:${lpA?.armLeftDeg}:${lpA?.armRightDeg}:${lpA?.legLeftDeg}:${lpA?.legRightDeg}:${lpA?.torsoLeanDeg}:${kfB?.posX}:${kfB?.posY}:${kfB?.posZ}:${kfB?.rotX}:${kfB?.rotY}:${kfB?.rotZ}:${kfB?.scale}:${kfB?.visible}:${kfB?.freezeTime}:${lpB?.armLeftDeg}:${lpB?.armRightDeg}:${lpB?.legLeftDeg}:${lpB?.legRightDeg}:${lpB?.torsoLeanDeg}`;
        })
        .join('|');
      const dKfA = st.droneKeyframes[kIdxA] || st.droneKeyframes[0];
      const dKfB = st.droneKeyframes[kIdxB] || st.droneKeyframes[0];
      const droneSig = `${dKfA?.posX}_${dKfA?.posY}_${dKfA?.posZ}_${dKfA?.aimMode}_${dKfA?.lookAtX}_${dKfA?.lookAtY}_${dKfA?.lookAtZ}_${dKfA?.fovDeg}_${dKfB?.posX}_${dKfB?.posY}_${dKfB?.posZ}_${dKfB?.aimMode}_${dKfB?.fovDeg}`;
      const currentPauseSig = `${st.isPlayingScene}_${Math.floor(curMicro * 8)}_${st.selectedActorId}_${st.showActorLabels}_${st.hideCameraGuideLines}_${st.naturalFloatingMode}_${st.cameraFollowMode}_${st.cameraViewSource}_${st.showDroneInOutsideView}_${droneSig}_${st.sunLayer.enabled}_${st.sunLayer.castFloorShadows}_${sunDirXZ.x.toFixed(3)}_${sunDirXZ.y.toFixed(3)}_${invariantVoxelsRef.current.length}_${ecosystemSecondaryCellsRef.current.length}_${st.mapScaleFactor}_${st.illusionFocusMode}_${st.illusionCornerId}_${st.illusionTargetActorId}_${st.illusionDistortionStrength.toFixed(2)}_${st.eyeModeActorId}_${st.eyeYawOffsetDeg}_${st.eyePitchDeg}_${st.eyeHeightOffset.toFixed(2)}_${actorsStateKey}`;

      if (!st.isPlayingScene && !st.eyeModeActorId && st.cameraViewSource !== 'drone_lens' && currentPauseSig === lastActorsPauseSig) {
        for (let r = 0; r < droneRotors.length; r++) {
          droneRotors[r].rotation.z += dt * 10;
        }
        controls.update();
        renderer.render(scene, camera);
        return;
      }
      lastActorsPauseSig = currentPauseSig;

      // Ocultar o limpiar slots de actores que ya no existen en la lista
      const activeIdsSet = new Set<string>(st.actors.map((a) => a.id));
      actorSlotsMap.forEach((slot, id) => {
        if (!activeIdsSet.has(id)) {
          disposeActorSlot(slot);
          actorSlotsMap.delete(id);
        }
      });

      const allSecondaryCells = ecosystemSecondaryCellsRef.current;
      const allInvariantVoxels = invariantVoxelsRef.current;

      // Pre-evaluación continua 60 FPS para cuerpos con órbita circular + onda senoidal de Júpiter + perturbación 3D
      const liveOrbitalPosMap = new Map<
        string,
        {
          x: number;
          y: number;
          z: number;
          centerX: number;
          centerY: number;
          centerZ: number;
          angRad: number;
          tangentYawRad: number;
          pullMag: number;
        }
      >();
      st.actors.forEach((orbActor) => {
        const om = orbActor.orbitalMotion;
        if (!om) return;
        if (om.followTangentFromActorId) {
          const parentOrb = liveOrbitalPosMap.get(om.followTangentFromActorId);
          if (parentOrb) {
            liveOrbitalPosMap.set(orbActor.id, {
              x: parentOrb.x,
              y: parentOrb.y,
              z: parentOrb.z,
              centerX: parentOrb.centerX,
              centerY: parentOrb.centerY,
              centerZ: parentOrb.centerZ,
              angRad: parentOrb.angRad,
              tangentYawRad: parentOrb.tangentYawRad,
              pullMag: 0,
            });
          }
          return;
        }
        let cx = om.orbitCenterX;
        let cy = om.baseOrbitY ?? 1.0;
        let cz = om.orbitCenterZ;
        if (om.orbitAroundActorId) {
          const pOrb = liveOrbitalPosMap.get(om.orbitAroundActorId);
          if (pOrb) {
            cx = pOrb.x;
            cy = pOrb.y;
            cz = pOrb.z;
          }
        }
        const cyclePhaseRad = globalPhase01 * Math.PI * 2 * om.revolutionsPerCycle;
        const angRad = (om.startAngleDeg * Math.PI) / 180 + cyclePhaseRad;
        const ox = cx + Math.cos(angRad) * om.orbitRadius;
        const oz = cz + Math.sin(angRad) * om.orbitRadius;
        const oscAmp = om.verticalOscAmp ?? 0;
        const oscPhaseRad = ((om.verticalOscPhaseDeg ?? 0) * Math.PI) / 180;
        const oy = cy + (oscAmp !== 0 ? Math.sin(cyclePhaseRad + oscPhaseRad) * oscAmp : 0);
        const revSign = om.revolutionsPerCycle >= 0 ? 1 : -1;
        const vx = -Math.sin(angRad) * revSign;
        const vz = Math.cos(angRad) * revSign;
        liveOrbitalPosMap.set(orbActor.id, {
          x: ox,
          y: oy,
          z: oz,
          centerX: cx,
          centerY: cy,
          centerZ: cz,
          angRad,
          tangentYawRad: Math.atan2(vx, vz),
          pullMag: 0,
        });
      });

      // Paso 2: aplicar inclinación orbital por la onda senoidal de Júpiter + tirón gravitacional 3D
      const solBinaryOrb = liveOrbitalPosMap.get('sol_toroide_binario_01');
      const jupBinaryOrb = liveOrbitalPosMap.get('planeta_jupiter_baricentro');
      const jupSineAmp = Math.max(0.01, jupBinaryOrb ? (st.actors.find((a) => a.id === 'planeta_jupiter_baricentro')?.orbitalMotion?.verticalOscAmp || 2.15) : 2.15);
      const jupDeltaY = jupBinaryOrb ? jupBinaryOrb.y - jupBinaryOrb.centerY : 0;
      const jupAzimuthRad = jupBinaryOrb
        ? Math.atan2(jupBinaryOrb.z - jupBinaryOrb.centerZ, jupBinaryOrb.x - jupBinaryOrb.centerX)
        : 0;
      let pullRayFloats = 0;
      if (jupBinaryOrb) {
        st.actors.forEach((orbActor) => {
          const om = orbActor.orbitalMotion;
          const entry = liveOrbitalPosMap.get(orbActor.id);
          if (!om || !entry) return;
          if (om.orbitalPlaneTiltGain && om.orbitalPlaneTiltGain !== 0) {
            entry.y +=
              Math.sin(entry.angRad - jupAzimuthRad) *
              om.orbitRadius *
              om.orbitalPlaneTiltGain *
              (jupDeltaY / jupSineAmp);
          }
          if (!om.jupiterPerturbationGain || om.jupiterPerturbationGain <= 0) return;
          computeJupiterTidalPull(
            entry.x,
            entry.y,
            entry.z,
            entry.centerX,
            entry.centerY,
            entry.centerZ,
            jupBinaryOrb.x,
            jupBinaryOrb.y,
            jupBinaryOrb.z,
            om.orbitRadius,
            om.jupiterPerturbationGain,
            scratchTidal
          );
          entry.x += scratchTidal.dx;
          entry.y += scratchTidal.dy;
          entry.z += scratchTidal.dz;
          entry.pullMag = scratchTidal.mag;
          if (scratchTidal.mag >= 0.22 && pullRayFloats + 6 <= pullRaysBuffer.length) {
            pullRaysBuffer[pullRayFloats++] = entry.x;
            pullRaysBuffer[pullRayFloats++] = entry.y;
            pullRaysBuffer[pullRayFloats++] = entry.z;
            pullRaysBuffer[pullRayFloats++] = jupBinaryOrb.x;
            pullRaysBuffer[pullRayFloats++] = jupBinaryOrb.y;
            pullRaysBuffer[pullRayFloats++] = jupBinaryOrb.z;
          }
        });
      }

      if (solBinaryOrb && jupBinaryOrb && !hideCamGuides) {
        binaryTensionGroup.visible = true;
        baryCoreMesh.position.set(0, solBinaryOrb.centerY, 0);
        baryRingMesh.position.set(0, solBinaryOrb.centerY, 0);
        baryCoreMesh.rotation.y += dt * 1.4;
        tensionAxisBuffer[0] = solBinaryOrb.x;
        tensionAxisBuffer[1] = solBinaryOrb.y;
        tensionAxisBuffer[2] = solBinaryOrb.z;
        tensionAxisBuffer[3] = jupBinaryOrb.x;
        tensionAxisBuffer[4] = jupBinaryOrb.y;
        tensionAxisBuffer[5] = jupBinaryOrb.z;
        tensionAxisAttr.needsUpdate = true;
        pullRaysGeo.setDrawRange(0, pullRayFloats / 3);
        pullRaysAttr.needsUpdate = true;
      } else {
        binaryTensionGroup.visible = false;
      }

      st.actors.forEach((actor) => {
        const packed = actor.sourceStageActor?.packedVoxels;
        const hasPacked = Boolean(packed && Array.isArray(packed.positions) && packed.positions.length >= 3);
        const packedLen = packed?.positions?.length || 0;
        const sourceSig = `${actor.kind}_${actor.sourceStageActor?.id || 'builtin'}_${packedLen}`;
        let ramConstellation: NestedConstellationRAMBuffer;
        if (hasPacked && packed) {
          const cacheKey = `${actor.id}_${sourceSig}`;
          let cached = customRamCache.get(cacheKey);
          if (!cached) {
            cached = buildNestedConstellationFromPackedVoxels(actor.kind as any, packed);
            customRamCache.set(cacheKey, cached);
          }
          ramConstellation = cached;
        } else {
          ramConstellation = getOrBuildNestedConstellationRAM(actor.kind as any);
        }

        const eraseCount = actorEraseCountsRef.current[actor.id] || 0;
        const activeBaseCount = Math.max(
          24,
          ramConstellation.pointCount - eraseCount * 14
        );

        // Contar sub-nodos invariantes adheridos a este actor desde 03c. Sandbox
        let extraSubNodesCount = 0;
        for (let vIdx = 0; vIdx < allInvariantVoxels.length; vIdx++) {
          const v = allInvariantVoxels[vIdx];
          if (v.targetActorId !== actor.id || v.pixelCount <= 0) continue;
          const subLen =
            Array.isArray(v.subNodes) && v.subNodes.length > 0
              ? v.subNodes.length
              : 1;
          const keepSub = Math.max(
            1,
            Math.round(subLen * (v.pixelCount / Math.max(1, v.maxPixels || 1)))
          );
          extraSubNodesCount += keepSub;
        }

        const totalPointsCount = activeBaseCount + extraSubNodesCount;
        const slot = getOrCreateActorSlot(actor, totalPointsCount);
        const colorsNeedResync =
          slot.colorsSyncedForExtraCount !== extraSubNodesCount ||
          slot.sourceSig !== sourceSig;
        if (slot.sourceSig !== sourceSig) {
          slot.sourceSig = sourceSig;
        }

        const kPoseA =
          actor.spatialKeyframes[kIdxA] || actor.spatialKeyframes[0];
        const kPoseB =
          actor.spatialKeyframes[kIdxB] || actor.spatialKeyframes[0];

        const isFrameVisible = actor.visible && kPoseA.visible !== false;
        if (!isFrameVisible) {
          slot.container.visible = false;
          slot.shadowMesh.visible = false;
          slot.trajLine.visible = false;
          slot.labelSprite.visible = false;
          return;
        }

        slot.container.visible = true;

        let interpX = kPoseA.posX + (kPoseB.posX - kPoseA.posX) * smoothT;
        let interpY = kPoseA.posY + (kPoseB.posY - kPoseA.posY) * smoothT;
        let interpZ = kPoseA.posZ + (kPoseB.posZ - kPoseA.posZ) * smoothT;
        const rotXA = kPoseA.rotX ?? actor.localRotXDeg ?? 0;
        const rotXB = kPoseB.rotX ?? actor.localRotXDeg ?? 0;
        const rotZA = kPoseA.rotZ ?? actor.localRotZDeg ?? 0;
        const rotZB = kPoseB.rotZ ?? actor.localRotZDeg ?? 0;
        let interpRotX = ((rotXA + (rotXB - rotXA) * smoothT) * Math.PI) / 180;
        // Interpolación de ángulo más corto para rotaciones continuas 360° sin rebote en F8 -> F1
        let dRotYDeg = kPoseB.rotY - kPoseA.rotY;
        if (dRotYDeg > 180) dRotYDeg -= 360;
        if (dRotYDeg < -180) dRotYDeg += 360;
        let interpRotY = ((kPoseA.rotY + dRotYDeg * smoothT) * Math.PI) / 180;
        let interpRotZ = ((rotZA + (rotZB - rotZA) * smoothT) * Math.PI) / 180;
        let interpScale =
          kPoseA.scale + (kPoseB.scale - kPoseA.scale) * smoothT;

        const liveOrb = actor.orbitalMotion ? liveOrbitalPosMap.get(actor.id) : undefined;
        if (liveOrb && actor.orbitalMotion) {
          interpX = liveOrb.x;
          interpY = liveOrb.y;
          interpZ = liveOrb.z;
          if (actor.orbitalMotion.lockFacingActorId) {
            const targetOrb = liveOrbitalPosMap.get(actor.orbitalMotion.lockFacingActorId);
            if (targetOrb) {
              // Cara +X del Sol apunta SIEMPRE hacia Tierra en 3D (rotY en XZ + cabeceo Z suave)
              const dxT = targetOrb.x - interpX;
              const dyT = targetOrb.y - interpY;
              const dzT = targetOrb.z - interpZ;
              interpRotY = Math.atan2(-dzT, dxT);
              interpRotZ += Math.atan2(dyT, Math.sqrt(dxT * dxT + dzT * dzT));
            }
          } else if (actor.orbitalMotion.followTangentFromActorId) {
            interpRotY = liveOrb.tangentYawRad;
          } else if (actor.orbitalMotion.selfSpinRevPerCycle) {
            interpRotY += globalPhase01 * Math.PI * 2 * actor.orbitalMotion.selfSpinRevPerCycle;
          }
          // Precesión e inclinación dinámica de ejes: las rotaciones cambian sus ángulos en X/Z acopladas a Júpiter
          const precDeg = actor.orbitalMotion.dynamicAxisPrecessionDeg ?? 0;
          if (precDeg !== 0) {
            const precRad = (precDeg * Math.PI) / 180;
            const jupWaveNorm = jupDeltaY / jupSineAmp;
            const precPhase =
              globalPhase01 *
              Math.PI *
              2 *
              Math.max(1, Math.abs(actor.orbitalMotion.revolutionsPerCycle));
            interpRotX += precRad * (0.65 * Math.sin(precPhase) + 0.55 * jupWaveNorm);
            interpRotZ += precRad * (0.65 * Math.cos(precPhase) - 0.55 * jupWaveNorm);
          }
        }

        // Evaluar en O(1) las Células Secundarias de Orden (8+1=9) adheridas desde la Célula Madre
        if (st.isPlayingScene) {
          for (let cIdx = 0; cIdx < allSecondaryCells.length; cIdx++) {
            const secCell = allSecondaryCells[cIdx];
            if (
              secCell.targetObjectId === actor.id &&
              secCell.kineticByte9.bit9_OrderClosure === 1
            ) {
              const sample = evaluateSecondaryCellAtStep504(
                secCell,
                exactStep504Float
              );
              interpX += sample.deltaX;
              interpY += sample.deltaY;
              interpZ += sample.deltaZ;
              interpRotY += (sample.deltaRotYDeg * Math.PI) / 180;
              interpScale *= sample.scaleFactor;
            }
          }
        }

        const gMode: GravitonVerbMode = actor.gravitonVerbMode || 'reposo_natural';
        const g1BoneIdx = actor.gravitonPrimaryBoneIdx ?? 1;
        const g2Enabled = actor.gravitonSecondaryEnabled ?? true;
        const gImpulseH = actor.gravitonImpulseHeight ?? 0.72;
        const armForce = actor.armDriveForce ?? 0.78;
        const thresholdU = actor.inertiaThreshold ?? 0.63;
        const orbEffect = actor.memoryOrbEffect || 'none';
        const orbInt = actor.memoryOrbIntensity ?? 1.0;

        const isTimeFrozen = Boolean(actor.freezeInTime || kPoseA.freezeTime);
        const lpA = kPoseA.limbPose;
        const lpB = kPoseB.limbPose;
        const interpLimbPose: ManualLimbPoseAngles | undefined =
          lpA || lpB
            ? {
                armLeftDeg:
                  (lpA?.armLeftDeg || 0) +
                  ((lpB?.armLeftDeg || 0) - (lpA?.armLeftDeg || 0)) * smoothT,
                armRightDeg:
                  (lpA?.armRightDeg || 0) +
                  ((lpB?.armRightDeg || 0) - (lpA?.armRightDeg || 0)) * smoothT,
                legLeftDeg:
                  (lpA?.legLeftDeg || 0) +
                  ((lpB?.legLeftDeg || 0) - (lpA?.legLeftDeg || 0)) * smoothT,
                legRightDeg:
                  (lpA?.legRightDeg || 0) +
                  ((lpB?.legRightDeg || 0) - (lpA?.legRightDeg || 0)) * smoothT,
                torsoLeanDeg:
                  (lpA?.torsoLeanDeg || 0) +
                  ((lpB?.torsoLeanDeg || 0) - (lpA?.torsoLeanDeg || 0)) * smoothT,
              }
            : undefined;

        if (actor.kind === 'npc_articulado') {
          evaluateNpcArticulatedRAM({
            ramBuffer: ramConstellation,
            activeBaseCount,
            globalPhase01,
            isPlaying: st.isPlayingScene,
            internalPulsePlaying: actor.internalPulsePlaying,
            internalPulseSpeed: actor.internalPulseSpeed,
            motionMode: actor.npcConfig?.motionMode || 'normal_caminar',
            tibiaLeftLen: actor.npcConfig?.tibiaLeftLen ?? 0.35,
            tibiaRightLen: actor.npcConfig?.tibiaRightLen ?? 0.35,
            freezePose: isTimeFrozen,
            limbPose: interpLimbPose,
            outPosArr: slot.posBuffer,
          });
        } else {
          // Evaluar en RAM O(1) las 81 Posiciones de Anidación (9 Huesos × 9 Sub-Anillos)
          const { jumpDeltaY } = evaluateNestedConstellationInRAM({
            ramBuffer: ramConstellation,
            activeBaseCount,
            globalPhase01,
            isPlaying: st.isPlayingScene,
            internalPulsePlaying: actor.internalPulsePlaying && !isTimeFrozen,
            internalPulseSpeed: actor.internalPulseSpeed,
            gravitonMode: gMode,
            gravitonPrimaryBoneIdx: g1BoneIdx,
            gravitonSecondaryEnabled: g2Enabled,
            gravitonImpulseHeight: gImpulseH,
            armDriveForce: armForce,
            inertiaThreshold: thresholdU,
            memoryOrbEffect: orbEffect,
            memoryOrbIntensity: orbInt,
            interpX,
            limbPose: interpLimbPose,
            outPosArr: slot.posBuffer,
          });
          interpY += jumpDeltaY;
        }

        slot.container.position.set(interpX, interpY, interpZ);
        slot.container.rotation.set(interpRotX, interpRotY, interpRotZ);
        slot.container.scale.setScalar(interpScale);
        slot.container.updateMatrix();

        // Calcular nodo interno exacto para "Asignar Visión" y registrar posición viva
        const anchorMode = actor.visionNodeAnchor || 'head';
        const anchorBoneIdx =
          anchorMode === 'head'
            ? 0
            : anchorMode === 'hand'
            ? 3
            : anchorMode === 'foot'
            ? 8
            : 1;
        const anchorBone =
          ramConstellation.bones[anchorBoneIdx] || ramConstellation.bones[0];
        const bOffX = ramConstellation.boneOffsetsScratch[anchorBoneIdx * 3] || 0;
        const bOffY = ramConstellation.boneOffsetsScratch[anchorBoneIdx * 3 + 1] || 0;
        const bOffZ = ramConstellation.boneOffsetsScratch[anchorBoneIdx * 3 + 2] || 0;
        tmpNodeLocalPos
          .set(
            (anchorBone?.restX || 0) + bOffX,
            (anchorBone?.restY || 0) + bOffY,
            (anchorBone?.restZ || 0) + bOffZ + 0.24
          )
          .applyMatrix4(slot.container.matrix);
        const totalYawOffsetRad = ((actor.visionYawOffsetDeg || 0) * Math.PI) / 180;
        const eyePitchLocalRad = ((st.eyePitchDeg || -4) * Math.PI) / 180;
        tmpEyeForward
          .set(
            Math.sin(totalYawOffsetRad) * Math.cos(eyePitchLocalRad) * 6.0,
            Math.sin(eyePitchLocalRad) * 6.0,
            Math.cos(totalYawOffsetRad) * Math.cos(eyePitchLocalRad) * 6.0
          )
          .applyQuaternion(slot.container.quaternion);

        liveActorPositionsRef.current[actor.id] = {
          x: interpX,
          y: interpY,
          z: interpZ,
          rotYRad: interpRotY,
          nodeCamX: tmpNodeLocalPos.x,
          nodeCamY: tmpNodeLocalPos.y,
          nodeCamZ: tmpNodeLocalPos.z,
          nodeLookX: tmpNodeLocalPos.x + tmpEyeForward.x,
          nodeLookY: tmpNodeLocalPos.y + tmpEyeForward.y,
          nodeLookZ: tmpNodeLocalPos.z + tmpEyeForward.z,
        };

        // Sincronizar colores base y de vóxeles extra solo cuando cambia el conteo o fuente
        if (colorsNeedResync) {
          slot.colBuffer.set(
            ramConstellation.baseRGB.subarray(0, activeBaseCount * 3),
            0
          );
        }

        // Escribir sub-nodos invariantes en el mismo buffer plano usando boneOffsetsScratch
        if (extraSubNodesCount > 0) {
          const boneScratch = ramConstellation.boneOffsetsScratch;
          const bonesLen = ramConstellation.bones.length;
          let writeCursor = activeBaseCount;
          for (let vIdx = 0; vIdx < allInvariantVoxels.length; vIdx++) {
            const v = allInvariantVoxels[vIdx];
            if (v.targetActorId !== actor.id || v.pixelCount <= 0) continue;
            const bIdx = Math.max(0, Math.min(bonesLen - 1, v.boneIdx));
            const bOffX = boneScratch[bIdx * 3];
            const bOffY = boneScratch[bIdx * 3 + 1];
            const bOffZ = boneScratch[bIdx * 3 + 2];
            const subList =
              Array.isArray(v.subNodes) && v.subNodes.length > 0
                ? v.subNodes
                : [{ dx: 0, dy: 0, dz: 0 }];
            const keepSub = Math.max(
              1,
              Math.round(
                subList.length * (v.pixelCount / Math.max(1, v.maxPixels || 1))
              )
            );
            for (let s = 0; s < keepSub && writeCursor < totalPointsCount; s++) {
              const sn = subList[s] || { dx: 0, dy: 0, dz: 0 };
              const i3 = writeCursor * 3;
              slot.posBuffer[i3] = v.localX + sn.dx + bOffX;
              slot.posBuffer[i3 + 1] = v.localY + sn.dy + bOffY;
              slot.posBuffer[i3 + 2] = v.localZ + sn.dz + bOffZ;
              if (colorsNeedResync) {
                slot.colBuffer[i3] = v.r;
                slot.colBuffer[i3 + 1] = v.g;
                slot.colBuffer[i3 + 2] = v.b;
              }
              writeCursor++;
            }
          }
        }

        if (colorsNeedResync) {
          slot.colorsSyncedForExtraCount = extraSubNodesCount;
          slot.colAttr.needsUpdate = true;
        }

        slot.pointsGeo.setDrawRange(0, totalPointsCount);
        slot.posAttr.needsUpdate = true;

        // Estilo Visual Holográfico: Puntos | Red Holográfica | Textura / Vóxeles Sólidos
        const isCelestial = slot.celestialHandles !== null;
        const effectiveStyle: HoloVisualStyleMode =
          actor.holoVisualStyle || (isCelestial ? 'solid_voxel_tex' : 'points_glow');

        if (isCelestial && slot.celestialHandles) {
          const cel = slot.celestialHandles;
          cel.root.visible = true;
          cel.solidPartsGroup.visible = effectiveStyle === 'solid_voxel_tex';
          cel.wireCageGroup.visible =
            effectiveStyle === 'holo_wire_net' || effectiveStyle === 'solid_voxel_tex';
          slot.pointsMesh.visible = effectiveStyle === 'points_glow';
          slot.wireNetLines.visible = false;
          slot.solidInstancedMesh.visible = false;

          if (cel.ouroborosSpinner && st.isPlayingScene && !isTimeFrozen) {
            // Rotación Uroboros comiéndose la cola desde +X (Luz) hacia -X (Agujero Negro)
            cel.ouroborosSpinner.rotation.z -= dt * 1.65 * actor.internalPulseSpeed;
          }
          if (cel.bhVortexSpinner && st.isPlayingScene && !isTimeFrozen) {
            // Vórtice del Agujero Negro (-X) rotando continuamente sobre su eje de succión
            cel.bhVortexSpinner.rotation.x += dt * 4.2 * actor.internalPulseSpeed;
          }
          if (cel.planetSpinGroup && st.isPlayingScene && !isTimeFrozen) {
            const spinDirSign = (actor.orbitalMotion?.selfSpinRevPerCycle ?? 1) < 0 ? -1 : 1;
            cel.planetSpinGroup.rotation.y += dt * 0.72 * actor.internalPulseSpeed * spinDirSign;
            cel.wireCageGroup.rotation.y += dt * 0.72 * actor.internalPulseSpeed * spinDirSign;
          }
        } else {
          slot.pointsMesh.visible = effectiveStyle === 'points_glow';
          slot.wireNetLines.visible = effectiveStyle === 'holo_wire_net';
          slot.solidInstancedMesh.visible = effectiveStyle === 'solid_voxel_tex';

          if (effectiveStyle === 'holo_wire_net') {
            // Construir red holográfica conectando nodos adyacentes y de salto cercano (<0.42u)
            let wVerts = 0;
            const maxVerts = Math.floor(slot.wireNetPosBuffer.length / 3) - 2;
            const stride = totalPointsCount > 1200 ? 2 : 1;
            const neighborOffset = Math.max(5, Math.floor(Math.sqrt(totalPointsCount) * 0.65));
            for (let p = 0; p < totalPointsCount - stride && wVerts < maxVerts; p += stride) {
              const p3 = p * 3;
              const ax = slot.posBuffer[p3];
              const ay = slot.posBuffer[p3 + 1];
              const az = slot.posBuffer[p3 + 2];
              const ar = slot.colBuffer[p3];
              const ag = slot.colBuffer[p3 + 1];
              const ab = slot.colBuffer[p3 + 2];

              const n1 = (p + stride) * 3;
              const dx1 = slot.posBuffer[n1] - ax;
              const dy1 = slot.posBuffer[n1 + 1] - ay;
              const dz1 = slot.posBuffer[n1 + 2] - az;
              if (dx1 * dx1 + dy1 * dy1 + dz1 * dz1 < 0.16 && wVerts + 2 <= maxVerts) {
                const w3 = wVerts * 3;
                slot.wireNetPosBuffer[w3] = ax;
                slot.wireNetPosBuffer[w3 + 1] = ay;
                slot.wireNetPosBuffer[w3 + 2] = az;
                slot.wireNetPosBuffer[w3 + 3] = slot.posBuffer[n1];
                slot.wireNetPosBuffer[w3 + 4] = slot.posBuffer[n1 + 1];
                slot.wireNetPosBuffer[w3 + 5] = slot.posBuffer[n1 + 2];
                slot.wireNetColBuffer[w3] = ar;
                slot.wireNetColBuffer[w3 + 1] = ag;
                slot.wireNetColBuffer[w3 + 2] = ab;
                slot.wireNetColBuffer[w3 + 3] = slot.colBuffer[n1];
                slot.wireNetColBuffer[w3 + 4] = slot.colBuffer[n1 + 1];
                slot.wireNetColBuffer[w3 + 5] = slot.colBuffer[n1 + 2];
                wVerts += 2;
              }

              const n2Idx = p + neighborOffset;
              if (n2Idx < totalPointsCount && wVerts + 2 <= maxVerts) {
                const n2 = n2Idx * 3;
                const dx2 = slot.posBuffer[n2] - ax;
                const dy2 = slot.posBuffer[n2 + 1] - ay;
                const dz2 = slot.posBuffer[n2 + 2] - az;
                if (dx2 * dx2 + dy2 * dy2 + dz2 * dz2 < 0.24) {
                  const w3 = wVerts * 3;
                  slot.wireNetPosBuffer[w3] = ax;
                  slot.wireNetPosBuffer[w3 + 1] = ay;
                  slot.wireNetPosBuffer[w3 + 2] = az;
                  slot.wireNetPosBuffer[w3 + 3] = slot.posBuffer[n2];
                  slot.wireNetPosBuffer[w3 + 4] = slot.posBuffer[n2 + 1];
                  slot.wireNetPosBuffer[w3 + 5] = slot.posBuffer[n2 + 2];
                  slot.wireNetColBuffer[w3] = ar;
                  slot.wireNetColBuffer[w3 + 1] = ag;
                  slot.wireNetColBuffer[w3 + 2] = ab;
                  slot.wireNetColBuffer[w3 + 3] = slot.colBuffer[n2];
                  slot.wireNetColBuffer[w3 + 4] = slot.colBuffer[n2 + 1];
                  slot.wireNetColBuffer[w3 + 5] = slot.colBuffer[n2 + 2];
                  wVerts += 2;
                }
              }
            }
            slot.wireNetGeo.setDrawRange(0, wVerts);
            slot.wireNetPosAttr.needsUpdate = true;
            slot.wireNetColAttr.needsUpdate = true;
          } else if (effectiveStyle === 'solid_voxel_tex') {
            const stride = Math.max(1, Math.ceil(totalPointsCount / MAX_SOLID_VOXEL_INSTANCES));
            let instIdx = 0;
            const scaleVal = stride > 1 ? 1.25 : 1.0;
            scratchVoxelScale.set(scaleVal, scaleVal, scaleVal);
            for (let p = 0; p < totalPointsCount && instIdx < MAX_SOLID_VOXEL_INSTANCES; p += stride) {
              const p3 = p * 3;
              scratchVoxelPos.set(
                slot.posBuffer[p3],
                slot.posBuffer[p3 + 1],
                slot.posBuffer[p3 + 2]
              );
              scratchDummyMat.compose(scratchVoxelPos, scratchVoxelQuat, scratchVoxelScale);
              slot.solidInstancedMesh.setMatrixAt(instIdx, scratchDummyMat);
              scratchVoxelCol.setRGB(
                slot.colBuffer[p3],
                slot.colBuffer[p3 + 1],
                slot.colBuffer[p3 + 2]
              );
              slot.solidInstancedMesh.setColorAt(instIdx, scratchVoxelCol);
              instIdx++;
            }
            slot.solidInstancedMesh.count = instIdx;
            slot.solidInstancedMesh.instanceMatrix.needsUpdate = true;
            if (slot.solidInstancedMesh.instanceColor) {
              slot.solidInstancedMesh.instanceColor.needsUpdate = true;
            }
          }
        }

        // Exoesqueleto A -> B actualizado en el lugar desde boneOffsetsScratch
        const showExo =
          (actor.showExoskeleton || gMode !== 'reposo_natural') &&
          ramConstellation.bones.length > 1;
        slot.exoskeletonGroup.visible = showExo;
        if (showExo) {
          const bones = ramConstellation.bones;
          const boneScratch = ramConstellation.boneOffsetsScratch;
          let lineFloatCursor = 0;

          for (let b = 0; b < bones.length; b++) {
            const bone = bones[b];
            const bx = bone.restX + boneScratch[b * 3];
            const by = bone.restY + boneScratch[b * 3 + 1];
            const bz = bone.restZ + boneScratch[b * 3 + 2];

            const isG1Node = gMode !== 'reposo_natural' && bone.id === g1BoneIdx;
            const jSlot = slot.jointMeshes[b];
            if (jSlot) {
              jSlot.mesh.visible = true;
              jSlot.mesh.position.set(bx, by, bz);
              jSlot.mesh.scale.setScalar(isG1Node ? 0.085 : 0.035);
              jSlot.mat.color.setHex(isG1Node ? 0xe879f9 : 0xfef08a);
            }

            if (bone.parentIdx !== null && bones[bone.parentIdx]) {
              const pIdx = bone.parentIdx;
              const parent = bones[pIdx];
              slot.boneLineBuffer[lineFloatCursor++] =
                parent.restX + boneScratch[pIdx * 3];
              slot.boneLineBuffer[lineFloatCursor++] =
                parent.restY + boneScratch[pIdx * 3 + 1];
              slot.boneLineBuffer[lineFloatCursor++] =
                parent.restZ + boneScratch[pIdx * 3 + 2];
              slot.boneLineBuffer[lineFloatCursor++] = bx;
              slot.boneLineBuffer[lineFloatCursor++] = by;
              slot.boneLineBuffer[lineFloatCursor++] = bz;
            }
          }
          slot.boneLineGeo.setDrawRange(0, lineFloatCursor / 3);
          slot.boneLineAttr.needsUpdate = true;
        }

        const isSelected = actor.id === st.selectedActorId;
        slot.selRingLine.visible = isSelected && !hideCamGuides;

        // Sombra proyectada sobre el suelo reutilizando el mismo Mesh
        slot.shadowMesh.visible = st.sunLayer.castFloorShadows && !floatNatural;
        if (slot.shadowMesh.visible) {
          const shadowShiftX = st.sunLayer.enabled
            ? -sunDirXZ.x * 0.45 * (interpY + 1.5)
            : 0;
          const shadowShiftZ = st.sunLayer.enabled
            ? -sunDirXZ.y * 0.45 * (interpY + 1.5)
            : 0;
          slot.shadowMesh.position.set(
            interpX + shadowShiftX,
            -1.48,
            interpZ + shadowShiftZ
          );
          slot.shadowMesh.scale.setScalar(interpScale);
        }

        // Etiqueta flotante 3D con el nombre de la capa sobre el objeto
        slot.labelSprite.visible = st.showActorLabels;
        if (st.showActorLabels) {
          const yOff =
            (slot.celestialHandles ? slot.celestialHandles.labelYOffset : 1.35) * interpScale;
          slot.labelSprite.position.set(interpX, interpY + yOff, interpZ);
        }

        // Estela de trayectoria espacial / anillo orbital continuo
        const showOrbitTrack =
          Boolean(actor.orbitalMotion && !actor.orbitalMotion.followTangentFromActorId && actor.orbitalMotion.orbitRadius > 0.1);
        slot.trajLine.visible = !hideCamGuides && (showOrbitTrack || (isSelected && actor.spatialKeyframes.length > 1));
        if (slot.trajLine.visible) {
          if (showOrbitTrack && liveOrb && actor.orbitalMotion) {
            const radOrb = actor.orbitalMotion.orbitRadius;
            const pertGain = actor.orbitalMotion.jupiterPerturbationGain || 0;
            const tiltGain = actor.orbitalMotion.orbitalPlaneTiltGain || 0;
            const oscAmp = actor.orbitalMotion.verticalOscAmp ?? 0;
            const oscPhaseRad = ((actor.orbitalMotion.verticalOscPhaseDeg ?? 0) * Math.PI) / 180;
            const startAngRad = (actor.orbitalMotion.startAngleDeg * Math.PI) / 180;
            for (let s = 0; s <= 48; s++) {
              const samplePhaseRad = (s / 48) * Math.PI * 2;
              const ang = startAngRad + samplePhaseRad;
              let px = liveOrb.centerX + Math.cos(ang) * radOrb;
              let pz = liveOrb.centerZ + Math.sin(ang) * radOrb;
              let py =
                liveOrb.centerY +
                (oscAmp !== 0 ? Math.sin(samplePhaseRad + oscPhaseRad) * oscAmp : 0);
              if (tiltGain !== 0 && jupBinaryOrb) {
                py +=
                  Math.sin(ang - jupAzimuthRad) *
                  radOrb *
                  tiltGain *
                  (jupDeltaY / jupSineAmp);
              }
              if (pertGain > 0 && jupBinaryOrb) {
                computeJupiterTidalPull(
                  px,
                  py,
                  pz,
                  liveOrb.centerX,
                  liveOrb.centerY,
                  liveOrb.centerZ,
                  jupBinaryOrb.x,
                  jupBinaryOrb.y,
                  jupBinaryOrb.z,
                  radOrb,
                  pertGain,
                  scratchTidal
                );
                px += scratchTidal.dx;
                py += scratchTidal.dy;
                pz += scratchTidal.dz;
              }
              slot.trajBuffer[s * 3] = px;
              slot.trajBuffer[s * 3 + 1] = py;
              slot.trajBuffer[s * 3 + 2] = pz;
            }
            slot.trajLine.geometry.setDrawRange(0, 49);
            slot.trajAttr.needsUpdate = true;
          } else {
            const kfs = actor.spatialKeyframes;
            const count = Math.min(8, kfs.length);
            for (let k = 0; k < count; k++) {
              slot.trajBuffer[k * 3] = kfs[k].posX;
              slot.trajBuffer[k * 3 + 1] = kfs[k].posY;
              slot.trajBuffer[k * 3 + 2] = kfs[k].posZ;
            }
            slot.trajBuffer[count * 3] = kfs[0].posX;
            slot.trajBuffer[count * 3 + 1] = kfs[0].posY;
            slot.trajBuffer[count * 3 + 2] = kfs[0].posZ;
            slot.trajLine.geometry.setDrawRange(0, count + 1);
            slot.trajAttr.needsUpdate = true;
          }
        }
      });

      // ─── 5. MUNDO ILUSIÓN VIVO: ARRASTRE DE PERSPECTIVA DESDE PERSONAJE O ESQUINA ───
      if (st.illusionFocusMode === 'follow_character') {
        const focusId = st.eyeModeActorId || st.illusionTargetActorId || st.selectedActorId;
        const liveFocus =
          liveActorPositionsRef.current[focusId] ||
          liveActorPositionsRef.current[st.selectedActorId];
        if (liveFocus) {
          const strength = st.illusionDistortionStrength;
          backgroundQuadrantsGroup.position.x = liveFocus.x * 0.36 * strength;
          backgroundQuadrantsGroup.position.z = liveFocus.z * 0.36 * strength;
          backgroundQuadrantsGroup.rotation.z = -liveFocus.x * 0.045 * strength;
          backgroundQuadrantsGroup.rotation.x = liveFocus.z * 0.045 * strength;
          stageEnvironmentGroup.rotation.z = -liveFocus.x * 0.018 * strength;
          stageEnvironmentGroup.rotation.x = liveFocus.z * 0.018 * strength;
        }
      } else if (st.illusionFocusMode === 'corner_fixed') {
        const strength = st.illusionDistortionStrength;
        const signX = st.illusionCornerId === 'NE' || st.illusionCornerId === 'SE' ? 1 : -1;
        const signZ = st.illusionCornerId === 'NE' || st.illusionCornerId === 'NW' ? -1 : 1;
        backgroundQuadrantsGroup.position.set(signX * 0.65 * strength, 0, signZ * 0.65 * strength);
        backgroundQuadrantsGroup.rotation.z = -signX * 0.06 * strength;
        backgroundQuadrantsGroup.rotation.x = signZ * 0.06 * strength;
        stageEnvironmentGroup.rotation.set(0, 0, 0);
      } else {
        backgroundQuadrantsGroup.position.set(0, 0, 0);
        backgroundQuadrantsGroup.rotation.x = 0;
        backgroundQuadrantsGroup.rotation.z = 0;
        stageEnvironmentGroup.rotation.set(0, 0, 0);
      }

      // ─── 6. MODO SANDBOX CON "OJO" / DRON DE CÁMARA CAMEO / CÁMARA DE AFUERA ──
      const dPoseA = st.droneKeyframes[kIdxA] || st.droneKeyframes[0];
      const dPoseB = st.droneKeyframes[kIdxB] || st.droneKeyframes[0];
      const dX = dPoseA.posX + (dPoseB.posX - dPoseA.posX) * smoothT;
      const dY = dPoseA.posY + (dPoseB.posY - dPoseA.posY) * smoothT;
      const dZ = dPoseA.posZ + (dPoseB.posZ - dPoseA.posZ) * smoothT;
      const dFov = dPoseA.fovDeg + (dPoseB.fovDeg - dPoseA.fovDeg) * smoothT;

      const selectedLivePos = liveActorPositionsRef.current[st.selectedActorId];
      let dLookX = 0;
      let dLookY = 0.35;
      let dLookZ = 0;
      if (dPoseA.aimMode === 'selected_layer' && selectedLivePos) {
        dLookX = selectedLivePos.x;
        dLookY = selectedLivePos.y + 0.25;
        dLookZ = selectedLivePos.z;
      } else if (dPoseA.aimMode === 'manual_lookat') {
        dLookX = dPoseA.lookAtX + (dPoseB.lookAtX - dPoseA.lookAtX) * smoothT;
        dLookY = dPoseA.lookAtY + (dPoseB.lookAtY - dPoseA.lookAtY) * smoothT;
        dLookZ = dPoseA.lookAtZ + (dPoseB.lookAtZ - dPoseA.lookAtZ) * smoothT;
      }

      cameraDroneGroup.position.set(dX, dY, dZ);
      cameraDroneGroup.lookAt(dLookX, dLookY, dLookZ);
      for (let r = 0; r < droneRotors.length; r++) {
        droneRotors[r].rotation.z += dt * (st.isPlayingScene ? 22 : 10);
      }

      const dCount = Math.min(8, st.droneKeyframes.length);
      for (let dk = 0; dk < dCount; dk++) {
        droneTrajBuffer[dk * 3] = st.droneKeyframes[dk].posX;
        droneTrajBuffer[dk * 3 + 1] = st.droneKeyframes[dk].posY;
        droneTrajBuffer[dk * 3 + 2] = st.droneKeyframes[dk].posZ;
      }
      if (dCount > 0) {
        droneTrajBuffer[dCount * 3] = st.droneKeyframes[0].posX;
        droneTrajBuffer[dCount * 3 + 1] = st.droneKeyframes[0].posY;
        droneTrajBuffer[dCount * 3 + 2] = st.droneKeyframes[0].posZ;
        droneTrajGeo.setDrawRange(0, dCount + 1);
        droneTrajAttr.needsUpdate = true;
      }
      droneAimRayBuffer[0] = dX;
      droneAimRayBuffer[1] = dY;
      droneAimRayBuffer[2] = dZ;
      droneAimRayBuffer[3] = dLookX;
      droneAimRayBuffer[4] = dLookY;
      droneAimRayBuffer[5] = dLookZ;
      droneAimRayAttr.needsUpdate = true;

      if (st.eyeModeActorId && liveActorPositionsRef.current[st.eyeModeActorId]) {
        if (!outsideCamCache.saved) {
          outsideCamCache.pos.copy(camera.position);
          outsideCamCache.target.copy(controls.target);
          outsideCamCache.saved = true;
        }
        if (Math.abs(camera.fov - 50) > 0.1) {
          camera.fov = 50;
          camera.updateProjectionMatrix();
        }
        cameraDroneGroup.visible = false;
        droneTrajLine.visible = false;
        droneAimRayLine.visible = false;
        const eyePos = liveActorPositionsRef.current[st.eyeModeActorId];
        controls.enabled = false;
        camera.position.set(eyePos.nodeCamX, eyePos.nodeCamY, eyePos.nodeCamZ);
        camera.lookAt(eyePos.nodeLookX, eyePos.nodeLookY, eyePos.nodeLookZ);
      } else if (st.cameraViewSource === 'drone_lens') {
        if (!outsideCamCache.saved) {
          outsideCamCache.pos.copy(camera.position);
          outsideCamCache.target.copy(controls.target);
          outsideCamCache.saved = true;
        }
        cameraDroneGroup.visible = false;
        droneTrajLine.visible = false;
        droneAimRayLine.visible = false;
        controls.enabled = false;
        camera.position.set(dX, dY, dZ);
        if (Math.abs(camera.fov - dFov) > 0.15) {
          camera.fov = dFov;
          camera.updateProjectionMatrix();
        }
        camera.lookAt(dLookX, dLookY, dLookZ);
      } else {
        if (outsideCamCache.saved) {
          camera.position.copy(outsideCamCache.pos);
          controls.target.copy(outsideCamCache.target);
          camera.fov = 48;
          camera.updateProjectionMatrix();
          outsideCamCache.saved = false;
        } else if (Math.abs(camera.fov - 48) > 0.1) {
          camera.fov = 48;
          camera.updateProjectionMatrix();
        }
        cameraDroneGroup.visible = st.showDroneInOutsideView && !hideCamGuides;
        droneTrajLine.visible = st.showDroneInOutsideView && !hideCamGuides;
        droneAimRayLine.visible = st.showDroneInOutsideView && !hideCamGuides;
        if (!controls.enabled) {
          controls.enabled = true;
        }
        if (st.cameraFollowMode === 'layer_center') {
          const focusLive = liveActorPositionsRef.current[st.selectedActorId];
          if (focusLive) {
            const tx = focusLive.x;
            const ty = focusLive.y + 0.15;
            const tz = focusLive.z;
            if (prevFollowActorId === st.selectedActorId && prevFollowPos) {
              const dx = tx - prevFollowPos.x;
              const dy = ty - prevFollowPos.y;
              const dz = tz - prevFollowPos.z;
              controls.target.x += dx;
              controls.target.y += dy;
              controls.target.z += dz;
              camera.position.x += dx;
              camera.position.y += dy;
              camera.position.z += dz;
            } else {
              controls.target.lerp(new THREE.Vector3(tx, ty, tz), 0.18);
            }
            prevFollowActorId = st.selectedActorId;
            prevFollowPos = { x: tx, y: ty, z: tz };
          }
        } else {
          prevFollowActorId = '';
          prevFollowPos = null;
        }
        controls.update();
      }

      renderer.render(scene, camera);
    };

    animFrameId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (!mountRef.current || !rendererRef.current || !cameraRef.current)
        return;
      const w = mountRef.current.clientWidth || 960;
      const h = mountRef.current.clientHeight || 600;
      if (w <= 0 || h <= 0) return;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h, false);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            handleResize();
          })
        : null;
    if (resizeObserver) {
      resizeObserver.observe(container);
    }

    return () => {
      cancelAnimationFrame(animFrameId);
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      disposeAndClearGroup(stageEnvironmentGroup);
      disposeAndClearGroup(backgroundQuadrantsGroup);
      disposeAndClearGroup(sunEnvironmentGroup);
      disposeAndClearGroup(projector4DGroup);
      disposeAndClearGroup(actorsGroup);
      disposeAndClearGroup(cameraDroneGroup);
      disposeAndClearGroup(binaryTensionGroup);
      droneTrajGeo.dispose();
      droneAimRayGeo.dispose();
      sharedRotorRingGeo.dispose();
      sharedUnitSphereGeo.dispose();
      sharedPointsMat.dispose();
      sharedWireNetMat.dispose();
      sharedVoxelBoxGeo.dispose();
      sharedVoxelBoxMat.dispose();
      sharedBoneLineMat.dispose();
      sharedSelRingMat.dispose();
      sharedSelRingGeo.dispose();
      sharedTrajLineMat.dispose();
      sharedShadowMat.dispose();
      sharedShadowGeo.dispose();
      planetTexCache.forEach((tex) => tex.dispose());
      planetTexCache.clear();
      labelTexCache.forEach((tex) => tex.dispose());
      labelTexCache.clear();
      backdropTexCache.forEach((tex) => tex.dispose());
      backdropTexCache.clear();
      nodeSpriteTex.dispose();
      controls.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, []);

  // Recalcular tamaño del lienzo inmediatamente al entrar/salir de Full Screen o Modo Grabar
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;
      if (w > 0 && h > 0) {
        cameraRef.current.aspect = w / h;
        cameraRef.current.updateProjectionMatrix();
        rendererRef.current.setSize(w, h, false);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [isFullScreen, isCleanRecordingMode, areEditorPanelsMinimized]);

  // Iniciar la Mesa de Trabajo directamente con el ejemplo Matrix
  const hasAutoLaunchedMatrixRef = useRef<boolean>(false);
  useEffect(() => {
    if (hasAutoLaunchedMatrixRef.current) return;
    hasAutoLaunchedMatrixRef.current = true;
    handleLaunchWorkingExample('ejemplo_matrix_bullet_time');
  }, []);

  // ─── ACCIONES DE CAPAS ESPACIALES, FONDOS Y EJEMPLOS BASE FUNCIONANDO ──────

  const handleUpdateSelectedActorKeyframe = (
    patch: Partial<SpatialKeyframePose>
  ) => {
    setActors((prev) =>
      prev.map((a) => {
        if (a.id !== selectedActorId) return a;
        const nextKfs = a.spatialKeyframes.map((kf, idx) =>
          idx === activeKeyframeIdx ? { ...kf, ...patch } : kf
        );
        return { ...a, spatialKeyframes: nextKfs };
      })
    );
  };

  const handleToggleActorStationVisibility = (actorId: string, kIdx: number) => {
    pushUndoSnapshot();
    setActors((prev) =>
      prev.map((a) => {
        if (a.id !== actorId) return a;
        const nextKfs = a.spatialKeyframes.map((kf, idx) =>
          idx === kIdx ? { ...kf, visible: kf.visible === false ? true : false } : kf
        );
        return { ...a, spatialKeyframes: nextKfs };
      })
    );
  };

  const handleDuplicateActorAsNextPosture = (actorId: string) => {
    const src = actors.find((a) => a.id === actorId);
    if (!src) return;
    pushUndoSnapshot();
    const newId = `actor_posture_${Date.now()}`;
    const splitIdx = activeKeyframeIdx > 0 ? activeKeyframeIdx : 4;
    const clone: Stage4DActor = {
      ...JSON.parse(JSON.stringify(src)),
      id: newId,
      name: `${src.name.replace(/\s*\(Postura.*\)$/, '')} (Postura K${splitIdx + 1}..K8)`,
      roleLabel: `Continuación de Postura desde Estación K${splitIdx + 1}`,
      spatialKeyframes: src.spatialKeyframes.map((kf, idx) => ({
        ...kf,
        visible: idx >= splitIdx,
      })),
    };
    setActors((prev) => [...prev, clone]);
    setSelectedActorId(newId);
    showTheaterNotice(
      `⧉ Postura clonada (${clone.name}). Activa desde K${splitIdx + 1}..K8; rótalas/muévelas o congélalas.`
    );
  };

  const handleAddNpcPostureToScene = (motionMode: NpcMotionMode, label: string) => {
    pushUndoSnapshot();
    const newId = `npc_${motionMode}_${Date.now()}`;
    const isAerial = motionMode === 'patada_aerea';
    const newActor: Stage4DActor = {
      id: newId,
      name: `${actors.length + 1}. ${label}`,
      roleLabel: isAerial
        ? 'NPC Patada Aérea Congelada · 9 Huesos'
        : `NPC Articulado (${motionMode}) · 9 Huesos`,
      kind: 'npc_articulado',
      accentHex: isAerial ? '#facc15' : '#22c55e',
      visible: true,
      showExoskeleton: true,
      internalPulsePlaying: !isAerial,
      internalPulseSpeed: 1.0,
      freezeInTime: isAerial,
      npcConfig: {
        presetId: 'humanoide_3d',
        tibiaLeftLen: 0.35,
        tibiaRightLen: 0.35,
        motionMode,
        assignedVerbs: [],
      },
      spatialKeyframes: Array.from({ length: 8 }, () => ({
        posX: isAerial ? 0.6 : 0.0,
        posY: isAerial ? 0.65 : -0.32,
        posZ: 0.0,
        rotX: 0,
        rotY: isAerial ? 42 : 0,
        rotZ: isAerial ? -10 : 0,
        scale: 1.45,
        visible: true,
        freezeTime: isAerial,
      })),
    };
    setActors((prev) => [...prev, newActor]);
    setSelectedActorId(newId);
    showTheaterNotice(`➕ ${label} agregado al escenario.`);
  };

  const handleAddQuickDroneActor = () => {
    pushUndoSnapshot();
    const newId = `dron_rapido_${Date.now()}`;
    const droneActor: Stage4DActor = {
      id: newId,
      name: `${actors.length + 1}. 🚁 Dron Cámara`,
      roleLabel: 'Dron Modelo con Visión Asignada (muévelo en F1..F8)',
      kind: 'dron_camara',
      accentHex: '#22d3ee',
      visible: true,
      showExoskeleton: false,
      internalPulsePlaying: true,
      internalPulseSpeed: 1.0,
      visionAssigned: true,
      visionNodeAnchor: 'head',
      visionYawOffsetDeg: 0,
      spatialKeyframes: Array.from({ length: 8 }, (_, k) => {
        const ang = (k / 7) * 0.8 - 0.4;
        return {
          posX: Number((Math.sin(ang) * 7.2).toFixed(2)),
          posY: 1.8,
          posZ: Number((Math.cos(ang) * 7.2).toFixed(2)),
          rotX: 0,
          rotY: Math.round(180 + (ang * 180) / Math.PI),
          rotZ: 0,
          scale: 1.35,
          visible: true,
        };
      }),
    };
    setActors((prev) => [...prev, droneActor]);
    setSelectedActorId(newId);
    showTheaterNotice(
      '🚁 Dron agregado como personaje con Visión Asignada. Muévelo o míralo desde Cámara.'
    );
  };

  const handleUpdateDroneKeyframe = (patch: Partial<DroneKeyframePose>) => {
    setDroneKeyframes((prev) =>
      prev.map((dk, idx) =>
        idx === activeKeyframeIdx ? { ...dk, ...patch } : dk
      )
    );
  };

  const handleCaptureOutsideViewToDroneK = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    pushUndoSnapshot();
    const pos = cameraRef.current.position;
    const tgt = controlsRef.current.target;
    handleUpdateDroneKeyframe({
      posX: Number(pos.x.toFixed(2)),
      posY: Number(pos.y.toFixed(2)),
      posZ: Number(pos.z.toFixed(2)),
      lookAtX: Number(tgt.x.toFixed(2)),
      lookAtY: Number(tgt.y.toFixed(2)),
      lookAtZ: Number(tgt.z.toFixed(2)),
      aimMode: 'manual_lookat',
    });
    showTheaterNotice(
      `📸 Posición del Dron fijada en K${activeKeyframeIdx + 1} desde tu cámara actual (${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(1)}).`
    );
  };

  const handleGenerateDroneBulletTimeOrbit = () => {
    pushUndoSnapshot();
    const radius = 8.4;
    const orbitFrames: DroneKeyframePose[] = Array.from({ length: 8 }, (_, k) => {
      const ang = -0.35 + (k / 7) * Math.PI * 1.15;
      return {
        posX: Number((Math.sin(ang) * radius).toFixed(2)),
        posY: Number((1.25 + Math.sin((k / 7) * Math.PI) * 1.35).toFixed(2)),
        posZ: Number((Math.cos(ang) * radius).toFixed(2)),
        aimMode: 'selected_layer',
        lookAtX: 0,
        lookAtY: 0.45,
        lookAtZ: 0,
        fovDeg: k >= 4 ? 42 : 50,
      };
    });
    setDroneKeyframes(orbitFrames);
    showTheaterNotice(
      '🌀 Órbita Bullet-Time 180° generada para el Dron (K1..K8 apuntando a la capa activa).'
    );
  };

  const handleAddPresetActorToScene = (
    kind: BuiltinStagePresetKind,
    label: string,
    accentHex: string
  ) => {
    const newId = `actor_${kind}_${Date.now()}`;
    const randZ = Number(((Math.random() - 0.5) * 2.8).toFixed(2));
    const newActor: Stage4DActor = {
      id: newId,
      name: `${actors.length + 1}. ${label}`,
      roleLabel: 'Capa Holográfica Agregada al Escenario',
      kind,
      accentHex,
      visible: true,
      showExoskeleton: false,
      internalPulsePlaying: isPlayingScene, // Respeta si la escena está en Pausa o Ejecutando Ejemplo
      internalPulseSpeed: 1.0,
      memoryOrbEffect: kind === 'utero_holografico' ? 'orb_maternal_womb' : 'none',
      memoryOrbIntensity: 1.0,
      spatialKeyframes: Array.from({ length: 8 }, (_, k) => {
        const ang = (k / 8) * Math.PI * 2;
        return {
          posX: Number((Math.cos(ang) * 1.8).toFixed(2)),
          posY:
            kind === 'arbol_profundidad'
              ? -0.68
              : Number((0.35 + Math.sin(ang) * 0.35).toFixed(2)),
          posZ: Number((randZ + Math.sin(ang) * 0.7).toFixed(2)),
          rotY: Math.round((ang * 180) / Math.PI),
          scale: 1.0,
        };
      }),
    };
    setActors((prev) => [...prev, newActor]);
    setSelectedActorId(newId);
  };

  const handleImportAllFromHoja04 = () => {
    const stored = getStoredStageActors();
    if (stored.length === 0 && savedHoloPresetsList.length === 0) {
      handleAddPresetActorToScene(
        'utero_holografico',
        'Útero Holográfico (Importado de 01. Holograma)',
        '#f43f5e'
      );
      return;
    }
    const importedLayers: Stage4DActor[] = stored.map((sa, idx) =>
      mapStoredActorToStage4DActor(sa, `imported_manual_${Date.now()}_${idx}`)
    );
    if (importedLayers.length > 0) {
      setActors((prev) => [...prev, ...importedLayers]);
      setSelectedActorId(importedLayers[0].id);
      showTheaterNotice(
        `📥 Sincronizados ${importedLayers.length} objetos reales (Hologramas / NPC) a la Mesa de Trabajo.`
      );
    }
  };

  const handleUploadSlotPhoto = (
    slotId: BackgroundQuadrantSlotId,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      const loader = new THREE.TextureLoader();
      loader.load(dataUrl, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        slotTextureRefs.current[slotId] = tex;
        setQuadrantSlots((prev) =>
          prev.map((s) =>
            s.id === slotId
              ? { ...s, style: 'custom_image', customImageSrc: dataUrl, enabled: true }
              : s
          )
        );
        setSlotTextureVersion((v) => v + 1);
      });
    };
    reader.readAsDataURL(file);
  };

  const handleUploadNewHologramLayerImage = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const newId = `actor_custom_img_${Date.now()}`;
    const newActor: Stage4DActor = {
      id: newId,
      name: `${actors.length + 1}. Capa Imagen 3D (${file.name.slice(0, 16)})`,
      roleLabel: 'Capa Holográfica Creada desde Imagen',
      kind: 'utero_holografico',
      accentHex: '#38bdf8',
      visible: true,
      showExoskeleton: false,
      internalPulsePlaying: isPlayingScene,
      internalPulseSpeed: 1.0,
      memoryOrbEffect: 'orb_maternal_womb',
      memoryOrbIntensity: 1.0,
      spatialKeyframes: Array.from({ length: 8 }, () => ({
        posX: 0,
        posY: 0.35,
        posZ: 0.4,
        rotY: 0,
        scale: 1.15,
      })),
    };
    setActors((prev) => [...prev, newActor]);
    setSelectedActorId(newId);
  };

  // ─── LANZADOR DE EJEMPLOS BASE FUNCIONANDO (ACTIVA PLAY Y COREOGRAFÍA) ─────
  const handleLaunchWorkingExample = (
    exampleId:
      | 'ejemplo_utero_cilindrico'
      | 'ejemplo_cruce_4d'
      | 'ejemplo_domo_360_ciclo_x'
      | 'ejemplo_cubo_vs_cilindro'
      | 'ejemplo_matrix_bullet_time'
      | 'ejemplo_chilena_gol'
      | 'ejemplo_sol_toroide_baricentro'
  ) => {
    if (exampleId === 'ejemplo_sol_toroide_baricentro') {
      // Proporciones astronómicas relativas (Tierra = 1.000, unidad 0.12u -> Sol 2.05u > Júpiter 1.345u):
      // Mercurio 0.383 | Venus 0.949 | Tierra 1.000 | Marte 0.532 | Júpiter 11.209 | Saturno 9.449 | Urano 4.007 | Neptuno 3.883
      // Sol a altura fija Y = 3.20u; Júpiter sube y baja como una onda senoidal (3.20 ± 2.15u), inclinando los planos orbitales
      // y provocando precesión angular en X/Y/Z de los ejes planetarios (ningún planeta queda rígido en eje Y).
      const BASE_SYSTEM_Y = 3.2;
      const buildCircularKfs = (
        cx: number,
        cz: number,
        r: number,
        startDeg: number,
        revPerCycle: number,
        scale = 1.0,
        baseY = BASE_SYSTEM_Y,
        oscAmp = 0,
        oscPhaseDeg = 0
      ): SpatialKeyframePose[] =>
        Array.from({ length: 8 }, (_, k) => {
          const cycleRad = ((k / 8) * 360 * revPerCycle * Math.PI) / 180;
          const ang = (startDeg * Math.PI) / 180 + cycleRad;
          const oy =
            baseY +
            (oscAmp !== 0 ? Math.sin(cycleRad + (oscPhaseDeg * Math.PI) / 180) * oscAmp : 0);
          return {
            posX: Number((cx + Math.cos(ang) * r).toFixed(2)),
            posY: Number(oy.toFixed(2)),
            posZ: Number((cz + Math.sin(ang) * r).toFixed(2)),
            rotX: 0,
            rotY: 0,
            rotZ: 0,
            scale,
            visible: true,
          };
        });

      const solarTheoryActors: Stage4DActor[] = [
        {
          id: 'sol_toroide_binario_01',
          name: '☀️⚫ Sol Toroide (2.05u · Altura Fija + 1-Vóxel)',
          roleLabel: 'Altura fija Y=3.20u · Sol (2.05u > Júpiter 1.35u) + 1-Vóxel Inicial (0,0,0) · +X Luz sigue a Tierra mientras -X Vórtice rota',
          kind: 'sol_toroide_binario',
          accentHex: '#facc15',
          visible: true,
          showExoskeleton: false,
          internalPulsePlaying: true,
          internalPulseSpeed: 1.0,
          holoVisualStyle: 'solid_voxel_tex',
          orbitalMotion: {
            orbitCenterX: 0,
            orbitCenterZ: 0,
            orbitRadius: 1.65,
            startAngleDeg: 180,
            revolutionsPerCycle: 3,
            baseOrbitY: BASE_SYSTEM_Y,
            verticalOscAmp: 0,
            verticalOscPhaseDeg: 0,
            lockFacingActorId: 'planeta_tierra_holo',
          },
          visionAssigned: true,
          visionNodeAnchor: 'center',
          spatialKeyframes: buildCircularKfs(0, 0, 1.65, 180, 3, 1.0, BASE_SYSTEM_Y),
        },
        {
          id: 'planeta_mercurio_holo',
          name: '⚪ Mercurio (0.38×)',
          roleLabel: 'Órbita R=4.50u (8 vueltas/ciclo) con inclinación y precesión de eje (±12°) inducida por Júpiter',
          kind: 'planeta_holo_mercurio',
          accentHex: '#cbd5e1',
          visible: true,
          showExoskeleton: false,
          internalPulsePlaying: true,
          internalPulseSpeed: 1.5,
          holoVisualStyle: 'solid_voxel_tex',
          orbitalMotion: {
            orbitCenterX: 0,
            orbitCenterZ: 0,
            orbitAroundActorId: 'sol_toroide_binario_01',
            orbitRadius: 4.50,
            startAngleDeg: 180,
            revolutionsPerCycle: 8,
            baseOrbitY: BASE_SYSTEM_Y,
            orbitalPlaneTiltGain: 0.06,
            dynamicAxisPrecessionDeg: 12,
            selfSpinRevPerCycle: 2,
            jupiterPerturbationGain: 72.0,
          },
          spatialKeyframes: buildCircularKfs(-1.65, 0, 4.50, 180, 8, 1.0, BASE_SYSTEM_Y),
        },
        {
          id: 'planeta_venus_holo',
          name: '🟡 Venus (0.95× ⟲ Retrógrado)',
          roleLabel: 'Órbita R=5.65u (6 vueltas/ciclo · CONTRARROTACIÓN 177.4°) con precesión angular (±16°) y alabeo orbital',
          kind: 'planeta_holo_venus',
          accentHex: '#fbbf24',
          visible: true,
          showExoskeleton: false,
          internalPulsePlaying: true,
          internalPulseSpeed: 1.35,
          holoVisualStyle: 'solid_voxel_tex',
          orbitalMotion: {
            orbitCenterX: 0,
            orbitCenterZ: 0,
            orbitAroundActorId: 'sol_toroide_binario_01',
            orbitRadius: 5.65,
            startAngleDeg: 90,
            revolutionsPerCycle: 6,
            baseOrbitY: BASE_SYSTEM_Y,
            orbitalPlaneTiltGain: 0.08,
            dynamicAxisPrecessionDeg: 16,
            selfSpinRevPerCycle: -6,
            jupiterPerturbationGain: 72.0,
          },
          spatialKeyframes: buildCircularKfs(-1.65, 0, 5.65, 90, 6, 1.0, BASE_SYSTEM_Y),
        },
        {
          id: 'planeta_tierra_holo',
          name: '🌍 Tierra (1.00×)',
          roleLabel: 'Órbita R=6.90u (5 vueltas/ciclo): inclinación orbital + precesión axial (±23.4°) acopladas a la onda senoidal de Júpiter',
          kind: 'planeta_holo_tierra',
          accentHex: '#38bdf8',
          visible: true,
          showExoskeleton: false,
          internalPulsePlaying: true,
          internalPulseSpeed: 1.2,
          holoVisualStyle: 'solid_voxel_tex',
          orbitalMotion: {
            orbitCenterX: 0,
            orbitCenterZ: 0,
            orbitAroundActorId: 'sol_toroide_binario_01',
            orbitRadius: 6.90,
            startAngleDeg: 0,
            revolutionsPerCycle: 5,
            baseOrbitY: BASE_SYSTEM_Y,
            orbitalPlaneTiltGain: 0.11,
            dynamicAxisPrecessionDeg: 23.4,
            selfSpinRevPerCycle: 6,
            jupiterPerturbationGain: 72.0,
          },
          visionAssigned: true,
          visionNodeAnchor: 'center',
          spatialKeyframes: buildCircularKfs(-1.65, 0, 6.90, 0, 5, 1.0, BASE_SYSTEM_Y),
        },
        {
          id: 'planeta_marte_holo',
          name: '🔴 Marte (0.53×)',
          roleLabel: 'Órbita R=8.40u (4 vueltas/ciclo): plano inclinado + precesión de eje (±25.2°) modulados por Júpiter',
          kind: 'planeta_holo_marte',
          accentHex: '#f87171',
          visible: true,
          showExoskeleton: false,
          internalPulsePlaying: true,
          internalPulseSpeed: 1.1,
          holoVisualStyle: 'solid_voxel_tex',
          orbitalMotion: {
            orbitCenterX: 0,
            orbitCenterZ: 0,
            orbitAroundActorId: 'sol_toroide_binario_01',
            orbitRadius: 8.40,
            startAngleDeg: 225,
            revolutionsPerCycle: 4,
            baseOrbitY: BASE_SYSTEM_Y,
            orbitalPlaneTiltGain: 0.14,
            dynamicAxisPrecessionDeg: 25.2,
            selfSpinRevPerCycle: 5,
            jupiterPerturbationGain: 72.0,
          },
          spatialKeyframes: buildCircularKfs(-1.65, 0, 8.40, 225, 4, 1.0, BASE_SYSTEM_Y),
        },
        {
          id: 'planeta_jupiter_baricentro',
          name: '🟠 Júpiter (11.21× · Onda Senoidal Y)',
          roleLabel: 'Sube y baja en onda senoidal (3.20 ± 2.15u, R=15.20u) inclinando órbitas y ángulos de rotación de los planetas',
          kind: 'planeta_holo_jupiter',
          accentHex: '#fb923c',
          visible: true,
          showExoskeleton: false,
          internalPulsePlaying: true,
          internalPulseSpeed: 1.0,
          holoVisualStyle: 'solid_voxel_tex',
          orbitalMotion: {
            orbitCenterX: 0,
            orbitCenterZ: 0,
            orbitRadius: 15.20,
            startAngleDeg: 0,
            revolutionsPerCycle: 3,
            baseOrbitY: BASE_SYSTEM_Y,
            verticalOscAmp: 2.15,
            verticalOscPhaseDeg: 0,
            dynamicAxisPrecessionDeg: 14,
            selfSpinRevPerCycle: 8,
          },
          visionAssigned: true,
          visionNodeAnchor: 'center',
          spatialKeyframes: buildCircularKfs(0, 0, 15.20, 0, 3, 1.0, BASE_SYSTEM_Y, 2.15, 0),
        },
        {
          id: 'planeta_saturno_holo',
          name: '🪐 Saturno (9.45×)',
          roleLabel: 'Órbita R=21.40u (2 vueltas/ciclo): inclinación orbital + precesión de anillos y eje (±26.7°) acoplados a Júpiter',
          kind: 'planeta_holo_saturno',
          accentHex: '#fde047',
          visible: true,
          showExoskeleton: false,
          internalPulsePlaying: true,
          internalPulseSpeed: 0.9,
          holoVisualStyle: 'solid_voxel_tex',
          orbitalMotion: {
            orbitCenterX: 0,
            orbitCenterZ: 0,
            orbitRadius: 21.40,
            startAngleDeg: 55,
            revolutionsPerCycle: 2,
            baseOrbitY: BASE_SYSTEM_Y,
            orbitalPlaneTiltGain: 0.06,
            dynamicAxisPrecessionDeg: 26.7,
            selfSpinRevPerCycle: 6,
            jupiterPerturbationGain: 72.0,
          },
          spatialKeyframes: buildCircularKfs(0, 0, 21.40, 55, 2, 1.0, BASE_SYSTEM_Y),
        },
        {
          id: 'planeta_urano_holo',
          name: '🔵 Urano (4.01× · Eje 97.8°)',
          roleLabel: 'Órbita R=26.60u (1 vuelta/ciclo · inclinación lateral + precesión ±18°) perturbada por la onda de Júpiter',
          kind: 'planeta_holo_urano',
          accentHex: '#22d3ee',
          visible: true,
          showExoskeleton: false,
          internalPulsePlaying: true,
          internalPulseSpeed: 0.85,
          holoVisualStyle: 'solid_voxel_tex',
          orbitalMotion: {
            orbitCenterX: 0,
            orbitCenterZ: 0,
            orbitRadius: 26.60,
            startAngleDeg: 250,
            revolutionsPerCycle: 1,
            baseOrbitY: BASE_SYSTEM_Y,
            orbitalPlaneTiltGain: 0.04,
            dynamicAxisPrecessionDeg: 18,
            selfSpinRevPerCycle: 4,
            jupiterPerturbationGain: 72.0,
          },
          spatialKeyframes: buildCircularKfs(0, 0, 26.60, 250, 1, 1.0, BASE_SYSTEM_Y),
        },
        {
          id: 'planeta_neptuno_holo',
          name: '🌊 Neptuno (3.88×)',
          roleLabel: 'Órbita exterior R=30.20u (1 vuelta/ciclo) con cabeceo axial (±28.3°) y alabeo orbital',
          kind: 'planeta_holo_neptuno',
          accentHex: '#60a5fa',
          visible: true,
          showExoskeleton: false,
          internalPulsePlaying: true,
          internalPulseSpeed: 0.8,
          holoVisualStyle: 'solid_voxel_tex',
          orbitalMotion: {
            orbitCenterX: 0,
            orbitCenterZ: 0,
            orbitRadius: 30.20,
            startAngleDeg: 70,
            revolutionsPerCycle: 1,
            baseOrbitY: BASE_SYSTEM_Y,
            orbitalPlaneTiltGain: 0.03,
            dynamicAxisPrecessionDeg: 28.3,
            selfSpinRevPerCycle: 4,
            jupiterPerturbationGain: 72.0,
          },
          spatialKeyframes: buildCircularKfs(0, 0, 30.20, 70, 1, 1.0, BASE_SYSTEM_Y),
        },
        {
          id: 'ondas_doppler_sol',
          name: '〰️ Ondas Doppler Sol',
          roleLabel: 'Comprime frente azul y estira estela roja acompañando al Sol a altura fija Y=3.20u',
          kind: 'ondulado_doppler',
          accentHex: '#22d3ee',
          visible: true,
          showExoskeleton: false,
          internalPulsePlaying: true,
          internalPulseSpeed: 1.25,
          holoVisualStyle: 'holo_wire_net',
          orbitalMotion: {
            orbitCenterX: 0,
            orbitCenterZ: 0,
            orbitRadius: 1.65,
            startAngleDeg: 180,
            revolutionsPerCycle: 3,
            baseOrbitY: BASE_SYSTEM_Y,
            followTangentFromActorId: 'sol_toroide_binario_01',
          },
          spatialKeyframes: buildCircularKfs(0, 0, 1.65, 180, 3, 1.0, BASE_SYSTEM_Y),
        },
      ];
      setActors(solarTheoryActors);
      setSelectedActorId('sol_toroide_binario_01');
      setShowActorLabels(true);
      setEyeModeActorId(null);
      setDroneKeyframes([
        { posX: -7.5, posY: 5.4, posZ: 7.2, aimMode: 'manual_lookat', lookAtX: -1.65, lookAtY: BASE_SYSTEM_Y, lookAtZ: 0.0, fovDeg: 50 },
        { posX: -6.4, posY: 6.2, posZ: -6.8, aimMode: 'manual_lookat', lookAtX: -1.4, lookAtY: BASE_SYSTEM_Y, lookAtZ: 0.0, fovDeg: 52 },
        { posX: 0.0, posY: 16.5, posZ: 28.0, aimMode: 'manual_lookat', lookAtX: 0.0, lookAtY: BASE_SYSTEM_Y, lookAtZ: 0.0, fovDeg: 52 },
        { posX: 11.5, posY: 22.0, posZ: 36.0, aimMode: 'manual_lookat', lookAtX: 0.0, lookAtY: BASE_SYSTEM_Y, lookAtZ: 0.0, fovDeg: 54 },
        { posX: 0.0, posY: 25.0, posZ: 40.0, aimMode: 'manual_lookat', lookAtX: 0.0, lookAtY: BASE_SYSTEM_Y, lookAtZ: 0.0, fovDeg: 54 },
        { posX: -12.0, posY: 21.0, posZ: 35.0, aimMode: 'manual_lookat', lookAtX: 0.0, lookAtY: BASE_SYSTEM_Y, lookAtZ: 0.0, fovDeg: 54 },
        { posX: -7.0, posY: 16.0, posZ: 27.0, aimMode: 'manual_lookat', lookAtX: 0.0, lookAtY: BASE_SYSTEM_Y, lookAtZ: 0.0, fovDeg: 52 },
        { posX: -7.2, posY: 7.5, posZ: 10.5, aimMode: 'manual_lookat', lookAtX: -1.5, lookAtY: BASE_SYSTEM_Y, lookAtZ: 0.0, fovDeg: 50 },
      ]);
      setCameraViewSource('drone_lens');
      setShowDroneInOutsideView(true);
      setProjectionGeometryMode('cylindrical_quadrant');
      setCylinderRadius(34.0);
      setCylinderHeight(16.0);
      setQuadrantArcApertureDeg(88);
      setRotateBackgroundsInCycleX(true);
      setBackgroundCycleMultiplierX(1);
      setShowInwardPerspectiveRays(false);
      setMapScaleFactor(3);
      setQuadrantSlots((prev) =>
        prev.map((s) => ({
          ...s,
          enabled: true,
          style: 'abyssal_nebula',
          opacity: 0.85,
        }))
      );
      setFloorHoloPreset('cristal_cuantico');
      setFloorHoloReliefAmp(0.10);
      setSunLayer((prev) => ({
        ...prev,
        enabled: true,
        intensity: 1.5,
        showSolarOrbAndRays: false,
      }));
      setSlowMoDivision(8);
      setMicroStep(0);
      setActiveKeyframeIdx(0);
      setCameraFollowMode('spatial_free');
      setActiveExampleTitle(
        '▶ SISTEMA SOLAR 3D: Sol (2.05u + 1-Vóxel) & Contrapeso Júpiter (1.35u) en Órbitas Circulares'
      );
      if (cameraRef.current && controlsRef.current) {
        controlsRef.current.target.set(0, BASE_SYSTEM_Y, 0);
        cameraRef.current.position.set(0, 21.0, 32.0);
        controlsRef.current.update();
      }
      setIsPlayingScene(true);
      return;
    }
    if (exampleId === 'ejemplo_chilena_gol') {
      const chilenaActors: Stage4DActor[] = [
        {
          id: 'npc_chilena_striker',
          name: '⚽ 1. Delantero (Chilena)',
          roleLabel: 'Salta de espaldas, golpea el balón en F4 y anota GOL',
          kind: 'npc_articulado',
          accentHex: '#facc15',
          visible: true,
          showExoskeleton: true,
          internalPulsePlaying: true,
          internalPulseSpeed: 1.0,
          freezeInTime: false,
          visionAssigned: true,
          visionNodeAnchor: 'head',
          visionYawOffsetDeg: 180,
          npcConfig: {
            presetId: 'humanoide_3d',
            tibiaLeftLen: 0.35,
            tibiaRightLen: 0.35,
            motionMode: 'chilena_gol',
            assignedVerbs: [],
          },
          spatialKeyframes: [
            { posX: -0.4, posY: -0.25, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
            { posX: -0.2, posY: 0.25, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
            { posX: -0.1, posY: 0.85, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
            { posX: 0.0, posY: 1.15, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
            { posX: 0.1, posY: 0.85, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
            { posX: 0.2, posY: 0.15, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
            { posX: 0.2, posY: -0.28, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
            { posX: 0.2, posY: -0.28, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
          ],
        },
        {
          id: 'npc_arquero_gol',
          name: '🧤 2. Arquero (Estirada)',
          roleLabel: 'Se lanza hacia la escuadra intentando atajar el remate',
          kind: 'npc_articulado',
          accentHex: '#38bdf8',
          visible: true,
          showExoskeleton: true,
          internalPulsePlaying: true,
          internalPulseSpeed: 1.0,
          freezeInTime: false,
          visionAssigned: true,
          visionNodeAnchor: 'head',
          visionYawOffsetDeg: 0,
          npcConfig: {
            presetId: 'humanoide_3d',
            tibiaLeftLen: 0.35,
            tibiaRightLen: 0.35,
            motionMode: 'arquero_estirada',
            assignedVerbs: [],
          },
          spatialKeyframes: [
            { posX: 5.2, posY: -0.3, posZ: 0.25, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
            { posX: 5.2, posY: -0.3, posZ: 0.25, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
            { posX: 5.2, posY: -0.22, posZ: 0.1, rotX: -8, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
            { posX: 5.25, posY: 0.22, posZ: -0.25, rotX: -28, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
            { posX: 5.3, posY: 0.78, posZ: -0.75, rotX: -56, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
            { posX: 5.32, posY: 0.96, posZ: -1.05, rotX: -72, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
            { posX: 5.35, posY: 0.45, posZ: -1.35, rotX: -78, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
            { posX: 5.35, posY: -0.15, posZ: -1.45, rotX: -82, rotY: -90, rotZ: 0, scale: 1.45, visible: true },
          ],
        },
        {
          id: 'balon_futbol_1',
          name: '⚽ 3. Balón (Impacto en F4 → GOL F7)',
          roleLabel: 'Cruza al aire, recibe la chilena en F4 y entra al arco',
          kind: 'balon_futbol',
          accentHex: '#ffffff',
          visible: true,
          showExoskeleton: false,
          internalPulsePlaying: true,
          internalPulseSpeed: 1.5,
          visionAssigned: true,
          visionNodeAnchor: 'center',
          spatialKeyframes: [
            { posX: -5.2, posY: 2.3, posZ: 0.2, rotX: 0, rotY: 0, rotZ: 0, scale: 1.25, visible: true },
            { posX: -3.0, posY: 2.15, posZ: 0.1, rotX: 0, rotY: 0, rotZ: 0, scale: 1.25, visible: true },
            { posX: -0.9, posY: 1.78, posZ: 0.0, rotX: 0, rotY: 0, rotZ: 0, scale: 1.25, visible: true },
            { posX: 0.85, posY: 1.45, posZ: 0.0, rotX: 0, rotY: 0, rotZ: 0, scale: 1.25, visible: true },
            { posX: 2.9, posY: 1.62, posZ: -0.55, rotX: 0, rotY: 0, rotZ: 0, scale: 1.25, visible: true },
            { posX: 4.9, posY: 1.68, posZ: -1.15, rotX: 0, rotY: 0, rotZ: 0, scale: 1.25, visible: true },
            { posX: 6.3, posY: 1.55, posZ: -1.35, rotX: 0, rotY: 0, rotZ: 0, scale: 1.25, visible: true },
            { posX: 6.9, posY: 0.75, posZ: -1.35, rotX: 0, rotY: 0, rotZ: 0, scale: 1.25, visible: true },
          ],
        },
        {
          id: 'arco_futbol_gol',
          name: '🥅 4. Portería / Arco (Fijo)',
          roleLabel: 'Arco con postes y red en +X',
          kind: 'arco_futbol',
          accentHex: '#22d3ee',
          visible: true,
          showExoskeleton: false,
          internalPulsePlaying: false,
          internalPulseSpeed: 1.0,
          spatialKeyframes: Array.from({ length: 8 }, () => ({
            posX: 5.6,
            posY: -0.35,
            posZ: 0.0,
            rotX: 0,
            rotY: 0,
            rotZ: 0,
            scale: 1.25,
            visible: true,
          })),
        },
      ];
      setActors(chilenaActors);
      setSelectedActorId('npc_chilena_striker');
      setEyeModeActorId(null);
      setDroneKeyframes([
        { posX: -2.2, posY: 1.9, posZ: 8.8, aimMode: 'manual_lookat', lookAtX: -0.2, lookAtY: 1.1, lookAtZ: 0, fovDeg: 50 },
        { posX: 0.5, posY: 2.1, posZ: 8.2, aimMode: 'manual_lookat', lookAtX: 0.0, lookAtY: 1.1, lookAtZ: 0, fovDeg: 48 },
        { posX: 3.4, posY: 2.2, posZ: 6.8, aimMode: 'manual_lookat', lookAtX: 0.5, lookAtY: 1.2, lookAtZ: 0, fovDeg: 46 },
        { posX: 4.8, posY: 2.0, posZ: 5.5, aimMode: 'manual_lookat', lookAtX: 1.2, lookAtY: 1.3, lookAtZ: -0.2, fovDeg: 44 },
        { posX: 2.2, posY: 2.1, posZ: 7.4, aimMode: 'manual_lookat', lookAtX: 3.8, lookAtY: 1.1, lookAtZ: -0.6, fovDeg: 46 },
        { posX: 0.6, posY: 1.9, posZ: 7.6, aimMode: 'manual_lookat', lookAtX: 5.2, lookAtY: 1.1, lookAtZ: -0.9, fovDeg: 46 },
        { posX: 9.8, posY: 2.2, posZ: -4.6, aimMode: 'manual_lookat', lookAtX: 5.4, lookAtY: 1.0, lookAtZ: -0.8, fovDeg: 46 },
        { posX: 9.2, posY: 2.5, posZ: 4.2, aimMode: 'manual_lookat', lookAtX: 5.4, lookAtY: 0.8, lookAtZ: -0.8, fovDeg: 48 },
      ]);
      setCameraViewSource('drone_lens');
      setShowDroneInOutsideView(true);
      setProjectionGeometryMode('cylindrical_quadrant');
      setCylinderRadius(18.0);
      setCylinderHeight(11.5);
      setQuadrantArcApertureDeg(88);
      setRotateBackgroundsInCycleX(true);
      setBackgroundCycleMultiplierX(1);
      setShowInwardPerspectiveRays(false);
      setQuadrantSlots((prev) =>
        prev.map((s) => ({
          ...s,
          enabled: true,
          style: 'fractal_forest',
          opacity: 0.78,
        }))
      );
      setFloorHoloPreset('cristal_cuantico');
      setFloorHoloReliefAmp(0.18);
      setSlowMoDivision(8);
      setMicroStep(0);
      setActiveKeyframeIdx(0);
      setCameraFollowMode('spatial_free');
      setActiveExampleTitle(
        '▶ GOL DE CHILENA: Remate F4 → Estirada Arquero F5..F6 → GOL F7'
      );
      if (cameraRef.current && controlsRef.current) {
        controlsRef.current.target.set(2.5, 0.7, 0);
        cameraRef.current.position.set(1.5, 2.8, 12.8);
        controlsRef.current.update();
      }
      setIsPlayingScene(true);
      return;
    }
    if (exampleId === 'ejemplo_matrix_bullet_time') {
      const matrixActors: Stage4DActor[] = [
        {
          id: 'npc_matrix_neo',
          name: '🕶️ 1. Neo Esquiva Bala (F1..F4)',
          roleLabel: 'Mira hacia la bala (-X), se arquea al pasar y se prepara para saltar',
          kind: 'npc_articulado',
          accentHex: '#22c55e',
          visible: true,
          showExoskeleton: true,
          internalPulsePlaying: true,
          internalPulseSpeed: 2.0,
          freezeInTime: false,
          memoryOrbEffect: 'none',
          npcConfig: {
            presetId: 'humanoide_3d',
            tibiaLeftLen: 0.35,
            tibiaRightLen: 0.35,
            motionMode: 'esquivar_matrix',
            assignedVerbs: ['ESQUIVAR_MATRIX'],
          },
          spatialKeyframes: [
            { posX: 1.6, posY: -0.32, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true, freezeTime: false },
            { posX: 1.6, posY: -0.32, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true, freezeTime: false },
            { posX: 1.6, posY: -0.32, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true, freezeTime: false },
            { posX: 1.5, posY: -0.28, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true, freezeTime: false },
            { posX: 1.4, posY: 0.05, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: false, freezeTime: false },
            { posX: 1.4, posY: 0.05, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: false, freezeTime: false },
            { posX: 1.4, posY: 0.05, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: false, freezeTime: false },
            { posX: 1.4, posY: 0.05, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: false, freezeTime: false },
          ],
        },
        {
          id: 'npc_matrix_patada',
          name: '🥋 2. Neo Salto y Patada (F5..F8)',
          roleLabel: 'Despega desde F4 y choca en el aire contra el Rival',
          kind: 'npc_articulado',
          accentHex: '#facc15',
          visible: true,
          showExoskeleton: true,
          internalPulsePlaying: false,
          internalPulseSpeed: 1.0,
          freezeInTime: true,
          memoryOrbEffect: 'none',
          npcConfig: {
            presetId: 'humanoide_3d',
            tibiaLeftLen: 0.35,
            tibiaRightLen: 0.35,
            motionMode: 'patada_aerea',
            assignedVerbs: [],
          },
          spatialKeyframes: [
            { posX: 1.4, posY: 0.05, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: false, freezeTime: true },
            { posX: 1.4, posY: 0.05, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: false, freezeTime: true },
            { posX: 1.4, posY: 0.05, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: false, freezeTime: true },
            { posX: 1.4, posY: 0.05, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: false, freezeTime: true },
            { posX: 1.4, posY: 0.05, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.45, visible: true, freezeTime: true },
            { posX: 0.95, posY: 0.62, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.46, visible: true, freezeTime: true },
            { posX: 0.58, posY: 0.92, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.48, visible: true, freezeTime: true },
            { posX: 0.52, posY: 0.95, posZ: 0.0, rotX: 0, rotY: -90, rotZ: 0, scale: 1.48, visible: true, freezeTime: true },
          ],
        },
        {
          id: 'holo_agente_tirador',
          name: '🔫 3. Rival Dispara y Avanza (F1..F4)',
          roleLabel: 'Dispara hacia Neo (+X) en F1..F2 y corre al centro en F3..F4',
          kind: 'npc_articulado',
          accentHex: '#34d399',
          visible: true,
          showExoskeleton: true,
          internalPulsePlaying: true,
          internalPulseSpeed: 2.0,
          freezeInTime: false,
          memoryOrbEffect: 'none',
          npcConfig: {
            presetId: 'humanoide_3d',
            tibiaLeftLen: 0.35,
            tibiaRightLen: 0.35,
            motionMode: 'normal_caminar',
            assignedVerbs: [],
          },
          spatialKeyframes: [
            { posX: -7.2, posY: -0.32, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.45, visible: true, freezeTime: true },
            { posX: -7.0, posY: -0.32, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.45, visible: true, freezeTime: true },
            { posX: -5.1, posY: -0.32, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.45, visible: true, freezeTime: false },
            { posX: -3.1, posY: -0.25, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.45, visible: true, freezeTime: false },
            { posX: -2.5, posY: 0.05, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.45, visible: false, freezeTime: false },
            { posX: -2.5, posY: 0.05, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.45, visible: false, freezeTime: false },
            { posX: -2.5, posY: 0.05, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.45, visible: false, freezeTime: false },
            { posX: -2.5, posY: 0.05, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.45, visible: false, freezeTime: false },
          ],
        },
        {
          id: 'holo_rival_patada',
          name: '🥊 4. Rival Salto y Patada (F5..F8)',
          roleLabel: 'Salta desde F4 e intenta golpear a Neo en el aire en F7..F8',
          kind: 'npc_articulado',
          accentHex: '#38bdf8',
          visible: true,
          showExoskeleton: true,
          internalPulsePlaying: false,
          internalPulseSpeed: 1.0,
          freezeInTime: true,
          memoryOrbEffect: 'none',
          npcConfig: {
            presetId: 'humanoide_3d',
            tibiaLeftLen: 0.35,
            tibiaRightLen: 0.35,
            motionMode: 'patada_aerea',
            assignedVerbs: [],
          },
          spatialKeyframes: [
            { posX: -2.5, posY: 0.05, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.45, visible: false, freezeTime: true },
            { posX: -2.5, posY: 0.05, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.45, visible: false, freezeTime: true },
            { posX: -2.5, posY: 0.05, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.45, visible: false, freezeTime: true },
            { posX: -2.5, posY: 0.05, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.45, visible: false, freezeTime: true },
            { posX: -2.5, posY: 0.05, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.45, visible: true, freezeTime: true },
            { posX: -1.45, posY: 0.60, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.46, visible: true, freezeTime: true },
            { posX: -0.62, posY: 0.90, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.48, visible: true, freezeTime: true },
            { posX: -0.56, posY: 0.93, posZ: 0.0, rotX: 0, rotY: 90, rotZ: 0, scale: 1.48, visible: true, freezeTime: true },
          ],
        },
        {
          id: 'bala_matrix_bullet_1',
          name: '💥 5. Bala Matrix (F1..F5)',
          roleLabel: 'Cruza sobre Neo en F3 justo cuando se arquea hacia atrás',
          kind: 'proyectil_matrix',
          accentHex: '#4ade80',
          visible: true,
          showExoskeleton: false,
          internalPulsePlaying: true,
          internalPulseSpeed: 2.0,
          memoryOrbEffect: 'none',
          spatialKeyframes: [
            { posX: -6.4, posY: 0.62, posZ: 0.0, rotX: 0, rotY: 0, rotZ: 0, scale: 1.35, visible: true },
            { posX: -2.4, posY: 0.62, posZ: 0.0, rotX: 0, rotY: 0, rotZ: 0, scale: 1.35, visible: true },
            { posX: 1.6, posY: 0.62, posZ: 0.0, rotX: 0, rotY: 0, rotZ: 0, scale: 1.35, visible: true },
            { posX: 6.0, posY: 0.64, posZ: 0.0, rotX: 0, rotY: 0, rotZ: 0, scale: 1.35, visible: true },
            { posX: 10.2, posY: 0.66, posZ: 0.0, rotX: 0, rotY: 0, rotZ: 0, scale: 1.35, visible: true },
            { posX: 12.0, posY: 0.66, posZ: 0.0, rotX: 0, rotY: 0, rotZ: 0, scale: 1.35, visible: false },
            { posX: 12.0, posY: 0.66, posZ: 0.0, rotX: 0, rotY: 0, rotZ: 0, scale: 1.35, visible: false },
            { posX: 12.0, posY: 0.66, posZ: 0.0, rotX: 0, rotY: 0, rotZ: 0, scale: 1.35, visible: false },
          ],
        },
      ];
      setActors(matrixActors);
      setSelectedActorId('npc_matrix_patada');
      setDroneKeyframes([
        { posX: -2.4, posY: 1.35, posZ: 9.6, aimMode: 'manual_lookat', lookAtX: -2.2, lookAtY: 0.25, lookAtZ: 0, fovDeg: 50 },
        { posX: -0.4, posY: 1.35, posZ: 9.2, aimMode: 'manual_lookat', lookAtX: -0.5, lookAtY: 0.28, lookAtZ: 0, fovDeg: 48 },
        { posX: 1.6, posY: 1.25, posZ: 7.8, aimMode: 'manual_lookat', lookAtX: 1.4, lookAtY: 0.35, lookAtZ: 0, fovDeg: 46 },
        { posX: 4.5, posY: 1.45, posZ: 6.2, aimMode: 'manual_lookat', lookAtX: 0.0, lookAtY: 0.45, lookAtZ: 0, fovDeg: 46 },
        { posX: 6.4, posY: 1.75, posZ: 2.2, aimMode: 'manual_lookat', lookAtX: 0.0, lookAtY: 0.72, lookAtZ: 0, fovDeg: 44 },
        { posX: 5.4, posY: 1.85, posZ: -4.8, aimMode: 'manual_lookat', lookAtX: 0.0, lookAtY: 0.85, lookAtZ: 0, fovDeg: 42 },
        { posX: -2.2, posY: 1.65, posZ: -6.8, aimMode: 'manual_lookat', lookAtX: 0.0, lookAtY: 0.88, lookAtZ: 0, fovDeg: 42 },
        { posX: -5.8, posY: 1.45, posZ: 4.8, aimMode: 'manual_lookat', lookAtX: 0.0, lookAtY: 0.88, lookAtZ: 0, fovDeg: 46 },
      ]);
      setCameraViewSource('drone_lens');
      setShowDroneInOutsideView(true);
      setProjectionGeometryMode('cylindrical_quadrant');
      setCylinderRadius(18.0);
      setCylinderHeight(11.5);
      setQuadrantArcApertureDeg(88);
      setRotateBackgroundsInCycleX(true);
      setBackgroundCycleMultiplierX(1);
      setShowInwardPerspectiveRays(false);
      setQuadrantSlots((prev) =>
        prev.map((s) => ({
          ...s,
          enabled: true,
          style: 'matrix_code',
          opacity: 0.86,
        }))
      );
      setFloorHoloPreset('cristal_cuantico');
      setFloorHoloReliefAmp(0.24);
      setSunLayer({
        enabled: true,
        syncMode: 'cycle_synced',
        cycleMultiplierX: 1,
        manualAzimuthDeg: 35,
        manualElevationDeg: 55,
        intensity: 1.45,
        colorPreset: 'calypso_cyan',
        showSolarOrbAndRays: false,
        castFloorShadows: true,
      });
      setSlowMoDivision(8);
      setMicroStep(0);
      setActiveKeyframeIdx(0);
      setCameraFollowMode('spatial_free');
      setActiveExampleTitle(
        '▶ SECUENCIA MATRIX: Disparo → Esquiva F1..F4 → Salto y Choque Aéreo F5..F8'
      );
      if (cameraRef.current && controlsRef.current) {
        controlsRef.current.target.set(0, 0.35, 0);
        cameraRef.current.position.set(0.0, 2.5, 12.6);
        controlsRef.current.update();
      }
      setIsPlayingScene(true);
    } else if (exampleId === 'ejemplo_utero_cilindrico') {
      const demoActors = createDefaultPausedStageActors().map((a) => ({
        ...a,
        internalPulsePlaying: true,
      }));
      setActors(demoActors);
      setSelectedActorId('actor_utero_central');
      setProjectionGeometryMode('cylindrical_quadrant');
      setQuadrantArcApertureDeg(86);
      setCylinderRadius(18.0);
      setRotateBackgroundsInCycleX(true);
      setBackgroundCycleMultiplierX(1);
      setSunLayer({
        enabled: true,
        syncMode: 'cycle_synced',
        cycleMultiplierX: 1,
        manualAzimuthDeg: 35,
        manualElevationDeg: 50,
        intensity: 1.55,
        colorPreset: 'womb_rose',
        showSolarOrbAndRays: true,
        castFloorShadows: true,
      });
      setActiveExampleTitle(
        '▶ EJEMPLO 01 EN VIVO: Santuario Materno-Fetal en Cuadrante Cilíndrico + Sol de Ciclo'
      );
    } else if (exampleId === 'ejemplo_cruce_4d') {
      const cruceActors: Stage4DActor[] = [
        {
          id: 'ex2_auto_cyber',
          name: '01. Auto Cyber-Modular (Pista X: -3.2 → +3.2)',
          roleLabel: 'Tracción de 4 Ruedas en Eje X',
          kind: 'auto_cyber',
          accentHex: '#f59e0b',
          visible: true,
          showExoskeleton: true,
          internalPulsePlaying: true,
          internalPulseSpeed: 1.2,
          memoryOrbEffect: 'none',
          spatialKeyframes: [
            { posX: -3.2, posY: -1.15, posZ: 1.1, rotY: 0, scale: 1.08 },
            { posX: -1.6, posY: -1.15, posZ: 0.9, rotY: 5, scale: 1.08 },
            { posX: 0.0, posY: -1.15, posZ: 0.6, rotY: 8, scale: 1.08 },
            { posX: 1.6, posY: -1.15, posZ: 0.3, rotY: 5, scale: 1.08 },
            { posX: 3.2, posY: -1.15, posZ: 0.1, rotY: 0, scale: 1.08 },
            { posX: 1.6, posY: -1.15, posZ: 0.5, rotY: -8, scale: 1.08 },
            { posX: 0.0, posY: -1.15, posZ: 0.8, rotY: -5, scale: 1.08 },
            { posX: -1.6, posY: -1.15, posZ: 1.0, rotY: 0, scale: 1.08 },
          ],
        },
        {
          id: 'ex2_medusa',
          name: '02. Medusa Abisal (Arco Aéreo Inverso)',
          roleLabel: 'Cruce Armónico Superior + Esfera Levitación',
          kind: 'medusa_abisal',
          accentHex: '#22d3ee',
          visible: true,
          showExoskeleton: true,
          internalPulsePlaying: true,
          internalPulseSpeed: 1.3,
          memoryOrbEffect: 'orb_levitation_spiral',
          memoryOrbIntensity: 1.0,
          spatialKeyframes: [
            { posX: 3.0, posY: 0.5, posZ: 0.2, rotY: -30, scale: 1.05 },
            { posX: 1.5, posY: 0.95, posZ: 0.5, rotY: -15, scale: 1.1 },
            { posX: 0.0, posY: 1.25, posZ: 0.7, rotY: 0, scale: 1.15 },
            { posX: -1.5, posY: 0.95, posZ: 0.5, rotY: 15, scale: 1.1 },
            { posX: -3.0, posY: 0.5, posZ: 0.2, rotY: 30, scale: 1.05 },
            { posX: -1.5, posY: 0.25, posZ: -0.3, rotY: 15, scale: 1.0 },
            { posX: 0.0, posY: 0.15, posZ: -0.5, rotY: 0, scale: 1.05 },
            { posX: 1.5, posY: 0.25, posZ: -0.3, rotY: -15, scale: 1.0 },
          ],
        },
        {
          id: 'ex2_escarabajo',
          name: '03. Escarabajo Solar (Salto Gravitón 252)',
          roleLabel: 'Núcleo G1 Antigravedad en Centro',
          kind: 'escarabajo_solar',
          accentHex: '#facc15',
          visible: true,
          showExoskeleton: true,
          internalPulsePlaying: true,
          internalPulseSpeed: 1.2,
          gravitonVerbMode: 'salto_252',
          gravitonImpulseHeight: 0.75,
          spatialKeyframes: Array.from({ length: 8 }, (_, k) => ({
            posX: 0.0,
            posY: -0.25,
            posZ: -0.8,
            rotY: k * 45,
            scale: 1.0,
          })),
        },
      ];
      setActors(cruceActors);
      setSelectedActorId('ex2_auto_cyber');
      setProjectionGeometryMode('cylindrical_quadrant');
      setRotateBackgroundsInCycleX(true);
      setBackgroundCycleMultiplierX(1);
      setSunLayer((prev) => ({
        ...prev,
        enabled: true,
        syncMode: 'cycle_synced',
        colorPreset: 'auto_day_night',
      }));
      setActiveExampleTitle(
        '▶ EJEMPLO 02 EN VIVO: Coreografía 4D (Auto Cyber + Medusa + Escarabajo con Gravitón)'
      );
    } else if (exampleId === 'ejemplo_domo_360_ciclo_x') {
      const domoActors = createDefaultPausedStageActors().map((a) => ({
        ...a,
        internalPulsePlaying: true,
      }));
      setActors(domoActors);
      setProjectionGeometryMode('cylindrical_quadrant');
      setQuadrantArcApertureDeg(90);
      setCylinderRadius(18.0);
      setRotateBackgroundsInCycleX(true);
      setBackgroundCycleMultiplierX(2);
      setShowInwardPerspectiveRays(true);
      setSunLayer({
        enabled: true,
        syncMode: 'cycle_synced',
        cycleMultiplierX: 2,
        manualAzimuthDeg: 0,
        manualElevationDeg: 55,
        intensity: 1.65,
        colorPreset: 'calypso_cyan',
        showSolarOrbAndRays: true,
        castFloorShadows: true,
      });
      setActiveExampleTitle(
        '▶ EJEMPLO 03 EN VIVO: Domo Cilíndrico 360° (4 Posiciones en Ciclo X=2 + Perspectiva Afuera → Adentro)'
      );
    } else {
      const cubeActors = createDefaultPausedStageActors().map((a) => ({
        ...a,
        internalPulsePlaying: true,
      }));
      setActors(cubeActors);
      setProjectionGeometryMode('rotating_cube_4faces');
      setRotateBackgroundsInCycleX(true);
      setBackgroundCycleMultiplierX(2);
      setShowInwardPerspectiveRays(true);
      setActiveExampleTitle(
        '▶ EJEMPLO 04 EN VIVO: Cubo de 4 Caras Rotando en Ciclo X (Demostración de Envolvente Circular)'
      );
    }

    setIsPlayingScene(true);
    setShowWorkingExamplesModal(false);
  };

  const handlePauseAllScene = () => {
    setIsPlayingScene(false);
    setActors((prev) =>
      prev.map((a) => ({ ...a, internalPulsePlaying: false }))
    );
    setActiveExampleTitle('⏸ Escena en Pausa (Manipulación Espacial Directa)');
  };

  const handleResumeAllScene = () => {
    setIsPlayingScene(true);
    setActors((prev) =>
      prev.map((a) => ({ ...a, internalPulsePlaying: true }))
    );
  };

  const activePose =
    selectedActor?.spatialKeyframes[activeKeyframeIdx] || {
      posX: 0,
      posY: 0,
      posZ: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      scale: 1,
      visible: true,
    };

  const showTheaterNotice = (msg: string) => {
    setTheaterToast(msg);
    setTimeout(() => setTheaterToast(null), 4000);
  };

  // Orientaciones claras de cámara estilo Teatro de Títeres
  const handleSetCameraOrientation = (
    preset: 'frente_0' | 'perfil_der_90' | 'fondo_180' | 'perfil_izq_270' | 'cenital' | 'diagonal_45'
  ) => {
    setEyeModeActorId(null);
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;

    ctrl.target.set(0, 0.25, 0);
    if (preset === 'frente_0') {
      cam.position.set(0, 2.2, 12.5);
      setActiveCameraOrientationLabel('Frente 0° (Público)');
    } else if (preset === 'perfil_der_90') {
      cam.position.set(12.5, 2.2, 0);
      setActiveCameraOrientationLabel('Perfil Derecho 90°');
    } else if (preset === 'fondo_180') {
      cam.position.set(0, 2.2, -12.5);
      setActiveCameraOrientationLabel('Desde el Fondo 180°');
    } else if (preset === 'perfil_izq_270') {
      cam.position.set(-12.5, 2.2, 0);
      setActiveCameraOrientationLabel('Perfil Izquierdo 270°');
    } else if (preset === 'cenital') {
      cam.position.set(0, 16.0, 0.1);
      setActiveCameraOrientationLabel('Vista Cenital (Superior)');
    } else if (preset === 'diagonal_45') {
      cam.position.set(9.0, 3.8, 9.0);
      setActiveCameraOrientationLabel('Diagonal Teatro 45°');
    }
    cam.lookAt(0, 0.25, 0);
    ctrl.update();
  };

  // Flujo Simple: 1° Guardar Posición A -> 2° Mover y Guardar Posición B (conecta todo el recorrido)
  const handleSaveAsStartPoseA = () => {
    if (!selectedActor) return;
    pushUndoSnapshot();
    const poseCopy: SpatialKeyframePose = { ...activePose };
    setSavedStartPoseA(poseCopy);
    setActors((prev) =>
      prev.map((a) => {
        if (a.id !== selectedActor.id) return a;
        const nextKfs = [...a.spatialKeyframes];
        nextKfs[0] = { ...poseCopy };
        return { ...a, spatialKeyframes: nextKfs };
      })
    );
    setIsPlayingScene(false);
    setActiveKeyframeIdx(4);
    setMicroStep(Math.floor((4 / 8) * totalCycleSteps));
    showTheaterNotice(
      '📍 Fotograma Inicial (Posición A) guardado. Ahora mueve el objeto a su nuevo lugar y pulsa "2. Guardar Posición B".'
    );
  };

  const handleSaveAsEndPoseBAndConnect = () => {
    if (!selectedActor) return;
    pushUndoSnapshot();
    const poseB: SpatialKeyframePose = { ...activePose };
    const poseA: SpatialKeyframePose = savedStartPoseA || selectedActor.spatialKeyframes[0] || poseB;

    setActors((prev) =>
      prev.map((a) => {
        if (a.id !== selectedActor.id) return a;
        const interpolatedKfs: SpatialKeyframePose[] = Array.from({ length: 8 }, (_, k) => {
          const u = k / 7;
          return {
            posX: Number((poseA.posX + (poseB.posX - poseA.posX) * u).toFixed(2)),
            posY: Number((poseA.posY + (poseB.posY - poseA.posY) * u).toFixed(2)),
            posZ: Number((poseA.posZ + (poseB.posZ - poseA.posZ) * u).toFixed(2)),
            rotX: Math.round((poseA.rotX ?? 0) + ((poseB.rotX ?? 0) - (poseA.rotX ?? 0)) * u),
            rotY: Math.round(poseA.rotY + (poseB.rotY - poseA.rotY) * u),
            rotZ: Math.round((poseA.rotZ ?? 0) + ((poseB.rotZ ?? 0) - (poseA.rotZ ?? 0)) * u),
            scale: Number((poseA.scale + (poseB.scale - poseA.scale) * u).toFixed(2)),
            visible: k < 7 ? (poseA.visible ?? true) : (poseB.visible ?? true),
          };
        });
        return { ...a, spatialKeyframes: interpolatedKfs, internalPulsePlaying: true };
      })
    );
    setMicroStep(0);
    setActiveKeyframeIdx(0);
    setIsPlayingScene(true);
    showTheaterNotice(
      '🎬 ¡Fotograma Final (Posición B) guardado! Reproduciendo recorrido de Posición A → Posición B.'
    );
  };

  const handleSaveCurrentStationAndAdvance = () => {
    if (!selectedActor) return;
    pushUndoSnapshot();
    const nextK = (activeKeyframeIdx + 1) % 8;
    setIsPlayingScene(false);
    setActiveKeyframeIdx(nextK);
    setMicroStep(Math.floor((nextK / 8) * totalCycleSteps));
    // Copiar la posición actual como punto de partida de la siguiente estación para que solo tenga que moverlo un poco
    setActors((prev) =>
      prev.map((a) => {
        if (a.id !== selectedActor.id) return a;
        const nextKfs = a.spatialKeyframes.map((kf, idx) =>
          idx === nextK ? { ...activePose } : kf
        );
        return { ...a, spatialKeyframes: nextKfs };
      })
    );
    showTheaterNotice(
      `📸 Fotograma K${activeKeyframeIdx + 1} guardado. Avanzaste a K${nextK + 1}: mueve el objeto y vuelve a guardar.`
    );
  };

  // ─── RENDERIZADO DEL PANEL DE HERRAMIENTAS ACTIVO (FIJO O DESPRENDIDO CON PIN 📌) ───
  const renderStudioInspectorContent = () => {
    return (
      <div className="space-y-3 font-mono text-xs">
        {/* PESTAÑA 1: CAPAS HOLOGRÁFICAS, GIRO/POSICIÓN Y TRASPASO DESDE 04. HOLOGRAMA */}
        {activeStudioTab === 'capas_espaciales' && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-slate-900/95 border border-teal-500/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-teal-300 uppercase flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>1. Capas en el Espacio ({actors.length})</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={handleImportAllFromHoja04}
                    className="px-2 py-1 rounded bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/50 text-teal-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    title="Importar hologramas creados en 04. Holograma"
                  >
                    <FolderOpen className="w-3 h-3" />
                    <span>+ Traer de 04. Holograma</span>
                  </button>
                  <button
                    onClick={() => {
                      setIsPlayingScene(false);
                      setActors(createDefaultPausedStageActors());
                    }}
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] flex items-center gap-1 cursor-pointer"
                    title="Restaurar capas base en Pausa"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              {/* Botones rápidos para agregar cualquiera de los Presets de 04. Holograma como Capa */}
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <button
                  onClick={() =>
                    handleAddPresetActorToScene(
                      'utero_holografico',
                      'Útero Holográfico 3D',
                      '#f43f5e'
                    )
                  }
                  className="col-span-2 py-1.5 px-2 rounded-lg bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-rose-200 text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-rose-300" />
                  <span>🤱 + Capa Útero Holográfico (Preset 04. Holograma)</span>
                </button>
                <button
                  onClick={() =>
                    handleAddPresetActorToScene(
                      'medusa_abisal',
                      'Medusa Abisal 3D',
                      '#22d3ee'
                    )
                  }
                  className="py-1.5 px-2 rounded-lg bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>🪼 + Medusa 3D</span>
                </button>
                <button
                  onClick={() =>
                    handleAddPresetActorToScene(
                      'arbol_profundidad',
                      'Árbol de Profundidad',
                      '#10b981'
                    )
                  }
                  className="py-1.5 px-2 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>🌳 + Árbol Fractal</span>
                </button>
                <button
                  onClick={() =>
                    handleAddPresetActorToScene(
                      'auto_cyber',
                      'Auto Cyber-Modular',
                      '#f59e0b'
                    )
                  }
                  className="py-1.5 px-2 rounded-lg bg-amber-950/80 hover:bg-amber-900 border border-amber-500/40 text-amber-300 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>🚗 + Auto Cyber</span>
                </button>
                <button
                  onClick={() =>
                    handleAddPresetActorToScene(
                      'escarabajo_solar',
                      'Escarabajo Solar',
                      '#facc15'
                    )
                  }
                  className="py-1.5 px-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-amber-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>🪲 + Escarabajo</span>
                </button>
                <button
                  onClick={() => newLayerImageInputRef.current?.click()}
                  className="col-span-2 py-1.5 px-2 rounded-lg bg-teal-950/80 hover:bg-teal-900 border border-teal-500/40 text-teal-200 text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3 h-3" />
                  <span>📤 Subir Foto 2D como Nueva Capa Holográfica en Espacio</span>
                </button>
                <input
                  ref={newLayerImageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadNewHologramLayerImage}
                  className="hidden"
                />
              </div>

              {/* Lista de Capas Activas en el Escenario */}
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {actors.map((actor) => {
                  const isSel = actor.id === selectedActorId;
                  return (
                    <div
                      key={actor.id}
                      onClick={() => setSelectedActorId(actor.id)}
                      className={`p-2 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition ${
                        isSel
                          ? 'bg-teal-950/70 border-teal-400 text-white'
                          : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:bg-slate-900'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[11px] truncate">
                          {actor.name}
                        </div>
                        <div className="text-[9px] text-slate-400 truncate">
                          {actor.roleLabel}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (eyeModeActorId === actor.id) {
                              setEyeModeActorId(null);
                            } else {
                              setEyeModeActorId(actor.id);
                              setEyeYawOffsetDeg(0);
                              setEyeHeightOffset(
                                actor.kind === 'arbol_profundidad' ? 1.15 : 0.48
                              );
                            }
                          }}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold cursor-pointer transition ${
                            eyeModeActorId === actor.id
                              ? 'bg-fuchsia-400 text-slate-950 shadow'
                              : 'bg-fuchsia-950/90 hover:bg-fuchsia-900 border border-fuchsia-500/50 text-fuchsia-200'
                          }`}
                          title={
                            actor.kind === 'arbol_profundidad'
                              ? 'Activar OJO (Función Vista Estática v=0 desde la copa del Árbol)'
                              : 'Activar OJO (Función Vista en Primera Persona + Locomoción Sandbox WASD)'
                          }
                        >
                          {eyeModeActorId === actor.id ? '👁️ OJO ON' : '👁️ OJO'}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActors((prev) =>
                              prev.map((a) =>
                                a.id === actor.id
                                  ? {
                                      ...a,
                                      internalPulsePlaying: !a.internalPulsePlaying,
                                    }
                                  : a
                              )
                            );
                          }}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer ${
                            actor.internalPulsePlaying && isPlayingScene
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                          title="Activar/Pausar pulso interno de esta capa"
                        >
                          {actor.internalPulsePlaying && isPlayingScene ? 'Pulso ON' : 'Pausa'}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActors((prev) =>
                              prev.map((a) =>
                                a.id === actor.id
                                  ? { ...a, showExoskeleton: !a.showExoskeleton }
                                  : a
                              )
                            );
                          }}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer ${
                            actor.showExoskeleton
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                          title="Mostrar/Ocultar Exoesqueleto A→B"
                        >
                          A→B
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActors((prev) =>
                              prev.map((a) =>
                                a.id === actor.id
                                  ? { ...a, visible: !a.visible }
                                  : a
                              )
                            );
                          }}
                          className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                        >
                          {actor.visible ? (
                            <Eye className="w-3 h-3 text-teal-400" />
                          ) : (
                            <EyeOff className="w-3 h-3 text-slate-500" />
                          )}
                        </button>
                        {actors.length > 1 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              pushUndoSnapshot();
                              if (eyeModeActorId === actor.id) setEyeModeActorId(null);
                              setActors((prev) =>
                                prev.filter((a) => a.id !== actor.id)
                              );
                            }}
                            className="p-1 rounded bg-slate-800 hover:bg-rose-950 text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* CONTROLES DE GIRO, POSICIÓN Y ESFERA DE RECUERDO DE LA CAPA SELECCIONADA */}
            {selectedActor && (
              <div className="p-3.5 rounded-xl bg-slate-900/95 border border-amber-500/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-300 uppercase flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5" />
                    <span>
                      Giro, Posición &amp; Escala (K{activeKeyframeIdx + 1})
                    </span>
                  </span>
                  <span className="text-[10px] text-teal-300 font-bold truncate max-w-[140px]">
                    {selectedActor.name}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <div className="flex justify-between text-slate-400">
                      <span>Posición X (Izq/Der)</span>
                      <span className="text-teal-300 font-bold">
                        {activePose.posX.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-12.0}
                      max={12.0}
                      step={0.1}
                      value={activePose.posX}
                      onChange={(e) =>
                        handleUpdateSelectedActorKeyframe({
                          posX: Number(e.target.value),
                        })
                      }
                      className="w-full accent-teal-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-slate-400">
                      <span>Posición Y (Altura)</span>
                      <span className="text-teal-300 font-bold">
                        {activePose.posY.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-4.0}
                      max={8.0}
                      step={0.1}
                      value={activePose.posY}
                      onChange={(e) =>
                        handleUpdateSelectedActorKeyframe({
                          posY: Number(e.target.value),
                        })
                      }
                      className="w-full accent-teal-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-slate-400">
                      <span>Posición Z (Profund.)</span>
                      <span className="text-emerald-300 font-bold">
                        {activePose.posZ.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-12.0}
                      max={12.0}
                      step={0.1}
                      value={activePose.posZ}
                      onChange={(e) =>
                        handleUpdateSelectedActorKeyframe({
                          posZ: Number(e.target.value),
                        })
                      }
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-slate-400">
                      <span>Escala Tamaño</span>
                      <span className="text-amber-300 font-bold">
                        {activePose.scale.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.35}
                      max={2.4}
                      step={0.05}
                      value={activePose.scale}
                      onChange={(e) =>
                        handleUpdateSelectedActorKeyframe({
                          scale: Number(e.target.value),
                        })
                      }
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-slate-400">
                      <span>Giro Y (Azimut)</span>
                      <span className="text-amber-300 font-bold">
                        {activePose.rotY}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={5}
                      value={activePose.rotY}
                      onChange={(e) =>
                        handleUpdateSelectedActorKeyframe({
                          rotY: Number(e.target.value),
                        })
                      }
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-slate-400">
                      <span>Giro X (Inclinación)</span>
                      <span className="text-rose-300 font-bold">
                        {selectedActor.localRotXDeg || 0}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-90}
                      max={90}
                      step={5}
                      value={selectedActor.localRotXDeg || 0}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setActors((prev) =>
                          prev.map((a) =>
                            a.id === selectedActor.id
                              ? { ...a, localRotXDeg: val }
                              : a
                          )
                        );
                      }}
                      className="w-full accent-rose-400 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Esfera de Recuerdo O(1) Independiente por Capa */}
                <div className="pt-1 border-t border-slate-800 space-y-1.5">
                  <label className="text-[10px] text-fuchsia-300 font-bold block">
                    🔮 Esfera de Recuerdo O(1) Independiente en esta Capa:
                  </label>
                  <select
                    value={selectedActor.memoryOrbEffect || 'none'}
                    onChange={(e) => {
                      const val = e.target.value as LayerMemoryOrbEffectId;
                      setActors((prev) =>
                        prev.map((a) =>
                          a.id === selectedActor.id
                            ? {
                                ...a,
                                memoryOrbEffect: val,
                                internalPulsePlaying: val !== 'none' ? true : a.internalPulsePlaying,
                              }
                            : a
                        )
                      );
                    }}
                    className="w-full px-2 py-1.5 rounded bg-slate-950 border border-fuchsia-500/40 text-fuchsia-200 text-[11px]"
                  >
                    <option value="none">Sin Esfera Activa (Solo Pose / Exoesqueleto)</option>
                    <option value="orb_maternal_womb">
                      💗 Esfera 01 · Pulso Materno-Fetal (Latido + Respiración)
                    </option>
                    <option value="orb_supernova_burst">
                      💥 Esfera 02 · Explosión Supernova en Fotogramas
                    </option>
                    <option value="orb_levitation_spiral">
                      🌊 Esfera 03 · Espiral de Levitación Armónica
                    </option>
                    <option value="orb_toroidal_vortex">
                      🌀 Esfera 04 · Vórtice Toroidal de Fase
                    </option>
                  </select>
                </div>

                {/* División de Célula Madre -> Célula Secundaria Adherida a esta Capa (8+1=9) */}
                <div className="pt-2 border-t border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-teal-300 font-bold">
                      🧬 Células Secundarias Adheridas (8+1=9):
                    </span>
                    <span className="text-[9px] text-amber-300">
                      0 Bytes en Objeto
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    {(['MC_MOVER', 'MC_ROTAR', 'MC_LATIR'] as MotherCellVerbId[]).map(
                      (mId, mIdx) => {
                        const mother = HIGHER_ORDER_MOTHER_CELLS.find(
                          (m) => m.id === mId
                        )!;
                        const attached = ecosystemSecondaryCells.find(
                          (c) =>
                            c.targetObjectId === selectedActor.id &&
                            c.motherCellId === mId
                        );
                        const isClosed9 =
                          attached?.kineticByte9.bit9_OrderClosure === 1;
                        return (
                          <button
                            key={mId}
                            onClick={() => {
                              if (attached) {
                                const next = toggleSecondaryCellBit9Order(
                                  attached.id
                                );
                                setEcosystemSecondaryCells(next);
                              } else {
                                const spawned = spawnSecondaryExecutionCell({
                                  motherCellId: mId,
                                  targetSheet: 'stage',
                                  targetObjectId: selectedActor.id,
                                  targetObjectLabel: selectedActor.name,
                                  vacuumChannel0to7:
                                    (actors.findIndex(
                                      (a) => a.id === selectedActor.id
                                    ) +
                                      mIdx) %
                                    8,
                                  orderClosureBit9: 1,
                                  tensionNorm: 0.28,
                                });
                                const next =
                                  attachOrUpdateSecondaryCellInEcosystem(
                                    spawned
                                  );
                                setEcosystemSecondaryCells(next);
                              }
                            }}
                            className={`py-1 px-1.5 rounded border text-[9px] font-bold cursor-pointer transition ${
                              isClosed9
                                ? 'bg-teal-400 text-slate-950 border-teal-200'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-teal-500/50'
                            }`}
                            title={`Adherir copia de Célula Madre ${mother.verbWord} y conmutar su 9° Bit de Orden`}
                          >
                            {isClosed9 ? '● ' : '+ '}
                            {mother.verbWord} [9°:{isClosed9 ? '1' : '0'}]
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* PESTAÑA 2: FONDOS EN LAS 4 POSICIONES, CUADRANTE CILÍNDRICO Y CICLO X */}
        {activeStudioTab === 'fondos_4_posiciones' && (
          <div className="p-3.5 rounded-xl bg-slate-900/95 border border-teal-500/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-teal-300 uppercase flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5" />
                <span>2. Fondos 4 Posiciones &amp; Proyección Curva</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-teal-950 border border-teal-500/40 text-teal-300">
                Ciclo X = {backgroundCycleMultiplierX}x
              </span>
            </div>

            {/* Selector CV3: Cuadrante Cilíndrico Curvo vs Cubo de 4 Caras en Rotación */}
            <div className="space-y-1.5">
              <span className="text-[10px] text-slate-300 font-bold block">
                Geometría de Proyección de las 4 Fotos 2D (Regla CV3):
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                <button
                  onClick={() => setProjectionGeometryMode('cylindrical_quadrant')}
                  className={`p-2 rounded-lg border text-left cursor-pointer transition ${
                    projectionGeometryMode === 'cylindrical_quadrant'
                      ? 'bg-teal-500/20 border-teal-400 text-teal-200 font-bold'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="text-[11px] flex items-center justify-between">
                    <span>🌀 Lectura A · Cuadrante Cilíndrico Curvo</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-teal-500 text-slate-950 font-black">
                      RECOMENDADO
                    </span>
                  </div>
                  <div className="text-[9px] text-slate-400 mt-0.5">
                    Curva cada foto cuadrada 2D detrás del escenario generando perspectiva cóncava desde afuera hacia adentro.
                  </div>
                </button>

                <button
                  onClick={() => setProjectionGeometryMode('rotating_cube_4faces')}
                  className={`p-2 rounded-lg border text-left cursor-pointer transition ${
                    projectionGeometryMode === 'rotating_cube_4faces'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="text-[11px]">
                    🧊 Lectura B · Cubo de 4 Caras en Rotación
                  </div>
                  <div className="text-[9px] text-slate-400 mt-0.5">
                    4 paredes planas a 90° que al rotar en el Ciclo X trazan una envolvente circular en perspectiva.
                  </div>
                </button>
              </div>
            </div>

            {/* Controles de Rotación en Ciclo X y Curvatura Cilíndrica */}
            <div className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 space-y-2 text-[11px]">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-amber-300 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rotateBackgroundsInCycleX}
                    onChange={(e) => setRotateBackgroundsInCycleX(e.target.checked)}
                    className="accent-amber-400"
                  />
                  <span>🔄 Rotar las 4 Posiciones en Ciclo X</span>
                </label>
                <select
                  value={backgroundCycleMultiplierX}
                  onChange={(e) => setBackgroundCycleMultiplierX(Number(e.target.value))}
                  className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-300 font-bold text-[10px]"
                >
                  <option value={1}>Ciclo X = 1x (1 giro / 504)</option>
                  <option value={2}>Ciclo X = 2x (2 giros / 504)</option>
                  <option value={3}>Ciclo X = 3x (3 giros / 504)</option>
                  <option value={4}>Ciclo X = 4x (4 giros / 504)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-slate-400 text-[10px]">
                    <span>Giro Manual Fondos</span>
                    <span className="text-teal-300 font-bold">
                      {manualBackgroundRotationDeg}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    step={5}
                    value={manualBackgroundRotationDeg}
                    onChange={(e) =>
                      setManualBackgroundRotationDeg(Number(e.target.value))
                    }
                    className="w-full accent-teal-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-400 text-[10px]">
                    <span>Apertura Arco Cuadrante</span>
                    <span className="text-teal-300 font-bold">
                      {quadrantArcApertureDeg}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={45}
                    max={90}
                    step={1}
                    value={quadrantArcApertureDeg}
                    onChange={(e) =>
                      setQuadrantArcApertureDeg(Number(e.target.value))
                    }
                    className="w-full accent-teal-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-400 text-[10px]">
                    <span>Radio Cilíndrico (R)</span>
                    <span className="text-emerald-300 font-bold">
                      {cylinderRadius.toFixed(1)} u
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10.0}
                    max={36.0}
                    step={0.5}
                    value={cylinderRadius}
                    onChange={(e) => setCylinderRadius(Number(e.target.value))}
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-400 text-[10px]">
                    <span>Pliegue Suelo-Pared</span>
                    <span className="text-emerald-300 font-bold">
                      {foldAngleDeg}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={90}
                    step={1}
                    value={foldAngleDeg}
                    onChange={(e) => setFoldAngleDeg(Number(e.target.value))}
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <label className="flex items-center gap-1.5 text-[10px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showInwardPerspectiveRays}
                    onChange={(e) => setShowInwardPerspectiveRays(e.target.checked)}
                    className="accent-amber-400"
                  />
                  <span>Rayos Perspectiva (Afuera → Adentro)</span>
                </label>
                <label className="flex items-center gap-1.5 text-[10px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showFloorGrid}
                    onChange={(e) => setShowFloorGrid(e.target.checked)}
                    className="accent-teal-400"
                  />
                  <span>Grilla Base 81×2</span>
                </label>
              </div>

              {/* NUEVO BLOQUE: PISO HOLOGRÁFICO EN LA GRILLA + CRECIMIENTO DE MAPA + MUNDO ILUSIÓN */}
              <div className="mt-2 pt-2.5 border-t border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-cyan-300 uppercase">
                    🏜️ Piso Holográfico en la Grilla &amp; Escala de Mapa
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4].map((kScale) => (
                      <button
                        key={kScale}
                        onClick={() => {
                          pushUndoSnapshot();
                          setMapScaleFactor(kScale);
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold cursor-pointer ${
                          mapScaleFactor === kScale
                            ? 'bg-cyan-400 text-slate-950'
                            : 'bg-slate-900 border border-slate-700 text-slate-300 hover:border-cyan-400/50'
                        }`}
                        title={`Expandir el mapa y la grilla a escala ${kScale}x`}
                      >
                        Mapa {kScale}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                  <select
                    value={floorHoloPreset}
                    onChange={(e) => {
                      pushUndoSnapshot();
                      setFloorHoloPreset(e.target.value as any);
                    }}
                    className="px-2 py-1.5 rounded bg-slate-900 border border-cyan-500/40 text-cyan-200 font-bold text-[10px]"
                  >
                    <option value="desierto_dunas">🏜️ Textura Holográfica: Desierto Dunas</option>
                    <option value="nieve_polar">❄️ Textura Holográfica: Nieve Polar</option>
                    <option value="oceano_bioluminiscente">🌊 Textura Holográfica: Océano Abisal</option>
                    <option value="cristal_cuantico">💎 Textura Holográfica: Cristal Cuántico</option>
                    {floorCustomPixelsRef.current && (
                      <option value="custom_photo">
                        📷 Foto Holográfica ({floorCustomPhotoName.slice(0, 14)})
                      </option>
                    )}
                    <option value="none">Sin Piso Holográfico (Solo Grilla)</option>
                  </select>

                  <button
                    onClick={() => floorPhotoInputRef.current?.click()}
                    className="px-2 py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Subir Foto → Piso Holográfico</span>
                  </button>
                  <input
                    ref={floorPhotoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadFloorHoloPhoto}
                    className="hidden"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <div>
                    <div className="flex justify-between text-slate-400">
                      <span>Relieve Holográfico Piso</span>
                      <span className="text-cyan-300 font-bold">
                        {floorHoloReliefAmp.toFixed(2)} u
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={1.2}
                      step={0.05}
                      value={floorHoloReliefAmp}
                      onChange={(e) => setFloorHoloReliefAmp(Number(e.target.value))}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-slate-400">
                      <span>Brillo Piso Holográfico</span>
                      <span className="text-cyan-300 font-bold">
                        {Math.round(floorHoloOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={1.0}
                      step={0.05}
                      value={floorHoloOpacity}
                      onChange={(e) => setFloorHoloOpacity(Number(e.target.value))}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-950 border border-fuchsia-500/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold text-fuchsia-300 uppercase">
                      🌀 Puntos de Fuga Dirigidos (&quot;Mundo Ilusión&quot; Vivo)
                    </span>
                    <span className="text-[9px] text-amber-300 font-bold">
                      {illusionFocusMode === 'follow_character'
                        ? 'Ej.2: Personaje Arrastra Perspectiva'
                        : illusionFocusMode === 'corner_fixed'
                        ? `Ej.1: Fuga en Esquina ${illusionCornerId}`
                        : 'Fijo Estándar'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1 text-[10px]">
                    <button
                      onClick={() => {
                        pushUndoSnapshot();
                        setIllusionFocusMode('follow_character');
                      }}
                      className={`py-1.5 px-1.5 rounded border font-bold cursor-pointer ${
                        illusionFocusMode === 'follow_character'
                          ? 'bg-fuchsia-400 text-slate-950 border-fuchsia-200'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      🚶 Ej.2: Seguir Personaje
                    </button>
                    <button
                      onClick={() => {
                        pushUndoSnapshot();
                        setIllusionFocusMode('corner_fixed');
                      }}
                      className={`py-1.5 px-1.5 rounded border font-bold cursor-pointer ${
                        illusionFocusMode === 'corner_fixed'
                          ? 'bg-amber-400 text-slate-950 border-amber-200'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      📐 Ej.1: Foco Esquina
                    </button>
                    <button
                      onClick={() => {
                        pushUndoSnapshot();
                        setIllusionFocusMode('off');
                      }}
                      className={`py-1.5 px-1.5 rounded border font-bold cursor-pointer ${
                        illusionFocusMode === 'off'
                          ? 'bg-teal-400 text-slate-950 border-teal-200'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      Neutro
                    </button>
                  </div>

                  {illusionFocusMode === 'corner_fixed' && (
                    <div className="flex items-center justify-between gap-1 text-[10px]">
                      <span className="text-slate-400">Esquina Foco:</span>
                      {(['NE', 'NW', 'SE', 'SW'] as const).map((cid) => (
                        <button
                          key={cid}
                          onClick={() => setIllusionCornerId(cid)}
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                            illusionCornerId === cid
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-900 border border-slate-700 text-slate-300'
                          }`}
                        >
                          {cid}
                        </button>
                      ))}
                    </div>
                  )}

                  {illusionFocusMode === 'follow_character' && (
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="text-slate-400 shrink-0">Personaje Foco:</span>
                      <select
                        value={illusionTargetActorId}
                        onChange={(e) => setIllusionTargetActorId(e.target.value)}
                        className="flex-1 px-2 py-1 rounded bg-slate-900 border border-fuchsia-500/40 text-fuchsia-200 text-[10px]"
                      >
                        {actors.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <div className="flex justify-between text-slate-400 text-[10px]">
                      <span>Intensidad Distorsión Perspectiva</span>
                      <span className="text-fuchsia-300 font-bold">
                        {Math.round(illusionDistortionStrength * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1.5}
                      step={0.05}
                      value={illusionDistortionStrength}
                      onChange={(e) =>
                        setIllusionDistortionStrength(Number(e.target.value))
                      }
                      className="w-full accent-fuchsia-400 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Las 4 Posiciones Cardinales de Fondo (Norte, Este, Sur, Oeste) */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {quadrantSlots.map((slot) => (
                <div
                  key={slot.id}
                  className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 font-bold text-[11px] text-teal-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={slot.enabled}
                        onChange={(e) =>
                          setQuadrantSlots((prev) =>
                            prev.map((s) =>
                              s.id === slot.id
                                ? { ...s, enabled: e.target.checked }
                                : s
                            )
                          )
                        }
                        className="accent-teal-400"
                      />
                      <span>{slot.label}</span>
                    </label>
                    <button
                      onClick={() => slotFileInputRefs.current[slot.id]?.click()}
                      className="px-2 py-0.5 rounded bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/40 text-teal-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-2.5 h-2.5" />
                      <span>Subir Foto 2D</span>
                    </button>
                    <input
                      ref={(el) => {
                        slotFileInputRefs.current[slot.id] = el;
                      }}
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadSlotPhoto(slot.id, e)}
                      className="hidden"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={slot.style}
                      onChange={(e) => {
                        const nextStyle = e.target.value as Backdrop2DStyle;
                        setQuadrantSlots((prev) =>
                          prev.map((s) =>
                            s.id === slot.id ? { ...s, style: nextStyle } : s
                          )
                        );
                      }}
                      className="flex-1 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 text-[10px]"
                    >
                      <option value="womb_sanctuary">
                        🤱 Santuario Materno-Fetal / Útero IA
                      </option>
                      <option value="cyber_horizon">
                        🌅 Horizonte Cyber-Grid + Sol de Fuga
                      </option>
                      <option value="abyssal_nebula">
                        🌌 Nebulosa Abisal Bioluminiscente
                      </option>
                      <option value="fractal_forest">
                        🌲 Bosque Nocturno de Profundidad
                      </option>
                      <option value="solar_desert">
                        ☀️ Desierto Solar Áureo
                      </option>
                      <option value="matrix_code">
                        🟢 Pantallas Holográficas Código Matrix
                      </option>
                      <option value="architectural_blueprint">
                        📐 Retícula Arquitectónica Pura
                      </option>
                      {slot.customImageSrc && (
                        <option value="custom_image">
                          📷 Foto 2D Personalizada Subida
                        </option>
                      )}
                      <option value="none">Vacío (Transparente)</option>
                    </select>

                    <input
                      type="range"
                      min={0.15}
                      max={1.0}
                      step={0.05}
                      value={slot.opacity}
                      onChange={(e) =>
                        setQuadrantSlots((prev) =>
                          prev.map((s) =>
                            s.id === slot.id
                              ? { ...s, opacity: Number(e.target.value) }
                              : s
                          )
                        )
                      }
                      title={`Opacidad: ${Math.round(slot.opacity * 100)}%`}
                      className="w-20 accent-teal-400 cursor-pointer"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PESTAÑA 3: CAPA DE ENTORNO: SOL & ILUMINACIÓN ASOCIADA AL CICLO */}
        {activeStudioTab === 'capa_sol_entorno' && (
          <div className="p-3.5 rounded-xl bg-slate-900/95 border border-amber-500/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-300 uppercase flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>3. Capa de Entorno: Sol &amp; Ciclo de Luz</span>
              </span>
              <label className="flex items-center gap-1 text-[10px] text-amber-300 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={sunLayer.enabled}
                  onChange={(e) =>
                    setSunLayer((prev) => ({ ...prev, enabled: e.target.checked }))
                  }
                  className="accent-amber-400"
                />
                <span>Capa Sol Activa</span>
              </label>
            </div>

            <p className="text-[10px] text-slate-300 leading-relaxed">
              Esta capa asocia el <strong>Sol e iluminación direccional</strong> al ciclo 504 de la escena (o lo fija en un ángulo maestro), desplazando las sombras en el suelo e iluminando los hologramas y los 4 cuadrantes cilíndricos.
            </p>

            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <button
                onClick={() =>
                  setSunLayer((prev) => ({ ...prev, syncMode: 'cycle_synced' }))
                }
                className={`py-2 px-2 rounded-lg border font-bold cursor-pointer transition ${
                  sunLayer.syncMode === 'cycle_synced'
                    ? 'bg-amber-400 text-slate-950 border-amber-200'
                    : 'bg-slate-950 border-slate-800 text-slate-300'
                }`}
              >
                🔄 Sincronizado al Ciclo 504
              </button>
              <button
                onClick={() =>
                  setSunLayer((prev) => ({ ...prev, syncMode: 'fixed_manual' }))
                }
                className={`py-2 px-2 rounded-lg border font-bold cursor-pointer transition ${
                  sunLayer.syncMode === 'fixed_manual'
                    ? 'bg-teal-400 text-slate-950 border-teal-200'
                    : 'bg-slate-950 border-slate-800 text-slate-300'
                }`}
              >
                📌 Iluminación Fija (Ángulo Manual)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <div className="flex justify-between text-slate-400">
                  <span>Ángulo Azimut Solar</span>
                  <span className="text-amber-300 font-bold">
                    {sunLayer.manualAzimuthDeg}°
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={5}
                  value={sunLayer.manualAzimuthDeg}
                  onChange={(e) =>
                    setSunLayer((prev) => ({
                      ...prev,
                      manualAzimuthDeg: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400">
                  <span>Elevación Cenital</span>
                  <span className="text-amber-300 font-bold">
                    {sunLayer.manualElevationDeg}°
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={85}
                  step={1}
                  value={sunLayer.manualElevationDeg}
                  onChange={(e) =>
                    setSunLayer((prev) => ({
                      ...prev,
                      manualElevationDeg: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400">
                  <span>Intensidad Lumínica</span>
                  <span className="text-teal-300 font-bold">
                    {sunLayer.intensity.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  value={sunLayer.intensity}
                  onChange={(e) =>
                    setSunLayer((prev) => ({
                      ...prev,
                      intensity: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-teal-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400">
                  <span>Ciclos Solares / 504</span>
                  <span className="text-amber-300 font-bold">
                    {sunLayer.cycleMultiplierX}x
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={1}
                  value={sunLayer.cycleMultiplierX}
                  onChange={(e) =>
                    setSunLayer((prev) => ({
                      ...prev,
                      cycleMultiplierX: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] text-slate-400 block mb-1">
                Temperatura de Color de la Capa Solar:
              </label>
              <select
                value={sunLayer.colorPreset}
                onChange={(e) =>
                  setSunLayer((prev) => ({
                    ...prev,
                    colorPreset: e.target.value as SunColorPresetMode,
                  }))
                }
                className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-amber-200 text-[11px]"
              >
                <option value="auto_day_night">
                  🌅 Transición Automática Ciclo Día / Noche (Ámbar ↔ Calipso)
                </option>
                <option value="warm_gold">☀️ Sol Áureo Cálido (5800 K)</option>
                <option value="calypso_cyan">🌊 Bioluminiscencia Calipso</option>
                <option value="womb_rose">🤱 Calidez Intrauterina Coral/Rosa</option>
                <option value="zenith_white">💎 Luz Blanca de Estudio Cenital</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <label className="flex items-center gap-1.5 text-[10px] text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sunLayer.showSolarOrbAndRays}
                  onChange={(e) =>
                    setSunLayer((prev) => ({
                      ...prev,
                      showSolarOrbAndRays: e.target.checked,
                    }))
                  }
                  className="accent-amber-400"
                />
                <span>Mostrar Orbe Solar 3D y Haz Guía</span>
              </label>

              <label className="flex items-center gap-1.5 text-[10px] text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sunLayer.castFloorShadows}
                  onChange={(e) =>
                    setSunLayer((prev) => ({
                      ...prev,
                      castFloorShadows: e.target.checked,
                    }))
                  }
                  className="accent-teal-400"
                />
                <span>Proyectar Sombras Direccionales en Suelo</span>
              </label>
            </div>
          </div>
        )}

        {/* PESTAÑA 4: PROYECTOR 4D DE ESQUINAS, GRAVITÓN Y CATENARIA */}
        {activeStudioTab === 'trayectorias_4d' && (
          <div className="space-y-3">
            {selectedActor && (
              <div className="p-3.5 rounded-xl bg-slate-900/95 border border-fuchsia-500/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-fuchsia-300 uppercase flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>4A. Núcleo &quot;GRAVITÓN&quot; &amp; Catenaria</span>
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-fuchsia-950 border border-fuchsia-500/40 text-fuchsia-300">
                    252 Pasos (½ Toroide)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                  <button
                    onClick={() =>
                      setActors((prev) =>
                        prev.map((a) =>
                          a.id === selectedActor.id
                            ? {
                                ...a,
                                gravitonVerbMode: 'salto_252',
                                showExoskeleton: true,
                              }
                            : a
                        )
                      )
                    }
                    className={`py-1.5 px-2 rounded-lg border font-bold cursor-pointer transition ${
                      (selectedActor.gravitonVerbMode || 'reposo_natural') ===
                      'salto_252'
                        ? 'bg-fuchsia-500 text-slate-950 border-fuchsia-300'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    ⚡ Salto Gravitón (252)
                  </button>

                  <button
                    onClick={() =>
                      setActors((prev) =>
                        prev.map((a) =>
                          a.id === selectedActor.id
                            ? {
                                ...a,
                                gravitonVerbMode: 'catenaria_menique',
                                showExoskeleton: true,
                              }
                            : a
                        )
                      )
                    }
                    className={`py-1.5 px-2 rounded-lg border font-bold cursor-pointer transition ${
                      selectedActor.gravitonVerbMode === 'catenaria_menique'
                        ? 'bg-teal-400 text-slate-950 border-teal-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    🔗 Catenaria Meñique-Anular
                  </button>

                  <button
                    onClick={() =>
                      setActors((prev) =>
                        prev.map((a) =>
                          a.id === selectedActor.id
                            ? {
                                ...a,
                                gravitonVerbMode: 'pendulo_0',
                                showExoskeleton: true,
                              }
                            : a
                        )
                      )
                    }
                    className={`py-1.5 px-2 rounded-lg border font-bold cursor-pointer transition ${
                      selectedActor.gravitonVerbMode === 'pendulo_0'
                        ? 'bg-amber-400 text-slate-950 border-amber-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    🧲 Péndulo a 0 (Ancla G1)
                  </button>

                  <button
                    onClick={() =>
                      setActors((prev) =>
                        prev.map((a) =>
                          a.id === selectedActor.id
                            ? { ...a, gravitonVerbMode: 'reposo_natural' }
                            : a
                        )
                      )
                    }
                    className={`py-1.5 px-2 rounded-lg border font-bold cursor-pointer transition ${
                      (selectedActor.gravitonVerbMode || 'reposo_natural') ===
                      'reposo_natural'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    🌿 Pulso Natural Base
                  </button>
                </div>
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-slate-900/95 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-300 uppercase flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" />
                  <span>4B. Foco Proyector 4D de Esquinas</span>
                </span>
                <label className="flex items-center gap-1 text-[10px] text-teal-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showProjector4D}
                    onChange={(e) => setShowProjector4D(e.target.checked)}
                    className="accent-teal-400"
                  />
                  <span>Activo</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <div className="flex justify-between text-slate-400">
                    <span>Altura Foco Y</span>
                    <span className="text-teal-300">
                      {projector4DHeight.toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2.0}
                    max={6.5}
                    step={0.1}
                    value={projector4DHeight}
                    onChange={(e) =>
                      setProjector4DHeight(Number(e.target.value))
                    }
                    className="w-full accent-teal-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-400">
                    <span>Distancia Foco Z</span>
                    <span className="text-teal-300">
                      {projector4DDepthZ.toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2.5}
                    max={8.0}
                    step={0.1}
                    value={projector4DDepthZ}
                    onChange={(e) =>
                      setProjector4DDepthZ(Number(e.target.value))
                    }
                    className="w-full accent-teal-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      ref={fullScreenContainerRef}
      className={`${
        isFullScreen || isCleanRecordingMode
          ? 'fixed inset-0 z-[100] w-screen h-screen bg-slate-950 flex flex-col overflow-hidden p-0'
          : 'space-y-4 pb-10'
      }`}
    >
      {/* CABECERA COMPACTA + VISOR 3D STOP-MOTION + LÍNEA DE FOTOGRAMAS + 3 BLOQUES ORDENADOS */}
      <div
        className={
          isFullScreen || isCleanRecordingMode
            ? 'flex-1 w-full h-full flex flex-col overflow-hidden bg-slate-950 text-white'
            : 'rounded-2xl bg-slate-950 border border-teal-500/30 p-3.5 shadow-2xl text-white space-y-3'
        }
      >
        {!isCleanRecordingMode && !isFullScreen && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 border-b border-slate-800 pb-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-teal-500/20 border border-teal-400/50 text-teal-300 font-mono font-bold text-[11px]">
                  02. 🎬 MESA DE TRABAJO · STOP-MOTION 3D
                </span>
                <span
                  className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] ${
                    isPlayingScene
                      ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                      : 'bg-amber-500/20 border border-amber-400/50 text-amber-300'
                  }`}
                >
                  {isPlayingScene
                    ? '▶ REPRODUCIENDO ESCENA'
                    : `⏸ PAUSA EN FOTOGRAMA F${activeKeyframeIdx + 1}/8`}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono">
                Coloca y rota tu personaje en el espacio → <strong className="text-teal-300">Guarda Fotograma F1..F8</strong> → Encuadra la cámara o Dron → <strong className="text-emerald-300">Reproducir</strong>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
              <button
                onClick={handleUndoStage}
                disabled={historyCountsUI.undo === 0}
                className={`px-2 py-1.5 rounded-lg border font-bold cursor-pointer ${
                  historyCountsUI.undo > 0
                    ? 'bg-slate-900 hover:bg-slate-800 border-amber-400/50 text-amber-200'
                    : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
                }`}
              >
                ↩ ({historyCountsUI.undo})
              </button>
              <button
                onClick={handleRedoStage}
                disabled={historyCountsUI.redo === 0}
                className={`px-2 py-1.5 rounded-lg border font-bold cursor-pointer ${
                  historyCountsUI.redo > 0
                    ? 'bg-slate-900 hover:bg-slate-800 border-teal-400/50 text-teal-200'
                    : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
                }`}
              >
                ↪ ({historyCountsUI.redo})
              </button>
              <button
                onClick={() => handleLaunchWorkingExample('ejemplo_matrix_bullet_time')}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black flex items-center gap-1 cursor-pointer shadow"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>🟢 Demo Matrix</span>
              </button>
              <button
                onClick={() => handleLaunchWorkingExample('ejemplo_chilena_gol')}
                className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black flex items-center gap-1 cursor-pointer shadow"
              >
                <span>⚽ Demo Chilena</span>
              </button>
              <button
                onClick={() => handleLaunchWorkingExample('ejemplo_sol_toroide_baricentro')}
                className="px-2.5 py-1.5 rounded-lg bg-violet-400 hover:bg-violet-300 text-slate-950 font-black flex items-center gap-1 cursor-pointer shadow"
                title="Sol Toroide Binario (0/1 Luz y Agujero Negro) + Baricentro Júpiter + Ondas Doppler"
              >
                <span>🪐 Sol-Baricentro</span>
              </button>
              <button
                onClick={() => setShowWorkingExamplesModal((v) => !v)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-teal-400/50 text-teal-200 font-bold flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Ejemplos</span>
              </button>
              <button
                onClick={handleExportCompleteSceneJson}
                className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/50 text-cyan-200 font-bold flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Guardar</span>
              </button>
              <button
                onClick={() => sceneJsonInputRef.current?.click()}
                className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/50 text-cyan-200 font-bold flex items-center gap-1 cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Cargar</span>
              </button>
              <input
                ref={sceneJsonInputRef}
                type="file"
                accept=".luct,.json,application/json"
                onChange={handleImportCompleteSceneJson}
                className="hidden"
              />
              <button
                onClick={handleClearStageBlank}
                className="px-2 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-500/50 text-rose-200 font-bold flex items-center gap-1 cursor-pointer"
                title="Dejar el espacio vacío para empezar desde cero"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Vaciar</span>
              </button>
              <button
                onClick={() => setAreEditorPanelsMinimized((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border font-bold cursor-pointer ${
                  areEditorPanelsMinimized
                    ? 'bg-amber-400 text-slate-950 border-white'
                    : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                }`}
                title="Minimiza los paneles de edición inferiores para agrandar la escena 3D"
              >
                {areEditorPanelsMinimized ? '🔼 Mostrar Paneles' : '🔽 Minimizar Paneles'}
              </button>
              <button
                onClick={handleEnterCleanRecording}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-black cursor-pointer"
                title="Oculta menús, líneas de cámara y rejilla para grabar los hologramas flotando natural"
              >
                🎥 Grabar Limpio
              </button>
              <button
                onClick={handleToggleFullScreen}
                className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-teal-400/50 text-teal-200 font-bold cursor-pointer"
                title="Pantalla Completa (ocupa todo el escenario)"
              >
                {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        {theaterToast && !isFullScreen && (
          <div className="px-3 py-1.5 rounded-lg bg-teal-950 border border-teal-400 text-teal-200 font-mono text-xs font-bold flex items-center justify-between">
            <span>{theaterToast}</span>
            <button onClick={() => setTheaterToast(null)} className="text-slate-400 hover:text-white cursor-pointer">✕</button>
          </div>
        )}

        {/* GALERÍA OPCIONAL DE OTROS EJEMPLOS */}
        {showWorkingExamplesModal && !isCleanRecordingMode && !isFullScreen && (
          <div className="p-3 rounded-xl bg-slate-900 border border-teal-400/50 space-y-2 text-xs font-mono">
            <div className="flex items-center justify-between">
              <span className="font-bold text-teal-300">🎬 Escenas de Ejemplo Listas:</span>
              <button
                onClick={() => setShowWorkingExamplesModal(false)}
                className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 cursor-pointer"
              >
                Cerrar ✕
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
              <button
                onClick={() => {
                  handleLaunchWorkingExample('ejemplo_matrix_bullet_time');
                  setShowWorkingExamplesModal(false);
                }}
                className="p-2.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-400/70 text-left cursor-pointer"
              >
                <div className="font-black text-emerald-300">🟢 Matrix Secuencia</div>
                <div className="text-[10px] text-slate-300">Disparo + Esquiva → Choque Aéreo + Dron 180°</div>
              </button>
              <button
                onClick={() => {
                  handleLaunchWorkingExample('ejemplo_chilena_gol');
                  setShowWorkingExamplesModal(false);
                }}
                className="p-2.5 rounded-lg bg-amber-950/80 hover:bg-amber-900 border border-amber-400/70 text-left cursor-pointer"
              >
                <div className="font-black text-amber-300">⚽ Gol de Chilena</div>
                <div className="text-[10px] text-slate-300">Chilena F4 + Estirada Arquero + GOL + Dron</div>
              </button>
              <button
                onClick={() => {
                  handleLaunchWorkingExample('ejemplo_sol_toroide_baricentro');
                  setShowWorkingExamplesModal(false);
                }}
                className="p-2.5 rounded-lg bg-violet-950/80 hover:bg-violet-900 border border-violet-400/70 text-left cursor-pointer"
              >
                <div className="font-black text-violet-300">🪐 Sol Toroide + Baricentro</div>
                <div className="text-[10px] text-slate-300">0/1 Luz y Agujero Negro + Júpiter + Doppler</div>
              </button>
              <button
                onClick={() => {
                  handleLaunchWorkingExample('ejemplo_utero_cilindrico');
                  setShowWorkingExamplesModal(false);
                }}
                className="p-2.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 border border-rose-500/50 text-left cursor-pointer"
              >
                <div className="font-black text-rose-300">🤱 Santuario Materno</div>
                <div className="text-[10px] text-slate-300">Útero 3D central en entorno circular</div>
              </button>
              <button
                onClick={() => {
                  handleLaunchWorkingExample('ejemplo_cruce_4d');
                  setShowWorkingExamplesModal(false);
                }}
                className="p-2.5 rounded-lg bg-cyan-950/60 hover:bg-cyan-900 border border-cyan-500/50 text-left cursor-pointer"
              >
                <div className="font-black text-cyan-300">🚗 Cruce A→B</div>
                <div className="text-[10px] text-slate-300">Auto, Medusa y Escarabajo cruzando</div>
              </button>
              <button
                onClick={() => {
                  handleLaunchWorkingExample('ejemplo_domo_360_ciclo_x');
                  setShowWorkingExamplesModal(false);
                }}
                className="p-2.5 rounded-lg bg-teal-950/60 hover:bg-teal-900 border border-teal-500/50 text-left cursor-pointer"
              >
                <div className="font-black text-teal-300">🌀 Fondo 360°</div>
                <div className="text-[10px] text-slate-300">4 paneles curvos rotando alrededor</div>
              </button>
              <button
                onClick={() => {
                  handleLaunchWorkingExample('ejemplo_cubo_vs_cilindro');
                  setShowWorkingExamplesModal(false);
                }}
                className="p-2.5 rounded-lg bg-amber-950/60 hover:bg-amber-900 border border-amber-500/50 text-left cursor-pointer"
              >
                <div className="font-black text-amber-300">🧊 Escenario 4 Caras</div>
                <div className="text-[10px] text-slate-300">4 paredes planas girando en perspectiva</div>
              </button>
            </div>
          </div>
        )}

        {/* 1. VISOR 3D PRINCIPAL (GRANDE Y SIN OBSTRUCCIONES — 100% PANTALLA EN FULL SCREEN / GRABACIÓN) */}
        <div
          className={`relative overflow-hidden bg-slate-950 ${
            isFullScreen || isCleanRecordingMode
              ? 'flex-1 w-full h-full min-h-0'
              : 'rounded-2xl border border-slate-800 shadow-inner'
          }`}
        >
          {/* Barra superior flotante limpia */}
          {isCleanRecordingMode ? (
            cleanHudState === 'hidden' ? (
              <div className="group absolute top-0 right-0 w-24 h-14 z-30 flex items-start justify-end p-2.5">
                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 bg-slate-950/85 backdrop-blur-md border border-slate-700 rounded-lg px-2 py-1 font-mono text-[10px]">
                  <button
                    onClick={() => setCleanHudState('expanded')}
                    className="px-2 py-0.5 rounded bg-teal-500 text-slate-950 font-black cursor-pointer"
                  >
                    👁️ Barra (H)
                  </button>
                  <button
                    onClick={handleExitCleanRecording}
                    className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ) : cleanHudState === 'minimized' ? (
              <div className="absolute top-2.5 right-2.5 z-30 opacity-30 hover:opacity-100 transition-opacity flex items-center gap-1 bg-slate-950/85 backdrop-blur-md border border-slate-700/80 rounded-lg px-2 py-1 font-mono text-[10px]">
                <button
                  onClick={() =>
                    isPlayingScene ? handlePauseAllScene() : handleResumeAllScene()
                  }
                  className={`px-2 py-0.5 rounded font-black cursor-pointer ${
                    isPlayingScene ? 'bg-amber-400 text-slate-950' : 'bg-emerald-400 text-slate-950'
                  }`}
                  title="Play / Pausa (Espacio)"
                >
                  {isPlayingScene ? '⏸' : '▶'}
                </button>
                <button
                  onClick={() => setCleanHudState('expanded')}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-teal-200 font-bold cursor-pointer"
                  title="Expandir opciones de grabación"
                >
                  🔼
                </button>
                <button
                  onClick={() => setCleanHudState('hidden')}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
                  title="Ocultar todo 0% UI (Tecla H para restaurar)"
                >
                  🙈
                </button>
                <button
                  onClick={handleExitCleanRecording}
                  className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                  title="Salir de grabación (Esc)"
                >
                  ✕
                </button>
              </div>
            ) : (
              <div className="absolute top-3 right-3 z-30 flex flex-wrap items-center gap-1.5 bg-slate-950/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-2.5 py-1.5 font-mono text-[11px] shadow-2xl">
                <button
                  onClick={() =>
                    isPlayingScene ? handlePauseAllScene() : handleResumeAllScene()
                  }
                  className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${
                    isPlayingScene
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-emerald-400 text-slate-950'
                  }`}
                  title="Atajo: Barra Espaciadora"
                >
                  {isPlayingScene ? '⏸ Pausa' : '▶ Reproducir'}
                </button>
                <button
                  onClick={() => {
                    setEyeModeActorId(null);
                    setCameraViewSource((prev) =>
                      prev === 'drone_lens' ? 'outside_director' : 'drone_lens'
                    );
                  }}
                  className={`px-2.5 py-1 rounded-lg border font-black cursor-pointer ${
                    cameraViewSource === 'drone_lens'
                      ? 'bg-cyan-400 text-slate-950 border-white'
                      : 'bg-slate-900 hover:bg-slate-800 text-cyan-200 border-cyan-500/40'
                  }`}
                >
                  {cameraViewSource === 'drone_lens' ? '🚁 Dron ON' : '🎥 Afuera'}
                </button>
                <button
                  onClick={() => setHideCameraGuideLines((v) => !v)}
                  className={`px-2 py-1 rounded-lg border font-bold cursor-pointer ${
                    hideCameraGuideLines || naturalFloatingMode
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                  title="Quitar líneas de cámara, órbitas, proyector y dron"
                >
                  {hideCameraGuideLines || naturalFloatingMode ? '🚫 Líneas OFF' : '〰️ Líneas ON'}
                </button>
                <button
                  onClick={() => setNaturalFloatingMode((v) => !v)}
                  className={`px-2 py-1 rounded-lg border font-bold cursor-pointer ${
                    naturalFloatingMode
                      ? 'bg-indigo-400 text-slate-950 border-white'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                  title="Ocultar rejilla, fondos y sombras para dejar solo hologramas flotando natural"
                >
                  {naturalFloatingMode ? '🌌 Flotar Natural ON' : '🌌 Flotar Natural OFF'}
                </button>
                <button
                  onClick={() => setShowActorLabels((v) => !v)}
                  className={`px-2 py-1 rounded-lg border font-bold cursor-pointer ${
                    showActorLabels
                      ? 'bg-violet-400 text-slate-950 border-white'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  🏷️ {showActorLabels ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={handleToggleFullScreen}
                  className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-teal-500/40 text-teal-200 font-bold cursor-pointer"
                  title="Pantalla Completa del navegador"
                >
                  {isFullScreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => setCleanHudState('minimized')}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
                  title="Minimizar esta barra a un botón discreto en la esquina"
                >
                  🔽 Minimizar
                </button>
                <button
                  onClick={() => setCleanHudState('hidden')}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-200 font-bold cursor-pointer"
                  title="Ocultar toda la interfaz para grabar limpio (Pulsa H para volver a verla)"
                >
                  🙈 Ocultar UI (H)
                </button>
                <button
                  onClick={handleExitCleanRecording}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                  title="Salir del modo grabación (Esc)"
                >
                  ✕ Salir
                </button>
              </div>
            )
          ) : (
            <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none font-mono text-[11px]">
              <div className="px-3 py-1 rounded-lg bg-slate-950/85 border border-teal-500/40 text-teal-200 flex items-center gap-2 pointer-events-auto">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isPlayingScene ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                  }`}
                />
                <span className="font-bold">
                  Fotograma F{activeKeyframeIdx + 1}/8 · {activeExampleTitle}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-950/90 border border-cyan-500/40 pointer-events-auto shadow-lg">
                <button
                  onClick={() => {
                    setEyeModeActorId(null);
                    setCameraViewSource('outside_director');
                  }}
                  className={`px-2.5 py-1 rounded-lg font-extrabold cursor-pointer transition ${
                    !eyeModeActorId && cameraViewSource === 'outside_director'
                      ? 'bg-teal-400 text-slate-950'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  🎥 Cámara de Afuera
                </button>
                <button
                  onClick={() => {
                    setEyeModeActorId(null);
                    setCameraViewSource('drone_lens');
                  }}
                  className={`px-2.5 py-1 rounded-lg font-extrabold cursor-pointer transition ${
                    !eyeModeActorId && cameraViewSource === 'drone_lens'
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-slate-900 border border-cyan-500/50 text-cyan-200 hover:bg-cyan-950'
                  }`}
                >
                  🚁 Vista del Dron
                </button>
                {actors
                  .filter((a) => a.visionAssigned)
                  .slice(0, 3)
                  .map((va) => (
                    <button
                      key={va.id}
                      onClick={() => setEyeModeActorId(va.id)}
                      className={`px-2 py-1 rounded-lg border font-extrabold cursor-pointer transition text-[10px] ${
                        eyeModeActorId === va.id
                          ? 'bg-amber-400 text-slate-950 border-white'
                          : 'bg-slate-900 border-amber-500/40 text-amber-200 hover:bg-amber-950'
                      }`}
                      title={`Ver desde nodo interno de ${va.name}`}
                    >
                      👁️ {va.name.replace(/^[^\s]+\s*/, '').slice(0, 14)}
                    </button>
                  ))}
                <button
                  onClick={() => setShowActorLabels((v) => !v)}
                  className={`px-2 py-1 rounded-lg border font-bold cursor-pointer transition text-[10px] ${
                    showActorLabels
                      ? 'bg-violet-400 text-slate-950 border-white'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                  title="Mostrar u ocultar etiquetas 3D flotantes con el nombre de cada capa"
                >
                  🏷️ Etiquetas {showActorLabels ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={() => setHideCameraGuideLines((v) => !v)}
                  className={`px-2 py-1 rounded-lg border font-bold cursor-pointer transition text-[10px] ${
                    hideCameraGuideLines || naturalFloatingMode
                      ? 'bg-emerald-400 text-slate-950 border-white'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                  title="Quitar líneas de cámara, órbitas, rayos y cono del proyector"
                >
                  {hideCameraGuideLines || naturalFloatingMode ? '🚫 Líneas OFF' : '〰️ Líneas ON'}
                </button>
                <button
                  onClick={() => setNaturalFloatingMode((v) => !v)}
                  className={`px-2 py-1 rounded-lg border font-bold cursor-pointer transition text-[10px] ${
                    naturalFloatingMode
                      ? 'bg-indigo-400 text-slate-950 border-white'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                  title="Oculta rejilla, fondos y guías para dejar solo los hologramas flotando natural"
                >
                  🌌 Natural {naturalFloatingMode ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={() =>
                    isPlayingScene ? handlePauseAllScene() : handleResumeAllScene()
                  }
                  className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${
                    isPlayingScene
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-emerald-400 text-slate-950'
                  }`}
                >
                  {isPlayingScene ? '⏸ Pausar' : '▶ Play'}
                </button>
                {isFullScreen && (
                  <button
                    onClick={handleEnterCleanRecording}
                    className="px-2 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-black cursor-pointer"
                    title="Ocultar barras y líneas para grabar"
                  >
                    🎥 Grabar
                  </button>
                )}
                <button
                  onClick={handleToggleFullScreen}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-teal-400/50 text-teal-200 font-bold flex items-center gap-1 cursor-pointer"
                  title={isFullScreen ? 'Salir de Pantalla Completa (Esc)' : 'Ver Escenario en Pantalla Completa'}
                >
                  {isFullScreen ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5" />
                      <span>Salir</span>
                    </>
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Lienzo WebGL */}
          <div
            ref={mountRef}
            className={`w-full ${
              isFullScreen || isCleanRecordingMode
                ? 'h-full'
                : areEditorPanelsMinimized
                ? 'h-[74vh]'
                : 'h-[450px] sm:h-[520px]'
            } cursor-grab active:cursor-grabbing`}
          />

          {/* Lectura inferior en modo normal o barra compacta Stop-Motion en Full Screen */}
          {!isCleanRecordingMode && isFullScreen && (
            <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 font-mono text-[10px]">
              <div className="flex items-center gap-1">
                {Array.from({ length: 8 }, (_, k) => (
                  <button
                    key={k}
                    onClick={() => {
                      setIsPlayingScene(false);
                      setActiveKeyframeIdx(k);
                      setMicroStep(Math.floor((k / 8) * totalCycleSteps));
                    }}
                    className={`px-2 py-1 rounded border font-bold cursor-pointer ${
                      activeKeyframeIdx === k
                        ? 'bg-amber-400 text-slate-950 border-white'
                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-teal-400'
                    }`}
                  >
                    F{k + 1}
                  </button>
                ))}
              </div>
              <div className="flex-1 min-w-[140px] max-w-md px-2">
                <input
                  type="range"
                  min={0}
                  max={totalCycleSteps - 1}
                  value={Math.floor(microStep)}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setIsPlayingScene(false);
                    setMicroStep(val);
                    setActiveKeyframeIdx(Math.floor(((val / totalCycleSteps) * 8) % 8));
                  }}
                  className="w-full accent-teal-400 cursor-pointer"
                />
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    setSlowMoDivision(1);
                    setMicroStep(currentStep504);
                  }}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    slowMoDivision === 1
                      ? 'bg-teal-400 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-300'
                  }`}
                >
                  1x
                </button>
                <button
                  onClick={() => {
                    setSlowMoDivision(8);
                    setMicroStep(currentStep504 * 8);
                  }}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    slowMoDivision === 8
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-300'
                  }`}
                >
                  ÷8 Cine
                </button>
                <button
                  onClick={() => {
                    setSlowMoDivision(64);
                    setMicroStep(currentStep504 * 64);
                  }}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    slowMoDivision === 64
                      ? 'bg-emerald-400 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-300'
                  }`}
                >
                  ÷64
                </button>
              </div>
            </div>
          )}

          {!isCleanRecordingMode && !isFullScreen && (
            <div className="absolute bottom-2.5 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none text-[10px] font-mono">
              <div className="px-2.5 py-1 rounded bg-slate-950/85 border border-slate-800 text-slate-300">
                Personaje Activo:{' '}
                <strong className="text-teal-300">{selectedActor?.name || 'Ninguno'}</strong>
                {selectedActor && (
                  <span>
                    {' '}
                    (X:{activePose.posX.toFixed(1)} · Y:{activePose.posY.toFixed(1)} · Z:{activePose.posZ.toFixed(1)} · Giro Y:{activePose.rotY}°)
                  </span>
                )}
              </div>
              <div className="px-2.5 py-1 rounded bg-slate-950/85 border border-slate-800 text-slate-400">
                {cameraViewSource === 'drone_lens'
                  ? 'Viendo a través del Dron · Cambia a Cámara de Afuera para mover libremente'
                  : 'Click Izquierdo: Orbitar · Rueda: Zoom · Click Derecho: Mover cámara'}
              </div>
            </div>
          )}
        </div>

        {/* 2. BARRA STOP-MOTION DE LOS 8 FOTOGRAMAS (F1..F8) */}
        {!isCleanRecordingMode && !isFullScreen && !areEditorPanelsMinimized && (
          <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2.5 font-mono">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() =>
                    isPlayingScene ? handlePauseAllScene() : handleResumeAllScene()
                  }
                  className={`px-3.5 py-2 rounded-lg font-black text-xs flex items-center gap-1.5 cursor-pointer transition ${
                    isPlayingScene
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                  }`}
                >
                  {isPlayingScene ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pausar Escena</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Reproducir Escena</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleSaveCurrentStationAndAdvance}
                  className="px-3 py-2 rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 font-black text-xs cursor-pointer"
                  title="Guarda la postura actual en este fotograma y avanza al siguiente"
                >
                  📸 Guardar F{activeKeyframeIdx + 1} → F{((activeKeyframeIdx + 1) % 8) + 1}
                </button>

                <button
                  onClick={handleSaveAsStartPoseA}
                  className="px-2.5 py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400 text-cyan-200 font-bold text-[11px] cursor-pointer"
                >
                  📍 Inicio (A)
                </button>

                <button
                  onClick={handleSaveAsEndPoseBAndConnect}
                  className="px-2.5 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400 text-amber-200 font-bold text-[11px] cursor-pointer"
                >
                  🏁 Fin (B) y Animar
                </button>

                <button
                  onClick={() => setCopiedPoseClipboard({ ...activePose })}
                  className="px-2 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer"
                >
                  📋 Copiar Pose
                </button>

                <button
                  onClick={() => {
                    if (!copiedPoseClipboard) return;
                    pushUndoSnapshot();
                    handleUpdateSelectedActorKeyframe(copiedPoseClipboard);
                  }}
                  disabled={!copiedPoseClipboard}
                  className={`px-2 py-2 rounded-lg border text-[11px] font-bold cursor-pointer ${
                    copiedPoseClipboard
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
                  }`}
                >
                  📌 Pegar Pose
                </button>

                <button
                  onClick={() => {
                    if (!selectedActor) return;
                    pushUndoSnapshot();
                    setActors((prev) =>
                      prev.map((a) =>
                        a.id === selectedActor.id
                          ? {
                              ...a,
                              spatialKeyframes: a.spatialKeyframes.map(() => ({
                                ...activePose,
                              })),
                            }
                          : a
                      )
                    );
                  }}
                  className="px-2 py-2 rounded-lg bg-purple-950/70 hover:bg-purple-900 border border-purple-400/50 text-purple-200 text-[11px] font-bold cursor-pointer"
                  title="Copia esta posición y rotación a los 8 fotogramas F1..F8"
                >
                  ⚡ Fijar F1..F8
                </button>
              </div>

              <div className="flex items-center rounded-lg bg-slate-950 border border-slate-800 p-0.5 text-[11px]">
                <button
                  onClick={() => {
                    setSlowMoDivision(1);
                    setMicroStep(currentStep504);
                  }}
                  className={`px-2 py-1 rounded-md cursor-pointer ${
                    slowMoDivision === 1
                      ? 'bg-teal-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  1x Rápido
                </button>
                <button
                  onClick={() => {
                    setSlowMoDivision(8);
                    setMicroStep(currentStep504 * 8);
                  }}
                  className={`px-2 py-1 rounded-md cursor-pointer ${
                    slowMoDivision === 8
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  ÷8 Cine (Matrix)
                </button>
                <button
                  onClick={() => {
                    setSlowMoDivision(64);
                    setMicroStep(currentStep504 * 64);
                  }}
                  className={`px-2 py-1 rounded-md cursor-pointer ${
                    slowMoDivision === 64
                      ? 'bg-emerald-400 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  ÷64 Ultra Lento
                </button>
              </div>
            </div>

            <input
              type="range"
              min={0}
              max={totalCycleSteps - 1}
              value={Math.floor(microStep)}
              onChange={(e) => {
                const val = Number(e.target.value);
                setIsPlayingScene(false);
                setMicroStep(val);
                setActiveKeyframeIdx(Math.floor(((val / totalCycleSteps) * 8) % 8));
              }}
              className="w-full accent-teal-400 cursor-pointer"
            />

            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {Array.from({ length: 8 }, (_, k) => {
                const isActive = activeKeyframeIdx === k;
                const activeCountAtK = actors.filter(
                  (a) => a.visible && a.spatialKeyframes[k]?.visible !== false
                ).length;
                return (
                  <button
                    key={k}
                    onClick={() => {
                      setIsPlayingScene(false);
                      setActiveKeyframeIdx(k);
                      setMicroStep(Math.floor((k / 8) * totalCycleSteps));
                    }}
                    className={`p-1.5 rounded-lg border text-center cursor-pointer transition ${
                      isActive
                        ? 'bg-amber-400/20 border-amber-400 text-amber-300 font-black'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-[11px]">Fotograma F{k + 1}</div>
                    <div className="text-[9px] text-slate-500">
                      {activeCountAtK} en escena
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. CONTROLES ORDENADOS: PERSONAJES | MOVER & ROTAR (PLASTILINA) | CÁMARA, DRON & ESPACIO */}
        {!isCleanRecordingMode && !isFullScreen && !areEditorPanelsMinimized && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 font-mono text-xs">
            {/* BLOQUE A (4 COLS): PERSONAJES Y OBJETOS EN ESCENA */}
            <div className="lg:col-span-4 p-3 rounded-xl bg-slate-900/95 border border-teal-500/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-teal-300 uppercase flex items-center gap-1.5 text-[11px]">
                  <Layers className="w-4 h-4 text-teal-400" />
                  <span>1. Personajes y Objetos ({actors.length})</span>
                </span>
                <button
                  onClick={handleImportAllFromHoja04}
                  className="px-2 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400 text-cyan-200 font-bold text-[10px] cursor-pointer"
                  title="Importar hologramas o NPCs creados en Hoja 1 y Hoja 3"
                >
                  📥 Traer Hojas 1 / 3
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[10px]">
                <button
                  onClick={() =>
                    handleAddNpcPostureToScene('normal_caminar', 'Personaje')
                  }
                  className="py-1.5 px-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-500/50 text-emerald-200 font-bold cursor-pointer"
                >
                  + 🤖 Personaje
                </button>
                <button
                  onClick={() =>
                    handleAddNpcPostureToScene('patada_aerea', 'Salto/Patada')
                  }
                  className="py-1.5 px-1.5 rounded-lg bg-amber-950/70 hover:bg-amber-900 border border-amber-500/50 text-amber-200 font-bold cursor-pointer"
                >
                  + 🥋 Salto
                </button>
                <button
                  onClick={handleAddQuickDroneActor}
                  className="py-1.5 px-1.5 rounded-lg bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-400/70 text-cyan-200 font-black cursor-pointer"
                  title="Agrega un Dron modelo listo para mover en F1..F8 con Visión Asignada"
                >
                  + 🚁 Dron
                </button>
                <button
                  onClick={() =>
                    handleAddPresetActorToScene('balon_futbol', 'Balón 3D', '#ffffff')
                  }
                  className="py-1.5 px-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-cyan-200 font-bold cursor-pointer"
                >
                  + ⚽ Balón
                </button>
              </div>

              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {actors.map((actor) => {
                  const isSel = actor.id === selectedActorId;
                  return (
                    <div
                      key={actor.id}
                      onClick={() => setSelectedActorId(actor.id)}
                      className={`p-2 rounded-lg border space-y-1.5 cursor-pointer transition ${
                        isSel
                          ? 'bg-teal-950/60 border-teal-400'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: actor.accentHex }}
                          />
                          <span className="font-bold text-[11px] text-white truncate">
                            {actor.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActors((prev) =>
                                prev.map((a) =>
                                  a.id === actor.id
                                    ? {
                                        ...a,
                                        visionAssigned: !a.visionAssigned,
                                        visionNodeAnchor: a.visionNodeAnchor || 'head',
                                      }
                                    : a
                                )
                              );
                            }}
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-bold cursor-pointer ${
                              actor.visionAssigned
                                ? 'bg-amber-400 text-slate-950 border-white'
                                : 'bg-slate-900 border-slate-700 text-amber-200'
                            }`}
                            title="Asignar Visión desde un nodo dentro de este elemento"
                          >
                            👁️
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              pushUndoSnapshot();
                              setActors((prev) =>
                                prev.map((a) =>
                                  a.id === actor.id
                                    ? { ...a, freezeInTime: !a.freezeInTime }
                                    : a
                                )
                              );
                            }}
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-bold cursor-pointer ${
                              actor.freezeInTime
                                ? 'bg-cyan-400 text-slate-950 border-white'
                                : 'bg-slate-900 border-slate-700 text-cyan-200'
                            }`}
                            title="Congelar postura en el tiempo"
                          >
                            ❄️
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDuplicateActorAsNextPosture(actor.id);
                            }}
                            className="px-1.5 py-0.5 rounded bg-indigo-950 hover:bg-indigo-900 border border-indigo-400/60 text-indigo-200 text-[9px] font-bold cursor-pointer flex items-center gap-0.5"
                            title="Duplicar personaje como siguiente postura desde este fotograma"
                          >
                            <Copy className="w-2.5 h-2.5" />
                            <span>Clonar</span>
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActors((prev) =>
                                prev.map((a) =>
                                  a.id === actor.id ? { ...a, visible: !a.visible } : a
                                )
                              );
                            }}
                            className="p-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 cursor-pointer"
                            title="Mostrar/Ocultar"
                          >
                            {actor.visible ? (
                              <Eye className="w-3 h-3 text-teal-400" />
                            ) : (
                              <EyeOff className="w-3 h-3 text-slate-500" />
                            )}
                          </button>
                          {actors.length > 1 && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                pushUndoSnapshot();
                                setActors((prev) => prev.filter((a) => a.id !== actor.id));
                              }}
                              className="p-0.5 rounded bg-slate-900 border border-slate-800 text-rose-400 hover:bg-rose-950 cursor-pointer"
                              title="Quitar de escena"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Interruptores por fotograma F1..F8 para mostrar o relevar este personaje */}
                      <div className="grid grid-cols-8 gap-1">
                        {Array.from({ length: 8 }, (_, kIdx) => {
                          const kf = actor.spatialKeyframes[kIdx] || actor.spatialKeyframes[0];
                          const isVis = actor.visible && kf?.visible !== false;
                          const isCur = kIdx === activeKeyframeIdx;
                          return (
                            <button
                              key={kIdx}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedActorId(actor.id);
                                handleToggleActorStationVisibility(actor.id, kIdx);
                              }}
                              className={`py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                                isVis
                                  ? isCur
                                    ? 'bg-emerald-400 text-slate-950 border-white'
                                    : 'bg-emerald-500/20 text-emerald-200 border-emerald-500/50'
                                  : isCur
                                  ? 'bg-rose-950 text-rose-300 border-amber-400'
                                  : 'bg-slate-900 text-slate-500 border-slate-800'
                              }`}
                              title={`Encender o apagar en Fotograma F${kIdx + 1}`}
                            >
                              F{kIdx + 1}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* BLOQUE B (4 COLS): MOVER, ROTAR Y POSTURA DEL PERSONAJE SELECCIONADO */}
            <div className="lg:col-span-4 p-3 rounded-xl bg-slate-900/95 border border-amber-500/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-amber-300 uppercase flex items-center gap-1.5 text-[11px]">
                  <Sliders className="w-4 h-4 text-amber-400" />
                  <span>2. Mover y Rotar (F{activeKeyframeIdx + 1})</span>
                </span>
                {selectedActor && (
                  <button
                    onClick={() =>
                      handleUpdateSelectedActorKeyframe({
                        visible: activePose.visible === false ? true : false,
                      })
                    }
                    className={`px-2 py-0.5 rounded border text-[10px] font-extrabold cursor-pointer ${
                      activePose.visible === false
                        ? 'bg-rose-500/30 border-rose-400 text-rose-200'
                        : 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    }`}
                  >
                    {activePose.visible === false
                      ? `🙈 Apagado en F${activeKeyframeIdx + 1}`
                      : `👁️ Visible en F${activeKeyframeIdx + 1}`}
                  </button>
                )}
              </div>

              {selectedActor ? (
                <>
                  <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[10px]">
                    <div>
                      <div className="flex justify-between text-slate-300">
                        <span>Posición X (Izq/Der)</span>
                        <strong className="text-teal-300">{activePose.posX.toFixed(1)}</strong>
                      </div>
                      <input
                        type="range"
                        min={-12.0}
                        max={12.0}
                        step={0.1}
                        value={activePose.posX}
                        onChange={(e) =>
                          handleUpdateSelectedActorKeyframe({ posX: Number(e.target.value) })
                        }
                        className="w-full accent-teal-400 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-300">
                        <span>Altura Y (Sube/Baja)</span>
                        <strong className="text-teal-300">{activePose.posY.toFixed(1)}</strong>
                      </div>
                      <input
                        type="range"
                        min={-4.0}
                        max={8.0}
                        step={0.1}
                        value={activePose.posY}
                        onChange={(e) =>
                          handleUpdateSelectedActorKeyframe({ posY: Number(e.target.value) })
                        }
                        className="w-full accent-teal-400 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-300">
                        <span>Profundidad Z</span>
                        <strong className="text-teal-300">{activePose.posZ.toFixed(1)}</strong>
                      </div>
                      <input
                        type="range"
                        min={-12.0}
                        max={12.0}
                        step={0.1}
                        value={activePose.posZ}
                        onChange={(e) =>
                          handleUpdateSelectedActorKeyframe({ posZ: Number(e.target.value) })
                        }
                        className="w-full accent-teal-400 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-300">
                        <span>Tamaño</span>
                        <strong className="text-cyan-300">{activePose.scale.toFixed(2)}x</strong>
                      </div>
                      <input
                        type="range"
                        min={0.3}
                        max={3.0}
                        step={0.05}
                        value={activePose.scale}
                        onChange={(e) =>
                          handleUpdateSelectedActorKeyframe({ scale: Number(e.target.value) })
                        }
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-300">
                        <span>Giro Y (Mirar a...)</span>
                        <strong className="text-amber-300">{activePose.rotY}°</strong>
                      </div>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        step={5}
                        value={activePose.rotY}
                        onChange={(e) =>
                          handleUpdateSelectedActorKeyframe({ rotY: Number(e.target.value) })
                        }
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-300">
                        <span>Inclinación X</span>
                        <strong className="text-rose-300">{activePose.rotX ?? 0}°</strong>
                      </div>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        step={5}
                        value={activePose.rotX ?? 0}
                        onChange={(e) =>
                          handleUpdateSelectedActorKeyframe({ rotX: Number(e.target.value) })
                        }
                        className="w-full accent-rose-400 cursor-pointer"
                      />
                    </div>
                    <div className="col-span-2">
                      <div className="flex justify-between text-slate-300">
                        <span>Voltereta Z</span>
                        <strong className="text-violet-300">{activePose.rotZ ?? 0}°</strong>
                      </div>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        step={5}
                        value={activePose.rotZ ?? 0}
                        onChange={(e) =>
                          handleUpdateSelectedActorKeyframe({ rotZ: Number(e.target.value) })
                        }
                        className="w-full accent-violet-400 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Atajos de rotación y congelado */}
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() =>
                          handleUpdateSelectedActorKeyframe({
                            rotY: (((activePose.rotY - 90 + 180) % 360) + 360) % 360 - 180,
                          })
                        }
                        className="px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-amber-500/40 text-amber-200 font-bold cursor-pointer"
                      >
                        ↺ -90°
                      </button>
                      <button
                        onClick={() =>
                          handleUpdateSelectedActorKeyframe({ rotX: 0, rotY: 0, rotZ: 0 })
                        }
                        className="px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold cursor-pointer"
                      >
                        ⟲ 0°
                      </button>
                      <button
                        onClick={() =>
                          handleUpdateSelectedActorKeyframe({
                            rotY: (((activePose.rotY + 90 + 180) % 360) + 360) % 360 - 180,
                          })
                        }
                        className="px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-amber-500/40 text-amber-200 font-bold cursor-pointer"
                      >
                        ↻ +90°
                      </button>
                    </div>

                    <button
                      onClick={() =>
                        setActors((prev) =>
                          prev.map((a) =>
                            a.id === selectedActor.id
                              ? { ...a, freezeInTime: !a.freezeInTime }
                              : a
                          )
                        )
                      }
                      className={`px-2 py-1 rounded border font-extrabold cursor-pointer ${
                        selectedActor.freezeInTime || activePose.freezeTime
                          ? 'bg-cyan-400 text-slate-950 border-white'
                          : 'bg-slate-950 border-cyan-500/50 text-cyan-200'
                      }`}
                    >
                      {selectedActor.freezeInTime || activePose.freezeTime
                        ? '❄️ Pose Congelada ON'
                        : '❄️ Congelar Pose'}
                    </button>
                  </div>

                  {/* Selector de Textura / Estilo Holográfico por Elemento */}
                  <div className="p-2 rounded-lg bg-violet-950/40 border border-violet-500/40 space-y-1 text-[10px]">
                    <div className="font-bold text-violet-300">
                      🎨 Textura y Estilo Holográfico:
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'points_glow', label: '✨ Puntos' },
                          { id: 'holo_wire_net', label: '🕸️ Red Holo' },
                          { id: 'solid_voxel_tex', label: '🧊 Textura / Vóxel' },
                        ] as const
                      ).map((stMode) => {
                        const isCel = CELESTIAL_VIEW_KINDS.has(selectedActor.kind);
                        const activeMode: HoloVisualStyleMode =
                          selectedActor.holoVisualStyle ||
                          (isCel ? 'solid_voxel_tex' : 'points_glow');
                        return (
                          <button
                            key={stMode.id}
                            onClick={() =>
                              setActors((prev) =>
                                prev.map((a) =>
                                  a.id === selectedActor.id
                                    ? { ...a, holoVisualStyle: stMode.id }
                                    : a
                                )
                              )
                            }
                            className={`px-1.5 py-1 rounded border font-bold cursor-pointer ${
                              activeMode === stMode.id
                                ? 'bg-violet-400 text-slate-950 border-white'
                                : 'bg-slate-950 border-slate-700 text-slate-300'
                            }`}
                          >
                            {stMode.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Postura de cuerpo si es Personaje NPC */}
                  {selectedActor.kind === 'npc_articulado' && (
                    <div className="p-2 rounded-lg bg-emerald-950/50 border border-emerald-500/40 space-y-1.5 text-[10px]">
                      <div className="font-bold text-emerald-300">🦾 Postura Base del Personaje:</div>
                      <div className="flex flex-wrap gap-1">
                        {(
                          [
                            { id: 'manual_libre', label: '🖐️ Manual Libre' },
                            { id: 'normal_caminar', label: '🚶 Caminar' },
                            { id: 'esquivar_matrix', label: '🟢 Esquivar' },
                            { id: 'patada_aerea', label: '🥋 Patada Aérea' },
                            { id: 'chilena_gol', label: '⚽ Chilena' },
                            { id: 'arquero_estirada', label: '🧤 Arquero' },
                            { id: 'cojear', label: '🦵 Cojear' },
                            { id: 'caer', label: '⬇️ Caer' },
                          ] as const
                        ).map((m) => (
                          <button
                            key={m.id}
                            onClick={() =>
                              setActors((prev) =>
                                prev.map((a) =>
                                  a.id === selectedActor.id
                                    ? {
                                        ...a,
                                        internalPulsePlaying: true,
                                        freezeInTime: m.id === 'patada_aerea',
                                        npcConfig: {
                                          presetId: a.npcConfig?.presetId || 'humanoide_3d',
                                          tibiaLeftLen: a.npcConfig?.tibiaLeftLen ?? 0.35,
                                          tibiaRightLen: a.npcConfig?.tibiaRightLen ?? 0.35,
                                          motionMode: m.id as NpcMotionMode,
                                          assignedVerbs: a.npcConfig?.assignedVerbs || [],
                                        },
                                      }
                                    : a
                                )
                              )
                            }
                            className={`px-2 py-1 rounded border font-bold cursor-pointer ${
                              (selectedActor.npcConfig?.motionMode || 'normal_caminar') === m.id
                                ? 'bg-emerald-400 text-slate-950 border-white'
                                : 'bg-slate-950 border-slate-700 text-slate-300'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* CONTROL MANUAL POR FOTOGRAMA (F1..F8): MOVER BRAZOS, PIES Y TORSO MATRIX */}
                  <div className="p-2 rounded-lg bg-cyan-950/40 border border-cyan-500/40 space-y-1.5 text-[10px]">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-bold text-cyan-300">
                        🦴 Mover Brazos, Pies y Torso (en F{activeKeyframeIdx + 1}):
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() =>
                            handleUpdateSelectedActorKeyframe({
                              limbPose: {
                                torsoLeanDeg: 78,
                                armLeftDeg: 65,
                                armRightDeg: 65,
                                legLeftDeg: -22,
                                legRightDeg: -22,
                              },
                            })
                          }
                          className="px-1.5 py-0.5 rounded bg-emerald-950 hover:bg-emerald-900 border border-emerald-400/60 text-emerald-200 font-bold cursor-pointer"
                          title="Aplicar arco Matrix manual en este fotograma"
                        >
                          🟢 Arquear Matrix
                        </button>
                        <button
                          onClick={() =>
                            handleUpdateSelectedActorKeyframe({
                              limbPose: {
                                torsoLeanDeg: 18,
                                armLeftDeg: 75,
                                armRightDeg: -45,
                                legLeftDeg: -40,
                                legRightDeg: 85,
                              },
                            })
                          }
                          className="px-1.5 py-0.5 rounded bg-amber-950 hover:bg-amber-900 border border-amber-400/60 text-amber-200 font-bold cursor-pointer"
                          title="Aplicar patada aérea Matrix manual en este fotograma"
                        >
                          🥋 Patada
                        </button>
                        <button
                          onClick={() =>
                            handleUpdateSelectedActorKeyframe({
                              limbPose: {
                                torsoLeanDeg: 0,
                                armLeftDeg: 0,
                                armRightDeg: 0,
                                legLeftDeg: 0,
                                legRightDeg: 0,
                              },
                            })
                          }
                          className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-300 cursor-pointer"
                        >
                          ⟲ 0°
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <div className="flex justify-between text-slate-300">
                          <span>✋ Brazo Izq</span>
                          <strong className="text-cyan-300">
                            {activePose.limbPose?.armLeftDeg ?? 0}°
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={-120}
                          max={120}
                          step={5}
                          value={activePose.limbPose?.armLeftDeg ?? 0}
                          onChange={(e) =>
                            handleUpdateSelectedActorKeyframe({
                              limbPose: {
                                ...activePose.limbPose,
                                armLeftDeg: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-300">
                          <span>🤚 Brazo Der</span>
                          <strong className="text-cyan-300">
                            {activePose.limbPose?.armRightDeg ?? 0}°
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={-120}
                          max={120}
                          step={5}
                          value={activePose.limbPose?.armRightDeg ?? 0}
                          onChange={(e) =>
                            handleUpdateSelectedActorKeyframe({
                              limbPose: {
                                ...activePose.limbPose,
                                armRightDeg: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-300">
                          <span>🦶 Pie Izq</span>
                          <strong className="text-emerald-300">
                            {activePose.limbPose?.legLeftDeg ?? 0}°
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={-110}
                          max={110}
                          step={5}
                          value={activePose.limbPose?.legLeftDeg ?? 0}
                          onChange={(e) =>
                            handleUpdateSelectedActorKeyframe({
                              limbPose: {
                                ...activePose.limbPose,
                                legLeftDeg: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-emerald-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-300">
                          <span>🦶 Pie Der</span>
                          <strong className="text-emerald-300">
                            {activePose.limbPose?.legRightDeg ?? 0}°
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={-110}
                          max={110}
                          step={5}
                          value={activePose.limbPose?.legRightDeg ?? 0}
                          onChange={(e) =>
                            handleUpdateSelectedActorKeyframe({
                              limbPose: {
                                ...activePose.limbPose,
                                legRightDeg: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-emerald-400 cursor-pointer"
                        />
                      </div>
                      <div className="col-span-2">
                        <div className="flex justify-between text-slate-300">
                          <span>🧍 Arquear Espalda / Torso (Efecto Matrix)</span>
                          <strong className="text-amber-300">
                            {activePose.limbPose?.torsoLeanDeg ?? 0}°
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={-85}
                          max={85}
                          step={5}
                          value={activePose.limbPose?.torsoLeanDeg ?? 0}
                          onChange={(e) =>
                            handleUpdateSelectedActorKeyframe({
                              limbPose: {
                                ...activePose.limbPose,
                                torsoLeanDeg: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Asignar Visión desde un Nodo dentro de este Personaje / Holograma / Dron */}
                  <div className="p-2 rounded-lg bg-amber-950/40 border border-amber-500/40 space-y-1.5 text-[10px]">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-bold text-amber-300">
                        👁️ Visión desde Nodo Interno:
                      </span>
                      <button
                        onClick={() =>
                          setActors((prev) =>
                            prev.map((a) =>
                              a.id === selectedActor.id
                                ? {
                                    ...a,
                                    visionAssigned: !a.visionAssigned,
                                    visionNodeAnchor: a.visionNodeAnchor || 'head',
                                  }
                                : a
                            )
                          )
                        }
                        className={`px-2 py-0.5 rounded border font-black cursor-pointer ${
                          selectedActor.visionAssigned
                            ? 'bg-amber-400 text-slate-950 border-white'
                            : 'bg-slate-950 border-amber-500/50 text-amber-200'
                        }`}
                      >
                        {selectedActor.visionAssigned
                          ? '✅ Visión Asignada'
                          : '👁️ Asignar Visión'}
                      </button>
                    </div>
                    {selectedActor.visionAssigned && (
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          {(
                            [
                              { id: 'head', label: 'Cabeza/Lente' },
                              { id: 'center', label: 'Centro' },
                              { id: 'hand', label: 'Mano' },
                              { id: 'foot', label: 'Pie' },
                            ] as const
                          ).map((nd) => (
                            <button
                              key={nd.id}
                              onClick={() =>
                                setActors((prev) =>
                                  prev.map((a) =>
                                    a.id === selectedActor.id
                                      ? { ...a, visionNodeAnchor: nd.id }
                                      : a
                                  )
                                )
                              }
                              className={`px-1.5 py-0.5 rounded border font-bold cursor-pointer ${
                                (selectedActor.visionNodeAnchor || 'head') === nd.id
                                  ? 'bg-cyan-400 text-slate-950 border-white'
                                  : 'bg-slate-950 border-slate-700 text-slate-300'
                              }`}
                            >
                              {nd.label}
                            </button>
                          ))}
                        </div>
                        <button
                          onClick={() => setEyeModeActorId(selectedActor.id)}
                          className="px-2 py-0.5 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black cursor-pointer"
                        >
                          🎥 Ver Ahora
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="p-4 text-center text-slate-500">
                  Agrega o selecciona un personaje en el bloque 1.
                </div>
              )}
            </div>

            {/* BLOQUE C (4 COLS): CÁMARA, DRON Y ESPACIO */}
            <div className="lg:col-span-4 p-3 rounded-xl bg-slate-900/95 border border-cyan-500/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-cyan-300 uppercase flex items-center gap-1.5 text-[11px]">
                  <Video className="w-4 h-4 text-cyan-400" />
                  <span>3. Cámara, Dron &amp; Espacio</span>
                </span>
                <span className="text-[10px] text-cyan-200 font-bold">
                  {cameraViewSource === 'drone_lens' ? '🚁 Dron' : '🎥 Afuera'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => {
                    setEyeModeActorId(null);
                    setCameraViewSource('outside_director');
                  }}
                  className={`py-1.5 px-2 rounded-lg border font-black text-[11px] cursor-pointer ${
                    !eyeModeActorId && cameraViewSource === 'outside_director'
                      ? 'bg-teal-400 text-slate-950 border-white'
                      : 'bg-slate-950 border-slate-700 text-slate-300'
                  }`}
                >
                  🎥 Cámara de Afuera
                </button>
                <button
                  onClick={() => {
                    setEyeModeActorId(null);
                    setCameraViewSource('drone_lens');
                  }}
                  className={`py-1.5 px-2 rounded-lg border font-black text-[11px] cursor-pointer ${
                    !eyeModeActorId && cameraViewSource === 'drone_lens'
                      ? 'bg-cyan-400 text-slate-950 border-white'
                      : 'bg-slate-950 border-cyan-500/50 text-cyan-200'
                  }`}
                >
                  🚁 Vista del Dron
                </button>
              </div>

              {/* Perspectivas de Visión Asignada (Dron Rápido / Hologramas / Personajes) */}
              {actors.some((a) => a.visionAssigned) && (
                <div className="p-2 rounded-lg bg-slate-950 border border-amber-500/40 space-y-1 text-[10px]">
                  <div className="font-bold text-amber-300">
                    👁️ Perspectivas con Visión Asignada:
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {actors
                      .filter((a) => a.visionAssigned)
                      .map((va) => (
                        <button
                          key={va.id}
                          onClick={() => setEyeModeActorId(va.id)}
                          className={`px-2 py-0.5 rounded border font-bold cursor-pointer ${
                            eyeModeActorId === va.id
                              ? 'bg-amber-400 text-slate-950 border-white'
                              : 'bg-slate-900 border-slate-700 text-amber-200 hover:border-amber-400'
                          }`}
                        >
                          👁️ {va.name.replace(/^[^\s]+\s*/, '').slice(0, 18)} (
                          {va.visionNodeAnchor || 'head'})
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {/* Dron en el Fotograma F actual */}
              {(() => {
                const activeDrone = droneKeyframes[activeKeyframeIdx] || droneKeyframes[0];
                return (
                  <div className="p-2.5 rounded-lg bg-slate-950 border border-cyan-500/30 space-y-2 text-[10px]">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-bold text-cyan-300">
                        🚁 Dron en F{activeKeyframeIdx + 1}:
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={handleCaptureOutsideViewToDroneK}
                          disabled={cameraViewSource !== 'outside_director'}
                          className={`px-2 py-0.5 rounded border font-bold cursor-pointer flex items-center gap-1 ${
                            cameraViewSource === 'outside_director'
                              ? 'bg-cyan-500/20 hover:bg-cyan-500/30 border-cyan-400 text-cyan-200'
                              : 'bg-slate-900 border-slate-800 text-slate-600 cursor-not-allowed'
                          }`}
                          title="Mueve la Cámara de Afuera al ángulo que te guste y pulsa aquí para grabarlo en el Dron"
                        >
                          <Camera className="w-3 h-3" />
                          <span>Fijar Mi Vista</span>
                        </button>
                        <button
                          onClick={handleGenerateDroneBulletTimeOrbit}
                          className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/70 text-amber-200 font-bold cursor-pointer"
                        >
                          🌀 Órbita 180°
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <div className="flex justify-between text-slate-400">
                          <span>Dron X</span>
                          <strong className="text-cyan-300">{activeDrone.posX.toFixed(1)}</strong>
                        </div>
                        <input
                          type="range"
                          min={-16}
                          max={16}
                          step={0.2}
                          value={activeDrone.posX}
                          onChange={(e) =>
                            handleUpdateDroneKeyframe({ posX: Number(e.target.value) })
                          }
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-400">
                          <span>Dron Y (Altura)</span>
                          <strong className="text-cyan-300">{activeDrone.posY.toFixed(1)}</strong>
                        </div>
                        <input
                          type="range"
                          min={0.3}
                          max={12}
                          step={0.2}
                          value={activeDrone.posY}
                          onChange={(e) =>
                            handleUpdateDroneKeyframe({ posY: Number(e.target.value) })
                          }
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-400">
                          <span>Dron Z (Lejos)</span>
                          <strong className="text-cyan-300">{activeDrone.posZ.toFixed(1)}</strong>
                        </div>
                        <input
                          type="range"
                          min={-16}
                          max={16}
                          step={0.2}
                          value={activeDrone.posZ}
                          onChange={(e) =>
                            handleUpdateDroneKeyframe({ posZ: Number(e.target.value) })
                          }
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-400">
                          <span>Zoom / Lente</span>
                          <strong className="text-amber-300">{activeDrone.fovDeg}°</strong>
                        </div>
                        <input
                          type="range"
                          min={24}
                          max={75}
                          step={1}
                          value={activeDrone.fovDeg}
                          onChange={(e) =>
                            handleUpdateDroneKeyframe({ fovDeg: Number(e.target.value) })
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: 'selected_layer', label: '🎯 Seguir Personaje' },
                            { id: 'center_stage', label: '⭕ Centro' },
                            { id: 'manual_lookat', label: '📍 Toma Fija' },
                          ] as const
                        ).map((aim) => (
                          <button
                            key={aim.id}
                            onClick={() => handleUpdateDroneKeyframe({ aimMode: aim.id })}
                            className={`px-1.5 py-0.5 rounded border font-bold cursor-pointer ${
                              activeDrone.aimMode === aim.id
                                ? 'bg-cyan-400 text-slate-950 border-white'
                                : 'bg-slate-900 border-slate-700 text-slate-300'
                            }`}
                          >
                            {aim.label}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => setShowDroneInOutsideView((v) => !v)}
                        className={`px-1.5 py-0.5 rounded border font-bold cursor-pointer ${
                          showDroneInOutsideView
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        {showDroneInOutsideView ? '🚁 Visible' : '🙈 Oculto'}
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Presets rápidos de Cámara de Afuera */}
              <div className="grid grid-cols-5 gap-1 text-[10px]">
                {[
                  { id: 'frente_0' as const, label: '0° Frente' },
                  { id: 'perfil_der_90' as const, label: '90° Der' },
                  { id: 'fondo_180' as const, label: '180° Atrás' },
                  { id: 'perfil_izq_270' as const, label: '270° Izq' },
                  { id: 'cenital' as const, label: 'Cenit' },
                ].map((camBtn) => (
                  <button
                    key={camBtn.id}
                    onClick={() => {
                      setCameraViewSource('outside_director');
                      handleSetCameraOrientation(camBtn.id);
                    }}
                    className="py-1 px-1 rounded bg-slate-950 hover:bg-cyan-500 hover:text-slate-950 border border-slate-800 text-cyan-200 font-bold cursor-pointer"
                  >
                    {camBtn.label}
                  </button>
                ))}
              </div>

              {/* Control limpio del Espacio (Fondo 2D + Subir Imágenes + Tamaño + Suelo + Luz) */}
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2 text-[10px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-amber-300">🏟️ Fondo 2D y Espacio:</span>
                  <select
                    value={quadrantSlots[0]?.style || 'matrix_code'}
                    onChange={(e) => {
                      const nextStyle = e.target.value as Backdrop2DStyle;
                      setQuadrantSlots((prev) =>
                        prev.map((s) => ({
                          ...s,
                          enabled: nextStyle !== 'none',
                          style: nextStyle,
                        }))
                      );
                    }}
                    className="bg-slate-900 border border-slate-700 text-slate-200 rounded px-2 py-0.5 font-bold"
                  >
                    <option value="matrix_code">🟢 Código Matrix</option>
                    <option value="cyber_horizon">🌅 Horizonte Estudio</option>
                    <option value="abyssal_nebula">🌌 Espacio Nocturno</option>
                    <option value="fractal_forest">🌲 Bosque / Cancha</option>
                    <option value="solar_desert">☀️ Desierto</option>
                    <option value="architectural_blueprint">📐 Rejilla Blanca</option>
                    <option value="custom_image">🖼️ Imagen Subida (Propia)</option>
                    <option value="none">⬛ Sin Paredes (Negro)</option>
                  </select>
                </div>

                {/* Subir Imágenes a las Paredes de Fondo 2D (Norte, Este, Sur, Oeste) o Piso */}
                <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-slate-800/80">
                  <button
                    onClick={() => slotFileInputRefs.current.north?.click()}
                    className="px-2 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400 text-cyan-200 font-bold cursor-pointer flex items-center gap-1"
                    title="Subir una imagen 2D para el fondo principal"
                  >
                    <Upload className="w-3 h-3" />
                    <span>🖼️ Subir Imagen Fondo</span>
                  </button>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'north', short: 'N' },
                        { id: 'east', short: 'E' },
                        { id: 'south', short: 'S' },
                        { id: 'west', short: 'O' },
                      ] as const
                    ).map((wall) => {
                      const hasImg = Boolean(
                        quadrantSlots.find((s) => s.id === wall.id)?.customImageSrc
                      );
                      return (
                        <React.Fragment key={wall.id}>
                          <input
                            ref={(el) => {
                              slotFileInputRefs.current[wall.id] = el;
                            }}
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleUploadSlotPhoto(wall.id, e)}
                            className="hidden"
                          />
                          <button
                            onClick={() => slotFileInputRefs.current[wall.id]?.click()}
                            className={`px-1.5 py-0.5 rounded border font-bold cursor-pointer ${
                              hasImg
                                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-400'
                            }`}
                            title={`Subir imagen a pared ${wall.short}`}
                          >
                            +{wall.short}
                          </button>
                        </React.Fragment>
                      );
                    })}
                    <input
                      ref={floorPhotoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadFloorHoloPhoto}
                      className="hidden"
                    />
                    <button
                      onClick={() => floorPhotoInputRef.current?.click()}
                      className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-amber-200 font-bold cursor-pointer"
                      title="Subir imagen para el piso del escenario"
                    >
                      +Piso
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Tamaño Escenario:</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4].map((scaleVal) => (
                      <button
                        key={scaleVal}
                        onClick={() => setMapScaleFactor(scaleVal)}
                        className={`px-2 py-0.5 rounded border font-bold cursor-pointer ${
                          mapScaleFactor === scaleVal
                            ? 'bg-teal-400 text-slate-950 border-white'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        {scaleVal}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <button
                    onClick={() => setShowFloorGrid((v) => !v)}
                    className={`px-2 py-0.5 rounded border font-bold cursor-pointer ${
                      showFloorGrid
                        ? 'bg-teal-500/20 border-teal-400 text-teal-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {showFloorGrid ? '📐 Rejilla ON' : '📐 Rejilla OFF'}
                  </button>
                  <button
                    onClick={() => setRotateBackgroundsInCycleX((v) => !v)}
                    className={`px-2 py-0.5 rounded border font-bold cursor-pointer ${
                      rotateBackgroundsInCycleX
                        ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {rotateBackgroundsInCycleX ? '🔄 Fondo Gira ON' : '⏸ Fondo Fijo'}
                  </button>
                  <button
                    onClick={() =>
                      setSunLayer((prev) => ({ ...prev, enabled: !prev.enabled }))
                    }
                    className={`px-2 py-0.5 rounded border font-bold cursor-pointer ${
                      sunLayer.enabled
                        ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {sunLayer.enabled ? '☀️ Luz ON' : '🌑 Luz OFF'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
