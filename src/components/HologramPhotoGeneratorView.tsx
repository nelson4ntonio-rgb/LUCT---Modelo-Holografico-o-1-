import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Upload,
  Layers,
  Sparkles,
  Download,
  RotateCcw,
  Maximize2,
  Minimize2,
  Grid,
  Play,
  Pause,
  Send,
  ChevronDown,
  Eye,
  EyeOff,
  Sun,
  Heart,
  CheckCircle2,
  ExternalLink,
  Move,
  Eraser,
  Undo2,
  Redo2,
  Plus,
  Trash2,
  BookmarkCheck,
  MousePointer,
  Wrench,
  GitBranch,
  Film,
  Link2,
  Unlink,
  Zap,
  Pipette,
  ZoomIn,
  ZoomOut,
  Save,
  KeyRound,
  FolderOpen,
  Box,
  Printer,
  Clock,
} from 'lucide-react';
import {
  downloadLuctCoordinateFile,
  readLuctCoordinateFile,
} from '../utils/luctCoordinateFileStorage';
import {
  exportHologramToOBJ,
  exportHologramToSTL,
  exportHologramTo4DSequence,
} from '../utils/hologram3D4DExporter';
import {
  StageActor,
  getStoredStageActors,
  saveStageActors,
} from '../kernel/stage_store';
import {
  m9,
  dr,
  p5,
  t3,
  leer,
  ejecutarSuiteTestsMotorV2,
} from '../kernel/luct_motor_v2';
import {
  SaveAndPromptStudioModal,
  StudioSaveFilePayload,
  PointByPointMathModel,
  renderPointModelToDataUrl,
} from './SaveAndPromptStudioModal';
import {
  savePendingHologramToNpcTransfer,
  consumePendingNpcToHologramReturn,
  HOLOGRAM_TOOL_PROGRAM_CELLS,
  HOLOGRAM_MENU_PROGRAM_CELLS,
  evaluateHologramSymbioticPageCells,
  HologramProgramCellDescriptor,
} from '../kernel/luct_mother_cell_engine';
import {
  LuctFlatVoxelBuffer,
  LuctFlatMemoryStats,
  LuctCellLayoutMode,
  createLuctFlatVoxelBuffer,
  writeLuctCellInt,
  readLuctCellZInt,
  luctSmoothDepthInteger3x3,
  luctStepBufferBranchless,
  computeLuctFlatMemoryStats,
} from '../kernel/luct_cell9b_flat_engine';

export interface HologramPhotoGeneratorViewProps {
  editingActorId?: string | null;
  onClearEditingActor?: () => void;
  onNavigateToStage?: () => void;
  onNavigateToNpcFactory?: () => void;
}

// Textura compartida de píxel cuadrado limpio (para compatibilidad con módulos que la importan)
let cachedCrispPixelTexture: THREE.CanvasTexture | null = null;
export function getSharedRadialNodeSpriteTexture(): THREE.CanvasTexture {
  if (cachedCrispPixelTexture) return cachedCrispPixelTexture;
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 2, size - 4, size - 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  cachedCrispPixelTexture = tex;
  return tex;
}

export type CrispPixelStyle =
  | 'polygonal_holo_mesh'
  | 'glsl_crisp_pixel'
  | 'cubic_micro_voxel';
export type SamplingResolution = 64 | 96 | 128 | 192;
export type ColorDepthMode =
  | 'rgb_deep'          // Color original con sombreado normal y perspectiva aérea
  | 'chromostereopsis'  // Profundidad óptica rojo-azul + realce volumétrico
  | 'cyan_laser'        // Holograma interferométrico cian-blanco
  | 'solar_gold'        // Espectro solar dorado-ámbar
  | 'thermal_relief'    // Mapa térmico de cota Z
  | 'quartz_diamond_neon'; // Cuarzo y diamante neón: brillo cristalino, dispersión prismática y refracción natural

export type DesfasadaShadowMode =
  | 'harmonic_3_4_and_mirror' // Sombra 3/4 (0.75) + Sombra Espejo (36:63) + Muro posterior
  | 'triple_phase_cascade'    // 3 Ecos desfasados progresivos en Z y X/Y
  | 'wall_projection_only';   // Solo sombra proyectada en muro posterior

export type StudioDropdownId =
  | 'source'
  | 'layers'
  | 'memory_orbs'
  | 'origami_forge'
  | 'exo_puppet'
  | 'pixel_color'
  | 'shadows'
  | 'matrix_v5'
  | 'export'
  | null;

export type MemoryEffectArchetype =
  | 'none'
  | 'utero_heartbeat'     // 💗 Esfera Coral: Latido Materno-Fetal Sístole/Diástole ((3/4)³ = 27/64) + Cuna
  | 'amniotic_breath'     // 🌊 Esfera Calipso: Respiración Amniótica Envolvente ((3/4)² = 9/16 · Campo 15)
  | 'umbilical_domino'    // 🧬 Esfera Esmeralda: Pulso Umbilical en Efecto Dominó (Onda Madre → Centro)
  | 'supernova_explosion' // 💥 Esfera Ámbar: Explosión Radial & Reconstrucción en Fotogramas (Reversible O(1))
  | 'toroidal_vortex'     // 🔮 Esfera Violeta: Vórtice Espiral Toroidal (Giro Orbital Celda 9)
  | 'shockwave_ripple'    // ⚡ Esfera Cian: Onda de Choque Concéntrica (Flujo ÷7)
  | 'harmonic_levitation';// ✨ Esfera Dorada: Levitación por Estratos de Luz (Anclaje ÷8)

export type SubLayerFilterMode =
  | 'all'                 // Imagen completa sin subdivisión
  | 'womb_shell'          // Sub-Capa 1: Cúpula Uterina & Pared Amniótica Exterior
  | 'umbilical_placenta'  // Sub-Capa 2: Cavidad Placentaria Profunda & Cordón Umbilical
  | 'fetus_core';         // Sub-Capa 3: Bebé Fetal en Relieve & Corazón Central

export interface MemorySphereOrb {
  id: string;
  name: string;
  subtitle: string;
  emoji: string;
  orbColorHex: string;
  archetype: MemoryEffectArchetype;
  posX: number;
  posY: number;
  posZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;          // Radio / tamaño de la esfera de influencia (0.25 .. 2.50)
  speed: number;          // Multiplicador de frecuencia temporal (0.2 .. 3.0)
  intensity: number;      // Amplitud del desplazamiento matemático (0.1 .. 2.5)
  triggerFrame: number;   // -1 = Continuo autónomo, 0..N = Se dispara al llegar a ese fotograma
  mathEquation: string;   // Fórmula aritmética verificable del nodo (96 Bytes)
}

export type BlacksmithMoldShape = 'sphere' | 'compass_142857' | 'cube' | 'star5' | 'star8';
export type OrigamiSubCrossGrid = 1 | 2 | 3; // 1 = 1 Cruz Central (4 cuadrantes), 2 = 4 Cruces (1 por cuadrante = 16 sub-cuadrantes), 3 = 9 Cruces (Celda del 9)

export type SphereSelectionMode = 'inside' | 'outside';
export type SphereDragBehavior = 'move_sphere' | 'elastic_stretch' | 'block_move' | 'depth_z';

export type InteractivePixelTool =
  | 'orbit'             // Mover cámara 3D
  | 'sphere_selector'   // Seleccionador Esférico 3D: Moldear por arrastre Dentro (d <= R) o Invertir para trabajar Fuera (d > R) protegiendo el interior
  | 'blacksmith_hammer' // Legado compatible
  | 'synaptic_pen'      // Lápiz Sináptico O(1) (Reflejo Nervioso con Tableta Digital / Mouse)
  | 'shape_stamp'       // Flechas y Formas Explicativas 3D (Flecha Recta, Curva, Círculo, Cuadrado sobre Grilla 3D)
  | 'eyedropper_3d'     // Gotero 3D (Muestrea Color RGB + Profundidad Z + Escala de Píxel)
  | 'voxel_scale_up'    // Agrandar píxeles / vóxeles individualmente
  | 'voxel_scale_down'  // Disminuir píxeles / vóxeles individualmente
  | 'exo_drag'          // Articular / mover Nodos del Exoesqueleto
  | 'exo_add'           // Hacer clic sobre el holograma para colocar un Nodo y encadenarlo
  | 'exo_connect'       // Seleccionar Nodo A y Nodo B sobre el lienzo para conectarlos (A -> B)
  | 'move_xy'           // Mover / reacomodar píxeles en plano X-Y
  | 'move_z'            // Empujar / esculpir píxeles en profundidad Z
  | 'erase'             // Borrar píxeles con pincel 3D
  | 'restore'           // Restaurar píxeles borrados
  | 'sew_layers';       // Herramienta de Tejido / Coser: Marco Cuadrado/Rectangular que junta los extremos de 2 capas en 1 punto central

export interface SynapticVoxelSample {
  r: number;         // 0..255
  g: number;         // 0..255
  b: number;         // 0..255
  hex: string;       // #rrggbb
  z: number;         // Profundidad Z muestreada (-0.6 .. +0.6)
  scale: number;     // Escala de vóxel muestreada (0.25 .. 4.0)
}

export type DrawingWallOrientation =
  | 'frontal_xy'
  | 'horizontal_xz'
  | 'lateral_yz'
  | 'diagonal_rot';

export interface SynapticNeonColor {
  name: string;
  hex: string;
  r: number;
  g: number;
  b: number;
}

export const SYNAPTIC_NEON_PALETTE: readonly SynapticNeonColor[] = [
  { name: 'Calipso Neón', hex: '#00f5d4', r: 0, g: 245, b: 212 },
  { name: 'Cian Eléctrico', hex: '#22d3ee', r: 34, g: 211, b: 238 },
  { name: 'Azul Cósmico', hex: '#38bdf8', r: 56, g: 189, b: 248 },
  { name: 'Esmeralda Bio', hex: '#10b981', r: 16, g: 185, b: 129 },
  { name: 'Ámbar Solar', hex: '#facc15', r: 250, g: 204, b: 21 },
  { name: 'Naranja Fuego', hex: '#fb923c', r: 251, g: 146, b: 60 },
  { name: 'Rosa Uterino', hex: '#f43f5e', r: 244, g: 63, b: 94 },
  { name: 'Púrpura Sináptico', hex: '#c084fc', r: 192, g: 132, b: 252 },
  { name: 'Blanco Luz', hex: '#ffffff', r: 255, g: 255, b: 255 },
  { name: 'Obsidiana', hex: '#020617', r: 2, g: 6, b: 23 },
];

export type AnatomicalPartGroupTag =
  | 'cabeza'
  | 'torso'
  | 'brazo_izq'
  | 'brazo_der'
  | 'piernas'
  | 'item_objeto';

export interface HologramPartLayer {
  id: string;
  name: string;
  sourceType: 'preset' | 'custom_image';
  presetId: string;
  customImageDataUrl: string | null;
  visible: boolean;
  posX: number;
  posY: number;
  posZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
  extrusionMult: number;
  // Grupo anatómico / pieza e historial de Verbos programados en Fábrica NPC:
  anatomicalGroupTag?: AnatomicalPartGroupTag;
  assignedVerbs?: string[];
  // Sub-capa y Esfera de Recuerdo ("Intensamente" — Efecto Independiente por Capa)
  subLayerFilter?: SubLayerFilterMode;
  effectOrbId?: string;
  effectArchetype?: MemoryEffectArchetype;
  effectPosX?: number;
  effectPosY?: number;
  effectPosZ?: number;
  effectRotX?: number;
  effectRotY?: number;
  effectRotZ?: number;
  effectScale?: number;
  effectSpeed?: number;
  effectIntensity?: number;
  effectTriggerFrame?: number;
  // Unión Simbiótica de 2 Células y Costura de Capas en 1 Punto (conservando movimientos por separado):
  stitchedPartnerLayerId?: string;
  stitchedPointXYZ?: { x: number; y: number; z: number };
  symbioticDualCells?: Array<{
    cellId: string;
    name: string;
    effectArchetype?: MemoryEffectArchetype;
    assignedVerbs?: string[];
  }>;
  // ─── FILTROS DE CALIDAD VISUAL, SUPERFICIE, COLOR, SOMBRA (+Z/-Z) Y ESPEJO POR CAPA ───
  layerPixelStyle?: CrispPixelStyle;       // 'polygonal_holo_mesh' | 'glsl_crisp_pixel' | 'cubic_micro_voxel'
  layerResolution?: SamplingResolution;    // 64 | 96 | 128 | 192
  layerPixelSize?: number;                 // Grosor del punto/cubo en esta capa (0.5 .. 4.0)
  layerCrispness?: number;                 // Nitidez visual en esta capa (0.3 .. 1.0)
  layerColorMode?: ColorDepthMode;         // 'rgb_deep' | 'chromostereopsis' | 'cyan_laser' | 'solar_gold' | 'thermal_relief'
  layerColorBoost?: number;                // Realce cromático en esta capa (0.2 .. 1.6)
  layerInvertRelief?: boolean;             // false = Luz adelante (+Z) / Sombra atrás (-Z); true = Sombra adelante (+Z) / Luz atrás (-Z)
  layerShadowEnabled?: boolean;            // Activar sombra proyectada en esta capa
  layerShadowOffsetZ?: number;             // Dirección Z de la sombra proyectada: -0.80 (Atrás -Z) .. +0.80 (Adelante +Z)
  layerShadowOpacity?: number;             // Opacidad de la sombra proyectada (0.1 .. 0.95)
  layerMirrorSolid?: boolean;              // Cara Espejo Sólida sin hueco central en esta capa
  layerRemoveBg?: boolean;                 // Quitar fondo en esta capa
  layerBgRemoveMode?: BgRemovalMode;       // 'auto_corners' | 'white_bg' | 'dark_bg'
  layerBgThreshold?: number;               // Tolerancia de recorte en esta capa (5 .. 140)
}

export interface PixelEditBuffer {
  deltaXYZ: Float32Array;   // desplazamientos manuales [dx, dy, dz] por celda (w * h * 3)
  erased: Uint8Array;       // 1 = píxel borrado manualmente (w * h)
  voxelScale: Float32Array; // multiplicador de tamaño individual por celda (w * h), base = 1.0
  customRGB: Uint8Array;    // [r, g, b, activeFlag] pintado por Lápiz Sináptico O(1) (w * h * 4)
}

// ─── ESTRUCTURA DEL EXOESQUELETO TITIRITERO INMATERIAL (CELDA DEL 9) ─────────
export interface ExoBoneNode {
  id: string;
  name: string;
  parentId: string | null;
  restX: number;     // Posición de anclaje inicial (donde atrapa los píxeles)
  restY: number;
  restZ: number;
  radius: number;    // Radio de captura de píxeles de esa zona (ej. umbrela, tentáculo)
  dx: number;        // Desplazamiento articulado en X
  dy: number;        // Desplazamiento articulado en Y
  dz: number;        // Desplazamiento articulado en Z
  rotZDeg: number;   // Giro de pivote local en grados
  boundLayerId?: string; // Si se asigna a una capa específica, estira los píxeles de esa capa sin desacoplar
}

export type BgRemovalMode = 'auto_corners' | 'white_bg' | 'dark_bg';

export interface ExoKeyframe {
  id: string;
  name: string;
  nodeStates: Record<
    string,
    { dx: number; dy: number; dz: number; rotZDeg: number }
  >;
  plasticEditsByLayer?: Record<
    string,
    {
      deltaXYZ: Float32Array;
      erased: Uint8Array;
      voxelScale: Float32Array;
      customRGB: Uint8Array;
    }
  >;
  inheritedFromPoseName?: string;
}

export interface HistorySnapshot {
  layers: HologramPartLayer[];
  exoNodes: ExoBoneNode[];
  editsByLayer: Record<
    string,
    {
      deltaXYZ: Float32Array;
      erased: Uint8Array;
      voxelScale: Float32Array;
      customRGB: Uint8Array;
    }
  >;
  label: string;
}

export interface SavedMultiLayerPreset {
  id: string;
  name: string;
  createdAt: string;
  layers: HologramPartLayer[];
}

const CUSTOM_PRESETS_STORAGE_KEY = 'luct_hologram_saved_assemblies_v5';
const MEMORY_ORBS_STORAGE_KEY = 'luct_memory_sphere_orbs_v1';

// ─── BÓVEDA DE ESFERAS DE RECUERDO PREDISEÑADAS (NODOS MATEMÁTICOS DE 96 BYTES) ───
export const BUILTIN_MEMORY_SPHERE_ORBS: MemorySphereOrb[] = [
  {
    id: 'orb_utero_heartbeat',
    name: 'Esfera Coral · Latido Materno-Fetal (3/4)³',
    subtitle: 'Doble pulso sístole/diástole (27/64 = 0.421875) + flotación de cuna ingrávida',
    emoji: '💗',
    orbColorHex: '#f43f5e',
    archetype: 'utero_heartbeat',
    posX: 0.05,
    posY: -0.14,
    posZ: 0.08,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    scale: 1.05,
    speed: 1.25,
    intensity: 1.25,
    triggerFrame: -1,
    mathEquation: 'S(t) = sin³(ωt) + (27/64)·sin³(ωt - 0.85) · W(r/R)',
  },
  {
    id: 'orb_amniotic_breath',
    name: 'Esfera Calipso · Respiración Amniótica (3/4)²',
    subtitle: 'Expansión radial envolvente (9/16 = 0.5625) regulada por Campo 15',
    emoji: '🌊',
    orbColorHex: '#06b6d4',
    archetype: 'amniotic_breath',
    posX: 0.0,
    posY: 0.0,
    posZ: -0.04,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    scale: 1.45,
    speed: 0.95,
    intensity: 1.10,
    triggerFrame: -1,
    mathEquation: 'B(r,t) = (9/16)·sin(1.4ωt - 1.8r) · W(r/R)',
  },
  {
    id: 'orb_umbilical_domino',
    name: 'Esfera Esmeralda · Pulso Umbilical en Dominó',
    subtitle: 'Onda viajera de nutrientes desde la placenta superior hacia el centro fetal',
    emoji: '🧬',
    orbColorHex: '#10b981',
    archetype: 'umbilical_domino',
    posX: -0.06,
    posY: 0.30,
    posZ: 0.02,
    rotX: 0,
    rotY: 0,
    rotZ: -15,
    scale: 1.00,
    speed: 1.20,
    intensity: 1.15,
    triggerFrame: -1,
    mathEquation: 'D(y,r,t) = sin(2.8ωt - 4.5(y+r)) · (3/4) · W(r/R)',
  },
  {
    id: 'orb_supernova_explosion',
    name: 'Esfera Ámbar · Explosión & Reconstrucción O(1)',
    subtitle: 'Detonación radial en fotogramas con retorno elástico reversible a la forma',
    emoji: '💥',
    orbColorHex: '#f59e0b',
    archetype: 'supernova_explosion',
    posX: 0.0,
    posY: 0.0,
    posZ: 0.05,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    scale: 1.15,
    speed: 1.0,
    intensity: 1.35,
    triggerFrame: -1,
    mathEquation: 'E(i,t) = sin²(0.85ωt)·(0.35 + ((i mod 7)/7)·0.65)·v̂_i',
  },
  {
    id: 'orb_toroidal_vortex',
    name: 'Esfera Violeta · Vórtice Toroidal Celda 9',
    subtitle: 'Remolino espiral 3D independiente que gira y absorbe vóxeles en su eje',
    emoji: '🔮',
    orbColorHex: '#a855f7',
    archetype: 'toroidal_vortex',
    posX: 0.0,
    posY: 0.0,
    posZ: 0.0,
    rotX: 15,
    rotY: 0,
    rotZ: 0,
    scale: 1.10,
    speed: 1.15,
    intensity: 1.20,
    triggerFrame: -1,
    mathEquation: 'θ(r,t) = 1.8ωt·(1 - (r/R)²)² · R_z(θ)',
  },
  {
    id: 'orb_shockwave_ripple',
    name: 'Esfera Cian · Onda de Choque Concéntrica (÷7)',
    subtitle: 'Anillos interferométricos de agua luminosa desde el punto donde coloques la esfera',
    emoji: '⚡',
    orbColorHex: '#22d3ee',
    archetype: 'shockwave_ripple',
    posX: 0.0,
    posY: 0.0,
    posZ: 0.0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    scale: 1.30,
    speed: 1.25,
    intensity: 1.20,
    triggerFrame: -1,
    mathEquation: 'Ψ(r,t) = sin(14r - 4.2ωt)·exp(-1.2r)·W(r/R)',
  },
  {
    id: 'orb_harmonic_levitation',
    name: 'Esfera Dorada · Levitación por Estratos (÷8)',
    subtitle: 'Desfasa las capas de color y profundidad Z en flotación armónica continua',
    emoji: '✨',
    orbColorHex: '#eab308',
    archetype: 'harmonic_levitation',
    posX: 0.0,
    posY: 0.0,
    posZ: 0.0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    scale: 1.35,
    speed: 1.0,
    intensity: 1.15,
    triggerFrame: -1,
    mathEquation: 'L(z,t) = 0.18·sin(2ωt + 8z)·W(r/R)',
  },
];

// ─── CREADOR DE LA FORMA ÚNICA DEL BEBÉ EN EL ÚTERO HOLOGRÁFICO (SIN RECORTES · EFECTO PALPITAR) ───
const UTERO_IMAGE_URL = '/assets/aistudio/images_90e6f5c1.jpeg';

function createUteroHolograficoSubLayers(): HologramPartLayer[] {
  return [
    {
      id: 'layer_utero_unified_1',
      name: '1. EL BEBÉ (TO BE) PALPITAR · Forma Única Completa (Sin Recortes)',
      sourceType: 'custom_image',
      presetId: 'portrait_relief',
      customImageDataUrl: UTERO_IMAGE_URL,
      visible: true,
      posX: 0,
      posY: 0,
      posZ: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      scale: 1.0,
      extrusionMult: 1.25,
      subLayerFilter: 'all', // Forma íntegra sin recortes ni divisiones en 3 partes
      effectOrbId: 'orb_utero_heartbeat',
      effectArchetype: 'utero_heartbeat',
      effectPosX: 0.02,
      effectPosY: -0.06,
      effectPosZ: 0.06,
      effectRotX: 0,
      effectRotY: 0,
      effectRotZ: 0,
      effectScale: 1.25,
      effectSpeed: 1.15,
      effectIntensity: 1.20,
      effectTriggerFrame: -1,
    },
  ];
}

function createUteroExoskeleton9Nodes(): ExoBoneNode[] {
  return [
    {
      id: 'utero_heart_center',
      name: '1. Corazón Fetal (Núcleo Chaveta 5)',
      parentId: null,
      restX: 0.02,
      restY: -0.14,
      restZ: 0.16,
      radius: 0.48,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'utero_head_crown',
      name: '2. Cabeza & Sien Fetal (Derecha)',
      parentId: 'utero_heart_center',
      restX: 0.42,
      restY: -0.06,
      restZ: 0.18,
      radius: 0.46,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'utero_arms_hands',
      name: '3. Brazos & Manos en Plegaria',
      parentId: 'utero_heart_center',
      restX: -0.18,
      restY: -0.12,
      restZ: 0.20,
      radius: 0.42,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'utero_legs_feet',
      name: '4. Piernas & Pies Recogidos (Izquierda)',
      parentId: 'utero_heart_center',
      restX: -0.58,
      restY: -0.02,
      restZ: 0.16,
      radius: 0.48,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'utero_cord_mid',
      name: '5. Cordón Umbilical Ascendente',
      parentId: 'utero_heart_center',
      restX: -0.16,
      restY: 0.34,
      restZ: 0.16,
      radius: 0.44,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'utero_placenta_apex',
      name: '6. Domo Placentario Superior (Ápice 9)',
      parentId: 'utero_cord_mid',
      restX: 0.04,
      restY: 0.72,
      restZ: 0.12,
      radius: 0.54,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'utero_wall_left',
      name: '7. Pared Uterina Izquierda',
      parentId: 'utero_placenta_apex',
      restX: -0.82,
      restY: 0.18,
      restZ: 0.08,
      radius: 0.56,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'utero_wall_right',
      name: '8. Pared Uterina Derecha',
      parentId: 'utero_placenta_apex',
      restX: 0.82,
      restY: 0.18,
      restZ: 0.08,
      radius: 0.56,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'utero_cradle_base',
      name: '9. Cuna Amniótica Inferior',
      parentId: 'utero_heart_center',
      restX: 0.0,
      restY: -0.68,
      restZ: 0.10,
      radius: 0.58,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
  ];
}

function createDefaultUteroKeyframes(): ExoKeyframe[] {
  return [
    {
      id: 'ukf_1',
      name: 'Pose 1 · Reposo Amniótico & Cuna Cálida (Diástole)',
      nodeStates: {
        utero_heart_center: { dx: 0, dy: 0, dz: 0.02, rotZDeg: 0 },
        utero_head_crown: { dx: 0, dy: 0.01, dz: 0.02, rotZDeg: 2 },
        utero_arms_hands: { dx: 0, dy: 0.01, dz: 0.03, rotZDeg: 0 },
        utero_legs_feet: { dx: 0.01, dy: 0.02, dz: 0.02, rotZDeg: -3 },
        utero_cord_mid: { dx: 0, dy: 0.02, dz: 0.04, rotZDeg: 3 },
        utero_placenta_apex: { dx: 0, dy: 0.03, dz: 0.04, rotZDeg: 0 },
        utero_wall_left: { dx: -0.04, dy: 0, dz: 0.03, rotZDeg: -4 },
        utero_wall_right: { dx: 0.04, dy: 0, dz: 0.03, rotZDeg: 4 },
        utero_cradle_base: { dx: 0, dy: -0.03, dz: 0.03, rotZDeg: 0 },
      },
    },
    {
      id: 'ukf_2',
      name: 'Pose 2 · Sístole Materno-Fetal (Latido (3/4)³ + Expansión Z)',
      nodeStates: {
        utero_heart_center: { dx: 0, dy: 0.03, dz: 0.16, rotZDeg: 0 },
        utero_head_crown: { dx: 0.02, dy: 0.04, dz: 0.12, rotZDeg: -4 },
        utero_arms_hands: { dx: -0.02, dy: 0.04, dz: 0.18, rotZDeg: 6 },
        utero_legs_feet: { dx: -0.03, dy: 0.05, dz: 0.12, rotZDeg: 8 },
        utero_cord_mid: { dx: -0.03, dy: -0.02, dz: 0.15, rotZDeg: -8 },
        utero_placenta_apex: { dx: 0, dy: -0.03, dz: 0.10, rotZDeg: 0 },
        utero_wall_left: { dx: 0.05, dy: 0.02, dz: 0.10, rotZDeg: 6 },
        utero_wall_right: { dx: -0.05, dy: 0.02, dz: 0.10, rotZDeg: -6 },
        utero_cradle_base: { dx: 0, dy: 0.04, dz: 0.09, rotZDeg: 0 },
      },
    },
    {
      id: 'ukf_3',
      name: 'Pose 3 · Inspiración Uterina Profunda ((3/4)² · Flotación)',
      nodeStates: {
        utero_heart_center: { dx: -0.02, dy: 0.05, dz: 0.08, rotZDeg: -3 },
        utero_head_crown: { dx: -0.02, dy: 0.06, dz: 0.09, rotZDeg: -6 },
        utero_arms_hands: { dx: 0.02, dy: 0.06, dz: 0.10, rotZDeg: -4 },
        utero_legs_feet: { dx: 0.03, dy: 0.07, dz: 0.09, rotZDeg: -5 },
        utero_cord_mid: { dx: 0.04, dy: 0.03, dz: 0.12, rotZDeg: 10 },
        utero_placenta_apex: { dx: 0.02, dy: 0.05, dz: 0.14, rotZDeg: 4 },
        utero_wall_left: { dx: -0.08, dy: 0.03, dz: 0.06, rotZDeg: -8 },
        utero_wall_right: { dx: 0.08, dy: 0.03, dz: 0.06, rotZDeg: 8 },
        utero_cradle_base: { dx: 0, dy: -0.06, dz: 0.06, rotZDeg: 0 },
      },
    },
    {
      id: 'ukf_4',
      name: 'Pose 4 · Pulso Umbilical en Dominó (Retorno Armónico 15)',
      nodeStates: {
        utero_heart_center: { dx: 0.02, dy: -0.02, dz: 0.12, rotZDeg: 3 },
        utero_head_crown: { dx: 0.03, dy: -0.01, dz: 0.10, rotZDeg: 5 },
        utero_arms_hands: { dx: 0.01, dy: 0.02, dz: 0.14, rotZDeg: 4 },
        utero_legs_feet: { dx: -0.02, dy: -0.01, dz: 0.11, rotZDeg: 4 },
        utero_cord_mid: { dx: -0.02, dy: -0.04, dz: 0.18, rotZDeg: -6 },
        utero_placenta_apex: { dx: -0.01, dy: -0.02, dz: 0.08, rotZDeg: -3 },
        utero_wall_left: { dx: 0.02, dy: -0.02, dz: 0.08, rotZDeg: 3 },
        utero_wall_right: { dx: -0.02, dy: -0.02, dz: 0.08, rotZDeg: -3 },
        utero_cradle_base: { dx: 0, dy: 0.02, dz: 0.10, rotZDeg: 0 },
      },
    },
  ];
}

const BUILTIN_SINGLE_PRESETS = [
  {
    id: 'utero_holografico',
    name: '🤱 EL BEBÉ (TO BE) PALPITAR · Útero Holográfico (Forma Única)',
    subtitle: 'Sin recortes: memoria de movimiento P-A-L-P-I-T-A-R (8+1=9 bits) en Presente',
  },
  {
    id: 'jellyfish_poly',
    name: 'Medusa Poligonal (Holograma 3D)',
    subtitle: 'Umbrela facetada + tentáculos articulados por selección A → B',
  },
  {
    id: 'tree_fractal',
    name: 'Árbol Bioluminiscente de Profundidad',
    subtitle: 'Raíces de suelo + tronco estriado y copa fractal para paralaje 3D',
  },
  {
    id: 'scarab_gold',
    name: 'Escarabajo Sagrado',
    subtitle: 'Simetría bilateral y coraza curva de alto relieve',
  },
  {
    id: 'portrait_relief',
    name: 'Rostro Volumétrico',
    subtitle: 'Gradientes suaves para prueba de nitidez de píxel',
  },
  {
    id: 'solar_pecky',
    name: 'Sol Pectoral (Pecky)',
    subtitle: 'Núcleo radiante con anillos concéntricos en fase',
  },
  {
    id: 'sacred_cube',
    name: 'Geometría Matriz 15',
    subtitle: 'Estructura poliédrica de precisión sub-píxel',
  },
];

// ─── EXOESQUELETO DE 9 NODOS CONECTADOS (A → B) PARA LA MEDUSA POLIGONAL ─────
function createJellyfishExoskeleton9Nodes(): ExoBoneNode[] {
  return [
    {
      id: 'jelly_apex_9',
      name: '1. Corona Umbrela (Ápice 9)',
      parentId: null,
      restX: 0.0,
      restY: 0.62,
      restZ: 0.14,
      radius: 0.52,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'jelly_bell_5',
      name: '2. Núcleo Campana (Chaveta 5)',
      parentId: 'jelly_apex_9',
      restX: 0.0,
      restY: 0.24,
      restZ: 0.18,
      radius: 0.58,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'jelly_rim_l',
      name: '3. Ala Poligonal Izq.',
      parentId: 'jelly_bell_5',
      restX: -0.52,
      restY: 0.12,
      restZ: 0.10,
      radius: 0.50,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'jelly_rim_r',
      name: '4. Ala Poligonal Der.',
      parentId: 'jelly_bell_5',
      restX: 0.52,
      restY: 0.12,
      restZ: 0.10,
      radius: 0.50,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'jelly_tent_center',
      name: '5. Tentáculo Axial Central',
      parentId: 'jelly_bell_5',
      restX: 0.0,
      restY: -0.34,
      restZ: 0.12,
      radius: 0.48,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'jelly_tent_mid_l',
      name: '6. Tentáculo Medio Izq.',
      parentId: 'jelly_rim_l',
      restX: -0.38,
      restY: -0.28,
      restZ: 0.08,
      radius: 0.48,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'jelly_tent_mid_r',
      name: '7. Tentáculo Medio Der.',
      parentId: 'jelly_rim_r',
      restX: 0.38,
      restY: -0.28,
      restZ: 0.08,
      radius: 0.48,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'jelly_tent_tip_l',
      name: '8. Punta Tentáculos Izq.',
      parentId: 'jelly_tent_mid_l',
      restX: -0.44,
      restY: -0.78,
      restZ: 0.05,
      radius: 0.56,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'jelly_tent_tip_r',
      name: '9. Punta Tentáculos Der.',
      parentId: 'jelly_tent_mid_r',
      restX: 0.44,
      restY: -0.78,
      restZ: 0.05,
      radius: 0.56,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
  ];
}

// ─── SECUENCIA HOLOGRÁFICA DE NADO PARA LA MEDUSA POLIGONAL (CÉLULA 504) ─────
function createDefaultJellyfishKeyframes(): ExoKeyframe[] {
  return [
    {
      id: 'jkf_1',
      name: 'Pose 1 · Umbrela en Expansión (Apertura Radial)',
      nodeStates: {
        jelly_apex_9: { dx: 0, dy: -0.04, dz: 0.06, rotZDeg: 0 },
        jelly_bell_5: { dx: 0, dy: -0.02, dz: 0.14, rotZDeg: 0 },
        jelly_rim_l: { dx: -0.16, dy: 0.06, dz: 0.12, rotZDeg: -14 },
        jelly_rim_r: { dx: 0.16, dy: 0.06, dz: 0.12, rotZDeg: 14 },
        jelly_tent_center: { dx: 0.04, dy: 0.06, dz: -0.06, rotZDeg: 6 },
        jelly_tent_mid_l: { dx: -0.10, dy: 0.05, dz: 0.04, rotZDeg: -10 },
        jelly_tent_mid_r: { dx: 0.10, dy: 0.05, dz: 0.04, rotZDeg: 10 },
        jelly_tent_tip_l: { dx: 0.12, dy: 0.08, dz: -0.10, rotZDeg: 18 },
        jelly_tent_tip_r: { dx: -0.12, dy: 0.08, dz: -0.10, rotZDeg: -18 },
      },
    },
    {
      id: 'jkf_2',
      name: 'Pose 2 · Pulso de Propulsión (Contracción Campana ÷8)',
      nodeStates: {
        jelly_apex_9: { dx: 0, dy: 0.16, dz: 0.28, rotZDeg: 0 },
        jelly_bell_5: { dx: 0, dy: 0.12, dz: 0.32, rotZDeg: 0 },
        jelly_rim_l: { dx: 0.15, dy: -0.10, dz: 0.22, rotZDeg: 20 },
        jelly_rim_r: { dx: -0.15, dy: -0.10, dz: 0.22, rotZDeg: -20 },
        jelly_tent_center: { dx: 0, dy: -0.14, dz: 0.18, rotZDeg: 0 },
        jelly_tent_mid_l: { dx: 0.08, dy: -0.10, dz: 0.16, rotZDeg: 12 },
        jelly_tent_mid_r: { dx: -0.08, dy: -0.10, dz: 0.16, rotZDeg: -12 },
        jelly_tent_tip_l: { dx: -0.16, dy: -0.16, dz: 0.24, rotZDeg: -22 },
        jelly_tent_tip_r: { dx: 0.16, dy: -0.16, dz: 0.24, rotZDeg: 22 },
      },
    },
    {
      id: 'jkf_3',
      name: 'Pose 3 · Onda Bioluminiscente Izquierda (Flujo ÷7)',
      nodeStates: {
        jelly_apex_9: { dx: -0.05, dy: 0.08, dz: 0.16, rotZDeg: -6 },
        jelly_bell_5: { dx: -0.04, dy: 0.06, dz: 0.20, rotZDeg: -8 },
        jelly_rim_l: { dx: -0.10, dy: -0.04, dz: 0.18, rotZDeg: -8 },
        jelly_rim_r: { dx: -0.06, dy: 0.08, dz: 0.08, rotZDeg: -14 },
        jelly_tent_center: { dx: -0.18, dy: 0.0, dz: 0.14, rotZDeg: -20 },
        jelly_tent_mid_l: { dx: -0.22, dy: -0.02, dz: 0.18, rotZDeg: -22 },
        jelly_tent_mid_r: { dx: -0.14, dy: 0.02, dz: 0.08, rotZDeg: -16 },
        jelly_tent_tip_l: { dx: -0.34, dy: 0.06, dz: 0.26, rotZDeg: -32 },
        jelly_tent_tip_r: { dx: -0.26, dy: 0.04, dz: 0.14, rotZDeg: -26 },
      },
    },
    {
      id: 'jkf_4',
      name: 'Pose 4 · Onda Bioluminiscente Derecha (Espejo 36:63)',
      nodeStates: {
        jelly_apex_9: { dx: 0.05, dy: 0.08, dz: 0.16, rotZDeg: 6 },
        jelly_bell_5: { dx: 0.04, dy: 0.06, dz: 0.20, rotZDeg: 8 },
        jelly_rim_l: { dx: 0.06, dy: 0.08, dz: 0.08, rotZDeg: 14 },
        jelly_rim_r: { dx: 0.10, dy: -0.04, dz: 0.18, rotZDeg: 8 },
        jelly_tent_center: { dx: 0.18, dy: 0.0, dz: 0.14, rotZDeg: 20 },
        jelly_tent_mid_l: { dx: 0.14, dy: 0.02, dz: 0.08, rotZDeg: 16 },
        jelly_tent_mid_r: { dx: 0.22, dy: -0.02, dz: 0.18, rotZDeg: 22 },
        jelly_tent_tip_l: { dx: 0.26, dy: 0.04, dz: 0.14, rotZDeg: 26 },
        jelly_tent_tip_r: { dx: 0.34, dy: 0.06, dz: 0.26, rotZDeg: 32 },
      },
    },
  ];
}

// ─── EXOESQUELETO DE 9 NODOS (CELDA DEL 9) PARA EL ESCARABAJO SAGRADO ────────
function createScarabExoskeleton9Nodes(): ExoBoneNode[] {
  return [
    {
      id: 'bone_thorax_5',
      name: '1. Tórax Central (Chaveta 5)',
      parentId: null,
      restX: 0.0,
      restY: 0.05,
      restZ: 0.1,
      radius: 0.52,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'bone_head_pronotum',
      name: '2. Cabeza / Escudo Pronoto',
      parentId: 'bone_thorax_5',
      restX: 0.0,
      restY: 0.44,
      restZ: 0.12,
      radius: 0.46,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'bone_sun_disc',
      name: '3. Disco Solar Superior',
      parentId: 'bone_head_pronotum',
      restX: 0.0,
      restY: 0.84,
      restZ: 0.16,
      radius: 0.38,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'bone_elytra_left',
      name: '4. Élitro / Ala Izquierda',
      parentId: 'bone_thorax_5',
      restX: -0.32,
      restY: -0.26,
      restZ: 0.12,
      radius: 0.56,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'bone_elytra_right',
      name: '5. Élitro / Ala Derecha',
      parentId: 'bone_thorax_5',
      restX: 0.32,
      restY: -0.26,
      restZ: 0.12,
      radius: 0.56,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'bone_leg_front_l',
      name: '6. Pata Delantera Izq.',
      parentId: 'bone_head_pronotum',
      restX: -0.68,
      restY: 0.34,
      restZ: 0.05,
      radius: 0.48,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'bone_leg_front_r',
      name: '7. Pata Delantera Der.',
      parentId: 'bone_head_pronotum',
      restX: 0.68,
      restY: 0.34,
      restZ: 0.05,
      radius: 0.48,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'bone_leg_rear_l',
      name: '8. Patas Medias/Traseras Izq.',
      parentId: 'bone_thorax_5',
      restX: -0.76,
      restY: -0.24,
      restZ: 0.05,
      radius: 0.58,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
    {
      id: 'bone_leg_rear_r',
      name: '9. Patas Medias/Traseras Der.',
      parentId: 'bone_thorax_5',
      restX: 0.76,
      restY: -0.24,
      restZ: 0.05,
      radius: 0.58,
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    },
  ];
}

// ─── SECUENCIA DE FOTOGRAMAS PREPROGRAMADOS PARA EL ESCARABAJO (SLOW-MOTION 504) ───
function createDefaultScarabKeyframes(): ExoKeyframe[] {
  return [
    {
      id: 'kf_1',
      name: 'Pose 1 · Reposo Anclado (÷8)',
      nodeStates: {
        bone_thorax_5: { dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        bone_head_pronotum: { dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        bone_sun_disc: { dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        bone_elytra_left: { dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        bone_elytra_right: { dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        bone_leg_front_l: { dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        bone_leg_front_r: { dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        bone_leg_rear_l: { dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        bone_leg_rear_r: { dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
      },
    },
    {
      id: 'kf_2',
      name: 'Pose 2 · Ofrenda Solar (Cabeza y Sol ascienden en Z)',
      nodeStates: {
        bone_thorax_5: { dx: 0, dy: 0.03, dz: 0.06, rotZDeg: 0 },
        bone_head_pronotum: { dx: 0, dy: 0.09, dz: 0.16, rotZDeg: 0 },
        bone_sun_disc: { dx: 0, dy: 0.20, dz: 0.32, rotZDeg: 18 },
        bone_elytra_left: { dx: -0.05, dy: -0.02, dz: 0.05, rotZDeg: 6 },
        bone_elytra_right: { dx: 0.05, dy: -0.02, dz: 0.05, rotZDeg: -6 },
        bone_leg_front_l: { dx: -0.08, dy: 0.14, dz: 0.14, rotZDeg: -16 },
        bone_leg_front_r: { dx: 0.08, dy: 0.14, dz: 0.14, rotZDeg: 16 },
        bone_leg_rear_l: { dx: -0.04, dy: -0.05, dz: -0.04, rotZDeg: 8 },
        bone_leg_rear_r: { dx: 0.04, dy: -0.05, dz: -0.04, rotZDeg: -8 },
      },
    },
    {
      id: 'kf_3',
      name: 'Pose 3 · Despliegue de Élitros y Vuelo Holográfico',
      nodeStates: {
        bone_thorax_5: { dx: 0, dy: 0.06, dz: 0.14, rotZDeg: 0 },
        bone_head_pronotum: { dx: 0, dy: 0.05, dz: 0.18, rotZDeg: -5 },
        bone_sun_disc: { dx: 0, dy: 0.25, dz: 0.42, rotZDeg: -20 },
        bone_elytra_left: { dx: -0.24, dy: 0.06, dz: 0.26, rotZDeg: 24 },
        bone_elytra_right: { dx: 0.24, dy: 0.06, dz: 0.26, rotZDeg: -24 },
        bone_leg_front_l: { dx: -0.16, dy: 0.20, dz: 0.22, rotZDeg: -24 },
        bone_leg_front_r: { dx: 0.16, dy: 0.20, dz: 0.22, rotZDeg: 24 },
        bone_leg_rear_l: { dx: -0.14, dy: -0.12, dz: 0.12, rotZDeg: 18 },
        bone_leg_rear_r: { dx: 0.14, dy: -0.12, dz: 0.12, rotZDeg: -18 },
      },
    },
    {
      id: 'kf_4',
      name: 'Pose 4 · Giro de Reconocimiento Lateral',
      nodeStates: {
        bone_thorax_5: { dx: 0.04, dy: 0.0, dz: 0.05, rotZDeg: -6 },
        bone_head_pronotum: { dx: 0.12, dy: 0.04, dz: 0.14, rotZDeg: -15 },
        bone_sun_disc: { dx: 0.22, dy: 0.12, dz: 0.24, rotZDeg: -28 },
        bone_elytra_left: { dx: -0.08, dy: 0.02, dz: 0.10, rotZDeg: 10 },
        bone_elytra_right: { dx: 0.08, dy: -0.02, dz: 0.06, rotZDeg: -10 },
        bone_leg_front_l: { dx: 0.06, dy: 0.10, dz: 0.12, rotZDeg: -12 },
        bone_leg_front_r: { dx: 0.14, dy: -0.06, dz: 0.04, rotZDeg: 15 },
        bone_leg_rear_l: { dx: -0.08, dy: 0.06, dz: 0.02, rotZDeg: -10 },
        bone_leg_rear_r: { dx: 0.06, dy: -0.08, dz: -0.04, rotZDeg: 12 },
      },
    },
  ];
}

// (Presets de auto removidos a petición del usuario)

// ─── TABLAS PRECOMPUTADAS LUT_504 Y DECAIMIENTO EXPONENCIAL EN RAM (0 TRANSCENDENTALES EN BUCLE) ───
const LUT_504_SIN = new Float32Array(504);
const LUT_504_COS = new Float32Array(504);
for (let k = 0; k < 504; k++) {
  const rad = (k / 504) * Math.PI * 2;
  LUT_504_SIN[k] = Math.sin(rad);
  LUT_504_COS[k] = Math.cos(rad);
}

const LUT_EXP_GAUSS_512 = new Float32Array(512);
const LUT_EXP_DECAY_512 = new Float32Array(512);
for (let k = 0; k < 512; k++) {
  const x = k / 64.0; // rango [0 .. 8.0)
  LUT_EXP_GAUSS_512[k] = Math.exp(-x * 1.15);
  LUT_EXP_DECAY_512[k] = Math.exp(-x * 0.50);
}

function getMemoryEffectTypeInt(arch?: MemoryEffectArchetype): number {
  switch (arch) {
    case 'utero_heartbeat':
      return 1;
    case 'amniotic_breath':
      return 2;
    case 'umbilical_domino':
      return 3;
    case 'supernova_explosion':
      return 4;
    case 'toroidal_vortex':
      return 5;
    case 'shockwave_ripple':
      return 6;
    case 'harmonic_levitation':
      return 7;
    default:
      return 0;
  }
}

// ─── SHADER GLSL DE PÍXEL ULTRA-LIMPIO + MOTOR O(1) DE ESFERAS DE RECUERDO EN GPU ───
const CRISP_PIXEL_VERTEX_SHADER = `
  attribute vec3 aColor;
  attribute vec3 aNormalVec;
  attribute float aBaseZ;
  attribute float aVoxelScale;
  attribute float aShadowKeep;

  uniform float uPointSize;
  uniform float uTime;
  uniform float uBreathAmp;
  uniform float uShadowPass; // 0.0 = Capa Principal, 1.0 = Sombra Eco 3/4, 2.0 = Sombra Espejo 63, 3.0 = Sombra Muro
  uniform vec3 uShadowOffset;
  uniform float uShadowScaleZ;

  // Uniforms O(1) para Esferas de Recuerdo ("EL BEBÉ (TO BE) PALPITAR" y 7 Arquetipos) directo en GPU
  uniform int uEffectType;
  uniform vec3 uEffectOrigin;
  uniform float uEffectScale;
  uniform float uEffectSpeed;
  uniform float uEffectIntensity;
  uniform mat3 uEffectRotMat;
  uniform float uHeartBeatAmp;
  uniform float uCradleSwayY;
  uniform float uBurstFactor;

  varying vec3 vColor;
  varying vec3 vNormal;
  varying float vNormalizedZ;
  varying float vShadowPass;
  varying vec3 vLocalPos;

  void main() {
    // Sub-muestreo 1/4 (2x2) en las pasadas de sombra para eliminar 75% de overdraw sin perder volumen
    if (uShadowPass > 0.5 && aShadowKeep < 0.5) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      return;
    }

    float vScale = max(0.0, aVoxelScale);
    if (vScale < 0.01) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      return;
    }

    vColor = aColor;
    vNormal = aNormalVec;
    vShadowPass = uShadowPass;

    vec3 pos = position;
    vLocalPos = pos;

    // Evaluación O(1) en GPU de la Esfera de Recuerdo activa (Cero bucle CPU, Cero copia PCIe por frame)
    if (uEffectType > 0) {
      vec3 rel = pos - uEffectOrigin;
      float sc = max(0.15, uEffectScale);
      float d = length(rel.xy) / sc;
      vec3 disp = vec3(0.0);

      if (uEffectType == 1) {
        // utero_heartbeat: Latido Materno-Fetal (3/4)^3 = 27/64 = 0.421875 + Cuna
        float env = exp(-d * d * 1.15);
        float localPulse = uHeartBeatAmp * env;
        disp.x = rel.x * localPulse * 0.24;
        disp.y = rel.y * localPulse * 0.24 + uCradleSwayY * env;
        disp.z = localPulse * 0.38 + cos(d * 2.8 - uTime * uEffectSpeed * 2.2) * 0.026 * uEffectIntensity * env;
      } else if (uEffectType == 2) {
        // amniotic_breath: Respiración Amniótica (3/4)^2 = 9/16 = 0.5625
        float breathWave = sin(uTime * uEffectSpeed * 1.65 - d * 1.35) * 0.5625 * uEffectIntensity;
        float shellWeight = min(1.25, 0.35 + d * 0.65);
        disp.x = rel.x * breathWave * 0.13 * shellWeight;
        disp.y = rel.y * breathWave * 0.13 * shellWeight;
        disp.z = breathWave * 0.24 * shellWeight;
      } else if (uEffectType == 3) {
        // umbilical_domino: Pulso Umbilical en Dominó
        float wave = sin(d * 7.2 - uTime * uEffectSpeed * 4.6) * exp(-d * 0.55) * 0.421875 * uEffectIntensity;
        disp.x = rel.x * wave * 0.18;
        disp.y = rel.y * wave * 0.18;
        disp.z = wave * 0.34;
      } else if (uEffectType == 4) {
        // supernova_explosion: Explosión Radial & Reconstrucción O(1)
        float hashAng = mod((pos.x * 137.5 + pos.y * 293.7) * 2.3999632, 6.2831853);
        disp.x = (rel.x * 1.35 + cos(hashAng) * 0.28 * sc) * uBurstFactor;
        disp.y = (rel.y * 1.35 + sin(hashAng) * 0.28 * sc) * uBurstFactor;
        disp.z = (rel.z * 1.65 + sin(hashAng * 1.7) * 0.45 * sc) * uBurstFactor;
      } else if (uEffectType == 5) {
        // toroidal_vortex: Vórtice Espiral Toroidal (Celda 9)
        float swirl = (1.0 / (0.38 + d)) * sin(uTime * uEffectSpeed * 2.1) * 0.65 * uEffectIntensity;
        float ca = cos(swirl);
        float sa = sin(swirl);
        disp.x = rel.x * ca - rel.y * sa - rel.x;
        disp.y = rel.x * sa + rel.y * ca - rel.y;
        disp.z = sin(d * 5.0 - uTime * uEffectSpeed * 3.2) * 0.18 * uEffectIntensity;
      } else if (uEffectType == 6) {
        // shockwave_ripple: Onda de Choque Concéntrica (÷7)
        float rip = sin(d * 10.5 - uTime * uEffectSpeed * 5.2) * exp(-d * 0.45) * 0.28 * uEffectIntensity;
        float invD = 1.0 / (d + 0.12);
        disp.x = rel.x * invD * rip * 0.18;
        disp.y = rel.y * invD * rip * 0.18;
        disp.z = rip * 0.46;
      } else if (uEffectType == 7) {
        // harmonic_levitation: Levitación por Estratos (÷8)
        float stratum = mod(floor(abs(pos.z + 0.6) * 6.0), 8.0);
        float lev = sin(uTime * uEffectSpeed * 2.4 + stratum * 0.785398) * 0.16 * uEffectIntensity;
        disp.x = cos(uTime * uEffectSpeed * 1.3 + pos.y * 2.2) * 0.028 * uEffectIntensity;
        disp.y = lev * 0.45;
        disp.z = lev * 0.85;
      }

      pos += uEffectRotMat * disp;
    }

    // Modulación armónica suave si el ciclo está activo
    if (uBreathAmp > 0.0001) {
      float wave = sin(uTime * 2.2 + (pos.x * pos.x + pos.y * pos.y) * 2.5) * uBreathAmp;
      pos.z += wave;
    }

    // Transformación determinista para las Capas de Sombra Desfasada
    if (uShadowPass > 0.5 && uShadowPass < 1.5) {
      // Sombra Desfasada 1: Eco Armónico 3/4 (0.75) desplazado en X, Y, Z
      pos.z = pos.z * uShadowScaleZ + uShadowOffset.z;
      pos.x += uShadowOffset.x;
      pos.y += uShadowOffset.y;
    } else if (uShadowPass > 1.5 && uShadowPass < 2.5) {
      // Sombra Desfasada 2: Espejo Inverso (36 <-> 63)
      pos.z = -pos.z * 0.63 + uShadowOffset.z * 1.85;
      pos.x += uShadowOffset.x * 1.6;
      pos.y += uShadowOffset.y * 1.6;
    } else if (uShadowPass > 2.5) {
      // Sombra Desfasada 3: Proyección plana en el muro posterior
      pos.z = uShadowOffset.z * 2.6;
      pos.x += uShadowOffset.x * 2.2;
      pos.y += uShadowOffset.y * 2.2;
    }

    vNormalizedZ = clamp((pos.z + 0.6) / 1.2, 0.0, 1.0);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(0.5, -mvPosition.z);

    // Píxel limpio con atenuación de perspectiva exacta y compensación 1.55x en sombra sub-muestreada
    float sizeFactor = (uShadowPass > 0.5) ? 1.55 : 1.0;
    gl_PointSize = clamp((uPointSize * vScale * sizeFactor * 14.0) / dist, 1.0, 24.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const CRISP_PIXEL_FRAGMENT_SHADER = `
  uniform int uColorMode;
  uniform float uColorDepthBoost;
  uniform float uPixelCrispness;
  uniform float uShadowOpacity;
  uniform float uSphereSelectorActive;
  uniform float uSphereSelectionMode;
  uniform vec3 uSphereCenter;
  uniform float uSphereRadius;
  uniform int uMeshRenderMode; // 0 = Píxel Cuadrado, 1 = Hebra de Malla Mate (LineSegments), 2 = Base Tejida Mate (Mesh)

  varying vec3 vColor;
  varying vec3 vNormal;
  varying float vNormalizedZ;
  varying float vShadowPass;
  varying vec3 vLocalPos;

  void main() {
    float alpha = 1.0;
    float pixelBevel = 1.0;

    if (uMeshRenderMode == 0) {
      // Coordenada interna del píxel [-0.5, 0.5]
      vec2 uv = gl_PointCoord - vec2(0.5);

      // Norma cuadrada (Chebyshev) para PÍXEL CUADRADO ULTRA-LIMPIO sin distorsión esférica
      float boxDist = max(abs(uv.x), abs(uv.y));
      float edgeSoftness = mix(0.08, 0.005, uPixelCrispness);
      alpha = 1.0 - smoothstep(0.48 - edgeSoftness, 0.50, boxDist);
      if (alpha < 0.05) discard;
      pixelBevel = 1.0 - smoothstep(0.38, 0.49, boxDist) * 0.15;
    }

    // Si es una capa de Sombra Desfasada, renderizar silueta volumétrica desfasada
    if (vShadowPass > 0.5) {
      vec3 shadowTint = (vShadowPass < 1.5)
        ? mix(vec3(0.02, 0.16, 0.32), vColor * 0.45, 0.5)
        : (vShadowPass < 2.5)
          ? mix(vec3(0.08, 0.04, 0.24), vColor * 0.30, 0.35)
          : vec3(0.01, 0.05, 0.12);

      float passAlpha = (vShadowPass < 1.5)
        ? uShadowOpacity
        : (vShadowPass < 2.5)
          ? uShadowOpacity * 0.72
          : uShadowOpacity * 0.48;

      gl_FragColor = vec4(shadowTint, alpha * passAlpha);
      return;
    }

    // Iluminación difusa suave sin brillo plástico especular:
    // En modo Malla (uMeshRenderMode > 0) eliminamos reflejos especulares direccionales para dejar 100% textura mate de malla tejida
    vec3 lightDir = normalize(vec3(0.45, 0.65, 1.0));
    float diff = (uMeshRenderMode > 0)
      ? mix(0.76, 1.0, vNormalizedZ)
      : max(0.18, dot(normalize(vNormal), lightDir));

    // Profundidad cromática según el modo seleccionado
    vec3 baseCol = vColor;
    vec3 finalCol = baseCol;

    if (uColorMode == 0) {
      if (uMeshRenderMode > 0) {
        // Sombreado 100% mate orgánico para malla tejida (cero destellos blancos tipo plástico)
        float zTone = mix(0.66, 1.04, vNormalizedZ);
        vec3 deepAmbient = mix(vec3(0.05, 0.08, 0.14), baseCol, 0.52);
        finalCol = mix(deepAmbient, baseCol * zTone, clamp(0.60 + uColorDepthBoost * 0.35, 0.25, 0.95));
      } else {
        float zBoost = mix(0.62, 1.28, vNormalizedZ);
        vec3 deepAmbient = mix(vec3(0.04, 0.09, 0.18), baseCol, 0.35);
        finalCol = mix(deepAmbient, baseCol * diff * zBoost, clamp(0.55 + uColorDepthBoost * 0.45, 0.2, 1.0));
      }
    } else if (uColorMode == 1) {
      vec3 warmShift = vec3(1.18, 1.02, 0.86);
      vec3 coolShift = vec3(0.72, 0.90, 1.22);
      vec3 stereoTint = mix(coolShift, warmShift, vNormalizedZ);
      finalCol = baseCol * stereoTint * (0.70 + 0.55 * diff);
    } else if (uColorMode == 2) {
      float lum = dot(baseCol, vec3(0.299, 0.587, 0.114));
      finalCol = mix(vec3(0.02, 0.28, 0.55), vec3(0.45, 0.96, 1.0), clamp(lum * 0.7 + vNormalizedZ * 0.5, 0.0, 1.0)) * diff;
    } else if (uColorMode == 3) {
      float lum = dot(baseCol, vec3(0.299, 0.587, 0.114));
      finalCol = mix(vec3(0.25, 0.08, 0.02), vec3(1.0, 0.84, 0.28), clamp(lum * 0.75 + vNormalizedZ * 0.45, 0.0, 1.0)) * diff;
    } else if (uColorMode == 4) {
      vec3 cLow = vec3(0.08, 0.15, 0.55);
      vec3 cMid = vec3(0.06, 0.72, 0.50);
      vec3 cHigh = vec3(0.98, 0.75, 0.15);
      finalCol = (vNormalizedZ < 0.5)
        ? mix(cLow, cMid, vNormalizedZ * 2.0)
        : mix(cMid, cHigh, (vNormalizedZ - 0.5) * 2.0);
    } else {
      // uColorMode == 5: CUARZO Y DIAMANTE NEÓN (LUCT NATURAL PRISMATIC)
      // Dispersión cromática natural de cuarzo mineral y destellos angulares de diamante
      vec3 norm = normalize(vNormal);
      float lum = dot(baseCol, vec3(0.299, 0.587, 0.114));
      float facetAngle = abs(dot(norm, normalize(vec3(0.28, 0.54, 0.79))));
      float prismPhase = fract(vNormalizedZ * 2.6 + facetAngle * 1.5);

      vec3 cQuartzEmerald = vec3(0.02, 0.98, 0.65);
      vec3 cQuartzCyan    = vec3(0.12, 0.88, 1.00);
      vec3 cDiamondViolet = vec3(0.78, 0.32, 1.00);
      vec3 cDiamondWhite  = vec3(0.95, 0.98, 1.00);

      vec3 crystalPrism = (prismPhase < 0.5)
        ? mix(cQuartzEmerald, cQuartzCyan, prismPhase * 2.0)
        : mix(cQuartzCyan, cDiamondViolet, (prismPhase - 0.5) * 2.0);

      float diamondSparkle = pow(facetAngle, 10.0) * 0.75;
      vec3 mineralBase = mix(baseCol, crystalPrism, clamp(0.55 + uColorDepthBoost * 0.32, 0.2, 0.95));
      finalCol = mineralBase * (0.80 + 0.45 * diff) + cDiamondWhite * diamondSparkle * (lum * 0.8 + 0.3);
    }

    if (uMeshRenderMode == 2) {
      // Fondo mate suave de soporte bajo las hebras de la malla para que resalte el tejido sin huecos ni brillo plástico
      finalCol *= 0.52;
    } else if (uMeshRenderMode == 1) {
      // Hebra de malla mate nítida con color puro del tejido
      finalCol *= 1.04;
    }

    // Visualización directa sobre los píxeles de qué SELECCIONA y qué PROTEGE el Seleccionador Esférico 3D
    if (uSphereSelectorActive > 0.5) {
      float dSphere = distance(vLocalPos, uSphereCenter);
      float borderDist = abs(dSphere - uSphereRadius);
      bool isInside = (dSphere <= uSphereRadius);
      bool isSelected = (uSphereSelectionMode < 0.5) ? isInside : !isInside;

      if (borderDist < 0.032) {
        // Anillo láser de corte exacto donde la esfera intersecta los píxeles del holograma (d = R)
        vec3 laserCol = (uSphereSelectionMode < 0.5)
          ? vec3(0.0, 0.98, 1.0)
          : vec3(1.0, 0.82, 0.15);
        finalCol = mix(finalCol, laserCol, 0.92);
      } else if (isSelected) {
        // ZONA SELECCIONADA (ACTIVA PARA TRANSFORMAR): Color vivo + realce luminoso
        vec3 activeGlow = (uSphereSelectionMode < 0.5)
          ? vec3(0.25, 0.95, 1.0)
          : vec3(1.0, 0.88, 0.32);
        finalCol = mix(finalCol * 1.18, activeGlow, 0.18);
      } else {
        // ZONA PROTEGIDA / BLINDADA (100% INMÓVIL): Escudo visual azul-esmeralda que muestra claramente lo protegido
        float lumProt = dot(finalCol, vec3(0.299, 0.587, 0.114));
        vec3 shieldTint = (uSphereSelectionMode < 0.5)
          ? vec3(0.04, 0.18, 0.36)
          : vec3(0.04, 0.38, 0.25);
        finalCol = mix(vec3(lumProt * 0.35), shieldTint, 0.68);
      }
    }

    gl_FragColor = vec4(finalCol * pixelBevel, alpha);
  }
`;

// ─── DIBUJADOR PROCEDURAL DE PIEZAS Y ESCENAS (INCLUYE PIEZAS DE AUTO MODULAR) ───
function drawPresetToCanvas(canvas: HTMLCanvasElement, presetId: string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;

  if (presetId === 'car_chassis') {
    const hullGrad = ctx.createLinearGradient(w * 0.08, cy - h * 0.25, w * 0.92, cy + h * 0.22);
    hullGrad.addColorStop(0, '#38bdf8');
    hullGrad.addColorStop(0.5, '#0284c7');
    hullGrad.addColorStop(1, '#0369a1');

    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.08, cy + h * 0.12);
    ctx.lineTo(w * 0.14, cy - h * 0.04);
    ctx.lineTo(w * 0.32, cy - h * 0.06);
    ctx.lineTo(w * 0.45, cy - h * 0.24);
    ctx.lineTo(w * 0.72, cy - h * 0.24);
    ctx.lineTo(w * 0.88, cy - h * 0.05);
    ctx.lineTo(w * 0.92, cy + h * 0.12);
    ctx.closePath();
    ctx.fill();

    const glassGrad = ctx.createLinearGradient(cx, cy - h * 0.21, cx, cy - h * 0.04);
    glassGrad.addColorStop(0, '#e0f2fe');
    glassGrad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.35, cy - h * 0.05);
    ctx.lineTo(w * 0.46, cy - h * 0.20);
    ctx.lineTo(w * 0.70, cy - h * 0.20);
    ctx.lineTo(w * 0.81, cy - h * 0.05);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.fillRect(w * 0.09, cy - h * 0.02, w * 0.06, h * 0.05);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(w * 0.86, cy - h * 0.02, w * 0.05, h * 0.05);
  } else if (presetId === 'car_door_panel') {
    const doorGrad = ctx.createLinearGradient(w * 0.28, cy - h * 0.12, w * 0.72, cy + h * 0.15);
    doorGrad.addColorStop(0, '#7dd3fc');
    doorGrad.addColorStop(0.5, '#0ea5e9');
    doorGrad.addColorStop(1, '#0284c7');

    ctx.fillStyle = doorGrad;
    ctx.beginPath();
    ctx.roundRect(w * 0.30, cy - h * 0.06, w * 0.38, h * 0.19, 8);
    ctx.fill();

    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.33, cy + h * 0.02);
    ctx.lineTo(w * 0.65, cy + h * 0.02);
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.fillRect(w * 0.58, cy - h * 0.02, w * 0.06, h * 0.025);
  } else if (presetId === 'car_wheel') {
    const outerR = w * 0.22;
    const rimR = w * 0.14;

    const tireGrad = ctx.createRadialGradient(cx, cy, rimR * 0.8, cx, cy, outerR);
    tireGrad.addColorStop(0, '#334155');
    tireGrad.addColorStop(0.7, '#1e293b');
    tireGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = tireGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, rimR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * rimR, cy + Math.sin(a) * rimR);
      ctx.stroke();
    }

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.045, 0, Math.PI * 2);
    ctx.fill();
  } else if (presetId === 'jellyfish_poly') {
    // ─── MEDUSA POLIGONAL BIOLUMINISCENTE (UMBRELA FACETADA + TENTÁCULOS ARTICULADOS) ───
    const bellCenterY = cy - h * 0.16;
    const bellRx = w * 0.36;
    const bellRy = h * 0.26;

    // 1. Capas poligonales concéntricas de la Umbrela (Octágono / Eneágono facetado)
    const polyRings = [
      { scale: 1.0, colA: '#0891b2', colB: '#3b0764', yShift: 0 },
      { scale: 0.82, colA: '#06b6d4', colB: '#6b21a8', yShift: -h * 0.015 },
      { scale: 0.62, colA: '#22d3ee', colB: '#a855f7', yShift: -h * 0.03 },
      { scale: 0.40, colA: '#67e8f9', colB: '#e879f9', yShift: -h * 0.045 },
      { scale: 0.20, colA: '#ffffff', colB: '#f472b6', yShift: -h * 0.055 },
    ];

    const domeVerts = [
      { x: 0.0, y: -1.0 },
      { x: 0.42, y: -0.86 },
      { x: 0.78, y: -0.52 },
      { x: 0.98, y: -0.05 },
      { x: 0.86, y: 0.28 },
      { x: 0.46, y: 0.20 },
      { x: 0.0, y: 0.26 },
      { x: -0.46, y: 0.20 },
      { x: -0.86, y: 0.28 },
      { x: -0.98, y: -0.05 },
      { x: -0.78, y: -0.52 },
      { x: -0.42, y: -0.86 },
    ];

    polyRings.forEach((ring) => {
      const g = ctx.createLinearGradient(
        cx,
        bellCenterY - bellRy * ring.scale,
        cx,
        bellCenterY + bellRy * 0.4 * ring.scale
      );
      g.addColorStop(0, ring.colA);
      g.addColorStop(1, ring.colB);
      ctx.fillStyle = g;
      ctx.beginPath();
      domeVerts.forEach((v, idx) => {
        const px = cx + v.x * bellRx * ring.scale;
        const py = bellCenterY + ring.yShift + v.y * bellRy * ring.scale;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();

      // Aristas poligonales luminosas para marcar el relieve facetado
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = Math.max(1.5, w * 0.008);
      ctx.stroke();
    });

    // 2. Nervaduras radiales poligonales desde el Ápice (Celda 9) hasta el borde de la campana
    const apexX = cx;
    const apexY = bellCenterY - bellRy * 0.88;
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = Math.max(2, w * 0.011);
    domeVerts.forEach((v) => {
      const rx = cx + v.x * bellRx;
      const ry = bellCenterY + v.y * bellRy;
      ctx.beginPath();
      ctx.moveTo(apexX, apexY);
      ctx.lineTo(rx, ry);
      ctx.stroke();
    });

    // 3. Tentáculos Poligonales Articulados (7 flujos descendiendo desde la base de la campana)
    const tentacleXOffsets = [-0.28, -0.19, -0.09, 0.0, 0.09, 0.19, 0.28];
    tentacleXOffsets.forEach((xOff, tIdx) => {
      const startX = cx + xOff * w;
      const startY = bellCenterY + bellRy * 0.24;
      const isCenterOrMain = tIdx === 0 || tIdx === 3 || tIdx === 6;
      const segs = 6;
      const maxLen = h * (isCenterOrMain ? 0.56 : 0.48);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'miter';

      let prevX = startX;
      let prevY = startY;
      for (let s = 1; s <= segs; s++) {
        const u = s / segs;
        const zig =
          (s % 2 === 0 ? 1 : -1) *
          w *
          0.022 *
          (xOff < 0 ? -1 : xOff > 0 ? 1 : s % 2 === 0 ? 1 : -1);
        const curX = startX + xOff * w * 0.16 * u + zig;
        const curY = startY + maxLen * u;

        ctx.strokeStyle =
          s <= 2 ? '#f472b6' : s <= 4 ? '#c084fc' : '#22d3ee';
        ctx.lineWidth = Math.max(2, w * (isCenterOrMain ? 0.032 : 0.022) * (1.15 - u * 0.55));
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(curX, curY);
        ctx.stroke();

        // Nodos cristalinos en cada articulación del tentáculo
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(curX, curY, Math.max(1.5, w * 0.012 * (1.1 - u * 0.4)), 0, Math.PI * 2);
        ctx.fill();

        prevX = curX;
        prevY = curY;
      }
    });
  } else if (presetId === 'scarab_gold') {
    const bodyGrad = ctx.createRadialGradient(
      cx - w * 0.04,
      cy - h * 0.02,
      w * 0.02,
      cx,
      cy + h * 0.04,
      w * 0.34
    );
    bodyGrad.addColorStop(0, '#fef08a');
    bodyGrad.addColorStop(0.35, '#f59e0b');
    bodyGrad.addColorStop(0.7, '#0284c7');
    bodyGrad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + h * 0.04, w * 0.25, h * 0.31, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - h * 0.14);
    ctx.lineTo(cx, cy + h * 0.34);
    ctx.stroke();

    const thoraxGrad = ctx.createRadialGradient(
      cx,
      cy - h * 0.18,
      4,
      cx,
      cy - h * 0.18,
      w * 0.18
    );
    thoraxGrad.addColorStop(0, '#ffffff');
    thoraxGrad.addColorStop(0.45, '#38bdf8');
    thoraxGrad.addColorStop(0.85, '#0369a1');
    thoraxGrad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = thoraxGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy - h * 0.18, w * 0.17, h * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    const sunGrad = ctx.createRadialGradient(
      cx,
      cy - h * 0.35,
      2,
      cx,
      cy - h * 0.35,
      w * 0.1
    );
    sunGrad.addColorStop(0, '#ffffff');
    sunGrad.addColorStop(0.5, '#facc15');
    sunGrad.addColorStop(0.9, '#ea580c');
    sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.35, w * 0.095, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    const legOffsets = [-0.14, 0.02, 0.18];
    legOffsets.forEach((ly, idx) => {
      const yBase = cy + h * ly;
      const spread = (idx === 1 ? 0.38 : 0.33) * w;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.16, yBase);
      ctx.lineTo(cx - spread, yBase - h * 0.06);
      ctx.lineTo(cx - spread * 1.08, yBase + h * 0.05);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + w * 0.16, yBase);
      ctx.lineTo(cx + spread, yBase - h * 0.06);
      ctx.lineTo(cx + spread * 1.08, yBase + h * 0.05);
      ctx.stroke();
    });
  } else if (presetId === 'portrait_relief') {
    const faceGrad = ctx.createRadialGradient(
      cx,
      cy - h * 0.03,
      w * 0.02,
      cx,
      cy,
      w * 0.35
    );
    faceGrad.addColorStop(0, '#ffffff');
    faceGrad.addColorStop(0.3, '#bae6fd');
    faceGrad.addColorStop(0.65, '#0284c7');
    faceGrad.addColorStop(0.92, '#1e1b4b');
    faceGrad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.27, h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    const noseGrad = ctx.createLinearGradient(cx, cy - h * 0.15, cx, cy + h * 0.12);
    noseGrad.addColorStop(0, '#e0f2fe');
    noseGrad.addColorStop(0.7, '#ffffff');
    noseGrad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = noseGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy - h * 0.16);
    ctx.lineTo(cx + w * 0.045, cy + h * 0.08);
    ctx.lineTo(cx - w * 0.045, cy + h * 0.08);
    ctx.closePath();
    ctx.fill();

    [-1, 1].forEach((dir) => {
      const ex = cx + dir * w * 0.1;
      const ey = cy - h * 0.06;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(ex, ey, w * 0.05, h * 0.028, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(ex, ey, w * 0.022, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - dir * 2, ey - 2, w * 0.009, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.ellipse(cx, cy + h * 0.18, w * 0.08, h * 0.03, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (presetId === 'solar_pecky') {
    for (let r = 4; r >= 1; r--) {
      const rad = (r / 4) * w * 0.42;
      const ringGrad = ctx.createRadialGradient(cx, cy, rad * 0.2, cx, cy, rad);
      ringGrad.addColorStop(0, '#ffffff');
      ringGrad.addColorStop(0.4, '#facc15');
      ringGrad.addColorStop(0.75, '#f97316');
      ringGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ringGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * w * 0.15, cy + Math.sin(ang) * h * 0.15);
      ctx.lineTo(cx + Math.cos(ang) * w * 0.44, cy + Math.sin(ang) * h * 0.44);
      ctx.stroke();
    }
  } else if (presetId === 'tree_fractal') {
    // ─── ÁRBOL BIOLUMINISCENTE DE PROFUNDIDAD (RAÍCES + TRONCO + COPA FRACTAL) ───
    // 1. Raíces de anclaje al suelo
    const rootSpread = [-0.24, -0.12, 0.0, 0.12, 0.24];
    ctx.lineCap = 'round';
    rootSpread.forEach((rx, idx) => {
      ctx.strokeStyle = idx === 2 ? '#34d399' : '#0ea5e9';
      ctx.lineWidth = Math.max(3, w * 0.028);
      ctx.beginPath();
      ctx.moveTo(cx, cy + h * 0.18);
      ctx.quadraticCurveTo(
        cx + rx * w * 0.5,
        cy + h * 0.30,
        cx + rx * w,
        cy + h * 0.42
      );
      ctx.stroke();
    });
    // 2. Tronco central estriado con gradiente de relieve
    const trunkGrad = ctx.createLinearGradient(cx - w * 0.08, cy, cx + w * 0.08, cy);
    trunkGrad.addColorStop(0, '#047857');
    trunkGrad.addColorStop(0.5, '#6ee7b7');
    trunkGrad.addColorStop(1, '#065f46');
    ctx.fillStyle = trunkGrad;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.075, cy + h * 0.22);
    ctx.lineTo(cx - w * 0.035, cy - h * 0.08);
    ctx.lineTo(cx + w * 0.035, cy - h * 0.08);
    ctx.lineTo(cx + w * 0.075, cy + h * 0.22);
    ctx.closePath();
    ctx.fill();
    // 3. Ramas radiales fractales y racimos de follaje bioluminiscente
    const canopyClusters = [
      { x: 0.0, y: -0.28, r: 0.18, colA: '#ffffff', colB: '#10b981' },
      { x: -0.18, y: -0.18, r: 0.15, colA: '#a7f3d0', colB: '#06b6d4' },
      { x: 0.18, y: -0.18, r: 0.15, colA: '#a7f3d0', colB: '#06b6d4' },
      { x: -0.26, y: -0.04, r: 0.13, colA: '#67e8f9', colB: '#0284c7' },
      { x: 0.26, y: -0.04, r: 0.13, colA: '#67e8f9', colB: '#0284c7' },
      { x: -0.11, y: -0.34, r: 0.12, colA: '#fef08a', colB: '#10b981' },
      { x: 0.11, y: -0.34, r: 0.12, colA: '#fef08a', colB: '#10b981' },
    ];
    canopyClusters.forEach((c) => {
      const bx = cx + c.x * w;
      const by = cy + c.y * h;
      ctx.strokeStyle = '#a7f3d0';
      ctx.lineWidth = Math.max(2.5, w * 0.02);
      ctx.beginPath();
      ctx.moveTo(cx, cy - h * 0.04);
      ctx.lineTo(bx, by);
      ctx.stroke();

      const rad = c.r * w;
      const cg = ctx.createRadialGradient(bx, by, rad * 0.1, bx, by, rad);
      cg.addColorStop(0, c.colA);
      cg.addColorStop(0.5, c.colB);
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(bx, by, rad, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    const nodes = [
      { x: -1, y: -1, w: 4, col: '#38bdf8' },
      { x: 0, y: -1, w: 9, col: '#facc15' },
      { x: 1, y: -1, w: 2, col: '#4ade80' },
      { x: -1, y: 0, w: 3, col: '#f472b6' },
      { x: 0, y: 0, w: 5, col: '#ffffff' },
      { x: 1, y: 0, w: 7, col: '#fb923c' },
      { x: -1, y: 1, w: 8, col: '#a78bfa' },
      { x: 0, y: 1, w: 1, col: '#2dd4bf' },
      { x: 1, y: 1, w: 6, col: '#f87171' },
    ];

    const step = w * 0.24;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
    ctx.lineWidth = 5;
    nodes.forEach((n) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + n.x * step, cy + n.y * step);
      ctx.stroke();
    });

    nodes.forEach((n) => {
      const nx = cx + n.x * step;
      const ny = cy + n.y * step;
      const rad = w * (0.06 + (n.w / 9) * 0.05);
      const g = ctx.createRadialGradient(nx, ny, 2, nx, ny, rad);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, n.col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(nx, ny, rad, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

export const HologramPhotoGeneratorView: React.FC<
  HologramPhotoGeneratorViewProps
> = ({ editingActorId, onNavigateToStage, onNavigateToNpcFactory }) => {
  // ─── ESTADO DE MENÚS DESPLEGABLES (ESTILO APP PROPIA) ──────────────────────
  const [openDropdown, setOpenDropdown] = useState<StudioDropdownId>(null);
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const [isWorkMenuHidden, setIsWorkMenuHidden] = useState<boolean>(false);
  const [isSavePromptModalOpen, setIsSavePromptModalOpen] = useState<boolean>(false);
  const [savePromptModalTab, setSavePromptModalTab] = useState<
    'save_snes' | 'prompt_math' | 'prompt_pixelart'
  >('save_snes');

  // ─── CAPA UNIFICADA SIN RECORTES (POR DEFECTO: BEBÉ ÚTERO HOLOGRÁFICO EN 1 SOLA FORMA CON MEMORIA PALPITAR) ─
  const [layers, setLayers] = useState<HologramPartLayer[]>(() =>
    createUteroHolograficoSubLayers()
  );
  const [activeLayerId, setActiveLayerId] = useState<string>('layer_utero_unified_1');
  const [savedAssemblies, setSavedAssemblies] = useState<SavedMultiLayerPreset[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_PRESETS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // ─── BÓVEDA DE ESFERAS DE RECUERDO ("INTENSAMENTE" · NODOS MATEMÁTICOS DE EFECTO INDEPENDIENTES) ─
  const [savedMemoryOrbs, setSavedMemoryOrbs] = useState<MemorySphereOrb[]>(() => {
    try {
      const raw = localStorage.getItem(MEMORY_ORBS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MemorySphereOrb[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const builtinIds = new Set(BUILTIN_MEMORY_SPHERE_ORBS.map((o) => o.id));
          const customOnes = parsed.filter((o) => !builtinIds.has(o.id));
          return [...BUILTIN_MEMORY_SPHERE_ORBS, ...customOnes];
        }
      }
    } catch {
      // ignore storage errors
    }
    return BUILTIN_MEMORY_SPHERE_ORBS;
  });
  const [isMemoryEffectsPlaying, setIsMemoryEffectsPlaying] = useState<boolean>(false);
  const isMemoryEffectsPlayingRef = useRef<boolean>(isMemoryEffectsPlaying);
  isMemoryEffectsPlayingRef.current = isMemoryEffectsPlaying;
  const [showMemoryOrbsIn3D, setShowMemoryOrbsIn3D] = useState<boolean>(false);
  const showMemoryOrbsIn3DRef = useRef<boolean>(showMemoryOrbsIn3D);
  showMemoryOrbsIn3DRef.current = showMemoryOrbsIn3D;
  const [customOrbNameInput, setCustomOrbNameInput] = useState<string>('Nodo de Fase Personalizado');

  // ─── EXOESQUELETO TITIRITERO POR SELECCIÓN (A → B) Y SLOW-MOTION (CÉLULA 504) ─
  const [exoEnabled, setExoEnabled] = useState<boolean>(true);
  const [exoVisibleSuit, setExoVisibleSuit] = useState<boolean>(false); // Desactivar los stick de movimiento por defecto
  const [exoNodes, setExoNodes] = useState<ExoBoneNode[]>(() =>
    createUteroExoskeleton9Nodes()
  );
  const [selectedBoneId, setSelectedBoneId] = useState<string>('utero_heart_center');
  // Estados para Conectar Nodos por Selección A con Selección B
  const [connectNodeAId, setConnectNodeAId] = useState<string>('utero_heart_center');
  const [connectNodeBId, setConnectNodeBId] = useState<string>('utero_cord_mid');
  const [pendingConnectOriginId, setPendingConnectOriginId] = useState<string | null>(null);
  const [chainOnAddNode, setChainOnAddNode] = useState<boolean>(true);
  const [kinematicChainDrag, setKinematicChainDrag] = useState<boolean>(true);

  const [exoKeyframes, setExoKeyframes] = useState<ExoKeyframe[]>(() =>
    createDefaultUteroKeyframes()
  );
  const [plasticPoseLearning, setPlasticPoseLearning] = useState<boolean>(true);
  const [isPlayingSlowMo, setIsPlayingSlowMo] = useState<boolean>(false);
  const isPlayingSlowMoRef = useRef<boolean>(isPlayingSlowMo);
  isPlayingSlowMoRef.current = isPlayingSlowMo;
  const [slowMoSpeedFactor, setSlowMoSpeedFactor] = useState<number>(0.18); // Slow-Motion fluido por defecto
  const [pulseStep504, setPulseStep504] = useState<number>(0); // 0..504 pasos dentro de la Célula 504
  const pulseStep504Ref = useRef<number>(0);
  pulseStep504Ref.current = pulseStep504;
  const exoKeyframesCountRef = useRef<number>(exoKeyframes.length);
  exoKeyframesCountRef.current = exoKeyframes.length;

  // ─── HERRAMIENTAS INTERACTIVAS DE PÍXEL Y LÁPIZ SINÁPTICO O(1) ─────────────
  const [activeTool, setActiveTool] = useState<InteractivePixelTool>('orbit');
  const [brushRadius, setBrushRadius] = useState<number>(0.18);
  const [undoCount, setUndoCount] = useState<number>(0);
  const [redoCount, setRedoCount] = useState<number>(0);

  // Estado del Gotero 3D y Lápiz Sináptico O(1) (Reflejo Nervioso para Tableta Digital)
  const [synapticSample, setSynapticSample] = useState<SynapticVoxelSample>({
    r: 244,
    g: 114,
    b: 182,
    hex: '#f472b6',
    z: 0.22,
    scale: 1.35,
  });
  const [synapticTipCells, setSynapticTipCells] = useState<number>(1); // 1 = Píxel 1:1, 2 = Medio, 3 = Grueso
  const [eraserTipCells, setEraserTipCells] = useState<number>(2); // Tamaño de la Goma en celdas matriciales (1×1 a 8×8)
  const [drawPerspectiveFace, setDrawPerspectiveFace] = useState<'front_F' | 'back_B'>('front_F'); // 2 Perspectivas de Dibujo: Frente (Cara F +Z) y Atrás (Cara B -Z)
  const [cubeScrambleSequence, setCubeScrambleSequence] = useState<string[]>([]);
  const [isCubeScrambled, setIsCubeScrambled] = useState<boolean>(false);
  const preScrambleDeltaRef = useRef<Record<string, Float32Array>>({});
  const [cursorDualCoords, setCursorDualCoords] = useState<{
    worldX: number;
    worldY: number;
    worldZ: number;
    octavePosDiv8: string;
    layerCellX: number;
    layerCellY: number;
    layerLinearIdx: number;
    cell9Quadrant: number;
    faceLabel: string;
  }>({
    worldX: 0,
    worldY: 0,
    worldZ: 0.22,
    octavePosDiv8: '0.000 (CERRADO)',
    layerCellX: 64,
    layerCellY: 64,
    layerLinearIdx: 8256,
    cell9Quadrant: 5, // Centro Guía (Perno 5)
    faceLabel: 'CARA F (Frente +Z · Centro Guía F5)',
  });
  const [synapticDepthGain, setSynapticDepthGain] = useState<number>(0.42); // Sensibilidad de presión en Z
  const [stylusTelemetry, setStylusTelemetry] = useState<{
    pointerType: string;
    pressure: number;
    tiltX: number;
    tiltY: number;
    latencyUs: number;
    strokesCount: number;
  }>({
    pointerType: 'pen',
    pressure: 0.5,
    tiltX: 0,
    tiltY: 0,
    latencyUs: 1.2,
    strokesCount: 0,
  });

  const synapticSampleRef = useRef<SynapticVoxelSample>(synapticSample);
  synapticSampleRef.current = synapticSample;
  const synapticTipCellsRef = useRef<number>(synapticTipCells);
  synapticTipCellsRef.current = synapticTipCells;
  const eraserTipCellsRef = useRef<number>(eraserTipCells);
  eraserTipCellsRef.current = eraserTipCells;
  const drawPerspectiveFaceRef = useRef<'front_F' | 'back_B'>(drawPerspectiveFace);
  drawPerspectiveFaceRef.current = drawPerspectiveFace;
  const synapticDepthGainRef = useRef<number>(synapticDepthGain);
  synapticDepthGainRef.current = synapticDepthGain;

  // Estado de Flechas y Formas Explicativas 3D (sobre la Grilla 3D 6-DOF)
  const [shapeStampKind, setShapeStampKind] = useState<
    'arrow_straight' | 'arrow_curved' | 'circle' | 'square'
  >('arrow_straight');
  const [shapeStampSize, setShapeStampSize] = useState<number>(0.44);
  const [shapeStampAngleDeg, setShapeStampAngleDeg] = useState<number>(0);
  const [shapeStampCurveSign, setShapeStampCurveSign] = useState<1 | -1>(1);
  const [shapeStampThickness, setShapeStampThickness] = useState<number>(1);
  const shapeStampKindRef = useRef<
    'arrow_straight' | 'arrow_curved' | 'circle' | 'square'
  >(shapeStampKind);
  shapeStampKindRef.current = shapeStampKind;
  const shapeStampSizeRef = useRef<number>(shapeStampSize);
  shapeStampSizeRef.current = shapeStampSize;
  const shapeStampAngleDegRef = useRef<number>(shapeStampAngleDeg);
  shapeStampAngleDegRef.current = shapeStampAngleDeg;
  const shapeStampCurveSignRef = useRef<1 | -1>(shapeStampCurveSign);
  shapeStampCurveSignRef.current = shapeStampCurveSign;
  const shapeStampThicknessRef = useRef<number>(shapeStampThickness);
  shapeStampThicknessRef.current = shapeStampThickness;

  // Asignar Visión desde Nodo Interno para Mesa de Trabajo (perspectiva de cámara desde el holograma)
  const [holoVisionAssigned, setHoloVisionAssigned] = useState<boolean>(false);
  const [holoVisionNodeAnchor, setHoloVisionNodeAnchor] = useState<
    'head' | 'center' | 'hand' | 'foot'
  >('head');

  // Buffers mutables de edición por capa
  const pixelEditsRef = useRef<Record<string, PixelEditBuffer>>({});
  const undoStackRef = useRef<HistorySnapshot[]>([]);
  const redoStackRef = useRef<HistorySnapshot[]>([]);
  const imageCacheRef = useRef<Record<string, HTMLImageElement>>({});

  // 1. Parámetros de Recorte de Fondo (Opciones avanzadas: Auto esquinas, blanco, oscuro, umbral)
  const [removeBg, setRemoveBg] = useState<boolean>(false);
  const [bgRemoveMode, setBgRemoveMode] = useState<BgRemovalMode>('auto_corners');
  const [bgThreshold, setBgThreshold] = useState<number>(24);
  const [isBgCutOptionsOpen, setIsBgCutOptionsOpen] = useState<boolean>(false);

  // 1.B. Muralla Semitransparente de Dibujo en el Espacio 3D (Grilla de Vóxeles orientable en 6 grados de libertad: Pos X/Y/Z + Giro Y/X/Z)
  const [drawingWallEnabled, setDrawingWallEnabled] = useState<boolean>(true);
  const [drawingWallOrientation, setDrawingWallOrientation] =
    useState<DrawingWallOrientation>('frontal_xy');
  const [drawingWallGridSize, setDrawingWallGridSize] = useState<number>(32); // 16, 32, 48, 64 celdas
  const [drawingWallPosX, setDrawingWallPosX] = useState<number>(0.0); // -1.20 .. +1.20
  const [drawingWallPosY, setDrawingWallPosY] = useState<number>(0.0); // -1.20 .. +1.20
  const [drawingWallOffset, setDrawingWallOffset] = useState<number>(0.0); // Profundidad Z: -1.20 .. +1.20
  const [drawingWallRotationDeg, setDrawingWallRotationDeg] = useState<number>(0); // Giro Y (Yaw): -180° .. +180°
  const [drawingWallPitchDeg, setDrawingWallPitchDeg] = useState<number>(0); // Inclinación X (Pitch): -90° .. +90°
  const [drawingWallRollDeg, setDrawingWallRollDeg] = useState<number>(0); // Rotación Z (Roll): -180° .. +180°
  const [drawingWallOpacity, setDrawingWallOpacity] = useState<number>(0.24);
  // Modo de Nodo Exoesqueleto: false = 📍 Paso 1: Posicionar Nodo en Neutro (mueve restX/restY/restZ sin deformar pieza), true = 🔒 Paso 2: Nodo Anclado (mueve la pieza dx/dy/dz)
  const [isBoneAnchoredMode, setIsBoneAnchoredMode] = useState<boolean>(false);
  const isBoneAnchoredModeRef = useRef<boolean>(isBoneAnchoredMode);
  isBoneAnchoredModeRef.current = isBoneAnchoredMode;

  const drawingWallEnabledRef = useRef<boolean>(drawingWallEnabled);
  drawingWallEnabledRef.current = drawingWallEnabled;
  const drawingWallOrientationRef = useRef<DrawingWallOrientation>(drawingWallOrientation);
  drawingWallOrientationRef.current = drawingWallOrientation;
  const drawingWallGridSizeRef = useRef<number>(drawingWallGridSize);
  drawingWallGridSizeRef.current = drawingWallGridSize;
  const drawingWallPosXRef = useRef<number>(drawingWallPosX);
  drawingWallPosXRef.current = drawingWallPosX;
  const drawingWallPosYRef = useRef<number>(drawingWallPosY);
  drawingWallPosYRef.current = drawingWallPosY;
  const drawingWallOffsetRef = useRef<number>(drawingWallOffset);
  drawingWallOffsetRef.current = drawingWallOffset;
  const drawingWallRotationDegRef = useRef<number>(drawingWallRotationDeg);
  drawingWallRotationDegRef.current = drawingWallRotationDeg;
  const drawingWallPitchDegRef = useRef<number>(drawingWallPitchDeg);
  drawingWallPitchDegRef.current = drawingWallPitchDeg;
  const drawingWallRollDegRef = useRef<number>(drawingWallRollDeg);
  drawingWallRollDegRef.current = drawingWallRollDeg;

  // 2. Geometría Poligonal / Píxel Limpio (Sin Esferas) y Profundidad Cromática
  const [pixelStyle, setPixelStyle] =
    useState<CrispPixelStyle>('polygonal_holo_mesh');
  const pixelStyleRef = useRef<CrispPixelStyle>(pixelStyle);
  pixelStyleRef.current = pixelStyle;
  const isWorkMenuHiddenRef = useRef<boolean>(isWorkMenuHidden);
  isWorkMenuHiddenRef.current = isWorkMenuHidden;
  // 128 × 128 = 16,384 celdas por sub-capa (49,152 en 3 sub-capas a 60 FPS fluidos)
  const [resolution, setResolution] = useState<SamplingResolution>(128);
  const [pixelSize, setPixelSize] = useState<number>(1.42);
  const [pixelCrispness, setPixelCrispness] = useState<number>(0.92);
  const [colorMode, setColorMode] = useState<ColorDepthMode>('rgb_deep');
  const [colorDepthBoost, setColorDepthBoost] = useState<number>(0.90);

  // 3. Sombras Desfasadas (Eco 3/4 + Espejo 36:63) — Célula M7 en reposo [9°:0] por defecto (0 overdraw)
  const [enableDesfasadaShadows, setEnableDesfasadaShadows] =
    useState<boolean>(false);
  const [shadowMode, setShadowMode] = useState<DesfasadaShadowMode>(
    'harmonic_3_4_and_mirror'
  );
  const [shadowSeparationZ, setShadowSeparationZ] = useState<number>(0.34);
  const [shadowPhaseAngleDeg, setShadowPhaseAngleDeg] = useState<number>(36);
  const [shadowLateralShift, setShadowLateralShift] = useState<number>(0.18);
  const [shadowOpacity, setShadowOpacity] = useState<number>(0.58);

  // 4. Matriz Matemática Espacial 3x3 (Lo Shu 15-15-15, Suma = 45) + Motor v5
  const [matrixWeights, setMatrixWeights] = useState<number[]>([
    4, 9, 2,
    3, 5, 7,
    8, 1, 6,
  ]);
  const [extrusionDepth, setExtrusionDepth] = useState<number>(0.62);
  const [mirrorSolidEnabled, setMirrorSolidEnabled] = useState<boolean>(true);
  const mirrorSolidEnabledRef = useRef<boolean>(mirrorSolidEnabled);
  mirrorSolidEnabledRef.current = mirrorSolidEnabled;
  const [activeCleanMenuTab, setActiveCleanMenuTab] = useState<
    'fotos_capas' | 'volumen_espejo' | 'pintar_unir' | 'guardar_teatro'
  >('pintar_unir');
  const [isTopPanelMinimized, setIsTopPanelMinimized] = useState<boolean>(false);
  const [isEditingFavoritesBar, setIsEditingFavoritesBar] = useState<boolean>(false);
  const DEFAULT_FAVORITE_BAR_IDS = [
    'orbit',
    'pen',
    'eraser',
    'restore',
    'sphere_select',
    'bind_node',
    'move_node',
    'baby_breath',
    'mirror_solid',
    'shadow_dir',
    'remove_bg',
    'dup_keyframe',
  ];
  const [favoriteBarItems, setFavoriteBarItems] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('luct_holo_favorites_bar_v2');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_FAVORITE_BAR_IDS;
  });
  const toggleFavoriteBarItem = (favId: string) => {
    setFavoriteBarItems((prev) => {
      const next = prev.includes(favId)
        ? prev.filter((id) => id !== favId)
        : [...prev, favId];
      try {
        localStorage.setItem('luct_holo_favorites_bar_v2', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };
  const [showLegacyAdvancedMenus, setShowLegacyAdvancedMenus] = useState<boolean>(false);
  const [matrixSmoothingPasses, setMatrixSmoothingPasses] = useState<number>(1);
  // invertRelief = false para que la cavidad amniótica oscura sea profunda (-Z) y el bebé y paredes cálidas sobresalgan (+Z)
  const [invertRelief, setInvertRelief] = useState<boolean>(false);
  const [selectedFingerN, setSelectedFingerN] = useState<number>(7);

  // 5. Ciclo de Fase (Ondeo opcional por casilla, apagado por defecto) y Exportación a Escenario (Hoja 07)
  const [isPlayingCycle, setIsPlayingCycle] = useState<boolean>(false);
  const isPlayingCycleRef = useRef<boolean>(isPlayingCycle);
  isPlayingCycleRef.current = isPlayingCycle;
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const autoRotateRef = useRef<boolean>(autoRotate);
  autoRotateRef.current = autoRotate;
  const [isPotterWheelRotating, setIsPotterWheelRotating] = useState<boolean>(false);
  const isPotterWheelRotatingRef = useRef<boolean>(isPotterWheelRotating);
  isPotterWheelRotatingRef.current = isPotterWheelRotating;
  const [actorName, setActorName] = useState<string>('Objeto Holográfico 3D');
  const [statusToast, setStatusToast] = useState<string | null>(null);

  // 6. OPCIÓN 1 (ORIGAMI MULTI-CRUZ CON PUNTOS DE APOYO POR CUADRANTE) & SELECCIONADOR ESFÉRICO 3D (DENTRO / FUERA POR ARRASTRE)
  const [origamiMultiCrossEnabled, setOrigamiMultiCrossEnabled] = useState<boolean>(false);
  const [origamiSubCrossGrid, setOrigamiSubCrossGrid] = useState<OrigamiSubCrossGrid>(2);
  const [origamiCornerFoldDeg, setOrigamiCornerFoldDeg] = useState<number>(52);
  const [origamiSupportRadius, setOrigamiSupportRadius] = useState<number>(0.42);
  const [origamiShowCrossGuides, setOrigamiShowCrossGuides] = useState<boolean>(true);

  // Estados del Seleccionador Esférico 3D (0% deformación automática; muestra en vivo qué píxeles selecciona y cuáles protege)
  const [sphereSelectorEnabled, setSphereSelectorEnabled] = useState<boolean>(false);
  const [sphereSelectionMode, setSphereSelectionMode] = useState<SphereSelectionMode>('inside');
  const [sphereDragBehavior, setSphereDragBehavior] = useState<SphereDragBehavior>('elastic_stretch');
  const [sphereShowProtectionMap, setSphereShowProtectionMap] = useState<boolean>(true);
  const [sphereSelectedStats, setSphereSelectedStats] = useState<{
    selectedCount: number;
    protectedCount: number;
  }>({ selectedCount: 0, protectedCount: 0 });
  const [sphereCenter, setSphereCenter] = useState<{ x: number; y: number; z: number }>({
    x: 0,
    y: 0,
    z: 0.0,
  });
  const [sphereRadius, setSphereRadius] = useState<number>(0.65);

  const sphereSelectorEnabledRef = useRef<boolean>(sphereSelectorEnabled);
  sphereSelectorEnabledRef.current = sphereSelectorEnabled;
  const sphereSelectionModeRef = useRef<SphereSelectionMode>(sphereSelectionMode);
  sphereSelectionModeRef.current = sphereSelectionMode;
  const sphereDragBehaviorRef = useRef<SphereDragBehavior>(sphereDragBehavior);
  sphereDragBehaviorRef.current = sphereDragBehavior;
  const sphereShowProtectionMapRef = useRef<boolean>(sphereShowProtectionMap);
  sphereShowProtectionMapRef.current = sphereShowProtectionMap;
  const sphereCenterRef = useRef<{ x: number; y: number; z: number }>(sphereCenter);
  sphereCenterRef.current = sphereCenter;
  const sphereRadiusRef = useRef<number>(sphereRadius);
  sphereRadiusRef.current = sphereRadius;

  const [blacksmithMoldEnabled, setBlacksmithMoldEnabled] = useState<boolean>(false);
  const [blacksmithMoldShape, setBlacksmithMoldShape] = useState<BlacksmithMoldShape>('sphere');
  const [blacksmithMoldRadius, setBlacksmithMoldRadius] = useState<number>(0.78);
  const [blacksmithMoldApexZ, setBlacksmithMoldApexZ] = useState<number>(0.22);
  const [blacksmithDrapeStrength, setBlacksmithDrapeStrength] = useState<number>(0.0);
  const [blacksmithShowMoldWireframe, setBlacksmithShowMoldWireframe] = useState<boolean>(false);

  const [hammerDragRadius, setHammerDragRadius] = useState<number>(0.46);
  const [hammerBlowForce, setHammerBlowForce] = useState<number>(-0.14);
  const [hammerLateralTension, setHammerLateralTension] = useState<number>(0.24);
  const [hammerBlowCount, setHammerBlowCount] = useState<number>(0);

  const hammerDragRadiusRef = useRef<number>(hammerDragRadius);
  hammerDragRadiusRef.current = hammerDragRadius;
  const hammerBlowForceRef = useRef<number>(hammerBlowForce);
  hammerBlowForceRef.current = hammerBlowForce;
  const hammerLateralTensionRef = useRef<number>(hammerLateralTension);
  hammerLateralTensionRef.current = hammerLateralTension;
  const blacksmithMoldEnabledRef = useRef<boolean>(blacksmithMoldEnabled);
  blacksmithMoldEnabledRef.current = blacksmithMoldEnabled;
  const blacksmithMoldShapeRef = useRef<BlacksmithMoldShape>(blacksmithMoldShape);
  blacksmithMoldShapeRef.current = blacksmithMoldShape;
  const blacksmithMoldRadiusRef = useRef<number>(blacksmithMoldRadius);
  blacksmithMoldRadiusRef.current = blacksmithMoldRadius;
  const blacksmithMoldApexZRef = useRef<number>(blacksmithMoldApexZ);
  blacksmithMoldApexZRef.current = blacksmithMoldApexZ;

  // Estadísticas del modelo activo, Búfer Plano 9B LUCT y telemetría simbiótica en tiempo real
  const [activePixelCount, setActivePixelCount] = useState<number>(0);
  const [erasedPixelCount, setErasedPixelCount] = useState<number>(0);
  const [buildTimeMs, setBuildTimeMs] = useState<number>(0);
  const [liveFps] = useState<number>(60);
  const fpsBadgeDomRef = useRef<HTMLSpanElement | null>(null);
  const [flatMemoryStats, setFlatMemoryStats] = useState<LuctFlatMemoryStats>(() =>
    computeLuctFlatMemoryStats(0, 'cap4_u8')
  );
  const [showSymbioticCellInspector, setShowSymbioticCellInspector] =
    useState<boolean>(false);
  const needsRenderRef = useRef<boolean>(true);

  // Menú Flotante Desprendible (Pop-up de Células) con Movimiento, Escala/Tamaño y Grilla 3×3 (Celda 1..9)
  const [isMenuDetached, setIsMenuDetached] = useState<boolean>(false);
  const [isMenuPinned, setIsMenuPinned] = useState<boolean>(false);
  const [isMenuCollapsed, setIsMenuCollapsed] = useState<boolean>(false);
  const [menuCanvasPos, setMenuCanvasPos] = useState<{ x: number; y: number }>({ x: 12, y: 12 });
  const [menuPopupWidth, setMenuPopupWidth] = useState<number>(380);
  const [menuPopupScale, setMenuPopupScale] = useState<number>(1.0);
  const [menuCellSlot, setMenuCellSlot] = useState<number>(1);
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const rebuildHologramGeometryRef = useRef<() => void>(() => {});
  const handleUndoRef = useRef<() => void>(() => {});
  const handleRedoRef = useRef<() => void>(() => {});
  const isDraggingMenuRef = useRef<boolean>(false);
  const menuDragOffsetRef = useRef<{ offsetX: number; offsetY: number }>({ offsetX: 0, offsetY: 0 });
  const isResizingMenuRef = useRef<boolean>(false);
  const menuResizeStartRef = useRef<{ startX: number; startY: number; startW: number; startScale: number }>({
    startX: 0,
    startY: 0,
    startW: 380,
    startScale: 1.0,
  });

  const handleSnapMenuToGridCell = (cell1to9: number) => {
    setMenuCellSlot(cell1to9);
    const container = canvasContainerRef.current;
    const cw = container ? container.clientWidth : 800;
    const ch = container ? container.clientHeight : 600;
    const effW = Math.min(cw - 16, menuPopupWidth * menuPopupScale);
    const effH = isMenuCollapsed ? 90 : 190 * menuPopupScale;
    const col = (cell1to9 - 1) % 3; // 0: Izq, 1: Centro, 2: Der
    const row = Math.floor((cell1to9 - 1) / 3); // 0: Arriba, 1: Medio, 2: Abajo
    const x =
      col === 0
        ? 10
        : col === 1
        ? Math.max(10, Math.round((cw - effW) / 2))
        : Math.max(10, Math.round(cw - effW - 10));
    const y =
      row === 0
        ? 10
        : row === 1
        ? Math.max(10, Math.round((ch - effH) / 2))
        : Math.max(10, Math.round(ch - effH - 12));
    setMenuCanvasPos({ x, y });
  };

  const handleMenuDragStart = (e: React.PointerEvent) => {
    if (isMenuPinned) return;
    isDraggingMenuRef.current = true;
    menuDragOffsetRef.current = {
      offsetX: e.clientX - menuCanvasPos.x,
      offsetY: e.clientY - menuCanvasPos.y,
    };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  const handleMenuDragMove = (e: React.PointerEvent) => {
    if (!isDraggingMenuRef.current || isMenuPinned) return;
    const container = canvasContainerRef.current;
    const maxX = container ? Math.max(40, container.clientWidth - 140) : 700;
    const maxY = container ? Math.max(40, container.clientHeight - 60) : 500;
    const nx = Math.max(6, Math.min(maxX, e.clientX - menuDragOffsetRef.current.offsetX));
    const ny = Math.max(6, Math.min(maxY, e.clientY - menuDragOffsetRef.current.offsetY));
    setMenuCanvasPos({ x: nx, y: ny });
  };

  const handleMenuDragEnd = (e: React.PointerEvent) => {
    isDraggingMenuRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
  };

  const handleMenuResizeStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    isResizingMenuRef.current = true;
    menuResizeStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startW: menuPopupWidth,
      startScale: menuPopupScale,
    };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  const handleMenuResizeMove = (e: React.PointerEvent) => {
    if (!isResizingMenuRef.current) return;
    e.stopPropagation();
    const dx = e.clientX - menuResizeStartRef.current.startX;
    const dy = e.clientY - menuResizeStartRef.current.startY;
    const container = canvasContainerRef.current;
    const maxAllowedW = container ? Math.max(240, container.clientWidth - 16) : 680;
    const nextW = Math.round(
      Math.max(230, Math.min(maxAllowedW, menuResizeStartRef.current.startW + dx))
    );
    const nextScale = Number(
      Math.max(0.75, Math.min(1.25, menuResizeStartRef.current.startScale + dy * 0.0015)).toFixed(2)
    );
    setMenuPopupWidth(nextW);
    setMenuPopupScale(nextScale);
  };

  const handleMenuResizeEnd = (e: React.PointerEvent) => {
    e.stopPropagation();
    isResizingMenuRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
  };

  // Referencias Three.js y estado en caliente sin re-render bloqueante
  const mountContainerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const hologramGroupRef = useRef<THREE.Group | null>(null);
  const exoSkeletonGroupRef = useRef<THREE.Group | null>(null);
  const forgeMoldGroupRef = useRef<THREE.Group | null>(null);
  const memoryOrbsGroupRef = useRef<THREE.Group | null>(null);
  const brushCursorMeshRef = useRef<THREE.Mesh | null>(null);
  const fileInputMainRef = useRef<HTMLInputElement | null>(null);
  const fileInputNewLayerRef = useRef<HTMLInputElement | null>(null);
  const fileInputMultiPartsRef = useRef<HTMLInputElement | null>(null);

  const exoNodesRef = useRef<ExoBoneNode[]>(exoNodes);
  exoNodesRef.current = exoNodes;
  const selectedBoneIdRef = useRef<string>(selectedBoneId);
  selectedBoneIdRef.current = selectedBoneId;
  const pendingConnectOriginIdRef = useRef<string | null>(pendingConnectOriginId);
  pendingConnectOriginIdRef.current = pendingConnectOriginId;
  const chainOnAddNodeRef = useRef<boolean>(chainOnAddNode);
  chainOnAddNodeRef.current = chainOnAddNode;
  const kinematicChainDragRef = useRef<boolean>(kinematicChainDrag);
  kinematicChainDragRef.current = kinematicChainDrag;
  const layersRef = useRef<HologramPartLayer[]>(layers);
  layersRef.current = layers;

  const layerRuntimeMapRef = useRef<
    Record<
      string,
      {
        layerGroup: THREE.Group;
        frontPoints: THREE.Points | null;
        synLivePoints: THREE.Points;
        layerShaderMaterials: THREE.ShaderMaterial[];
        instancedVoxelMesh: THREE.InstancedMesh | null;
        voxelScales: Float32Array;
        gridIndices: Int32Array;
        vertexIndexGrid: Int32Array;
        restPositions: Float32Array; // posiciones base antes de aplicar deformación del Exoesqueleto
        exoDeformedPositions: Float32Array; // posiciones tras aplicar el Exoesqueleto (base para Esferas de Recuerdo)
        baseColors: Float32Array; // colores RGB originales para restaurar o resaltar selección/protección en vivo
        luctFlatBuffer?: LuctFlatVoxelBuffer; // Búfer plano contiguo único de 9 bytes/vóxel (Cap. 4 / Cap. 1)
        geometry: THREE.BufferGeometry;
        mirrorGeometry?: THREE.BufferGeometry | null;
        synapticGridGeometry: THREE.BufferGeometry; // Búfer O(1) pre-indexado (w*h) para trazos en aire vacío
        isDisplaced?: boolean;
        hasActiveMemoryEffect?: boolean;
        wasSphereVisActive?: boolean;
        cpuMemoryDisplaced?: boolean;
      }
    >
  >({});

  const exoNodeMeshesRef = useRef<Record<string, THREE.Mesh>>({});
  const shaderMaterialsRef = useRef<THREE.ShaderMaterial[]>([]);
  const stampExplanatoryShape3DRef = useRef<
    ((centerU?: number, centerV?: number) => void) | null
  >(null);

  const showToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(null), 3500);
  };

  // ─── ORGANIZACIÓN DEL MENÚ POR ÁREAS Y SUB-MENÚS CONTEXTUALES + HERRAMIENTA DE TEJIDO (COSER 2 CAPAS) ───
  const [activeMenuArea, setActiveMenuArea] = useState<
    'area_origen_capas' | 'area_escultura_lapiz' | 'area_tejido_costura' | 'area_robot_npc'
  >('area_origen_capas');
  const [sewLayerAId, setSewLayerAId] = useState<string>('');
  const [sewLayerBId, setSewLayerBId] = useState<string>('');
  const [sewRectCenterX, setSewRectCenterX] = useState<number>(0.0);
  const [sewRectCenterY, setSewRectCenterY] = useState<number>(0.0);
  const [sewRectWidth, setSewRectWidth] = useState<number>(0.85);
  const [sewRectHeight, setSewRectHeight] = useState<number>(0.85);
  const [sewStitchTension, setSewStitchTension] = useState<number>(0.78);
  const stitchActionRef = useRef<() => void>(() => {});

  // Comentario flotante conciso para cada herramienta ("Herramienta para X cosa")
  const toolFloatingCommentMap: Record<string, { name: string; comment: string }> = {
    orbit: {
      name: 'Orbitar 3D',
      comment: 'Herramienta para girar la cámara alrededor del holograma.',
    },
    sphere_selector: {
      name: 'Esfera 3D',
      comment: 'Herramienta para encerrar puntos en una esfera, moldearlos o cortarlos como una pieza nueva.',
    },
    sew_layers: {
      name: 'Coser al Centro',
      comment: 'Herramienta para estirar y atraer los extremos de 2 piezas hacia el centro poco a poco con cada clic.',
    },
    synaptic_pen: {
      name: 'Lápiz 3D',
      comment: 'Herramienta para pintar y agregar puntos con color y relieve.',
    },
    shape_stamp: {
      name: 'Flechas y Formas 3D',
      comment: 'Estampa flechas rectas, flechas curvas, círculos y cuadrados sobre la Grilla 3D para explicaciones.',
    },
    eyedropper_3d: {
      name: 'Gotero',
      comment: 'Herramienta para copiar el color y la profundidad del punto que toques.',
    },
    erase: {
      name: 'Borrador',
      comment: 'Herramienta para borrar puntos del holograma.',
    },
    restore: {
      name: 'Restaurar',
      comment: 'Herramienta para recuperar puntos borrados.',
    },
    move_xy: {
      name: 'Mover Puntos',
      comment: 'Herramienta para arrastrar y acomodar puntos hacia los lados.',
    },
    move_z: {
      name: 'Volumen Z',
      comment: 'Herramienta para empujar o sacar relieve hacia adelante o atrás.',
    },
    voxel_scale_up: {
      name: 'Agrandar Punto',
      comment: 'Herramienta para engrosar los puntos que toques.',
    },
    voxel_scale_down: {
      name: 'Achicar Punto',
      comment: 'Herramienta para afinar los puntos que toques.',
    },
    exo_add: {
      name: '+ Nodo',
      comment: 'Herramienta para colocar articulaciones sobre la figura.',
    },
    exo_connect: {
      name: 'Conectar A→B',
      comment: 'Herramienta para unir dos articulaciones haciendo clic en A y luego en B.',
    },
    exo_drag: {
      name: 'Articular',
      comment: 'Herramienta para doblar y mover las articulaciones de la figura.',
    },
  };
  const currentToolFloatingInfo = toolFloatingCommentMap[activeTool] || {
    name: activeTool,
    comment: 'Herramienta para esculpir y ensamblar el holograma 3D.',
  };

  const getOrCreateEditBuffer = useCallback(
    (layerId: string, res: number): PixelEditBuffer => {
      const totalCells = res * res;
      const existing = pixelEditsRef.current[layerId];
      if (
        existing &&
        existing.erased.length === totalCells &&
        existing.voxelScale &&
        existing.voxelScale.length === totalCells &&
        existing.customRGB &&
        existing.customRGB.length === totalCells * 4
      ) {
        return existing;
      }
      const voxelScale = new Float32Array(totalCells);
      voxelScale.fill(1.0);
      const created: PixelEditBuffer = {
        deltaXYZ: new Float32Array(totalCells * 3),
        erased: new Uint8Array(totalCells),
        voxelScale,
        customRGB: new Uint8Array(totalCells * 4),
      };
      pixelEditsRef.current[layerId] = created;
      return created;
    },
    []
  );

  // Guardar instantánea en la pila de Deshacer (Undo) con referencia estable O(1)
  const pushUndoSnapshot = useCallback(
    (label: string) => {
      const clonedEdits: Record<
        string,
        {
          deltaXYZ: Float32Array;
          erased: Uint8Array;
          voxelScale: Float32Array;
          customRGB: Uint8Array;
        }
      > = {};
      Object.entries(pixelEditsRef.current).forEach(([k, buf]) => {
        clonedEdits[k] = {
          deltaXYZ: new Float32Array(buf.deltaXYZ),
          erased: new Uint8Array(buf.erased),
          voxelScale: new Float32Array(buf.voxelScale),
          customRGB: new Uint8Array(buf.customRGB),
        };
      });

      const snapshot: HistorySnapshot = {
        layers: JSON.parse(JSON.stringify(layersRef.current)),
        exoNodes: JSON.parse(JSON.stringify(exoNodesRef.current)),
        editsByLayer: clonedEdits,
        label,
      };
      undoStackRef.current.push(snapshot);
      if (undoStackRef.current.length > 35) {
        undoStackRef.current.shift();
      }
      redoStackRef.current = [];
      setUndoCount(undoStackRef.current.length);
      setRedoCount(0);
    },
    []
  );

  const handleUndo = useCallback(() => {
    if (undoStackRef.current.length === 0) return;
    const prev = undoStackRef.current.pop()!;

    const currentEdits: Record<
      string,
      {
        deltaXYZ: Float32Array;
        erased: Uint8Array;
        voxelScale: Float32Array;
        customRGB: Uint8Array;
      }
    > = {};
    Object.entries(pixelEditsRef.current).forEach(([k, buf]) => {
      currentEdits[k] = {
        deltaXYZ: new Float32Array(buf.deltaXYZ),
        erased: new Uint8Array(buf.erased),
        voxelScale: new Float32Array(buf.voxelScale),
        customRGB: new Uint8Array(buf.customRGB),
      };
    });
    redoStackRef.current.push({
      layers: JSON.parse(JSON.stringify(layersRef.current)),
      exoNodes: JSON.parse(JSON.stringify(exoNodesRef.current)),
      editsByLayer: currentEdits,
      label: prev.label,
    });

    const restoredEdits: Record<string, PixelEditBuffer> = {};
    Object.entries(prev.editsByLayer).forEach(([k, buf]) => {
      restoredEdits[k] = {
        deltaXYZ: new Float32Array(buf.deltaXYZ),
        erased: new Uint8Array(buf.erased),
        voxelScale: new Float32Array(buf.voxelScale),
        customRGB: new Uint8Array(buf.customRGB),
      };
    });
    pixelEditsRef.current = restoredEdits;
    layersRef.current = prev.layers;
    exoNodesRef.current = prev.exoNodes;
    setLayers(prev.layers);
    setExoNodes(prev.exoNodes);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);

    // RECONSTRUCCIÓN INMEDIATA DE LA MALLA Y PÍXELES 3D EN THREE.JS / GPU
    if (rebuildHologramGeometryRef.current) {
      rebuildHologramGeometryRef.current();
    }
    showToast(`Deshacer aplicado (${prev.label}).`);
  }, []);
  handleUndoRef.current = handleUndo;

  const handleRedo = useCallback(() => {
    if (redoStackRef.current.length === 0) return;
    const next = redoStackRef.current.pop()!;

    const currentEdits: Record<
      string,
      {
        deltaXYZ: Float32Array;
        erased: Uint8Array;
        voxelScale: Float32Array;
        customRGB: Uint8Array;
      }
    > = {};
    Object.entries(pixelEditsRef.current).forEach(([k, buf]) => {
      currentEdits[k] = {
        deltaXYZ: new Float32Array(buf.deltaXYZ),
        erased: new Uint8Array(buf.erased),
        voxelScale: new Float32Array(buf.voxelScale),
        customRGB: new Uint8Array(buf.customRGB),
      };
    });
    undoStackRef.current.push({
      layers: JSON.parse(JSON.stringify(layersRef.current)),
      exoNodes: JSON.parse(JSON.stringify(exoNodesRef.current)),
      editsByLayer: currentEdits,
      label: next.label,
    });

    const restoredEdits: Record<string, PixelEditBuffer> = {};
    Object.entries(next.editsByLayer).forEach(([k, buf]) => {
      restoredEdits[k] = {
        deltaXYZ: new Float32Array(buf.deltaXYZ),
        erased: new Uint8Array(buf.erased),
        voxelScale: new Float32Array(buf.voxelScale),
        customRGB: new Uint8Array(buf.customRGB),
      };
    });
    pixelEditsRef.current = restoredEdits;
    layersRef.current = next.layers;
    exoNodesRef.current = next.exoNodes;
    setLayers(next.layers);
    setExoNodes(next.exoNodes);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);

    // RECONSTRUCCIÓN INMEDIATA DE LA MALLA Y PÍXELES 3D EN THREE.JS / GPU
    if (rebuildHologramGeometryRef.current) {
      rebuildHologramGeometryRef.current();
    }
    showToast(`Rehacer aplicado (${next.label}).`);
  }, []);
  handleRedoRef.current = handleRedo;

  // ─── DEFORMACIÓN DE PÍXELES Y POLÍGONOS POR EL EXOESQUELETO (CONEXIÓN A → B) ───
  const applyExoskeletonToLayerGeometries = useCallback(
    (currentNodes: ExoBoneNode[]) => {
      const exoGroup = exoSkeletonGroupRef.current;
      const selBoneId = selectedBoneIdRef.current;
      const pendingOriginId = pendingConnectOriginIdRef.current;

      const nodeMap: Record<string, ExoBoneNode> = {};
      currentNodes.forEach((n) => {
        nodeMap[n.id] = n;
      });

      if (exoGroup) {
        while (exoGroup.children.length > 0) {
          const ch = exoGroup.children[0] as THREE.Mesh | THREE.Line;
          if (ch.geometry) ch.geometry.dispose();
          if (ch.material) {
            if (Array.isArray(ch.material)) {
              ch.material.forEach((m) => m.dispose());
            } else {
              ch.material.dispose();
            }
          }
          exoGroup.remove(ch);
        }
        exoNodeMeshesRef.current = {};

        if (exoEnabled && exoVisibleSuit) {
          // Dibujar huesos stick conectados (vínculos A -> B entre parentId y nodo actual)
          currentNodes.forEach((node) => {
            if (node.parentId && nodeMap[node.parentId] && node.parentId !== node.id) {
              const p = nodeMap[node.parentId];
              const startVec = new THREE.Vector3(
                p.restX + p.dx,
                p.restY + p.dy,
                p.restZ + p.dz + 0.08
              );
              const endVec = new THREE.Vector3(
                node.restX + node.dx,
                node.restY + node.dy,
                node.restZ + node.dz + 0.08
              );
              const pts = [startVec, endVec];
              const isLinkHighlighted =
                node.id === selBoneId || p.id === selBoneId;
              const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
              const lineMat = new THREE.LineBasicMaterial({
                color: isLinkHighlighted ? 0x22d3ee : 0xfacc15,
                transparent: true,
                opacity: 0.95,
                depthTest: false,
              });
              const line = new THREE.Line(lineGeo, lineMat);
              line.renderOrder = 90;
              exoGroup.add(line);

              // Punto direccional en el tercio final del hueso (indica dirección A -> B)
              const dirDotGeo = new THREE.OctahedronGeometry(0.024, 0);
              const dirDotMat = new THREE.MeshBasicMaterial({
                color: 0x38bdf8,
                depthTest: false,
              });
              const dirDot = new THREE.Mesh(dirDotGeo, dirDotMat);
              dirDot.position.lerpVectors(startVec, endVec, 0.72);
              dirDot.renderOrder = 91;
              exoGroup.add(dirDot);
            }
          });

          // Dibujar articulaciones (Nodos de control del Exoesqueleto)
          currentNodes.forEach((node) => {
            const isSel = node.id === selBoneId;
            const isPendingA = node.id === pendingOriginId;
            const jointGeo = new THREE.OctahedronGeometry(
              isPendingA ? 0.075 : isSel ? 0.065 : 0.048,
              1
            );
            const jointMat = new THREE.MeshBasicMaterial({
              color: isPendingA
                ? 0x22d3ee
                : isSel
                ? 0x10b981
                : 0xfacc15,
              wireframe: false,
              depthTest: false,
            });
            const jointMesh = new THREE.Mesh(jointGeo, jointMat);
            jointMesh.position.set(
              node.restX + node.dx,
              node.restY + node.dy,
              node.restZ + node.dz + 0.08
            );
            jointMesh.renderOrder = 95;
            jointMesh.userData = { boneId: node.id };
            exoGroup.add(jointMesh);
            exoNodeMeshesRef.current[node.id] = jointMesh;

            // Anillo del radio de influencia del nodo seleccionado o Selección A
            if (isSel || isPendingA) {
              const infRingGeo = new THREE.RingGeometry(
                node.radius * 0.95,
                node.radius,
                24
              );
              const infRingMat = new THREE.MeshBasicMaterial({
                color: isPendingA ? 0x22d3ee : 0x10b981,
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.5,
                depthTest: false,
              });
              const infRing = new THREE.Mesh(infRingGeo, infRingMat);
              infRing.position.copy(jointMesh.position);
              infRing.renderOrder = 92;
              exoGroup.add(infRing);
            }
          });
        }
      }

      // Precomputar cápsulas de hueso (Segmento A -> B si tiene padre, o pivote puntual si es raíz)
      const activeBones = currentNodes.map((b) => {
        const rad = (b.rotZDeg * Math.PI) / 180;
        const r = Math.max(0.01, b.radius);
        const parent =
          b.parentId && b.parentId !== b.id ? nodeMap[b.parentId] : null;
        const ax = parent ? parent.restX : b.restX;
        const ay = parent ? parent.restY : b.restY;
        const abx = b.restX - ax;
        const aby = b.restY - ay;
        const abLenSq = abx * abx + aby * aby;
        const hasSegment = Boolean(parent && abLenSq > 1e-4);

        const displaced =
          Math.abs(b.dx) > 1e-4 ||
          Math.abs(b.dy) > 1e-4 ||
          Math.abs(b.dz) > 1e-4 ||
          Math.abs(b.rotZDeg) > 1e-3 ||
          (parent
            ? Math.abs(parent.dx) > 1e-4 ||
              Math.abs(parent.dy) > 1e-4 ||
              Math.abs(parent.dz) > 1e-4
            : false);

        return {
          restX: b.restX,
          restY: b.restY,
          ax,
          ay,
          abx,
          aby,
          invAbLenSq: hasSegment ? 1.0 / abLenSq : 0,
          hasSegment,
          adx: parent ? parent.dx : b.dx,
          ady: parent ? parent.dy : b.dy,
          adz: parent ? parent.dz : b.dz,
          radius: r,
          radiusSq: r * r,
          invRadiusSq: 1.0 / (r * r),
          dx: b.dx,
          dy: b.dy,
          dz: b.dz,
          cosA: Math.cos(rad),
          sinA: Math.sin(rad),
          displaced,
          boundLayerId: b.boundLayerId,
        };
      });

      const anyDisplaced =
        exoEnabled && activeBones.some((b) => b.displaced);

      // Aplicar articulación del Exoesqueleto sobre los vértices de cada capa (Puntos, Polígonos, Cara Espejo y Vóxeles) sin raíces cuadradas
      const dummyVoxel = new THREE.Object3D();
      Object.entries(layerRuntimeMapRef.current).forEach(([layerId, runtime]) => {
        const posAttr = runtime.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const posArr = posAttr.array as Float32Array;
        const mirrorPosAttr = runtime.mirrorGeometry
          ? (runtime.mirrorGeometry.getAttribute('position') as THREE.BufferAttribute)
          : null;
        const mirrorPosArr = mirrorPosAttr
          ? (mirrorPosAttr.array as Float32Array)
          : null;
        const rest = runtime.restPositions;
        const exoDef = runtime.exoDeformedPositions;
        const count = posAttr.count;
        const instMesh = runtime.instancedVoxelMesh;
        const vScales = runtime.voxelScales;

        if (!anyDisplaced) {
          if (!runtime.isDisplaced) {
            return;
          }
          runtime.isDisplaced = false;
          exoDef.set(rest);
          posArr.set(rest);
          if (mirrorPosArr && mirrorPosAttr) {
            for (let i = 0; i < count; i++) {
              const i3 = i * 3;
              mirrorPosArr[i3] = rest[i3];
              mirrorPosArr[i3 + 1] = rest[i3 + 1];
              mirrorPosArr[i3 + 2] = -rest[i3 + 2];
            }
            mirrorPosAttr.needsUpdate = true;
          }
          if (instMesh) {
            for (let i = 0; i < count; i++) {
              const i3 = i * 3;
              dummyVoxel.position.set(rest[i3], rest[i3 + 1], rest[i3 + 2]);
              dummyVoxel.scale.setScalar(vScales[i] || 1.0);
              dummyVoxel.updateMatrix();
              instMesh.setMatrixAt(i, dummyVoxel.matrix);
            }
            instMesh.instanceMatrix.needsUpdate = true;
          }
          posAttr.needsUpdate = true;
          return;
        }

        runtime.isDisplaced = true;

        const numBones = activeBones.length;
        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          const rx = rest[i3];
          const ry = rest[i3 + 1];
          const rz = rest[i3 + 2];

          let totalWeight = 0;
          let sumDx = 0;
          let sumDy = 0;
          let sumDz = 0;

          for (let b = 0; b < numBones; b++) {
            const bone = activeBones[b];
            if (bone.boundLayerId && bone.boundLayerId !== layerId) {
              continue;
            }
            if (bone.hasSegment) {
              // Proyección sobre el hueso conectado A -> B para deformar el puente entre ambos nodos
              let t =
                ((rx - bone.ax) * bone.abx + (ry - bone.ay) * bone.aby) *
                bone.invAbLenSq;
              if (t < 0.0) t = 0.0;
              else if (t > 1.0) t = 1.0;

              const projX = bone.ax + t * bone.abx;
              const projY = bone.ay + t * bone.aby;
              const distX = rx - projX;
              const distY = ry - projY;
              const distSq = distX * distX + distY * distY;

              if (distSq < bone.radiusSq) {
                const uSq = 1.0 - distSq * bone.invRadiusSq;
                const w = uSq * uSq;

                if (bone.displaced) {
                  const segDx = bone.adx + (bone.dx - bone.adx) * t;
                  const segDy = bone.ady + (bone.dy - bone.ady) * t;
                  const segDz = bone.adz + (bone.dz - bone.adz) * t;

                  const relBx = rx - bone.restX;
                  const relBy = ry - bone.restY;
                  const rotDx =
                    (relBx * bone.cosA - relBy * bone.sinA - relBx) * t;
                  const rotDy =
                    (relBx * bone.sinA + relBy * bone.cosA - relBy) * t;

                  sumDx += (segDx + rotDx) * w;
                  sumDy += (segDy + rotDy) * w;
                  sumDz += segDz * w;
                }
                totalWeight += w;
              }
            } else {
              const distX = rx - bone.restX;
              const distY = ry - bone.restY;
              const distSq = distX * distX + distY * distY;

              if (distSq < bone.radiusSq) {
                const uSq = 1.0 - distSq * bone.invRadiusSq;
                const w = uSq * uSq;

                if (bone.displaced) {
                  const rotDx = distX * bone.cosA - distY * bone.sinA - distX;
                  const rotDy = distX * bone.sinA + distY * bone.cosA - distY;

                  sumDx += (bone.dx + rotDx) * w;
                  sumDy += (bone.dy + rotDy) * w;
                  sumDz += bone.dz * w;
                }
                totalWeight += w;
              }
            }
          }

          if (totalWeight > 1.0) {
            const invW = 1.0 / totalWeight;
            sumDx *= invW;
            sumDy *= invW;
            sumDz *= invW;
          }

          const fx = rx + sumDx;
          const fy = ry + sumDy;
          const fz = rz + sumDz;
          exoDef[i3] = fx;
          exoDef[i3 + 1] = fy;
          exoDef[i3 + 2] = fz;
          posArr[i3] = fx;
          posArr[i3 + 1] = fy;
          posArr[i3 + 2] = fz;
          if (mirrorPosArr) {
            mirrorPosArr[i3] = fx;
            mirrorPosArr[i3 + 1] = fy;
            mirrorPosArr[i3 + 2] = -fz;
          }
          if (instMesh) {
            dummyVoxel.position.set(fx, fy, fz);
            dummyVoxel.scale.setScalar(vScales[i] || 1.0);
            dummyVoxel.updateMatrix();
            instMesh.setMatrixAt(i, dummyVoxel.matrix);
          }
        }
        posAttr.needsUpdate = true;
        if (mirrorPosAttr) {
          mirrorPosAttr.needsUpdate = true;
        }
        if (instMesh) {
          instMesh.instanceMatrix.needsUpdate = true;
        }
      });
    },
    [exoEnabled, exoVisibleSuit]
  );

  // Clave estructural de capas para reconstruir malla cuando cambia imagen, visibilidad, sub-capa, relieve o filtros individuales por capa
  const layersStructuralKey = useMemo(
    () =>
      layers
        .map(
          (l) =>
            `${l.id}:${l.sourceType}:${l.presetId}:${
              l.customImageDataUrl
                ? `${l.customImageDataUrl.length}_${l.customImageDataUrl.slice(-24)}`
                : '0'
            }:${l.visible ? 1 : 0}:${l.extrusionMult.toFixed(2)}:${
              l.subLayerFilter || 'all'
            }:${l.layerPixelStyle || ''}:${l.layerResolution || 0}:${
              l.layerPixelSize || 0
            }:${l.layerCrispness || 0}:${l.layerColorMode || ''}:${
              l.layerColorBoost || 0
            }:${
              l.layerInvertRelief !== undefined ? (l.layerInvertRelief ? 1 : 0) : ''
            }:${
              l.layerShadowEnabled !== undefined ? (l.layerShadowEnabled ? 1 : 0) : ''
            }:${l.layerShadowOffsetZ ?? ''}:${l.layerShadowOpacity ?? ''}:${
              l.layerMirrorSolid !== undefined ? (l.layerMirrorSolid ? 1 : 0) : ''
            }:${l.layerRemoveBg !== undefined ? (l.layerRemoveBg ? 1 : 0) : ''}:${
              l.layerBgRemoveMode || ''
            }:${l.layerBgThreshold ?? ''}`
        )
        .join('|'),
    [layers]
  );

  // ─── EVALUADOR MATEMÁTICO OPCIÓN 1: PLIEGUE ORIGAMI MULTI-CRUZ CON PUNTOS DE APOYO POR CUADRANTE ───
  const evaluateOrigamiMultiCrossPoint = useCallback(
    (
      baseX: number,
      baseY: number,
      subCrossGrid: OrigamiSubCrossGrid,
      foldDeg: number,
      supportRadiusRatio: number
    ): { fx: number; fy: number; fzDelta: number } => {
      const span = 2.4;
      const rad = (foldDeg * Math.PI) / 180;
      const cosA = Math.cos(rad);
      const sinA = Math.sin(rad);

      // Subdividir el lienzo en N×N cruces independientes (N=1 -> 1 cruz; N=2 -> 4 cruces, 1 por cuadrante; N=3 -> 9 cruces)
      const nGrid = subCrossGrid;
      const u = Math.max(0, Math.min(0.9999, baseX / span + 0.5));
      const v = Math.max(0, Math.min(0.9999, 0.5 - baseY / span));
      const qx = Math.floor(u * nGrid);
      const qy = Math.floor(v * nGrid);

      // Centro de la cruz local (Punto de Apoyo de ese cuadrante)
      const pivotX = ((qx + 0.5) / nGrid - 0.5) * span;
      const pivotY = (0.5 - (qy + 0.5) / nGrid) * span;
      const halfCell = span / (2 * nGrid);

      const relX = baseX - pivotX;
      const relY = baseY - pivotY;
      // Distancia de esquina respecto a los ejes de la cruz del cuadrante
      const cornerDistLocal = (Math.abs(relX) + Math.abs(relY)) * 0.70710678;
      const supportR = halfCell * supportRadiusRatio;
      const overSupportLocal = Math.max(0, cornerDistLocal - supportR);

      // Distancia de esquina global del lienzo (para reducir puntos de fuga exteriores)
      const globalCornerDist = (Math.abs(baseX) + Math.abs(baseY)) * 0.70710678;
      const globalSupportR = (span * 0.5) * Math.min(0.92, supportRadiusRatio + 0.18);
      const overSupportGlobal = Math.max(0, globalCornerDist - globalSupportR);

      // Al doblar las esquinas sobre el punto de apoyo local y global, X e Y se repliegan hacia el pivote y Z desciende
      const localPull =
        overSupportLocal > 0 && cornerDistLocal > 1e-4
          ? (overSupportLocal / cornerDistLocal) * (1 - cosA) * 0.62
          : 0;
      const globalPull =
        overSupportGlobal > 0 && globalCornerDist > 1e-4
          ? (overSupportGlobal / globalCornerDist) * (1 - cosA) * 0.38
          : 0;

      const fx =
        baseX - relX * localPull - baseX * globalPull;
      const fy =
        baseY - relY * localPull - baseY * globalPull;
      const fzDelta =
        -(overSupportLocal * sinA * 0.88 + overSupportGlobal * sinA * 0.52);

      return { fx, fy, fzDelta };
    },
    []
  );

  // ─── EVALUADOR MATEMÁTICO OPCIÓN 2: TRANSFORMACIÓN CUBO → ESFERA 3D (CUBO ESFERIZADO SIN ESCALÓN CIRCULAR) ───
  const evaluateBlacksmithMoldSurface = useCallback(
    (
      px: number,
      py: number,
      baseReliefZ: number,
      shape: BlacksmithMoldShape,
      moldRadius: number,
      moldApexZ: number
    ): {
      curvedX: number;
      curvedY: number;
      curvedZ: number;
      normX: number;
      normY: number;
      normZ: number;
      moldZ: number;
      overhangDist: number;
      pullX: number;
      pullY: number;
    } => {
      const halfSpan = 1.2; // Semiancho del contenedor Cúbico [-1.20, +1.20]³
      const safeR = Math.max(0.2, moldRadius);
      const r = Math.hypot(px, py);

      // Coordenadas normalizadas del Cubo [-1, +1]²
      const u = Math.max(-1, Math.min(1, px / halfSpan));
      const v = Math.max(-1, Math.min(1, py / halfSpan));

      if (shape === 'compass_142857') {
        // COMPÁS CINÉTICO LUCT ("142857" "142857" · CUADRADO ROTADO 0° → 45° → 60° · GIRO 180° EN VÓXELES):
        // En lugar de calcular una distancia circular con raíz cuadrada abstracta,
        // usamos los límites de un Cuadrado rotado a 0°, 45° y 60° (y 30° complementario) + los 12 nodos de "142857"+"142857".
        const PATTERN_142857_12 = [1, 4, 2, 8, 5, 7, 1, 4, 2, 8, 5, 7];

        // Norma de Cuadrado en 0°: max(|u|, |v|)
        const sq0 = Math.max(Math.abs(u), Math.abs(v));
        // Norma de Cuadrado rotado 45° (cos 45° = sin 45° = 0.70710678):
        const c45 = 0.70710678;
        const sq45 = Math.max(
          Math.abs(u * c45 + v * c45),
          Math.abs(-u * c45 + v * c45)
        );
        // Norma de Cuadrado rotado 60° (cos 60° = 0.5, sin 60° = 0.8660254) y 30°:
        const c60 = 0.5;
        const s60 = 0.8660254;
        const sq60 = Math.max(
          Math.abs(u * c60 + v * s60),
          Math.abs(-u * s60 + v * c60)
        );
        const sq30 = Math.max(
          Math.abs(u * s60 + v * c60),
          Math.abs(-u * c60 + v * s60)
        );

        // El envolvente de los 3 cuadrados (0°, 45°, 60°/30°) define el perímetro poligonal aceptado en vóxeles:
        const polyPerim = Math.min(
          1.0,
          (sq0 + sq45 + sq60 + sq30) * 0.25 * 0.86
        );

        // Sector angular entre los 12 nodos de "142857" "142857" (cada 30° = 360° / 12, o 6 pasos en 180°):
        const rawAng = Math.atan2(v, u); // [-pi, +pi]
        const normAng = rawAng < 0 ? rawAng + Math.PI * 2 : rawAng;
        const sectorFloat = (normAng / (Math.PI * 2)) * 12;
        const idx0 = Math.floor(sectorFloat) % 12;
        const idx1 = (idx0 + 1) % 12;
        const frac = sectorFloat - Math.floor(sectorFloat);
        const digitLerp =
          PATTERN_142857_12[idx0] * (1 - frac) + PATTERN_142857_12[idx1] * frac;
        // Modulación nodal 142857 (media del periodo = 27 / 6 = 4.5):
        const nodeMod142857 = 1.0 + ((digitLerp - 4.5) / 9.0) * 0.085;

        const centerZ = moldApexZ - safeR;
        const theta = polyPerim * Math.PI * 0.56;
        const sinTheta = Math.sin(theta);
        const cosTheta = Math.cos(theta);

        const dirLen = Math.hypot(u, v);
        const dirX = dirLen > 1e-5 ? u / dirLen : 0;
        const dirY = dirLen > 1e-5 ? v / dirLen : 0;

        const effR = safeR * nodeMod142857;
        const radialShell = Math.max(0.08, effR + baseReliefZ * 0.65);
        const curvedX = radialShell * sinTheta * dirX;
        const curvedY = radialShell * sinTheta * dirY;
        const curvedZ = centerZ + radialShell * cosTheta;

        return {
          curvedX,
          curvedY,
          curvedZ,
          normX: sinTheta * dirX,
          normY: sinTheta * dirY,
          normZ: cosTheta,
          moldZ: curvedZ,
          overhangDist: Math.max(0, r - effR),
          pullX: curvedX - px,
          pullY: curvedY - py,
        };
      }

      if (shape === 'sphere') {
        // PROYECCIÓN ANALÍTICA CUBO → ESFERA (Cubo Esferizado / Mapeo Elíptico de Nowell):
        // Convierte las 4 caras y 4 esquinas del Cubo (u, v) en un disco unitario continuo (dx, dy) sin cortar un círculo plano:
        // dx² + dy² = u² + v² - u²v² = 1 - (1 - u²)(1 - v²) <= 1 (exactamente 1 en todo el borde y esquinas del cubo)
        const diskX = u * Math.sqrt(Math.max(0, 1.0 - (v * v) * 0.5));
        const diskY = v * Math.sqrt(Math.max(0, 1.0 - (u * u) * 0.5));
        const rho = Math.min(1.0, Math.hypot(diskX, diskY));

        // El centro de la esfera se ubica en (0, 0, moldApexZ - safeR) para que el polo frontal toque moldApexZ
        const centerZ = moldApexZ - safeR;

        // Ángulo polar máximo de envoltura esférica según la relación entre el Cubo (1.2u) y el Radio de la Esfera:
        const maxWrapAngle = Math.max(
          Math.PI * 0.48,
          Math.min(Math.PI * 0.86, (halfSpan / safeR) * (Math.PI * 0.52))
        );
        const theta = rho * maxWrapAngle;
        const sinTheta = Math.sin(theta);
        const cosTheta = Math.cos(theta);

        const dirX = rho > 1e-5 ? diskX / rho : 0;
        const dirY = rho > 1e-5 ? diskY / rho : 0;

        // Vector normal unitario sobre la esfera 3D
        const normX = sinTheta * dirX;
        const normY = sinTheta * dirY;
        const normZ = cosTheta;

        // El relieve propio de la capa (baseReliefZ) se proyecta radialmente sobre la curvatura de la esfera
        const radialShell = Math.max(0.08, safeR + baseReliefZ * 0.65);
        const curvedX = radialShell * normX;
        const curvedY = radialShell * normY;
        const curvedZ = centerZ + radialShell * normZ;

        return {
          curvedX,
          curvedY,
          curvedZ,
          normX,
          normY,
          normZ,
          moldZ: curvedZ,
          overhangDist: Math.max(0, r - safeR),
          pullX: curvedX - px,
          pullY: curvedY - py,
        };
      }

      if (shape === 'cube') {
        const halfBox = safeR * 0.68;
        const overX = Math.max(0, Math.abs(px) - halfBox);
        const overY = Math.max(0, Math.abs(py) - halfBox);
        const over = Math.hypot(overX, overY);
        if (over <= 1e-4) {
          const curvedZ = moldApexZ + baseReliefZ * 0.75;
          return {
            curvedX: px,
            curvedY: py,
            curvedZ,
            normX: 0,
            normY: 0,
            normZ: 1,
            moldZ: curvedZ,
            overhangDist: 0,
            pullX: 0,
            pullY: 0,
          };
        } else {
          const bendAngle = Math.min(Math.PI * 0.48, (over / Math.max(0.2, halfSpan - halfBox)) * (Math.PI * 0.46));
          const pullX =
            overX > 0
              ? -Math.sign(px) * overX * (1.0 - Math.cos(bendAngle)) * 0.65
              : 0;
          const pullY =
            overY > 0
              ? -Math.sign(py) * overY * (1.0 - Math.cos(bendAngle)) * 0.65
              : 0;
          const foldZ =
            moldApexZ - Math.sin(bendAngle) * over * 1.15 + baseReliefZ * Math.cos(bendAngle) * 0.65;
          const nx = overX > 0 ? Math.sign(px) * Math.sin(bendAngle) : 0;
          const ny = overY > 0 ? Math.sign(py) * Math.sin(bendAngle) : 0;
          const nz = Math.cos(bendAngle);
          const nLen = Math.hypot(nx, ny, nz) || 1;
          return {
            curvedX: px + pullX,
            curvedY: py + pullY,
            curvedZ: foldZ,
            normX: nx / nLen,
            normY: ny / nLen,
            normZ: nz / nLen,
            moldZ: foldZ,
            overhangDist: over,
            pullX,
            pullY,
          };
        }
      }

      // Estrella de 5 Puntas ('star5') o Estrella Octogonal ÷8 ('star8'): Proyección CuboEsférico-Estrella
      const pointsCount = shape === 'star8' ? 8 : 5;
      const diskX = u * Math.sqrt(Math.max(0, 1.0 - (v * v) * 0.5));
      const diskY = v * Math.sqrt(Math.max(0, 1.0 - (u * u) * 0.5));
      const rho = Math.min(1.0, Math.hypot(diskX, diskY));
      const angle = Math.atan2(diskY, diskX);
      const starWave = 0.5 + 0.5 * Math.cos(pointsCount * angle - Math.PI * 0.5);
      const starModRadius = safeR * (0.62 + 0.38 * starWave);
      const centerZ = moldApexZ - safeR;
      const theta = rho * Math.PI * 0.58;
      const sinTheta = Math.sin(theta);
      const cosTheta = Math.cos(theta);
      const dirX = rho > 1e-5 ? diskX / rho : 0;
      const dirY = rho > 1e-5 ? diskY / rho : 0;

      const radialShell = Math.max(0.1, starModRadius + baseReliefZ * 0.6);
      const curvedX = radialShell * sinTheta * dirX;
      const curvedY = radialShell * sinTheta * dirY;
      const ridgeLift = (starWave - 0.5) * 0.18 * sinTheta;
      const curvedZ = centerZ + safeR * cosTheta + ridgeLift + baseReliefZ * 0.6 * cosTheta;

      return {
        curvedX,
        curvedY,
        curvedZ,
        normX: sinTheta * dirX,
        normY: sinTheta * dirY,
        normZ: cosTheta,
        moldZ: curvedZ,
        overhangDist: Math.max(0, r - starModRadius),
        pullX: curvedX - px,
        pullY: curvedY - py,
      };
    },
    []
  );

  // ─── RECONSTRUCCIÓN VISUAL DE LAS GUÍAS DE CRUZ Y EL MOLDE 3D DEL HERRERO ─────
  const rebuildForgeAndOrigamiGuides = useCallback(() => {
    const guideGroup = forgeMoldGroupRef.current;
    if (!guideGroup) return;

    while (guideGroup.children.length > 0) {
      const ch = guideGroup.children[0] as THREE.Mesh | THREE.Line;
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) {
        if (Array.isArray(ch.material)) ch.material.forEach((m) => m.dispose());
        else ch.material.dispose();
      }
      guideGroup.remove(ch);
    }

    const span = 2.4;

    // 1. Guías Visuales de Opción 1: Grilla de Cruces por Cuadrante + Puntos de Apoyo
    if (origamiMultiCrossEnabled && origamiShowCrossGuides) {
      const nGrid = origamiSubCrossGrid;
      const halfSpan = span * 0.5;
      const cellSpan = span / nGrid;

      const borderMat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.55,
        depthTest: false,
      });
      for (let i = 0; i <= nGrid; i++) {
        const pos = -halfSpan + i * cellSpan;
        const vGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(pos, -halfSpan, 0.05),
          new THREE.Vector3(pos, halfSpan, 0.05),
        ]);
        guideGroup.add(new THREE.Line(vGeo, borderMat));

        const hGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-halfSpan, pos, 0.05),
          new THREE.Vector3(halfSpan, pos, 0.05),
        ]);
        guideGroup.add(new THREE.Line(hGeo, borderMat));
      }

      const crossMat = new THREE.LineBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.85,
        depthTest: false,
      });
      for (let qy = 0; qy < nGrid; qy++) {
        for (let qx = 0; qx < nGrid; qx++) {
          const cx = ((qx + 0.5) / nGrid - 0.5) * span;
          const cy = (0.5 - (qy + 0.5) / nGrid) * span;
          const arm = cellSpan * 0.44;

          const cVGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(cx, cy - arm, 0.06),
            new THREE.Vector3(cx, cy + arm, 0.06),
          ]);
          guideGroup.add(new THREE.Line(cVGeo, crossMat));

          const cHGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(cx - arm, cy, 0.06),
            new THREE.Vector3(cx + arm, cy, 0.06),
          ]);
          guideGroup.add(new THREE.Line(cHGeo, crossMat));

          const pivotGeo = new THREE.OctahedronGeometry(0.045, 1);
          const pivotMat = new THREE.MeshBasicMaterial({
            color: 0xf43f5e,
            depthTest: false,
          });
          const pivotMesh = new THREE.Mesh(pivotGeo, pivotMat);
          pivotMesh.position.set(cx, cy, 0.07);
          guideGroup.add(pivotMesh);

          const supportR = (cellSpan * 0.5) * origamiSupportRadius;
          const ringGeo = new THREE.RingGeometry(supportR * 0.94, supportR, 28);
          const ringMat = new THREE.MeshBasicMaterial({
            color: 0xfacc15,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.45,
            depthTest: false,
          });
          const ringMesh = new THREE.Mesh(ringGeo, ringMat);
          ringMesh.position.set(cx, cy, 0.06);
          guideGroup.add(ringMesh);
        }
      }
    }

    // 1B. Guía Visual del Seleccionador Esférico 3D (Doble pasada Depth-Test + X-Ray con depthWrite: false y renderOrder: 26 para verse siempre al frente sin ocultar la imagen)
    if (sphereSelectorEnabled || activeTool === 'sphere_selector') {
      const actLayer =
        layersRef.current.find((l) => l.id === activeLayerId) ||
        layersRef.current[0];
      if (actLayer) {
        guideGroup.position.set(actLayer.posX, actLayer.posY, actLayer.posZ);
        guideGroup.rotation.set(
          (actLayer.rotX * Math.PI) / 180,
          (actLayer.rotY * Math.PI) / 180,
          (actLayer.rotZ * Math.PI) / 180
        );
        guideGroup.scale.setScalar(actLayer.scale);
      } else {
        guideGroup.position.set(0, 0, 0);
        guideGroup.rotation.set(0, 0, 0);
        guideGroup.scale.setScalar(1);
      }

      const sR = Math.max(0.12, sphereRadius);
      const cx = sphereCenter.x;
      const cy = sphereCenter.y;
      const cz = sphereCenter.z;
      const isInsideMode = sphereSelectionMode === 'inside';
      const primaryColor = isInsideMode ? 0x22d3ee : 0x10b981;
      const accentColor = isInsideMode ? 0x00f5d4 : 0xfbbf24;

      const sphWireGeo = new THREE.SphereGeometry(sR, 28, 20);

      // Pasada 1 (Frente 3D Real con depthTest: true y depthWrite: false, renderOrder: 26 > 15):
      // Se dibuja DELANTE de la imagen donde la esfera sobresale hacia la cámara, y detrás donde queda oculta, sin tapar jamás los píxeles
      const sphFrontMat = new THREE.MeshBasicMaterial({
        color: primaryColor,
        wireframe: true,
        transparent: true,
        opacity: 0.68,
        depthTest: true,
        depthWrite: false,
      });
      const sphFrontMesh = new THREE.Mesh(sphWireGeo, sphFrontMat);
      sphFrontMesh.position.set(cx, cy, cz);
      sphFrontMesh.renderOrder = 26;
      guideGroup.add(sphFrontMesh);

      // Pasada 2 (Guía X-Ray tenue para la parte posterior oculta tras el relieve, renderOrder: 25, depthWrite: false):
      const sphBackMat = new THREE.MeshBasicMaterial({
        color: primaryColor,
        wireframe: true,
        transparent: true,
        opacity: 0.14,
        depthTest: false,
        depthWrite: false,
      });
      const sphBackMesh = new THREE.Mesh(sphWireGeo.clone(), sphBackMat);
      sphBackMesh.position.set(cx, cy, cz);
      sphBackMesh.renderOrder = 25;
      guideGroup.add(sphBackMesh);

      // 3 Anillos Ecuatoriales Ortogonales (XY, XZ, YZ) con renderOrder: 27 y depthWrite: false
      const segments = 64;
      const ringFrontMat = new THREE.LineBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.96,
        depthTest: true,
        depthWrite: false,
      });
      const ringXrayMat = new THREE.LineBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.28,
        depthTest: false,
        depthWrite: false,
      });
      const ptsXY: THREE.Vector3[] = [];
      const ptsXZ: THREE.Vector3[] = [];
      const ptsYZ: THREE.Vector3[] = [];
      for (let s = 0; s <= segments; s++) {
        const ang = (s / segments) * Math.PI * 2;
        const c = Math.cos(ang) * sR;
        const sn = Math.sin(ang) * sR;
        ptsXY.push(new THREE.Vector3(cx + c, cy + sn, cz));
        ptsXZ.push(new THREE.Vector3(cx + c, cy, cz + sn));
        ptsYZ.push(new THREE.Vector3(cx, cy + c, cz + sn));
      }
      [ptsXY, ptsXZ, ptsYZ].forEach((pts) => {
        const g1 = new THREE.BufferGeometry().setFromPoints(pts);
        const l1 = new THREE.Line(g1, ringFrontMat);
        l1.renderOrder = 27;
        guideGroup.add(l1);

        const g2 = new THREE.BufferGeometry().setFromPoints(pts);
        const l2 = new THREE.Line(g2, ringXrayMat);
        l2.renderOrder = 25;
        guideGroup.add(l2);
      });

      // Pivote central de la esfera (Cx, Cy, Cz) con ejes locales X/Y/Z para acomodar con precisión
      const centerGeo = new THREE.OctahedronGeometry(0.048, 1);
      const centerMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
        depthWrite: false,
      });
      const centerMesh = new THREE.Mesh(centerGeo, centerMat);
      centerMesh.position.set(cx, cy, cz);
      centerMesh.renderOrder = 28;
      guideGroup.add(centerMesh);
    } else {
      guideGroup.position.set(0, 0, 0);
      guideGroup.rotation.set(0, 0, 0);
      guideGroup.scale.setScalar(1);
    }

    // 2. Guías Visuales de Opción 2: Figura-Herramienta Molde del Herrero (Esfera Cúbico-Esférica, Compás 142857, Cubo, Estrella)
    if (blacksmithMoldEnabled && blacksmithShowMoldWireframe) {
      const r = Math.max(0.2, blacksmithMoldRadius);
      const wireMat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        wireframe: true,
        transparent: true,
        opacity: 0.28,
      });

      if (blacksmithMoldShape === 'compass_142857') {
        // GUÍA 3D DEL COMPÁS CINÉTICO 142857:
        // 1) Los 3 Cuadrados rotados (0° Cian, 45° Ámbar, 60° Esmeralda) cuyos límites marcan la curva aceptada en píxeles
        const squareConfigs = [
          { deg: 0, color: 0x38bdf8 },
          { deg: 45, color: 0xfacc15 },
          { deg: 60, color: 0x10b981 },
        ];
        const baseCorners = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
          [-1, -1],
        ];
        const sqHalf = r * 0.70710678;
        squareConfigs.forEach(({ deg, color }) => {
          const rad = (deg * Math.PI) / 180;
          const cA = Math.cos(rad);
          const sA = Math.sin(rad);
          const pts: THREE.Vector3[] = baseCorners.map(([bx, by]) => {
            const x0 = bx * sqHalf;
            const y0 = by * sqHalf;
            const rx = x0 * cA - y0 * sA;
            const ry = x0 * sA + y0 * cA;
            return new THREE.Vector3(rx, ry, blacksmithMoldApexZ + 0.03);
          });
          const sqMat = new THREE.LineBasicMaterial({
            color,
            transparent: true,
            opacity: 0.9,
            depthTest: false,
          });
          guideGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), sqMat));
        });

        // 2) Los 12 Nodos del Patrón "142857" "142857" sobre el perímetro + Compás de 180° (diámetro opuesto +R / -R)
        const pattern12 = [1, 4, 2, 8, 5, 7, 1, 4, 2, 8, 5, 7];
        const perimPts: THREE.Vector3[] = [];
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2;
          const digit = pattern12[k];
          const modR = r * (1.0 + ((digit - 4.5) / 9.0) * 0.085);
          const nx = Math.cos(ang) * modR;
          const ny = Math.sin(ang) * modR;
          const nz = blacksmithMoldApexZ + 0.04;
          perimPts.push(new THREE.Vector3(nx, ny, nz));

          const nodeGeo = new THREE.OctahedronGeometry(0.025 + digit * 0.004, 1);
          const nodeMat = new THREE.MeshBasicMaterial({
            color: k < 6 ? 0x22d3ee : 0xf43f5e,
            depthTest: false,
          });
          const nodeMesh = new THREE.Mesh(nodeGeo, nodeMat);
          nodeMesh.position.set(nx, ny, nz);
          guideGroup.add(nodeMesh);
        }
        perimPts.push(perimPts[0].clone());
        guideGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(perimPts),
            new THREE.LineBasicMaterial({
              color: 0xffffff,
              transparent: true,
              opacity: 0.75,
              depthTest: false,
            })
          )
        );

        // Brazo del Compás de 180° (une los vértices opuestos a 0°, 45° y 60° pasando por el Pivote Central)
        [0, 45, 60].forEach((deg) => {
          const rad = (deg * Math.PI) / 180;
          const armGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-Math.cos(rad) * r, -Math.sin(rad) * r, blacksmithMoldApexZ + 0.045),
            new THREE.Vector3(Math.cos(rad) * r, Math.sin(rad) * r, blacksmithMoldApexZ + 0.045),
          ]);
          guideGroup.add(
            new THREE.Line(
              armGeo,
              new THREE.LineBasicMaterial({
                color: 0xf43f5e,
                transparent: true,
                opacity: 0.65,
                depthTest: false,
              })
            )
          );
        });
      } else if (blacksmithMoldShape === 'sphere') {
        const sphGeo = new THREE.SphereGeometry(r, 24, 18);
        const sphMesh = new THREE.Mesh(sphGeo, wireMat);
        sphMesh.position.set(0, 0, blacksmithMoldApexZ - r);
        guideGroup.add(sphMesh);

        // Meridianos del Cubo Esferizado (muestra cómo la grilla cúbica [-1.2..+1.2]² se curva sobre la esfera)
        const cubeArcMat = new THREE.LineBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.65,
          depthTest: false,
        });
        const gridSteps = [-1, -0.5, 0, 0.5, 1];
        gridSteps.forEach((fixedU) => {
          const ptsU: THREE.Vector3[] = [];
          const ptsV: THREE.Vector3[] = [];
          for (let s = -20; s <= 20; s++) {
            const tVal = s / 20;
            const evalU = evaluateBlacksmithMoldSurface(
              fixedU * 1.2,
              tVal * 1.2,
              0,
              'sphere',
              r,
              blacksmithMoldApexZ
            );
            ptsU.push(new THREE.Vector3(evalU.curvedX, evalU.curvedY, evalU.curvedZ + 0.01));
            const evalV = evaluateBlacksmithMoldSurface(
              tVal * 1.2,
              fixedU * 1.2,
              0,
              'sphere',
              r,
              blacksmithMoldApexZ
            );
            ptsV.push(new THREE.Vector3(evalV.curvedX, evalV.curvedY, evalV.curvedZ + 0.01));
          }
          guideGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ptsU), cubeArcMat));
          guideGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ptsV), cubeArcMat));
        });
      } else if (blacksmithMoldShape === 'cube') {
        const side = r * 1.36;
        const depth = r * 1.1;
        const boxGeo = new THREE.BoxGeometry(side, side, depth, 6, 6, 4);
        const boxMesh = new THREE.Mesh(boxGeo, wireMat);
        boxMesh.position.set(0, 0, blacksmithMoldApexZ - depth * 0.5);
        guideGroup.add(boxMesh);
      } else {
        const ptsCount = blacksmithMoldShape === 'star8' ? 8 : 5;
        const starShape = new THREE.Shape();
        const totalVerts = ptsCount * 2;
        for (let i = 0; i <= totalVerts; i++) {
          const ang = (i / totalVerts) * Math.PI * 2 + Math.PI * 0.5;
          const rad = i % 2 === 0 ? r : r * 0.46;
          const sx = Math.cos(ang) * rad;
          const sy = Math.sin(ang) * rad;
          if (i === 0) starShape.moveTo(sx, sy);
          else starShape.lineTo(sx, sy);
        }
        const extrudeGeo = new THREE.ExtrudeGeometry(starShape, {
          depth: r * 0.75,
          bevelEnabled: true,
          bevelThickness: 0.08,
          bevelSize: 0.06,
          bevelSegments: 2,
        });
        const starMesh = new THREE.Mesh(extrudeGeo, wireMat);
        starMesh.position.set(0, 0, blacksmithMoldApexZ - r * 0.75);
        guideGroup.add(starMesh);
      }
    }

    // 3. Guía Visual 3D de la Herramienta de Tejido / Coser Capas (Marco Cuadrado/Rectangular que junta sus extremos en el Centro)
    if (activeTool === 'sew_layers' || activeMenuArea === 'area_tejido_costura') {
      const halfW = Math.max(0.08, sewRectWidth * 0.5);
      const halfH = Math.max(0.08, sewRectHeight * 0.5);
      const cx = sewRectCenterX;
      const cy = sewRectCenterY;
      const cz = 0.08;

      const corners = [
        new THREE.Vector3(cx - halfW, cy - halfH, cz),
        new THREE.Vector3(cx + halfW, cy - halfH, cz),
        new THREE.Vector3(cx + halfW, cy + halfH, cz),
        new THREE.Vector3(cx - halfW, cy + halfH, cz),
        new THREE.Vector3(cx - halfW, cy - halfH, cz),
      ];
      const rectMat = new THREE.LineBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
      });
      const rectLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(corners),
        rectMat
      );
      rectLine.renderOrder = 30;
      guideGroup.add(rectLine);

      // Marco interno contraído según la Tensión de Costura hacia el Centro (muestra cómo los extremos se juntan en 1 punto)
      const innerFactor = Math.max(0.06, 1.0 - sewStitchTension * 0.85);
      const innerCorners = [
        new THREE.Vector3(cx - halfW * innerFactor, cy - halfH * innerFactor, cz + 0.01),
        new THREE.Vector3(cx + halfW * innerFactor, cy - halfH * innerFactor, cz + 0.01),
        new THREE.Vector3(cx + halfW * innerFactor, cy + halfH * innerFactor, cz + 0.01),
        new THREE.Vector3(cx - halfW * innerFactor, cy + halfH * innerFactor, cz + 0.01),
        new THREE.Vector3(cx - halfW * innerFactor, cy - halfH * innerFactor, cz + 0.01),
      ];
      const innerMat = new THREE.LineBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.85,
        depthTest: false,
      });
      const innerLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(innerCorners),
        innerMat
      );
      innerLine.renderOrder = 31;
      guideGroup.add(innerLine);

      // Hilos diagonales desde las 4 esquinas convergiendo al Nudo Central (Cx, Cy, Cz)
      const threadMat = new THREE.LineBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.9,
        depthTest: false,
      });
      for (let cIdx = 0; cIdx < 4; cIdx++) {
        const threadGeo = new THREE.BufferGeometry().setFromPoints([
          corners[cIdx],
          new THREE.Vector3(cx, cy, cz + 0.02),
        ]);
        const threadLine = new THREE.Line(threadGeo, threadMat);
        threadLine.renderOrder = 31;
        guideGroup.add(threadLine);
      }

      // Nudo Central de Costura (1 Punto de Unión de las 2 Células/Capas)
      const knotGeo = new THREE.OctahedronGeometry(0.055, 1);
      const knotMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        depthTest: false,
      });
      const knotMesh = new THREE.Mesh(knotGeo, knotMat);
      knotMesh.position.set(cx, cy, cz + 0.025);
      knotMesh.renderOrder = 32;
      guideGroup.add(knotMesh);
    }

    // 4. Muralla Semitransparente de Vóxeles para Dibujar en el Espacio (Lápiz 3D / Tableta / Mouse)
    const isPenModeActive =
      activeTool === 'synaptic_pen' ||
      activeTool === 'shape_stamp' ||
      activeTool === 'erase' ||
      activeTool === 'restore' ||
      activeMenuArea === 'area_escultura_lapiz';

    if (isPenModeActive && drawingWallEnabled) {
      const wallGroup = new THREE.Group();
      const rx = (drawingWallPitchDeg * Math.PI) / 180;
      const ry = (drawingWallRotationDeg * Math.PI) / 180;
      const rz = (drawingWallRollDeg * Math.PI) / 180;
      wallGroup.position.set(
        drawingWallPosX,
        drawingWallPosY,
        drawingWallOffset
      );
      wallGroup.rotation.set(rx, ry, rz, 'YXZ');

      const N = Math.max(8, Math.min(64, drawingWallGridSize));
      const span = 2.4;
      const voxelSize = span / N;
      // Espesor volumétrico exacto de 1 unidad de vóxel (la grilla no es plana, tiene volumen 3D)
      const voxelThickness = voxelSize;
      const halfT = voxelThickness * 0.5;

      // 1. Prisma volumétrico semitransparente de la muralla (N x N x 1 vóxel de espesor)
      const boxGeo = new THREE.BoxGeometry(span, span, voxelThickness);
      const boxMat = new THREE.MeshBasicMaterial({
        color: 0x00f5d4,
        transparent: true,
        opacity: Math.max(0.06, Math.min(0.28, drawingWallOpacity * 0.75)),
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const boxMesh = new THREE.Mesh(boxGeo, boxMat);
      boxMesh.renderOrder = 24;
      wallGroup.add(boxMesh);

      // 2. Aristas volumétricas del contorno exterior de la muralla 3D
      const wireEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(boxGeo),
        new THREE.LineBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
        })
      );
      wireEdges.renderOrder = 25;
      wallGroup.add(wireEdges);

      // 3. Cuadrícula volumétrica 3D en Float32Array directo (0 asignaciones Vector3, 60 FPS constantes)
      const connectStride = N >= 32 ? 4 : 2;
      const crossCount = Math.floor(N / connectStride) + 1;
      const totalSegments = (N + 1) * 4 + crossCount * crossCount;
      const gridPositions = new Float32Array(totalSegments * 6);
      let gPtr = 0;

      for (let i = 0; i <= N; i++) {
        const t = -span * 0.5 + (i / N) * span;
        // Cara frontal (+halfT): vertical y horizontal
        gridPositions[gPtr++] = t;
        gridPositions[gPtr++] = -span * 0.5;
        gridPositions[gPtr++] = halfT;
        gridPositions[gPtr++] = t;
        gridPositions[gPtr++] = span * 0.5;
        gridPositions[gPtr++] = halfT;

        gridPositions[gPtr++] = -span * 0.5;
        gridPositions[gPtr++] = t;
        gridPositions[gPtr++] = halfT;
        gridPositions[gPtr++] = span * 0.5;
        gridPositions[gPtr++] = t;
        gridPositions[gPtr++] = halfT;

        // Cara posterior (-halfT): vertical y horizontal
        gridPositions[gPtr++] = t;
        gridPositions[gPtr++] = -span * 0.5;
        gridPositions[gPtr++] = -halfT;
        gridPositions[gPtr++] = t;
        gridPositions[gPtr++] = span * 0.5;
        gridPositions[gPtr++] = -halfT;

        gridPositions[gPtr++] = -span * 0.5;
        gridPositions[gPtr++] = t;
        gridPositions[gPtr++] = -halfT;
        gridPositions[gPtr++] = span * 0.5;
        gridPositions[gPtr++] = t;
        gridPositions[gPtr++] = -halfT;

        if (i % connectStride === 0) {
          for (let j = 0; j <= N; j += connectStride) {
            const tj = -span * 0.5 + (j / N) * span;
            gridPositions[gPtr++] = t;
            gridPositions[gPtr++] = tj;
            gridPositions[gPtr++] = -halfT;
            gridPositions[gPtr++] = t;
            gridPositions[gPtr++] = tj;
            gridPositions[gPtr++] = halfT;
          }
        }
      }

      const gridGeo = new THREE.BufferGeometry();
      gridGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(gridPositions.subarray(0, gPtr), 3)
      );
      const gridSegments = new THREE.LineSegments(
        gridGeo,
        new THREE.LineBasicMaterial({
          color: 0x00f5d4,
          transparent: true,
          opacity: Math.min(0.45, drawingWallOpacity * 1.4),
          depthWrite: false,
        })
      );
      gridSegments.renderOrder = 25;
      wallGroup.add(gridSegments);

      // 4. Eje central de referencia volumétrico + Esfera de Anclaje 3D en el Punto Exacto
      const axisGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.22, 0, halfT + 0.002),
        new THREE.Vector3(0.22, 0, halfT + 0.002),
        new THREE.Vector3(0, -0.22, halfT + 0.002),
        new THREE.Vector3(0, 0.22, halfT + 0.002),
        new THREE.Vector3(0, 0, -0.22),
        new THREE.Vector3(0, 0, 0.22),
      ]);
      const axisSegments = new THREE.LineSegments(
        axisGeo,
        new THREE.LineBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        })
      );
      axisSegments.renderOrder = 26;
      wallGroup.add(axisSegments);

      const pivotDotGeo = new THREE.SphereGeometry(0.032, 12, 12);
      const pivotDotMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        depthTest: false,
      });
      const pivotDotMesh = new THREE.Mesh(pivotDotGeo, pivotDotMat);
      pivotDotMesh.renderOrder = 27;
      wallGroup.add(pivotDotMesh);

      guideGroup.add(wallGroup);
    }
  }, [
    origamiMultiCrossEnabled,
    origamiShowCrossGuides,
    origamiSubCrossGrid,
    origamiSupportRadius,
    sphereSelectorEnabled,
    activeTool,
    activeMenuArea,
    activeLayerId,
    sphereRadius,
    sphereCenter,
    sphereSelectionMode,
    blacksmithMoldEnabled,
    blacksmithShowMoldWireframe,
    blacksmithMoldShape,
    blacksmithMoldRadius,
    blacksmithMoldApexZ,
    evaluateBlacksmithMoldSurface,
    sewRectCenterX,
    sewRectCenterY,
    sewRectWidth,
    sewRectHeight,
    sewStitchTension,
    drawingWallEnabled,
    drawingWallOrientation,
    drawingWallGridSize,
    drawingWallPosX,
    drawingWallPosY,
    drawingWallOffset,
    drawingWallRotationDeg,
    drawingWallPitchDeg,
    drawingWallRollDeg,
    drawingWallOpacity,
  ]);

  // Sincronizar el mapa visual de Selección vs Protección directamente sobre los píxeles y vóxeles (0 ms)
  const syncSphereSelectorVisualsToRuntime = useCallback(() => {
    const isSelectorVisActive =
      (sphereSelectorEnabled || activeTool === 'sphere_selector') &&
      sphereShowProtectionMap;
    const modeVal = sphereSelectionMode === 'inside' ? 0.0 : 1.0;
    const cx = sphereCenter.x;
    const cy = sphereCenter.y;
    const cz = sphereCenter.z;
    const sR = Math.max(0.12, sphereRadius);

    shaderMaterialsRef.current.forEach((mat) => {
      if (mat.uniforms.uSphereSelectorActive) {
        mat.uniforms.uSphereSelectorActive.value = isSelectorVisActive ? 1.0 : 0.0;
      }
      if (mat.uniforms.uSphereSelectionMode) {
        mat.uniforms.uSphereSelectionMode.value = modeVal;
      }
      if (mat.uniforms.uSphereCenter) {
        mat.uniforms.uSphereCenter.value.set(cx, cy, cz);
      }
      if (mat.uniforms.uSphereRadius) {
        mat.uniforms.uSphereRadius.value = sR;
      }
    });

    let selCount = 0;
    let protCount = 0;
    const colTemp = new THREE.Color();
    const sRSq = sR * sR;

    Object.entries(layerRuntimeMapRef.current).forEach(([lid, runtime]) => {
      if (!isSelectorVisActive && !runtime.wasSphereVisActive) {
        return;
      }
      runtime.wasSphereVisActive = isSelectorVisActive;

      const posAttr = runtime.geometry.getAttribute(
        'position'
      ) as THREE.BufferAttribute;
      const baseCols = runtime.baseColors;
      const instMesh = runtime.instancedVoxelMesh;
      const count = posAttr.count;
      const isActLayer = lid === activeLayerId;

      // Cuando no hay InstancedMesh (modos glsl_crisp_pixel y polygonal_holo_mesh),
      // el sombreado del Seleccionador Esférico se ejecuta 100% en el Fragment Shader GPU en O(1),
      // evitando re-subir 196 KB de BufferAttribute('color') por PCIe en cada movimiento del mouse.
      if (!instMesh) {
        if (isSelectorVisActive && isActLayer) {
          const posArr = posAttr.array as Float32Array;
          for (let i = 0; i < count; i++) {
            const i3 = i * 3;
            const px = posArr[i3];
            if (px > 500) continue;
            const dx = px - cx;
            const dy = posArr[i3 + 1] - cy;
            const dz = posArr[i3 + 2] - cz;
            const isInside = dx * dx + dy * dy + dz * dz <= sRSq;
            const isSelected =
              sphereSelectionMode === 'inside' ? isInside : !isInside;
            if (isSelected) selCount++;
            else protCount++;
          }
        }
        return;
      }

      if (!isSelectorVisActive) {
        for (let i = 0; i < count; i++) {
          colTemp.setRGB(baseCols[i * 3], baseCols[i * 3 + 1], baseCols[i * 3 + 2]);
          instMesh.setColorAt(i, colTemp);
        }
        if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;
        return;
      }

      for (let i = 0; i < count; i++) {
        const px = posAttr.getX(i);
        if (px > 500) continue;
        const py = posAttr.getY(i);
        const pz = posAttr.getZ(i);

        const br = baseCols[i * 3];
        const bg = baseCols[i * 3 + 1];
        const bb = baseCols[i * 3 + 2];

        let fr = br;
        let fg = bg;
        let fb = bb;

        if (isSelectorVisActive && isActLayer) {
          const d = Math.hypot(px - cx, py - cy, pz - cz);
          const borderDist = Math.abs(d - sR);
          const isInside = d <= sR;
          const isSelected =
            sphereSelectionMode === 'inside' ? isInside : !isInside;

          if (isSelected) selCount++;
          else protCount++;

          if (borderDist < 0.032) {
            if (sphereSelectionMode === 'inside') {
              fr = 0.0;
              fg = 0.98;
              fb = 1.0;
            } else {
              fr = 1.0;
              fg = 0.82;
              fb = 0.15;
            }
          } else if (isSelected) {
            fr = Math.min(1.0, br * 1.18 + 0.05);
            fg = Math.min(1.0, bg * 1.18 + 0.12);
            fb = Math.min(1.0, bb * 1.18 + 0.15);
          } else {
            const lum = 0.299 * br + 0.587 * bg + 0.114 * bb;
            if (sphereSelectionMode === 'inside') {
              fr = lum * 0.15 + 0.03;
              fg = lum * 0.18 + 0.12;
              fb = lum * 0.22 + 0.26;
            } else {
              fr = lum * 0.15 + 0.03;
              fg = lum * 0.22 + 0.26;
              fb = lum * 0.18 + 0.16;
            }
          }
        }

        colTemp.setRGB(fr, fg, fb);
        instMesh.setColorAt(i, colTemp);
      }

      if (instMesh.instanceColor) {
        instMesh.instanceColor.needsUpdate = true;
      }
    });

    if (sphereSelectorEnabled || activeTool === 'sphere_selector') {
      setSphereSelectedStats({
        selectedCount: selCount,
        protectedCount: protCount,
      });
    }
    needsRenderRef.current = true;
  }, [
    sphereSelectorEnabled,
    activeTool,
    sphereShowProtectionMap,
    sphereSelectionMode,
    sphereCenter,
    sphereRadius,
    activeLayerId,
  ]);

  // Actualizar la guía visual del Seleccionador Esférico 3D y el mapa de píxeles Protegidos vs Seleccionados en 0 ms
  useEffect(() => {
    rebuildForgeAndOrigamiGuides();
    syncSphereSelectorVisualsToRuntime();
  }, [
    sphereSelectorEnabled,
    sphereSelectionMode,
    sphereShowProtectionMap,
    sphereCenter,
    sphereRadius,
    activeTool,
    activeLayerId,
    rebuildForgeAndOrigamiGuides,
    syncSphereSelectorVisualsToRuntime,
  ]);

  // ─── CONSTRUCCIÓN VOLUMÉTRICA MULTICAPA CON POLÍGONOS 3D, MATRIZ 3x3 Y SOMBRAS ─
  const rebuildHologramGeometry = useCallback(() => {
    const rootGroup = hologramGroupRef.current;
    if (!rootGroup) return;

    const t0 = performance.now();
    rebuildForgeAndOrigamiGuides();

    while (rootGroup.children.length > 0) {
      const child = rootGroup.children[0] as THREE.Group;
      child.traverse((obj) => {
        const meshOrPts = obj as THREE.Mesh | THREE.Points;
        if (meshOrPts.geometry) meshOrPts.geometry.dispose();
      });
      rootGroup.remove(child);
    }
    shaderMaterialsRef.current.forEach((m) => m.dispose());
    shaderMaterialsRef.current = [];
    layerRuntimeMapRef.current = {};

    const w = resolution;
    const h = resolution;
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = w;
    tempCanvas.height = h;
    const ctx = tempCanvas.getContext('2d');
    if (!ctx) return;

    const rad = (shadowPhaseAngleDeg * Math.PI) / 180;
    const offsetX = Math.cos(rad) * shadowLateralShift;
    const offsetY = -Math.sin(rad) * shadowLateralShift;

    let totalActivePixels = 0;
    let totalErasedPixels = 0;
    let totalFlatVoxelCount = 0;
    let activeLayoutMode: LuctCellLayoutMode = 'cap4_u8';

    layersRef.current.forEach((layer, layerIndex) => {
      if (!layer.visible) return;

      // Resolver filtros y calidad visual individuales por capa (con fallback a los ajustes globales)
      const layerRes = layer.layerResolution ?? resolution;
      const layerStyle = layer.layerPixelStyle ?? pixelStyle;
      const layerPixSize = layer.layerPixelSize ?? pixelSize;
      const layerCrisp = layer.layerCrispness ?? pixelCrispness;
      const layerColMode = layer.layerColorMode ?? colorMode;
      const layerColBoost = layer.layerColorBoost ?? colorDepthBoost;
      const layerInvRelief = layer.layerInvertRelief ?? invertRelief;
      const layerShadEnabled =
        layer.layerShadowEnabled ?? enableDesfasadaShadows;
      const layerShadOffsetZ =
        layer.layerShadowOffsetZ ?? -shadowSeparationZ;
      const layerShadOpacity = layer.layerShadowOpacity ?? shadowOpacity;
      const layerMirror = layer.layerMirrorSolid ?? mirrorSolidEnabled;
      const layerRemBg = layer.layerRemoveBg ?? removeBg;
      const layerBgMode = layer.layerBgRemoveMode ?? bgRemoveMode;
      const layerBgThresh = layer.layerBgThreshold ?? bgThreshold;

      const layerColModeIdx =
        layerColMode === 'rgb_deep'
          ? 0
          : layerColMode === 'chromostereopsis'
          ? 1
          : layerColMode === 'cyan_laser'
          ? 2
          : layerColMode === 'solar_gold'
          ? 3
          : layerColMode === 'thermal_relief'
          ? 4
          : 5;

      const w = layerRes;
      const h = layerRes;
      if (tempCanvas.width !== w || tempCanvas.height !== h) {
        tempCanvas.width = w;
        tempCanvas.height = h;
      }

      let imgX0 = 0;
      let imgY0 = 0;
      let imgX1 = w - 1;
      let imgY1 = h - 1;

      ctx.clearRect(0, 0, w, h);
      if (layer.sourceType === 'custom_image' && layer.customImageDataUrl) {
        const cachedImg = imageCacheRef.current[layer.customImageDataUrl];
        if (cachedImg && cachedImg.complete) {
          const scale = Math.min(w / cachedImg.width, h / cachedImg.height);
          const dw = cachedImg.width * scale;
          const dh = cachedImg.height * scale;
          const ox = (w - dw) / 2;
          const oy = (h - dh) / 2;
          ctx.drawImage(cachedImg, ox, oy, dw, dh);
          imgX0 = Math.max(0, Math.min(w - 1, Math.floor(ox) + 1));
          imgY0 = Math.max(0, Math.min(h - 1, Math.floor(oy) + 1));
          imgX1 = Math.max(0, Math.min(w - 1, Math.ceil(ox + dw) - 2));
          imgY1 = Math.max(0, Math.min(h - 1, Math.ceil(oy + dh) - 2));
        } else {
          const img = new Image();
          img.onload = () => {
            imageCacheRef.current[layer.customImageDataUrl!] = img;
            rebuildHologramGeometry();
          };
          img.src = layer.customImageDataUrl;
          return;
        }
      } else {
        drawPresetToCanvas(tempCanvas, layer.presetId);
      }

      const imgData = ctx.getImageData(0, 0, w, h).data;
      const editBuf = getOrCreateEditBuffer(layer.id, layerRes);

      // Muestrear las 4 esquinas reales dentro del área útil de la imagen
      const cornerCoords = [
        [imgX0, imgY0],
        [imgX1, imgY0],
        [imgX0, imgY1],
        [imgX1, imgY1],
      ];
      let bgR = 0,
        bgG = 0,
        bgB = 0,
        validCorners = 0;
      cornerCoords.forEach(([cx, cy]) => {
        const ci = (cy * w + cx) * 4;
        if (imgData[ci + 3] > 20) {
          bgR += imgData[ci];
          bgG += imgData[ci + 1];
          bgB += imgData[ci + 2];
          validCorners++;
        }
      });
      if (validCorners > 0) {
        bgR /= validCorners;
        bgG /= validCorners;
        bgB /= validCorners;
      }

      const use16BitCoords = w > 255 || h > 255;
      const zQuantMax = use16BitCoords ? 32767 : 255;
      const invZQuantMax = 1.0 / zQuantMax;
      const vertexIndexGrid = new Int32Array(w * h).fill(-1);
      let count = 0;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          if (editBuf.erased[idx] === 1) {
            totalErasedPixels++;
            continue;
          }

          const hasCustom = editBuf.customRGB[idx * 4 + 3] === 1;
          const p = idx * 4;
          const r = hasCustom ? editBuf.customRGB[p] : imgData[p];
          const g = hasCustom ? editBuf.customRGB[p + 1] : imgData[p + 1];
          const b = hasCustom ? editBuf.customRGB[p + 2] : imgData[p + 2];
          const a = hasCustom ? 255 : imgData[p + 3];

          const lum255 = (77 * r + 150 * g + 29 * b) >> 8;
          const maxC255 = Math.max(r, g, b);
          const minC255 = Math.min(r, g, b);
          const sat255 = maxC255 - minC255;

          if (!hasCustom) {
            if (a < 25) continue;

            if (layerRemBg) {
              if (layer.sourceType === 'preset') {
                if (maxC255 < layerBgThresh * 0.65 && a < 220) continue;
              } else if (layerBgMode === 'white_bg') {
                if (
                  (lum255 > 255 - layerBgThresh * 1.65 &&
                    sat255 < layerBgThresh * 1.45) ||
                  (sat255 < 22 && r - b < 14 && lum255 > 95)
                ) {
                  continue;
                }
              } else if (layerBgMode === 'dark_bg') {
                if (
                  lum255 < layerBgThresh * 1.55 &&
                  sat255 < layerBgThresh * 1.45
                ) {
                  continue;
                }
              } else {
                if (validCorners > 0) {
                  const distBg = Math.sqrt(
                    (r - bgR) * (r - bgR) +
                      (g - bgG) * (g - bgG) +
                      (b - bgB) * (b - bgB)
                  );
                  if (distBg < layerBgThresh * 1.75) continue;
                } else if (lum255 < layerBgThresh) {
                  continue;
                }
              }
            }

            const subFilter = layer.subLayerFilter || 'all';
            if (subFilter !== 'all') {
              const normX = (x / (w - 1) - 0.5) * 2.0;
              const normY = (0.5 - y / (h - 1)) * 2.0;
              const rNorm = Math.hypot(normX - 0.04, normY + 0.04);

              if (subFilter === 'womb_shell') {
                const isOuterShell = rNorm >= 0.64;
                const isDeepAmnioticWall =
                  normY > 0.12 && lum255 < 118 && rNorm > 0.22;
                if (!isOuterShell && !isDeepAmnioticWall) continue;
              } else if (subFilter === 'umbilical_placenta') {
                const isCordRegion =
                  normY >= 0.06 &&
                  rNorm <= 0.78 &&
                  !(normX > -0.02 && normY < 0.34 && lum255 > 135);
                if (!isCordRegion) continue;
              } else if (subFilter === 'fetus_core') {
                const isBabyCore =
                  rNorm <= 0.72 && !(normY > 0.16 && lum255 < 112);
                if (!isBabyCore) continue;
              }
            }
          }

          let raw255: number;
          if (hasCustom) {
            raw255 = 89; // ~0.35 * 255
          } else {
            const baseLum = layerInvRelief ? 255 - lum255 : lum255;
            raw255 = (baseLum * 210 + sat255 * 45) >> 8;
            if (raw255 > 255) raw255 = 255;
          }
          vertexIndexGrid[idx] = use16BitCoords ? (raw255 << 7) | 0 : raw255 & 0xff;
          count++;
        }
      }

      // Salvaguarda para fotos subidas: si el filtro de fondo (layerRemBg) descartó casi toda la foto, conservar todos los píxeles visibles (a >= 25)
      if (layer.sourceType === 'custom_image' && layerRemBg && count < 32) {
        vertexIndexGrid.fill(-1);
        count = 0;
        for (let i = 0; i < w * h; i++) {
          if (editBuf.erased[i] === 1) continue;
          const p = i * 4;
          const a = imgData[p + 3];
          if (a < 25) continue;
          const r = imgData[p];
          const g = imgData[p + 1];
          const b = imgData[p + 2];
          const lum255 = (77 * r + 150 * g + 29 * b) >> 8;
          const sat255 = Math.max(r, g, b) - Math.min(r, g, b);
          const baseLum = layerInvRelief ? 255 - lum255 : lum255;
          let raw255 = (baseLum * 210 + sat255 * 45) >> 8;
          if (raw255 > 255) raw255 = 255;
          vertexIndexGrid[i] = use16BitCoords ? (raw255 << 7) | 0 : raw255 & 0xff;
          count++;
        }
      }

      totalActivePixels += layerMirror ? count * 2 : count;
      totalFlatVoxelCount += count;

      // 1. Almacenamiento único plano contiguo de exactamente 9 bytes por vóxel (Cap. 4 luct_cell_t o Cap. 1 Celula9B si > 255)
      const luctFlatBuf = createLuctFlatVoxelBuffer(count, w, h);
      activeLayoutMode = luctFlatBuf.mode;

      let packPtr = 0;
      for (let y = 0; y < h; y++) {
        const rowOff = y * w;
        for (let x = 0; x < w; x++) {
          const idx = rowOff + x;
          const zQuant = vertexIndexGrid[idx];
          if (zQuant < 0) continue;

          const p = idx * 4;
          const hasCustom = editBuf.customRGB[p + 3] === 1;
          const r = hasCustom ? editBuf.customRGB[p] : imgData[p];
          const g = hasCustom ? editBuf.customRGB[p + 1] : imgData[p + 1];
          const b = hasCustom ? editBuf.customRGB[p + 2] : imgData[p + 2];

          const s7 = (x + y) & 0x07;
          const m7 = -((6 - s7) >>> 31) | 0;
          const tMod7Init = s7 & ~m7;
          const mDiv8Init = use16BitCoords ? (zQuant >> 7) & 0xff : zQuant & 0xff;
          const sRoot9Init = ((packPtr & 0x07) + 1) & 0x0f;
          const idClaseInit = ((layerIndex & 0x0f) | (hasCustom ? 0x40 : 0x10)) & 0xff;
          const densInit = (0x20 + ((r + g + b) >> 4)) & 0xff;
          const enlaceInit = layerMirror ? 0x01 : 0x00;

          writeLuctCellInt(
            luctFlatBuf,
            packPtr,
            x,
            y,
            zQuant,
            tMod7Init,
            mDiv8Init,
            sRoot9Init,
            idClaseInit,
            densInit,
            enlaceInit
          );
          vertexIndexGrid[idx] = packPtr;
          packPtr++;
        }
      }

      // 2. Suavizado 3x3 en enteros sobre las células de 9 B + Paso branchless entero/bits (>> 3, & 0x07, mod 7 sin %)
      luctSmoothDepthInteger3x3(
        luctFlatBuf,
        vertexIndexGrid,
        w,
        h,
        matrixWeights,
        matrixSmoothingPasses,
        editBuf.customRGB
      );
      luctStepBufferBranchless(luctFlatBuf, ((layerIndex * 73 + 19) & 0xff));

      // 3. Búferes de atributos WebGL para el lienzo Three.js (poblados desde el búfer plano de 9 B/vóxel)
      const positions = new Float32Array(count * 3);
      const restPositions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const normals = new Float32Array(count * 3);
      const baseZs = new Float32Array(count);
      const voxelScales = new Float32Array(count);
      const shadowKeeps = new Float32Array(count);
      const gridIndices = new Int32Array(count);

      const span = 2.4;
      const layerExtrusion = extrusionDepth * layer.extrusionMult;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          const ptr = vertexIndexGrid[idx];
          if (ptr < 0) continue;

          const depthCenter = readLuctCellZInt(luctFlatBuf, ptr) * invZQuantMax;
          const dx = editBuf.deltaXYZ[idx * 3];
          const dy = editBuf.deltaXYZ[idx * 3 + 1];
          const dz = editBuf.deltaXYZ[idx * 3 + 2];

          const baseGridX = (x / (w - 1) - 0.5) * span;
          const baseGridY = (0.5 - y / (h - 1)) * span;
          const baseReliefZ = layerMirror
            ? Math.max(0.025, depthCenter * layerExtrusion)
            : (depthCenter - 0.35) * layerExtrusion;

          let px = baseGridX + dx;
          let py = baseGridY + dy;
          let pz = baseReliefZ + dz;

          let moldNormX = 0;
          let moldNormY = 0;
          let moldNormZ = 1;
          let hasMoldNormals = false;

          if (origamiMultiCrossEnabled) {
            const orig = evaluateOrigamiMultiCrossPoint(
              baseGridX,
              baseGridY,
              origamiSubCrossGrid,
              origamiCornerFoldDeg,
              origamiSupportRadius
            );
            px = orig.fx + dx;
            py = orig.fy + dy;
            pz += orig.fzDelta;
          } else if (blacksmithMoldEnabled) {
            const moldEval = evaluateBlacksmithMoldSurface(
              px,
              py,
              pz,
              blacksmithMoldShape,
              blacksmithMoldRadius,
              blacksmithMoldApexZ
            );
            px = moldEval.curvedX;
            py = moldEval.curvedY;
            pz = moldEval.curvedZ;
            moldNormX = moldEval.normX;
            moldNormY = moldEval.normY;
            moldNormZ = moldEval.normZ;
            hasMoldNormals = true;
          }

          if (layerMirror) {
            pz = Math.max(0.018, Math.abs(pz));
          }

          positions[ptr * 3] = px;
          positions[ptr * 3 + 1] = py;
          positions[ptr * 3 + 2] = pz;

          restPositions[ptr * 3] = px;
          restPositions[ptr * 3 + 1] = py;
          restPositions[ptr * 3 + 2] = pz;

          baseZs[ptr] = pz;
          voxelScales[ptr] = editBuf.voxelScale[idx] || 1.0;
          shadowKeeps[ptr] = (x & 1) === 0 && (y & 1) === 0 ? 1.0 : 0.0;
          gridIndices[ptr] = idx;

          const p = idx * 4;
          const hasCustom = editBuf.customRGB[p + 3] === 1;
          colors[ptr * 3] =
            (hasCustom ? editBuf.customRGB[p] : imgData[p]) / 255.0;
          colors[ptr * 3 + 1] =
            (hasCustom ? editBuf.customRGB[p + 1] : imgData[p + 1]) / 255.0;
          colors[ptr * 3 + 2] =
            (hasCustom ? editBuf.customRGB[p + 2] : imgData[p + 2]) / 255.0;

          const pL = x > 0 ? vertexIndexGrid[idx - 1] : ptr;
          const pR = x < w - 1 ? vertexIndexGrid[idx + 1] : ptr;
          const pU = y > 0 ? vertexIndexGrid[idx - w] : ptr;
          const pD = y < h - 1 ? vertexIndexGrid[idx + w] : ptr;

          const zL = pL >= 0 ? readLuctCellZInt(luctFlatBuf, pL) * invZQuantMax : depthCenter;
          const zR = pR >= 0 ? readLuctCellZInt(luctFlatBuf, pR) * invZQuantMax : depthCenter;
          const zU = pU >= 0 ? readLuctCellZInt(luctFlatBuf, pU) * invZQuantMax : depthCenter;
          const zD = pD >= 0 ? readLuctCellZInt(luctFlatBuf, pD) * invZQuantMax : depthCenter;

          const nx =
            (zL - zR) * layerExtrusion * 6.0 + (hasMoldNormals ? moldNormX * 1.5 : 0);
          const ny =
            (zD - zU) * layerExtrusion * 6.0 + (hasMoldNormals ? moldNormY * 1.5 : 0);
          const nz = hasMoldNormals ? Math.max(0.2, moldNormZ * 1.5) : 1.0;
          const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1.0;

          normals[ptr * 3] = nx / len;
          normals[ptr * 3 + 1] = ny / len;
          normals[ptr * 3 + 2] = nz / len;
        }
      }

      const geometry = new THREE.BufferGeometry();
      const posAttrShared = new THREE.BufferAttribute(positions, 3);
      posAttrShared.setUsage(THREE.DynamicDrawUsage);
      const colorAttrShared = new THREE.BufferAttribute(colors, 3);
      colorAttrShared.setUsage(THREE.StaticDrawUsage);
      const normAttrShared = new THREE.BufferAttribute(normals, 3);
      normAttrShared.setUsage(THREE.StaticDrawUsage);
      const baseZAttrShared = new THREE.BufferAttribute(baseZs, 1);
      baseZAttrShared.setUsage(THREE.StaticDrawUsage);
      const scaleAttrShared = new THREE.BufferAttribute(voxelScales, 1);
      scaleAttrShared.setUsage(THREE.DynamicDrawUsage);
      const shadowKeepAttrShared = new THREE.BufferAttribute(shadowKeeps, 1);
      shadowKeepAttrShared.setUsage(THREE.StaticDrawUsage);

      geometry.setAttribute('position', posAttrShared);
      geometry.setAttribute('aColor', colorAttrShared);
      geometry.setAttribute('aNormalVec', normAttrShared);
      geometry.setAttribute('aBaseZ', baseZAttrShared);
      geometry.setAttribute('aVoxelScale', scaleAttrShared);
      geometry.setAttribute('aShadowKeep', shadowKeepAttrShared);
      geometry.setAttribute('color', colorAttrShared);
      geometry.setAttribute('normal', normAttrShared);

      // Búfer O(1) pre-indexado (w * h celdas) para trazos en aire vacío con el Lápiz Sináptico (0 ms de lag)
      const totalGridCells = w * h;
      const synPositions = new Float32Array(totalGridCells * 3);
      const synColors = new Float32Array(totalGridCells * 3);
      const synNormals = new Float32Array(totalGridCells * 3);
      const synBaseZs = new Float32Array(totalGridCells);
      const synScales = new Float32Array(totalGridCells); // 0.0 = oculto hasta que el Lápiz Sináptico lo active en O(1)
      const synShadowKeeps = new Float32Array(totalGridCells);
      let hasRestoredSynAir = false;
      for (let i = 0; i < totalGridCells; i++) {
        synNormals[i * 3 + 2] = 1.0;
        synShadowKeeps[i] = 1.0;
        if (
          editBuf.erased[i] === 0 &&
          editBuf.customRGB[i * 4 + 3] === 1 &&
          vertexIndexGrid[i] === -1
        ) {
          const gx = i % w;
          const gy = Math.floor(i / w);
          const bx = (gx / Math.max(1, w - 1) - 0.5) * span;
          const by = (0.5 - gy / Math.max(1, h - 1)) * span;
          synPositions[i * 3] = bx + editBuf.deltaXYZ[i * 3];
          synPositions[i * 3 + 1] = by + editBuf.deltaXYZ[i * 3 + 1];
          synPositions[i * 3 + 2] = editBuf.deltaXYZ[i * 3 + 2];
          synColors[i * 3] = editBuf.customRGB[i * 4] / 255.0;
          synColors[i * 3 + 1] = editBuf.customRGB[i * 4 + 1] / 255.0;
          synColors[i * 3 + 2] = editBuf.customRGB[i * 4 + 2] / 255.0;
          synBaseZs[i] = editBuf.deltaXYZ[i * 3 + 2];
          synScales[i] = Math.max(0.25, editBuf.voxelScale[i] || 1.0);
          hasRestoredSynAir = true;
        }
      }
      const synapticGridGeometry = new THREE.BufferGeometry();
      synapticGridGeometry.setAttribute(
        'position',
        new THREE.BufferAttribute(synPositions, 3)
      );
      synapticGridGeometry.setAttribute(
        'aColor',
        new THREE.BufferAttribute(synColors, 3)
      );
      synapticGridGeometry.setAttribute(
        'aNormalVec',
        new THREE.BufferAttribute(synNormals, 3)
      );
      synapticGridGeometry.setAttribute(
        'aBaseZ',
        new THREE.BufferAttribute(synBaseZs, 1)
      );
      synapticGridGeometry.setAttribute(
        'aVoxelScale',
        new THREE.BufferAttribute(synScales, 1)
      );
      synapticGridGeometry.setAttribute(
        'aShadowKeep',
        new THREE.BufferAttribute(synShadowKeeps, 1)
      );

      // Construir índices separados para Malla Mate Holográfica 3D con Paso Celular Simbiótico (meshStride = 2 en >=128):
      let polyTriIndices: number[] | null = null;
      let polyBackTriIndices: number[] | null = null;
      let polyWireIndices: number[] | null = null;
      let sideWallTriIndices: number[] | null = null;
      if (layerStyle === 'polygonal_holo_mesh') {
        polyTriIndices = [];
        polyBackTriIndices = [];
        polyWireIndices = [];
        sideWallTriIndices = [];
        const meshStride = w >= 128 ? 2 : 1;
        for (let y = 0; y < h - 1; y += meshStride) {
          const yNext = Math.min(h - 1, y + meshStride);
          const row0 = y * w;
          const row1 = yNext * w;
          for (let x = 0; x < w - 1; x += meshStride) {
            const xNext = Math.min(w - 1, x + meshStride);
            const v00 = vertexIndexGrid[row0 + x];
            const v10 = vertexIndexGrid[row0 + xNext];
            const v01 = vertexIndexGrid[row1 + x];
            const v11 = vertexIndexGrid[row1 + xNext];

            // Aristas únicas sin duplicar entre celdas vecinas
            if (v00 !== -1 && v10 !== -1) {
              polyWireIndices.push(v00, v10);
            }
            if (v00 !== -1 && v01 !== -1) {
              polyWireIndices.push(v00, v01);
            }
            if (v10 !== -1 && v01 !== -1) {
              polyWireIndices.push(v10, v01);
            }

            if (v00 !== -1 && v10 !== -1 && v01 !== -1) {
              polyTriIndices.push(v00, v01, v10);
              polyBackTriIndices.push(v00, v10, v01);
            }
            if (v10 !== -1 && v01 !== -1 && v11 !== -1) {
              polyTriIndices.push(v10, v01, v11);
              polyBackTriIndices.push(v10, v11, v01);
            }

            // Si Cara Espejo Sólida está activa, coser las paredes perimetrales e internas entre +Z (0..count-1) y -Z (count..2*count-1)
            if (layerMirror && count > 0) {
              const isBoundaryCell =
                v00 === -1 ||
                v10 === -1 ||
                v01 === -1 ||
                v11 === -1 ||
                x === 0 ||
                y === 0 ||
                xNext >= w - 1 ||
                yNext >= h - 1;
              if (isBoundaryCell) {
                if (v00 !== -1 && v10 !== -1) {
                  const b00 = v00 + count;
                  const b10 = v10 + count;
                  sideWallTriIndices.push(v00, v10, b00, v10, b10, b00);
                  sideWallTriIndices.push(v00, b00, v10, v10, b00, b10);
                }
                if (v00 !== -1 && v01 !== -1) {
                  const b00 = v00 + count;
                  const b01 = v01 + count;
                  sideWallTriIndices.push(v00, b00, v01, v01, b00, b01);
                  sideWallTriIndices.push(v00, v01, b00, v01, b01, b00);
                }
                if (v10 !== -1 && v11 !== -1) {
                  const b10 = v10 + count;
                  const b11 = v11 + count;
                  sideWallTriIndices.push(v10, v11, b10, v11, b11, b10);
                  sideWallTriIndices.push(v10, b10, v11, v11, b10, b11);
                }
                if (v01 !== -1 && v11 !== -1) {
                  const b01 = v01 + count;
                  const b11 = v11 + count;
                  sideWallTriIndices.push(v01, b01, v11, v11, b01, b11);
                  sideWallTriIndices.push(v01, v11, b01, v11, b11, b01);
                }
              }
            }
          }
        }
      }

      const layerGroup = new THREE.Group();
      layerGroup.position.set(layer.posX, layer.posY, layer.posZ);
      layerGroup.rotation.set(
        (layer.rotX * Math.PI) / 180,
        (layer.rotY * Math.PI) / 180,
        (layer.rotZ * Math.PI) / 180
      );
      layerGroup.scale.setScalar(layer.scale);

      const layerShaderMaterials: THREE.ShaderMaterial[] = [];

      const makePassMaterial = (passId: number, meshRenderMode: number = 0) => {
        const isSphereVis =
          (sphereSelectorEnabledRef.current || activeTool === 'sphere_selector') &&
          sphereShowProtectionMapRef.current;
        const mat = new THREE.ShaderMaterial({
          vertexShader: CRISP_PIXEL_VERTEX_SHADER,
          fragmentShader: CRISP_PIXEL_FRAGMENT_SHADER,
          uniforms: {
            uPointSize: { value: layerPixSize * (128 / layerRes) * layer.scale },
            uTime: { value: 0 },
            uBreathAmp: { value: isPlayingCycle ? 0.045 : 0.0 },
            uShadowPass: { value: passId },
            uShadowOffset: {
              value: new THREE.Vector3(offsetX, offsetY, layerShadOffsetZ),
            },
            uShadowScaleZ: { value: 0.75 },
            uColorMode: { value: layerColModeIdx },
            uColorDepthBoost: { value: layerColBoost },
            uPixelCrispness: { value: layerCrisp },
            uShadowOpacity: { value: layerShadOpacity },
            uSphereSelectorActive: { value: isSphereVis ? 1.0 : 0.0 },
            uSphereSelectionMode: {
              value: sphereSelectionModeRef.current === 'inside' ? 0.0 : 1.0,
            },
            uSphereCenter: {
              value: new THREE.Vector3(
                sphereCenterRef.current.x,
                sphereCenterRef.current.y,
                sphereCenterRef.current.z
              ),
            },
            uSphereRadius: { value: Math.max(0.12, sphereRadiusRef.current) },
            uMeshRenderMode: { value: meshRenderMode },
            // Uniforms O(1) de Esferas de Recuerdo en GPU
            uEffectType: {
              value: isMemoryEffectsPlayingRef.current
                ? getMemoryEffectTypeInt(layer.effectArchetype)
                : 0,
            },
            uEffectOrigin: {
              value: new THREE.Vector3(
                layer.effectPosX ?? 0,
                layer.effectPosY ?? 0,
                layer.effectPosZ ?? 0
              ),
            },
            uEffectScale: { value: Math.max(0.15, layer.effectScale ?? 1.0) },
            uEffectSpeed: { value: layer.effectSpeed ?? 1.0 },
            uEffectIntensity: { value: layer.effectIntensity ?? 1.0 },
            uEffectRotMat: { value: new THREE.Matrix3() },
            uHeartBeatAmp: { value: 0.0 },
            uCradleSwayY: { value: 0.0 },
            uBurstFactor: { value: 0.0 },
          },
          transparent: passId > 0,
          depthWrite: passId === 0,
          depthTest: true,
          side: THREE.DoubleSide,
          polygonOffset: meshRenderMode === 2,
          polygonOffsetFactor: meshRenderMode === 2 ? 1 : 0,
          polygonOffsetUnits: meshRenderMode === 2 ? 1 : 0,
        });
        shaderMaterialsRef.current.push(mat);
        layerShaderMaterials.push(mat);
        return mat;
      };

      // Malla O(1) de vóxeles del Lápiz 3D: renderiza bloques cúbicos discretos visibles de inmediato dentro de la celda
      const synLiveMat = new THREE.ShaderMaterial({
        vertexShader: `
          attribute vec3 aColor;
          attribute float aVoxelScale;
          uniform float uBaseSize;
          varying vec3 vColor;
          varying float vActive;
          void main() {
            if (aVoxelScale < 0.05) {
              vActive = 0.0;
              gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
              gl_PointSize = 0.0;
              return;
            }
            vActive = 1.0;
            vColor = aColor;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            float dist = max(0.2, -mvPos.z);
            gl_PointSize = clamp((uBaseSize * 18.0) / dist, 5.0, 96.0);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          varying vec3 vColor;
          varying float vActive;
          void main() {
            if (vActive < 0.5) discard;
            vec2 coord = gl_PointCoord - vec2(0.5);
            // Vóxel cúbico con aristas biseladas y centro sólido
            if (abs(coord.x) > 0.48 || abs(coord.y) > 0.48) discard;
            vec3 finalCol = vColor;
            if (abs(coord.x) > 0.38 || abs(coord.y) > 0.38) {
              finalCol = clamp(vColor * 1.35 + vec3(0.18), 0.0, 1.0);
            }
            gl_FragColor = vec4(finalCol, 1.0);
          }
        `,
        uniforms: {
          uBaseSize: {
            value: Math.max(3.2, (2.4 / drawingWallGridSizeRef.current) * 26.0),
          },
        },
        transparent: false,
        depthTest: true,
        depthWrite: true,
      });
      const synLivePoints = new THREE.Points(synapticGridGeometry, synLiveMat);
      synLivePoints.renderOrder = 35;
      // Oculto en reposo (0 draw calls vacíos); visible si ya hay trazos o formas estampadas
      synLivePoints.visible = hasRestoredSynAir;
      layerGroup.add(synLivePoints);

      // Si Cara Espejo Sólida (+Z / -Z sin Hueco Central) está activa, construir buffers simétricos y de relleno central
      let mirrorGeometry: THREE.BufferGeometry | null = null;
      let coreCenterGeometry: THREE.BufferGeometry | null = null;
      let sideWallStitchGeometry: THREE.BufferGeometry | null = null;
      if (layerMirror && count > 0) {
        const mirrorPositions = new Float32Array(count * 3);
        const mirrorNormals = new Float32Array(count * 3);
        const mirrorBaseZs = new Float32Array(count);
        const corePositions = new Float32Array(count * 3);
        const coreBaseZs = new Float32Array(count);

        for (let i = 0; i < count; i++) {
          const xVal = positions[i * 3];
          const yVal = positions[i * 3 + 1];
          const zVal = positions[i * 3 + 2];

          mirrorPositions[i * 3] = xVal;
          mirrorPositions[i * 3 + 1] = yVal;
          mirrorPositions[i * 3 + 2] = -zVal;

          mirrorNormals[i * 3] = normals[i * 3];
          mirrorNormals[i * 3 + 1] = normals[i * 3 + 1];
          mirrorNormals[i * 3 + 2] = -normals[i * 3 + 2];
          mirrorBaseZs[i] = -baseZs[i];

          corePositions[i * 3] = xVal;
          corePositions[i * 3 + 1] = yVal;
          corePositions[i * 3 + 2] = 0.0;
          coreBaseZs[i] = 0.0;
        }

        const mirrorPosAttrShared = new THREE.BufferAttribute(mirrorPositions, 3);
        mirrorPosAttrShared.setUsage(THREE.DynamicDrawUsage);

        mirrorGeometry = new THREE.BufferGeometry();
        mirrorGeometry.setAttribute('position', mirrorPosAttrShared);
        mirrorGeometry.setAttribute('aColor', colorAttrShared);
        mirrorGeometry.setAttribute('aNormalVec', new THREE.BufferAttribute(mirrorNormals, 3));
        mirrorGeometry.setAttribute('aBaseZ', new THREE.BufferAttribute(mirrorBaseZs, 1));
        mirrorGeometry.setAttribute('aVoxelScale', scaleAttrShared);
        mirrorGeometry.setAttribute('aShadowKeep', shadowKeepAttrShared);
        mirrorGeometry.setAttribute('color', colorAttrShared);
        mirrorGeometry.setAttribute('normal', new THREE.BufferAttribute(mirrorNormals, 3));

        coreCenterGeometry = new THREE.BufferGeometry();
        coreCenterGeometry.setAttribute('position', new THREE.BufferAttribute(corePositions, 3));
        coreCenterGeometry.setAttribute('aColor', colorAttrShared);
        coreCenterGeometry.setAttribute('aNormalVec', normAttrShared);
        coreCenterGeometry.setAttribute('aBaseZ', new THREE.BufferAttribute(coreBaseZs, 1));
        coreCenterGeometry.setAttribute('aVoxelScale', scaleAttrShared);
        coreCenterGeometry.setAttribute('aShadowKeep', shadowKeepAttrShared);
        coreCenterGeometry.setAttribute('color', colorAttrShared);
        coreCenterGeometry.setAttribute('normal', normAttrShared);

        if (sideWallTriIndices && sideWallTriIndices.length > 0) {
          const combinedPos = new Float32Array(count * 2 * 3);
          combinedPos.set(positions, 0);
          combinedPos.set(mirrorPositions, count * 3);

          const combinedCol = new Float32Array(count * 2 * 3);
          combinedCol.set(colors, 0);
          combinedCol.set(colors, count * 3);

          const combinedNorm = new Float32Array(count * 2 * 3);
          combinedNorm.set(normals, 0);
          combinedNorm.set(mirrorNormals, count * 3);

          const combinedBaseZ = new Float32Array(count * 2);
          combinedBaseZ.set(baseZs, 0);
          combinedBaseZ.set(mirrorBaseZs, count);

          const combinedScale = new Float32Array(count * 2);
          combinedScale.set(voxelScales, 0);
          combinedScale.set(voxelScales, count);

          const combinedKeep = new Float32Array(count * 2);
          combinedKeep.set(shadowKeeps, 0);
          combinedKeep.set(shadowKeeps, count);

          sideWallStitchGeometry = new THREE.BufferGeometry();
          sideWallStitchGeometry.setAttribute('position', new THREE.BufferAttribute(combinedPos, 3));
          sideWallStitchGeometry.setAttribute('aColor', new THREE.BufferAttribute(combinedCol, 3));
          sideWallStitchGeometry.setAttribute('aNormalVec', new THREE.BufferAttribute(combinedNorm, 3));
          sideWallStitchGeometry.setAttribute('aBaseZ', new THREE.BufferAttribute(combinedBaseZ, 1));
          sideWallStitchGeometry.setAttribute('aVoxelScale', new THREE.BufferAttribute(combinedScale, 1));
          sideWallStitchGeometry.setAttribute('aShadowKeep', new THREE.BufferAttribute(combinedKeep, 1));
          sideWallStitchGeometry.setAttribute('color', new THREE.BufferAttribute(combinedCol, 3));
          sideWallStitchGeometry.setAttribute('normal', new THREE.BufferAttribute(combinedNorm, 3));
          sideWallStitchGeometry.setIndex(sideWallTriIndices);
        }
      }

      let frontPointsObj: THREE.Points | null = null;
      let instancedVoxelMeshObj: THREE.InstancedMesh | null = null;

      if (layerStyle === 'polygonal_holo_mesh') {
        // 1. Base de soporte mate tejida en GPU O(1) (cero reflejos especulares plásticos, cero MeshStandardMaterial PBR)
        if (polyTriIndices && polyTriIndices.length > 0) {
          const polyMeshGeo = new THREE.BufferGeometry();
          polyMeshGeo.setAttribute('position', geometry.getAttribute('position'));
          polyMeshGeo.setAttribute('aColor', geometry.getAttribute('aColor'));
          polyMeshGeo.setAttribute('aNormalVec', geometry.getAttribute('aNormalVec'));
          polyMeshGeo.setAttribute('aBaseZ', geometry.getAttribute('aBaseZ'));
          polyMeshGeo.setAttribute('aVoxelScale', geometry.getAttribute('aVoxelScale'));
          polyMeshGeo.setAttribute('aShadowKeep', geometry.getAttribute('aShadowKeep'));
          polyMeshGeo.setAttribute('color', geometry.getAttribute('color'));
          polyMeshGeo.setAttribute('normal', geometry.getAttribute('normal'));
          polyMeshGeo.setIndex(polyTriIndices);

          const polyBaseMat = makePassMaterial(0, 2);
          const polySurfaceMesh = new THREE.Mesh(polyMeshGeo, polyBaseMat);
          polySurfaceMesh.renderOrder = 10;
          layerGroup.add(polySurfaceMesh);

          // CARA ESPEJO SÓLIDA (+Z / -Z SIN HUECO CENTRAL): compartir el BufferAttribute de mirrorGeometry para deformación en vivo
          if (layerMirror && mirrorGeometry && polyBackTriIndices) {
            const mirrorMeshGeo = new THREE.BufferGeometry();
            mirrorMeshGeo.setAttribute('position', mirrorGeometry.getAttribute('position'));
            mirrorMeshGeo.setAttribute('aColor', mirrorGeometry.getAttribute('aColor'));
            mirrorMeshGeo.setAttribute('aNormalVec', mirrorGeometry.getAttribute('aNormalVec'));
            mirrorMeshGeo.setAttribute('aBaseZ', mirrorGeometry.getAttribute('aBaseZ'));
            mirrorMeshGeo.setAttribute('aVoxelScale', mirrorGeometry.getAttribute('aVoxelScale'));
            mirrorMeshGeo.setAttribute('aShadowKeep', mirrorGeometry.getAttribute('aShadowKeep'));
            mirrorMeshGeo.setAttribute('color', mirrorGeometry.getAttribute('color'));
            mirrorMeshGeo.setAttribute('normal', mirrorGeometry.getAttribute('normal'));
            mirrorMeshGeo.setIndex(polyBackTriIndices);
            const mirrorSurfaceMesh = new THREE.Mesh(mirrorMeshGeo, polyBaseMat);
            mirrorSurfaceMesh.renderOrder = 10;
            layerGroup.add(mirrorSurfaceMesh);

            if (coreCenterGeometry) {
              const coreMeshGeo = new THREE.BufferGeometry();
              coreMeshGeo.setAttribute('position', coreCenterGeometry.getAttribute('position'));
              coreMeshGeo.setAttribute('aColor', coreCenterGeometry.getAttribute('aColor'));
              coreMeshGeo.setAttribute('aNormalVec', coreCenterGeometry.getAttribute('aNormalVec'));
              coreMeshGeo.setAttribute('aBaseZ', coreCenterGeometry.getAttribute('aBaseZ'));
              coreMeshGeo.setAttribute('aVoxelScale', coreCenterGeometry.getAttribute('aVoxelScale'));
              coreMeshGeo.setAttribute('aShadowKeep', coreCenterGeometry.getAttribute('aShadowKeep'));
              coreMeshGeo.setAttribute('color', coreCenterGeometry.getAttribute('color'));
              coreMeshGeo.setAttribute('normal', coreCenterGeometry.getAttribute('normal'));
              coreMeshGeo.setIndex(polyTriIndices);
              const coreSealMesh = new THREE.Mesh(coreMeshGeo, polyBaseMat);
              coreSealMesh.renderOrder = 9;
              layerGroup.add(coreSealMesh);
            }

            if (sideWallStitchGeometry) {
              const sideWallMesh = new THREE.Mesh(sideWallStitchGeometry, polyBaseMat);
              sideWallMesh.renderOrder = 10;
              layerGroup.add(sideWallMesh);
            }
          }
        }

        // 2. Red de hebras de malla tejida mate en GPU O(1) (LineSegments deduplicados: 50% menos vértices que wireframe:true)
        if (polyWireIndices && polyWireIndices.length > 0) {
          const polyWireGeo = new THREE.BufferGeometry();
          polyWireGeo.setAttribute('position', geometry.getAttribute('position'));
          polyWireGeo.setAttribute('aColor', geometry.getAttribute('aColor'));
          polyWireGeo.setAttribute('aNormalVec', geometry.getAttribute('aNormalVec'));
          polyWireGeo.setAttribute('aBaseZ', geometry.getAttribute('aBaseZ'));
          polyWireGeo.setAttribute('aVoxelScale', geometry.getAttribute('aVoxelScale'));
          polyWireGeo.setAttribute('aShadowKeep', geometry.getAttribute('aShadowKeep'));
          polyWireGeo.setAttribute('color', geometry.getAttribute('color'));
          polyWireGeo.setAttribute('normal', geometry.getAttribute('normal'));
          polyWireGeo.setIndex(polyWireIndices);

          const polyWireMat = makePassMaterial(0, 1);
          const polyWireLines = new THREE.LineSegments(polyWireGeo, polyWireMat);
          polyWireLines.renderOrder = 11;
          layerGroup.add(polyWireLines);

          if (layerMirror && mirrorGeometry) {
            const mirrorWireGeo = new THREE.BufferGeometry();
            mirrorWireGeo.setAttribute('position', mirrorGeometry.getAttribute('position'));
            mirrorWireGeo.setAttribute('aColor', mirrorGeometry.getAttribute('aColor'));
            mirrorWireGeo.setAttribute('aNormalVec', mirrorGeometry.getAttribute('aNormalVec'));
            mirrorWireGeo.setAttribute('aBaseZ', mirrorGeometry.getAttribute('aBaseZ'));
            mirrorWireGeo.setAttribute('aVoxelScale', mirrorGeometry.getAttribute('aVoxelScale'));
            mirrorWireGeo.setAttribute('aShadowKeep', mirrorGeometry.getAttribute('aShadowKeep'));
            mirrorWireGeo.setAttribute('color', mirrorGeometry.getAttribute('color'));
            mirrorWireGeo.setAttribute('normal', mirrorGeometry.getAttribute('normal'));
            mirrorWireGeo.setIndex(polyWireIndices);
            const mirrorWireLines = new THREE.LineSegments(mirrorWireGeo, polyWireMat);
            mirrorWireLines.renderOrder = 11;
            layerGroup.add(mirrorWireLines);
          }
        }

        // 3. Nodos de intersección de la malla: ocultos en modo malla tejida (9°:0) para eliminar 6,553,600 fragmentos con discard por fotograma, conservando frontPointsObj para raycasting O(1)
        const frontMat = makePassMaterial(0, 0);
        frontMat.uniforms.uPointSize.value =
          layerPixSize * 0.62 * (128 / layerRes) * layer.scale;
        const frontPoints = new THREE.Points(geometry, frontMat);
        frontPoints.visible = false;
        frontPoints.renderOrder = 12;
        layerGroup.add(frontPoints);
        frontPointsObj = frontPoints;

        if (layerShadEnabled) {
          if (
            shadowMode === 'harmonic_3_4_and_mirror' ||
            shadowMode === 'triple_phase_cascade'
          ) {
            const shadow1Mat = makePassMaterial(1, 0);
            const shadow1Points = new THREE.Points(geometry, shadow1Mat);
            shadow1Points.renderOrder = 5;
            layerGroup.add(shadow1Points);

            const shadow2Mat = makePassMaterial(2, 0);
            const shadow2Points = new THREE.Points(geometry, shadow2Mat);
            shadow2Points.renderOrder = 4;
            layerGroup.add(shadow2Points);
          }

          const wallShadowMat = makePassMaterial(3, 0);
          const wallShadowPoints = new THREE.Points(geometry, wallShadowMat);
          wallShadowPoints.renderOrder = 2;
          layerGroup.add(wallShadowPoints);
        }
      } else if (layerStyle === 'glsl_crisp_pixel') {
        const frontMat = makePassMaterial(0);
        const frontPoints = new THREE.Points(geometry, frontMat);
        frontPoints.renderOrder = 10;
        layerGroup.add(frontPoints);
        frontPointsObj = frontPoints;

        if (layerMirror && mirrorGeometry) {
          const mirrorPoints = new THREE.Points(mirrorGeometry, frontMat);
          mirrorPoints.renderOrder = 10;
          layerGroup.add(mirrorPoints);
          if (coreCenterGeometry) {
            const corePoints = new THREE.Points(coreCenterGeometry, frontMat);
            corePoints.renderOrder = 9;
            layerGroup.add(corePoints);
          }
        }

        if (layerShadEnabled) {
          if (
            shadowMode === 'harmonic_3_4_and_mirror' ||
            shadowMode === 'triple_phase_cascade'
          ) {
            const shadow1Mat = makePassMaterial(1);
            const shadow1Points = new THREE.Points(geometry, shadow1Mat);
            shadow1Points.renderOrder = 5;
            layerGroup.add(shadow1Points);

            const shadow2Mat = makePassMaterial(2);
            const shadow2Points = new THREE.Points(geometry, shadow2Mat);
            shadow2Points.renderOrder = 4;
            layerGroup.add(shadow2Points);
          }

          const wallShadowMat = makePassMaterial(3);
          const wallShadowPoints = new THREE.Points(geometry, wallShadowMat);
          wallShadowPoints.renderOrder = 2;
          layerGroup.add(wallShadowPoints);
        }
      } else {
        const stepSize = (span / layerRes) * 0.92 * layerPixSize;
        const boxGeo = new THREE.BoxGeometry(
          stepSize,
          stepSize,
          stepSize * 1.35
        );
        const boxMat = new THREE.MeshLambertMaterial();
        const instanceCount = layerMirror ? count * 2 : count;
        const instMesh = new THREE.InstancedMesh(boxGeo, boxMat, instanceCount);
        const dummy = new THREE.Object3D();
        const col = new THREE.Color();

        for (let i = 0; i < count; i++) {
          const vSc = voxelScales[i] || 1.0;
          const vx = positions[i * 3];
          const vy = positions[i * 3 + 1];
          const vz = positions[i * 3 + 2];

          dummy.position.set(vx, vy, vz);
          dummy.scale.set(
            vSc,
            vSc,
            layerMirror ? Math.max(vSc, (vz / stepSize) * 1.2) : vSc
          );
          dummy.updateMatrix();
          instMesh.setMatrixAt(i, dummy.matrix);
          col.setRGB(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]);
          instMesh.setColorAt(i, col);

          if (layerMirror) {
            dummy.position.set(vx, vy, -vz);
            dummy.updateMatrix();
            instMesh.setMatrixAt(i + count, dummy.matrix);
            instMesh.setColorAt(i + count, col);
          }
        }
        instMesh.instanceMatrix.needsUpdate = true;
        if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;
        layerGroup.add(instMesh);
        instancedVoxelMeshObj = instMesh;

        const frontMat = makePassMaterial(0);
        frontMat.uniforms.uShadowOpacity.value = 0;
        const helperPts = new THREE.Points(geometry, frontMat);
        helperPts.visible = false;
        layerGroup.add(helperPts);
        frontPointsObj = helperPts;
      }

      const exoDeformedSlab = new Float32Array(positions);
      const baseColorsSlab = new Float32Array(colors);

      rootGroup.add(layerGroup);
      layerRuntimeMapRef.current[layer.id] = {
        layerGroup,
        frontPoints: frontPointsObj,
        synLivePoints,
        layerShaderMaterials,
        instancedVoxelMesh: instancedVoxelMeshObj,
        voxelScales,
        gridIndices,
        vertexIndexGrid,
        restPositions,
        exoDeformedPositions: exoDeformedSlab,
        baseColors: baseColorsSlab,
        luctFlatBuffer: luctFlatBuf,
        geometry,
        mirrorGeometry,
        synapticGridGeometry,
      };
    });

    applyExoskeletonToLayerGeometries(exoNodesRef.current);
    syncSphereSelectorVisualsToRuntime();
    needsRenderRef.current = true;

    setActivePixelCount(totalActivePixels);
    setErasedPixelCount(totalErasedPixels);
    setBuildTimeMs(Number((performance.now() - t0).toFixed(2)));
    setFlatMemoryStats(computeLuctFlatMemoryStats(totalFlatVoxelCount, activeLayoutMode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    layersStructuralKey,
    resolution,
    removeBg,
    bgRemoveMode,
    bgThreshold,
    invertRelief,
    matrixWeights,
    matrixSmoothingPasses,
    extrusionDepth,
    mirrorSolidEnabled,
    pixelStyle,
    enableDesfasadaShadows,
    shadowMode,
    origamiMultiCrossEnabled,
    origamiSubCrossGrid,
    origamiCornerFoldDeg,
    origamiSupportRadius,
    origamiShowCrossGuides,
    blacksmithMoldEnabled,
    blacksmithMoldShape,
    blacksmithMoldRadius,
    blacksmithMoldApexZ,
    blacksmithDrapeStrength,
    blacksmithShowMoldWireframe,
    evaluateOrigamiMultiCrossPoint,
    evaluateBlacksmithMoldSurface,
    getOrCreateEditBuffer,
  ]);
  rebuildHologramGeometryRef.current = rebuildHologramGeometry;

  // Actualizar transformaciones espaciales (posX, posY, posZ, rot, scale) de cada capa en O(1) sin reconstruir geometrías
  useEffect(() => {
    layers.forEach((layer) => {
      const rt = layerRuntimeMapRef.current[layer.id];
      if (!rt) return;
      rt.layerGroup.position.set(layer.posX, layer.posY, layer.posZ);
      rt.layerGroup.rotation.set(
        (layer.rotX * Math.PI) / 180,
        (layer.rotY * Math.PI) / 180,
        (layer.rotZ * Math.PI) / 180
      );
      rt.layerGroup.scale.setScalar(layer.scale);
    });
    needsRenderRef.current = true;
  }, [layers]);

  // Actualizar deformación del Exoesqueleto cuando cambian sus nodos o su visibilidad
  useEffect(() => {
    applyExoskeletonToLayerGeometries(exoNodes);
    needsRenderRef.current = true;
  }, [
    exoNodes,
    exoEnabled,
    exoVisibleSuit,
    selectedBoneId,
    pendingConnectOriginId,
    applyExoskeletonToLayerGeometries,
  ]);

  // Función determinista O(N) para interpolar simultáneamente Nodos del Exoesqueleto + Memoria Plástica de Vóxeles (deltaXYZ) entre dos Poses (kfA -> kfB)
  const applyInterpolatedKeyframePair = useCallback(
    (kfA: ExoKeyframe, kfB: ExoKeyframe, smoothAlpha: number) => {
      const interpolatedNodes = exoNodesRef.current.map((node) => {
        const sA = kfA.nodeStates[node.id] || {
          dx: 0,
          dy: 0,
          dz: 0,
          rotZDeg: 0,
        };
        const sB = kfB.nodeStates[node.id] || {
          dx: 0,
          dy: 0,
          dz: 0,
          rotZDeg: 0,
        };
        return {
          ...node,
          dx: sA.dx + (sB.dx - sA.dx) * smoothAlpha,
          dy: sA.dy + (sB.dy - sA.dy) * smoothAlpha,
          dz: sA.dz + (sB.dz - sA.dz) * smoothAlpha,
          rotZDeg: sA.rotZDeg + (sB.rotZDeg - sA.rotZDeg) * smoothAlpha,
        };
      });

      // Interpolar también los desplazamientos plásticos de vóxeles (deltaXYZ) si las poses tienen escultura directa por arrastre
      const dummyVoxel = new THREE.Object3D();
      layersRef.current.forEach((layer) => {
        if (!layer.visible) return;
        const runtime = layerRuntimeMapRef.current[layer.id];
        if (!runtime) return;
        const snapA = kfA.plasticEditsByLayer?.[layer.id];
        const snapB = kfB.plasticEditsByLayer?.[layer.id];
        if (!snapA && !snapB) return;

        const editBuf = getOrCreateEditBuffer(layer.id, resolution);
        const dA = snapA?.deltaXYZ;
        const dB = snapB?.deltaXYZ;

        // Actualizar posiciones base de la capa con la diferencia de deltaXYZ interpolado antes de aplicar los huesos
        const posAttr = runtime.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const count = posAttr.count;
        const instMesh = runtime.instancedVoxelMesh;
        const vScales = runtime.voxelScales;

        for (let i = 0; i < count; i++) {
          const cellIdx = runtime.gridIndices[i];
          const k0 = cellIdx * 3;
          const k1 = k0 + 1;
          const k2 = k0 + 2;

          const oldDx = editBuf.deltaXYZ[k0] || 0;
          const oldDy = editBuf.deltaXYZ[k1] || 0;
          const oldDz = editBuf.deltaXYZ[k2] || 0;

          const newDx =
            (dA && k0 < dA.length ? dA[k0] : 0) +
            ((dB && k0 < dB.length ? dB[k0] : 0) -
              (dA && k0 < dA.length ? dA[k0] : 0)) *
              smoothAlpha;
          const newDy =
            (dA && k1 < dA.length ? dA[k1] : 0) +
            ((dB && k1 < dB.length ? dB[k1] : 0) -
              (dA && k1 < dA.length ? dA[k1] : 0)) *
              smoothAlpha;
          const newDz =
            (dA && k2 < dA.length ? dA[k2] : 0) +
            ((dB && k2 < dB.length ? dB[k2] : 0) -
              (dA && k2 < dA.length ? dA[k2] : 0)) *
              smoothAlpha;

          editBuf.deltaXYZ[k0] = newDx;
          editBuf.deltaXYZ[k1] = newDy;
          editBuf.deltaXYZ[k2] = newDz;

          const rx = runtime.restPositions[i * 3] + (newDx - oldDx);
          const ry = runtime.restPositions[i * 3 + 1] + (newDy - oldDy);
          const rz = runtime.restPositions[i * 3 + 2] + (newDz - oldDz);

          runtime.restPositions[i * 3] = rx;
          runtime.restPositions[i * 3 + 1] = ry;
          runtime.restPositions[i * 3 + 2] = rz;
          runtime.exoDeformedPositions[i * 3] = rx;
          runtime.exoDeformedPositions[i * 3 + 1] = ry;
          runtime.exoDeformedPositions[i * 3 + 2] = rz;
          posAttr.setXYZ(i, rx, ry, rz);
          if (instMesh) {
            dummyVoxel.position.set(rx, ry, rz);
            dummyVoxel.scale.setScalar(vScales[i] || 1.0);
            dummyVoxel.updateMatrix();
            instMesh.setMatrixAt(i, dummyVoxel.matrix);
          }
        }
        runtime.isDisplaced = true;
        posAttr.needsUpdate = true;
        if (instMesh) {
          instMesh.instanceMatrix.needsUpdate = true;
        }
      });

      exoNodesRef.current = interpolatedNodes;
      applyExoskeletonToLayerGeometries(interpolatedNodes);
    },
    [applyExoskeletonToLayerGeometries, getOrCreateEditBuffer, resolution]
  );

  // ─── MOTOR DE REPRODUCCIÓN SLOW-MOTION ENTRE FOTOGRAMAS (CÉLULA 504) ───────
  useEffect(() => {
    if (!isPlayingSlowMo || exoKeyframes.length < 2) return;

    let raf = 0;
    let lastTime = performance.now();
    let lastUiSync = performance.now();
    let currentPulse = pulseStep504Ref.current;

    const stepLoop = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      // Avance dentro de los 504 micro-pasos (7 × 8 × 9 = 504)
      currentPulse =
        (currentPulse + dt * 504 * slowMoSpeedFactor) % 504;
      const roundedPulse = Math.floor(currentPulse);
      pulseStep504Ref.current = roundedPulse;

      const totalKfs = exoKeyframes.length;
      const normT = (currentPulse / 504) * totalKfs;
      const idxA = Math.floor(normT) % totalKfs;
      const idxB = (idxA + 1) % totalKfs;
      const localAlpha = normT - Math.floor(normT);
      // Interpolación Cúbica Hermite (Cero sacudidas en cámara ultra-lenta)
      const smoothAlpha =
        localAlpha * localAlpha * (3.0 - 2.0 * localAlpha);

      const kfA = exoKeyframes[idxA];
      const kfB = exoKeyframes[idxB];

      applyInterpolatedKeyframePair(kfA, kfB, smoothAlpha);

      // Marcar render necesario sin disparar re-renders globales de React (0 ms bloqueo de hilo principal)
      needsRenderRef.current = true;
      if (now - lastUiSync > 500) {
        lastUiSync = now;
        setPulseStep504(roundedPulse);
      }

      raf = requestAnimationFrame(stepLoop);
    };

    raf = requestAnimationFrame(stepLoop);
    return () => {
      cancelAnimationFrame(raf);
      setExoNodes(exoNodesRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlayingSlowMo, slowMoSpeedFactor, exoKeyframes, applyInterpolatedKeyframePair]);

  // ─── INICIALIZAR ESCENA THREE.JS ───────────────────────────────────────────
  useEffect(() => {
    const container = mountContainerRef.current;
    if (!container) return;

    const width = container.clientWidth || 900;
    const height = container.clientHeight || 600;

    // Detectar Software WebGL para ajustar pixelRatio y evitar bloqueos
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040812);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0.35, 0.25, 3.35);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    controls.addEventListener('change', () => {
      needsRenderRef.current = true;
    });
    controlsRef.current = controls;

    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.35);
    dirLight.position.set(2.5, 3.5, 4.0);
    scene.add(dirLight);

    const floorGrid = new THREE.GridHelper(4.2, 18, 0x0ea5e9, 0x0f172a);
    floorGrid.position.y = -1.35;
    scene.add(floorGrid);

    const holoGroup = new THREE.Group();
    scene.add(holoGroup);
    hologramGroupRef.current = holoGroup;

    const exoGroup = new THREE.Group();
    scene.add(exoGroup);
    exoSkeletonGroupRef.current = exoGroup;

    const forgeGroup = new THREE.Group();
    scene.add(forgeGroup);
    forgeMoldGroupRef.current = forgeGroup;

    const orbsGroup = new THREE.Group();
    scene.add(orbsGroup);
    memoryOrbsGroupRef.current = orbsGroup;

    // Cursor 3D para visualizar el radio del pincel al Mover, Martillar o Borrar píxeles
    const ringGeo = new THREE.RingGeometry(0.85, 1.0, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
      depthTest: false,
    });
    const cursorRing = new THREE.Mesh(ringGeo, ringMat);
    cursorRing.visible = false;
    cursorRing.renderOrder = 99;
    scene.add(cursorRing);
    brushCursorMeshRef.current = cursorRing;

    let rafId = 0;
    const tStart = performance.now();
    const dummyVoxelAnim = new THREE.Object3D();
    let wasMemoryEffectsPlaying = false;
    let fpsFrames = 0;
    let fpsLastCheck = performance.now();
    let lastReportedFps = 60;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const nowPerf = performance.now();
      fpsFrames++;
      if (nowPerf - fpsLastCheck >= 500) {
        const measured = Math.min(
          60,
          Math.max(1, Math.round((fpsFrames * 1000) / (nowPerf - fpsLastCheck)))
        );
        fpsFrames = 0;
        fpsLastCheck = nowPerf;
        if (measured !== lastReportedFps) {
          lastReportedFps = measured;
          // Actualización directa en DOM O(1) sin disparar re-renders del componente React de 13,000 líneas
          if (fpsBadgeDomRef.current) {
            fpsBadgeDomRef.current.textContent = `⚡ ${measured} FPS`;
            fpsBadgeDomRef.current.className =
              measured >= 45
                ? 'px-1.5 py-0.2 rounded font-bold bg-emerald-950 text-emerald-300 border border-emerald-500/50'
                : measured >= 25
                ? 'px-1.5 py-0.2 rounded font-bold bg-amber-950 text-amber-300 border border-amber-500/50'
                : 'px-1.5 py-0.2 rounded font-bold bg-rose-950 text-rose-300 border border-rose-500/50';
          }
        }
      }

      if (controlsRef.current) {
        controlsRef.current.autoRotate = autoRotateRef.current;
        if (autoRotateRef.current) {
          controlsRef.current.update();
          needsRenderRef.current = true;
        }
      }

      // Compuerta Simbiótica de 9° Bit: Si todas las células de animación están en reposo [9°:0]
      // y no hubo interacción de cámara ni de herramienta, el motor no consume GPU en este ciclo.
      const hasActiveMotionCell =
        isMemoryEffectsPlayingRef.current ||
        isPlayingCycleRef.current ||
        isPotterWheelRotatingRef.current ||
        autoRotateRef.current ||
        isPlayingSlowMoRef.current ||
        wasMemoryEffectsPlaying;

      if (!hasActiveMotionCell && !needsRenderRef.current) {
        return;
      }
      needsRenderRef.current = false;

      const t = (nowPerf - tStart) * 0.001;

      if (isMemoryEffectsPlayingRef.current || isPlayingCycleRef.current) {
        shaderMaterialsRef.current.forEach((mat) => {
          mat.uniforms.uTime.value = t;
        });
      }

      // Animación suave de los Nodos de Fase 3D en el lienzo
      if (memoryOrbsGroupRef.current && memoryOrbsGroupRef.current.children.length > 0) {
        memoryOrbsGroupRef.current.children.forEach((orbObj, idx) => {
          orbObj.rotation.y = t * 0.9 + idx * 1.1;
          orbObj.rotation.z = Math.sin(t * 1.8 + idx) * 0.25;
        });
      }

      // Si se acaba de pausar isMemoryEffectsPlaying, desactivamos uniforms O(1) y restauramos geometría si estuvo en modo CPU
      if (wasMemoryEffectsPlaying && !isMemoryEffectsPlayingRef.current) {
        wasMemoryEffectsPlaying = false;
        Object.values(layerRuntimeMapRef.current).forEach((runtime) => {
          runtime.layerShaderMaterials.forEach((mat) => {
            if (mat.uniforms.uEffectType) {
              mat.uniforms.uEffectType.value = 0;
            }
          });
          if (runtime.cpuMemoryDisplaced) {
            runtime.cpuMemoryDisplaced = false;
            const posAttr = runtime.geometry.getAttribute(
              'position'
            ) as THREE.BufferAttribute;
            const posArr = posAttr.array as Float32Array;
            const base = runtime.exoDeformedPositions;
            posArr.set(base);
            posAttr.needsUpdate = true;

            const instMesh = runtime.instancedVoxelMesh;
            if (instMesh) {
              const count = posAttr.count;
              const vScales = runtime.voxelScales;
              for (let i = 0; i < count; i++) {
                const i3 = i * 3;
                dummyVoxelAnim.position.set(base[i3], base[i3 + 1], base[i3 + 2]);
                dummyVoxelAnim.scale.setScalar(vScales[i] || 1.0);
                dummyVoxelAnim.updateMatrix();
                instMesh.setMatrixAt(i, dummyVoxelAnim.matrix);
              }
              instMesh.instanceMatrix.needsUpdate = true;
            }
          }
        });
      }

      // ─── MOTOR MATEMÁTICO O(1) DE NODOS DE FASE & EFECTOS INDEPENDIENTES POR CAPA ───
      if (isMemoryEffectsPlayingRef.current) {
        wasMemoryEffectsPlaying = true;
        const totalKfs = Math.max(1, exoKeyframesCountRef.current);
        const currentKfIdx =
          Math.floor((pulseStep504Ref.current / 504) * totalKfs) % totalKfs;
        const isGlslPureMode =
          pixelStyleRef.current === 'glsl_crisp_pixel' ||
          pixelStyleRef.current === 'polygonal_holo_mesh';

        for (let lIdx = 0; lIdx < layersRef.current.length; lIdx++) {
          const layer = layersRef.current[lIdx];
          const runtime = layerRuntimeMapRef.current[layer.id];
          if (!runtime) continue;

          if (!layer.visible) continue;
          const arch = layer.effectArchetype || 'none';
          const trigFrame = layer.effectTriggerFrame ?? -1;
          const effectTypeInt =
            trigFrame >= 0 && trigFrame !== currentKfIdx
              ? 0
              : getMemoryEffectTypeInt(arch);

          if (effectTypeInt === 0) {
            runtime.layerShaderMaterials.forEach((mat) => {
              if (mat.uniforms.uEffectType) mat.uniforms.uEffectType.value = 0;
            });
            continue;
          }

          const ox = layer.effectPosX ?? 0;
          const oy = layer.effectPosY ?? 0;
          const oz = layer.effectPosZ ?? 0;
          const sc = Math.max(0.15, layer.effectScale ?? 1.0);
          const spd = layer.effectSpeed ?? 1.0;
          const intens = layer.effectIntensity ?? 1.0;

          const rxRad = ((layer.effectRotX ?? 0) * Math.PI) / 180;
          const ryRad = ((layer.effectRotY ?? 0) * Math.PI) / 180;
          const rzRad = ((layer.effectRotZ ?? 0) * Math.PI) / 180;
          const cx = Math.cos(rxRad),
            sx = Math.sin(rxRad);
          const cy = Math.cos(ryRad),
            sy = Math.sin(ryRad);
          const cz = Math.cos(rzRad),
            sz = Math.sin(rzRad);

          const phase = t * spd * 3.4;
          const s1 = Math.max(0, Math.sin(phase));
          const s2 = Math.max(0, Math.sin(phase - 0.82));
          const lub = s1 * s1 * s1 * s1;
          const dub = 0.65 * (s2 * s2 * s2 * s2 * s2 * s2);
          const heartBeatAmp = (lub + dub) * 0.421875 * intens; // (3/4)^3 = 27/64 = 0.421875
          const cradleSwayY = Math.sin(t * spd * 1.25) * 0.028 * intens;

          const burstCycle = 0.5 - 0.5 * Math.cos(t * spd * 1.75);
          const burstFactor = Math.pow(burstCycle, 1.8) * intens;

          // Matriz de rotación 3x3 (column-major en GLSL / set en row-major en THREE.Matrix3)
          const m00 = cy * cz;
          const m01 = cz * sx * sy - cx * sz;
          const m02 = cx * cz * sy + sx * sz;
          const m10 = cy * sz;
          const m11 = cx * cz + sx * sy * sz;
          const m12 = cx * sy * sz - cz * sx;
          const m20 = -sy;
          const m21 = cy * sx;
          const m22 = cx * cy;

          if (isGlslPureMode) {
            // CAMINO RÁPIDO O(1) EN GPU: 0 iteraciones de vértices en CPU y 0 transferencias de búfer PCIe
            if (runtime.cpuMemoryDisplaced) {
              runtime.cpuMemoryDisplaced = false;
              const posAttr = runtime.geometry.getAttribute(
                'position'
              ) as THREE.BufferAttribute;
              (posAttr.array as Float32Array).set(runtime.exoDeformedPositions);
              posAttr.needsUpdate = true;
            }
            for (let mIdx = 0; mIdx < runtime.layerShaderMaterials.length; mIdx++) {
              const u = runtime.layerShaderMaterials[mIdx].uniforms;
              u.uEffectType.value = effectTypeInt;
              u.uEffectOrigin.value.set(ox, oy, oz);
              u.uEffectScale.value = sc;
              u.uEffectSpeed.value = spd;
              u.uEffectIntensity.value = intens;
              u.uEffectRotMat.value.set(m00, m01, m02, m10, m11, m12, m20, m21, m22);
              u.uHeartBeatAmp.value = heartBeatAmp;
              u.uCradleSwayY.value = cradleSwayY;
              u.uBurstFactor.value = burstFactor;
            }
            continue;
          }

          // Modo Polígonos 3D o Micro-Vóxel Cúbico: desactivar desplazamiento doble en shader y usar LUT_504 en RAM
          for (let mIdx = 0; mIdx < runtime.layerShaderMaterials.length; mIdx++) {
            runtime.layerShaderMaterials[mIdx].uniforms.uEffectType.value = 0;
          }
          runtime.cpuMemoryDisplaced = true;

          const posAttr = runtime.geometry.getAttribute(
            'position'
          ) as THREE.BufferAttribute;
          const posArr = posAttr.array as Float32Array;
          const base = runtime.exoDeformedPositions;
          const count = posAttr.count;
          const instMesh = runtime.instancedVoxelMesh;
          const vScales = runtime.voxelScales;
          const invSc = 1.0 / sc;
          const invScSq = invSc * invSc;
          const radToLut504 = 504.0 / (Math.PI * 2.0);

          for (let i = 0; i < count; i++) {
            const i3 = i * 3;
            const bx = base[i3];
            const by = base[i3 + 1];
            const bz = base[i3 + 2];

            const relX = bx - ox;
            const relY = by - oy;
            const relZ = bz - oz;
            const dSq = (relX * relX + relY * relY) * invScSq;

            let dx = 0;
            let dy = 0;
            let dz = 0;

            if (effectTypeInt === 1) {
              const expIdx = Math.min(511, (dSq * 64.0) | 0);
              const env = LUT_EXP_GAUSS_512[expIdx];
              const localPulse = heartBeatAmp * env;
              const dApprox = Math.sqrt(dSq);
              const lutIdx = (((dApprox * 2.8 - t * spd * 2.2) * radToLut504) % 504 + 504) | 0;
              dx = relX * localPulse * 0.24;
              dy = relY * localPulse * 0.24 + cradleSwayY * env;
              dz =
                localPulse * 0.38 +
                LUT_504_COS[lutIdx % 504] * 0.026 * intens * env;
            } else {
              const d = Math.sqrt(dSq);
              if (effectTypeInt === 2) {
                const lutIdx = (((t * spd * 1.65 - d * 1.35) * radToLut504) % 504 + 504) | 0;
                const breathWave = LUT_504_SIN[lutIdx % 504] * 0.5625 * intens;
                const shellWeight = Math.min(1.25, 0.35 + d * 0.65);
                dx = relX * breathWave * 0.13 * shellWeight;
                dy = relY * breathWave * 0.13 * shellWeight;
                dz = breathWave * 0.24 * shellWeight;
              } else if (effectTypeInt === 3) {
                const lutIdx = (((d * 7.2 - t * spd * 4.6) * radToLut504) % 504 + 504) | 0;
                const decIdx = Math.min(511, (d * 64.0) | 0);
                const wave =
                  LUT_504_SIN[lutIdx % 504] *
                  LUT_EXP_DECAY_512[decIdx] *
                  0.421875 *
                  intens;
                dx = relX * wave * 0.18;
                dy = relY * wave * 0.18;
                dz = wave * 0.34;
              } else if (effectTypeInt === 4) {
                const lutIdx = (i * 193) % 504;
                dx =
                  (relX * 1.35 + LUT_504_COS[lutIdx] * 0.28 * sc) * burstFactor;
                dy =
                  (relY * 1.35 + LUT_504_SIN[lutIdx] * 0.28 * sc) * burstFactor;
                dz =
                  (relZ * 1.65 + LUT_504_SIN[(i * 31) % 504] * 0.45 * sc) * burstFactor;
              } else if (effectTypeInt === 5) {
                const swirl =
                  (1.0 / (0.38 + d)) * Math.sin(t * spd * 2.1) * 0.65 * intens;
                const ca = Math.cos(swirl);
                const sa = Math.sin(swirl);
                dx = relX * ca - relY * sa - relX;
                dy = relX * sa + relY * ca - relY;
                dz = Math.sin(d * 5.0 - t * spd * 3.2) * 0.18 * intens;
              } else if (effectTypeInt === 6) {
                const lutIdx = (((d * 10.5 - t * spd * 5.2) * radToLut504) % 504 + 504) | 0;
                const decIdx = Math.min(511, (d * 64.0) | 0);
                const rip =
                  LUT_504_SIN[lutIdx % 504] *
                  LUT_EXP_DECAY_512[decIdx] *
                  0.28 *
                  intens;
                const invD = 1.0 / (d + 0.12);
                dx = relX * invD * rip * 0.18;
                dy = relY * invD * rip * 0.18;
                dz = rip * 0.46;
              } else if (effectTypeInt === 7) {
                const stratum = Math.floor(Math.abs(bz + 0.6) * 6.0) % 8;
                const lev =
                  Math.sin(t * spd * 2.4 + stratum * 0.785398) * 0.16 * intens;
                dx = Math.cos(t * spd * 1.3 + by * 2.2) * 0.028 * intens;
                dy = lev * 0.45;
                dz = lev * 0.85;
              }
            }

            const fx = bx + (m00 * dx + m01 * dy + m02 * dz);
            const fy = by + (m10 * dx + m11 * dy + m12 * dz);
            const fz = bz + (m20 * dx + m21 * dy + m22 * dz);

            posArr[i3] = fx;
            posArr[i3 + 1] = fy;
            posArr[i3 + 2] = fz;
            if (instMesh) {
              dummyVoxelAnim.position.set(fx, fy, fz);
              dummyVoxelAnim.scale.setScalar(vScales[i] || 1.0);
              dummyVoxelAnim.updateMatrix();
              instMesh.setMatrixAt(i, dummyVoxelAnim.matrix);
            }
          }

          posAttr.needsUpdate = true;
          if (instMesh) {
            instMesh.instanceMatrix.needsUpdate = true;
          }
        }
      }

      // Rotación Axial Norte-Sur: gira los grupos sincronizados y se detiene en el acto cuando se desactiva
      if (isPotterWheelRotatingRef.current) {
        if (hologramGroupRef.current) {
          hologramGroupRef.current.rotation.y += 0.016;
        }
        if (exoSkeletonGroupRef.current && hologramGroupRef.current) {
          exoSkeletonGroupRef.current.rotation.y = hologramGroupRef.current.rotation.y;
        }
        if (forgeMoldGroupRef.current && hologramGroupRef.current) {
          forgeMoldGroupRef.current.rotation.y = hologramGroupRef.current.rotation.y;
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!mountContainerRef.current || !rendererRef.current || !cameraRef.current)
        return;
      const nw = mountContainerRef.current.clientWidth;
      const nh = mountContainerRef.current.clientHeight;
      if (nw <= 0 || nh <= 0) return;
      cameraRef.current.aspect = nw / nh;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(nw, nh);
      needsRenderRef.current = true;
    };

    // Atajos de Teclado estilo App de Diseño (Photoshop / Blender / Figma):
    // - Tecla Espacio: Activar / Pausar giro continuo sobre eje Norte-Sur
    // - Tecla Tab o M: Mostrar / Ocultar menús de diseño (Lienzo limpio vs Modo trabajo)
    const handleKeyDownGlobal = (ev: KeyboardEvent) => {
      const isInput =
        ev.target instanceof HTMLInputElement ||
        ev.target instanceof HTMLTextAreaElement ||
        ev.target instanceof HTMLSelectElement;

      if (isInput) return;

      if (ev.code === 'Space') {
        ev.preventDefault();
        setIsPotterWheelRotating((prev) => {
          const next = !prev;
          isPotterWheelRotatingRef.current = next;
          showToast(
            next
              ? '🔄 Rotación Axial Norte-Sur ACTIVA. Pulsa Espacio o Pausa General para detener.'
              : '⏸ Rotación Axial Norte-Sur DETENIDA.'
          );
          return next;
        });
      } else if (ev.code === 'Tab' || ev.key === 'm' || ev.key === 'M') {
        ev.preventDefault();
        setIsWorkMenuHidden((prev) => {
          const next = !prev;
          showToast(
            next
              ? '🎥 Menús Ocultos (Modo Lienzo Limpio para Grabación de Video).'
              : '🎨 Menús de Diseño Visibles (Modo App de Trabajo).'
          );
          setTimeout(() => window.dispatchEvent(new Event('resize')), 80);
          return next;
        });
      } else if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'z' || ev.key === 'Z')) {
        ev.preventDefault();
        if (ev.shiftKey) {
          if (handleRedoRef.current) handleRedoRef.current();
        } else {
          if (handleUndoRef.current) handleUndoRef.current();
        }
      } else if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'y' || ev.key === 'Y')) {
        ev.preventDefault();
        if (handleRedoRef.current) handleRedoRef.current();
      }
    };

    let containerResizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && mountContainerRef.current) {
      containerResizeObserver = new ResizeObserver(() => {
        handleResize();
      });
      containerResizeObserver.observe(mountContainerRef.current);
    }
    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeyDownGlobal);
    return () => {
      cancelAnimationFrame(rafId);
      if (containerResizeObserver) containerResizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDownGlobal);
      ringGeo.dispose();
      ringMat.dispose();
      shaderMaterialsRef.current.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, []);

  // Reconstruir Esferas de Recuerdo 3D ("Intensamente") visibles en el lienzo cuando están activas
  useEffect(() => {
    const orbsGroup = memoryOrbsGroupRef.current;
    if (!orbsGroup) return;

    while (orbsGroup.children.length > 0) {
      const ch = orbsGroup.children[0] as THREE.Group;
      ch.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material.dispose();
        }
      });
      orbsGroup.remove(ch);
    }

    if (!showMemoryOrbsIn3D) return;

    layers.forEach((layer) => {
      if (!layer.visible) return;
      const arch = layer.effectArchetype || 'none';
      if (arch === 'none') return;

      const matchedOrb =
        savedMemoryOrbs.find((o) => o.id === layer.effectOrbId) ||
        BUILTIN_MEMORY_SPHERE_ORBS.find((o) => o.archetype === arch);
      const colorHex = matchedOrb?.orbColorHex || '#f43f5e';
      const isAct = layer.id === activeLayerId;

      const orbHolder = new THREE.Group();
      orbHolder.position.set(
        layer.posX + (layer.effectPosX ?? 0),
        layer.posY + (layer.effectPosY ?? 0),
        layer.posZ + (layer.effectPosZ ?? 0) + 0.22
      );
      orbHolder.rotation.set(
        ((layer.effectRotX ?? 0) * Math.PI) / 180,
        ((layer.effectRotY ?? 0) * Math.PI) / 180,
        ((layer.effectRotZ ?? 0) * Math.PI) / 180
      );

      const orbRadius = Math.max(0.08, 0.16 * (layer.effectScale ?? 1.0));
      const sphereGeo = new THREE.SphereGeometry(orbRadius, 20, 16);
      const sphereMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: isAct ? 0.42 : 0.22,
        wireframe: false,
        depthWrite: false,
      });
      orbHolder.add(new THREE.Mesh(sphereGeo, sphereMat));

      const wireGeo = new THREE.RingGeometry(orbRadius * 1.15, orbRadius * 1.25, 28);
      const wireMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: isAct ? 0.85 : 0.45,
        depthWrite: false,
      });
      orbHolder.add(new THREE.Mesh(wireGeo, wireMat));

      orbsGroup.add(orbHolder);
    });
  }, [layers, activeLayerId, showMemoryOrbsIn3D, savedMemoryOrbs]);

  // Configuración de OrbitControls: Click derecho SIEMPRE órbita la cámara sin estorbar las herramientas
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.enabled = true; // Siempre habilitado
      controlsRef.current.mouseButtons = {
        LEFT: activeTool === 'orbit' ? THREE.MOUSE.ROTATE : (-1 as any),
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE, // Click derecho SIEMPRE rota/órbita la cámara
      };
    }
    if (activeTool !== 'exo_connect') {
      setPendingConnectOriginId(null);
    }
    if (brushCursorMeshRef.current) {
      const showBrush =
        activeTool === 'blacksmith_hammer' ||
        activeTool === 'synaptic_pen' ||
        activeTool === 'shape_stamp' ||
        activeTool === 'eyedropper_3d' ||
        activeTool === 'voxel_scale_up' ||
        activeTool === 'voxel_scale_down' ||
        activeTool === 'move_xy' ||
        activeTool === 'move_z' ||
        activeTool === 'erase' ||
        activeTool === 'restore';
      brushCursorMeshRef.current.visible = showBrush;
      const cursorRadius =
        activeTool === 'blacksmith_hammer'
          ? hammerDragRadius
          : activeTool === 'synaptic_pen'
          ? Math.max(0.04, synapticTipCells * (2.4 / resolution) * 1.15)
          : activeTool === 'shape_stamp'
          ? Math.max(0.06, shapeStampSize * 0.25)
          : activeTool === 'eyedropper_3d'
          ? 0.06
          : brushRadius;
      brushCursorMeshRef.current.scale.setScalar(cursorRadius);
      const mat = brushCursorMeshRef.current
        .material as THREE.MeshBasicMaterial;
      mat.color.setHex(
        activeTool === 'blacksmith_hammer'
          ? 0xf97316
          : activeTool === 'erase'
          ? 0xf43f5e
          : activeTool === 'restore'
          ? 0x10b981
          : activeTool === 'synaptic_pen'
          ? 0x22d3ee
          : activeTool === 'shape_stamp'
          ? 0xfbbf24
          : activeTool === 'eyedropper_3d'
          ? 0xfacc15
          : activeTool === 'voxel_scale_up' || activeTool === 'voxel_scale_down'
          ? 0xa855f7
          : 0x38bdf8
      );
    }
  }, [activeTool, brushRadius, hammerDragRadius, synapticTipCells, resolution]);

  // Función pura para verificar si candidateDescendantId desciende de targetAncestorId (evita ciclos A <-> B)
  const isNodeDescendantOf = useCallback(
    (
      nodes: ExoBoneNode[],
      candidateDescendantId: string,
      targetAncestorId: string
    ): boolean => {
      const map: Record<string, ExoBoneNode> = {};
      nodes.forEach((n) => {
        map[n.id] = n;
      });
      const visited = new Set<string>();
      let cur = map[candidateDescendantId];
      while (cur && cur.parentId) {
        if (cur.parentId === targetAncestorId) return true;
        if (visited.has(cur.parentId)) break;
        visited.add(cur.parentId);
        cur = map[cur.parentId];
      }
      return false;
    },
    []
  );

  // Conectar explícitamente Selección A (Padre / Origen) con Selección B (Hijo / Destino)
  const handleConnectSelectedNodesAB = useCallback(
    (idA: string, idB: string) => {
      if (!idA || !idB) return;
      if (idA === idB) {
        showToast('Selecciona dos nodos distintos para conectar A → B.');
        return;
      }
      const current = exoNodesRef.current;
      const nodeA = current.find((n) => n.id === idA);
      const nodeB = current.find((n) => n.id === idB);
      if (!nodeA || !nodeB) return;

      pushUndoSnapshot(`Conectar ${nodeA.name} → ${nodeB.name}`);
      const createsCycle = isNodeDescendantOf(current, idA, idB);

      const updated = current.map((n) => {
        if (n.id === idB) {
          return { ...n, parentId: idA };
        }
        // Si A descendía de B, liberamos A para impedir un ciclo cerrado
        if (createsCycle && n.id === idA && n.parentId === idB) {
          return { ...n, parentId: nodeB.parentId };
        }
        return n;
      });

      exoNodesRef.current = updated;
      setExoNodes(updated);
      setSelectedBoneId(idB);
      setConnectNodeAId(idA);
      setConnectNodeBId(idB);
      showToast(
        `Conectado por selección: "${nodeA.name}" (A) → "${nodeB.name}" (B).`
      );
    },
    [isNodeDescendantOf, pushUndoSnapshot]
  );

  // Desconectar vínculo padre del nodo indicado
  const handleDisconnectBone = useCallback(
    (boneId: string) => {
      const target = exoNodesRef.current.find((b) => b.id === boneId);
      if (!target || !target.parentId) {
        showToast('Este nodo ya es independiente (sin nodo padre).');
        return;
      }
      pushUndoSnapshot(`Desconectar ${target.name}`);
      const updated = exoNodesRef.current.map((b) =>
        b.id === boneId ? { ...b, parentId: null } : b
      );
      exoNodesRef.current = updated;
      setExoNodes(updated);
      showToast(`Vínculo desconectado en "${target.name}".`);
    },
    [pushUndoSnapshot]
  );

  // Eliminar un nodo del Exoesqueleto
  const handleDeleteBone = useCallback(
    (boneId: string) => {
      const current = exoNodesRef.current;
      const target = current.find((b) => b.id === boneId);
      if (!target) return;
      pushUndoSnapshot(`Eliminar ${target.name}`);
      const remaining = current
        .filter((b) => b.id !== boneId)
        .map((b) =>
          b.parentId === boneId ? { ...b, parentId: target.parentId } : b
        );
      exoNodesRef.current = remaining;
      setExoNodes(remaining);
      if (remaining[0]) {
        setSelectedBoneId(remaining[0].id);
        setConnectNodeAId(remaining[0].id);
        setConnectNodeBId(remaining[1]?.id || remaining[0].id);
      } else {
        setSelectedBoneId('');
      }
      showToast(`Nodo "${target.name}" eliminado.`);
    },
    [pushUndoSnapshot]
  );

  // Vaciar todos los nodos para construir un Exoesqueleto desde cero por selección
  const handleClearAllBones = useCallback(() => {
    pushUndoSnapshot('Vaciar Exoesqueleto');
    setIsPlayingSlowMo(false);
    exoNodesRef.current = [];
    setExoNodes([]);
    setSelectedBoneId('');
    setPendingConnectOriginId(null);
    setExoVisibleSuit(true);
    setExoEnabled(true);
    setActiveTool('exo_add');
    showToast(
      'Exoesqueleto limpio. Haz clic sobre el holograma para colocar el Nodo 1, luego el Nodo 2 (se conectarán en cadena).'
    );
  }, [pushUndoSnapshot]);

  // ─── INTERACCIÓN 3D: LÁPIZ SINÁPTICO O(1), GOTERO 3D, EXOESQUELETO Y PÍXELES ─
  useEffect(() => {
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    if (!renderer || !camera) return;

    const domElem = renderer.domElement;
    const raycaster = new THREE.Raycaster();
    raycaster.params.Points = { threshold: brushRadius };
    const mouse = new THREE.Vector2();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const intersectPt = new THREE.Vector3();
    const prevDragPt = new THREE.Vector3();

    let isDragging = false;
    let draggingBoneId: string | null = null;
    let draggingChainIds = new Set<string>();
    let affectedVertices: number[] = [];
    let needsRebuildAfterErase = false;
    let lastTelemetrySync = 0;
    let lastCoordsSync = 0;

    const updateMouseNDC = (ev: PointerEvent) => {
      const rect = domElem.getBoundingClientRect();
      mouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const findClosestBoneAtRay = (): {
      bone: ExoBoneNode | null;
      clickWorld: THREE.Vector3;
    } => {
      const planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
      const clickWorld = new THREE.Vector3();
      raycaster.ray.intersectPlane(planeZ, clickWorld);

      let bestBone: ExoBoneNode | null = null;
      let minDistance = 0.30;
      exoNodesRef.current.forEach((b) => {
        const bx = b.restX + b.dx;
        const by = b.restY + b.dy;
        const dist = Math.hypot(clickWorld.x - bx, clickWorld.y - by);
        if (dist < minDistance) {
          minDistance = dist;
          bestBone = b;
        }
      });
      return { bone: bestBone, clickWorld };
    };

    // ─── EJECUCIÓN DEL LÁPIZ SINÁPTICO O(1) (REFLEJO NERVIOSO EN 2 OPERACIONES MATRICIALES) ───
    const applySynapticPenStrokeO1 = (ev: PointerEvent) => {
      const runtime = layerRuntimeMapRef.current[activeLayerId];
      if (!runtime) return;

      const t0 = performance.now();
      raycaster.setFromCamera(mouse, camera);

      const sample = synapticSampleRef.current;
      // Presión física real del lápiz digital (0.0 .. 1.0) o 0.65 con mouse
      const rawPressure =
        ev.pointerType === 'pen'
          ? ev.pressure > 0
            ? ev.pressure
            : 0.5
          : ev.pressure > 0 && ev.pressure !== 0.5
          ? ev.pressure
          : 0.65;

      // Perspectiva Bifronte (Cara Frontal F +Z vs Cara Posterior B -Z)
      const isBackPerspective = drawPerspectiveFaceRef.current === 'back_B';
      const perspectiveSign = isBackPerspective ? -1 : 1;
      const effectiveSampleZ = Number((sample.z * perspectiveSign).toFixed(3));

      const isWallActive = drawingWallEnabledRef.current;
      const wallOrientation = drawingWallOrientationRef.current;
      const wallOffset = drawingWallOffsetRef.current;
      const wallRotDeg = drawingWallRotationDegRef.current;
      const wallN = Math.max(8, Math.min(64, drawingWallGridSizeRef.current));
      const span = 2.4;
      const w = resolution;
      const h = resolution;

      const invLayerMat = new THREE.Matrix4()
        .copy(runtime.layerGroup.matrixWorld)
        .invert();

      let updatedExisting = false;
      let updatedSynapticAir = false;

      const editBuf = getOrCreateEditBuffer(activeLayerId, resolution);
      const tipSpan = Math.max(0, synapticTipCellsRef.current - 1);
      const depthGain = synapticDepthGainRef.current;

      const rNorm = sample.r / 255.0;
      const gNorm = sample.g / 255.0;
      const bNorm = sample.b / 255.0;

      const posAttr = runtime.geometry.getAttribute(
        'position'
      ) as THREE.BufferAttribute;
      const colAttr = runtime.geometry.getAttribute(
        'aColor'
      ) as THREE.BufferAttribute;
      const colorStdAttr = runtime.geometry.getAttribute(
        'color'
      ) as THREE.BufferAttribute | undefined;
      const scaleAttr = runtime.geometry.getAttribute(
        'aVoxelScale'
      ) as THREE.BufferAttribute | undefined;

      const synPosAttr = runtime.synapticGridGeometry.getAttribute(
        'position'
      ) as THREE.BufferAttribute;
      const synColAttr = runtime.synapticGridGeometry.getAttribute(
        'aColor'
      ) as THREE.BufferAttribute;
      const synBaseZAttr = runtime.synapticGridGeometry.getAttribute(
        'aBaseZ'
      ) as THREE.BufferAttribute;
      const synScaleAttr = runtime.synapticGridGeometry.getAttribute(
        'aVoxelScale'
      ) as THREE.BufferAttribute;

      if (isWallActive) {
        // ─── MODO MURALLA VOLUMÉTRICA DE VÓXELES 6-DOF (POS X/Y/Z + GIRO Y/X/Z LIBRE) ───
        const rx = (drawingWallPitchDegRef.current * Math.PI) / 180;
        const ry = (drawingWallRotationDegRef.current * Math.PI) / 180;
        const rz = (drawingWallRollDegRef.current * Math.PI) / 180;
        const wallEuler = new THREE.Euler(rx, ry, rz, 'YXZ');
        const wallQuat = new THREE.Quaternion().setFromEuler(wallEuler);
        const wallCenter = new THREE.Vector3(
          drawingWallPosXRef.current,
          drawingWallPosYRef.current,
          wallOffset
        );
        const wallMatrixWorld = new THREE.Matrix4().compose(
          wallCenter,
          wallQuat,
          new THREE.Vector3(1, 1, 1)
        );
        const invWallMatrixWorld = wallMatrixWorld.clone().invert();

        // Transformar el rayo de la cámara al espacio local 2D de la grilla rotada/desplazada
        const wallLocalRay = raycaster.ray
          .clone()
          .applyMatrix4(invWallMatrixWorld);
        const wallLocalPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
        const wallLocalHit = new THREE.Vector3();
        if (!wallLocalRay.intersectPlane(wallLocalPlane, wallLocalHit)) return;

        const hitU = wallLocalHit.x;
        const hitV = wallLocalHit.y;

        // Si el puntero impacta fuera del marco de la muralla ([-1.2, 1.2]), se ignora
        if (Math.abs(hitU) > span * 0.5 || Math.abs(hitV) > span * 0.5) return;

        // Columna y fila discretas en la grilla volumétrica de vóxeles
        const centerCol = Math.floor(((hitU / span) + 0.5) * wallN);
        const centerRow = Math.floor((0.5 - (hitV / span)) * wallN);
        if (
          centerCol < 0 ||
          centerCol >= wallN ||
          centerRow < 0 ||
          centerRow >= wallN
        )
          return;

        // Sub-ranura determinista según profundidad Z y ángulo para que pintar a distintas profundidades no sobrescriba trazos previos
        const subStride = Math.max(1, Math.floor(w / wallN));
        const depthAngleHash =
          subStride > 1
            ? Math.abs(
                Math.round((wallOffset + 1.5) * 20) +
                  Math.round(drawingWallPosXRef.current * 15) +
                  Math.round(drawingWallPosYRef.current * 15) +
                  Math.round(wallRotDeg / 10) +
                  Math.round(drawingWallPitchDegRef.current / 10)
              ) %
              (subStride * subStride)
            : 0;
        const subOffsetX = subStride > 1 ? depthAngleHash % subStride : 0;
        const subOffsetY =
          subStride > 1 ? Math.floor(depthAngleHash / subStride) : 0;

        for (let ky = -tipSpan; ky <= tipSpan; ky++) {
          const cRow = centerRow + ky;
          if (cRow < 0 || cRow >= wallN) continue;
          for (let kx = -tipSpan; kx <= tipSpan; kx++) {
            const cCol = centerCol + kx;
            if (cCol < 0 || cCol >= wallN) continue;
            if (tipSpan > 0 && kx * kx + ky * ky > tipSpan * tipSpan + 1) continue;

            // Coordenada exacta del centro de la celda de vóxel en la muralla local
            const cellU = ((cCol + 0.5) / wallN - 0.5) * span;
            const cellV = (0.5 - (cRow + 0.5) / wallN) * span;

            // Posición 3D mundial exacta aplicando traslación (X, Y, Z) y rotación 3D (Pitch, Yaw, Roll)
            const worldVoxelPos = new THREE.Vector3(
              cellU,
              cellV,
              0
            ).applyMatrix4(wallMatrixWorld);

            // Transformar al espacio local de la capa activa para que encaje 1:1 con la muralla visual
            const localVoxelPos = worldVoxelPos
              .clone()
              .applyMatrix4(invLayerMat);

            // Índice en el búfer sináptico con sub-ranura por profundidad/orientación
            const layerCx = Math.min(
              w - 1,
              Math.max(0, cCol * subStride + subOffsetX)
            );
            const layerCy = Math.min(
              h - 1,
              Math.max(0, cRow * subStride + subOffsetY)
            );
            const idx = layerCy * w + layerCx;

            editBuf.erased[idx] = 0;
            editBuf.customRGB[idx * 4] = sample.r;
            editBuf.customRGB[idx * 4 + 1] = sample.g;
            editBuf.customRGB[idx * 4 + 2] = sample.b;
            editBuf.customRGB[idx * 4 + 3] = 1;
            editBuf.deltaXYZ[idx * 3] =
              localVoxelPos.x - (layerCx / (w - 1) - 0.5) * span;
            editBuf.deltaXYZ[idx * 3 + 1] =
              localVoxelPos.y - (0.5 - layerCy / (h - 1)) * span;
            editBuf.deltaXYZ[idx * 3 + 2] = localVoxelPos.z;
            editBuf.voxelScale[idx] = 1.0;

            // Escritura O(1) en la geometría sináptica visible dentro de la celda de la muralla
            synPosAttr.setXYZ(
              idx,
              localVoxelPos.x,
              localVoxelPos.y,
              localVoxelPos.z
            );
            synColAttr.setXYZ(idx, rNorm, gNorm, bNorm);
            synBaseZAttr.setX(idx, localVoxelPos.z);
            synScaleAttr.setX(idx, 1.0);
            updatedSynapticAir = true;

            // Si la grilla pasa cerca de un píxel existente de la malla 3D, actualizar también su superficie
            const surfCx = Math.round(((localVoxelPos.x / span) + 0.5) * (w - 1));
            const surfCy = Math.round((0.5 - (localVoxelPos.y / span)) * (h - 1));
            if (surfCx >= 0 && surfCx < w && surfCy >= 0 && surfCy < h) {
              const surfIdx = surfCy * w + surfCx;
              const vIdx = runtime.vertexIndexGrid[surfIdx];
              if (
                vIdx >= 0 &&
                Math.abs(posAttr.getZ(vIdx) - localVoxelPos.z) <= 0.24
              ) {
                runtime.restPositions[vIdx * 3] = localVoxelPos.x;
                runtime.restPositions[vIdx * 3 + 1] = localVoxelPos.y;
                runtime.restPositions[vIdx * 3 + 2] = localVoxelPos.z;
                posAttr.setXYZ(
                  vIdx,
                  localVoxelPos.x,
                  localVoxelPos.y,
                  localVoxelPos.z
                );
                colAttr.setXYZ(vIdx, rNorm, gNorm, bNorm);
                if (colorStdAttr) {
                  colorStdAttr.setXYZ(vIdx, rNorm, gNorm, bNorm);
                }
                if (scaleAttr) {
                  scaleAttr.setX(vIdx, 1.0);
                }
                updatedExisting = true;
              }
            }
          }
        }
      } else {
        // ─── MODO ESTÁNDAR LIBRE (PROYECCIÓN Z TRADICIONAL) ───
        const localRay = raycaster.ray.clone().applyMatrix4(invLayerMat);
        const localPlane = new THREE.Plane(
          new THREE.Vector3(0, 0, 1),
          -effectiveSampleZ
        );
        const localHit = new THREE.Vector3();
        if (!localRay.intersectPlane(localPlane, localHit)) return;

        const centerX = Math.round((localHit.x / span + 0.5) * (w - 1));
        const centerY = Math.round((0.5 - localHit.y / span) * (h - 1));
        if (centerX < 0 || centerX >= w || centerY < 0 || centerY >= h) return;

        const targetZ = Number(
          (
            effectiveSampleZ +
            perspectiveSign * (rawPressure - 0.35) * depthGain
          ).toFixed(3)
        );
        const targetScale = Math.max(
          0.25,
          Math.min(4.0, sample.scale * (0.72 + rawPressure * 0.56))
        );

        for (let ky = -tipSpan; ky <= tipSpan; ky++) {
          const cy = centerY + ky;
          if (cy < 0 || cy >= h) continue;
          for (let kx = -tipSpan; kx <= tipSpan; kx++) {
            const cx = centerX + kx;
            if (cx < 0 || cx >= w) continue;
            if (tipSpan > 0 && kx * kx + ky * ky > tipSpan * tipSpan + 1) continue;

            const idx = cy * w + cx;
            const cellBaseX = (cx / (w - 1) - 0.5) * span;
            const cellBaseY = (0.5 - cy / (h - 1)) * span;

            editBuf.erased[idx] = 0;
            editBuf.customRGB[idx * 4] = sample.r;
            editBuf.customRGB[idx * 4 + 1] = sample.g;
            editBuf.customRGB[idx * 4 + 2] = sample.b;
            editBuf.customRGB[idx * 4 + 3] = 1;
            editBuf.deltaXYZ[idx * 3] = 0;
            editBuf.deltaXYZ[idx * 3 + 1] = 0;
            editBuf.deltaXYZ[idx * 3 + 2] = targetZ;
            editBuf.voxelScale[idx] = targetScale;

            const vIdx = runtime.vertexIndexGrid[idx];
            if (vIdx >= 0) {
              runtime.restPositions[vIdx * 3] = cellBaseX;
              runtime.restPositions[vIdx * 3 + 1] = cellBaseY;
              runtime.restPositions[vIdx * 3 + 2] = targetZ;
              posAttr.setXYZ(vIdx, cellBaseX, cellBaseY, targetZ);
              colAttr.setXYZ(vIdx, rNorm, gNorm, bNorm);
              if (colorStdAttr) {
                colorStdAttr.setXYZ(vIdx, rNorm, gNorm, bNorm);
              }
              if (scaleAttr) {
                scaleAttr.setX(vIdx, targetScale);
              }
              updatedExisting = true;
            } else {
              synPosAttr.setXYZ(idx, cellBaseX, cellBaseY, targetZ);
              synColAttr.setXYZ(idx, rNorm, gNorm, bNorm);
              synBaseZAttr.setX(idx, targetZ);
              synScaleAttr.setX(idx, targetScale);
              updatedSynapticAir = true;
            }
          }
        }
      }

      if (updatedExisting) {
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
        if (colorStdAttr) colorStdAttr.needsUpdate = true;
        if (scaleAttr) scaleAttr.needsUpdate = true;
      }
      if (updatedSynapticAir) {
        runtime.synLivePoints.visible = true;
        synPosAttr.needsUpdate = true;
        synColAttr.needsUpdate = true;
        synBaseZAttr.needsUpdate = true;
        synScaleAttr.needsUpdate = true;
      }
      if (updatedExisting || updatedSynapticAir) {
        needsRenderRef.current = true;
      }

      const elapsedUs = Math.max(0.4, (performance.now() - t0) * 1000);
      const now = performance.now();
      if (now - lastTelemetrySync > 80) {
        lastTelemetrySync = now;
        setStylusTelemetry((prev) => ({
          pointerType: ev.pointerType || 'pen',
          pressure: Number(rawPressure.toFixed(2)),
          tiltX: ev.tiltX || 0,
          tiltY: ev.tiltY || 0,
          latencyUs: Number(elapsedUs.toFixed(1)),
          strokesCount: prev.strokesCount + 1,
        }));
      }
    };

    // ─── ESTAMPADOR DE FLECHAS Y FORMAS EXPLICATIVAS 3D SOBRE LA GRILLA 6-DOF ───
    const stampShape3DOnWall = (centerU = 0, centerV = 0) => {
      const runtime = layerRuntimeMapRef.current[activeLayerId];
      if (!runtime) return;

      const shapeLabels: Record<string, string> = {
        arrow_straight: 'Flecha Recta 3D',
        arrow_curved: 'Flecha Curva 3D',
        circle: 'Círculo Explicativo 3D',
        square: 'Cuadrado Explicativo 3D',
      };
      const kind = shapeStampKindRef.current;
      pushUndoSnapshot(`Estampar ${shapeLabels[kind] || 'Forma 3D'}`);
      setIsPlayingSlowMo(false);

      const sample = synapticSampleRef.current;
      const w = resolution;
      const h = resolution;
      const span = 2.4;
      const rx = (drawingWallPitchDegRef.current * Math.PI) / 180;
      const ry = (drawingWallRotationDegRef.current * Math.PI) / 180;
      const rz = (drawingWallRollDegRef.current * Math.PI) / 180;
      const wallQuat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(rx, ry, rz, 'YXZ')
      );
      const wallOffset = drawingWallEnabledRef.current
        ? drawingWallOffsetRef.current
        : sample.z;
      const wallCenter = new THREE.Vector3(
        drawingWallEnabledRef.current ? drawingWallPosXRef.current : 0,
        drawingWallEnabledRef.current ? drawingWallPosYRef.current : 0,
        wallOffset
      );
      const wallMatrixWorld = new THREE.Matrix4().compose(
        wallCenter,
        wallQuat,
        new THREE.Vector3(1, 1, 1)
      );

      runtime.layerGroup.updateMatrixWorld(true);
      const invLayerMat = new THREE.Matrix4()
        .copy(runtime.layerGroup.matrixWorld)
        .invert();

      const editBuf = getOrCreateEditBuffer(activeLayerId, resolution);
      const rNorm = sample.r / 255.0;
      const gNorm = sample.g / 255.0;
      const bNorm = sample.b / 255.0;

      const synPosAttr = runtime.synapticGridGeometry.getAttribute(
        'position'
      ) as THREE.BufferAttribute;
      const synColAttr = runtime.synapticGridGeometry.getAttribute(
        'aColor'
      ) as THREE.BufferAttribute;
      const synBaseZAttr = runtime.synapticGridGeometry.getAttribute(
        'aBaseZ'
      ) as THREE.BufferAttribute;
      const synScaleAttr = runtime.synapticGridGeometry.getAttribute(
        'aVoxelScale'
      ) as THREE.BufferAttribute;

      const shapeN = Math.min(
        w,
        Math.max(40, drawingWallGridSizeRef.current)
      );
      const subStride = Math.max(1, Math.floor(w / shapeN));
      const depthAngleHash =
        subStride > 1
          ? Math.abs(
              Math.round((wallOffset + 1.5) * 20) +
                Math.round(drawingWallPosXRef.current * 15) +
                Math.round(drawingWallPosYRef.current * 15) +
                Math.round(drawingWallRotationDegRef.current / 10) +
                Math.round(drawingWallPitchDegRef.current / 10)
            ) %
            (subStride * subStride)
          : 0;
      const subOffsetX = subStride > 1 ? depthAngleHash % subStride : 0;
      const subOffsetY =
        subStride > 1 ? Math.floor(depthAngleHash / subStride) : 0;

      const L = Math.max(0.14, Math.min(1.05, shapeStampSizeRef.current));
      const angRad = (shapeStampAngleDegRef.current * Math.PI) / 180;
      const cosA = Math.cos(angRad);
      const sinA = Math.sin(angRad);
      const curveSign = shapeStampCurveSignRef.current;
      const thick = Math.max(0, Math.min(2, shapeStampThicknessRef.current));

      const rawPts: Array<{ u: number; v: number }> = [];
      const pushSeg = (
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        steps: number
      ) => {
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          rawPts.push({
            u: x0 + (x1 - x0) * t,
            v: y0 + (y1 - y0) * t,
          });
        }
      };

      if (kind === 'arrow_straight') {
        pushSeg(-L, 0, L, 0, 52);
        const headLen = L * 0.34;
        const headW = L * 0.24;
        pushSeg(L, 0, L - headLen, headW, 24);
        pushSeg(L, 0, L - headLen, -headW, 24);
      } else if (kind === 'arrow_curved') {
        const p0x = -L;
        const p0y = -0.18 * L * curveSign;
        const p1x = 0;
        const p1y = 0.72 * L * curveSign;
        const p2x = L;
        const p2y = -0.18 * L * curveSign;
        const steps = 60;
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const omt = 1 - t;
          rawPts.push({
            u: omt * omt * p0x + 2 * omt * t * p1x + t * t * p2x,
            v: omt * omt * p0y + 2 * omt * t * p1y + t * t * p2y,
          });
        }
        const tx = p2x - p1x;
        const ty = p2y - p1y;
        const tLen = Math.hypot(tx, ty) || 1;
        const ux = tx / tLen;
        const uy = ty / tLen;
        const nx = -uy;
        const ny = ux;
        const headLen = L * 0.34;
        const headW = L * 0.24;
        pushSeg(
          p2x,
          p2y,
          p2x - headLen * ux + headW * nx,
          p2y - headLen * uy + headW * ny,
          24
        );
        pushSeg(
          p2x,
          p2y,
          p2x - headLen * ux - headW * nx,
          p2y - headLen * uy - headW * ny,
          24
        );
      } else if (kind === 'circle') {
        const R = L * 0.78;
        const steps = 80;
        for (let s = 0; s < steps; s++) {
          const a = (s / steps) * Math.PI * 2;
          rawPts.push({ u: Math.cos(a) * R, v: Math.sin(a) * R });
        }
      } else {
        const R = L * 0.76;
        pushSeg(-R, -R, R, -R, 30);
        pushSeg(R, -R, R, R, 30);
        pushSeg(R, R, -R, R, 30);
        pushSeg(-R, R, -R, -R, 30);
      }

      const visited = new Set<number>();
      let stampedCount = 0;

      for (const pt of rawPts) {
        const rotU = centerU + (pt.u * cosA - pt.v * sinA);
        const rotV = centerV + (pt.u * sinA + pt.v * cosA);
        if (Math.abs(rotU) > span * 0.5 || Math.abs(rotV) > span * 0.5) continue;

        const cColBase = Math.floor((rotU / span + 0.5) * shapeN);
        const cRowBase = Math.floor((0.5 - rotV / span) * shapeN);

        for (let ky = -thick; ky <= thick; ky++) {
          const cRow = cRowBase + ky;
          if (cRow < 0 || cRow >= shapeN) continue;
          for (let kx = -thick; kx <= thick; kx++) {
            const cCol = cColBase + kx;
            if (cCol < 0 || cCol >= shapeN) continue;
            if (thick > 0 && kx * kx + ky * ky > thick * thick + 0.5) continue;

            const cellU = ((cCol + 0.5) / shapeN - 0.5) * span;
            const cellV = (0.5 - (cRow + 0.5) / shapeN) * span;
            const worldVoxelPos = new THREE.Vector3(cellU, cellV, 0).applyMatrix4(
              wallMatrixWorld
            );
            const localVoxelPos = worldVoxelPos.clone().applyMatrix4(invLayerMat);

            const layerCx = Math.min(
              w - 1,
              Math.max(0, cCol * subStride + subOffsetX)
            );
            const layerCy = Math.min(
              h - 1,
              Math.max(0, cRow * subStride + subOffsetY)
            );
            const idx = layerCy * w + layerCx;
            if (visited.has(idx)) continue;
            visited.add(idx);

            editBuf.erased[idx] = 0;
            editBuf.customRGB[idx * 4] = sample.r;
            editBuf.customRGB[idx * 4 + 1] = sample.g;
            editBuf.customRGB[idx * 4 + 2] = sample.b;
            editBuf.customRGB[idx * 4 + 3] = 1;
            editBuf.deltaXYZ[idx * 3] =
              localVoxelPos.x - (layerCx / (w - 1) - 0.5) * span;
            editBuf.deltaXYZ[idx * 3 + 1] =
              localVoxelPos.y - (0.5 - layerCy / (h - 1)) * span;
            editBuf.deltaXYZ[idx * 3 + 2] = localVoxelPos.z;
            editBuf.voxelScale[idx] = 1.15;

            synPosAttr.setXYZ(
              idx,
              localVoxelPos.x,
              localVoxelPos.y,
              localVoxelPos.z
            );
            synColAttr.setXYZ(idx, rNorm, gNorm, bNorm);
            synBaseZAttr.setX(idx, localVoxelPos.z);
            synScaleAttr.setX(idx, 1.15);
            stampedCount++;
          }
        }
      }

      if (stampedCount > 0) {
        runtime.synLivePoints.visible = true;
        synPosAttr.needsUpdate = true;
        synColAttr.needsUpdate = true;
        synBaseZAttr.needsUpdate = true;
        synScaleAttr.needsUpdate = true;
        needsRenderRef.current = true;
        showToast(
          `✨ ${shapeLabels[kind] || 'Forma 3D'} estampada (${stampedCount} vóxeles · Ángulo ${shapeStampAngleDegRef.current}°).`
        );
      }
    };
    stampExplanatoryShape3DRef.current = stampShape3DOnWall;

    // ─── EJECUCIÓN DEL MARTILLO DEL HERRERO (CURVATURA CUBO → ESFERA 3D + DESFASE DE ENTORNO) ───
    const applyBlacksmithHammerBlowAtCursor = (isContinuousDrag: boolean) => {
      const runtime = layerRuntimeMapRef.current[activeLayerId];
      if (!runtime) return;

      raycaster.setFromCamera(mouse, camera);
      const localRay = raycaster.ray.clone();
      const invMat = new THREE.Matrix4()
        .copy(runtime.layerGroup.matrixWorld)
        .invert();
      localRay.applyMatrix4(invMat);

      const localPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
      const hitPt = new THREE.Vector3();
      if (!localRay.intersectPlane(localPlane, hitPt)) return;

      const editBuf = getOrCreateEditBuffer(activeLayerId, resolution);
      const posAttr = runtime.geometry.getAttribute(
        'position'
      ) as THREE.BufferAttribute;

      const dragR = Math.max(0.12, hammerDragRadiusRef.current);
      const surroundR = dragR * 2.2; // Entorno que se arrastra en proporción a la zona
      const surroundRSq = surroundR * surroundR;
      const blowMagnitude =
        Math.max(0.08, Math.abs(hammerBlowForceRef.current)) *
        (isContinuousDrag ? 0.38 : 1.0);

      const moldRadius = Math.max(0.2, blacksmithMoldRadiusRef.current);
      const moldApexZ = blacksmithMoldApexZRef.current;
      const moldCenterZ = moldApexZ - moldRadius;
      const moldShape = blacksmithMoldShapeRef.current;
      const span = 2.4;

      // Cada golpe suma +1. El golpe K desplaza el entorno con desfase (K-1)/K
      const currentBlow = hammerBlowCount + 1;
      let changed = false;

      const dummyVoxel = new THREE.Object3D();
      const instMesh = runtime.instancedVoxelMesh;

      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        const vz = posAttr.getZ(i);

        const distX = hitPt.x - vx;
        const distY = hitPt.y - vy;
        const dSq = distX * distX + distY * distY;

        if (dSq <= surroundRSq) {
          const d = Math.sqrt(dSq);
          let weight = 0;

          if (d <= dragR) {
            // Zona directa del golpe: se mueve +1 paso en cada golpe
            const normU = 1.0 - d / dragR;
            weight = normU * normU;
          } else {
            // Zona del entorno (dragR < d <= surroundR):
            // Se arrastra con desfase de 1 golpe (+1 golpe = entorno 0; +2 golpes = entorno 1; K golpes = K-1)
            const lagRatio =
              currentBlow <= 1 ? 0 : (currentBlow - 1) / currentBlow;
            if (lagRatio <= 0) continue;
            const normSurround = 1.0 - (d - dragR) / (surroundR - dragR);
            weight = normSurround * lagRatio * 0.72;
          }

          if (weight <= 0.001) continue;

          // Obtener coordenadas base de la celda en el Cubo [-1.20, +1.20]²
          const cellIdx = runtime.gridIndices[i];
          const cellX = cellIdx % resolution;
          const cellY = Math.floor(cellIdx / resolution);
          const baseGridX = (cellX / (resolution - 1) - 0.5) * span;
          const baseGridY = (0.5 - cellY / (resolution - 1)) * span;

          // Evaluar el punto exacto en la superficie 3D del Cubo Esferizado (Esfera, Cubo o Estrella)
          const moldEval = evaluateBlacksmithMoldSurface(
            baseGridX,
            baseGridY,
            0,
            moldShape,
            moldRadius,
            moldApexZ
          );

          // Paso de forjado tridimensional (curva simultáneamente X, Y y Z del Cubo hacia la Esfera)
          const stepBlend = Math.min(0.65, blowMagnitude * 2.4 * weight);
          let nextX = vx + (moldEval.curvedX - vx) * stepBlend;
          let nextY = vy + (moldEval.curvedY - vy) * stepBlend;
          let nextZ = vz + (moldEval.curvedZ - vz) * stepBlend;

          // Límite de impenetrabilidad esférica 3D cuando el molde es Esfera
          if (moldShape === 'sphere') {
            const dist3DToCenter = Math.hypot(
              nextX,
              nextY,
              nextZ - moldCenterZ
            );
            if (dist3DToCenter < moldRadius) {
              const factor = moldRadius / Math.max(0.001, dist3DToCenter);
              nextX *= factor;
              nextY *= factor;
              nextZ = moldCenterZ + (nextZ - moldCenterZ) * factor;
            }
          }

          const actualDx = nextX - vx;
          const actualDy = nextY - vy;
          const actualDz = nextZ - vz;

          editBuf.deltaXYZ[cellIdx * 3] += actualDx;
          editBuf.deltaXYZ[cellIdx * 3 + 1] += actualDy;
          editBuf.deltaXYZ[cellIdx * 3 + 2] += actualDz;

          runtime.restPositions[i * 3] = nextX;
          runtime.restPositions[i * 3 + 1] = nextY;
          runtime.restPositions[i * 3 + 2] = nextZ;

          posAttr.setXYZ(i, nextX, nextY, nextZ);

          // ACTUALIZAR INSTANCED MESH DE VÓXELES EN TIEMPO REAL
          if (instMesh) {
            dummyVoxel.position.set(nextX, nextY, nextZ);
            const vSc = runtime.voxelScales[i] || 1.0;
            dummyVoxel.scale.setScalar(vSc);
            dummyVoxel.updateMatrix();
            instMesh.setMatrixAt(i, dummyVoxel.matrix);
          }

          changed = true;
        }
      }

      if (changed) {
        posAttr.needsUpdate = true;
        if (instMesh) {
          instMesh.instanceMatrix.needsUpdate = true;
        }
        runtime.isDisplaced = true;
        needsRenderRef.current = true;
        if (!isContinuousDrag) {
          setHammerBlowCount((c) => c + 1);
        }
      }
    };

    // ─── AGRANDAR O DISMINUIR PÍXELES EN O(1) VÍA POMPÓN FRACTAL (NUDO CENTRAL 0,0,0) ───
    const applyVoxelScaleBrushAtCursor = () => {
      const runtime = layerRuntimeMapRef.current[activeLayerId];
      if (!runtime) return;

      const activeLayerObj = layersRef.current.find(
        (l) => l.id === activeLayerId
      );
      const layerRes = activeLayerObj?.layerResolution ?? resolution;

      raycaster.setFromCamera(mouse, camera);
      const localRay = raycaster.ray.clone();
      const invMat = new THREE.Matrix4()
        .copy(runtime.layerGroup.matrixWorld)
        .invert();
      localRay.applyMatrix4(invMat);

      const editBuf = getOrCreateEditBuffer(activeLayerId, layerRes);
      const posAttr = runtime.geometry.getAttribute(
        'position'
      ) as THREE.BufferAttribute;
      const scaleAttr = runtime.geometry.getAttribute(
        'aVoxelScale'
      ) as THREE.BufferAttribute | undefined;
      if (!scaleAttr) return;

      const factor = activeTool === 'voxel_scale_up' ? 1.14 : 0.86;
      const vTemp = new THREE.Vector3();
      const rSq = brushRadius * brushRadius;
      let changed = false;

      for (let i = 0; i < posAttr.count; i++) {
        vTemp.fromBufferAttribute(posAttr, i);
        if (localRay.distanceSqToPoint(vTemp) <= rSq) {
          const cellIdx = runtime.gridIndices[i];
          const curScale = editBuf.voxelScale[cellIdx] || 1.0;
          const nextScale = Math.max(
            0.25,
            Math.min(4.0, Number((curScale * factor).toFixed(2)))
          );
          editBuf.voxelScale[cellIdx] = nextScale;
          scaleAttr.setX(i, nextScale);
          runtime.voxelScales[i] = nextScale;
          changed = true;
        }
      }

      if (changed) {
        scaleAttr.needsUpdate = true;
        needsRenderRef.current = true;
      }
    };

    const applyEraseOrRestoreAtCursor = () => {
      const runtime = layerRuntimeMapRef.current[activeLayerId];
      if (!runtime) return;

      const activeLayerObj = layersRef.current.find(
        (l) => l.id === activeLayerId
      );
      const layerRes = activeLayerObj?.layerResolution ?? resolution;

      raycaster.setFromCamera(mouse, camera);
      const localRay = raycaster.ray.clone();
      const invMat = new THREE.Matrix4()
        .copy(runtime.layerGroup.matrixWorld)
        .invert();
      localRay.applyMatrix4(invMat);

      const editBuf = getOrCreateEditBuffer(activeLayerId, layerRes);

      if (activeTool === 'erase') {
        const posAttr = runtime.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const synPosAttr = runtime.synapticGridGeometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const synScaleAttr = runtime.synapticGridGeometry.getAttribute(
          'aVoxelScale'
        ) as THREE.BufferAttribute | undefined;
        const vTemp = new THREE.Vector3();
        const rSq = Math.max(0.015, brushRadius * brushRadius);
        let changed = false;

        // 1. Borrado 3D directo sobre todos los vértices reales desplazados en +Z/-Z bajo el rayo de la goma
        for (let i = 0; i < posAttr.count; i++) {
          vTemp.fromBufferAttribute(posAttr, i);
          if (localRay.distanceSqToPoint(vTemp) <= rSq) {
            const cellIdx = runtime.gridIndices[i];
            if (
              cellIdx >= 0 &&
              (editBuf.erased[cellIdx] === 0 ||
                editBuf.customRGB[cellIdx * 4 + 3] === 1)
            ) {
              editBuf.erased[cellIdx] = 1;
              editBuf.customRGB[cellIdx * 4 + 3] = 0;
              if (synScaleAttr) synScaleAttr.setX(cellIdx, 0);
              changed = true;
            }
          }
        }

        // 2. Borrado matricial en el plano de la capa (incluye trazos del Lápiz 3D en Frente y Atrás)
        const isBackFace = drawPerspectiveFaceRef.current === 'back_B';
        const planeZ = isBackFace
          ? synapticSampleRef.current.z
          : -synapticSampleRef.current.z;
        const localPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), planeZ);
        const localHit = new THREE.Vector3();
        if (localRay.intersectPlane(localPlane, localHit)) {
          const span = 2.4;
          const w = layerRes;
          const h = layerRes;
          const centerX = Math.round((localHit.x / span + 0.5) * (w - 1));
          const centerY = Math.round((0.5 - localHit.y / span) * (h - 1));
          const cellRadius = Math.max(
            eraserTipCellsRef.current,
            Math.ceil((brushRadius / span) * w)
          );

          for (let ky = -cellRadius; ky <= cellRadius; ky++) {
            const cy = centerY + ky;
            if (cy < 0 || cy >= h) continue;
            for (let kx = -cellRadius; kx <= cellRadius; kx++) {
              const cx = centerX + kx;
              if (cx < 0 || cx >= w) continue;
              if (kx * kx + ky * ky > cellRadius * cellRadius + 1) continue;
              const idx = cy * w + cx;
              if (
                editBuf.erased[idx] === 0 ||
                editBuf.customRGB[idx * 4 + 3] === 1
              ) {
                editBuf.erased[idx] = 1;
                editBuf.customRGB[idx * 4 + 3] = 0;
                synPosAttr.setXYZ(idx, 999, 999, 999);
                if (synScaleAttr) synScaleAttr.setX(idx, 0);
                changed = true;
              }
            }
          }
          synPosAttr.needsUpdate = true;
          if (synScaleAttr) synScaleAttr.needsUpdate = true;
        }

        if (changed) {
          needsRebuildAfterErase = false;
          rebuildHologramGeometry();
        }
      } else if (activeTool === 'restore') {
        const localHit = new THREE.Vector3();
        const localPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
        if (localRay.intersectPlane(localPlane, localHit)) {
          const span = 2.4;
          const centerX = Math.round((localHit.x / span + 0.5) * (layerRes - 1));
          const centerY = Math.round((0.5 - localHit.y / span) * (layerRes - 1));
          const cellSpan = Math.max(
            2,
            Math.ceil((brushRadius / span) * layerRes) + 2
          );
          let restoredAny = false;

          for (let ky = -cellSpan; ky <= cellSpan; ky++) {
            const cy = centerY + ky;
            if (cy < 0 || cy >= layerRes) continue;
            for (let kx = -cellSpan; kx <= cellSpan; kx++) {
              const cx = centerX + kx;
              if (cx < 0 || cx >= layerRes) continue;
              const idx = cy * layerRes + cx;
              if (
                editBuf.erased[idx] === 1 ||
                editBuf.deltaXYZ[idx * 3] !== 0 ||
                editBuf.deltaXYZ[idx * 3 + 1] !== 0 ||
                editBuf.deltaXYZ[idx * 3 + 2] !== 0
              ) {
                const px = (cx / (layerRes - 1) - 0.5) * span;
                const py = (0.5 - cy / (layerRes - 1)) * span;
                const d2 =
                  (px - localHit.x) * (px - localHit.x) +
                  (py - localHit.y) * (py - localHit.y);
                if (d2 <= brushRadius * brushRadius) {
                  editBuf.erased[idx] = 0;
                  editBuf.deltaXYZ[idx * 3] = 0;
                  editBuf.deltaXYZ[idx * 3 + 1] = 0;
                  editBuf.deltaXYZ[idx * 3 + 2] = 0;
                  restoredAny = true;
                }
              }
            }
          }
          if (restoredAny) {
            rebuildHologramGeometry();
          }
        }
      }
    };

    const onPointerDown = (ev: PointerEvent) => {
      // Click derecho (ev.button === 2) o botón central navegan la cámara SIEMPRE vía OrbitControls
      if (ev.button !== 0) return;
      if (activeTool === 'orbit') return;
      updateMouseNDC(ev);
      raycaster.setFromCamera(mouse, camera);

      // MODO COSER CAPAS AL CENTRO PASO A PASO: Cada clic sobre el lienzo atrae los extremos un paso más hacia el centro (Shift+Clic reubica el centro de costura)
      if (activeTool === 'sew_layers') {
        const planeZ0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
        const hitSew = new THREE.Vector3();
        if (ev.shiftKey && raycaster.ray.intersectPlane(planeZ0, hitSew)) {
          const nx = Number(Math.max(-1.2, Math.min(1.2, hitSew.x)).toFixed(2));
          const ny = Number(Math.max(-1.2, Math.min(1.2, hitSew.y)).toFixed(2));
          setSewRectCenterX(nx);
          setSewRectCenterY(ny);
          showToast(`🎯 Centro del marco de costura movido a (${nx}, ${ny}). Haz clic normal para atraer al centro.`);
          return;
        }
        stitchActionRef.current();
        return;
      }

      // MODO FORJA DEL HERRERO: Martillo con Arrastre de Nodos Vecinos y Tope sobre Molde
      if (activeTool === 'blacksmith_hammer') {
        pushUndoSnapshot('Golpe de Martillo del Herrero');
        setIsPlayingSlowMo(false);
        isDragging = true;
        applyBlacksmithHammerBlowAtCursor(false);
        return;
      }

      // MODO 0A: Gotero Sináptico 3D (Consulta O(1) vía Nudo Central del Pompón sin escaneo lineal)
      if (activeTool === 'eyedropper_3d') {
        const runtime = layerRuntimeMapRef.current[activeLayerId];
        if (!runtime) return;

        const localRay = raycaster.ray.clone();
        const invMat = new THREE.Matrix4()
          .copy(runtime.layerGroup.matrixWorld)
          .invert();
        localRay.applyMatrix4(invMat);

        const posAttr = runtime.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const colAttr = runtime.geometry.getAttribute(
          'aColor'
        ) as THREE.BufferAttribute;
        const scaleAttr = runtime.geometry.getAttribute(
          'aVoxelScale'
        ) as THREE.BufferAttribute | undefined;

        const vTemp = new THREE.Vector3();
        let bestIdx = -1;
        let minDistSq = 0.08;

        for (let i = 0; i < posAttr.count; i++) {
          vTemp.fromBufferAttribute(posAttr, i);
          const dSq = localRay.distanceSqToPoint(vTemp);
          if (dSq < minDistSq) {
            minDistSq = dSq;
            bestIdx = i;
          }
        }

        if (bestIdx >= 0) {
          const r = Math.round(colAttr.getX(bestIdx) * 255);
          const g = Math.round(colAttr.getY(bestIdx) * 255);
          const b = Math.round(colAttr.getZ(bestIdx) * 255);
          const hex = `#${[r, g, b]
            .map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0'))
            .join('')}`;
          vTemp.fromBufferAttribute(posAttr, bestIdx);
          const worldPt = vTemp
            .clone()
            .applyMatrix4(runtime.layerGroup.matrixWorld);
          const sampledZ = Number(posAttr.getZ(bestIdx).toFixed(2));
          const sampledScale = scaleAttr
            ? Number(scaleAttr.getX(bestIdx).toFixed(2))
            : 1.35;

          const newSample: SynapticVoxelSample = {
            r,
            g,
            b,
            hex,
            z: sampledZ,
            scale: sampledScale,
          };
          synapticSampleRef.current = newSample;
          setSynapticSample(newSample);

          // También sincroniza la profundidad y centro de la grilla 3D al punto muestreado
          const nx = Number(Math.max(-1.2, Math.min(1.2, worldPt.x)).toFixed(2));
          const ny = Number(Math.max(-1.2, Math.min(1.2, worldPt.y)).toFixed(2));
          const nz = Number(Math.max(-1.2, Math.min(1.2, worldPt.z)).toFixed(2));
          drawingWallPosXRef.current = nx;
          drawingWallPosYRef.current = ny;
          drawingWallOffsetRef.current = nz;
          setDrawingWallPosX(nx);
          setDrawingWallPosY(ny);
          setDrawingWallOffset(nz);

          setActiveTool('synaptic_pen');
          showToast(
            `Gotero 3D (Pompón O(1)): Color ${hex.toUpperCase()} · Cota Z=${sampledZ} · Escala=${sampledScale}x. Lápiz Sináptico listo.`
          );
        } else {
          showToast(
            'Toca directamente sobre un píxel/vóxel del holograma para absorber su Color y Profundidad Z.'
          );
        }
        return;
      }

      // MODO 0B: Lápiz Sináptico O(1) (Reflejo Nervioso para Tableta Digital / Mouse)
      if (activeTool === 'synaptic_pen') {
        pushUndoSnapshot('Trazo Lápiz Sináptico O(1)');
        setIsPlayingSlowMo(false);
        isDragging = true;
        applySynapticPenStrokeO1(ev);
        return;
      }

      // MODO 0B-2: Estampar Flechas y Formas Explicativas 3D al hacer clic en la Grilla 3D
      if (activeTool === 'shape_stamp') {
        const span = 2.4;
        const rx = (drawingWallPitchDegRef.current * Math.PI) / 180;
        const ry = (drawingWallRotationDegRef.current * Math.PI) / 180;
        const rz = (drawingWallRollDegRef.current * Math.PI) / 180;
        const wallQuat = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(rx, ry, rz, 'YXZ')
        );
        const wallOffset = drawingWallEnabledRef.current
          ? drawingWallOffsetRef.current
          : synapticSampleRef.current.z;
        const wallCenter = new THREE.Vector3(
          drawingWallEnabledRef.current ? drawingWallPosXRef.current : 0,
          drawingWallEnabledRef.current ? drawingWallPosYRef.current : 0,
          wallOffset
        );
        const invWallMat = new THREE.Matrix4()
          .compose(wallCenter, wallQuat, new THREE.Vector3(1, 1, 1))
          .invert();
        const wallLocalRay = raycaster.ray.clone().applyMatrix4(invWallMat);
        const wallLocalHit = new THREE.Vector3();
        if (
          wallLocalRay.intersectPlane(
            new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
            wallLocalHit
          ) &&
          Math.abs(wallLocalHit.x) <= span * 0.5 &&
          Math.abs(wallLocalHit.y) <= span * 0.5
        ) {
          stampShape3DOnWall(wallLocalHit.x, wallLocalHit.y);
        } else {
          stampShape3DOnWall(0, 0);
        }
        return;
      }

      // MODO 0C: Agrandar / Disminuir Píxel Individualmente
      if (
        activeTool === 'voxel_scale_up' ||
        activeTool === 'voxel_scale_down'
      ) {
        pushUndoSnapshot(
          activeTool === 'voxel_scale_up'
            ? 'Agrandar Píxeles'
            : 'Disminuir Píxeles'
        );
        isDragging = true;
        applyVoxelScaleBrushAtCursor();
        return;
      }

      // MODO 1: Colocar un nuevo Nodo de Exoesqueleto (inicia en Modo Posicionar Neutro sin mover la pieza)
      if (activeTool === 'exo_add') {
        const planeZ0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
        const hit = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(planeZ0, hit)) {
          pushUndoSnapshot('Colocar Nodo Exoesqueleto');
          setIsPlayingSlowMo(false);
          const currentBones = exoNodesRef.current;
          const parentExists = currentBones.some(
            (b) => b.id === selectedBoneIdRef.current
          );
          const linkedParentId =
            chainOnAddNodeRef.current && parentExists
              ? selectedBoneIdRef.current
              : null;

          const newBoneId = `bone_${Date.now()}`;
          const newBone: ExoBoneNode = {
            id: newBoneId,
            name: `${currentBones.length + 1}. Nodo #${currentBones.length + 1}`,
            parentId: linkedParentId,
            restX: Number(hit.x.toFixed(2)),
            restY: Number(hit.y.toFixed(2)),
            restZ: Number(sphereCenterRef.current.z.toFixed(2)),
            radius: 0.48,
            dx: 0,
            dy: 0,
            dz: 0,
            rotZDeg: 0,
          };
          const nextBones = [...currentBones, newBone];
          exoNodesRef.current = nextBones;
          setExoNodes(nextBones);
          selectedBoneIdRef.current = newBoneId;
          setSelectedBoneId(newBoneId);
          // Iniciar en modo Posicionar Neutro para que el usuario pueda acomodar X/Y/Z sin deformar la pieza
          isBoneAnchoredModeRef.current = false;
          setIsBoneAnchoredMode(false);
          setActiveTool('exo_drag');
          if (linkedParentId) {
            setConnectNodeAId(linkedParentId);
            setConnectNodeBId(newBoneId);
            const parentName =
              currentBones.find((b) => b.id === linkedParentId)?.name || 'A';
            showToast(
              `📍 Nodo "${newBone.name}" creado en Modo Posicionar Neutro (conectado a "${parentName}"). Muévelo sin deformar la pieza y luego pulsa "🔒 Anclar Nodo".`
            );
          } else {
            setConnectNodeAId(newBoneId);
            showToast(
              `📍 Nodo "${newBone.name}" creado en Modo Posicionar Neutro. Ubícalo en X, Y, Z sin mover la pieza y luego pulsa "🔒 Anclar Nodo".`
            );
          }
        }
        return;
      }

      // MODO 2: Conectar Selección A con Selección B haciendo clic sobre dos nodos en el lienzo 3D
      if (activeTool === 'exo_connect') {
        const { bone } = findClosestBoneAtRay();
        if (!bone) {
          showToast(
            'Haz clic directamente sobre uno de los Nodos del Exoesqueleto (octaedros amarillos/verdes).'
          );
          return;
        }
        const currentOrigin = pendingConnectOriginIdRef.current;
        if (!currentOrigin || currentOrigin === bone.id) {
          pendingConnectOriginIdRef.current = bone.id;
          setPendingConnectOriginId(bone.id);
          setConnectNodeAId(bone.id);
          setSelectedBoneId(bone.id);
          showToast(
            `Selección A fijada: "${bone.name}". Ahora haz clic sobre el segundo Nodo (Selección B) para conectar A → B.`
          );
        } else {
          handleConnectSelectedNodesAB(currentOrigin, bone.id);
          // Avanzamos Selección A al nuevo nodo B para permitir seguir conectando B -> C rápidamente
          pendingConnectOriginIdRef.current = bone.id;
          setPendingConnectOriginId(bone.id);
        }
        return;
      }

      // MODO 3: Articular / Mover un Nodo del Exoesqueleto Titiritero
      if (activeTool === 'exo_drag') {
        const { bone, clickWorld } = findClosestBoneAtRay();
        if (bone) {
          pushUndoSnapshot('Articular Exoesqueleto');
          setIsPlayingSlowMo(false);
          selectedBoneIdRef.current = bone.id;
          setSelectedBoneId(bone.id);
          draggingBoneId = bone.id;

          // Calcular sub-árbol de descendientes conectados (A -> B -> C) si kinematicChainDrag está activo
          const chainSet = new Set<string>([bone.id]);
          if (kinematicChainDragRef.current) {
            let added = true;
            while (added) {
              added = false;
              for (const n of exoNodesRef.current) {
                if (
                  n.parentId &&
                  chainSet.has(n.parentId) &&
                  !chainSet.has(n.id)
                ) {
                  chainSet.add(n.id);
                  added = true;
                }
              }
            }
          }
          draggingChainIds = chainSet;
          isDragging = true;
          prevDragPt.copy(clickWorld);
        }
        return;
      }

      const runtime = layerRuntimeMapRef.current[activeLayerId];
      if (!runtime) return;

      if (activeTool === 'erase' || activeTool === 'restore') {
        pushUndoSnapshot(
          activeTool === 'erase' ? 'Borrar Píxeles' : 'Restaurar Píxeles'
        );
        isDragging = true;
        applyEraseOrRestoreAtCursor();
        return;
      }

      // MODO 4: Seleccionador Esférico 3D ('sphere_selector') o Mover Píxeles ('move_xy' / 'move_z')
      const localRay = raycaster.ray.clone();
      const invMat = new THREE.Matrix4()
        .copy(runtime.layerGroup.matrixWorld)
        .invert();
      localRay.applyMatrix4(invMat);

      const posAttr = runtime.geometry.getAttribute(
        'position'
      ) as THREE.BufferAttribute;
      const vTemp = new THREE.Vector3();

      // Si el usuario está en 'sphere_selector' con modo 'move_sphere' o presiona Shift, arrastrar con el mouse ACOMODA LA ESFERA (0% deformación de píxeles)
      if (
        activeTool === 'sphere_selector' &&
        (sphereDragBehaviorRef.current === 'move_sphere' || ev.shiftKey)
      ) {
        let bestIdx = -1;
        let bestDSq = 0.45;
        for (let i = 0; i < posAttr.count; i++) {
          vTemp.fromBufferAttribute(posAttr, i);
          if (vTemp.x > 500) continue;
          const dSq = localRay.distanceSqToPoint(vTemp);
          if (dSq < bestDSq) {
            bestDSq = dSq;
            bestIdx = i;
          }
        }
        const curC = sphereCenterRef.current;
        if (bestIdx >= 0 && ev.shiftKey) {
          const newCenter = {
            x: Number(posAttr.getX(bestIdx).toFixed(2)),
            y: Number(posAttr.getY(bestIdx).toFixed(2)),
            z: Number(posAttr.getZ(bestIdx).toFixed(2)),
          };
          sphereCenterRef.current = newCenter;
          setSphereCenter(newCenter);
        }
        const worldSphereC = new THREE.Vector3(
          sphereCenterRef.current.x,
          sphereCenterRef.current.y,
          sphereCenterRef.current.z
        ).applyMatrix4(runtime.layerGroup.matrixWorld);
        const camDir = new THREE.Vector3();
        camera.getWorldDirection(camDir);
        dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), worldSphereC);
        raycaster.ray.intersectPlane(dragPlane, prevDragPt);
        affectedVertices = [-999]; // Centinela: arrastrar mueve la esfera (Cx, Cy, Cz) sin tocar ningún vóxel
        isDragging = true;
        return;
      }

      affectedVertices = [];
      let closestDistSq = Infinity;
      const hitCenterWorld = new THREE.Vector3();

      const useSphereFilter =
        activeTool === 'sphere_selector' || sphereSelectorEnabledRef.current;
      const sCenter = sphereCenterRef.current;
      const sRadius = Math.max(0.12, sphereRadiusRef.current);
      const sMode = sphereSelectionModeRef.current;
      const sBehavior = sphereDragBehaviorRef.current;
      const localStretchRadius = Math.max(brushRadius * 1.85, 0.44);

      for (let i = 0; i < posAttr.count; i++) {
        vTemp.fromBufferAttribute(posAttr, i);
        if (vTemp.x > 500) continue; // ignorar vóxeles borrados (999,999,999)

        const dSqRay = localRay.distanceSqToPoint(vTemp);

        if (useSphereFilter) {
          const distToSphereCenter = Math.hypot(
            vTemp.x - sCenter.x,
            vTemp.y - sCenter.y,
            vTemp.z - sCenter.z
          );
          const isInsideSphere = distToSphereCenter <= sRadius;

          if (sMode === 'inside') {
            // MODO DENTRO: Solo se seleccionan vóxeles dentro de la esfera (d <= R); el exterior queda 100% protegido
            if (!isInsideSphere) continue;
            if (activeTool === 'sphere_selector' && sBehavior === 'block_move') {
              affectedVertices.push(i);
              if (dSqRay < closestDistSq) {
                closestDistSq = dSqRay;
                hitCenterWorld
                  .copy(vTemp)
                  .applyMatrix4(runtime.layerGroup.matrixWorld);
              }
            } else {
              const effR =
                activeTool === 'sphere_selector'
                  ? localStretchRadius
                  : brushRadius;
              if (dSqRay <= effR * effR) {
                affectedVertices.push(i);
                if (dSqRay < closestDistSq) {
                  closestDistSq = dSqRay;
                  hitCenterWorld
                    .copy(vTemp)
                    .applyMatrix4(runtime.layerGroup.matrixWorld);
                }
              }
            }
          } else {
            // MODO FUERA (INVERTIR SELECCIÓN): El interior de la esfera (d <= R) está 100% protegido; solo se transforma por fuera (d > R)
            if (isInsideSphere) continue;
            if (
              activeTool === 'sphere_selector' &&
              sBehavior === 'block_move'
            ) {
              affectedVertices.push(i);
              if (dSqRay < closestDistSq) {
                closestDistSq = dSqRay;
                hitCenterWorld
                  .copy(vTemp)
                  .applyMatrix4(runtime.layerGroup.matrixWorld);
              }
            } else {
              const effR =
                activeTool === 'sphere_selector'
                  ? localStretchRadius
                  : brushRadius;
              if (dSqRay <= effR * effR) {
                affectedVertices.push(i);
                if (dSqRay < closestDistSq) {
                  closestDistSq = dSqRay;
                  hitCenterWorld
                    .copy(vTemp)
                    .applyMatrix4(runtime.layerGroup.matrixWorld);
                }
              }
            }
          }
        } else {
          if (dSqRay <= brushRadius * brushRadius) {
            affectedVertices.push(i);
            if (dSqRay < closestDistSq) {
              closestDistSq = dSqRay;
              hitCenterWorld
                .copy(vTemp)
                .applyMatrix4(runtime.layerGroup.matrixWorld);
            }
          }
        }
      }

      if (affectedVertices.length > 0) {
        pushUndoSnapshot(
          useSphereFilter
            ? sMode === 'inside'
              ? 'Transformar Dentro de Selección Esférica'
              : 'Transformar Fuera (Interior Protegido)'
            : 'Mover Píxeles'
        );
        setIsPlayingSlowMo(false);
        isDragging = true;
        const camDir = new THREE.Vector3();
        camera.getWorldDirection(camDir);
        dragPlane.setFromNormalAndCoplanarPoint(
          camDir.negate(),
          hitCenterWorld
        );
        raycaster.ray.intersectPlane(dragPlane, prevDragPt);
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (activeTool === 'orbit') return;
      updateMouseNDC(ev);
      raycaster.setFromCamera(mouse, camera);

      const isBackFace = drawPerspectiveFaceRef.current === 'back_B';
      const planeZOffset =
        activeTool === 'synaptic_pen'
          ? isBackFace
            ? synapticSampleRef.current.z
            : -synapticSampleRef.current.z
          : 0;
      const cursorPlane = new THREE.Plane(
        new THREE.Vector3(0, 0, 1),
        planeZOffset
      );
      const cursorPt = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(cursorPlane, cursorPt)) {
        if (brushCursorMeshRef.current && brushCursorMeshRef.current.visible) {
          brushCursorMeshRef.current.position.copy(cursorPt);
          brushCursorMeshRef.current.lookAt(camera.position);
          needsRenderRef.current = true;
        }

        // Actualizar Coordenadas Espaciales solo cuando la Célula C3 (Lápiz Sináptico) está invocada y con limitador (400 ms)
        const nowCoords = performance.now();
        const runtime = layerRuntimeMapRef.current[activeLayerId];
        if (
          activeTool === 'synaptic_pen' &&
          !isWorkMenuHiddenRef.current &&
          runtime &&
          nowCoords - lastCoordsSync > 400
        ) {
          lastCoordsSync = nowCoords;
          const localPt = cursorPt.clone();
          const invMat = new THREE.Matrix4()
            .copy(runtime.layerGroup.matrixWorld)
            .invert();
          localPt.applyMatrix4(invMat);
          const span = 2.4;
          const cx = Math.max(
            0,
            Math.min(
              resolution - 1,
              Math.round((localPt.x / span + 0.5) * (resolution - 1))
            )
          );
          const cy = Math.max(
            0,
            Math.min(
              resolution - 1,
              Math.round((0.5 - localPt.y / span) * (resolution - 1))
            )
          );
          const linIdx = cy * resolution + cx;
          const qCol = Math.min(2, Math.floor((cx / resolution) * 3));
          const qRow = Math.min(2, Math.floor((cy / resolution) * 3));
          const quad1to9 = qRow * 3 + qCol + 1;
          const octVal = (linIdx / 8).toFixed(3);

          setCursorDualCoords((prev) => {
            if (prev && prev.layerLinearIdx === linIdx) return prev;
            return {
              worldX: Number(cursorPt.x.toFixed(2)),
              worldY: Number(cursorPt.y.toFixed(2)),
              worldZ: Number(cursorPt.z.toFixed(2)),
              octavePosDiv8: `${octVal} (${linIdx % 8 === 0 ? 'CERRADO' : linIdx % 4 === 0 ? 'MEDIA_POS' : 'FASE'})`,
              layerCellX: cx,
              layerCellY: cy,
              layerLinearIdx: linIdx,
              cell9Quadrant: quad1to9,
              faceLabel: isBackFace
                ? 'CARA B (Atrás -Z · Centro Guía B5)'
                : 'CARA F (Frente +Z · Centro Guía F5)',
            };
          });
        }
      }

      if (!isDragging) return;

      if (activeTool === 'blacksmith_hammer') {
        applyBlacksmithHammerBlowAtCursor(true);
        return;
      }

      if (activeTool === 'synaptic_pen') {
        applySynapticPenStrokeO1(ev);
        return;
      }

      if (
        activeTool === 'voxel_scale_up' ||
        activeTool === 'voxel_scale_down'
      ) {
        applyVoxelScaleBrushAtCursor();
        return;
      }

      if (activeTool === 'exo_drag' && draggingBoneId) {
        const planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
        if (raycaster.ray.intersectPlane(planeZ, intersectPt)) {
          const deltaX = intersectPt.x - prevDragPt.x;
          const deltaY = intersectPt.y - prevDragPt.y;
          prevDragPt.copy(intersectPt);

          if (!isBoneAnchoredModeRef.current) {
            // MODO 1: POSICIONAR NODO EN NEUTRO (mueve restX/restY del nodo sin mover ni deformar la pieza)
            const updated = exoNodesRef.current.map((node) =>
              node.id === draggingBoneId
                ? {
                    ...node,
                    restX: Number(
                      Math.max(-1.4, Math.min(1.4, node.restX + deltaX)).toFixed(3)
                    ),
                    restY: Number(
                      Math.max(-1.4, Math.min(1.4, node.restY + deltaY)).toFixed(3)
                    ),
                    dx: 0,
                    dy: 0,
                    dz: 0,
                  }
                : node
            );
            exoNodesRef.current = updated;
            applyExoskeletonToLayerGeometries(updated);
            const nowExo = performance.now();
            if (nowExo - lastTelemetrySync > 80) {
              lastTelemetrySync = nowExo;
              setExoNodes(updated);
            }
          } else {
            // MODO 2: NODO ANCLADO (arrastrar el nodo mueve y articula la pieza)
            const updated = exoNodesRef.current.map((node) =>
              draggingChainIds.has(node.id)
                ? {
                    ...node,
                    dx: Number((node.dx + deltaX).toFixed(3)),
                    dy: Number((node.dy + deltaY).toFixed(3)),
                  }
                : node
            );
            exoNodesRef.current = updated;
            applyExoskeletonToLayerGeometries(updated);
            const nowExo = performance.now();
            if (nowExo - lastTelemetrySync > 100) {
              lastTelemetrySync = nowExo;
              setExoNodes(updated);
            }
          }
        }
        return;
      }

      if (activeTool === 'erase' || activeTool === 'restore') {
        applyEraseOrRestoreAtCursor();
        return;
      }

      const runtime = layerRuntimeMapRef.current[activeLayerId];
      if (!runtime || affectedVertices.length === 0) return;

      if (raycaster.ray.intersectPlane(dragPlane, intersectPt)) {
        const worldDelta = new THREE.Vector3().subVectors(
          intersectPt,
          prevDragPt
        );
        prevDragPt.copy(intersectPt);

        const scaleFactor = Math.max(0.1, runtime.layerGroup.scale.x);

        // Si estamos en modo 'move_sphere' (centinela -999), arrastrar mueve la Esfera Seleccionadora en vivo y actualiza el mapa de píxeles protegidos/seleccionados
        if (affectedVertices.length === 1 && affectedVertices[0] === -999) {
          const curC = sphereCenterRef.current;
          const nextC = ev.altKey
            ? {
                x: curC.x,
                y: curC.y,
                z: Number(
                  Math.max(
                    -1.2,
                    Math.min(1.2, curC.z + (worldDelta.y * 1.2) / scaleFactor)
                  ).toFixed(2)
                ),
              }
            : {
                x: Number(
                  Math.max(
                    -1.5,
                    Math.min(1.5, curC.x + worldDelta.x / scaleFactor)
                  ).toFixed(2)
                ),
                y: Number(
                  Math.max(
                    -1.5,
                    Math.min(1.5, curC.y + worldDelta.y / scaleFactor)
                  ).toFixed(2)
                ),
                z: curC.z,
              };
          sphereCenterRef.current = nextC;
          setSphereCenter(nextC);
          return;
        }

        const useSphereFilter =
          activeTool === 'sphere_selector' || sphereSelectorEnabledRef.current;
        const sCenter = sphereCenterRef.current;
        const sRadius = Math.max(0.12, sphereRadiusRef.current);
        const sMode = sphereSelectionModeRef.current;
        const sBehavior = sphereDragBehaviorRef.current;

        const isDepthDrag =
          activeTool === 'move_z' ||
          (activeTool === 'sphere_selector' && sBehavior === 'depth_z');

        const baseDx = isDepthDrag ? 0 : worldDelta.x / scaleFactor;
        const baseDy = isDepthDrag ? 0 : worldDelta.y / scaleFactor;
        const baseDz = isDepthDrag
          ? ((worldDelta.y + worldDelta.x) * 1.4) / scaleFactor
          : worldDelta.z / scaleFactor;

        const posAttr = runtime.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const editBuf = getOrCreateEditBuffer(activeLayerId, resolution);
        const instMesh = runtime.instancedVoxelMesh;
        const vScales = runtime.voxelScales;
        const dummyVoxel = new THREE.Object3D();

        // Punto local del cursor para atenuar suavemente el estiramiento elástico desde el cursor
        const localCursor = intersectPt.clone();
        const invLayerMat = new THREE.Matrix4()
          .copy(runtime.layerGroup.matrixWorld)
          .invert();
        localCursor.applyMatrix4(invLayerMat);
        const localStretchRadius = Math.max(brushRadius * 1.85, 0.44);

        for (let k = 0; k < affectedVertices.length; k++) {
          const vIdx = affectedVertices[k];
          const cellIdx = runtime.gridIndices[vIdx];

          const curX = posAttr.getX(vIdx);
          const curY = posAttr.getY(vIdx);
          const curZ = posAttr.getZ(vIdx);

          let weight = 1.0;
          if (
            useSphereFilter &&
            activeTool === 'sphere_selector' &&
            sBehavior === 'elastic_stretch'
          ) {
            const distToCursor = Math.hypot(
              curX - localCursor.x,
              curY - localCursor.y
            );
            const uCursor = Math.min(1.0, distToCursor / localStretchRadius);
            const wCursor = Math.max(
              0.1,
              (1.0 - uCursor * uCursor) * (1.0 - uCursor * 0.5)
            );

            const distToCenter = Math.hypot(
              curX - sCenter.x,
              curY - sCenter.y,
              curZ - sCenter.z
            );
            if (sMode === 'inside') {
              const uSphere = Math.min(1.0, distToCenter / sRadius);
              weight = wCursor * Math.max(0.25, 1.0 - 0.55 * uSphere * uSphere);
            } else {
              const overR = Math.max(0, distToCenter - sRadius);
              const wShield = Math.min(
                1.0,
                0.25 + overR / Math.max(0.18, sRadius * 0.45)
              );
              weight = wCursor * wShield;
            }
          }

          let nextX = curX + baseDx * weight;
          let nextY = curY + baseDy * weight;
          let nextZ = curZ + baseDz * weight;

          if (useSphereFilter) {
            const newDist = Math.hypot(
              nextX - sCenter.x,
              nextY - sCenter.y,
              nextZ - sCenter.z
            );
            if (sMode === 'outside' && newDist < sRadius) {
              // ESCUDO PROTECTOR INTERIOR: Los píxeles exteriores jamás pueden invadir el interior protegido (d >= R)
              const pushFactor = sRadius / Math.max(1e-4, newDist);
              nextX = sCenter.x + (nextX - sCenter.x) * pushFactor;
              nextY = sCenter.y + (nextY - sCenter.y) * pushFactor;
              nextZ = sCenter.z + (nextZ - sCenter.z) * pushFactor;
            }
          }

          const stepDx = nextX - curX;
          const stepDy = nextY - curY;
          const stepDz = nextZ - curZ;

          editBuf.deltaXYZ[cellIdx * 3] += stepDx;
          editBuf.deltaXYZ[cellIdx * 3 + 1] += stepDy;
          editBuf.deltaXYZ[cellIdx * 3 + 2] += stepDz;

          runtime.restPositions[vIdx * 3] = nextX;
          runtime.restPositions[vIdx * 3 + 1] = nextY;
          runtime.restPositions[vIdx * 3 + 2] = nextZ;
          runtime.exoDeformedPositions[vIdx * 3] = nextX;
          runtime.exoDeformedPositions[vIdx * 3 + 1] = nextY;
          runtime.exoDeformedPositions[vIdx * 3 + 2] = nextZ;

          posAttr.setXYZ(vIdx, nextX, nextY, nextZ);
          if (instMesh) {
            dummyVoxel.position.set(nextX, nextY, nextZ);
            dummyVoxel.scale.setScalar(vScales[vIdx] || 1.0);
            dummyVoxel.updateMatrix();
            instMesh.setMatrixAt(vIdx, dummyVoxel.matrix);
          }
        }
        runtime.isDisplaced = true;
        posAttr.needsUpdate = true;
        if (instMesh) {
          instMesh.instanceMatrix.needsUpdate = true;
        }
        syncSphereSelectorVisualsToRuntime();
      }
    };

    const onPointerUp = () => {
      if (!isDragging) return;
      const wasDraggingBone = draggingBoneId !== null;
      isDragging = false;
      draggingBoneId = null;
      draggingChainIds.clear();
      affectedVertices = [];
      if (wasDraggingBone) {
        setExoNodes([...exoNodesRef.current]);
      }
      if (needsRebuildAfterErase) {
        needsRebuildAfterErase = false;
        rebuildHologramGeometry();
      }
    };

    const onContextMenu = (ev: MouseEvent) => {
      ev.preventDefault();
    };

    domElem.addEventListener('contextmenu', onContextMenu);
    domElem.addEventListener('pointerdown', onPointerDown);
    domElem.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    return () => {
      stampExplanatoryShape3DRef.current = null;
      domElem.removeEventListener('contextmenu', onContextMenu);
      domElem.removeEventListener('pointerdown', onPointerDown);
      domElem.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [
    activeTool,
    brushRadius,
    activeLayerId,
    resolution,
    getOrCreateEditBuffer,
    pushUndoSnapshot,
    rebuildHologramGeometry,
    applyExoskeletonToLayerGeometries,
    syncSphereSelectorVisualsToRuntime,
    handleConnectSelectedNodesAB,
  ]);

  // Actualizar uniforms en caliente
  useEffect(() => {
    const rad = (shadowPhaseAngleDeg * Math.PI) / 180;
    const offsetX = Math.cos(rad) * shadowLateralShift;
    const offsetY = -Math.sin(rad) * shadowLateralShift;

    const colorModeIdx =
      colorMode === 'rgb_deep'
        ? 0
        : colorMode === 'chromostereopsis'
        ? 1
        : colorMode === 'cyan_laser'
        ? 2
        : colorMode === 'solar_gold'
        ? 3
        : colorMode === 'thermal_relief'
        ? 4
        : 5;

    shaderMaterialsRef.current.forEach((mat) => {
      mat.uniforms.uPointSize.value =
        pixelStyle === 'polygonal_holo_mesh'
          ? pixelSize * 0.65 * (128 / resolution)
          : pixelSize * (128 / resolution);
      mat.uniforms.uBreathAmp.value = isPlayingCycle ? 0.045 : 0.0;
      mat.uniforms.uShadowOffset.value.set(
        offsetX,
        offsetY,
        -shadowSeparationZ
      );
      mat.uniforms.uColorMode.value = colorModeIdx;
      mat.uniforms.uColorDepthBoost.value = colorDepthBoost;
      mat.uniforms.uPixelCrispness.value = pixelCrispness;
      mat.uniforms.uShadowOpacity.value = shadowOpacity;
    });
    needsRenderRef.current = true;
  }, [
    pixelSize,
    pixelStyle,
    resolution,
    isPlayingCycle,
    shadowPhaseAngleDeg,
    shadowLateralShift,
    shadowSeparationZ,
    colorMode,
    colorDepthBoost,
    pixelCrispness,
    shadowOpacity,
  ]);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
      controlsRef.current.autoRotateSpeed = 1.8;
    }
  }, [autoRotate]);

  useEffect(() => {
    rebuildHologramGeometry();
  }, [rebuildHologramGeometry]);

  // Cargar Preset de Medusa Poligonal con movimiento holográfico y Exoesqueleto A -> B
  const handleLoadJellyfishPreset = useCallback(() => {
    pushUndoSnapshot('Cargar Medusa Poligonal 3D');
    pixelEditsRef.current = {};
    setLayers([
      {
        id: 'layer_main_1',
        name: '1. Medusa Poligonal (Holograma 3D)',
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
        scale: 1.0,
        extrusionMult: 1.0,
      },
    ]);
    setActiveLayerId('layer_main_1');
    const jNodes = createJellyfishExoskeleton9Nodes();
    exoNodesRef.current = jNodes;
    setExoNodes(jNodes);
    setSelectedBoneId('jelly_bell_5');
    setConnectNodeAId('jelly_apex_9');
    setConnectNodeBId('jelly_bell_5');
    setExoKeyframes(createDefaultJellyfishKeyframes());
    setPixelStyle('polygonal_holo_mesh');
    setIsPlayingCycle(false);
    setIsPlayingSlowMo(false);
    setActorName('Medusa Poligonal Holográfica');
    setOpenDropdown(null);
    showToast(
      'Medusa Poligonal 3D cargada (quieta por defecto). Pulsa "▶ Slow-Motion (504)" o marca "Ondeo" cuando quieras animarla.'
    );
  }, [pushUndoSnapshot]);

  // Al abrir el Estudio Holográfico 3D: cargar Medusa 3D si se invocó desde el acceso móvil sin bloquear la navegación de pestañas
  useEffect(() => {
    const t1 = setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
    const t2 = setTimeout(() => window.dispatchEvent(new Event('resize')), 200);

    try {
      const reqPreset = sessionStorage.getItem('luct_requested_holo_preset');
      if (reqPreset === 'jellyfish_poly') {
        sessionStorage.removeItem('luct_requested_holo_preset');
        handleLoadJellyfishPreset();
      }
    } catch {
      // ignore storage errors
    }

    const onOpenHoloFs = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (detail?.preset === 'jellyfish_poly') {
        handleLoadJellyfishPreset();
      }
      setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
    };

    window.addEventListener('luct_open_hologram_fullscreen', onOpenHoloFs);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('luct_open_hologram_fullscreen', onOpenHoloFs);
    };
  }, [handleLoadJellyfishPreset]);

  // Cargar Preset de Escarabajo Sagrado con sus 9 Nodos
  const handleLoadScarabPreset = useCallback(() => {
    pushUndoSnapshot('Cargar Escarabajo Sagrado');
    pixelEditsRef.current = {};
    setLayers([
      {
        id: 'layer_main_1',
        name: '1. Escarabajo Sagrado',
        sourceType: 'preset',
        presetId: 'scarab_gold',
        customImageDataUrl: null,
        visible: true,
        posX: 0,
        posY: 0,
        posZ: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        scale: 1.0,
        extrusionMult: 1.0,
      },
    ]);
    setActiveLayerId('layer_main_1');
    const sNodes = createScarabExoskeleton9Nodes();
    exoNodesRef.current = sNodes;
    setExoNodes(sNodes);
    setSelectedBoneId('bone_sun_disc');
    setConnectNodeAId('bone_thorax_5');
    setConnectNodeBId('bone_head_pronotum');
    setExoKeyframes(createDefaultScarabKeyframes());
    setActorName('Escarabajo Titiritero 3D');
    setOpenDropdown(null);
    showToast('Escarabajo Sagrado cargado con su Exoesqueleto de 9 Nodos.');
  }, [pushUndoSnapshot]);

  // Cargar Preset de Muñeco Anatómico Pepe 4K (Unión de las 3 Imágenes: Cuerpo + Pulmones + Corazón)
  const handleLoadPepe3OrganPreset = useCallback(() => {
    pushUndoSnapshot('Cargar Muñeco Anatómico Pepe 4K (3 Capas)');
    pixelEditsRef.current = {};
    setRemoveBg(true);
    setBgRemoveMode('white_bg');
    setPixelStyle('cubic_micro_voxel');
    setResolution(192);
    setLayers([
      {
        id: 'layer_pepe_body_1',
        name: '1. Cuerpo Muscular 4K (Nv.0)',
        sourceType: 'custom_image',
        presetId: 'portrait_relief',
        customImageDataUrl: '/assets/aistudio/01M5R02XWSMQCBV7XB1RMH9F4P_9039d26d.png',
        visible: true,
        posX: 0,
        posY: 0,
        posZ: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        scale: 1.0,
        extrusionMult: 1.0,
      },
      {
        id: 'layer_pepe_lungs_2',
        name: '2. Pulmones Expansión ((3/4)²)',
        sourceType: 'custom_image',
        presetId: 'portrait_relief',
        customImageDataUrl: '/assets/aistudio/image_3bbbf846.png',
        visible: true,
        posX: 0,
        posY: 0.42,
        posZ: 0.14,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        scale: 0.28,
        extrusionMult: 0.85,
      },
      {
        id: 'layer_pepe_heart_3',
        name: '3. Corazón Pálpito ((3/4)³)',
        sourceType: 'custom_image',
        presetId: 'portrait_relief',
        customImageDataUrl: '/assets/aistudio/image_2519e8fe.png',
        visible: true,
        posX: 0.06,
        posY: 0.36,
        posZ: 0.24,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        scale: 0.15,
        extrusionMult: 0.9,
      },
    ]);
    setActiveLayerId('layer_pepe_body_1');
    setActorName('Muñeco Anatómico Pepe 4K (3 Capas)');
    setOpenDropdown(null);
    showToast(
      'Muñeco Anatómico 4K cargado en 3 capas (Cuerpo + Pulmones + Corazón) a resolución 192 y textura Voxeles.'
    );
  }, [pushUndoSnapshot]);

  // Cargar Preset de Estudio: Bebé en Útero Holográfico (1 Sola Forma Unificada Sin Recortes + Memoria P-A-L-P-I-T-A-R)
  const handleLoadUteroHolograficoPreset = useCallback(() => {
    pushUndoSnapshot('Cargar EL BEBÉ (TO BE) PALPITAR · Forma Única Sin Recortes');
    pixelEditsRef.current = {};
    setResolution(128);
    setPixelStyle('polygonal_holo_mesh');
    setColorMode('rgb_deep');
    setRemoveBg(false);
    setInvertRelief(false);
    setExtrusionDepth(0.68);
    setEnableDesfasadaShadows(false);
    setShadowMode('harmonic_3_4_and_mirror');
    setIsMemoryEffectsPlaying(true);

    const uteroSubLayers = createUteroHolograficoSubLayers();
    setLayers(uteroSubLayers);
    setActiveLayerId(uteroSubLayers[0].id);

    const uteroBones = createUteroExoskeleton9Nodes();
    exoNodesRef.current = uteroBones;
    setExoNodes(uteroBones);
    setSelectedBoneId(uteroBones[0].id);
    setConnectNodeAId(uteroBones[0].id);
    setConnectNodeBId(uteroBones[1].id);
    setExoKeyframes(createDefaultUteroKeyframes());
    setIsPlayingSlowMo(false);
    setIsPlayingCycle(false);
    setActorName('EL BEBÉ (TO BE) PALPITAR · Útero Holográfico (Forma Única)');
    setOpenDropdown(null);
    showToast(
      '💓 "EL BEBÉ (TO BE) PALPITAR": Forma única sin recortes cargada con Memoria de Movimiento P-A-L-P-I-T-A-R (8+1=9 Bits).'
    );
  }, [pushUndoSnapshot]);

  // Dividir la capa activa en 3 Sub-Capas Simbióticas con Esferas de Recuerdo independientes
  const handleSplitActiveLayerIntoSubLayers = useCallback(() => {
    const target = layers.find((l) => l.id === activeLayerId) || layers[0];
    if (!target) return;
    pushUndoSnapshot(`Dividir "${target.name}" en 3 Sub-Capas Simbióticas`);
    const baseName = target.name.replace(/^\d+\.\s*/, '').replace(/^Sub-Capa\s*\d+\s*·\s*/i, '');
    const tNow = Date.now();
    const sub1: HologramPartLayer = {
      ...target,
      id: `sub_shell_${tNow}`,
      name: `Sub-Capa 1 · Cúpula Exterior (${baseName})`,
      posZ: Number((target.posZ - 0.08).toFixed(2)),
      extrusionMult: 1.05,
      subLayerFilter: 'womb_shell',
      effectOrbId: 'orb_amniotic_breath',
      effectArchetype: 'amniotic_breath',
      effectPosX: 0,
      effectPosY: 0,
      effectPosZ: -0.08,
      effectRotX: 0,
      effectRotY: 0,
      effectRotZ: 0,
      effectScale: 1.35,
      effectSpeed: 0.85,
      effectIntensity: 1.0,
      effectTriggerFrame: -1,
    };
    const sub2: HologramPartLayer = {
      ...target,
      id: `sub_cord_${tNow + 1}`,
      name: `Sub-Capa 2 · Puente Umbilical (${baseName})`,
      posZ: target.posZ,
      extrusionMult: 1.15,
      subLayerFilter: 'umbilical_placenta',
      effectOrbId: 'orb_umbilical_domino',
      effectArchetype: 'umbilical_domino',
      effectPosX: -0.18,
      effectPosY: 0.32,
      effectPosZ: 0.05,
      effectRotX: 0,
      effectRotY: 0,
      effectRotZ: -25,
      effectScale: 0.95,
      effectSpeed: 1.15,
      effectIntensity: 1.1,
      effectTriggerFrame: -1,
    };
    const sub3: HologramPartLayer = {
      ...target,
      id: `sub_core_${tNow + 2}`,
      name: `Sub-Capa 3 · Núcleo Vital (${baseName})`,
      posZ: Number((target.posZ + 0.06).toFixed(2)),
      extrusionMult: 1.25,
      subLayerFilter: 'fetus_core',
      effectOrbId: 'orb_utero_heartbeat',
      effectArchetype: 'utero_heartbeat',
      effectPosX: 0.05,
      effectPosY: -0.06,
      effectPosZ: 0.12,
      effectRotX: 0,
      effectRotY: 0,
      effectRotZ: 0,
      effectScale: 0.9,
      effectSpeed: 1.0,
      effectIntensity: 1.15,
      effectTriggerFrame: -1,
    };
    setLayers([sub1, sub2, sub3]);
    setActiveLayerId(sub3.id);
    setIsMemoryEffectsPlaying(true);
    showToast(
      `✨ "${baseName}" dividida en 3 Sub-Capas independientes, cada una con su propia Esfera de Recuerdo O(1).`
    );
  }, [layers, activeLayerId, pushUndoSnapshot]);

  // Invocar una Esfera de Recuerdo ("Intensamente") sobre la capa activa de forma independiente
  const handleInvokeOrbOnActiveLayer = useCallback(
    (orb: MemorySphereOrb) => {
      setLayers((prev) =>
        prev.map((l) =>
          l.id === activeLayerId
            ? {
                ...l,
                effectOrbId: orb.id,
                effectArchetype: orb.archetype,
                effectPosX: orb.posX,
                effectPosY: orb.posY,
                effectPosZ: orb.posZ,
                effectRotX: orb.rotX,
                effectRotY: orb.rotY,
                effectRotZ: orb.rotZ,
                effectScale: orb.scale,
                effectSpeed: orb.speed,
                effectIntensity: orb.intensity,
                effectTriggerFrame: orb.triggerFrame,
              }
            : l
        )
      );
      setIsMemoryEffectsPlaying(true);
      showToast(
        `🔮 Esfera "${orb.name}" (96 bytes) invocada de forma independiente en la capa activa.`
      );
    },
    [activeLayerId]
  );

  // Guardar la configuración matemática actual de la capa activa como una nueva Esfera de Recuerdo (96 bytes)
  const handleSaveCustomMemoryOrb = useCallback(() => {
    const target = layers.find((l) => l.id === activeLayerId) || layers[0];
    if (!target) return;
    const arch = target.effectArchetype || 'utero_heartbeat';
    const baseOrb =
      BUILTIN_MEMORY_SPHERE_ORBS.find((o) => o.archetype === arch) ||
      BUILTIN_MEMORY_SPHERE_ORBS[0];
    const cleanTitle =
      customOrbNameInput.trim() ||
      `Recuerdo #${savedMemoryOrbs.length + 1} (${baseOrb.name.slice(0, 18)})`;
    const newOrb: MemorySphereOrb = {
      id: `orb_custom_${Date.now()}`,
      name: cleanTitle,
      subtitle: `${baseOrb.subtitle} · Giro(${target.effectRotX || 0}°,${target.effectRotY || 0}°,${target.effectRotZ || 0}°)`,
      emoji: baseOrb.emoji,
      orbColorHex: baseOrb.orbColorHex,
      archetype: arch === 'none' ? 'utero_heartbeat' : arch,
      posX: Number((target.effectPosX ?? 0).toFixed(2)),
      posY: Number((target.effectPosY ?? 0).toFixed(2)),
      posZ: Number((target.effectPosZ ?? 0).toFixed(2)),
      rotX: target.effectRotX ?? 0,
      rotY: target.effectRotY ?? 0,
      rotZ: target.effectRotZ ?? 0,
      scale: Number((target.effectScale ?? 1.0).toFixed(2)),
      speed: Number((target.effectSpeed ?? 1.0).toFixed(2)),
      intensity: Number((target.effectIntensity ?? 1.0).toFixed(2)),
      triggerFrame: target.effectTriggerFrame ?? -1,
      mathEquation: baseOrb.mathEquation,
    };
    const nextOrbs = [newOrb, ...savedMemoryOrbs];
    setSavedMemoryOrbs(nextOrbs);
    setCustomOrbNameInput('');
    try {
      const customOnly = nextOrbs.filter((o) => o.id.startsWith('orb_custom_'));
      localStorage.setItem(MEMORY_ORBS_STORAGE_KEY, JSON.stringify(customOnly));
    } catch {
      // ignore storage quota
    }
    showToast(
      `🔮 Nueva Esfera de Recuerdo "${newOrb.name}" guardada en solo 96 bytes (Ecuación + Giro + Posición).`
    );
  }, [layers, activeLayerId, customOrbNameInput, savedMemoryOrbs]);

  // Subir foto para reemplazar la capa activa
  const handleReplaceActiveLayerImage = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (!dataUrl) return;
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      const img = new Image();
      img.onload = () => {
        imageCacheRef.current[dataUrl] = img;
        pushUndoSnapshot(`Subir foto a ${cleanName}`);
        const targetId = activeLayerId || layersRef.current[0]?.id;
        if (targetId) {
          delete pixelEditsRef.current[targetId];
        }
        const nextLayers = layersRef.current.map((l) =>
          l.id === targetId
            ? {
                ...l,
                name: cleanName,
                sourceType: 'custom_image' as const,
                customImageDataUrl: dataUrl,
                visible: true,
                subLayerFilter: 'all' as const,
              }
            : l
        );
        layersRef.current = nextLayers;
        setLayers(nextLayers);
        setActorName(cleanName);
        setOpenDropdown(null);
        setTimeout(() => {
          rebuildHologramGeometry();
        }, 16);
        showToast(`📸 Foto "${cleanName}" cargada en la capa activa.`);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Subir foto como una NUEVA CAPA ANIDADA
  const handleAddPhotoAsNewLayer = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (!dataUrl) return;
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      const newId = `layer_${Date.now()}`;
      const img = new Image();
      img.onload = () => {
        imageCacheRef.current[dataUrl] = img;
        pushUndoSnapshot(`Añadir capa ${cleanName}`);
        const newLayer: HologramPartLayer = {
          id: newId,
          name: `${layersRef.current.length + 1}. ${cleanName}`,
          sourceType: 'custom_image',
          presetId: 'jellyfish_poly',
          customImageDataUrl: dataUrl,
          visible: true,
          posX: 0,
          posY: 0,
          posZ: Number((0.12 * layersRef.current.length).toFixed(2)),
          rotX: 0,
          rotY: 0,
          rotZ: 0,
          scale: 1.0,
          extrusionMult: 1.0,
        };
        const nextLayers = [...layersRef.current, newLayer];
        layersRef.current = nextLayers;
        setLayers(nextLayers);
        setActiveLayerId(newId);
        setOpenDropdown(null);
        setTimeout(() => {
          rebuildHologramGeometry();
        }, 16);
        showToast(
          `📸 Nueva capa "${cleanName}" añadida para ensamblar en el holograma.`
        );
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Añadir capa procedural
  const handleAddProceduralLayer = (presetId: string, label: string) => {
    const newId = `layer_${Date.now()}`;
    pushUndoSnapshot(`Añadir pieza ${label}`);
    const newLayer: HologramPartLayer = {
      id: newId,
      name: `${layers.length + 1}. ${label}`,
      sourceType: 'preset',
      presetId,
      customImageDataUrl: null,
      visible: true,
      posX: 0,
      posY: 0,
      posZ: 0.15,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      scale: 0.75,
      extrusionMult: 1.0,
    };
    setLayers((prev) => [...prev, newLayer]);
    setActiveLayerId(newId);
    showToast(`Pieza "${label}" añadida como nueva capa.`);
  };

  const [isLayersHudPinned, setIsLayersHudPinned] = useState<boolean>(false);
  const [isLayersHudCollapsed, setIsLayersHudCollapsed] = useState<boolean>(false);

  // Subir MÚLTIPLES fotos a la vez por partes (cada archivo se convierte en una Capa independiente lista para ensamblar)
  const handleAddMultiplePhotosAsLayers = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files: File[] = Array.from(fileList);
    pushUndoSnapshot(`Subir ${files.length} partes como capas`);

    const defaultGroupOrder: AnatomicalPartGroupTag[] = [
      'torso',
      'cabeza',
      'brazo_izq',
      'brazo_der',
      'piernas',
      'item_objeto',
    ];

    Promise.all(
      files.map(
        (file, idx) =>
          new Promise<HologramPartLayer>((resolve) => {
            const reader = new FileReader();
            reader.onload = (ev) => {
              const dataUrl = ev.target?.result as string;
              const cleanName = file.name.replace(/\.[^/.]+$/, '');
              const newId = `layer_part_${Date.now()}_${idx}`;
              const groupTag = defaultGroupOrder[idx % defaultGroupOrder.length];
              const img = new Image();
              img.onload = () => {
                imageCacheRef.current[dataUrl] = img;
                resolve({
                  id: newId,
                  name: `${layersRef.current.length + idx + 1}. ${cleanName}`,
                  sourceType: 'custom_image',
                  presetId: 'jellyfish_poly',
                  customImageDataUrl: dataUrl,
                  visible: true,
                  posX: 0,
                  posY: 0,
                  posZ: Number(((layersRef.current.length + idx) * 0.08).toFixed(2)),
                  rotX: 0,
                  rotY: 0,
                  rotZ: 0,
                  scale: 1.0,
                  extrusionMult: 1.0,
                  anatomicalGroupTag: groupTag,
                  assignedVerbs: [],
                });
              };
              img.onerror = () => {
                resolve({
                  id: newId,
                  name: `${layersRef.current.length + idx + 1}. ${cleanName}`,
                  sourceType: 'custom_image',
                  presetId: 'jellyfish_poly',
                  customImageDataUrl: dataUrl,
                  visible: true,
                  posX: 0,
                  posY: 0,
                  posZ: Number(((layersRef.current.length + idx) * 0.08).toFixed(2)),
                  rotX: 0,
                  rotY: 0,
                  rotZ: 0,
                  scale: 1.0,
                  extrusionMult: 1.0,
                  anatomicalGroupTag: groupTag,
                  assignedVerbs: [],
                });
              };
              img.src = dataUrl;
            };
            reader.readAsDataURL(file);
          })
      )
    ).then((createdLayers) => {
      if (createdLayers.length === 0) return;
      const nextLayers = [...layersRef.current, ...createdLayers];
      layersRef.current = nextLayers;
      setLayers(nextLayers);
      setActiveLayerId(createdLayers[createdLayers.length - 1].id);
      setOpenDropdown(null);
      setTimeout(() => {
        rebuildHologramGeometry();
      }, 16);
      showToast(
        `📦 ${createdLayers.length} parte(s) subida(s) como Capas independientes listas para ensamblar o enviar a NPC.`
      );
    });
    e.target.value = '';
  };

  // CORTAR O COPIAR Y PEGAR LA SELECCIÓN ESFÉRICA 3D EN UNA NUEVA CAPA INDEPENDIENTE
  const handleCutOrCopySphereSelectionToNewLayer = (mode: 'cut' | 'copy') => {
    const targetLayer =
      layers.find((l) => l.id === activeLayerId) || layers[0];
    if (!targetLayer) return;

    const runtime = layerRuntimeMapRef.current[targetLayer.id];
    if (!runtime) {
      showToast('⚠️ No hay geometría activa en la capa actual para separar.');
      return;
    }

    pushUndoSnapshot(
      mode === 'cut'
        ? 'Cortar y Pegar Selección Esférica a Nueva Capa'
        : 'Copiar y Pegar Selección Esférica a Nueva Capa'
    );

    const posAttr = runtime.geometry.getAttribute(
      'position'
    ) as THREE.BufferAttribute;
    const count = posAttr.count;
    const cx = sphereCenter.x;
    const cy = sphereCenter.y;
    const cz = sphereCenter.z;
    const sR = Math.max(0.12, sphereRadius);
    const totalCells = resolution * resolution;

    // 1. Evaluar qué celdas de la grilla caen dentro de la selección activa (d <= R o d > R)
    const selectedCellMask = new Uint8Array(totalCells);
    let selectedVertCount = 0;

    for (let i = 0; i < count; i++) {
      const px = posAttr.getX(i);
      if (px > 500) continue;
      const py = posAttr.getY(i);
      const pz = posAttr.getZ(i);
      const d = Math.hypot(px - cx, py - cy, pz - cz);
      const isInside = d <= sR;
      const isSelected =
        sphereSelectionMode === 'inside' ? isInside : !isInside;

      if (isSelected) {
        const cellIdx = runtime.gridIndices[i];
        if (cellIdx >= 0 && cellIdx < totalCells) {
          selectedCellMask[cellIdx] = 1;
          selectedVertCount++;
        }
      }
    }

    if (selectedVertCount === 0) {
      showToast(
        '⚠️ Ningún píxel cae dentro de la Selección Esférica actual. Ajusta la posición o el Radio R de la esfera.'
      );
      return;
    }

    // 2. Crear nueva capa para la pieza pegada y preparar su búfer de píxeles
    const srcBuf = getOrCreateEditBuffer(targetLayer.id, resolution);
    const newLayerId = `layer_cut_${Date.now()}`;
    const newLayerErased = new Uint8Array(totalCells);
    const newLayerDeltaXYZ = new Float32Array(srcBuf.deltaXYZ);
    const newLayerVoxelScale = new Float32Array(srcBuf.voxelScale);
    const newLayerCustomRGB = new Uint8Array(srcBuf.customRGB);

    for (let cellIdx = 0; cellIdx < totalCells; cellIdx++) {
      const wasAlreadyErased = srcBuf.erased[cellIdx] === 1;
      const isCellSelected = selectedCellMask[cellIdx] === 1;

      if (wasAlreadyErased || !isCellSelected) {
        // En la nueva capa solo viven los píxeles seleccionados
        newLayerErased[cellIdx] = 1;
      } else {
        newLayerErased[cellIdx] = 0;
        // Si es CORTAR ('cut'), borramos el píxel de la capa origen para desprender la pieza
        if (mode === 'cut') {
          srcBuf.erased[cellIdx] = 1;
        }
      }
    }

    pixelEditsRef.current[newLayerId] = {
      deltaXYZ: newLayerDeltaXYZ,
      erased: newLayerErased,
      voxelScale: newLayerVoxelScale,
      customRGB: newLayerCustomRGB,
    };

    const actionLabel = mode === 'cut' ? 'Pieza Cortada' : 'Pieza Copiada';
    const pastedLayer: HologramPartLayer = {
      ...targetLayer,
      id: newLayerId,
      name: `${layers.length + 1}. ${targetLayer.name.replace(/^\d+\.\s*/, '')} (${actionLabel})`,
      posZ: Number((targetLayer.posZ + 0.04).toFixed(2)),
      anatomicalGroupTag: targetLayer.anatomicalGroupTag || 'item_objeto',
      assignedVerbs: targetLayer.assignedVerbs ? [...targetLayer.assignedVerbs] : [],
    };

    const nextLayers = [...layersRef.current, pastedLayer];
    layersRef.current = nextLayers;
    setLayers(nextLayers);
    setActiveLayerId(newLayerId);
    setIsLayersHudPinned(true);

    setTimeout(() => {
      rebuildHologramGeometry();
    }, 20);

    showToast(
      mode === 'cut'
        ? `✂️ ¡${selectedVertCount} píxeles CORTADOS de "${targetLayer.name}" y PEGADOS en la nueva capa "${pastedLayer.name}"! Ahora puedes moverla o darle Verbos en NPC.`
        : `📋 ¡${selectedVertCount} píxeles COPIADOS y PEGADOS en la nueva capa "${pastedLayer.name}"!`
    );
  };

  const handleCloneLayer = (layerId: string) => {
    pushUndoSnapshot('Clonar Capa');
    const target = layers.find((l) => l.id === layerId);
    if (!target) return;
    const newId = `layer_${Date.now()}`;
    const clonedLayer: HologramPartLayer = {
      ...target,
      id: newId,
      name: `${target.name} (Copia)`,
      posZ: target.posZ + 0.15,
    };
    const srcBuf = pixelEditsRef.current[layerId];
    if (srcBuf) {
      const totalCells = resolution * resolution;
      pixelEditsRef.current[newId] = {
        deltaXYZ: new Float32Array(srcBuf.deltaXYZ),
        erased: new Uint8Array(srcBuf.erased),
        voxelScale: new Float32Array(srcBuf.voxelScale),
        customRGB: new Uint8Array(srcBuf.customRGB),
      };
    }
    setLayers((prev) => [...prev, clonedLayer]);
    setActiveLayerId(newId);
    rebuildHologramGeometry();
    showToast(`Capa "${target.name}" clonada con éxito.`);
  };

  const handleInvertLayerDepth = (layerId: string) => {
    pushUndoSnapshot('Invertir Profundidad de Capa (Cierre Hemisferios)');
    const editBuf = getOrCreateEditBuffer(layerId, resolution);
    const totalCells = resolution * resolution;
    for (let i = 0; i < totalCells; i++) {
      editBuf.deltaXYZ[i * 3 + 2] = -editBuf.deltaXYZ[i * 3 + 2];
    }
    rebuildHologramGeometry();
    showToast('Profundidad Z de la capa invertida para cierre simétrico de hemisferios.');
  };

  const handleDeleteLayer = (layerId: string) => {
    if (layers.length <= 1) {
      showToast('No puedes eliminar la única capa activa.');
      return;
    }
    pushUndoSnapshot('Eliminar Capa');
    delete pixelEditsRef.current[layerId];
    const next = layers.filter((l) => l.id !== layerId);
    setLayers(next);
    if (activeLayerId === layerId) {
      setActiveLayerId(next[0].id);
    }
    rebuildHologramGeometry();
    showToast('Capa eliminada.');
  };

  // ─── 🧵 HERRAMIENTA DE TEJIDO / COSER 2 CAPAS AL CENTRO PASO A PASO (CADA CLIC ATRAE GRADUALMENTE AL CENTRO SIN SEPARAR) ───
  const handleStitchTwoLayersAtCenterPoint = useCallback(() => {
    const currentLayers = layersRef.current;
    const layerAId = sewLayerAId || activeLayerId;
    const fallbackB = currentLayers.find((l) => l.id !== layerAId)?.id || layerAId;
    const layerBId = sewLayerBId && sewLayerBId !== layerAId ? sewLayerBId : fallbackB;

    const layerA = currentLayers.find((l) => l.id === layerAId);
    const layerB = currentLayers.find((l) => l.id === layerBId);
    if (!layerA || !layerB) {
      showToast('Selecciona al menos 2 piezas/capas para coser.');
      return;
    }

    pushUndoSnapshot(`Coser "${layerA.name}" + "${layerB.name}" al Centro (Paso gradual)`);

    const halfW = Math.max(0.12, sewRectWidth * 0.5);
    const halfH = Math.max(0.12, sewRectHeight * 0.5);
    const cx = sewRectCenterX;
    const cy = sewRectCenterY;
    // Cada clic atrae de a poco (entre 8% y 28% por clic según el deslizador) para estirar suavemente sin desgarrar
    const stepPull = Math.max(0.08, Math.min(0.28, sewStitchTension * 0.25));
    const span = 2.4;
    const halfSpan = span * 0.5;
    const dummyVoxel = new THREE.Object3D();

    let stitchedVerticesCount = 0;
    const targetList = layerA.id === layerB.id ? [layerA] : [layerA, layerB];

    targetList.forEach((targetL) => {
      const editBuf = getOrCreateEditBuffer(targetL.id, resolution);
      const scale = Math.max(0.15, targetL.scale || 1.0);
      const runtime = layerRuntimeMapRef.current[targetL.id];

      for (let gy = 0; gy < resolution; gy++) {
        const localBaseY = halfSpan - (gy / Math.max(1, resolution - 1)) * span;
        for (let gx = 0; gx < resolution; gx++) {
          const cellIdx = gy * resolution + gx;
          if (editBuf.erased[cellIdx] === 1) continue;

          const localBaseX = -halfSpan + (gx / Math.max(1, resolution - 1)) * span;
          const k0 = cellIdx * 3;
          const k1 = k0 + 1;

          // Posición actual real del punto en coordenadas de su capa y en el espacio global
          const curLocalX = localBaseX + editBuf.deltaXYZ[k0];
          const curLocalY = localBaseY + editBuf.deltaXYZ[k1];
          const curWorldX = targetL.posX + curLocalX * scale;
          const curWorldY = targetL.posY + curLocalY * scale;

          const dxCenter = cx - curWorldX;
          const dyCenter = cy - curWorldY;

          // Distancia normalizada al marco rectangular de costura (con transición suave afuera para nunca separar ni romper bordes)
          const normX = Math.abs(dxCenter) / halfW;
          const normY = Math.abs(dyCenter) / halfH;
          const boxDist = Math.max(normX, normY);
          if (boxDist > 1.65) continue;

          let envelope = 1.0;
          if (boxDist > 1.0) {
            const tOut = (boxDist - 1.0) / 0.65;
            envelope = Math.max(0, 1.0 - tOut * tOut * (3.0 - 2.0 * tOut));
          }

          // Los extremos dentro del rectángulo se estiran más hacia el centro para ir cerrando la costura de a poco
          const radialNorm = Math.min(1.0, Math.hypot(normX, normY));
          const edgeBoost = 0.45 + 0.55 * radialNorm;
          const pullFactor = stepPull * envelope * edgeBoost;

          const nextWorldX = curWorldX + dxCenter * pullFactor;
          const nextWorldY = curWorldY + dyCenter * pullFactor;

          const nextLocalX = (nextWorldX - targetL.posX) / scale;
          const nextLocalY = (nextWorldY - targetL.posY) / scale;

          editBuf.deltaXYZ[k0] = nextLocalX - localBaseX;
          editBuf.deltaXYZ[k1] = nextLocalY - localBaseY;
          stitchedVerticesCount++;
        }
      }

      // Actualizar inmediatamente los vértices en GPU (0 ms lag) sin esperar reconstrucción pesada
      if (runtime) {
        const posAttr = runtime.geometry.getAttribute('position') as THREE.BufferAttribute;
        const instMesh = runtime.instancedVoxelMesh;
        const vScales = runtime.voxelScales;
        for (let i = 0; i < posAttr.count; i++) {
          const cellIdx = runtime.gridIndices[i];
          const gx = cellIdx % resolution;
          const gy = Math.floor(cellIdx / resolution);
          const localBaseX = -halfSpan + (gx / Math.max(1, resolution - 1)) * span;
          const localBaseY = halfSpan - (gy / Math.max(1, resolution - 1)) * span;
          const nx = localBaseX + editBuf.deltaXYZ[cellIdx * 3];
          const ny = localBaseY + editBuf.deltaXYZ[cellIdx * 3 + 1];
          const nz = posAttr.getZ(i);

          runtime.restPositions[i * 3] = nx;
          runtime.restPositions[i * 3 + 1] = ny;
          runtime.exoDeformedPositions[i * 3] = nx;
          runtime.exoDeformedPositions[i * 3 + 1] = ny;
          posAttr.setXYZ(i, nx, ny, nz);
          if (instMesh) {
            dummyVoxel.position.set(nx, ny, nz);
            dummyVoxel.scale.setScalar(vScales[i] || 1.0);
            dummyVoxel.updateMatrix();
            instMesh.setMatrixAt(i, dummyVoxel.matrix);
          }
        }
        runtime.isDisplaced = true;
        posAttr.needsUpdate = true;
        if (instMesh) instMesh.instanceMatrix.needsUpdate = true;
      }
    });

    // Acercar también gradualmente la profundidad Z entre ambas capas hacia el plano de costura
    const midZ = Number(((layerA.posZ + layerB.posZ) * 0.5).toFixed(2));
    const stitchPoint = { x: cx, y: cy, z: midZ };
    const nextLayers = currentLayers.map((l) => {
      if (l.id === layerA.id) {
        const nextZ = Number((l.posZ + (midZ - l.posZ) * stepPull * 0.5).toFixed(3));
        return {
          ...l,
          posZ: nextZ,
          stitchedPartnerLayerId: layerB.id,
          stitchedPointXYZ: stitchPoint,
          symbioticDualCells: [
            {
              cellId: layerA.id,
              name: layerA.name,
              effectArchetype: layerA.effectArchetype || 'utero_heartbeat',
              assignedVerbs: layerA.assignedVerbs || ['PALPITAR'],
            },
            {
              cellId: layerB.id,
              name: layerB.name,
              effectArchetype: layerB.effectArchetype || 'amniotic_breath',
              assignedVerbs: layerB.assignedVerbs || ['RESPIRAR'],
            },
          ],
        };
      }
      if (l.id === layerB.id) {
        const nextZ = Number((l.posZ + (midZ - l.posZ) * stepPull * 0.5).toFixed(3));
        return {
          ...l,
          posZ: nextZ,
          stitchedPartnerLayerId: layerA.id,
          stitchedPointXYZ: stitchPoint,
        };
      }
      return l;
    });

    layersRef.current = nextLayers;
    setLayers(nextLayers);
    needsRenderRef.current = true;
    showToast(
      `🧵 Paso de costura aplicado (+${Math.round(stepPull * 100)}% hacia el centro): ${stitchedVerticesCount} puntos atraídos. Haz otro clic para acercarlos más.`
    );
  }, [
    sewLayerAId,
    sewLayerBId,
    activeLayerId,
    sewRectWidth,
    sewRectHeight,
    sewRectCenterX,
    sewRectCenterY,
    sewStitchTension,
    resolution,
    getOrCreateEditBuffer,
    pushUndoSnapshot,
  ]);
  stitchActionRef.current = handleStitchTwoLayersAtCenterPoint;

  // Soltar / relajar costura de las capas seleccionadas
  const handleUnstitchLayers = useCallback(() => {
    const currentLayers = layersRef.current;
    const layerAId = sewLayerAId || activeLayerId;
    const fallbackB = currentLayers.find((l) => l.id !== layerAId)?.id || layerAId;
    const layerBId = sewLayerBId && sewLayerBId !== layerAId ? sewLayerBId : fallbackB;

    pushUndoSnapshot('Soltar Costura de Capas');
    [layerAId, layerBId].forEach((lid) => {
      const editBuf = getOrCreateEditBuffer(lid, resolution);
      for (let i = 0; i < editBuf.deltaXYZ.length; i += 3) {
        editBuf.deltaXYZ[i] *= 0.5;
        editBuf.deltaXYZ[i + 1] *= 0.5;
      }
    });
    rebuildHologramGeometry();
    showToast('🔄 Costura relajada un 50% hacia su forma original.');
  }, [sewLayerAId, sewLayerBId, activeLayerId, resolution, getOrCreateEditBuffer, pushUndoSnapshot, rebuildHologramGeometry]);

  // ─── 🏺 TÉCNICAS DE ALFARERO (SEPARAR PUNTOS, VOLVER A UNIR, CURVAR EN VOLUMEN, PULIR/ALISAR RELIEVE) ───
  const handlePotterSculptAction = useCallback(
    (action: 'separate_points' | 'rejoin_points' | 'curve_dome' | 'polish_smooth') => {
      const runtime = layerRuntimeMapRef.current[activeLayerId];
      if (!runtime) return;

      const labelMap = {
        separate_points: 'Separar Puntos (Abrir Materia)',
        rejoin_points: 'Volver a Unir Puntos (Compactar)',
        curve_dome: 'Curvar Volumen (Torno Alfarero)',
        polish_smooth: 'Pulir y Suavizar Relieve',
      };
      pushUndoSnapshot(labelMap[action]);

      const editBuf = getOrCreateEditBuffer(activeLayerId, resolution);
      const posAttr = runtime.geometry.getAttribute('position') as THREE.BufferAttribute;
      const instMesh = runtime.instancedVoxelMesh;
      const vScales = runtime.voxelScales;
      const dummyVoxel = new THREE.Object3D();

      const useSphere = activeTool === 'sphere_selector' || sphereSelectorEnabledRef.current;
      const sCenter = sphereCenterRef.current;
      const sRadius = Math.max(0.12, sphereRadiusRef.current);
      const sMode = sphereSelectionModeRef.current;

      if (action === 'polish_smooth') {
        const copyDelta = new Float32Array(editBuf.deltaXYZ);
        for (let y = 1; y < resolution - 1; y++) {
          for (let x = 1; x < resolution - 1; x++) {
            const idx = y * resolution + x;
            if (editBuf.erased[idx] === 1) continue;
            let sx = 0, sy = 0, sz = 0, cnt = 0;
            for (let ky = -1; ky <= 1; ky++) {
              for (let kx = -1; kx <= 1; kx++) {
                const nIdx = (y + ky) * resolution + (x + kx);
                if (editBuf.erased[nIdx] === 1) continue;
                sx += copyDelta[nIdx * 3];
                sy += copyDelta[nIdx * 3 + 1];
                sz += copyDelta[nIdx * 3 + 2];
                cnt++;
              }
            }
            if (cnt > 0) {
              editBuf.deltaXYZ[idx * 3] = editBuf.deltaXYZ[idx * 3] * 0.35 + (sx / cnt) * 0.65;
              editBuf.deltaXYZ[idx * 3 + 1] = editBuf.deltaXYZ[idx * 3 + 1] * 0.35 + (sy / cnt) * 0.65;
              editBuf.deltaXYZ[idx * 3 + 2] = editBuf.deltaXYZ[idx * 3 + 2] * 0.25 + (sz / cnt) * 0.75;
            }
          }
        }
        rebuildHologramGeometry();
        showToast('✨ Relieve pulido y suavizado como arcilla.');
        return;
      }

      const pivotX = useSphere ? sCenter.x : 0;
      const pivotY = useSphere ? sCenter.y : 0;
      const maxSpanR = useSphere ? sRadius : 1.25;

      for (let i = 0; i < posAttr.count; i++) {
        const cx = posAttr.getX(i);
        if (cx > 500) continue;
        const cy = posAttr.getY(i);
        const cz = posAttr.getZ(i);

        if (useSphere) {
          const dSphere = Math.hypot(cx - sCenter.x, cy - sCenter.y, cz - sCenter.z);
          if (sMode === 'inside' && dSphere > sRadius) continue;
          if (sMode === 'outside' && dSphere <= sRadius) continue;
        }

        const cellIdx = runtime.gridIndices[i];
        const rx = cx - pivotX;
        const ry = cy - pivotY;
        const rDist = Math.hypot(rx, ry);

        let stepDx = 0;
        let stepDy = 0;
        let stepDz = 0;

        if (action === 'separate_points') {
          stepDx = rx * 0.12;
          stepDy = ry * 0.12;
        } else if (action === 'rejoin_points') {
          stepDx = -rx * 0.12;
          stepDy = -ry * 0.12;
        } else if (action === 'curve_dome') {
          const normR = Math.min(1.2, rDist / Math.max(0.15, maxSpanR));
          // Curvatura de alfarero: aboveda el centro hacia +Z y curva suavemente los bordes hacia -Z
          stepDz = Math.cos(normR * Math.PI * 0.65) * 0.09;
          stepDx = -rx * 0.04 * normR;
          stepDy = -ry * 0.04 * normR;
        }

        const nx = cx + stepDx;
        const ny = cy + stepDy;
        const nz = cz + stepDz;

        editBuf.deltaXYZ[cellIdx * 3] += stepDx;
        editBuf.deltaXYZ[cellIdx * 3 + 1] += stepDy;
        editBuf.deltaXYZ[cellIdx * 3 + 2] += stepDz;

        runtime.restPositions[i * 3] = nx;
        runtime.restPositions[i * 3 + 1] = ny;
        runtime.restPositions[i * 3 + 2] = nz;
        runtime.exoDeformedPositions[i * 3] = nx;
        runtime.exoDeformedPositions[i * 3 + 1] = ny;
        runtime.exoDeformedPositions[i * 3 + 2] = nz;

        posAttr.setXYZ(i, nx, ny, nz);
        if (instMesh) {
          dummyVoxel.position.set(nx, ny, nz);
          dummyVoxel.scale.setScalar(vScales[i] || 1.0);
          dummyVoxel.updateMatrix();
          instMesh.setMatrixAt(i, dummyVoxel.matrix);
        }
      }

      runtime.isDisplaced = true;
      posAttr.needsUpdate = true;
      if (instMesh) instMesh.instanceMatrix.needsUpdate = true;
      needsRenderRef.current = true;
      showToast(`🏺 ${labelMap[action]} aplicado.`);
    },
    [activeLayerId, activeTool, resolution, getOrCreateEditBuffer, pushUndoSnapshot, rebuildHologramGeometry]
  );

  // ─── 🔗 COMBINAR HACIA ABAJO / COMBINAR CAPAS VISIBLES (MODO SIMBIÓTICO 2 CÉLULAS CON MOVIMIENTO SEPARADO O FUSIÓN) ───
  const handleMergeLayersSymbiotic = (
    mode: 'merge_down' | 'merge_visible',
    keepSeparateCellMovements: boolean = true
  ) => {
    const activeIdx = layers.findIndex((l) => l.id === activeLayerId);
    let targetLayersToMerge: HologramPartLayer[] = [];

    if (mode === 'merge_down') {
      if (layers.length < 2) {
        showToast('Se requieren al menos 2 capas para Combinar Hacia Abajo.');
        return;
      }
      const partnerIdx = activeIdx < layers.length - 1 ? activeIdx + 1 : activeIdx - 1;
      targetLayersToMerge = [layers[activeIdx], layers[partnerIdx]].filter(Boolean);
    } else {
      targetLayersToMerge = layers.filter((l) => l.visible);
      if (targetLayersToMerge.length < 2) {
        showToast('Activa la visibilidad de al menos 2 capas para Combinar Capas Visibles.');
        return;
      }
    }

    pushUndoSnapshot(
      mode === 'merge_down'
        ? 'Combinar Capa Hacia Abajo (Unión Celular)'
        : 'Combinar Capas Visibles (Unión Celular)'
    );

    const primaryLayer = targetLayersToMerge[0];
    const primaryBuf = getOrCreateEditBuffer(primaryLayer.id, resolution);
    const totalCells = resolution * resolution;
    const span = 2.4;

    // Colectar descriptores de células independientes para mantener sus movimientos por separado
    const combinedCells: Array<{
      cellId: string;
      name: string;
      effectArchetype?: MemoryEffectArchetype;
      assignedVerbs?: string[];
    }> = [];
    const combinedVerbs = new Set<string>();

    targetLayersToMerge.forEach((srcLayer, idx) => {
      combinedCells.push({
        cellId: srcLayer.id,
        name: srcLayer.name,
        effectArchetype:
          srcLayer.effectArchetype && srcLayer.effectArchetype !== 'none'
            ? srcLayer.effectArchetype
            : idx % 2 === 0
            ? 'utero_heartbeat'
            : 'amniotic_breath',
        assignedVerbs: srcLayer.assignedVerbs || (idx % 2 === 0 ? ['PALPITAR'] : ['CAMINAR']),
      });
      (srcLayer.assignedVerbs || []).forEach((v) => combinedVerbs.add(v));
    });

    if (keepSeparateCellMovements) {
      // UNIÓN DE 2 CÉLULAS EN 1 NUDO CENTRAL MANTENIENDO MOVIMIENTOS POR SEPARADO:
      // Ambas capas quedan cosidas al mismo nudo de anclaje pero cada célula conserva su propio canal de movimiento
      const mergedIds = new Set(targetLayersToMerge.map((l) => l.id));
      const stitchCenter = { x: sewRectCenterX, y: sewRectCenterY, z: primaryLayer.posZ };
      const updated = layers.map((l, idx) => {
        if (!mergedIds.has(l.id)) return l;
        return {
          ...l,
          name: l.name.includes('🔗') ? l.name : `🔗 ${l.name}`,
          stitchedPartnerLayerId: primaryLayer.id,
          stitchedPointXYZ: stitchCenter,
          effectArchetype:
            l.effectArchetype && l.effectArchetype !== 'none'
              ? l.effectArchetype
              : idx % 2 === 0
              ? 'utero_heartbeat'
              : 'amniotic_breath',
          symbioticDualCells: combinedCells,
          assignedVerbs: Array.from(combinedVerbs),
        };
      });
      layersRef.current = updated;
      setLayers(updated);
      setIsMemoryEffectsPlaying(true);
      rebuildHologramGeometry();
      showToast(
        `🧬 ${targetLayersToMerge.length} Capas unidas como Células Simbióticas en 1 nudo: cada célula mantiene su propio movimiento independiente activo.`
      );
      return;
    }

    // Fusión física de vóxeles hacia la capa base conservando el registro celular
    for (let m = 1; m < targetLayersToMerge.length; m++) {
      const secLayer = targetLayersToMerge[m];
      const secBuf = getOrCreateEditBuffer(secLayer.id, resolution);
      const secRt = layerRuntimeMapRef.current[secLayer.id];
      const offsetX = secLayer.posX - primaryLayer.posX;
      const offsetY = secLayer.posY - primaryLayer.posY;
      const offsetZ = secLayer.posZ - primaryLayer.posZ;

      for (let i = 0; i < totalCells; i++) {
        if (secBuf.erased[i] === 1) continue;
        // Transferir píxeles pintados o de la geometría secundaria hacia los huecos o encima de la capa receptora
        if (secBuf.customRGB[i * 4 + 3] === 1) {
          primaryBuf.erased[i] = 0;
          primaryBuf.customRGB[i * 4] = secBuf.customRGB[i * 4];
          primaryBuf.customRGB[i * 4 + 1] = secBuf.customRGB[i * 4 + 1];
          primaryBuf.customRGB[i * 4 + 2] = secBuf.customRGB[i * 4 + 2];
          primaryBuf.customRGB[i * 4 + 3] = 1;
          primaryBuf.deltaXYZ[i * 3] = secBuf.deltaXYZ[i * 3] + offsetX;
          primaryBuf.deltaXYZ[i * 3 + 1] = secBuf.deltaXYZ[i * 3 + 1] + offsetY;
          primaryBuf.deltaXYZ[i * 3 + 2] = secBuf.deltaXYZ[i * 3 + 2] + offsetZ;
        } else if (secRt && secRt.vertexIndexGrid && secRt.vertexIndexGrid[i] >= 0) {
          const vIdx = secRt.vertexIndexGrid[i];
          const rByte = Math.round((secRt.baseColors[vIdx * 3] || 0.2) * 255);
          const gByte = Math.round((secRt.baseColors[vIdx * 3 + 1] || 0.8) * 255);
          const bByte = Math.round((secRt.baseColors[vIdx * 3 + 2] || 0.9) * 255);
          primaryBuf.erased[i] = 0;
          primaryBuf.customRGB[i * 4] = rByte;
          primaryBuf.customRGB[i * 4 + 1] = gByte;
          primaryBuf.customRGB[i * 4 + 2] = bByte;
          primaryBuf.customRGB[i * 4 + 3] = 1;
          primaryBuf.deltaXYZ[i * 3] = secBuf.deltaXYZ[i * 3] + offsetX;
          primaryBuf.deltaXYZ[i * 3 + 1] = secBuf.deltaXYZ[i * 3 + 1] + offsetY;
          primaryBuf.deltaXYZ[i * 3 + 2] = secBuf.deltaXYZ[i * 3 + 2] + offsetZ;
        }
      }
      delete pixelEditsRef.current[secLayer.id];
    }

    const removedIds = new Set(targetLayersToMerge.slice(1).map((l) => l.id));
    const remainingLayers = layers
      .filter((l) => !removedIds.has(l.id))
      .map((l) =>
        l.id === primaryLayer.id
          ? {
              ...l,
              name: `${l.name.replace(/\s*\(Combinada\)/g, '')} (Combinada ${targetLayersToMerge.length} Células)`,
              symbioticDualCells: combinedCells,
              assignedVerbs: Array.from(combinedVerbs),
            }
          : l
      );

    void span;
    layersRef.current = remainingLayers;
    setLayers(remainingLayers);
    setActiveLayerId(primaryLayer.id);
    rebuildHologramGeometry();
    showToast(
      `✅ ${targetLayersToMerge.length} capas combinadas en "${primaryLayer.name}" preservando ${combinedCells.length} células simbióticas.`
    );
  };

  // Clonar el estado plástico actual de píxeles/vóxeles de todas las capas
  const cloneCurrentPlasticEdits = () => {
    const snapshot: Record<
      string,
      {
        deltaXYZ: Float32Array;
        erased: Uint8Array;
        voxelScale: Float32Array;
        customRGB: Uint8Array;
      }
    > = {};
    Object.entries(pixelEditsRef.current).forEach(([lid, buf]) => {
      snapshot[lid] = {
        deltaXYZ: new Float32Array(buf.deltaXYZ),
        erased: new Uint8Array(buf.erased),
        voxelScale: new Float32Array(buf.voxelScale),
        customRGB: new Uint8Array(buf.customRGB),
      };
    });
    return snapshot;
  };

  // Capturar la postura actual del Exoesqueleto + Aprendizaje Plástico Acumulativo desde la pose anterior
  const handleCaptureExoKeyframe = () => {
    const prevKf =
      exoKeyframes.length > 0 ? exoKeyframes[exoKeyframes.length - 1] : null;

    const states: Record<
      string,
      { dx: number; dy: number; dz: number; rotZDeg: number }
    > = {};

    exoNodes.forEach((n) => {
      const prevState = prevKf?.nodeStates[n.id];
      const isCurrentlyUntouched =
        Math.abs(n.dx) < 1e-4 &&
        Math.abs(n.dy) < 1e-4 &&
        Math.abs(n.dz) < 1e-4 &&
        Math.abs(n.rotZDeg) < 1e-4;

      if (plasticPoseLearning && prevState && isCurrentlyUntouched) {
        // Si el nodo no fue reiniciado manualmente, conserva la memoria plástica del fotograma anterior
        states[n.id] = { ...prevState };
      } else {
        states[n.id] = {
          dx: Number(n.dx.toFixed(3)),
          dy: Number(n.dy.toFixed(3)),
          dz: Number(n.dz.toFixed(3)),
          rotZDeg: Number(n.rotZDeg.toFixed(2)),
        };
      }
    });

    // Combinar memoria plástica de píxeles/trazos sinápticos del fotograma anterior con el actual
    const currentPlastic = cloneCurrentPlasticEdits();
    if (plasticPoseLearning && prevKf?.plasticEditsByLayer) {
      Object.entries(prevKf.plasticEditsByLayer).forEach(([lid, prevBuf]) => {
        if (!currentPlastic[lid]) {
          currentPlastic[lid] = {
            deltaXYZ: new Float32Array(prevBuf.deltaXYZ),
            erased: new Uint8Array(prevBuf.erased),
            voxelScale: new Float32Array(prevBuf.voxelScale),
            customRGB: new Uint8Array(prevBuf.customRGB),
          };
        }
      });
    }

    const poseNumber = exoKeyframes.length + 1;
    const newKf: ExoKeyframe = {
      id: `kf_${Date.now()}`,
      name: `Pose ${poseNumber} · ${
        plasticPoseLearning && prevKf
          ? `Plástica (+Pose ${poseNumber - 1})`
          : 'Personalizada'
      }`,
      nodeStates: states,
      plasticEditsByLayer: currentPlastic,
      inheritedFromPoseName:
        plasticPoseLearning && prevKf ? prevKf.name : undefined,
    };

    setExoKeyframes((prev) => [...prev, newKf]);
    // Mantener la postura activa en los nodos para que la siguiente pose continúe aprendiendo sobre esta
    setExoNodes((prev) =>
      prev.map((n) => (states[n.id] ? { ...n, ...states[n.id] } : n))
    );
    showToast(
      plasticPoseLearning && prevKf
        ? `Capturada "${newKf.name}" con aprendizaje plástico heredado de Pose ${poseNumber - 1}.`
        : `Fotograma "${newKf.name}" guardado para interpolación Slow-Motion.`
    );
  };

  // PAUSA GENERAL MAESTRA: Detiene en el acto toda rotación (360° y Axial), Slow-Motion (504), Ondeo y Pálpito
  const handleMasterPauseAll = useCallback(() => {
    autoRotateRef.current = false;
    setAutoRotate(false);
    isPotterWheelRotatingRef.current = false;
    setIsPotterWheelRotating(false);
    setIsPlayingSlowMo(false);
    isPlayingCycleRef.current = false;
    setIsPlayingCycle(false);
    isMemoryEffectsPlayingRef.current = false;
    setIsMemoryEffectsPlaying(false);

    if (controlsRef.current) {
      controlsRef.current.autoRotate = false;
      controlsRef.current.update();
    }
    applyExoskeletonToLayerGeometries(exoNodesRef.current);
    showToast(
      '⏸ PAUSA GENERAL EJECUTADA: Todos los giros, ondas y fotogramas están 100% detenidos.'
    );
  }, [applyExoskeletonToLayerGeometries]);

  // Aplicar un Fotograma Clave específico (incluyendo su memoria plástica de píxeles y huesos de forma síncrona)
  const handleApplyKeyframe = (kf: ExoKeyframe, kfIndex?: number) => {
    setIsPlayingSlowMo(false);
    isMemoryEffectsPlayingRef.current = false;
    setIsMemoryEffectsPlaying(false);

    const nextNodes = exoNodesRef.current.map((n) => {
      const st = kf.nodeStates[n.id];
      return st ? { ...n, ...st } : { ...n, dx: 0, dy: 0, dz: 0, rotZDeg: 0 };
    });
    exoNodesRef.current = nextNodes;
    setExoNodes(nextNodes);

    if (typeof kfIndex === 'number' && exoKeyframes.length > 0) {
      const targetStep = Math.floor((kfIndex / exoKeyframes.length) * 504);
      pulseStep504Ref.current = targetStep;
      setPulseStep504(targetStep);
    }

    if (kf.plasticEditsByLayer && Object.keys(kf.plasticEditsByLayer).length > 0) {
      Object.entries(kf.plasticEditsByLayer).forEach(([lid, snap]) => {
        pixelEditsRef.current[lid] = {
          deltaXYZ: new Float32Array(snap.deltaXYZ),
          erased: new Uint8Array(snap.erased),
          voxelScale: new Float32Array(snap.voxelScale),
          customRGB: new Uint8Array(snap.customRGB),
        };
      });
    } else {
      // Si la pose no tiene ediciones plásticas guardadas, limpiar deltaXYZ para mostrar la pose limpia
      layersRef.current.forEach((l) => {
        if (pixelEditsRef.current[l.id]) {
          pixelEditsRef.current[l.id].deltaXYZ.fill(0);
        }
      });
    }

    rebuildHologramGeometry();
    applyExoskeletonToLayerGeometries(nextNodes);
    showToast(`Fotograma aplicado: ${kf.name}`);
  };

  // Eliminar un Fotograma Clave individual
  const handleDeleteKeyframe = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setExoKeyframes((prev) => {
      const next = prev.filter((k) => k.id !== id);
      if (next.length < 2) {
        setIsPlayingSlowMo(false);
      }
      return next;
    });
    showToast('Pose eliminada de la secuencia de fotogramas.');
  };

  // Sobrescribir / Actualizar un Fotograma Clave existente con la postura y plasticidad actual
  const handleOverwriteKeyframe = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const states: Record<
      string,
      { dx: number; dy: number; dz: number; rotZDeg: number }
    > = {};
    exoNodes.forEach((n) => {
      states[n.id] = {
        dx: Number(n.dx.toFixed(3)),
        dy: Number(n.dy.toFixed(3)),
        dz: Number(n.dz.toFixed(3)),
        rotZDeg: Number(n.rotZDeg.toFixed(2)),
      };
    });
    const plasticSnap = cloneCurrentPlasticEdits();
    setExoKeyframes((prev) =>
      prev.map((kf) =>
        kf.id === id
          ? {
              ...kf,
              nodeStates: states,
              plasticEditsByLayer: plasticSnap,
            }
          : kf
      )
    );
    showToast('Pose actualizada con la postura y plasticidad actual.');
  };

  // Limpiar todas las poses y dejar solo la Pose 1 Base actual para grabar desde cero
  const handleResetKeyframesToSingleBase = () => {
    setIsPlayingSlowMo(false);
    const states: Record<
      string,
      { dx: number; dy: number; dz: number; rotZDeg: number }
    > = {};
    exoNodes.forEach((n) => {
      states[n.id] = {
        dx: Number(n.dx.toFixed(3)),
        dy: Number(n.dy.toFixed(3)),
        dz: Number(n.dz.toFixed(3)),
        rotZDeg: Number(n.rotZDeg.toFixed(2)),
      };
    });
    const baseKf: ExoKeyframe = {
      id: `kf_${Date.now()}`,
      name: 'Pose 1 · Base Plástica Inicial',
      nodeStates: states,
      plasticEditsByLayer: cloneCurrentPlasticEdits(),
    };
    setExoKeyframes([baseKf]);
    setPulseStep504(0);
    showToast(
      'Secuencia reiniciada a Pose 1 Base. Articula el holograma y pulsa "+ Capturar Pose" para encadenar.'
    );
  };

  // Fijar (Hornear) la deformación actual del Exoesqueleto directamente en la memoria plástica de la malla
  const handleBakePosePlasticLearning = () => {
    pushUndoSnapshot('Fijar Aprendizaje Plástico en Malla');
    setIsPlayingSlowMo(false);

    layersRef.current.forEach((layer) => {
      if (!layer.visible) return;
      const runtime = layerRuntimeMapRef.current[layer.id];
      if (!runtime) return;
      const editBuf = getOrCreateEditBuffer(layer.id, resolution);
      const posAttr = runtime.geometry.getAttribute(
        'position'
      ) as THREE.BufferAttribute;
      const rest = runtime.restPositions;

      for (let i = 0; i < posAttr.count; i++) {
        const i3 = i * 3;
        const cellIdx = runtime.gridIndices[i];
        const bDx = posAttr.getX(i) - rest[i3];
        const bDy = posAttr.getY(i) - rest[i3 + 1];
        const bDz = posAttr.getZ(i) - rest[i3 + 2];
        editBuf.deltaXYZ[cellIdx * 3] += bDx;
        editBuf.deltaXYZ[cellIdx * 3 + 1] += bDy;
        editBuf.deltaXYZ[cellIdx * 3 + 2] += bDz;
      }
    });

    // Avanzar los anclajes base de los nodos a su nueva posición aprendida y dejar dx/dy/dz listos para el siguiente movimiento
    const bakedNodes = exoNodesRef.current.map((b) => ({
      ...b,
      restX: Number((b.restX + b.dx).toFixed(2)),
      restY: Number((b.restY + b.dy).toFixed(2)),
      restZ: Number((b.restZ + b.dz).toFixed(2)),
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
    }));
    exoNodesRef.current = bakedNodes;
    setExoNodes(bakedNodes);
    rebuildHologramGeometry();
    showToast(
      'Aprendizaje plástico fijado en la malla base: los píxeles y nodos adoptaron esta postura como su nuevo origen.'
    );
  };

  // Guardar ensamblaje multicapa actual como un Preset reutilizable
  const handleSaveAssemblyAsPreset = () => {
    const presetName =
      actorName.trim() || `Ensamblaje ${savedAssemblies.length + 1}`;
    const newSaved: SavedMultiLayerPreset = {
      id: `preset_${Date.now()}`,
      name: presetName,
      createdAt: new Date().toLocaleTimeString(),
      layers: JSON.parse(JSON.stringify(layers)),
    };
    const updated = [newSaved, ...savedAssemblies].slice(0, 12);
    setSavedAssemblies(updated);
    try {
      localStorage.setItem(CUSTOM_PRESETS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore quota error
    }
    showToast(`Ensamblaje "${presetName}" guardado en tus Presets.`);
  };

  const updateActiveLayer = (patch: Partial<HologramPartLayer>) => {
    setLayers((prev) => {
      const next = prev.map((l) =>
        l.id === activeLayerId ? { ...l, ...patch } : l
      );
      layersRef.current = next;
      const updated = next.find((l) => l.id === activeLayerId);
      const runtime = layerRuntimeMapRef.current[activeLayerId];
      if (updated && runtime) {
        runtime.layerGroup.position.set(
          updated.posX,
          updated.posY,
          updated.posZ
        );
        runtime.layerGroup.rotation.set(
          (updated.rotX * Math.PI) / 180,
          (updated.rotY * Math.PI) / 180,
          (updated.rotZ * Math.PI) / 180
        );
        runtime.layerGroup.scale.setScalar(updated.scale);
        needsRenderRef.current = true;
      }
      return next;
    });
  };

  const updateSelectedBone = (patch: Partial<ExoBoneNode>) => {
    setIsPlayingSlowMo(false);
    setExoNodes((prev) => {
      const next = prev.map((b) =>
        b.id === selectedBoneId ? { ...b, ...patch } : b
      );
      exoNodesRef.current = next;
      return next;
    });
  };

  // Asignar un Nodo de Movimiento Elástico a la Selección de Píxeles actual (inicia en Modo Posicionar Neutro sin mover la pieza)
  const handleAssignElasticNodeToSelection = () => {
    pushUndoSnapshot('Asignar Nodo de Movimiento a Selección');
    setIsPlayingSlowMo(false);
    setExoEnabled(true);
    setExoVisibleSuit(true);

    const newId = `sel_node_${Date.now()}`;
    const elasticRadius = Number(
      Math.max(0.28, Math.min(1.6, sphereRadius * 1.35)).toFixed(2)
    );
    const activeLayerObj = layersRef.current.find(
      (l) => l.id === activeLayerId
    );
    const layerLabel = activeLayerObj
      ? activeLayerObj.name.replace(/^\d+\.\s*/, '').slice(0, 12)
      : 'Capa';
    const newNode: ExoBoneNode = {
      id: newId,
      name: `📍 Selección (${layerLabel}) #${exoNodes.length + 1}`,
      parentId: null,
      restX: Number(sphereCenter.x.toFixed(2)),
      restY: Number(sphereCenter.y.toFixed(2)),
      restZ: Number(sphereCenter.z.toFixed(2)),
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
      radius: elasticRadius,
      boundLayerId: activeLayerId,
    };

    const nextNodes = [...exoNodesRef.current, newNode];
    exoNodesRef.current = nextNodes;
    setExoNodes(nextNodes);
    setSelectedBoneId(newId);
    // Iniciar en Modo Posicionar Neutro para que el usuario pueda ajustar X/Y/Z sin deformar la pieza antes de anclarlo
    isBoneAnchoredModeRef.current = false;
    setIsBoneAnchoredMode(false);
    setActiveTool('exo_drag');
    applyExoskeletonToLayerGeometries(nextNodes);
    needsRenderRef.current = true;
    showToast(
      `📍 Nodo "${newNode.name}" creado en Modo Posicionar (Neutro). Ubícalo en X, Y, Z sin mover la pieza y luego pulsa "🔒 2. Anclar Nodo" para articular.`
    );
  };

  // Ocultar o mostrar visualmente las guías 3D de los Nodos y la Esfera de Selección sin detener el movimiento del holograma
  const handleToggleNodesAndSphereVisibility = () => {
    const anyGizmoVisible = exoVisibleSuit || sphereSelectorEnabled;
    if (anyGizmoVisible) {
      setExoVisibleSuit(false);
      setSphereSelectorEnabled(false);
      if (activeTool === 'exo_drag' || activeTool === 'sphere_selector') {
        setActiveTool('orbit');
      }
      if (exoSkeletonGroupRef.current) {
        while (exoSkeletonGroupRef.current.children.length > 0) {
          const ch = exoSkeletonGroupRef.current.children[0] as THREE.Mesh | THREE.Line;
          if (ch.geometry) ch.geometry.dispose();
          exoSkeletonGroupRef.current.remove(ch);
        }
      }
      needsRenderRef.current = true;
      showToast(
        '👁️ Nodos y esfera ocultos en pantalla. El holograma mantiene su forma y movimiento limpio.'
      );
    } else {
      setExoEnabled(true);
      setExoVisibleSuit(true);
      needsRenderRef.current = true;
      showToast('👁️ Guías de Nodos de Movimiento visibles en pantalla.');
    }
  };

  // Desactivar por completo el Respiro y quitar todos los Nodos de Movimiento, restaurando la malla original limpia
  const handleDeactivateAndClearNodes = () => {
    pushUndoSnapshot('Desactivar Nodos y Parar Respiro');
    setIsPlayingSlowMo(false);
    setExoVisibleSuit(false);
    setExoEnabled(false);
    setSphereSelectorEnabled(false);
    if (activeTool === 'exo_drag' || activeTool === 'sphere_selector') {
      setActiveTool('orbit');
    }

    exoNodesRef.current = [];
    setExoNodes([]);
    setSelectedBoneId('');
    setPendingConnectOriginId(null);

    if (exoSkeletonGroupRef.current) {
      while (exoSkeletonGroupRef.current.children.length > 0) {
        const ch = exoSkeletonGroupRef.current.children[0] as THREE.Mesh | THREE.Line;
        if (ch.geometry) ch.geometry.dispose();
        exoSkeletonGroupRef.current.remove(ch);
      }
    }
    exoNodeMeshesRef.current = {};

    // Restaurar todos los vértices de cada capa (Malla Sólida, Puntos 3D, Cara Espejo y Cubos Vóxel) a su posición de reposo
    const dummyVoxel = new THREE.Object3D();
    Object.values(layerRuntimeMapRef.current).forEach((runtime) => {
      const posAttr = runtime.geometry.getAttribute(
        'position'
      ) as THREE.BufferAttribute;
      const posArr = posAttr.array as Float32Array;
      const rest = runtime.restPositions;
      const count = posAttr.count;

      runtime.isDisplaced = false;
      runtime.exoDeformedPositions.set(rest);
      posArr.set(rest);
      posAttr.needsUpdate = true;

      if (runtime.mirrorGeometry) {
        const mirrorPosAttr = runtime.mirrorGeometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const mirrorPosArr = mirrorPosAttr.array as Float32Array;
        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          mirrorPosArr[i3] = rest[i3];
          mirrorPosArr[i3 + 1] = rest[i3 + 1];
          mirrorPosArr[i3 + 2] = -rest[i3 + 2];
        }
        mirrorPosAttr.needsUpdate = true;
      }

      if (runtime.instancedVoxelMesh) {
        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          dummyVoxel.position.set(rest[i3], rest[i3 + 1], rest[i3 + 2]);
          dummyVoxel.scale.setScalar(runtime.voxelScales[i] || 1.0);
          dummyVoxel.updateMatrix();
          runtime.instancedVoxelMesh.setMatrixAt(i, dummyVoxel.matrix);
        }
        runtime.instancedVoxelMesh.instanceMatrix.needsUpdate = true;
      }
    });

    setExoKeyframes([
      {
        id: `kf_rest_${Date.now()}`,
        name: 'Fotograma 1 · Base',
        nodeStates: {},
        plasticEditsByLayer: cloneCurrentPlasticEdits(),
      },
    ]);
    setPulseStep504(0);
    needsRenderRef.current = true;
    showToast(
      '🚫 Nodos y Respiro desactivados. El holograma volvió a su estado limpio.'
    );
  };

  // Eliminar únicamente el Nodo de Movimiento seleccionado actualmente
  const handleDeleteSelectedNode = () => {
    if (exoNodesRef.current.length === 0) return;
    const targetId = selectedBoneId || exoNodesRef.current[0]?.id;
    const remaining = exoNodesRef.current.filter((n) => n.id !== targetId);
    if (remaining.length === 0) {
      handleDeactivateAndClearNodes();
      return;
    }
    exoNodesRef.current = remaining;
    setExoNodes(remaining);
    setSelectedBoneId(remaining[0].id);
    applyExoskeletonToLayerGeometries(remaining);
    needsRenderRef.current = true;
    showToast('🗑️ Nodo eliminado.');
  };

  // Dar Respiro / Palpitar por Fotogramas a los Píxeles Seleccionados actuales (Si ya está activo el respiro, al volver a pulsarlo se desactiva)
  const handleCreateBreathingKeyframesOnSelection = () => {
    const hasActiveBreath =
      isPlayingSlowMo &&
      exoNodesRef.current.some(
        (n) =>
          n.id.startsWith('breath_sel_') || n.id === 'baby_chest_pulse_node'
      );
    if (hasActiveBreath) {
      handleDeactivateAndClearNodes();
      return;
    }

    pushUndoSnapshot('Crear Fotogramas de Respiro en Selección');
    setExoEnabled(true);
    setExoVisibleSuit(true);
    setSphereSelectorEnabled(false);

    const elasticRadius = Number(
      Math.max(0.36, Math.min(1.5, sphereRadius * 1.38)).toFixed(2)
    );
    const nodeId = `breath_sel_${Date.now()}`;
    const breathNode: ExoBoneNode = {
      id: nodeId,
      name: '💓 Nodo Respiro / Latido (Selección)',
      parentId: null,
      restX: Number(sphereCenter.x.toFixed(2)),
      restY: Number(sphereCenter.y.toFixed(2)),
      restZ: Number(sphereCenter.z.toFixed(2)),
      dx: 0,
      dy: 0,
      dz: 0,
      rotZDeg: 0,
      radius: elasticRadius,
      boundLayerId: activeLayerId,
    };

    const nextNodes = [...exoNodesRef.current, breathNode];
    exoNodesRef.current = nextNodes;
    setExoNodes(nextNodes);
    setSelectedBoneId(nodeId);

    const buildStatesForDz = (dzVal: number, dyVal: number) => {
      const st: Record<
        string,
        { dx: number; dy: number; dz: number; rotZDeg: number }
      > = {};
      nextNodes.forEach((n) => {
        if (n.id === nodeId) {
          st[n.id] = { dx: 0, dy: dyVal, dz: dzVal, rotZDeg: 0 };
        } else {
          st[n.id] = {
            dx: Number(n.dx.toFixed(3)),
            dy: Number(n.dy.toFixed(3)),
            dz: Number(n.dz.toFixed(3)),
            rotZDeg: Number(n.rotZDeg.toFixed(2)),
          };
        }
      });
      return st;
    };

    const snap = cloneCurrentPlasticEdits();
    const kf1: ExoKeyframe = {
      id: `kf_breath_1_${Date.now()}`,
      name: '1 · Reposo Base (0.00)',
      nodeStates: buildStatesForDz(0.0, 0.0),
      plasticEditsByLayer: snap,
    };
    const kf2: ExoKeyframe = {
      id: `kf_breath_2_${Date.now() + 1}`,
      name: '2 · Inhalar / Pulso (+Z 0.30)',
      nodeStates: buildStatesForDz(0.3, 0.03),
      plasticEditsByLayer: snap,
    };
    const kf3: ExoKeyframe = {
      id: `kf_breath_3_${Date.now() + 2}`,
      name: '3 · Exhalar Suave (-Z 0.08)',
      nodeStates: buildStatesForDz(-0.08, -0.02),
      plasticEditsByLayer: snap,
    };

    setExoKeyframes([kf1, kf2, kf3]);
    setPulseStep504(0);
    setIsPlayingSlowMo(true);
    showToast(
      '💓 Respiro activado. Pulsa "👁️ Ocultar Nodos" para ver limpio o vuelve a pulsar "💓 Respiro: ON" / "🚫 Quitar Nodos" para apagarlo.'
    );
  };

  // Demo Prefabricada "El Bebé": Carga la imagen del Bebé, selecciona los píxeles del pecho/corazón, asigna nodo elástico y reproduce fotogramas de Palpitar/Respiro
  const handleLoadBabyBreathingKeyframeDemo = () => {
    pushUndoSnapshot('Cargar Demo El Bebé (Respiro y Palpitar por Fotogramas)');
    setExoEnabled(true);
    setExoVisibleSuit(true);
    setSphereSelectorEnabled(false);
    setSphereSelectionMode('inside');
    setSphereCenter({ x: 0.04, y: -0.04, z: 0.1 });
    setSphereRadius(0.56);

    const targetId = activeLayerId;
    setLayers((prev) => {
      const next = prev.map((l) =>
        l.id === targetId
          ? {
              ...l,
              name: '1. El Bebé (Respiro & Latido)',
              sourceType: 'preset' as const,
              presetId: 'utero_bebe',
              customImageDataUrl: null,
              visible: true,
              subLayerFilter: 'all' as const,
              extrusionMult: 1.15,
            }
          : l
      );
      layersRef.current = next;
      return next;
    });
    setActorName('El Bebé · Demo Respiro por Fotogramas');

    const chestNodeId = 'baby_chest_pulse_node';
    const headNodeId = 'baby_head_gentle_node';
    const demoNodes: ExoBoneNode[] = [
      {
        id: chestNodeId,
        name: '💓 Pecho / Corazón Bebé (Selección)',
        parentId: null,
        restX: 0.04,
        restY: -0.04,
        restZ: 0.1,
        dx: 0,
        dy: 0,
        dz: 0,
        rotZDeg: 0,
        radius: 0.68,
        boundLayerId: targetId,
      },
      {
        id: headNodeId,
        name: '👶 Cabeza / Cuna Suave',
        parentId: chestNodeId,
        restX: -0.18,
        restY: 0.24,
        restZ: 0.08,
        dx: 0,
        dy: 0,
        dz: 0,
        rotZDeg: 0,
        radius: 0.55,
        boundLayerId: targetId,
      },
    ];

    exoNodesRef.current = demoNodes;
    setExoNodes(demoNodes);
    setSelectedBoneId(chestNodeId);

    const snap = cloneCurrentPlasticEdits();
    const demoKeyframes: ExoKeyframe[] = [
      {
        id: `kf_baby_1_${Date.now()}`,
        name: 'Fotograma 1 · Reposo Fetal',
        nodeStates: {
          [chestNodeId]: { dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
          [headNodeId]: { dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        },
        plasticEditsByLayer: snap,
      },
      {
        id: `kf_baby_2_${Date.now() + 1}`,
        name: 'Fotograma 2 · Latido / Inhalar (+Z)',
        nodeStates: {
          [chestNodeId]: { dx: 0.02, dy: 0.03, dz: 0.32, rotZDeg: 2 },
          [headNodeId]: { dx: 0, dy: 0.02, dz: 0.08, rotZDeg: -2 },
        },
        plasticEditsByLayer: snap,
      },
      {
        id: `kf_baby_3_${Date.now() + 2}`,
        name: 'Fotograma 3 · Exhalar / Cuna (-Z)',
        nodeStates: {
          [chestNodeId]: { dx: -0.01, dy: -0.02, dz: -0.08, rotZDeg: -1 },
          [headNodeId]: { dx: 0, dy: -0.02, dz: -0.03, rotZDeg: 2 },
        },
        plasticEditsByLayer: snap,
      },
    ];

    setExoKeyframes(demoKeyframes);
    setPulseStep504(0);
    setIsPlayingSlowMo(true);
    setOpenDropdown(null);
    setTimeout(() => {
      rebuildHologramGeometry();
    }, 25);
    showToast(
      '👶 Demo "El Bebé" activada. Usa "👁️ Ocultar Nodos" para ver sin guías o "🚫 Quitar Nodos" para desactivar.'
    );
  };

  // Duplicar un Fotograma existente (o el último) como respaldo seguro por si el usuario se equivoca al mover nodos
  const handleDuplicateKeyframe = (
    sourceId?: string,
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    const sourceKf = sourceId
      ? exoKeyframes.find((k) => k.id === sourceId)
      : exoKeyframes[exoKeyframes.length - 1];

    if (!sourceKf) {
      handleCaptureExoKeyframe();
      return;
    }

    const clonedStates: Record<
      string,
      { dx: number; dy: number; dz: number; rotZDeg: number }
    > = {};
    Object.entries(sourceKf.nodeStates).forEach(([nid, st]) => {
      clonedStates[nid] = { ...st };
    });

    const dupKf: ExoKeyframe = {
      id: `kf_dup_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      name: `${sourceKf.name} (Copia)`,
      nodeStates: clonedStates,
      plasticEditsByLayer: cloneCurrentPlasticEdits(),
    };

    setExoKeyframes((prev) => {
      if (!sourceId) return [...prev, dupKf];
      const idx = prev.findIndex((k) => k.id === sourceId);
      if (idx === -1) return [...prev, dupKf];
      const copy = [...prev];
      copy.splice(idx + 1, 0, dupKf);
      return copy;
    });

    showToast(
      `📋 Fotograma duplicado: "${dupKf.name}". Puedes mover nodos con seguridad sin perder tu pose anterior.`
    );
  };

  const handleResetActiveLayerPixels = () => {
    pushUndoSnapshot('Restaurar Píxeles y Huesos');
    delete pixelEditsRef.current[activeLayerId];
    setIsPlayingSlowMo(false);
    setExoNodes((prev) =>
      prev.map((b) => ({ ...b, dx: 0, dy: 0, dz: 0, rotZDeg: 0 }))
    );
    rebuildHologramGeometry();
    showToast('Píxeles y postura del Exoesqueleto restaurados al origen.');
  };

  // Limpiar todo el lienzo y dejar una Hoja en Blanco lista para dibujar de cero o subir una imagen nueva
  const handleClearCanvasBlankSheet = () => {
    pushUndoSnapshot('Limpiar Lienzo (Hoja en Blanco)');
    setIsPlayingSlowMo(false);
    setIsPlayingCycle(false);
    setIsMemoryEffectsPlaying(false);
    setOrigamiMultiCrossEnabled(false);
    setBlacksmithMoldEnabled(false);
    setBlacksmithDrapeStrength(0.0);

    const blankLayerId = `layer_blank_${Date.now()}`;
    const totalCells = resolution * resolution;
    const blankErased = new Uint8Array(totalCells);
    blankErased.fill(1); // 100% de celdas en blanco hasta que el usuario dibuje o suba una imagen
    const blankScale = new Float32Array(totalCells);
    blankScale.fill(1.0);

    pixelEditsRef.current = {
      [blankLayerId]: {
        deltaXYZ: new Float32Array(totalCells * 3),
        erased: blankErased,
        voxelScale: blankScale,
        customRGB: new Uint8Array(totalCells * 4),
      },
    };

    const blankLayer: HologramPartLayer = {
      id: blankLayerId,
      name: '1. Lienzo en Blanco',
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
      scale: 1.0,
      extrusionMult: 1.0,
      effectArchetype: 'none',
    };

    layersRef.current = [blankLayer];
    setLayers([blankLayer]);
    setActiveLayerId(blankLayerId);
    setActorName('Lienzo en Blanco');
    exoNodesRef.current = [];
    setExoNodes([]);
    setActiveTool('synaptic_pen');
    setOpenDropdown(null);
    setTimeout(() => {
      rebuildHologramGeometry();
    }, 20);
    showToast('Lienzo limpiado (Hoja en Blanco). Puedes dibujar de cero con el Lápiz Sináptico o pulsar "Subir Imagen".');
  };

  const coordinateFileInputRef = useRef<HTMLInputElement>(null);

  const handleExportCoordinateFile = () => {
    const sparseEdits: Record<string, any> = {};
    Object.entries(pixelEditsRef.current).forEach(([lid, buf]) => {
      if (buf) {
        sparseEdits[lid] = {
          deltaXYZ: Array.from(buf.deltaXYZ),
          erased: Array.from(buf.erased),
          voxelScale: Array.from(buf.voxelScale),
        };
      }
    });

    downloadLuctCoordinateFile(
      actorName || 'holograma_3d',
      'photo3d',
      actorName || 'Holograma 3D',
      {
        layers: layersRef.current,
        exoNodes: exoNodesRef.current,
        exoKeyframes,
        sparseEditsByLayer: sparseEdits,
        resolution,
        extrusionDepth,
      },
      {
        removeBg,
        bgThreshold,
        invertRelief,
        pixelStyle,
      }
    );
    showToast(`💾 Archivo de coordenadas "${actorName || 'holograma_3d'}.luct" guardado en tu equipo.`);
  };

  const handleImportCoordinateFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const pkg = await readLuctCoordinateFile(file);
      if (pkg.coordinates?.layers && Array.isArray(pkg.coordinates.layers) && pkg.coordinates.layers.length > 0) {
        setLayers(pkg.coordinates.layers);
        layersRef.current = pkg.coordinates.layers;
        setActiveLayerId(pkg.coordinates.layers[0].id);
      }
      if (pkg.coordinates?.exoNodes && Array.isArray(pkg.coordinates.exoNodes)) {
        setExoNodes(pkg.coordinates.exoNodes);
        exoNodesRef.current = pkg.coordinates.exoNodes;
      }
      if (pkg.coordinates?.exoKeyframes && Array.isArray(pkg.coordinates.exoKeyframes)) {
        setExoKeyframes(pkg.coordinates.exoKeyframes);
      }
      if (pkg.coordinates?.sparseEditsByLayer) {
        Object.entries(pkg.coordinates.sparseEditsByLayer).forEach(([lid, snap]: [string, any]) => {
          if (snap) {
            const tot = resolution * resolution;
            pixelEditsRef.current[lid] = {
              deltaXYZ: new Float32Array(snap.deltaXYZ || tot * 3),
              erased: new Uint8Array(snap.erased || tot),
              voxelScale: new Float32Array(snap.voxelScale || tot),
              customRGB: new Uint8Array(tot * 4),
            };
          }
        });
      }
      if (pkg.title) {
        setActorName(pkg.title);
      }
      setTimeout(() => {
        rebuildHologramGeometry();
      }, 30);
      showToast(`📂 Coordenadas restauradas con éxito desde "${file.name}".`);
    } catch (err: any) {
      showToast(err?.message || 'Error al procesar archivo de coordenadas.');
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleExportOBJ = () => {
    if (!hologramGroupRef.current) {
      showToast('⚠️ No hay geometría holográfica activa para exportar.');
      return;
    }
    try {
      const res = exportHologramToOBJ(hologramGroupRef.current, actorName || 'holograma_luct');
      showToast(`📦 Archivo Wavefront OBJ exportado con éxito: "${res.filename}" (${res.vertexCount} vértices, ${res.triangleCount} triángulos, ${(res.byteSize / 1024).toFixed(1)} KB)`);
    } catch (err: any) {
      showToast(`Error al exportar OBJ: ${err?.message || 'Error desconocido'}`);
    }
  };

  const handleExportSTL = () => {
    if (!hologramGroupRef.current) {
      showToast('⚠️ No hay geometría holográfica activa para exportar.');
      return;
    }
    try {
      const res = exportHologramToSTL(hologramGroupRef.current, actorName || 'holograma_luct');
      showToast(`🖨️ Archivo STL Binario generado para Slicers 3D/4D: "${res.filename}" (${res.triangleCount} triángulos herméticos, ${(res.byteSize / 1024).toFixed(1)} KB)`);
    } catch (err: any) {
      showToast(`Error al exportar STL: ${err?.message || 'Error desconocido'}`);
    }
  };

  const handleExport4DSequence = () => {
    if (!hologramGroupRef.current) {
      showToast('⚠️ No hay geometría holográfica activa para exportar.');
      return;
    }
    try {
      const res = exportHologramTo4DSequence(
        hologramGroupRef.current,
        exoKeyframes,
        actorName || 'holograma_luct',
        {
          resolution,
          layersCount: layersRef.current.length,
          pixelStyle,
        }
      );
      showToast(`⏳ Morfogénesis Temporal 4D exportada: "${res.filename}" (${res.triangleCount} triángulos base t0, ${exoKeyframes.length} fotogramas temporales, ${(res.byteSize / 1024).toFixed(1)} KB)`);
    } catch (err: any) {
      showToast(`Error al exportar 4D: ${err?.message || 'Error desconocido'}`);
    }
  };

  const toggleFullscreen = useCallback(() => {
    const next = !isFullScreen;
    setIsFullScreen(next);

    if (next) {
      if (canvasContainerRef.current?.requestFullscreen && !document.fullscreenElement) {
        canvasContainerRef.current.requestFullscreen().catch(() => {
          // Si el iframe bloquea requestFullscreen, el estado isFullScreen aplica fixed inset-0 z-50
        });
      }
      setIsWorkMenuHidden(false);
      showToast('⛶ Pantalla Completa Activa: Todos los menús están DENTRO del lienzo. Pulsa TAB para ocultar/mostrar.');
    } else {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setIsWorkMenuHidden(false);
      showToast('Pantalla Completa Desactivada.');
    }

    setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 80);
  }, [isFullScreen]);

  useEffect(() => {
    const onFsChange = () => {
      const isNativeFs = Boolean(document.fullscreenElement);
      if (!isNativeFs && isFullScreen) {
        setIsFullScreen(false);
        setIsWorkMenuHidden(false);
        setTimeout(() => window.dispatchEvent(new Event('resize')), 80);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [isFullScreen]);

  const handleLoadDefaultMedusaExample = () => {
    pushUndoSnapshot('Cargar Ejemplo Medusa 3D');
    const medusaLayerId = `layer_medusa_${Date.now()}`;
    const totalCells = resolution * resolution;
    const blankErased = new Uint8Array(totalCells);
    const blankScale = new Float32Array(totalCells);
    blankScale.fill(1.0);

    pixelEditsRef.current = {
      [medusaLayerId]: {
        deltaXYZ: new Float32Array(totalCells * 3),
        erased: blankErased,
        voxelScale: blankScale,
        customRGB: new Uint8Array(totalCells * 4),
      },
    };

    const medusaLayer: HologramPartLayer = {
      id: medusaLayerId,
      name: '1. Medusa Abisal 3D (Ejemplo Oficial)',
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
      scale: 1.0,
      extrusionMult: 1.0,
      effectArchetype: 'harmonic_levitation',
      effectIntensity: 1.2,
    };

    layersRef.current = [medusaLayer];
    setLayers([medusaLayer]);
    setActiveLayerId(medusaLayerId);
    setActorName('Medusa Abisal 3D');
    setExoNodes([]);
    exoNodesRef.current = [];
    setTimeout(() => {
      rebuildHologramGeometry();
    }, 20);
    showToast('✨ Ejemplo "Medusa Abisal 3D" cargado en el lienzo.');
  };

  const handleDownloadSnapshot = () => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;
    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${actorName.toLowerCase().replace(/\s+/g, '_')}_holograma.png`;
    a.click();
    showToast('Captura PNG de alta nitidez descargada.');
  };

  // Empaquetar los vóxeles reales (coordenadas 3D, colores RGB y transformación de capa) para que viajen fielmente a Mesa de Trabajo o NPC
  const extractPackedVoxelsFromLayers = (onlyLayerId?: string) => {
    const targetLayers = layersRef.current.filter(
      (l) => l.visible && (!onlyLayerId || l.id === onlyLayerId)
    );
    const activeSources: {
      posArr: Float32Array;
      colArr: Float32Array;
      scalesArr: Float32Array;
      posX: number;
      posY: number;
      posZ: number;
      rotX: number;
      rotY: number;
      rotZ: number;
      scale: number;
    }[] = [];

    let totalAvailable = 0;
    targetLayers.forEach((layer) => {
      const rt = layerRuntimeMapRef.current[layer.id];
      if (!rt) return;
      const posArr = rt.exoDeformedPositions || rt.restPositions;
      const colArr = rt.baseColors;
      const scalesArr = rt.voxelScales;
      if (posArr && colArr && scalesArr) {
        for (let i = 0; i < scalesArr.length; i++) {
          if (scalesArr[i] > 0.01) totalAvailable++;
        }
        activeSources.push({
          posArr,
          colArr,
          scalesArr,
          posX: layer.posX || 0,
          posY: layer.posY || 0,
          posZ: layer.posZ || 0,
          rotX: layer.rotX || 0,
          rotY: layer.rotY || 0,
          rotZ: layer.rotZ || 0,
          scale: layer.scale || 1,
        });
      }
      if (rt.synLivePoints && rt.synLivePoints.visible && rt.synapticGridGeometry) {
        const synPos = rt.synapticGridGeometry.getAttribute('position') as THREE.BufferAttribute | undefined;
        const synCol = (rt.synapticGridGeometry.getAttribute('aColor') ||
          rt.synapticGridGeometry.getAttribute('color')) as THREE.BufferAttribute | undefined;
        const synScale = rt.synapticGridGeometry.getAttribute('aVoxelScale') as THREE.BufferAttribute | undefined;
        if (synPos && synCol && synScale) {
          const sArr = synScale.array as Float32Array;
          for (let i = 0; i < sArr.length; i++) {
            if (sArr[i] > 0.01) totalAvailable++;
          }
          activeSources.push({
            posArr: synPos.array as Float32Array,
            colArr: synCol.array as Float32Array,
            scalesArr: sArr,
            posX: layer.posX || 0,
            posY: layer.posY || 0,
            posZ: layer.posZ || 0,
            rotX: layer.rotX || 0,
            rotY: layer.rotY || 0,
            rotZ: layer.rotZ || 0,
            scale: layer.scale || 1,
          });
        }
      }
    });

    if (totalAvailable === 0) return undefined;

    const maxExportPoints = 3200;
    const stride = Math.max(1, Math.ceil(totalAvailable / maxExportPoints));
    const positions: number[] = [];
    const colors: number[] = [];
    const boneIndices: number[] = [];
    const vTmp = new THREE.Vector3();
    const eulerTmp = new THREE.Euler();

    let seen = 0;
    for (const src of activeSources) {
      eulerTmp.set(
        (src.rotX * Math.PI) / 180,
        (src.rotY * Math.PI) / 180,
        (src.rotZ * Math.PI) / 180
      );
      const count = src.scalesArr.length;
      for (let i = 0; i < count; i++) {
        if (src.scalesArr[i] <= 0.01) continue;
        if (seen++ % stride !== 0) continue;
        vTmp.set(
          src.posArr[i * 3] * src.scale,
          src.posArr[i * 3 + 1] * src.scale,
          src.posArr[i * 3 + 2] * src.scale
        );
        vTmp.applyEuler(eulerTmp);
        vTmp.x += src.posX;
        vTmp.y += src.posY;
        vTmp.z += src.posZ;

        positions.push(
          Number(vTmp.x.toFixed(4)),
          Number(vTmp.y.toFixed(4)),
          Number(vTmp.z.toFixed(4))
        );
        colors.push(
          Number((src.colArr[i * 3] ?? 0.2).toFixed(3)),
          Number((src.colArr[i * 3 + 1] ?? 0.9).toFixed(3)),
          Number((src.colArr[i * 3 + 2] ?? 0.95).toFixed(3))
        );
        const bIdx =
          vTmp.y > 0.42
            ? 0
            : vTmp.y < -0.42
            ? vTmp.x < 0
              ? 7
              : 8
            : vTmp.x < -0.25
            ? 2
            : vTmp.x > 0.25
            ? 3
            : 1;
        boneIndices.push(bIdx);
      }
    }

    return positions.length >= 3 ? { positions, colors, boneIndices } : undefined;
  };

  const handleSendToStage07 = () => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;
    renderer.render(scene, camera);
    const imgSrc = renderer.domElement.toDataURL('image/png');
    const packedVoxels = extractPackedVoxelsFromLayers();

    // Reunir todos los Verbos asignados en las capas para que viajen a la Mesa de Trabajo
    const allLayerVerbs = Array.from(
      new Set(layers.flatMap((l) => l.assignedVerbs || []))
    );
    const verbSuffix =
      allLayerVerbs.length > 0 ? ` [${allLayerVerbs.slice(0, 3).join('·')}]` : '';

    const stored = getStoredStageActors();
    const newActor: StageActor = {
      id: editingActorId || `actor_${Date.now()}`,
      name: (actorName.trim() || 'Ensamblaje Holográfico 3D') + verbSuffix,
      presetType: layers[0]?.presetId || 'jellyfish_poly',
      imageSrc: imgSrc,
      renderStyle:
        pixelStyle === 'cubic_micro_voxel' ? 'voxels_v4' : 'textured',
      wireColor: '#38bdf8',
      resolution:
        resolution === 192 ? 256 : resolution === 96 ? 128 : resolution,
      extrusionFactor: extrusionDepth,
      shadowThreshold: bgThreshold,
      isDualShell: enableDesfasadaShadows,
      dualShellMode: 'harmonic_shadow_3_4',
      dualShellOffset: shadowSeparationZ,
      transparentBg: removeBg,
      pivots: [],
      keyframes: [],
      packedVoxels,
      internalMotionMode: layers[0]?.effectArchetype || 'amniotic_breath',
      posX: 0,
      posY: 0,
      posZ: 0,
      rotY: 0,
      scale: 1,
      visible: true,
      isAnimPlaying: isPlayingCycle,
      animSpeed: 1,
      visionAssigned: holoVisionAssigned,
      visionNodeAnchor: holoVisionNodeAnchor,
    };

    const existingIdx = stored.findIndex((a) => a.id === newActor.id);
    if (existingIdx >= 0) {
      stored[existingIdx] = newActor;
    } else {
      stored.push(newActor);
    }
    saveStageActors(stored);
    showToast(
      `"${newActor.name}" (${layers.length} capas · ${packedVoxels ? Math.floor(packedVoxels.positions.length / 3) + ' vóxeles reales' : 'snapshot'}${holoVisionAssigned ? ` · 👁️ Visión en ${holoVisionNodeAnchor}` : ''}) enviado a 02. Mesa de Trabajo.`
    );
    setOpenDropdown(null);
  };

  // Respaldar las capas actuales en sessionStorage antes de ir a Fábrica NPC para no perder el ensamblaje multicapa al regresar
  const backupLayersBeforeNpcNavigation = () => {
    try {
      sessionStorage.setItem(
        'luct_holo_layers_backup_v1',
        JSON.stringify({
          actorName,
          activeLayerId,
          layers: layersRef.current,
        })
      );
    } catch {
      // ignore storage quota
    }
  };

  // Enviar SOLO LA CAPA/PIEZA ACTIVA a 02b. Fábrica de NPC para asignarle "VERBOS" como Ítem o Parte Anatómica
  const handleSendSingleLayerToNpcFactory = (layerId?: string) => {
    const targetL =
      layers.find((l) => l.id === (layerId || activeLayerId)) || layers[0];
    if (!targetL) return;

    backupLayersBeforeNpcNavigation();
    const packedVoxels = extractPackedVoxelsFromLayers(targetL.id);

    let imgDataUrl = targetL.customImageDataUrl || null;
    if (!imgDataUrl && rendererRef.current && sceneRef.current && cameraRef.current) {
      rendererRef.current.render(sceneRef.current, cameraRef.current);
      imgDataUrl = rendererRef.current.domElement.toDataURL('image/png');
    }

    savePendingHologramToNpcTransfer({
      actorName: targetL.name,
      sourceType: targetL.sourceType || 'custom_image',
      presetId: targetL.presetId || 'jellyfish_poly',
      imageDataUrl: imgDataUrl,
      extrusionDepth,
      invertRelief,
      removeBg,
      transferredAt: Date.now(),
      transferScope: 'single_layer_item',
      targetLayerId: targetL.id,
      anatomicalGroupTag: targetL.anatomicalGroupTag || 'item_objeto',
      layersCount: 1,
      packedVoxels,
    });

    if (onNavigateToNpcFactory) {
      onNavigateToNpcFactory();
    }
  };

  // Pasar el Personaje Completo (Todas las Capas Anidadas) a 02b. Fábrica de NPC
  const handleSendToNpcFactory = () => {
    backupLayersBeforeNpcNavigation();
    const actL = layers.find((l) => l.id === activeLayerId) || layers[0];
    const packedVoxels = extractPackedVoxelsFromLayers();
    let imgDataUrl: string | null = null;
    if (rendererRef.current && sceneRef.current && cameraRef.current) {
      rendererRef.current.render(sceneRef.current, cameraRef.current);
      imgDataUrl = rendererRef.current.domElement.toDataURL('image/png');
    } else if (actL?.customImageDataUrl) {
      imgDataUrl = actL.customImageDataUrl;
    }

    savePendingHologramToNpcTransfer({
      actorName: actorName.trim() || actL?.name || 'Personaje Multicapa 3D',
      sourceType: 'custom_image',
      presetId: actL?.presetId || 'jellyfish_poly',
      imageDataUrl: imgDataUrl,
      extrusionDepth,
      invertRelief,
      removeBg,
      transferredAt: Date.now(),
      transferScope: 'composite_character',
      layersCount: layers.length,
      packedVoxels,
    });

    if (onNavigateToNpcFactory) {
      onNavigateToNpcFactory();
    }
  };

  // ─── 🤖 TRAER ROBOT NPC (CON CADERAS DOBLES) A HOLOGRAMA 3D PARA DARLE ROSTRO / APARIENCIA E INTEGRAR A MESA DE JUEGOS ───
  const handleLoadRobotNpcForFaceAndAppearance = useCallback(
    (customPayload?: {
      actorName?: string;
      imageDataUrl?: string | null;
      assignedVerbsList?: string[];
    }) => {
      pushUndoSnapshot('Cargar Robot NPC con Cadera Doble para Rostro/Apariencia');

      // Esqueleto Articulado del Robot NPC con Puente Pélvico de 2 Caderas (Izquierda X=-0.20 y Derecha X=+0.20)
      // para que las 2 piernas NO salgan del mismo nodo central:
      const robotHipSkeleton: ExoBoneNode[] = [
        { id: 'npc_ombligo', name: '1. Ombligo Origen (0,0,0)', parentId: null, restX: 0.0, restY: 0.0, restZ: 0.0, radius: 0.28, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        { id: 'npc_pelvis', name: '2. Pelvis Central', parentId: 'npc_ombligo', restX: 0.0, restY: -0.18, restZ: 0.0, radius: 0.24, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        { id: 'npc_cadera_izq', name: '3A. Cadera Izquierda (X=-0.22)', parentId: 'npc_pelvis', restX: -0.22, restY: -0.20, restZ: 0.0, radius: 0.24, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        { id: 'npc_cadera_der', name: '3B. Cadera Derecha (X=+0.22)', parentId: 'npc_pelvis', restX: 0.22, restY: -0.20, restZ: 0.0, radius: 0.24, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        { id: 'npc_rodilla_izq', name: '4A. Rodilla Izq (desde Cadera Izq)', parentId: 'npc_cadera_izq', restX: -0.22, restY: -0.52, restZ: 0.04, radius: 0.26, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        { id: 'npc_rodilla_der', name: '4B. Rodilla Der (desde Cadera Der)', parentId: 'npc_cadera_der', restX: 0.22, restY: -0.52, restZ: 0.04, radius: 0.26, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        { id: 'npc_bota_izq', name: '5A. Pie Bota Izquierda', parentId: 'npc_rodilla_izq', restX: -0.24, restY: -0.86, restZ: 0.0, radius: 0.28, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        { id: 'npc_bota_der', name: '5B. Pie Bota Derecha', parentId: 'npc_rodilla_der', restX: 0.24, restY: -0.86, restZ: 0.0, radius: 0.28, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        { id: 'npc_torso', name: '6. Torso / Pecho', parentId: 'npc_ombligo', restX: 0.0, restY: 0.34, restZ: 0.0, radius: 0.34, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        { id: 'npc_hombro_izq', name: '7A. Hombro Izquierdo', parentId: 'npc_torso', restX: -0.30, restY: 0.44, restZ: 0.0, radius: 0.25, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        { id: 'npc_hombro_der', name: '7B. Hombro Derecho', parentId: 'npc_torso', restX: 0.30, restY: 0.44, restZ: 0.0, radius: 0.25, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        { id: 'npc_mano_izq', name: '8A. Brazo / Mano Izquierda', parentId: 'npc_hombro_izq', restX: -0.44, restY: 0.05, restZ: 0.06, radius: 0.26, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        { id: 'npc_mano_der', name: '8B. Brazo / Mano Derecha', parentId: 'npc_hombro_der', restX: 0.44, restY: 0.05, restZ: 0.06, radius: 0.26, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
        { id: 'npc_cabeza_rostro', name: '9. Cabeza / Anclaje de Rostro Holográfico', parentId: 'npc_torso', restX: 0.0, restY: 0.74, restZ: 0.06, radius: 0.35, dx: 0, dy: 0, dz: 0, rotZDeg: 0 },
      ];

      exoNodesRef.current = robotHipSkeleton;
      setExoNodes(robotHipSkeleton);
      setExoEnabled(true);
      setExoVisibleSuit(true);
      setSelectedBoneId('npc_cabeza_rostro');

      const verbs =
        customPayload?.assignedVerbsList && customPayload.assignedVerbsList.length > 0
          ? customPayload.assignedVerbsList
          : ['CAMINAR', 'EQUILIBRAR', 'OBSERVAR'];

      const bodyLayerId = `layer_npc_body_${Date.now()}`;
      const faceLayerId = `layer_npc_face_${Date.now() + 1}`;

      const bodyLayer: HologramPartLayer = {
        id: bodyLayerId,
        name: `1. Cuerpo Robot NPC (Cadera Doble) [${verbs.slice(0, 2).join('·')}]`,
        sourceType: customPayload?.imageDataUrl ? 'custom_image' : 'preset',
        presetId: 'utero_holografico',
        customImageDataUrl: customPayload?.imageDataUrl || null,
        visible: true,
        posX: 0,
        posY: -0.08,
        posZ: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        scale: 0.92,
        extrusionMult: 1.0,
        anatomicalGroupTag: 'torso',
        assignedVerbs: verbs,
        effectArchetype: 'amniotic_breath',
      };

      const faceLayer: HologramPartLayer = {
        id: faceLayerId,
        name: `2. Rostro / Casco Holográfico (Cabeza NPC)`,
        sourceType: 'preset',
        presetId: 'jellyfish_poly',
        customImageDataUrl: null,
        visible: true,
        posX: 0,
        posY: 0.56,
        posZ: 0.10,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        scale: 0.42,
        extrusionMult: 1.15,
        anatomicalGroupTag: 'cabeza',
        assignedVerbs: ['OBSERVAR', 'HABLAR'],
        effectArchetype: 'utero_heartbeat',
        stitchedPartnerLayerId: bodyLayerId,
        stitchedPointXYZ: { x: 0, y: 0.42, z: 0.05 },
      };

      const nextLayers = [bodyLayer, faceLayer];
      layersRef.current = nextLayers;
      setLayers(nextLayers);
      setActiveLayerId(faceLayerId);
      setSewLayerAId(faceLayerId);
      setSewLayerBId(bodyLayerId);
      setSewRectCenterX(0.0);
      setSewRectCenterY(0.38);
      setSewRectWidth(0.68);
      setSewRectHeight(0.52);
      setActorName(customPayload?.actorName || 'ROBOT_NPC_CON_ROSTRO');
      setIsLayersHudPinned(true);

      setTimeout(() => {
        rebuildHologramGeometry();
      }, 50);

      showToast(
        '🤖 Robot NPC cargado con Caderas Izquierda y Derecha separadas + Capa 2 "Rostro Holográfico" lista en la cabeza. ¡Sube o dibuja su rostro y cóselo al cuerpo!'
      );
    },
    [pushUndoSnapshot]
  );

  // Recibir Pieza Individual o NPC Completo con sus VERBOS al volver desde 02b. Fábrica de NPC
  useEffect(() => {
    const returnedNpc = consumePendingNpcToHologramReturn();
    if (!returnedNpc) return;

    const returnedVerbs =
      returnedNpc.assignedVerbsList && returnedNpc.assignedVerbsList.length > 0
        ? returnedNpc.assignedVerbsList
        : ['EQUILIBRAR', 'CAMINAR', 'FLEXIONAR'];

    // Si viene desde el botón "Pasar Robot NPC a Holograma 3D (Darle Rostro/Apariencia)" con sus nodos vertebrados:
    if (
      returnedNpc.anatomicalGroupTag === 'robot_npc_con_cadera_doble' ||
      (returnedNpc.vertebrateNodes && returnedNpc.vertebrateNodes.length > 0)
    ) {
      handleLoadRobotNpcForFaceAndAppearance({
        actorName: returnedNpc.actorName,
        imageDataUrl: returnedNpc.imageDataUrl,
        assignedVerbsList: returnedVerbs,
      });
      setActiveMenuArea('area_robot_npc');
      return;
    }

    // Intentar restaurar el ensamblaje multicapa previo para conservar todas las piezas/capas
    let restoredBackup: {
      actorName?: string;
      activeLayerId?: string;
      layers?: HologramPartLayer[];
    } | null = null;
    try {
      const rawBackup = sessionStorage.getItem('luct_holo_layers_backup_v1');
      if (rawBackup) {
        restoredBackup = JSON.parse(rawBackup);
      }
    } catch {
      // ignore error
    }

    if (
      restoredBackup &&
      Array.isArray(restoredBackup.layers) &&
      restoredBackup.layers.length > 0
    ) {
      if (
        returnedNpc.transferScope === 'single_layer_item' &&
        returnedNpc.targetLayerId
      ) {
        const updatedLayers = restoredBackup.layers.map((l) =>
          l.id === returnedNpc.targetLayerId
            ? {
                ...l,
                assignedVerbs: returnedVerbs,
                name: l.name.includes('[')
                  ? l.name.replace(/\[.*?\]/, `[${returnedVerbs.slice(0, 2).join('·')}]`)
                  : `${l.name} [${returnedVerbs.slice(0, 2).join('·')}]`,
              }
            : l
        );
        layersRef.current = updatedLayers;
        setLayers(updatedLayers);
        setActiveLayerId(returnedNpc.targetLayerId);
        if (restoredBackup.actorName) setActorName(restoredBackup.actorName);
        showToast(
          `🧬 Pieza "${returnedNpc.actorName}" regresó de NPC con Verbos [${returnedVerbs.join(', ')}] integrada a tus ${updatedLayers.length} capas.`
        );
      } else {
        const updatedLayers = restoredBackup.layers.map((l) => ({
          ...l,
          assignedVerbs: Array.from(
            new Set([...(l.assignedVerbs || []), ...returnedVerbs])
          ),
        }));
        layersRef.current = updatedLayers;
        setLayers(updatedLayers);
        setActiveLayerId(
          restoredBackup.activeLayerId || updatedLayers[0].id
        );
        setActorName(returnedNpc.actorName || restoredBackup.actorName || 'Personaje NPC');
        showToast(
          `🤖 Personaje "${returnedNpc.actorName}" (${updatedLayers.length} capas anidadas) recibió los Verbos [${returnedVerbs.join(', ')}] desde Fábrica NPC.`
        );
      }
      setTimeout(() => {
        rebuildHologramGeometry();
      }, 60);
      return;
    }

    if (returnedNpc.imageDataUrl) {
      handleLoadRobotNpcForFaceAndAppearance({
        actorName: returnedNpc.actorName,
        imageDataUrl: returnedNpc.imageDataUrl,
        assignedVerbsList: returnedVerbs,
      });
    }
  }, [handleLoadRobotNpcForFaceAndAppearance]);

  const resetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    setDrawPerspectiveFace('front_F');
    cameraRef.current.position.set(0.35, 0.25, 3.35);
    controlsRef.current.target.set(0, 0, 0);
    controlsRef.current.update();
  };

  // Cambiar entre las 2 Perspectivas de Dibujo: Frente (Cara F +Z) y Atrás (Cara B -Z)
  const handleSwitchDrawPerspective = (face: 'front_F' | 'back_B') => {
    setDrawPerspectiveFace(face);
    drawPerspectiveFaceRef.current = face;
    if (cameraRef.current && controlsRef.current) {
      if (face === 'front_F') {
        cameraRef.current.position.set(0.0, 0.12, 3.35);
      } else {
        cameraRef.current.position.set(0.0, 0.12, -3.35);
      }
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
    showToast(
      face === 'front_F'
        ? '🎯 Perspectiva 1: CARA FRONTAL (F · +Z) activa. El Centro Guía F5 orienta los trazos del frente.'
        : '🔄 Perspectiva 2: CARA POSTERIOR (B · -Z) activa. Cámara a 180° para dibujar directamente por detrás guiado por el Centro B5.'
    );
  };

  // Notación de Cubo: Crear Scramble (Caos controlado alrededor del Centro Guía Perno 5)
  const handleCubeScrambleChaos = () => {
    pushUndoSnapshot('Scramble Cubo 3D (Caos Reversible)');
    const movesPool = ['F', "R'", 'U', 'B', "L'", 'D', 'F2', "B'"];
    const pickedMoves: string[] = [];
    for (let m = 0; m < 6; m++) {
      pickedMoves.push(movesPool[(m * 3 + Math.floor(Math.random() * 2)) % movesPool.length]);
    }

    // Guardar estado exacto pre-scramble si aún no estaba en scramble
    if (!isCubeScrambled) {
      const saved: Record<string, Float32Array> = {};
      layersRef.current.forEach((l) => {
        const buf = getOrCreateEditBuffer(l.id, resolution);
        saved[l.id] = new Float32Array(buf.deltaXYZ);
      });
      preScrambleDeltaRef.current = saved;
    }

    layersRef.current.forEach((l) => {
      if (!l.visible) return;
      const editBuf = getOrCreateEditBuffer(l.id, resolution);
      for (let y = 0; y < resolution; y++) {
        for (let x = 0; x < resolution; x++) {
          const qCol = Math.min(2, Math.floor((x / resolution) * 3));
          const qRow = Math.min(2, Math.floor((y / resolution) * 3));
          const quad1to9 = qRow * 3 + qCol + 1;

          // REGLA DEL CUBO (NELSON): El Centro Guía (Perno 5) JAMÁS pierde su lugar; guía la cara de color
          if (quad1to9 === 5) continue;

          const idx = y * resolution + x;
          const phase = ((quad1to9 * 7 + (x % 8)) * Math.PI) / 4;
          editBuf.deltaXYZ[idx * 3] += Math.cos(phase) * 0.28;
          editBuf.deltaXYZ[idx * 3 + 1] += Math.sin(phase) * 0.28;
          editBuf.deltaXYZ[idx * 3 + 2] += ((quad1to9 % 2 === 0 ? 1 : -1) * 0.22);
        }
      }
    });

    setCubeScrambleSequence(pickedMoves);
    setIsCubeScrambled(true);
    rebuildHologramGeometry();
    showToast(
      `🎲 Scramble aplicado [${pickedMoves.join(' · ')}]: Periferia en caos, pero el Centro Guía (Perno 5) permanece intacto. Pulsa "🧲 GRAVEDAD" para volver al orden.`
    );
  };

  // Ley Universal "G"+"R"+"A"+"V"+"E"+"D"+"A"+"D" (64 = 8×8 | Límite 53/54 -> 56): Devuelve el Caos al Orden guiado por el Centro 5
  const handleGravityRestoreOrder = () => {
    pushUndoSnapshot('Invocar Célula GRAVEDAD (Caos → Orden)');
    const inverseSeq = [...cubeScrambleSequence]
      .reverse()
      .map((mv) => (mv.endsWith("'") ? mv.slice(0, -1) : mv.endsWith('2') ? mv : `${mv}'`));

    layersRef.current.forEach((l) => {
      const editBuf = getOrCreateEditBuffer(l.id, resolution);
      const savedPre = preScrambleDeltaRef.current[l.id];
      if (savedPre && savedPre.length === editBuf.deltaXYZ.length) {
        editBuf.deltaXYZ.set(savedPre);
      } else {
        editBuf.deltaXYZ.fill(0);
      }
    });

    setIsCubeScrambled(false);
    setCubeScrambleSequence([]);
    rebuildHologramGeometry();
    showToast(
      `🧲 Célula "G-R-A-V-E-D-A-D" (64=8×8 · Límite 53/54→56) ejecutó la inversa [${
        inverseSeq.length > 0 ? inverseSeq.join(' · ') : 'Orden Base'
      }]: el Caos volvió 100% al Orden guiado por el Centro 5.`
    );
  };

  // ─── COMPÁS CINÉTICO 180° EN VÓXELES (CUADRADO ROTADO 0° → 45° → 60° · PATRÓN "142857" "142857") ───
  const handleTraceCompass180SquareInVoxels = () => {
    pushUndoSnapshot('Compás Cinético 180° (Cuadrado 0°·45°·60° · 142857)');
    const editBuf = getOrCreateEditBuffer(activeLayerId, resolution);
    const span = 2.4;
    const safeR = Math.max(0.25, blacksmithMoldRadius);
    const apexZ = blacksmithMoldApexZ;
    const PATTERN_142857_12 = [1, 4, 2, 8, 5, 7, 1, 4, 2, 8, 5, 7];

    // 1. GIRO DE VÉRTICES A 180° EN EL ESPACIO DE VÓXELES:
    // Al rotar el diámetro del cuadrado de 0° a 180° (180 pasos), el vértice +V(θ) y su opuesto -V(θ) = V(θ+180°)
    // marcan directamente las casillas de la grilla de vóxeles por las que pasan, cerrando los 360° (180° × 2 = 360°).
    let touchedVoxels = 0;
    const visitedCells = new Uint8Array(resolution * resolution);

    for (let degStep = 0; degStep < 180; degStep++) {
      const rad = (degStep * Math.PI) / 180;
      const cosT = Math.cos(rad);
      const sinT = Math.sin(rad);

      // Nodo del patrón "142857" "142857" correspondiente al sector angular (30° por nodo: 180° / 6 = 30°):
      const sector6 = Math.floor(degStep / 30) % 6;
      const digitPos = PATTERN_142857_12[sector6];     // Semicírculo [0°..180°)
      const digitNeg = PATTERN_142857_12[sector6 + 6]; // Semicírculo opuesto [180°..360°)

      // Trazar desde el pivote central hasta el límite del cuadrado rotado (anillos del compás)
      const rings = 24;
      for (let rStep = 1; rStep <= rings; rStep++) {
        const rho = rStep / rings; // [0..1]
        // Elevación curva según el patrón 142857 y el ángulo polar
        const polarAng = rho * Math.PI * 0.48;
        const cosPol = Math.cos(polarAng);

        // Extremo +V(θ) y Extremo opuesto -V(θ) del compás de 180°
        const ends = [
          { sign: 1, digit: digitPos },
          { sign: -1, digit: digitNeg },
        ];

        for (let eIdx = 0; eIdx < ends.length; eIdx++) {
          const { sign, digit } = ends[eIdx];
          const modR = safeR * (1.0 + ((digit - 4.5) / 9.0) * 0.085);
          const wx = sign * cosT * (rho * modR);
          const wy = sign * sinT * (rho * modR);

          // Convertir coordenada espacial (wx, wy) a casilla entera de vóxel [cellX, cellY]
          const cellX = Math.round(((wx / span) + 0.5) * (resolution - 1));
          const cellY = Math.round((0.5 - (wy / span)) * (resolution - 1));

          if (cellX >= 0 && cellX < resolution && cellY >= 0 && cellY < resolution) {
            const cellIdx = cellY * resolution + cellX;
            if (!visitedCells[cellIdx]) {
              visitedCells[cellIdx] = 1;
              touchedVoxels++;
            }
            // Curvar la casilla registrada por el paso del compás y escalar en el perímetro de los cuadrados 0°·45°·60°
            const targetZ = (apexZ - safeR) + modR * cosPol + (digit / 9.0) * 0.06;
            editBuf.deltaXYZ[cellIdx * 3 + 2] = targetZ * 0.85;
            if (rStep >= rings - 2) {
              // Borde exterior de la circunferencia marcada por el vértice del cuadrado
              editBuf.voxelScale[cellIdx] = 1.15 + (digit / 9.0) * 0.25;
            }
          }
        }
      }
    }

    setBlacksmithMoldEnabled(true);
    setBlacksmithShowMoldWireframe(true);
    setBlacksmithMoldShape('compass_142857');
    setBlacksmithDrapeStrength(1.0);
    rebuildHologramGeometry();
    showToast(
      `🧭 Compás 180° ejecutado: Cuadrado (0°·45°·60°) + Patrón "142857" "142857" registró ${touchedVoxels} casillas de vóxeles.`
    );
  };

  const activeLayer =
    layers.find((l) => l.id === activeLayerId) || layers[0];
  const selectedBone =
    exoNodes.find((b) => b.id === selectedBoneId) || exoNodes[0];
  const matrixSum = matrixWeights.reduce((a, b) => a + b, 0);

  // Lectura en vivo del Motor LUCT Delta v5 (R14, R14b, R15, R16) memoizada
  const t9Info = useMemo(() => m9(selectedFingerN), [selectedFingerN]);
  const pentInfo = useMemo(() => p5(selectedFingerN), [selectedFingerN]);
  const triadaInfo = useMemo(() => t3(), []);
  const lecturaPíxeles = useMemo(
    () => leer(Math.max(1, activePixelCount)),
    [activePixelCount]
  );
  const suiteV5 = useMemo(() => ejecutarSuiteTestsMotorV2(), []);

  // ─── MOTOR SIMBIÓTICO DE PÁGINA COMPLETA (9 CÉLULAS DE HERRAMIENTA C1..C9 + 9 CÉLULAS DE MENÚ M1..M9) ───
  const symbioticPageAudit = useMemo(
    () =>
      evaluateHologramSymbioticPageCells({
        activeToolId: activeTool,
        openMenuId: openDropdown,
        resolution,
        visibleLayersCount: Math.max(1, layers.filter((l) => l.visible).length),
        pixelStyle,
        shadowsEnabled: enableDesfasadaShadows,
      }),
    [activeTool, openDropdown, resolution, layers, pixelStyle, enableDesfasadaShadows]
  );

  const invokeSymbioticToolCell = useCallback(
    (cell: HologramProgramCellDescriptor) => {
      setActiveTool(cell.targetId as InteractivePixelTool);
      if (cell.targetId === 'sphere_selector') {
        setSphereSelectorEnabled(true);
      } else if (cell.targetId === 'exo_drag') {
        setExoEnabled(true);
        setExoVisibleSuit(true);
      }
      needsRenderRef.current = true;
      showToast(
        `🧬 Célula ${cell.shortLabel} (${cell.verbMolecule8}) invocada · ${cell.arithmeticProof} · 8 hermanas en reposo [9°:0].`
      );
    },
    [showToast]
  );

  const invokeSymbioticMenuCell = useCallback(
    (cell: HologramProgramCellDescriptor) => {
      const targetMenu = cell.targetId as any;
      setOpenDropdown((prev) => (prev === targetMenu ? null : targetMenu));
      needsRenderRef.current = true;
    },
    []
  );

  // Restaurar desde archivo .SAV / .JS o desde Password Super Nintendo
  const handleRestoreSavePayload = useCallback(
    (payload: StudioSaveFilePayload) => {
      pushUndoSnapshot(`Cargar guardado ${payload.actorName}`);
      if (payload.actorName) setActorName(payload.actorName);
      if (payload.settings) {
        if (payload.settings.resolution) setResolution(payload.settings.resolution);
        if (payload.settings.pixelStyle) setPixelStyle(payload.settings.pixelStyle);
        if (typeof payload.settings.pixelSize === 'number') setPixelSize(payload.settings.pixelSize);
        if (typeof payload.settings.pixelCrispness === 'number')
          setPixelCrispness(payload.settings.pixelCrispness);
        if (payload.settings.colorMode) setColorMode(payload.settings.colorMode);
        if (typeof payload.settings.colorDepthBoost === 'number')
          setColorDepthBoost(payload.settings.colorDepthBoost);
        if (typeof payload.settings.invertRelief === 'boolean')
          setInvertRelief(payload.settings.invertRelief);
        if (typeof payload.settings.removeBg === 'boolean')
          setRemoveBg(payload.settings.removeBg);
        if (payload.settings.bgRemoveMode) setBgRemoveMode(payload.settings.bgRemoveMode);
        if (typeof payload.settings.bgThreshold === 'number')
          setBgThreshold(payload.settings.bgThreshold);
        if (typeof payload.settings.extrusionDepth === 'number')
          setExtrusionDepth(payload.settings.extrusionDepth);
        if (Array.isArray(payload.settings.matrixWeights) && payload.settings.matrixWeights.length === 9) {
          setMatrixWeights(payload.settings.matrixWeights);
        }
      }

      const targetRes = payload.settings?.resolution || resolution;
      const totalCells = targetRes * targetRes;
      const restoredEdits: Record<string, PixelEditBuffer> = {};
      if (payload.sparseEditsByLayer) {
        Object.entries(payload.sparseEditsByLayer).forEach(([layerId, entries]) => {
          const voxelScale = new Float32Array(totalCells);
          voxelScale.fill(1.0);
          const buf: PixelEditBuffer = {
            deltaXYZ: new Float32Array(totalCells * 3),
            erased: new Uint8Array(totalCells),
            voxelScale,
            customRGB: new Uint8Array(totalCells * 4),
          };
          entries.forEach((entry) => {
            if (entry.idx >= 0 && entry.idx < totalCells) {
              buf.deltaXYZ[entry.idx * 3] = entry.dx;
              buf.deltaXYZ[entry.idx * 3 + 1] = entry.dy;
              buf.deltaXYZ[entry.idx * 3 + 2] = entry.dz;
              buf.erased[entry.idx] = entry.erased;
              buf.voxelScale[entry.idx] = entry.scale;
              buf.customRGB[entry.idx * 4] = entry.r;
              buf.customRGB[entry.idx * 4 + 1] = entry.g;
              buf.customRGB[entry.idx * 4 + 2] = entry.b;
              buf.customRGB[entry.idx * 4 + 3] = entry.painted;
            }
          });
          restoredEdits[layerId] = buf;
        });
      }
      pixelEditsRef.current = restoredEdits;

      if (Array.isArray(payload.layers) && payload.layers.length > 0) {
        setLayers(payload.layers);
        setActiveLayerId(payload.layers[0].id);
      }
      if (Array.isArray(payload.exoNodes) && payload.exoNodes.length > 0) {
        exoNodesRef.current = payload.exoNodes;
        setExoNodes(payload.exoNodes);
        setSelectedBoneId(payload.exoNodes[0].id);
        setConnectNodeAId(payload.exoNodes[0].id);
        setConnectNodeBId(payload.exoNodes[Math.min(1, payload.exoNodes.length - 1)].id);
      }
      if (Array.isArray(payload.exoKeyframes) && payload.exoKeyframes.length > 0) {
        setExoKeyframes(payload.exoKeyframes);
      }
      setIsPlayingSlowMo(false);
      setIsPlayingCycle(false);
      showToast(
        `Trabajo "${payload.actorName}" restaurado con ${payload.exoNodes?.length || 0} Nodos A→B y ${payload.exoKeyframes?.length || 0} Poses.`
      );
    },
    [pushUndoSnapshot, resolution]
  );

  // Construir modelo Punto a Punto desde el Formulario IA
  const handleApplyPointByPointModel = useCallback(
    (model: PointByPointMathModel) => {
      pushUndoSnapshot(`Recrear ${model.modelName}`);
      const dataUrl = renderPointModelToDataUrl(model, invertRelief);
      const newLayerId = `layer_pt_${Date.now()}`;
      pixelEditsRef.current = {};
      setRemoveBg(true);
      setBgRemoveMode('auto_corners');
      setLayers([
        {
          id: newLayerId,
          name: `1. ${model.modelName}`,
          sourceType: 'custom_image',
          presetId: 'jellyfish_poly',
          customImageDataUrl: dataUrl,
          visible: true,
          posX: 0,
          posY: 0,
          posZ: 0,
          rotX: 0,
          rotY: 0,
          rotZ: 0,
          scale: 1.0,
          extrusionMult: 1.0,
        },
      ]);
      setActiveLayerId(newLayerId);
      setActorName(model.modelName);

      if (Array.isArray(model.exoNodes) && model.exoNodes.length > 0) {
        exoNodesRef.current = model.exoNodes;
        setExoNodes(model.exoNodes);
        setSelectedBoneId(model.exoNodes[0].id);
        setConnectNodeAId(model.exoNodes[0].id);
        setConnectNodeBId(model.exoNodes[Math.min(1, model.exoNodes.length - 1)].id);
      }
      if (Array.isArray(model.exoKeyframes) && model.exoKeyframes.length > 0) {
        setExoKeyframes(model.exoKeyframes);
      }
      setIsPlayingSlowMo(false);
      setIsPlayingCycle(false);
      showToast(
        `Modelo Punto a Punto "${model.modelName}" (${model.points.length} puntos) y ${model.exoNodes?.length || 0} Nodos A→B cargados.`
      );
    },
    [pushUndoSnapshot, invertRelief]
  );

  // Configurar 2 Capas alineadas (Delantera Z=+0.10 y Trasera Z=-0.10) para fotos Pixel-Art
  const handleSetupFrontBackLayers = useCallback(
    (subjectName: string) => {
      pushUndoSnapshot(`Preparar Delantera + Trasera (${subjectName})`);
      const frontId = `layer_front_${Date.now()}`;
      const backId = `layer_back_${Date.now() + 1}`;
      setLayers([
        {
          id: frontId,
          name: `1. ${subjectName} · Vista Delantera (Frente Z=+0.10)`,
          sourceType: 'preset',
          presetId: 'jellyfish_poly',
          customImageDataUrl: null,
          visible: true,
          posX: 0,
          posY: 0,
          posZ: 0.1,
          rotX: 0,
          rotY: 0,
          rotZ: 0,
          scale: 1.0,
          extrusionMult: 1.0,
        },
        {
          id: backId,
          name: `2. ${subjectName} · Vista Trasera (Dorso Z=-0.10)`,
          sourceType: 'preset',
          presetId: 'jellyfish_poly',
          customImageDataUrl: null,
          visible: true,
          posX: 0,
          posY: 0,
          posZ: -0.1,
          rotX: 0,
          rotY: 180,
          rotZ: 0,
          scale: 1.0,
          extrusionMult: 1.0,
        },
      ]);
      setActiveLayerId(frontId);
      setActorName(`${subjectName} (Doble Capa 360°)`);
      showToast(
        '2 Capas creadas: sube la Foto Delantera en la Capa 1 (Z=+0.10) y la Foto Trasera en la Capa 2 (Z=-0.10).'
      );
    },
    [pushUndoSnapshot]
  );

  return (
    <div
      className={
        isFullScreen
          ? 'fixed inset-0 z-[9999] bg-[#020512] w-screen h-screen overflow-hidden'
          : 'relative flex flex-col space-y-2.5 pb-8'
      }
    >
      <input
        ref={fileInputMainRef}
        type="file"
        accept="image/*"
        onChange={handleReplaceActiveLayerImage}
        className="hidden"
      />
      <input
        ref={fileInputNewLayerRef}
        type="file"
        accept="image/*"
        onChange={handleAddPhotoAsNewLayer}
        className="hidden"
      />
      <input
        ref={fileInputMultiPartsRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleAddMultiplePhotosAsLayers}
        className="hidden"
      />

      {/* Aviso compacto cuando el menú está desprendido dentro del lienzo */}
      {isMenuDetached && (
        <div className="bg-slate-950/85 backdrop-blur-md border border-slate-800 rounded-xl px-3 py-1.5 flex items-center justify-between text-xs font-mono text-slate-300 shadow">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded bg-cyan-950 border border-cyan-500/50 flex items-center justify-center text-cyan-400 font-bold text-[10px]">
              v5
            </span>
            <span className="text-[11px] text-cyan-300">
              Menú Desprendido en el Lienzo 3D ({isMenuPinned ? '📌 Fijado con Pin' : '📍 Móvil (Arrastrable)'})
            </span>
          </div>
          <button
            onClick={() => {
              setIsMenuDetached(false);
              showToast('📌 Menú Re-acoplado en la parte superior.');
            }}
            className="px-2.5 py-1 rounded bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
            title="Volver a acoplar el menú en la parte superior fuera del lienzo"
          >
            ↩ Re-acoplar Arriba
          </button>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════════════
          CONTENEDOR MAESTRO DE ESTUDIO HOLOGRÁFICO 3D (LIENZO + MENÚS FLOTANTES DENTRO)
         ═════════════════════════════════════════════════════════════════════════ */}
      <div
        ref={canvasContainerRef}
        className={`bg-[#020512] overflow-hidden shadow-2xl transition-all ${
          isFullScreen
            ? 'fixed inset-0 w-screen h-screen z-[9999] rounded-none border-0 flex flex-col lg:block'
            : 'relative flex flex-col lg:block lg:h-[860px] w-full rounded-2xl border border-cyan-500/40'
        }`}
        onClick={() => {
          if (openDropdown !== null) setOpenDropdown(null);
        }}
      >
        {/* 1. ESCENARIO VISUAL 3D: EN CELULARES (< lg) SIEMPRE DESPEJADO SIN MENÚS ENCIMA; EN PC (lg:) OCUPA EL 100% */}
        <div
          className={
            isFullScreen
              ? 'relative flex-1 min-h-[55vh] w-full lg:absolute lg:inset-0 lg:h-full'
              : 'relative h-[54vh] min-h-[340px] max-h-[500px] sm:h-[520px] w-full shrink-0 lg:absolute lg:inset-0 lg:h-full lg:max-h-none'
          }
        >
          <div
            ref={mountContainerRef}
            className={`absolute inset-0 w-full h-full z-0 ${
              activeTool === 'orbit'
                ? 'cursor-grab active:cursor-grabbing'
                : 'cursor-crosshair'
            }`}
          />
        </div>

        {/* 2. MENÚ SUPERIOR AGRUPADO DE GAVETAS (DEBAJO DEL LIENZO EN CELULAR < lg; FLOTANTE ARRIBA EN PC lg:) */}
        {!isWorkMenuHidden && (
          <div
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className={`relative z-30 lg:absolute lg:top-2 lg:left-2 lg:right-2 lg:max-w-7xl lg:mx-auto lg:z-40 bg-slate-950/95 lg:bg-slate-950/90 backdrop-blur-md border-t border-cyan-500/35 lg:border lg:border-cyan-500/40 lg:rounded-2xl p-2.5 shadow-2xl space-y-2 font-mono text-xs lg:max-h-[60vh] lg:overflow-y-auto ${
              isFullScreen ? 'max-h-[26vh] overflow-y-auto shrink-0' : ''
            }`}
          >
          {/* FILA SUPERIOR: PESTAÑAS DE LOS 4 MENÚS + BOTÓN MINIMIZAR + DEMO BEBÉ + PASO A TEATRO */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => {
                  setActiveCleanMenuTab('fotos_capas');
                  setIsTopPanelMinimized(false);
                }}
                className={`px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-1.5 cursor-pointer transition-all border ${
                  !isTopPanelMinimized && activeCleanMenuTab === 'fotos_capas'
                    ? 'bg-emerald-400 text-slate-950 border-white shadow-[0_0_14px_rgba(16,185,129,0.45)]'
                    : 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border-emerald-500/40'
                }`}
              >
                <span>📷 1. Fotos, Giro y Fondo ({layers.length})</span>
              </button>

              <button
                onClick={() => {
                  setActiveCleanMenuTab('volumen_espejo');
                  setIsTopPanelMinimized(false);
                }}
                className={`px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-1.5 cursor-pointer transition-all border ${
                  !isTopPanelMinimized && activeCleanMenuTab === 'volumen_espejo'
                    ? 'bg-cyan-400 text-slate-950 border-white shadow-[0_0_14px_rgba(34,211,238,0.45)]'
                    : 'bg-slate-900 hover:bg-slate-800 text-cyan-300 border-cyan-500/40'
                }`}
              >
                <span>🔷 2. Calidad Visual, Filtros y Sombras (Por Capa)</span>
              </button>

              <button
                onClick={() => {
                  setActiveCleanMenuTab('pintar_unir');
                  setIsTopPanelMinimized(false);
                }}
                className={`px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-1.5 cursor-pointer transition-all border ${
                  !isTopPanelMinimized && activeCleanMenuTab === 'pintar_unir'
                    ? 'bg-amber-400 text-slate-950 border-white shadow-[0_0_14px_rgba(251,191,36,0.45)]'
                    : 'bg-slate-900 hover:bg-slate-800 text-amber-300 border-amber-500/40'
                }`}
              >
                <span>🎨 3. Lápiz, Goma y Nodos por Selección</span>
              </button>

              <button
                onClick={() => {
                  setActiveCleanMenuTab('guardar_teatro');
                  setIsTopPanelMinimized(false);
                }}
                className={`px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-1.5 cursor-pointer transition-all border ${
                  !isTopPanelMinimized && activeCleanMenuTab === 'guardar_teatro'
                    ? 'bg-purple-400 text-slate-950 border-white shadow-[0_0_14px_rgba(192,132,252,0.45)]'
                    : 'bg-slate-900 hover:bg-slate-800 text-purple-300 border-purple-500/40'
                }`}
              >
                <span>📦 4. Guardar y Pasar a Teatro</span>
              </button>

              {/* BOTÓN PARA MINIMIZAR / EXPANDIR EL CAJÓN DE MENÚS */}
              <button
                onClick={() => setIsTopPanelMinimized(!isTopPanelMinimized)}
                className={`px-2.5 py-1.5 rounded-xl font-black text-[11px] flex items-center gap-1 cursor-pointer border transition-all ${
                  isTopPanelMinimized
                    ? 'bg-cyan-950 text-cyan-200 border-cyan-400/60 hover:bg-cyan-900'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                }`}
                title="Minimizar o desplegar el cajón de menús para ganar más espacio de lienzo"
              >
                <span>{isTopPanelMinimized ? '➕ Abrir Menú' : '➖ Minimizar'}</span>
              </button>

              {/* BOTÓN PRINCIPAL PANTALLA COMPLETA */}
              <button
                onClick={toggleFullscreen}
                className={`px-3 py-1.5 rounded-xl font-black text-[11px] flex items-center gap-1.5 cursor-pointer border transition-all ${
                  isFullScreen
                    ? 'bg-amber-400 text-slate-950 border-white shadow-[0_0_15px_rgba(251,191,36,0.6)]'
                    : 'bg-cyan-950 hover:bg-cyan-900 text-cyan-200 border-cyan-400/80 shadow-[0_0_12px_rgba(6,182,212,0.3)]'
                }`}
                title="Activar Pantalla Completa (100% de la pantalla para grabar videos y modelar sin distracciones)"
              >
                {isFullScreen ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Salir Pantalla Completa</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5 shrink-0 text-cyan-300" />
                    <span>⛶ Pantalla Completa</span>
                  </>
                )}
              </button>

              {/* BOTÓN PARA OCULTAR MENÚ (MODO APP DE DISEÑO / TECLA TAB) */}
              <button
                onClick={() => {
                  setIsWorkMenuHidden(true);
                  showToast('🎥 Menús Ocultos (Modo Pantalla Limpia). Pulsa Tab o el botón del lienzo para volver a verlos.');
                  setTimeout(() => window.dispatchEvent(new Event('resize')), 80);
                }}
                className="px-2.5 py-1.5 rounded-xl font-black text-[11px] flex items-center gap-1 cursor-pointer border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white transition-all shadow"
                title="Ocultar los menús superiores para trabajar en lienzo limpio estilo app de diseño (Tecla Tab o M)"
              >
                <EyeOff className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                <span>Ocultar Menús (Tab)</span>
              </button>
            </div>

            {/* ACCESO RÁPIDO SIEMPRE VISIBLE: TELEMETRÍA MOTOR 9B + DEMO BEBÉ + NOMBRE + ENVIAR AL TEATRO */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="px-2 py-1 rounded-xl bg-slate-900/95 border border-emerald-500/50 text-emerald-300 font-bold text-[10px] flex items-center gap-1.5"
                title="Memoria del búfer plano Uint8Array (9 B/vóxel) frente al equivalente clásico de 64 B/vóxel y tiempo de proceso"
              >
                <span>
                  Búfer Plano 9B: {flatMemoryStats.flatMB.toFixed(3)} MB vs{' '}
                  {flatMemoryStats.classicMB.toFixed(3)} MB (64B)
                </span>
                <span className="text-cyan-300">· {buildTimeMs.toFixed(2)} ms</span>
              </span>
              <button
                onClick={handleLoadBabyBreathingKeyframeDemo}
                className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/70 text-rose-200 font-black text-[11px] flex items-center gap-1 cursor-pointer shadow"
                title="Carga la imagen de El Bebé, selecciona los píxeles del pecho, crea un Nodo Elástico y activa 3 fotogramas de Respiro/Palpitar"
              >
                <span>👶💓 Demo Bebé (Respiro)</span>
              </button>
              <input
                type="text"
                value={actorName}
                onChange={(e) => setActorName(e.target.value)}
                placeholder="Nombre del Objeto 3D..."
                className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-cyan-500/50 text-cyan-200 font-bold text-xs w-36 sm:w-44"
              />
              <div className="flex items-center gap-1 bg-slate-900/90 border border-cyan-500/40 rounded-xl px-1.5 py-1">
                <button
                  onClick={() => {
                    const next = !holoVisionAssigned;
                    setHoloVisionAssigned(next);
                    showToast(
                      next
                        ? `👁️ Visión asignada en nodo "${holoVisionNodeAnchor}". Al enviar a Mesa de Trabajo podrás ver desde este holograma.`
                        : '👁️ Visión propia desactivada para este holograma.'
                    );
                  }}
                  className={`px-2 py-0.5 rounded-lg border text-[10px] font-black cursor-pointer transition-colors ${
                    holoVisionAssigned
                      ? 'bg-cyan-400 text-slate-950 border-white shadow'
                      : 'bg-slate-950 text-cyan-200 border-slate-700 hover:border-cyan-400'
                  }`}
                  title="Asigna una cámara en un nodo interno de este holograma para usarlo como perspectiva en Mesa de Trabajo"
                >
                  👁️ Asignar Visión
                </button>
                {holoVisionAssigned && (
                  <select
                    value={holoVisionNodeAnchor}
                    onChange={(e) =>
                      setHoloVisionNodeAnchor(
                        e.target.value as 'head' | 'center' | 'hand' | 'foot'
                      )
                    }
                    className="bg-slate-950 border border-cyan-500/40 rounded text-[10px] text-cyan-200 font-bold px-1 py-0.5 outline-none"
                    title="Nodo interno desde donde mira la cámara"
                  >
                    <option value="head">🧠 Cabeza</option>
                    <option value="center">🎯 Centro</option>
                    <option value="hand">✋ Mano</option>
                    <option value="foot">🦶 Pie</option>
                  </select>
                )}
              </div>
              <button
                onClick={() => {
                  handleSendToStage07();
                  if (onNavigateToStage) onNavigateToStage();
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 hover:from-emerald-300 hover:to-cyan-200 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer shadow-[0_0_16px_rgba(16,185,129,0.45)]"
                title="Empaqueta este objeto 3D y lo lleva directo a la Mesa de Trabajo (Teatro)"
              >
                <span>🎭 Pasar a Mesa de Trabajo →</span>
              </button>
            </div>
          </div>

          {/* ═══ CONTENIDO DEL MENÚ ACTIVO (SE OCULTA AL MINIMIZAR) ═══ */}
          {!isTopPanelMinimized && (
            <>
              {/* MENÚ 1: FOTOS, FONDO POR CAPA Y GIRO COMPLETO X / Y / Z */}
              {activeCleanMenuTab === 'fotos_capas' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-0.5">
                  {/* Subir Fotos y Modelos Base */}
                  <div className="lg:col-span-4 p-2.5 rounded-xl bg-slate-900/90 border border-emerald-500/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-emerald-300 uppercase">
                        📷 Subir Fotos o Elegir Imagen Base
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {layers.length} {layers.length === 1 ? 'capa' : 'capas'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => fileInputMainRef.current?.click()}
                        className="px-2.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow"
                        title="Reemplaza la imagen de la capa actual por una foto de tu equipo"
                      >
                        <Upload className="w-3.5 h-3.5 shrink-0" />
                        <span>Subir Foto en Capa</span>
                      </button>
                      <button
                        onClick={() => fileInputNewLayerRef.current?.click()}
                        className="px-2.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow"
                        title="Pega otra foto como una nueva capa 3D independiente"
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        <span>+ Nueva Capa Foto</span>
                      </button>
                      <button
                        onClick={() => fileInputMultiPartsRef.current?.click()}
                        className="px-2 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-cyan-500/40 text-cyan-200 font-bold text-[10px] cursor-pointer"
                      >
                        📚 Subir Varias Fotos
                      </button>
                      <button
                        onClick={handleLoadBabyBreathingKeyframeDemo}
                        className="px-2 py-1.5 rounded-lg bg-rose-950/90 hover:bg-rose-900 border border-rose-400/60 text-rose-200 font-black text-[10px] cursor-pointer"
                        title="Carga la imagen de El Bebé con selección de pecho y fotogramas de respiro"
                      >
                        👶 Demo Bebé (Respiro)
                      </button>
                    </div>
                    {/* Selector rápido de imagen prefabricada para la capa activa */}
                    <div className="pt-1 border-t border-slate-800 flex items-center justify-between gap-1.5 text-[10px]">
                      <span className="text-slate-400 shrink-0">Imagen de prueba:</span>
                      <div className="flex flex-wrap gap-1">
                        {[
                          { id: 'utero_bebe', label: '👶 Bebé' },
                          { id: 'jellyfish_poly', label: '🪼 Medusa' },
                          { id: 'butterfly_3d', label: '🦋 Mariposa' },
                          { id: 'beetle_scarab', label: '🪲 Escarabajo' },
                        ].map((p) => (
                          <button
                            key={p.id}
                            onClick={() =>
                              updateActiveLayer({
                                sourceType: 'preset',
                                presetId: p.id,
                                customImageDataUrl: null,
                              })
                            }
                            className="px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-cyan-200 font-bold cursor-pointer"
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Recorte de Fondo Individual por Capa */}
                  {(() => {
                    const curL = layers.find((l) => l.id === activeLayerId) || layers[0];
                    const lRemBg = curL?.layerRemoveBg ?? removeBg;
                    const lBgMode = curL?.layerBgRemoveMode ?? bgRemoveMode;
                    const lBgThresh = curL?.layerBgThreshold ?? bgThreshold;
                    return (
                      <div className="lg:col-span-4 p-2.5 rounded-xl bg-slate-900/90 border border-cyan-500/40 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black text-cyan-300 uppercase">
                            ✂️ Quitar Fondo (Capa Activa)
                          </span>
                          <button
                            onClick={() => {
                              const next = !lRemBg;
                              updateActiveLayer({ layerRemoveBg: next });
                              setRemoveBg(next);
                            }}
                            className={`px-2.5 py-0.5 rounded-lg font-black text-[10px] cursor-pointer border ${
                              lRemBg
                                ? 'bg-emerald-400 text-slate-950 border-white'
                                : 'bg-slate-950 text-slate-400 border-slate-700'
                            }`}
                          >
                            {lRemBg ? '✅ FONDO RECORTADO' : '⬜ FONDO COMPLETO'}
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {[
                            { id: 'auto_corners', label: '🎯 Auto Esquinas' },
                            { id: 'white_bg', label: '⬜ Fondo Blanco' },
                            { id: 'dark_bg', label: '⬛ Fondo Oscuro' },
                          ].map((m) => (
                            <button
                              key={m.id}
                              onClick={() => {
                                updateActiveLayer({
                                  layerRemoveBg: true,
                                  layerBgRemoveMode: m.id as BgRemovalMode,
                                });
                                setRemoveBg(true);
                                setBgRemoveMode(m.id as BgRemovalMode);
                              }}
                              className={`py-1.5 px-1.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                                lRemBg && lBgMode === m.id
                                  ? 'bg-cyan-400 text-slate-950 border-white font-black'
                                  : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-cyan-400'
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                        <div className="pt-0.5">
                          <div className="flex justify-between text-[10px] text-slate-300">
                            <span>Tolerancia de recorte en esta capa:</span>
                            <strong className="text-cyan-300">{lBgThresh}</strong>
                          </div>
                          <input
                            type="range"
                            min={5}
                            max={140}
                            step={1}
                            value={lBgThresh}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              updateActiveLayer({
                                layerRemoveBg: true,
                                layerBgThreshold: val,
                              });
                              setRemoveBg(true);
                              setBgThreshold(val);
                            }}
                            className="w-full accent-cyan-400 cursor-pointer"
                          />
                        </div>
                      </div>
                    );
                  })()}

                  {/* Rotación Completa (X, Y, Z) y Posición de la Capa Seleccionada */}
                  <div className="lg:col-span-4 p-2.5 rounded-xl bg-slate-900/90 border border-amber-500/40 space-y-2">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-black text-amber-300 uppercase">
                        🔄 Rotar y Mover Capa:
                      </span>
                      <div className="flex items-center gap-1">
                        <select
                          value={activeLayerId}
                          onChange={(e) => setActiveLayerId(e.target.value)}
                          className="bg-slate-950 border border-amber-400/60 text-amber-200 rounded-lg px-2 py-1 text-[10px] font-bold max-w-[135px]"
                        >
                          {layers.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => handleCloneLayer(activeLayerId)}
                          title="Duplicar esta capa"
                          className="px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-cyan-500/50 text-cyan-300 text-[10px] font-bold cursor-pointer"
                        >
                          📋
                        </button>
                        {layers.length > 1 && (
                          <button
                            onClick={() => handleDeleteLayer(activeLayerId)}
                            title="Eliminar esta capa"
                            className="px-2 py-1 rounded bg-slate-950 hover:bg-rose-950 border border-rose-500/50 text-rose-300 text-[10px] font-bold cursor-pointer"
                          >
                            🗑️
                          </button>
                        )}
                      </div>
                    </div>
                    {(() => {
                      const curL = layers.find((l) => l.id === activeLayerId) || layers[0];
                      if (!curL) return null;
                      return (
                        <div className="space-y-1.5 text-[10px]">
                          {/* Fila 1: Rotación en los 3 Ejes (Giro X, Giro Y, Giro Z) + Escala */}
                          <div className="grid grid-cols-4 gap-1.5">
                            <div>
                              <span className="text-amber-200 font-bold block">
                                Giro X ({curL.rotX}°)
                              </span>
                              <input
                                type="range"
                                min={-180}
                                max={180}
                                step={5}
                                value={curL.rotX}
                                onChange={(e) =>
                                  updateActiveLayer({ rotX: Number(e.target.value) })
                                }
                                className="w-full accent-amber-400 cursor-pointer"
                              />
                            </div>
                            <div>
                              <span className="text-amber-200 font-bold block">
                                Giro Y ({curL.rotY}°)
                              </span>
                              <input
                                type="range"
                                min={-180}
                                max={180}
                                step={5}
                                value={curL.rotY}
                                onChange={(e) =>
                                  updateActiveLayer({ rotY: Number(e.target.value) })
                                }
                                className="w-full accent-amber-400 cursor-pointer"
                              />
                            </div>
                            <div>
                              <span className="text-amber-200 font-bold block">
                                Giro Z ({curL.rotZ}°)
                              </span>
                              <input
                                type="range"
                                min={-180}
                                max={180}
                                step={5}
                                value={curL.rotZ}
                                onChange={(e) =>
                                  updateActiveLayer({ rotZ: Number(e.target.value) })
                                }
                                className="w-full accent-amber-400 cursor-pointer"
                              />
                            </div>
                            <div>
                              <span className="text-emerald-200 font-bold block">
                                Escala ({curL.scale.toFixed(1)}x)
                              </span>
                              <input
                                type="range"
                                min={0.3}
                                max={2.4}
                                step={0.05}
                                value={curL.scale}
                                onChange={(e) =>
                                  updateActiveLayer({ scale: Number(e.target.value) })
                                }
                                className="w-full accent-emerald-400 cursor-pointer"
                              />
                            </div>
                          </div>

                          {/* Fila 2: Posición X, Y, Z + Botones de Giro Rápido */}
                          <div className="grid grid-cols-4 gap-1.5 items-end">
                            <div>
                              <span className="text-slate-400 block">
                                Pos X ({curL.posX.toFixed(1)})
                              </span>
                              <input
                                type="range"
                                min={-2.0}
                                max={2.0}
                                step={0.05}
                                value={curL.posX}
                                onChange={(e) =>
                                  updateActiveLayer({ posX: Number(e.target.value) })
                                }
                                className="w-full accent-cyan-400 cursor-pointer"
                              />
                            </div>
                            <div>
                              <span className="text-slate-400 block">
                                Pos Y ({curL.posY.toFixed(1)})
                              </span>
                              <input
                                type="range"
                                min={-2.0}
                                max={2.0}
                                step={0.05}
                                value={curL.posY}
                                onChange={(e) =>
                                  updateActiveLayer({ posY: Number(e.target.value) })
                                }
                                className="w-full accent-cyan-400 cursor-pointer"
                              />
                            </div>
                            <div>
                              <span className="text-slate-400 block">
                                Pos Z ({curL.posZ.toFixed(1)})
                              </span>
                              <input
                                type="range"
                                min={-2.0}
                                max={2.0}
                                step={0.05}
                                value={curL.posZ}
                                onChange={(e) =>
                                  updateActiveLayer({ posZ: Number(e.target.value) })
                                }
                                className="w-full accent-cyan-400 cursor-pointer"
                              />
                            </div>
                            <div className="flex gap-1">
                              <button
                                onClick={() =>
                                  updateActiveLayer({
                                    rotZ: ((curL.rotZ || 0) + 90) % 360,
                                  })
                                }
                                className="flex-1 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-amber-500/40 text-amber-200 font-bold cursor-pointer"
                                title="Rotar imagen 90° en su plano"
                              >
                                ↻90°
                              </button>
                              <button
                                onClick={() =>
                                  updateActiveLayer({
                                    posX: 0,
                                    posY: 0,
                                    posZ: 0,
                                    rotX: 0,
                                    rotY: 0,
                                    rotZ: 0,
                                    scale: 1,
                                  })
                                }
                                className="flex-1 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold cursor-pointer"
                                title="Restaurar giro y posición de esta capa a 0°"
                              >
                                0°
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* MENÚ 2: CALIDAD VISUAL, SUPERFICIE, FILTROS DE COLOR Y SOMBRAS (+Z / -Z) INDIVIDUALES POR CAPA */}
              {activeCleanMenuTab === 'volumen_espejo' &&
                (() => {
                  const curL = layers.find((l) => l.id === activeLayerId) || layers[0];
                  const lStyle = curL?.layerPixelStyle ?? pixelStyle;
                  const lRes = curL?.layerResolution ?? resolution;
                  const lPixSize = curL?.layerPixelSize ?? pixelSize;
                  const lCrisp = curL?.layerCrispness ?? pixelCrispness;
                  const lColMode = curL?.layerColorMode ?? colorMode;
                  const lColBoost = curL?.layerColorBoost ?? colorDepthBoost;
                  const lInvRelief = curL?.layerInvertRelief ?? invertRelief;
                  const lMirror = curL?.layerMirrorSolid ?? mirrorSolidEnabled;
                  const lShadOn =
                    curL?.layerShadowEnabled ?? enableDesfasadaShadows;
                  const lShadZ =
                    curL?.layerShadowOffsetZ ?? -shadowSeparationZ;
                  const lShadOp = curL?.layerShadowOpacity ?? shadowOpacity;

                  return (
                    <div className="space-y-2.5 pt-0.5">
                      {/* Selector de Capa a la que se aplican los Filtros y Calidad Visual */}
                      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-cyan-500/40">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-black text-cyan-300 uppercase">
                            🎛️ Editando Calidad y Efectos Individuales de la Capa:
                          </span>
                          <select
                            value={activeLayerId}
                            onChange={(e) => setActiveLayerId(e.target.value)}
                            className="bg-slate-950 border border-cyan-400 text-cyan-200 rounded-lg px-2.5 py-1 text-xs font-black"
                          >
                            {layers.map((l) => (
                              <option key={l.id} value={l.id}>
                                {l.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <span className="text-[10px] text-emerald-300 font-bold">
                          ✨ Cada capa guarda su propia malla, cantidad de píxeles, color y sombra (+Z / -Z)
                        </span>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                        {/* TARJETA 1 (MEJORADA DE LA IMAGEN DEL USUARIO): TIPO DE SUPERFICIE 3D Y CALIDAD VISUAL POR CAPA */}
                        <div className="lg:col-span-4 p-3 rounded-xl bg-slate-900/95 border-2 border-cyan-400/70 space-y-2.5 shadow-[0_0_20px_rgba(34,211,238,0.15)]">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-black text-cyan-300 uppercase flex items-center gap-1">
                              <span>🔷 Tipo de Superficie 3D</span>
                            </span>
                            <span className="px-2 py-0.5 rounded bg-cyan-950 border border-cyan-500/40 text-[10px] font-bold text-cyan-200">
                              {lRes}×{lRes} ({(lRes * lRes).toLocaleString()} px)
                            </span>
                          </div>

                          {/* 3 Superficies: Malla Sólida, Puntos 3D, Cubos Vóxel */}
                          <div className="grid grid-cols-3 gap-1.5">
                            <button
                              onClick={() => {
                                updateActiveLayer({
                                  layerPixelStyle: 'polygonal_holo_mesh',
                                });
                                setPixelStyle('polygonal_holo_mesh');
                              }}
                              className={`py-2 px-1.5 rounded-xl border text-[10px] font-bold cursor-pointer transition-all ${
                                lStyle === 'polygonal_holo_mesh'
                                  ? 'bg-cyan-400 text-slate-950 border-white font-black shadow-[0_0_12px_rgba(34,211,238,0.5)]'
                                  : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-cyan-400'
                              }`}
                            >
                              🔷 Malla Sólida
                            </button>
                            <button
                              onClick={() => {
                                updateActiveLayer({
                                  layerPixelStyle: 'glsl_crisp_pixel',
                                });
                                setPixelStyle('glsl_crisp_pixel');
                              }}
                              className={`py-2 px-1.5 rounded-xl border text-[10px] font-bold cursor-pointer transition-all ${
                                lStyle === 'glsl_crisp_pixel'
                                  ? 'bg-cyan-400 text-slate-950 border-white font-black shadow-[0_0_12px_rgba(34,211,238,0.5)]'
                                  : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-cyan-400'
                              }`}
                            >
                              ✨ Puntos 3D
                            </button>
                            <button
                              onClick={() => {
                                updateActiveLayer({
                                  layerPixelStyle: 'cubic_micro_voxel',
                                });
                                setPixelStyle('cubic_micro_voxel');
                              }}
                              className={`py-2 px-1.5 rounded-xl border text-[10px] font-bold cursor-pointer transition-all ${
                                lStyle === 'cubic_micro_voxel'
                                  ? 'bg-cyan-400 text-slate-950 border-white font-black shadow-[0_0_12px_rgba(34,211,238,0.5)]'
                                  : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-cyan-400'
                              }`}
                            >
                              🧊 Cubos Vóxel
                            </button>
                          </div>

                          {/* Cantidad de Píxeles (Detalle de Malla por Capa) */}
                          <div className="space-y-1">
                            <span className="text-[10px] text-slate-300 font-bold block">
                              Cantidad de Píxeles (Detalle de Malla en esta Capa):
                            </span>
                            <div className="grid grid-cols-4 gap-1.5">
                              {([64, 96, 128, 192] as SamplingResolution[]).map(
                                (resVal) => (
                                  <button
                                    key={resVal}
                                    onClick={() => {
                                      updateActiveLayer({
                                        layerResolution: resVal,
                                      });
                                      setResolution(resVal);
                                    }}
                                    className={`py-1.5 rounded-lg border text-[11px] font-black cursor-pointer transition-all ${
                                      lRes === resVal
                                        ? 'bg-emerald-400 text-slate-950 border-white shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                                        : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-emerald-400'
                                    }`}
                                  >
                                    {resVal}
                                  </button>
                                )
                              )}
                            </div>
                          </div>

                          {/* Tamaño de Punto / Cubo y Nitidez */}
                          <div className="grid grid-cols-2 gap-2 pt-0.5 text-[10px]">
                            <div>
                              <div className="flex justify-between text-slate-300">
                                <span>Tamaño Píxel/Cubo:</span>
                                <strong className="text-cyan-300">
                                  {lPixSize.toFixed(1)}
                                </strong>
                              </div>
                              <input
                                type="range"
                                min={0.5}
                                max={4.0}
                                step={0.1}
                                value={lPixSize}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  updateActiveLayer({ layerPixelSize: v });
                                  setPixelSize(v);
                                }}
                                className="w-full accent-cyan-400 cursor-pointer"
                              />
                            </div>
                            <div>
                              <div className="flex justify-between text-slate-300">
                                <span>Nitidez Visual:</span>
                                <strong className="text-emerald-300">
                                  {Math.round(lCrisp * 100)}%
                                </strong>
                              </div>
                              <input
                                type="range"
                                min={0.1}
                                max={1.0}
                                step={0.05}
                                value={lCrisp}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  updateActiveLayer({ layerCrispness: v });
                                  setPixelCrispness(v);
                                }}
                                className="w-full accent-emerald-400 cursor-pointer"
                              />
                            </div>
                          </div>
                        </div>

                        {/* TARJETA 2: FILTROS DE COLOR Y PROFUNDIDAD POR SOMBRA / LUZ (POR CAPA) */}
                        <div className="lg:col-span-4 p-3 rounded-xl bg-slate-900/95 border border-amber-500/50 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-black text-amber-300 uppercase">
                              🎨 Textura / Filtro de Color y Relieve
                            </span>
                            <button
                              onClick={() =>
                                setMatrixSmoothingPasses(
                                  matrixSmoothingPasses > 0 ? 0 : 1
                                )
                              }
                              className={`px-2 py-0.5 rounded border text-[9px] font-bold cursor-pointer ${
                                matrixSmoothingPasses > 0
                                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                                  : 'bg-slate-950 border-slate-700 text-slate-400'
                              }`}
                            >
                              ✨ Suavizar: {matrixSmoothingPasses > 0 ? 'ON' : 'OFF'}
                            </button>
                          </div>

                          {/* 6 Filtros de Color por Capa */}
                          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
                            {[
                              { id: 'rgb_deep', label: '🌈 RGB' },
                              { id: 'chromostereopsis', label: '🔴🔵 3D' },
                              { id: 'cyan_laser', label: '💠 Cian' },
                              { id: 'solar_gold', label: '✨ Oro' },
                              { id: 'thermal_relief', label: '🔥 Calor' },
                              { id: 'quartz_diamond_neon', label: '💎 Cuarzo Neón' },
                            ].map((cm) => (
                              <button
                                key={cm.id}
                                onClick={() => {
                                  updateActiveLayer({
                                    layerColorMode: cm.id as ColorDepthMode,
                                  });
                                  setColorMode(cm.id as ColorDepthMode);
                                }}
                                className={`py-1.5 px-1 rounded-lg border text-[10px] font-bold cursor-pointer transition-all ${
                                  lColMode === cm.id
                                    ? 'bg-amber-400 text-slate-950 border-white font-black shadow-[0_0_10px_rgba(251,191,36,0.6)]'
                                    : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-amber-400'
                                }`}
                              >
                                {cm.label}
                              </button>
                            ))}
                          </div>

                          {/* CAMBIAR PROFUNDIDAD POR LA SOMBRA HACIA ADELANTE (+Z) O HACIA ATRÁS (-Z) POR CAPA */}
                          <div className="space-y-1 pt-0.5">
                            <span className="text-[10px] text-cyan-200 font-bold block">
                              🌓 Profundidad por Sombra en esta Capa (+Z / -Z):
                            </span>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                onClick={() => {
                                  updateActiveLayer({ layerInvertRelief: false });
                                  setInvertRelief(false);
                                }}
                                className={`py-2 px-2 rounded-lg border text-[10px] font-bold cursor-pointer ${
                                  !lInvRelief
                                    ? 'bg-cyan-400 text-slate-950 border-white font-black shadow'
                                    : 'bg-slate-950 border-slate-700 text-slate-300'
                                }`}
                                title="Los tonos claros salen hacia +Z y las sombras van hacia atrás -Z"
                              >
                                ☀️ Luz a +Z / Sombra a -Z
                              </button>
                              <button
                                onClick={() => {
                                  updateActiveLayer({ layerInvertRelief: true });
                                  setInvertRelief(true);
                                }}
                                className={`py-2 px-2 rounded-lg border text-[10px] font-bold cursor-pointer ${
                                  lInvRelief
                                    ? 'bg-amber-400 text-slate-950 border-white font-black shadow'
                                    : 'bg-slate-950 border-slate-700 text-slate-300'
                                }`}
                                title="Las zonas oscuras (sombras) sobresalen hacia adelante +Z y lo claro va a -Z"
                              >
                                🌑 Sombra a +Z / Luz a -Z
                              </button>
                            </div>
                          </div>

                          {/* Intensidad de Color y Relieve de esta Capa */}
                          <div className="grid grid-cols-2 gap-2 text-[10px]">
                            <div>
                              <div className="flex justify-between text-slate-300">
                                <span>Fuerza Color Z:</span>
                                <strong className="text-amber-300">
                                  {lColBoost.toFixed(1)}x
                                </strong>
                              </div>
                              <input
                                type="range"
                                min={0.4}
                                max={2.5}
                                step={0.1}
                                value={lColBoost}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  updateActiveLayer({ layerColorBoost: v });
                                  setColorDepthBoost(v);
                                }}
                                className="w-full accent-amber-400 cursor-pointer"
                              />
                            </div>
                            <div>
                              <div className="flex justify-between text-slate-300">
                                <span>Volumen Capa Z:</span>
                                <strong className="text-emerald-300">
                                  {(curL?.extrusionMult ?? 1.0).toFixed(2)}x
                                </strong>
                              </div>
                              <input
                                type="range"
                                min={0.1}
                                max={2.5}
                                step={0.05}
                                value={curL?.extrusionMult ?? 1.0}
                                onChange={(e) =>
                                  updateActiveLayer({
                                    extrusionMult: Number(e.target.value),
                                  })
                                }
                                className="w-full accent-emerald-400 cursor-pointer"
                              />
                            </div>
                          </div>
                        </div>

                        {/* TARJETA 3: CARA ESPEJO SIN HUECO + SOMBRAS PROYECTADAS HACIA +Z O -Z POR CAPA */}
                        <div className="lg:col-span-4 p-3 rounded-xl bg-slate-900/95 border border-emerald-500/50 space-y-2.5">
                          {/* Cara Espejo Sólida por Capa */}
                          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                            <div>
                              <span className="text-[11px] font-black text-emerald-300 uppercase block">
                                🪞 Cara Espejo (Sin Hueco)
                              </span>
                              <span className="text-[9px] text-slate-400">
                                Repite el relieve hacia el otro lado y sella el centro
                              </span>
                            </div>
                            <button
                              onClick={() => {
                                const next = !lMirror;
                                updateActiveLayer({ layerMirrorSolid: next });
                                mirrorSolidEnabledRef.current = next;
                                setMirrorSolidEnabled(next);
                              }}
                              className={`px-3 py-1.5 rounded-xl font-black text-[10px] cursor-pointer border-2 ${
                                lMirror
                                  ? 'bg-emerald-400 text-slate-950 border-white shadow'
                                  : 'bg-slate-950 text-slate-300 border-slate-700'
                              }`}
                            >
                              {lMirror ? '✅ ESPEJO ON' : '⬜ ESPEJO OFF'}
                            </button>
                          </div>

                          {/* Sombra Proyectada hacia +Z (Adelante) o -Z (Atrás) por Capa */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-black text-cyan-200 uppercase">
                                👥 Proyectar Sombra en +Z o -Z:
                              </span>
                              <button
                                onClick={() => {
                                  const next = !lShadOn;
                                  updateActiveLayer({ layerShadowEnabled: next });
                                  setEnableDesfasadaShadows(next);
                                }}
                                className={`px-2 py-0.5 rounded border text-[9px] font-bold cursor-pointer ${
                                  lShadOn
                                    ? 'bg-cyan-400 text-slate-950 border-white font-black'
                                    : 'bg-slate-950 text-slate-400 border-slate-700'
                                }`}
                              >
                                {lShadOn ? 'SOMBRA ON' : 'SOMBRA OFF'}
                              </button>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                onClick={() => {
                                  const absZ = Math.max(0.18, Math.abs(lShadZ));
                                  updateActiveLayer({
                                    layerShadowEnabled: true,
                                    layerShadowOffsetZ: -absZ,
                                  });
                                }}
                                className={`py-1.5 px-2 rounded-lg border text-[10px] font-bold cursor-pointer ${
                                  lShadZ < 0
                                    ? 'bg-indigo-500 text-white border-white font-black'
                                    : 'bg-slate-950 border-slate-700 text-slate-300'
                                }`}
                                title="Proyecta el aura/sombra de esta capa hacia atrás (-Z)"
                              >
                                ⬅️ Sombra Atrás (-Z)
                              </button>
                              <button
                                onClick={() => {
                                  const absZ = Math.max(0.18, Math.abs(lShadZ));
                                  updateActiveLayer({
                                    layerShadowEnabled: true,
                                    layerShadowOffsetZ: absZ,
                                  });
                                }}
                                className={`py-1.5 px-2 rounded-lg border text-[10px] font-bold cursor-pointer ${
                                  lShadZ > 0
                                    ? 'bg-cyan-400 text-slate-950 border-white font-black'
                                    : 'bg-slate-950 border-slate-700 text-slate-300'
                                }`}
                                title="Proyecta el aura/sombra de esta capa hacia adelante (+Z)"
                              >
                                ➡️ Sombra Adelante (+Z)
                              </button>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-[10px]">
                              <div>
                                <div className="flex justify-between text-slate-300">
                                  <span>Distancia Sombra Z:</span>
                                  <strong className="text-cyan-300">
                                    {lShadZ > 0 ? `+${lShadZ.toFixed(2)}` : lShadZ.toFixed(2)}
                                  </strong>
                                </div>
                                <input
                                  type="range"
                                  min={-0.65}
                                  max={0.65}
                                  step={0.03}
                                  value={lShadZ}
                                  onChange={(e) =>
                                    updateActiveLayer({
                                      layerShadowEnabled: true,
                                      layerShadowOffsetZ: Number(e.target.value),
                                    })
                                  }
                                  className="w-full accent-cyan-400 cursor-pointer"
                                />
                              </div>
                              <div>
                                <div className="flex justify-between text-slate-300">
                                  <span>Opacidad Sombra:</span>
                                  <strong className="text-cyan-300">
                                    {Math.round(lShadOp * 100)}%
                                  </strong>
                                </div>
                                <input
                                  type="range"
                                  min={0.05}
                                  max={0.95}
                                  step={0.05}
                                  value={lShadOp}
                                  onChange={(e) => {
                                    const v = Number(e.target.value);
                                    updateActiveLayer({ layerShadowOpacity: v });
                                    setShadowOpacity(v);
                                  }}
                                  className="w-full accent-cyan-400 cursor-pointer"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

              {/* MENÚ 3: LÁPIZ, GOMA REPARADA Y SELECCIÓN DE PÍXELES -> ASIGNAR NODO DE MOVIMIENTO ELÁSTICO */}
              {activeCleanMenuTab === 'pintar_unir' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-0.5">
                  {/* TARJETA 1: LÁPIZ 3D, GOTERO Y GOMA DE BORRAR (REPARADA EN TODAS LAS MALLAS) */}
                  <div className="lg:col-span-4 p-2.5 rounded-xl bg-slate-900/90 border border-amber-500/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-amber-300 uppercase">
                        ✏️ 1. Lápiz 3D y Goma de Borrar
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-slate-400">Color:</span>
                        <input
                          type="color"
                          value={synapticSample.hex}
                          onChange={(e) => {
                            const hexVal = e.target.value;
                            const r = parseInt(hexVal.slice(1, 3), 16) || 0;
                            const g = parseInt(hexVal.slice(3, 5), 16) || 0;
                            const b = parseInt(hexVal.slice(5, 7), 16) || 0;
                            setSynapticSample((prev) => ({
                              ...prev,
                              r,
                              g,
                              b,
                              hex: hexVal,
                            }));
                          }}
                          className="w-6 h-5 rounded border border-white/40 cursor-pointer bg-transparent"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                      <div>
                        <div className="flex justify-between text-slate-300">
                          <span>Tamaño Lápiz / Goma:</span>
                          <strong className="text-amber-300">
                            {brushRadius.toFixed(2)}
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={0.04}
                          max={0.65}
                          step={0.02}
                          value={brushRadius}
                          onChange={(e) => setBrushRadius(Number(e.target.value))}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-300">
                          <span>Relieve al Pintar (Z):</span>
                          <strong className="text-cyan-300">
                            {synapticSample.z.toFixed(2)}
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={-0.6}
                          max={0.6}
                          step={0.02}
                          value={synapticSample.z}
                          onChange={(e) => {
                            const zVal = Number(e.target.value);
                            setSynapticSample((prev) => ({ ...prev, z: zVal }));
                          }}
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-5 gap-1 pt-0.5">
                      <button
                        onClick={() => setActiveTool('synaptic_pen')}
                        className={`py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                          activeTool === 'synaptic_pen'
                            ? 'bg-amber-400 text-slate-950 border-white font-black'
                            : 'bg-slate-950 border-slate-700 text-amber-200'
                        }`}
                      >
                        ✏️ Lápiz
                      </button>
                      <button
                        onClick={() => setActiveTool('shape_stamp')}
                        className={`py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                          activeTool === 'shape_stamp'
                            ? 'bg-cyan-400 text-slate-950 border-white font-black'
                            : 'bg-slate-950 border-cyan-500/50 text-cyan-200'
                        }`}
                        title="Estampar Flechas Rectas, Curvas, Círculos o Cuadrados en 3D"
                      >
                        📐 Formas
                      </button>
                      <button
                        onClick={() => setActiveTool('eyedropper_3d')}
                        className={`py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                          activeTool === 'eyedropper_3d'
                            ? 'bg-sky-400 text-slate-950 border-white font-black'
                            : 'bg-slate-950 border-slate-700 text-sky-200'
                        }`}
                      >
                        💧 Gotero
                      </button>
                      <button
                        onClick={() => setActiveTool('erase')}
                        className={`py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                          activeTool === 'erase'
                            ? 'bg-rose-500 text-white border-white font-black'
                            : 'bg-slate-950 border-slate-700 text-rose-200'
                        }`}
                      >
                        🧹 Goma
                      </button>
                      <button
                        onClick={() => setActiveTool('restore')}
                        className={`py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                          activeTool === 'restore'
                            ? 'bg-emerald-400 text-slate-950 border-white font-black'
                            : 'bg-slate-950 border-slate-700 text-emerald-200'
                        }`}
                      >
                        ♻️ Recup.
                      </button>
                    </div>

                    {/* BARRA DE POSICIÓN (X, Y, Z) Y GIRO / ROTACIÓN (X°, Y°, Z°) DE LA GRILLA 3D (IDÉNTICA A CAPAS) */}
                    <div className="p-2 rounded-lg bg-slate-950/90 border border-cyan-500/40 space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <button
                          onClick={() => setDrawingWallEnabled(!drawingWallEnabled)}
                          className={`px-2 py-0.5 rounded border text-[9px] font-black cursor-pointer ${
                            drawingWallEnabled
                              ? 'bg-cyan-400 text-slate-950 border-white'
                              : 'bg-slate-900 border-slate-700 text-slate-400'
                          }`}
                        >
                          🧱 Grilla 3D: {drawingWallEnabled ? 'ACTIVA' : 'OFF'}
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setDrawingWallPosX(0);
                              setDrawingWallPosY(0);
                              setDrawingWallOffset(0);
                            }}
                            className="text-[9px] px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-700 cursor-pointer"
                            title="Centrar posición X, Y, Z de la Grilla 3D en (0, 0, 0)"
                          >
                            Pos (0,0,0)
                          </button>
                          <button
                            onClick={() => {
                              setDrawingWallPitchDeg(0);
                              setDrawingWallRotationDeg(0);
                              setDrawingWallRollDeg(0);
                              setDrawingWallOrientation('frontal_xy');
                            }}
                            className="text-[9px] px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-amber-300 border border-slate-700 cursor-pointer"
                            title="Restablecer giros X°, Y°, Z° de la Grilla 3D a (0°, 0°, 0°)"
                          >
                            Giro (0°,0°,0°)
                          </button>
                        </div>
                      </div>

                      {drawingWallEnabled && (
                        <>
                          {/* 1. POSICIÓN GRILLA 3D (Pos X, Pos Y, Profundidad Z) */}
                          <div className="grid grid-cols-3 gap-1.5 text-[9px]">
                            <div>
                              <div className="flex justify-between text-slate-300 mb-0.5">
                                <span>Pos X</span>
                                <span className="text-cyan-300 font-mono">
                                  {drawingWallPosX.toFixed(2)}
                                </span>
                              </div>
                              <div className="flex items-center gap-0.5 mb-0.5">
                                <button
                                  onClick={() =>
                                    setDrawingWallPosX(
                                      Number(
                                        Math.max(-1.2, drawingWallPosX - 0.05).toFixed(2)
                                      )
                                    )
                                  }
                                  className="flex-1 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                                >
                                  -0.05
                                </button>
                                <button
                                  onClick={() =>
                                    setDrawingWallPosX(
                                      Number(
                                        Math.min(1.2, drawingWallPosX + 0.05).toFixed(2)
                                      )
                                    )
                                  }
                                  className="flex-1 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                                >
                                  +0.05
                                </button>
                              </div>
                              <input
                                type="range"
                                min={-1.2}
                                max={1.2}
                                step={0.02}
                                value={drawingWallPosX}
                                onChange={(e) =>
                                  setDrawingWallPosX(parseFloat(e.target.value))
                                }
                                className="w-full accent-cyan-400 cursor-pointer"
                              />
                            </div>

                            <div>
                              <div className="flex justify-between text-slate-300 mb-0.5">
                                <span>Pos Y</span>
                                <span className="text-cyan-300 font-mono">
                                  {drawingWallPosY.toFixed(2)}
                                </span>
                              </div>
                              <div className="flex items-center gap-0.5 mb-0.5">
                                <button
                                  onClick={() =>
                                    setDrawingWallPosY(
                                      Number(
                                        Math.max(-1.2, drawingWallPosY - 0.05).toFixed(2)
                                      )
                                    )
                                  }
                                  className="flex-1 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                                >
                                  -0.05
                                </button>
                                <button
                                  onClick={() =>
                                    setDrawingWallPosY(
                                      Number(
                                        Math.min(1.2, drawingWallPosY + 0.05).toFixed(2)
                                      )
                                    )
                                  }
                                  className="flex-1 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                                >
                                  +0.05
                                </button>
                              </div>
                              <input
                                type="range"
                                min={-1.2}
                                max={1.2}
                                step={0.02}
                                value={drawingWallPosY}
                                onChange={(e) =>
                                  setDrawingWallPosY(parseFloat(e.target.value))
                                }
                                className="w-full accent-cyan-400 cursor-pointer"
                              />
                            </div>

                            <div>
                              <div className="flex justify-between text-cyan-200 font-bold mb-0.5">
                                <span>Prof. Z</span>
                                <span className="text-cyan-300 font-mono">
                                  {drawingWallOffset.toFixed(2)}
                                </span>
                              </div>
                              <div className="flex items-center gap-0.5 mb-0.5">
                                <button
                                  onClick={() => {
                                    const nz = Number(
                                      Math.max(-1.2, drawingWallOffset - 0.05).toFixed(2)
                                    );
                                    setDrawingWallOffset(nz);
                                    setSynapticSample((p) => ({ ...p, z: nz }));
                                  }}
                                  className="flex-1 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-cyan-200 cursor-pointer"
                                >
                                  -0.05
                                </button>
                                <button
                                  onClick={() => {
                                    const nz = Number(
                                      Math.min(1.2, drawingWallOffset + 0.05).toFixed(2)
                                    );
                                    setDrawingWallOffset(nz);
                                    setSynapticSample((p) => ({ ...p, z: nz }));
                                  }}
                                  className="flex-1 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-cyan-200 cursor-pointer"
                                >
                                  +0.05
                                </button>
                              </div>
                              <input
                                type="range"
                                min={-1.2}
                                max={1.2}
                                step={0.02}
                                value={drawingWallOffset}
                                onChange={(e) => {
                                  const nz = parseFloat(e.target.value);
                                  setDrawingWallOffset(nz);
                                  setSynapticSample((p) => ({ ...p, z: nz }));
                                }}
                                className="w-full accent-cyan-400 cursor-pointer"
                              />
                            </div>
                          </div>

                          {/* 2. GIRO / ROTACIÓN GRILLA 3D (Giro X°, Giro Y°, Giro Z°) */}
                          <div className="grid grid-cols-3 gap-1.5 text-[9px] pt-1 border-t border-slate-800">
                            <div>
                              <div className="flex justify-between text-slate-300 mb-0.5">
                                <span>Giro X</span>
                                <span className="text-amber-300 font-mono">
                                  {drawingWallPitchDeg}°
                                </span>
                              </div>
                              <div className="flex items-center gap-0.5 mb-0.5">
                                <button
                                  onClick={() =>
                                    setDrawingWallPitchDeg(
                                      Math.max(-90, drawingWallPitchDeg - 15)
                                    )
                                  }
                                  className="flex-1 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                                >
                                  -15°
                                </button>
                                <button
                                  onClick={() =>
                                    setDrawingWallPitchDeg(
                                      Math.min(90, drawingWallPitchDeg + 15)
                                    )
                                  }
                                  className="flex-1 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                                >
                                  +15°
                                </button>
                              </div>
                              <input
                                type="range"
                                min={-90}
                                max={90}
                                step={1}
                                value={drawingWallPitchDeg}
                                onChange={(e) =>
                                  setDrawingWallPitchDeg(parseInt(e.target.value, 10))
                                }
                                className="w-full accent-amber-400 cursor-pointer"
                              />
                            </div>

                            <div>
                              <div className="flex justify-between text-slate-300 mb-0.5">
                                <span>Giro Y</span>
                                <span className="text-amber-300 font-mono">
                                  {drawingWallRotationDeg}°
                                </span>
                              </div>
                              <div className="flex items-center gap-0.5 mb-0.5">
                                <button
                                  onClick={() =>
                                    setDrawingWallRotationDeg(
                                      Math.max(-180, drawingWallRotationDeg - 15)
                                    )
                                  }
                                  className="flex-1 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                                >
                                  -15°
                                </button>
                                <button
                                  onClick={() =>
                                    setDrawingWallRotationDeg(
                                      Math.min(180, drawingWallRotationDeg + 15)
                                    )
                                  }
                                  className="flex-1 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                                >
                                  +15°
                                </button>
                              </div>
                              <input
                                type="range"
                                min={-180}
                                max={180}
                                step={1}
                                value={drawingWallRotationDeg}
                                onChange={(e) =>
                                  setDrawingWallRotationDeg(
                                    parseInt(e.target.value, 10)
                                  )
                                }
                                className="w-full accent-amber-400 cursor-pointer"
                              />
                            </div>

                            <div>
                              <div className="flex justify-between text-slate-300 mb-0.5">
                                <span>Giro Z</span>
                                <span className="text-amber-300 font-mono">
                                  {drawingWallRollDeg}°
                                </span>
                              </div>
                              <div className="flex items-center gap-0.5 mb-0.5">
                                <button
                                  onClick={() =>
                                    setDrawingWallRollDeg(
                                      Math.max(-180, drawingWallRollDeg - 15)
                                    )
                                  }
                                  className="flex-1 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                                >
                                  -15°
                                </button>
                                <button
                                  onClick={() =>
                                    setDrawingWallRollDeg(
                                      Math.min(180, drawingWallRollDeg + 15)
                                    )
                                  }
                                  className="flex-1 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                                >
                                  +15°
                                </button>
                              </div>
                              <input
                                type="range"
                                min={-180}
                                max={180}
                                step={1}
                                value={drawingWallRollDeg}
                                onChange={(e) =>
                                  setDrawingWallRollDeg(parseInt(e.target.value, 10))
                                }
                                className="w-full accent-amber-400 cursor-pointer"
                              />
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* TARJETA 2: SELECCIONAR PÍXELES -> ASIGNAR NODO DE MOVIMIENTO ELÁSTICO (SE ESTIRA SIN DESACOPLAR) */}
                  <div className="lg:col-span-4 p-2.5 rounded-xl bg-slate-900/90 border-2 border-emerald-500/60 space-y-2">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-black text-emerald-300 uppercase">
                        🌐 2. Selección → Nodo de Movimiento
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            const nextActive = activeTool !== 'sphere_selector';
                            setSphereSelectorEnabled(nextActive);
                            setActiveTool(nextActive ? 'sphere_selector' : 'orbit');
                          }}
                          className={`px-2 py-0.5 rounded border text-[10px] font-black cursor-pointer ${
                            activeTool === 'sphere_selector'
                              ? 'bg-cyan-400 text-slate-950 border-white'
                              : 'bg-slate-950 border-cyan-500/50 text-cyan-200'
                          }`}
                        >
                          {activeTool === 'sphere_selector'
                            ? '🌐 Cerrar Esfera'
                            : '🌐 Mover Selección'}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={handleAssignElasticNodeToSelection}
                        className="py-1.5 px-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-[10px] cursor-pointer shadow flex items-center justify-center gap-1"
                        title="Crea un Nodo de Movimiento anclado a los píxeles seleccionados. Al moverlo, los píxeles se estiran elásticamente sin despegarse de la foto."
                      >
                        <span>📍 Asignar Nodo a Selección</span>
                      </button>
                      <button
                        onClick={handleCreateBreathingKeyframesOnSelection}
                        className={`py-1.5 px-2 rounded-xl font-black text-[10px] cursor-pointer shadow flex items-center justify-center gap-1 ${
                          isPlayingSlowMo && exoNodes.length > 0
                            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border border-white'
                            : 'bg-rose-500 hover:bg-rose-400 text-white'
                        }`}
                        title="Activa o desactiva el Respiro / Palpitar automático en los píxeles seleccionados"
                      >
                        <span>
                          {isPlayingSlowMo && exoNodes.length > 0
                            ? '🚫 Apagar Respiro'
                            : '💓 Dar Respiro a Selección'}
                        </span>
                      </button>
                    </div>

                    {/* Botones directos para Ocultar las guías de los nodos o Desactivarlos por completo */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={handleToggleNodesAndSphereVisibility}
                        className={`py-1 px-2 rounded-lg border font-bold text-[10px] cursor-pointer flex items-center justify-center gap-1 ${
                          exoVisibleSuit || sphereSelectorEnabled
                            ? 'bg-slate-950 hover:bg-slate-800 border-cyan-400/60 text-cyan-200'
                            : 'bg-cyan-950/70 border-cyan-500/40 text-cyan-300'
                        }`}
                        title="Oculta los octaedros, líneas y esfera en pantalla sin detener el movimiento del holograma"
                      >
                        <span>
                          {exoVisibleSuit || sphereSelectorEnabled
                            ? '👁️ Ocultar Nodos en Pantalla'
                            : '👁️ Mostrar Nodos en Pantalla'}
                        </span>
                      </button>
                      <button
                        onClick={handleDeactivateAndClearNodes}
                        className="py-1 px-2 rounded-lg bg-rose-950/90 hover:bg-rose-800 border border-rose-500/70 text-rose-200 font-black text-[10px] cursor-pointer flex items-center justify-center gap-1"
                        title="Desactiva todos los nodos, detiene el respiro y devuelve la malla a su estado original limpio"
                      >
                        <span>🚫 Quitar Nodos / Parar</span>
                      </button>
                    </div>

                    {/* Tamaño y posición de la esfera de selección */}
                    <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                      <div>
                        <span className="text-slate-400 block">
                          Radio ({sphereRadius.toFixed(2)})
                        </span>
                        <input
                          type="range"
                          min={0.18}
                          max={1.4}
                          step={0.04}
                          value={sphereRadius}
                          onChange={(e) => {
                            setSphereSelectorEnabled(true);
                            setSphereRadius(Number(e.target.value));
                          }}
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <span className="text-slate-400 block">
                          Sel X ({sphereCenter.x.toFixed(1)})
                        </span>
                        <input
                          type="range"
                          min={-1.2}
                          max={1.2}
                          step={0.05}
                          value={sphereCenter.x}
                          onChange={(e) => {
                            setSphereSelectorEnabled(true);
                            setSphereCenter((p) => ({
                              ...p,
                              x: Number(e.target.value),
                            }));
                          }}
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <span className="text-slate-400 block">
                          Sel Y ({sphereCenter.y.toFixed(1)})
                        </span>
                        <input
                          type="range"
                          min={-1.2}
                          max={1.2}
                          step={0.05}
                          value={sphereCenter.y}
                          onChange={(e) => {
                            setSphereSelectorEnabled(true);
                            setSphereCenter((p) => ({
                              ...p,
                              y: Number(e.target.value),
                            }));
                          }}
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* TARJETA 3: MOVER NODOS FIJOS FOTOGRAMA A FOTOGRAMA + DUPLICAR FOTOGRAMA */}
                  <div className="lg:col-span-4 p-2.5 rounded-xl bg-slate-900/90 border border-purple-500/40 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="text-[11px] font-black text-purple-300 uppercase">
                        🦴 3. Articular Nodos ({exoNodes.length})
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {exoNodes.length > 0 && (
                          <select
                            value={selectedBoneId}
                            onChange={(e) => {
                              setSelectedBoneId(e.target.value);
                              setExoEnabled(true);
                              setExoVisibleSuit(true);
                              setActiveTool('exo_drag');
                            }}
                            className="bg-slate-950 border border-purple-400/60 text-purple-200 rounded-lg px-1.5 py-0.5 text-[10px] font-bold max-w-[115px]"
                          >
                            {exoNodes.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          onClick={() => {
                            if (activeTool === 'exo_drag') {
                              setActiveTool('orbit');
                            } else {
                              setExoEnabled(true);
                              setExoVisibleSuit(true);
                              setActiveTool('exo_drag');
                            }
                          }}
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                            activeTool === 'exo_drag'
                              ? 'bg-emerald-400 text-slate-950 border-white font-black'
                              : 'bg-slate-950 border-emerald-500/40 text-emerald-300'
                          }`}
                          title="Activar o salir del modo arrastrar nodo con el mouse"
                        >
                          ✋ Mover
                        </button>
                        {exoNodes.length > 0 && (
                          <>
                            <button
                              onClick={handleDeleteSelectedNode}
                              className="px-1.5 py-0.5 rounded bg-slate-950 hover:bg-rose-900 border border-rose-500/50 text-rose-300 text-[10px] font-bold cursor-pointer"
                              title="Borrar el nodo seleccionado actualmente"
                            >
                              🗑️
                            </button>
                            <button
                              onClick={handleDeactivateAndClearNodes}
                              className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black cursor-pointer"
                              title="Desactivar y quitar todos los nodos"
                            >
                              🚫 Quitar Todos
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {(() => {
                      const curBone =
                        exoNodes.find((b) => b.id === selectedBoneId) ||
                        exoNodes[0];
                      if (!curBone) {
                        return (
                          <div className="text-[10px] text-slate-400 py-2">
                            Sin nodos activos. Selecciona píxeles y pulsa &quot;📍 Asignar Nodo a Selección&quot; o &quot;💓 Dar Respiro&quot;.
                          </div>
                        );
                      }
                      return (
                        <div className="space-y-2">
                          {/* INTERRUPTOR DE 2 PASOS: 1. POSICIONAR NODO NEUTRO (SIN MOVER PIEZA) vs 2. ANCLAR NODO (MOVER PIEZA) */}
                          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-950 border border-purple-500/40">
                            <button
                              onClick={() => {
                                isBoneAnchoredModeRef.current = false;
                                setIsBoneAnchoredMode(false);
                                setExoEnabled(true);
                                setExoVisibleSuit(true);
                                setActiveTool('exo_drag');
                                // Al volver a modo Posicionar Neutro, dejamos dx=0, dy=0, dz=0 para no deformar la pieza mientras se ubica el nodo
                                updateSelectedBone({
                                  dx: 0,
                                  dy: 0,
                                  dz: 0,
                                  rotZDeg: 0,
                                });
                                showToast(
                                  '📍 Modo 1: Posicionar Nodo (Neutro). Mueve el nodo en X, Y, Z con las barras o el mouse sin mover ni deformar la pieza.'
                                );
                              }}
                              className={`py-1.5 px-2 rounded-md text-[10px] font-black cursor-pointer transition-all ${
                                !isBoneAnchoredMode
                                  ? 'bg-amber-400 text-slate-950 border border-white shadow'
                                  : 'bg-slate-900 text-amber-200/80 hover:text-amber-200 border border-slate-800'
                              }`}
                              title="Mueve únicamente la coordenada base (X, Y, Z) del nodo en neutro sin deformar ni arrastrar la pieza"
                            >
                              📍 1. Posicionar Nodo (Neutro)
                            </button>
                            <button
                              onClick={() => {
                                isBoneAnchoredModeRef.current = true;
                                setIsBoneAnchoredMode(true);
                                setExoEnabled(true);
                                setExoVisibleSuit(true);
                                setActiveTool('exo_drag');
                                showToast(
                                  `🔒 Modo 2: Nodo Anclado en (${curBone.restX.toFixed(2)}, ${curBone.restY.toFixed(2)}, ${curBone.restZ.toFixed(2)}). ¡Ahora al mover el nodo se mueve la pieza!`
                                );
                              }}
                              className={`py-1.5 px-2 rounded-md text-[10px] font-black cursor-pointer transition-all ${
                                isBoneAnchoredMode
                                  ? 'bg-emerald-400 text-slate-950 border border-white shadow'
                                  : 'bg-slate-900 text-emerald-300/80 hover:text-emerald-200 border border-slate-800'
                              }`}
                              title="Fija el nodo en su coordenada actual para que al arrastrarlo mueva y articule la pieza del holograma"
                            >
                              🔒 2. Anclar (Mover Pieza)
                            </button>
                          </div>

                          {!isBoneAnchoredMode ? (
                            /* CONTROLES MODO 1: POSICIONAR NODO EN NEUTRO (restX, restY, restZ, radius) — 0% DEFORMACIÓN DE PIEZA */
                            <div className="p-2 rounded-lg bg-amber-950/20 border border-amber-500/40 space-y-1.5">
                              <div className="flex items-center justify-between text-[9px] text-amber-200">
                                <span className="font-bold">
                                  📍 Ubicando Nodo en Neutro (La pieza NO se mueve):
                                </span>
                                <button
                                  onClick={() =>
                                    updateSelectedBone({
                                      restX: 0,
                                      restY: 0,
                                      restZ: 0,
                                      dx: 0,
                                      dy: 0,
                                      dz: 0,
                                    })
                                  }
                                  className="px-1.5 py-0.5 rounded bg-slate-950 border border-amber-500/40 text-amber-300 cursor-pointer"
                                >
                                  Centro (0,0,0)
                                </button>
                              </div>
                              <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                                <div>
                                  <span className="text-amber-200 block">
                                    Nodo X ({curBone.restX.toFixed(2)})
                                  </span>
                                  <input
                                    type="range"
                                    min={-1.2}
                                    max={1.2}
                                    step={0.02}
                                    value={curBone.restX}
                                    onChange={(e) =>
                                      updateSelectedBone({
                                        restX: Number(e.target.value),
                                        dx: 0,
                                        dy: 0,
                                        dz: 0,
                                      })
                                    }
                                    className="w-full accent-amber-400 cursor-pointer"
                                  />
                                </div>
                                <div>
                                  <span className="text-amber-200 block">
                                    Nodo Y ({curBone.restY.toFixed(2)})
                                  </span>
                                  <input
                                    type="range"
                                    min={-1.2}
                                    max={1.2}
                                    step={0.02}
                                    value={curBone.restY}
                                    onChange={(e) =>
                                      updateSelectedBone({
                                        restY: Number(e.target.value),
                                        dx: 0,
                                        dy: 0,
                                        dz: 0,
                                      })
                                    }
                                    className="w-full accent-amber-400 cursor-pointer"
                                  />
                                </div>
                                <div>
                                  <span className="text-cyan-200 font-bold block">
                                    Prof. Z ({curBone.restZ.toFixed(2)})
                                  </span>
                                  <input
                                    type="range"
                                    min={-1.2}
                                    max={1.2}
                                    step={0.02}
                                    value={curBone.restZ}
                                    onChange={(e) =>
                                      updateSelectedBone({
                                        restZ: Number(e.target.value),
                                        dx: 0,
                                        dy: 0,
                                        dz: 0,
                                      })
                                    }
                                    className="w-full accent-cyan-400 cursor-pointer"
                                  />
                                </div>
                                <div>
                                  <span className="text-slate-300 block">
                                    Radio ({curBone.radius.toFixed(2)})
                                  </span>
                                  <input
                                    type="range"
                                    min={0.2}
                                    max={1.6}
                                    step={0.04}
                                    value={curBone.radius}
                                    onChange={(e) =>
                                      updateSelectedBone({
                                        radius: Number(e.target.value),
                                      })
                                    }
                                    className="w-full accent-amber-400 cursor-pointer"
                                  />
                                </div>
                              </div>
                            </div>
                          ) : (
                            /* CONTROLES MODO 2: NODO ANCLADO — MUEVE Y ARTICULA LA PIEZA (dx, dy, dz, radius) */
                            <div className="p-2 rounded-lg bg-emerald-950/20 border border-emerald-500/40 space-y-1.5">
                              <div className="flex items-center justify-between text-[9px] text-emerald-200">
                                <span className="font-bold">
                                  🔒 Nodo Anclado en ({curBone.restX.toFixed(2)}, {curBone.restY.toFixed(2)}, {curBone.restZ.toFixed(2)}) — Moviendo Pieza:
                                </span>
                                <button
                                  onClick={() =>
                                    updateSelectedBone({
                                      dx: 0,
                                      dy: 0,
                                      dz: 0,
                                      rotZDeg: 0,
                                    })
                                  }
                                  className="px-1.5 py-0.5 rounded bg-slate-950 border border-emerald-500/40 text-emerald-300 cursor-pointer"
                                >
                                  Soltar Tensión (0)
                                </button>
                              </div>
                              <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                                <div>
                                  <span className="text-slate-300 block">
                                    Estirar X ({curBone.dx.toFixed(2)})
                                  </span>
                                  <input
                                    type="range"
                                    min={-0.8}
                                    max={0.8}
                                    step={0.02}
                                    value={curBone.dx}
                                    onChange={(e) =>
                                      updateSelectedBone({
                                        dx: Number(e.target.value),
                                      })
                                    }
                                    className="w-full accent-emerald-400 cursor-pointer"
                                  />
                                </div>
                                <div>
                                  <span className="text-slate-300 block">
                                    Estirar Y ({curBone.dy.toFixed(2)})
                                  </span>
                                  <input
                                    type="range"
                                    min={-0.8}
                                    max={0.8}
                                    step={0.02}
                                    value={curBone.dy}
                                    onChange={(e) =>
                                      updateSelectedBone({
                                        dy: Number(e.target.value),
                                      })
                                    }
                                    className="w-full accent-emerald-400 cursor-pointer"
                                  />
                                </div>
                                <div>
                                  <span className="text-cyan-200 font-bold block">
                                    Pulso Z ({curBone.dz.toFixed(2)})
                                  </span>
                                  <input
                                    type="range"
                                    min={-0.8}
                                    max={0.8}
                                    step={0.02}
                                    value={curBone.dz}
                                    onChange={(e) =>
                                      updateSelectedBone({
                                        dz: Number(e.target.value),
                                      })
                                    }
                                    className="w-full accent-cyan-400 cursor-pointer"
                                  />
                                </div>
                                <div>
                                  <span className="text-amber-200 block">
                                    Radio ({curBone.radius.toFixed(2)})
                                  </span>
                                  <input
                                    type="range"
                                    min={0.2}
                                    max={1.6}
                                    step={0.04}
                                    value={curBone.radius}
                                    onChange={(e) =>
                                      updateSelectedBone({
                                        radius: Number(e.target.value),
                                      })
                                    }
                                    className="w-full accent-amber-400 cursor-pointer"
                                  />
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                      <button
                        onClick={handleCaptureExoKeyframe}
                        className="py-1.5 px-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] cursor-pointer"
                      >
                        📸 + Fotograma #{exoKeyframes.length + 1}
                      </button>
                      <button
                        onClick={() => handleDuplicateKeyframe()}
                        className="py-1.5 px-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] cursor-pointer"
                        title="Duplica el fotograma actual para tener respaldo si te equivocas al mover"
                      >
                        📋 Duplicar Foto
                      </button>
                      <button
                        onClick={() => handleCutOrCopySphereSelectionToNewLayer('cut')}
                        className="py-1.5 px-2 rounded-lg bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-200 font-bold text-[10px] cursor-pointer"
                        title="Cortar selección a una nueva capa independiente"
                      >
                        ✂️ Cortar a Capa
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* MENÚ 4: GUARDAR Y PASAR A TEATRO */}
              {activeCleanMenuTab === 'guardar_teatro' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-0.5">
                  <div className="lg:col-span-5 p-2.5 rounded-xl bg-slate-900/90 border border-emerald-500/40 space-y-2">
                    <div className="text-[11px] font-black text-emerald-300 uppercase">
                      🎭 Enviar Objeto 3D a Otras Mesas
                    </div>
                    <div className="flex flex-wrap items-center gap-2 p-2 rounded-lg bg-slate-950/90 border border-cyan-500/40">
                      <button
                        onClick={() => setHoloVisionAssigned(!holoVisionAssigned)}
                        className={`px-2.5 py-1 rounded border text-[10px] font-black cursor-pointer ${
                          holoVisionAssigned
                            ? 'bg-cyan-400 text-slate-950 border-white'
                            : 'bg-slate-900 border-slate-700 text-cyan-200'
                        }`}
                      >
                        👁️ Asignar Visión: {holoVisionAssigned ? 'ACTIVA' : 'OFF'}
                      </button>
                      {holoVisionAssigned && (
                        <select
                          value={holoVisionNodeAnchor}
                          onChange={(e) =>
                            setHoloVisionNodeAnchor(
                              e.target.value as 'head' | 'center' | 'hand' | 'foot'
                            )
                          }
                          className="bg-slate-900 border border-cyan-500/40 rounded px-2 py-1 text-[10px] text-cyan-200 font-bold outline-none"
                        >
                          <option value="head">🧠 Desde Cabeza</option>
                          <option value="center">🎯 Desde Centro</option>
                          <option value="hand">✋ Desde Mano</option>
                          <option value="foot">🦶 Desde Pie</option>
                        </select>
                      )}
                      <span className="text-[9px] text-slate-400">
                        Activa una perspectiva en primera persona al pasar este holograma a Mesa de Trabajo.
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      <button
                        onClick={() => {
                          handleSendToStage07();
                          if (onNavigateToStage) onNavigateToStage();
                        }}
                        className="py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-300 hover:from-emerald-300 hover:to-cyan-200 text-slate-950 font-black text-[11px] cursor-pointer shadow"
                      >
                        🎭 Pasar a Mesa de Trabajo (Teatro)
                      </button>
                      <button
                        onClick={handleSendToNpcFactory}
                        className="py-2 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] cursor-pointer shadow"
                      >
                        🧍‍♂️ Pasar a Hombre Basal & NPC
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-4 p-2.5 rounded-xl bg-slate-900/90 border border-cyan-500/40 space-y-2">
                    <div className="text-[11px] font-black text-cyan-300 uppercase">
                      💾 Guardar y Exportar 3D / 4D
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={handleExportCoordinateFile}
                        className="py-1.5 px-2 rounded-lg bg-cyan-950 hover:bg-cyan-900 border border-cyan-400/70 text-cyan-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Guardar (.luct)</span>
                      </button>
                      <button
                        onClick={() => coordinateFileInputRef.current?.click()}
                        className="py-1.5 px-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-cyan-500/50 text-cyan-100 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Cargar (.luct)</span>
                      </button>
                      <input
                        ref={coordinateFileInputRef}
                        type="file"
                        accept=".luct,.json"
                        onChange={handleImportCoordinateFile}
                        className="hidden"
                      />
                      <button
                        onClick={handleExportOBJ}
                        className="py-1.5 px-2 rounded-lg bg-sky-950 hover:bg-sky-900 border border-sky-400 text-sky-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer shadow-sm"
                        title="Exportar archivo Wavefront OBJ con coordenadas tridimensionales y color por vértice"
                      >
                        <Box className="w-3.5 h-3.5 text-sky-400" />
                        <span>Bajar .OBJ (3D)</span>
                      </button>
                      <button
                        onClick={handleExportSTL}
                        className="py-1.5 px-2 rounded-lg bg-emerald-950 hover:bg-emerald-900 border border-emerald-400 text-emerald-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer shadow-sm"
                        title="Exportar archivo STL Binario hermético universal para Cura, Bambu Studio e impresoras 3D/4D"
                      >
                        <Printer className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Bajar .STL (Slicer)</span>
                      </button>
                      <button
                        onClick={handleExport4DSequence}
                        className="py-1.5 px-2 rounded-lg bg-purple-950 hover:bg-purple-900 border border-purple-400 text-purple-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer col-span-2 shadow-sm"
                        title="Exportar contenedor 4D (.luct4d) con geometría base t0 y secuencia temporal de morfogénesis / polímeros inteligentes"
                      >
                        <Clock className="w-3.5 h-3.5 text-purple-400" />
                        <span>Bajar .LUCT4D (Secuencia Temporal 4D)</span>
                      </button>
                      <button
                        onClick={handleDownloadSnapshot}
                        className="py-1.5 px-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Foto PNG</span>
                      </button>
                      <button
                        onClick={() => {
                          setSavePromptModalTab('save_snes');
                          setIsSavePromptModalOpen(true);
                        }}
                        className="py-1.5 px-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-purple-500/50 text-purple-200 font-bold text-[10px] cursor-pointer"
                      >
                        🔐 Código .SAV
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-3 p-2.5 rounded-xl bg-slate-900/90 border border-slate-700 space-y-2">
                    <div className="text-[11px] font-black text-slate-300 uppercase">
                      ✨ Ejemplos y Lienzo
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          onClick={handleLoadBabyBreathingKeyframeDemo}
                          className="py-1.5 px-2 rounded-lg bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-rose-200 font-bold text-[10px] cursor-pointer"
                        >
                          👶 Demo Bebé
                        </button>
                        <button
                          onClick={handleClearCanvasBlankSheet}
                          className="py-1.5 px-2 rounded-lg bg-slate-950 hover:bg-rose-950 border border-rose-500/60 text-rose-200 font-bold text-[10px] cursor-pointer"
                        >
                          🗑️ En Blanco
                        </button>
                      </div>
                      <button
                        onClick={() =>
                          setShowLegacyAdvancedMenus(!showLegacyAdvancedMenus)
                        }
                        className="py-1 px-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-400 text-[10px] cursor-pointer"
                      >
                        {showLegacyAdvancedMenus
                          ? '🔼 Ocultar Controles de Laboratorio'
                          : '⚙️ Mostrar Controles de Laboratorio'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════════════
          ⭐ BARRA DE FAVORITOS Y ACCESO RÁPIDO EDITABLE (SELECCIONA TUS ICONOS MÁS USADOS)
         ═════════════════════════════════════════════════════════════════════════ */}
      {!isWorkMenuHidden && (
        <div
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className={`relative z-20 lg:absolute lg:bottom-16 lg:left-2.5 lg:right-2.5 lg:max-w-7xl lg:mx-auto lg:z-30 bg-slate-950/95 lg:bg-slate-950/90 backdrop-blur-md border-t border-cyan-500/30 lg:border lg:border-cyan-500/40 lg:rounded-xl px-2.5 py-2 lg:py-1.5 shadow-xl space-y-1.5 font-mono text-xs ${
            isFullScreen ? 'hidden lg:block' : ''
          }`}
        >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Iconos Favoritos Activos */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-black text-amber-300 uppercase mr-0.5 flex items-center gap-1">
              <span>⭐ Acceso Rápido:</span>
            </span>

            {favoriteBarItems.includes('orbit') && (
              <button
                onClick={() => setActiveTool('orbit')}
                className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-all ${
                  activeTool === 'orbit'
                    ? 'bg-cyan-400 text-slate-950 border-white font-black shadow'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                }`}
                title="Girar cámara 3D alrededor del holograma"
              >
                <span>🔄 Girar Vista</span>
              </button>
            )}

            {favoriteBarItems.includes('pen') && (
              <>
                <button
                  onClick={() => setActiveTool('synaptic_pen')}
                  className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-all ${
                    activeTool === 'synaptic_pen'
                      ? 'bg-amber-400 text-slate-950 border-white font-black shadow'
                      : 'bg-slate-900 hover:bg-slate-800 text-amber-200 border-slate-700'
                  }`}
                  title="Lápiz 3D para pintar píxeles con relieve"
                >
                  <span>✏️ Lápiz 3D</span>
                </button>
                <button
                  onClick={() => setActiveTool('shape_stamp')}
                  className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-all ${
                    activeTool === 'shape_stamp'
                      ? 'bg-cyan-400 text-slate-950 border-white font-black shadow'
                      : 'bg-slate-900 hover:bg-slate-800 text-cyan-200 border-cyan-500/40'
                  }`}
                  title="Estampar flechas rectas, curvas, círculos y cuadrados 3D para explicaciones"
                >
                  <span>📐 Flechas/Formas</span>
                </button>
              </>
            )}

            {favoriteBarItems.includes('eraser') && (
              <button
                onClick={() => setActiveTool('erase')}
                className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-all ${
                  activeTool === 'erase'
                    ? 'bg-rose-500 text-white border-white font-black shadow'
                    : 'bg-slate-900 hover:bg-slate-800 text-rose-200 border-slate-700'
                }`}
                title="Goma de borrar píxeles en cualquier superficie"
              >
                <span>🧹 Goma</span>
              </button>
            )}

            {favoriteBarItems.includes('restore') && (
              <button
                onClick={() => setActiveTool('restore')}
                className={`px-2 py-1.5 rounded-lg border font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-all ${
                  activeTool === 'restore'
                    ? 'bg-emerald-400 text-slate-950 border-white font-black shadow'
                    : 'bg-slate-900 hover:bg-slate-800 text-emerald-200 border-slate-700'
                }`}
                title="Recuperar píxeles borrados"
              >
                <span>♻️ Recuperar</span>
              </button>
            )}

            {favoriteBarItems.includes('sphere_select') && (
              <button
                onClick={() => {
                  const nextActive = activeTool !== 'sphere_selector';
                  setSphereSelectorEnabled(nextActive);
                  setActiveTool(nextActive ? 'sphere_selector' : 'orbit');
                }}
                className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-all ${
                  activeTool === 'sphere_selector'
                    ? 'bg-cyan-400 text-slate-950 border-white font-black shadow'
                    : 'bg-slate-900 hover:bg-slate-800 text-cyan-200 border-cyan-500/40'
                }`}
                title="Seleccionar una región de píxeles con la Esfera 3D"
              >
                <span>🌐 Selección</span>
              </button>
            )}

            {favoriteBarItems.includes('bind_node') && (
              <button
                onClick={handleAssignElasticNodeToSelection}
                className="px-2.5 py-1.5 rounded-lg border border-emerald-400/70 bg-emerald-950/80 hover:bg-emerald-900 text-emerald-200 font-black text-[11px] flex items-center gap-1 cursor-pointer transition-all"
                title="Asigna un Nodo de Movimiento Elástico a la selección actual (se estira sin desacoplarse)"
              >
                <span>📍 Nodo a Selección</span>
              </button>
            )}

            {favoriteBarItems.includes('move_node') && (
              <button
                onClick={() => {
                  if (activeTool === 'exo_drag') {
                    setActiveTool('orbit');
                  } else {
                    setExoEnabled(true);
                    setExoVisibleSuit(true);
                    setActiveTool('exo_drag');
                  }
                }}
                className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-all ${
                  activeTool === 'exo_drag'
                    ? 'bg-purple-400 text-slate-950 border-white font-black shadow'
                    : 'bg-slate-900 hover:bg-slate-800 text-purple-200 border-purple-500/40'
                }`}
                title="Mover los Nodos Elásticos en el lienzo para articular fotograma a fotograma (clic de nuevo para salir)"
              >
                <span>🦴 Mover Nodos</span>
              </button>
            )}

            {favoriteBarItems.includes('baby_breath') && (
              <button
                onClick={handleCreateBreathingKeyframesOnSelection}
                className={`px-2.5 py-1.5 rounded-lg border font-black text-[11px] flex items-center gap-1 cursor-pointer transition-all ${
                  isPlayingSlowMo && exoNodes.length > 0
                    ? 'bg-rose-500 text-white border-white shadow-[0_0_12px_rgba(244,63,94,0.65)]'
                    : 'border-rose-400/70 bg-rose-950/80 hover:bg-rose-900 text-rose-200'
                }`}
                title="Activa el Respiro / Palpitar en los píxeles seleccionados, o vuelve a pulsarlo para apagarlo"
              >
                <span>
                  {isPlayingSlowMo && exoNodes.length > 0
                    ? '💓 Respiro: ON (Apagar)'
                    : '💓 Dar Respiro'}
                </span>
              </button>
            )}

            {/* Botones rápidos visibles cuando hay Nodos o Respiro activos: Ocultar Guías 3D o Quitar Nodos por completo */}
            {(exoNodes.length > 0 || exoVisibleSuit || sphereSelectorEnabled || isPlayingSlowMo) && (
              <>
                <button
                  onClick={handleToggleNodesAndSphereVisibility}
                  className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-all ${
                    exoVisibleSuit || sphereSelectorEnabled
                      ? 'bg-slate-900 hover:bg-slate-800 text-cyan-200 border-cyan-400/60'
                      : 'bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border-cyan-500/40'
                  }`}
                  title="Ocultar o mostrar los nodos y la esfera en pantalla sin detener el movimiento"
                >
                  <span>
                    {exoVisibleSuit || sphereSelectorEnabled
                      ? '👁️ Ocultar Nodos'
                      : '👁️ Ver Nodos'}
                  </span>
                </button>
                <button
                  onClick={handleDeactivateAndClearNodes}
                  className="px-2.5 py-1.5 rounded-lg border border-rose-400 bg-rose-950 hover:bg-rose-800 text-rose-100 font-black text-[11px] flex items-center gap-1 cursor-pointer transition-all shadow"
                  title="Desactivar y quitar todos los nodos y detener el respiro"
                >
                  <span>🚫 Quitar Nodos</span>
                </button>
              </>
            )}

            {favoriteBarItems.includes('mirror_solid') &&
              (() => {
                const curL =
                  layers.find((l) => l.id === activeLayerId) || layers[0];
                const isMir = curL?.layerMirrorSolid ?? mirrorSolidEnabled;
                return (
                  <button
                    onClick={() => {
                      const next = !isMir;
                      updateActiveLayer({ layerMirrorSolid: next });
                      mirrorSolidEnabledRef.current = next;
                      setMirrorSolidEnabled(next);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border font-black text-[11px] flex items-center gap-1 cursor-pointer transition-all ${
                      isMir
                        ? 'bg-gradient-to-r from-emerald-400 to-cyan-300 text-slate-950 border-white shadow'
                        : 'bg-slate-900 hover:bg-slate-800 text-cyan-300 border-cyan-500/50'
                    }`}
                    title="Cara Espejo Sólida sin hueco central en esta capa"
                  >
                    <span>🪞 Espejo: {isMir ? 'ON' : 'OFF'}</span>
                  </button>
                );
              })()}

            {favoriteBarItems.includes('shadow_dir') &&
              (() => {
                const curL =
                  layers.find((l) => l.id === activeLayerId) || layers[0];
                const isInv = curL?.layerInvertRelief ?? invertRelief;
                return (
                  <button
                    onClick={() => {
                      const next = !isInv;
                      updateActiveLayer({ layerInvertRelief: next });
                      setInvertRelief(next);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-all ${
                      isInv
                        ? 'bg-amber-400 text-slate-950 border-white font-black'
                        : 'bg-slate-900 hover:bg-slate-800 text-amber-200 border-amber-500/40'
                    }`}
                    title="Alternar Profundidad por Sombra hacia Adelante (+Z) o hacia Atrás (-Z) en esta capa"
                  >
                    <span>{isInv ? '🌑 Sombra +Z' : '☀️ Luz +Z'}</span>
                  </button>
                );
              })()}

            {favoriteBarItems.includes('remove_bg') &&
              (() => {
                const curL =
                  layers.find((l) => l.id === activeLayerId) || layers[0];
                const isRem = curL?.layerRemoveBg ?? removeBg;
                return (
                  <button
                    onClick={() => {
                      const next = !isRem;
                      updateActiveLayer({ layerRemoveBg: next });
                      setRemoveBg(next);
                    }}
                    className={`px-2 py-1.5 rounded-lg border font-bold text-[11px] cursor-pointer transition-all ${
                      isRem
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                    title="Quitar fondo en la capa activa"
                  >
                    ✂️ Fondo: {isRem ? 'SI' : 'NO'}
                  </button>
                );
              })()}

            {favoriteBarItems.includes('dup_keyframe') && (
              <button
                onClick={() => handleDuplicateKeyframe()}
                className="px-2.5 py-1.5 rounded-lg border border-amber-400/60 bg-slate-900 hover:bg-slate-800 text-amber-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                title="Duplicar el último fotograma por si te equivocas al mover"
              >
                <span>📋 Duplicar Foto</span>
              </button>
            )}

            {favoriteBarItems.includes('quartz_neon') && (
              <button
                onClick={() => {
                  updateActiveLayer({ layerColorMode: 'quartz_diamond_neon' });
                  setColorMode('quartz_diamond_neon');
                }}
                className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-all ${
                  (activeLayer?.layerColorMode ?? colorMode) === 'quartz_diamond_neon'
                    ? 'bg-cyan-400 text-slate-950 border-white font-black shadow-[0_0_12px_rgba(6,182,212,0.6)]'
                    : 'bg-slate-900 hover:bg-slate-800 text-cyan-200 border-cyan-500/50'
                }`}
                title="Activar filtro visual Cuarzo y Diamante Neón"
              >
                <span>💎 Cuarzo Neón</span>
              </button>
            )}

            {favoriteBarItems.includes('export_obj') && (
              <button
                onClick={handleExportOBJ}
                className="px-2.5 py-1.5 rounded-lg border border-sky-400 bg-sky-950 hover:bg-sky-900 text-sky-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer shadow-sm"
                title="Bajar modelo 3D en formato Wavefront .OBJ con colores"
              >
                <Box className="w-3.5 h-3.5 text-sky-400" />
                <span>📦 .OBJ</span>
              </button>
            )}

            {favoriteBarItems.includes('export_stl') && (
              <button
                onClick={handleExportSTL}
                className="px-2.5 py-1.5 rounded-lg border border-emerald-400 bg-emerald-950 hover:bg-emerald-900 text-emerald-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer shadow-sm"
                title="Bajar modelo hermético para Impresoras 3D/4D en formato .STL Binario"
              >
                <Printer className="w-3.5 h-3.5 text-emerald-400" />
                <span>🖨️ .STL</span>
              </button>
            )}
          </div>

          {/* Controles derechos: Deshacer, Rehacer, Centrar, Capas, Editar Favoritos y Modo Limpio */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={handleUndo}
              title="Deshacer último cambio (Ctrl+Z)"
              className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer flex items-center gap-1"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleRedo}
              title="Rehacer cambio (Ctrl+Y)"
              className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer flex items-center gap-1"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={resetCamera}
              title="Centrar vista 3D"
              className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer flex items-center gap-1 text-[11px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setIsLayersHudPinned(!isLayersHudPinned)}
              title="Abrir panel flotante de capas y giros X/Y/Z"
              className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] cursor-pointer flex items-center gap-1 ${
                isLayersHudPinned
                  ? 'bg-amber-400 text-slate-950 border-white font-black'
                  : 'bg-slate-900 hover:bg-slate-800 text-amber-300 border-amber-500/40'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Capas</span>
            </button>
            <button
              onClick={() => setIsEditingFavoritesBar(!isEditingFavoritesBar)}
              title="Personalizar qué iconos aparecen en tu Barra de Favoritos"
              className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] cursor-pointer ${
                isEditingFavoritesBar
                  ? 'bg-amber-400 text-slate-950 border-white font-black'
                  : 'bg-slate-900 hover:bg-slate-800 text-amber-200 border-amber-500/40'
              }`}
            >
              ⚙️ Editar ⭐
            </button>
            <button
              onClick={() => setIsWorkMenuHidden(!isWorkMenuHidden)}
              title="Ocultar o mostrar el panel de menús de arriba para grabar pantalla limpia"
              className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] cursor-pointer ${
                isWorkMenuHidden
                  ? 'bg-emerald-400 text-slate-950 border-white font-black'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              {isWorkMenuHidden ? '👁️ Mostrar Menús' : '🎥 Modo Limpio'}
            </button>
            <button
              onClick={toggleFullscreen}
              title={isFullScreen ? 'Salir de Pantalla Completa (ESC)' : 'Pantalla Completa (100% de la pantalla para grabar videos)'}
              className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] cursor-pointer flex items-center gap-1 transition-all ${
                isFullScreen
                  ? 'bg-amber-400 text-slate-950 border-white font-black shadow-[0_0_12px_rgba(251,191,36,0.6)]'
                  : 'bg-cyan-950 hover:bg-cyan-900 text-cyan-200 border-cyan-500/60'
              }`}
            >
              {isFullScreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Salir ⛶</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 shrink-0 text-cyan-300" />
                  <span>⛶ Pantalla Completa</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* PANEL DESPLEGABLE PARA PERSONALIZAR LOS ICONOS DE LA BARRA DE FAVORITOS */}
        {isEditingFavoritesBar && (
          <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <span className="text-amber-300 font-black">
              ⭐ Marca o desmarca las herramientas que quieres tener en tu Barra Rápida:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'orbit', label: '🔄 Girar Vista' },
                  { id: 'pen', label: '✏️ Lápiz 3D' },
                  { id: 'eraser', label: '🧹 Goma' },
                  { id: 'restore', label: '♻️ Recuperar' },
                  { id: 'sphere_select', label: '🌐 Selección' },
                  { id: 'bind_node', label: '📍 Nodo a Selección' },
                  { id: 'move_node', label: '🦴 Mover Nodos' },
                  { id: 'baby_breath', label: '💓 Dar Respiro' },
                  { id: 'mirror_solid', label: '🪞 Cara Espejo' },
                  { id: 'shadow_dir', label: '🌑 Sombra +Z/-Z' },
                  { id: 'remove_bg', label: '✂️ Quitar Fondo' },
                  { id: 'dup_keyframe', label: '📋 Duplicar Foto' },
                  { id: 'quartz_neon', label: '💎 Cuarzo Neón' },
                  { id: 'export_obj', label: '📦 Bajar OBJ' },
                  { id: 'export_stl', label: '🖨️ Bajar STL' },
                  { id: 'fullscreen', label: '⛶ Pantalla Completa' },
                ] as { id: string; label: string }[]
              ).map((item) => {
                const active = favoriteBarItems.includes(item.id);
                return (
                  <button
                    key={item.id}
                    onClick={() => toggleFavoriteBarItem(item.id)}
                    className={`px-2 py-1 rounded-lg border font-bold cursor-pointer ${
                      active
                        ? 'bg-amber-400 text-slate-950 border-white font-black'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    )}

      {showLegacyAdvancedMenus && !isMenuDetached && (
        <>
          {/* ═════════════════════════════════════════════════════════════════════════
              BARRA SUPERIOR DE ESTUDIO (SOLO ICONOS POR DEFECTO — NOMBRE AL SELECCIONAR O PASAR EL CURSOR)
             ═════════════════════════════════════════════════════════════════════════ */}
          <div className="bg-[#030712] border border-cyan-500/30 rounded-xl px-3 py-1.5 shadow-2xl relative z-30 flex flex-wrap items-center justify-between gap-1.5">
        {/* Identidad Compacta del Creador de Hologramas */}
        <div className="flex items-center gap-2 cursor-default shrink-0">
          <span className="px-2.5 py-1 rounded-lg bg-cyan-950 border border-cyan-500/50 text-cyan-300 font-mono font-bold text-xs">
            🧊 Creador de Hologramas 3D
          </span>
          <span
            ref={fpsBadgeDomRef}
            className="px-2 py-1 rounded-lg font-mono text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-500/50"
          >
            ⚡ {liveFps} FPS
          </span>
        </div>

        {/* MENÚS DESPLEGABLES: SOLO ICONOS POR DEFECTO, TEXTO AL SELECCIONAR O PASAR EL CURSOR */}
        <div className="flex flex-wrap items-center gap-1 font-mono text-xs">
          {/* MENÚ 1: SUBIR IMAGEN + SOLO ICONO LIMPIAR LIENZO + SOLO ICONO ROBOT (PASAR A FÁBRICA NPC) */}
          <div className="relative flex items-center gap-1.5">
            <button
              onClick={() =>
                setOpenDropdown(openDropdown === 'source' ? null : 'source')
              }
              title="Subir Imagen o Cargar Modelo Holográfico (Medusa 3D, Bebé Palpitar, etc.)"
              className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 justify-center transition-all cursor-pointer font-bold ${
                openDropdown === 'source'
                  ? 'bg-emerald-500 border-white text-slate-950 shadow-[0_0_12px_rgba(16,185,129,0.5)]'
                  : 'bg-emerald-950/90 border-emerald-400 text-emerald-200 hover:bg-emerald-900'
              }`}
            >
              <Upload className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="whitespace-nowrap">Subir Imagen</span>
            </button>

            <button
              onClick={handleClearCanvasBlankSheet}
              title="Limpiar Lienzo y dejar la Hoja en Blanco"
              className="p-2 rounded-lg border border-rose-500/60 bg-rose-950/80 hover:bg-rose-900 text-rose-200 flex items-center justify-center transition-all cursor-pointer"
            >
              <Trash2 className="w-4 h-4 text-rose-300 shrink-0" />
            </button>

            <button
              onClick={handleSendToNpcFactory}
              title="Pasar a Fábrica de NPC & Taller de Esqueleto Vertebrado (Hoja 02b)"
              className="p-2 rounded-lg border border-amber-400/80 bg-amber-500/20 hover:bg-amber-400 hover:text-slate-950 text-amber-200 flex items-center justify-center transition-all cursor-pointer"
            >
              <span className="text-base leading-none">🤖</span>
            </button>

            <button
              onClick={() => setIsWorkMenuHidden((prev) => !prev)}
              title={
                isWorkMenuHidden
                  ? 'Click para abrir el menú completo de herramientas del estudio'
                  : 'Ocultar el menú mientras se trabaja para despejar toda la pantalla'
              }
              className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] flex items-center gap-1 justify-center transition-all cursor-pointer ${
                isWorkMenuHidden
                  ? 'bg-cyan-950/90 border-cyan-400/80 text-cyan-200 hover:bg-cyan-800'
                  : 'bg-amber-500/20 border-amber-400 text-amber-200 hover:bg-amber-500/30'
              }`}
            >
              <span>{isWorkMenuHidden ? '🛠️ Abrir Menú' : '👁️ Ocultar Menú'}</span>
            </button>

            <button
              onClick={() => {
                const next = !isMenuDetached;
                setIsMenuDetached(next);
                if (next) {
                  setIsMenuCollapsed(false);
                }
                showToast(
                  next
                    ? '🔓 Menú Pop-up Desprendido: arrástralo, achícalo (-), agrándalo (+) o muévelo por celdas.'
                    : '📌 Menú Re-acoplado en la parte superior.'
                );
              }}
              title="Desprender el menú como Pop-up móvil y redimensionable (ideal para celulares y cualquier pantalla)"
              className="px-2.5 py-1.5 rounded-lg border border-fuchsia-400/80 bg-fuchsia-950/80 hover:bg-fuchsia-900 text-fuchsia-200 font-bold text-[11px] flex items-center gap-1 justify-center transition-all cursor-pointer"
            >
              <span>🔓 Desprender</span>
            </button>

            {openDropdown === 'source' && (
              <div className="absolute left-0 top-full mt-2 w-80 max-w-[calc(100vw-2rem)] bg-slate-950 border border-slate-700 rounded-xl shadow-2xl p-4 space-y-3 z-50 max-h-[80vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs font-bold text-emerald-400 uppercase">
                    Subir Fotos o Cargar Holograma
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => fileInputMainRef.current?.click()}
                    className="p-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Foto en Capa Activa</span>
                  </button>
                  <button
                    onClick={() => fileInputNewLayerRef.current?.click()}
                    className="p-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Foto en Nueva Capa</span>
                  </button>
                </div>

                {/* NUEVO: SUBIR POR PARTES (MÚLTIPLES ARCHIVOS → CAPAS) O CORTAR CON ESFERA 3D */}
                <div className="p-2.5 rounded-lg bg-indigo-950/60 border border-indigo-400/60 space-y-1.5">
                  <div className="text-[10px] font-bold text-indigo-200 uppercase flex items-center justify-between">
                    <span>🧩 Trabajo por Partes / Capas Anidadas:</span>
                    <span className="text-[9px] text-cyan-300">{layers.length} Capas</span>
                  </div>
                  <button
                    onClick={() => fileInputMultiPartsRef.current?.click()}
                    className="w-full py-1.5 px-2.5 rounded bg-indigo-400 hover:bg-indigo-300 text-slate-950 font-extrabold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow"
                    title="Selecciona 2 o más imágenes (ej. cabeza, torso, brazos, ítems) y cada una se cargará en su propia Capa"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>📤 Subir Imagen por Partes (Múltiples Capas)</span>
                  </button>
                  <button
                    onClick={() => {
                      setSphereSelectorEnabled(true);
                      setActiveTool('sphere_selector');
                      setOpenDropdown(null);
                      showToast(
                        '🌐 Seleccionador Esférico 3D activado: ubica la esfera sobre una parte (brazo, cabeza, ítem) y pulsa "✂️ Cortar y Pegar → Nueva Capa".'
                      );
                    }}
                    className="w-full py-1.5 px-2.5 rounded bg-cyan-950 hover:bg-cyan-900 border border-cyan-400/70 text-cyan-200 font-bold text-[10px] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>✂️ Separar/Cortar Imagen en Capas con Esfera 3D</span>
                  </button>
                </div>

                <button
                  onClick={handleClearCanvasBlankSheet}
                  className="w-full py-2 px-3 rounded-lg bg-rose-950 hover:bg-rose-900 border border-rose-500/60 text-rose-200 font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Limpiar Lienzo (Dejar Hoja en Blanco)</span>
                </button>

                {/* Destacado: Preset EL BEBÉ (TO BE) PALPITAR (1 Sola Forma Unificada Sin Recortes + Verbo 8+1=9) */}
                <div className="p-2.5 rounded-lg bg-gradient-to-br from-rose-950/60 via-amber-950/40 to-teal-950/40 border border-rose-400/70 space-y-1.5 shadow-lg">
                  <div className="text-[11px] font-bold text-rose-200 flex items-center justify-between">
                    <span>🤱 EL BEBÉ (TO BE) PALPITAR</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/30 text-amber-200 font-bold">
                      1 Sola Forma · P-A-L-P-I-T-A-R (8+1=9)
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300">
                    Imagen íntegra sin recortes: el movimiento nace únicamente del recuerdo del verbo en presente <b>"EL BEBÉ (TO BE) PALPITAR"</b> (6 de 9 Mensaje Efectivo + 3 Cierre Bilingüe = 9 Bits).
                  </p>
                  <button
                    onClick={handleLoadUteroHolograficoPreset}
                    className="w-full py-1.5 px-2 rounded bg-gradient-to-r from-rose-400 to-amber-300 hover:from-rose-300 hover:to-amber-200 text-slate-950 text-[11px] font-extrabold cursor-pointer shadow"
                  >
                    💓 Activar "EL BEBÉ (TO BE) PALPITAR" (Sin Recortes)
                  </button>
                </div>

                {/* Destacado: Preset de Medusa Poligonal con Movimiento Holográfico */}
                <div className="p-2.5 rounded-lg bg-cyan-950/40 border border-cyan-400/60 space-y-1.5">
                  <div className="text-[11px] font-bold text-cyan-300 flex items-center justify-between">
                    <span>🪼 Medusa Poligonal (Holograma 3D)</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200">
                      Ciclo 504
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300">
                    Umbrela poligonal facetada + 9 nodos articulados A → B con propulsión holográfica.
                  </p>
                  <button
                    onClick={handleLoadJellyfishPreset}
                    className="w-full py-1.5 px-2 rounded bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-[11px] font-bold cursor-pointer shadow"
                  >
                    Activar Medusa Poligonal en Movimiento
                  </button>
                </div>

                {/* Destacado: Preset Sistema Anatómico 3 Capas 4K */}
                <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-400/60 space-y-1.5">
                  <div className="text-[11px] font-bold text-rose-300 flex items-center justify-between">
                    <span>🧍🫀🫁 Sistema Anatómico 3 Capas 4K</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200">
                      3 Capas · Res 192
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300">
                    Unión de las 3 imágenes (Cuerpo Muscular + Pulmones + Corazón) en vóxeles 4K.
                  </p>
                  <button
                    onClick={handleLoadPepe3OrganPreset}
                    className="w-full py-1.5 px-2 rounded bg-rose-400 hover:bg-rose-300 text-slate-950 text-[11px] font-bold cursor-pointer shadow"
                  >
                    Cargar Sistema Anatómico (3 Capas 4K)
                  </button>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] text-slate-400 uppercase">
                    Modelos Individuales de Alta Definición:
                  </span>
                  <div className="grid grid-cols-1 gap-1.5">
                    {BUILTIN_SINGLE_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          if (p.id === 'utero_holografico') {
                            handleLoadUteroHolograficoPreset();
                            return;
                          }
                          if (p.id === 'jellyfish_poly') {
                            handleLoadJellyfishPreset();
                            return;
                          }
                          if (p.id === 'scarab_gold') {
                            handleLoadScarabPreset();
                            return;
                          }
                          pushUndoSnapshot(`Cargar ${p.name}`);
                          pixelEditsRef.current = {};
                          setLayers([
                            {
                              id: 'layer_main_1',
                              name: `1. ${p.name}`,
                              sourceType: 'preset',
                              presetId: p.id,
                              customImageDataUrl: null,
                              visible: true,
                              posX: 0,
                              posY: 0,
                              posZ: 0,
                              rotX: 0,
                              rotY: 0,
                              rotZ: 0,
                              scale: 1.0,
                              extrusionMult: 1.0,
                            },
                          ]);
                          setActiveLayerId('layer_main_1');
                          setActorName(p.name);
                          setOpenDropdown(null);
                        }}
                        className="p-2 rounded-lg border bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800 text-left transition cursor-pointer"
                      >
                        <div className="font-bold text-xs text-emerald-300">
                          {p.name}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {p.subtitle}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {savedAssemblies.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-800">
                    <span className="text-[10px] text-cyan-400 uppercase font-bold">
                      Tus Ensamblajes Guardados ({savedAssemblies.length}):
                    </span>
                    <div className="space-y-1">
                      {savedAssemblies.map((sa) => (
                        <div
                          key={sa.id}
                          className="flex items-center justify-between p-1.5 rounded bg-slate-900 border border-slate-800 text-[11px]"
                        >
                          <button
                            onClick={() => {
                              pushUndoSnapshot(`Cargar ${sa.name}`);
                              pixelEditsRef.current = {};
                              setLayers(JSON.parse(JSON.stringify(sa.layers)));
                              setActiveLayerId(
                                sa.layers[0]?.id || 'layer_main_1'
                              );
                              setActorName(sa.name);
                              setOpenDropdown(null);
                              showToast(`Preset "${sa.name}" cargado.`);
                            }}
                            className="text-left text-cyan-300 hover:underline truncate flex-1 cursor-pointer"
                          >
                            {sa.name} ({sa.layers.length} capas)
                          </button>
                          <button
                            onClick={() => {
                              const next = savedAssemblies.filter(
                                (x) => x.id !== sa.id
                              );
                              setSavedAssemblies(next);
                              localStorage.setItem(
                                CUSTOM_PRESETS_STORAGE_KEY,
                                JSON.stringify(next)
                              );
                            }}
                            className="text-rose-400 hover:text-rose-300 ml-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <label className="flex items-center justify-between text-xs text-slate-200 font-bold cursor-pointer">
                    <span>✂️ Eliminar Fondo de la Imagen:</span>
                    <input
                      type="checkbox"
                      checked={removeBg}
                      onChange={(e) => setRemoveBg(e.target.checked)}
                      className="accent-emerald-400 cursor-pointer w-4 h-4"
                    />
                  </label>
                  {removeBg && (
                    <div className="space-y-2 bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                      <div className="grid grid-cols-3 gap-1 text-[10px]">
                        {[
                          { id: 'auto_corners', label: 'Auto Esquinas' },
                          { id: 'white_bg', label: 'Fondo Blanco' },
                          { id: 'dark_bg', label: 'Fondo Oscuro' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            onClick={() =>
                              setBgRemoveMode(m.id as BgRemovalMode)
                            }
                            className={`py-1 px-1.5 rounded border text-center cursor-pointer ${
                              bgRemoveMode === m.id
                                ? 'bg-emerald-500 text-slate-950 border-white font-bold'
                                : 'bg-slate-950 border-slate-700 text-slate-300'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                          <span>Umbral de Recorte de Fondo:</span>
                          <span className="text-emerald-300 font-bold">
                            {bgThreshold}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="5"
                          max="110"
                          value={bgThreshold}
                          onChange={(e) =>
                            setBgThreshold(parseInt(e.target.value, 10))
                          }
                          className="w-full accent-emerald-400 cursor-pointer"
                        />
                      </div>
                    </div>
                  )}

                  {/* Secuencia de Profundidad Z: Oscuro al Frente vs Claro al Frente */}
                  <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                    <span className="text-[10px] text-amber-300 uppercase font-bold block">
                      Secuencia de Profundidad Z (Selección de Píxel):
                    </span>
                    <div className="grid grid-cols-2 gap-1 text-[10px]">
                      <button
                        onClick={() => setInvertRelief(true)}
                        className={`py-1.5 px-2 rounded border cursor-pointer ${
                          invertRelief
                            ? 'bg-amber-400 text-slate-950 border-white font-bold'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        🌓 Oscuro al Frente (Blanco Atrás)
                      </button>
                      <button
                        onClick={() => setInvertRelief(false)}
                        className={`py-1.5 px-2 rounded border cursor-pointer ${
                          !invertRelief
                            ? 'bg-sky-400 text-slate-950 border-white font-bold'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        ☀️ Blanco al Frente (Oscuro Atrás)
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {!isWorkMenuHidden && (
            <>
          {/* MENÚ 2: EXOESQUELETO POR SELECCIÓN (A → B) & SLOW-MOTION */}
          <div className="relative">
            <button
              onClick={() =>
                setOpenDropdown(
                  openDropdown === 'exo_puppet' ? null : 'exo_puppet'
                )
              }
              title={`2. Exoesqueleto A→B (${exoNodes.length} nodos)`}
              className={`p-2 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                openDropdown === 'exo_puppet'
                  ? 'bg-amber-950 border-amber-400 text-amber-200 font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <GitBranch className="w-4 h-4 text-amber-400 shrink-0" />
            </button>

            {openDropdown === 'exo_puppet' && (
              <div className="absolute left-0 mt-2 w-96 max-w-[calc(100vw-2rem)] bg-slate-950 border border-slate-700 rounded-xl shadow-2xl p-4 space-y-3 z-50 max-h-[82vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs font-bold text-amber-400 uppercase">
                    Exoesqueleto por Selección (A → B)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setExoVisibleSuit(!exoVisibleSuit)}
                      className={`px-2 py-0.5 rounded border text-[10px] flex items-center gap-1 cursor-pointer ${
                        exoVisibleSuit
                          ? 'bg-amber-950 border-amber-400 text-amber-200'
                          : 'bg-emerald-950 border-emerald-400 text-emerald-200 font-bold'
                      }`}
                    >
                      {exoVisibleSuit ? (
                        <>
                          <Eye className="w-3 h-3" />
                          <span>Stick Visible</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3 h-3" />
                          <span>Traje Invisible</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Botones de Modo en el Lienzo: Colocar Nodo, Conectar A -> B, Articular */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => {
                      setExoEnabled(true);
                      setExoVisibleSuit(true);
                      setActiveTool('exo_add');
                      setOpenDropdown(null);
                      showToast(
                        'Modo Colocar Nodo activo: haz clic sobre el holograma para poner un nodo y encadenarlo al siguiente.'
                      );
                    }}
                    className={`py-1.5 px-2 rounded-lg font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer ${
                      activeTool === 'exo_add'
                        ? 'bg-cyan-400 text-slate-950 border border-white'
                        : 'bg-cyan-500/90 hover:bg-cyan-400 text-slate-950'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Colocar Nodo</span>
                  </button>

                  <button
                    onClick={() => {
                      setExoEnabled(true);
                      setExoVisibleSuit(true);
                      setPendingConnectOriginId(null);
                      setActiveTool('exo_connect');
                      setOpenDropdown(null);
                      showToast(
                        'Modo Conectar A → B activo: haz clic en el Nodo A y luego en el Nodo B sobre el holograma.'
                      );
                    }}
                    className={`py-1.5 px-2 rounded-lg font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer ${
                      activeTool === 'exo_connect'
                        ? 'bg-emerald-400 text-slate-950 border border-white'
                        : 'bg-emerald-500/90 hover:bg-emerald-400 text-slate-950'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Conectar A → B</span>
                  </button>

                  <button
                    onClick={() => {
                      setExoEnabled(true);
                      setActiveTool('exo_drag');
                      setOpenDropdown(null);
                      showToast(
                        'Articulación cinemática activa: arrastra cualquier nodo sobre el holograma.'
                      );
                    }}
                    className={`py-1.5 px-2 rounded-lg font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer ${
                      activeTool === 'exo_drag'
                        ? 'bg-amber-300 text-slate-950 border border-white'
                        : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    }`}
                  >
                    <Move className="w-3.5 h-3.5" />
                    <span>Articular</span>
                  </button>
                </div>

                {/* PANEL DE CONEXIÓN POR SELECCIÓN A CON SELECCIÓN B */}
                <div className="p-2.5 rounded-lg bg-slate-900 border border-cyan-500/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-cyan-300 uppercase flex items-center gap-1">
                      <Link2 className="w-3 h-3" />
                      Conectar Nodos: Selección A → Selección B
                    </span>
                    <button
                      onClick={handleClearAllBones}
                      className="text-[9px] text-rose-400 hover:underline cursor-pointer"
                    >
                      Vaciar Nodos (Crear de 0)
                    </button>
                  </div>

                  {exoNodes.length >= 2 ? (
                    <>
                      <div className="grid grid-cols-2 gap-1.5">
                        <div>
                          <label className="text-[9px] text-cyan-300 block mb-0.5">
                            Selección A (Nodo Origen):
                          </label>
                          <select
                            value={connectNodeAId}
                            onChange={(e) => setConnectNodeAId(e.target.value)}
                            className="w-full px-1.5 py-1 rounded bg-slate-950 border border-cyan-500/50 text-[11px] text-cyan-200"
                          >
                            {exoNodes.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-[9px] text-amber-300 block mb-0.5">
                            Selección B (Nodo Destino):
                          </label>
                          <select
                            value={connectNodeBId}
                            onChange={(e) => setConnectNodeBId(e.target.value)}
                            className="w-full px-1.5 py-1 rounded bg-slate-950 border border-amber-500/50 text-[11px] text-amber-200"
                          >
                            {exoNodes.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() =>
                            handleConnectSelectedNodesAB(
                              connectNodeAId,
                              connectNodeBId
                            )
                          }
                          className="flex-1 py-1.5 px-2 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          <span>Unir Selección A → Selección B</span>
                        </button>
                        {selectedBone && selectedBone.parentId && (
                          <button
                            onClick={() =>
                              handleDisconnectBone(selectedBone.id)
                            }
                            className="py-1.5 px-2 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-rose-300 text-[10px] flex items-center gap-1 cursor-pointer"
                            title="Desconectar nodo de su padre"
                          >
                            <Unlink className="w-3 h-3" />
                            <span>Soltar</span>
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="text-[10px] text-slate-400">
                      Coloca al menos 2 nodos con &quot;+ Colocar Nodo&quot; sobre el holograma para conectarlos A → B.
                    </div>
                  )}

                  <div className="flex flex-col gap-1 pt-1 border-t border-slate-800 text-[10px] text-slate-300">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Encadenar al colocar nuevo nodo (A → Nuevo):</span>
                      <input
                        type="checkbox"
                        checked={chainOnAddNode}
                        onChange={(e) => setChainOnAddNode(e.target.checked)}
                        className="accent-cyan-400"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Arrastrar hijos conectados en cadena (A mueve a B):</span>
                      <input
                        type="checkbox"
                        checked={kinematicChainDrag}
                        onChange={(e) =>
                          setKinematicChainDrag(e.target.checked)
                        }
                        className="accent-amber-400"
                      />
                    </label>
                  </div>
                </div>

                {/* Selector y controles finos del Nodo Hueso Activo */}
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-400 uppercase">
                      Nodo Activo ({exoNodes.length}):
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleLoadJellyfishPreset}
                        className="text-[10px] text-cyan-400 hover:underline cursor-pointer"
                      >
                        9 Nodos Medusa
                      </button>
                      <button
                        onClick={handleLoadScarabPreset}
                        className="text-[10px] text-amber-400 hover:underline cursor-pointer"
                      >
                        9 Nodos Escarabajo
                      </button>
                    </div>
                  </div>

                  {exoNodes.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <select
                        value={selectedBoneId}
                        onChange={(e) => setSelectedBoneId(e.target.value)}
                        className="flex-1 px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-amber-300 font-bold"
                      >
                        {exoNodes.map((b) => {
                          const parentNode = exoNodes.find(
                            (p) => p.id === b.parentId
                          );
                          return (
                            <option key={b.id} value={b.id}>
                              {b.name}{' '}
                              {parentNode
                                ? `← [${parentNode.name.split('.')[0]}]`
                                : '(Raíz)'}
                            </option>
                          );
                        })}
                      </select>
                      <button
                        onClick={() => handleDeleteBone(selectedBoneId)}
                        className="p-1.5 rounded bg-slate-950 hover:bg-rose-950 border border-slate-800 text-rose-400 cursor-pointer"
                        title="Eliminar este nodo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {selectedBone && (
                    <div className="space-y-2 pt-1">
                      {/* Interruptor Posicionar Neutro vs Anclar para Mover Pieza también en el desplegable */}
                      <div className="grid grid-cols-2 gap-1.5 p-1 rounded bg-slate-950 border border-slate-800">
                        <button
                          onClick={() => {
                            isBoneAnchoredModeRef.current = false;
                            setIsBoneAnchoredMode(false);
                            setActiveTool('exo_drag');
                            updateSelectedBone({
                              dx: 0,
                              dy: 0,
                              dz: 0,
                              rotZDeg: 0,
                            });
                          }}
                          className={`py-1 px-1.5 rounded text-[9px] font-black cursor-pointer ${
                            !isBoneAnchoredMode
                              ? 'bg-amber-400 text-slate-950 border border-white'
                              : 'bg-slate-900 text-amber-200'
                          }`}
                        >
                          📍 1. Posicionar (Neutro)
                        </button>
                        <button
                          onClick={() => {
                            isBoneAnchoredModeRef.current = true;
                            setIsBoneAnchoredMode(true);
                            setActiveTool('exo_drag');
                          }}
                          className={`py-1 px-1.5 rounded text-[9px] font-black cursor-pointer ${
                            isBoneAnchoredMode
                              ? 'bg-emerald-400 text-slate-950 border border-white'
                              : 'bg-slate-900 text-emerald-300'
                          }`}
                        >
                          🔒 2. Anclar (Mover Pieza)
                        </button>
                      </div>

                      {/* Coordenadas Base Neutras del Nodo (restX, restY, restZ) — no deforman la pieza */}
                      <div className="grid grid-cols-3 gap-2 p-1.5 rounded bg-slate-950/80 border border-amber-500/30">
                        <div>
                          <div className="flex justify-between text-[9px] text-amber-200">
                            <span>Pos Base X</span>
                            <span>{selectedBone.restX.toFixed(2)}</span>
                          </div>
                          <input
                            type="range"
                            min="-1.2"
                            max="1.2"
                            step="0.02"
                            value={selectedBone.restX}
                            onChange={(e) =>
                              updateSelectedBone({
                                restX: parseFloat(e.target.value),
                              })
                            }
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[9px] text-amber-200">
                            <span>Pos Base Y</span>
                            <span>{selectedBone.restY.toFixed(2)}</span>
                          </div>
                          <input
                            type="range"
                            min="-1.2"
                            max="1.2"
                            step="0.02"
                            value={selectedBone.restY}
                            onChange={(e) =>
                              updateSelectedBone({
                                restY: parseFloat(e.target.value),
                              })
                            }
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[9px] text-cyan-200">
                            <span>Prof. Base Z</span>
                            <span>{selectedBone.restZ.toFixed(2)}</span>
                          </div>
                          <input
                            type="range"
                            min="-1.2"
                            max="1.2"
                            step="0.02"
                            value={selectedBone.restZ}
                            onChange={(e) =>
                              updateSelectedBone({
                                restZ: parseFloat(e.target.value),
                              })
                            }
                            className="w-full accent-cyan-400 cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="flex justify-between text-[9px] text-slate-400">
                            <span>Radio de Agarre</span>
                            <span className="text-emerald-300">
                              {selectedBone.radius.toFixed(2)}u
                            </span>
                          </div>
                          <input
                            type="range"
                            min="0.15"
                            max="1.10"
                            step="0.02"
                            value={selectedBone.radius}
                            onChange={(e) =>
                              updateSelectedBone({
                                radius: parseFloat(e.target.value),
                              })
                            }
                            className="w-full accent-emerald-400 cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[9px] text-slate-400">
                            <span>Giro Pivote (°)</span>
                            <span className="text-amber-300">
                              {selectedBone.rotZDeg.toFixed(0)}°
                            </span>
                          </div>
                          <input
                            type="range"
                            min="-65"
                            max="65"
                            step="1"
                            value={selectedBone.rotZDeg}
                            onChange={(e) =>
                              updateSelectedBone({
                                rotZDeg: parseFloat(e.target.value),
                              })
                            }
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <div className="flex justify-between text-[9px] text-slate-400">
                            <span>Desplazar X</span>
                            <span className="text-white">
                              {selectedBone.dx.toFixed(2)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min="-0.6"
                            max="0.6"
                            step="0.02"
                            value={selectedBone.dx}
                            onChange={(e) =>
                              updateSelectedBone({
                                dx: parseFloat(e.target.value),
                              })
                            }
                            className="w-full accent-cyan-400 cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[9px] text-slate-400">
                            <span>Desplazar Y</span>
                            <span className="text-white">
                              {selectedBone.dy.toFixed(2)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min="-0.6"
                            max="0.6"
                            step="0.02"
                            value={selectedBone.dy}
                            onChange={(e) =>
                              updateSelectedBone({
                                dy: parseFloat(e.target.value),
                              })
                            }
                            className="w-full accent-cyan-400 cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[9px] text-slate-400">
                            <span>Elevar Z</span>
                            <span className="text-white">
                              {selectedBone.dz.toFixed(2)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min="-0.6"
                            max="0.6"
                            step="0.02"
                            value={selectedBone.dz}
                            onChange={(e) =>
                              updateSelectedBone({
                                dz: parseFloat(e.target.value),
                              })
                            }
                            className="w-full accent-cyan-400 cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Programación de Fotogramas, Aprendizaje Plástico y Slow-Motion (Célula 504) */}
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold text-cyan-300 uppercase flex items-center gap-1">
                      <Film className="w-3 h-3" />
                      Poses & Aprendizaje Plástico ({exoKeyframes.length})
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={handleResetKeyframesToSingleBase}
                        className="px-1.5 py-0.5 rounded bg-slate-950 hover:bg-rose-950 border border-slate-700 text-rose-300 text-[9px] cursor-pointer"
                        title="Borrar poses actuales y dejar solo Pose 1 Base para grabar tu secuencia limpia"
                      >
                        Dejar solo Pose 1
                      </button>
                      <button
                        onClick={handleCaptureExoKeyframe}
                        className="px-2 py-0.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[10px] cursor-pointer"
                      >
                        + Capturar Pose
                      </button>
                    </div>
                  </div>

                  {/* Casilla de Aprendizaje Plástico Acumulativo entre Poses */}
                  <div className="p-1.5 rounded bg-slate-950 border border-emerald-500/30 space-y-1.5">
                    <label className="flex items-center justify-between text-[10px] text-emerald-200 cursor-pointer">
                      <span>
                        🧬 Aprendizaje Plástico (hereda estado de pose anterior):
                      </span>
                      <input
                        type="checkbox"
                        checked={plasticPoseLearning}
                        onChange={(e) =>
                          setPlasticPoseLearning(e.target.checked)
                        }
                        className="accent-emerald-400 cursor-pointer"
                      />
                    </label>
                    <button
                      onClick={handleBakePosePlasticLearning}
                      className="w-full py-1 px-2 rounded bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-200 font-bold text-[10px] cursor-pointer"
                      title="Imprime permanentemente la deformación actual de los huesos sobre los píxeles de la malla base"
                    >
                      🧬 Fijar Deformación Plástica en Malla Base
                    </button>
                  </div>

                  <div className="space-y-1 max-h-36 overflow-y-auto">
                    {exoKeyframes.map((kf, idx) => (
                      <div
                        key={kf.id}
                        className="flex items-center justify-between gap-1 p-1.5 rounded bg-slate-950 border border-slate-800 text-[10px]"
                      >
                        <button
                          onClick={() => handleApplyKeyframe(kf)}
                          className="text-left text-slate-200 hover:text-amber-300 truncate flex-1 cursor-pointer"
                          title={`Aplicar ${kf.name}`}
                        >
                          <span className="text-amber-400 font-bold mr-1">
                            #{idx + 1}
                          </span>
                          {kf.name}
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={(e) => handleOverwriteKeyframe(kf.id, e)}
                            className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-cyan-950 border border-slate-700 text-cyan-300 text-[9px] cursor-pointer"
                            title="Sobrescribir esta pose con la postura actual"
                          >
                            Guardar aquí
                          </button>
                          <button
                            onClick={(e) => handleDeleteKeyframe(kf.id, e)}
                            className="p-1 rounded bg-slate-900 hover:bg-rose-950 border border-slate-800 text-rose-400 hover:text-rose-200 cursor-pointer"
                            title="Eliminar esta pose de fotograma"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-1">
                    <button
                      onClick={() => setIsPlayingSlowMo(!isPlayingSlowMo)}
                      disabled={exoKeyframes.length < 2}
                      className={`flex-1 py-1.5 px-2 rounded-lg font-bold text-xs flex items-center justify-center gap-1 cursor-pointer ${
                        exoKeyframes.length < 2
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          : isPlayingSlowMo
                          ? 'bg-rose-500 text-white'
                          : 'bg-emerald-500 text-slate-950'
                      }`}
                    >
                      {isPlayingSlowMo ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pausar Slow-Mo</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Reproducir Slow-Mo</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Selector de Velocidad Slow-Motion por Fase (1/7, 1/14, Normal) */}
                  <div className="grid grid-cols-3 gap-1 pt-1">
                    {[
                      { label: 'Ultra Slow (1/14)', val: 0.07 },
                      { label: 'Slow-Mo Fase (1/7)', val: 0.18 },
                      { label: 'Fluido (1/2)', val: 0.45 },
                    ].map((sp) => (
                      <button
                        key={sp.label}
                        onClick={() => setSlowMoSpeedFactor(sp.val)}
                        className={`py-1 rounded border text-[9px] cursor-pointer ${
                          Math.abs(slowMoSpeedFactor - sp.val) < 0.01
                            ? 'bg-cyan-950 border-cyan-400 text-cyan-200 font-bold'
                            : 'bg-slate-950 border-slate-800 text-slate-400'
                        }`}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* MENÚ 2B: ESFERAS DE RECUERDO & EFECTOS INDEPENDIENTES O(1) (ESTILO "INTENSAMENTE") */}
          <div className="relative">
            <button
              onClick={() =>
                setOpenDropdown(
                  openDropdown === 'memory_orbs' ? null : 'memory_orbs'
                )
              }
              title="Nodos de Fase & Efectos Independientes por Capa (96 Bytes O(1))"
              className={`p-2 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                openDropdown === 'memory_orbs' || isMemoryEffectsPlaying
                  ? 'bg-rose-950 border-rose-400 text-rose-200 font-bold shadow-[0_0_12px_rgba(244,63,94,0.35)]'
                  : 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <span className="text-sm leading-none shrink-0">🔮</span>
            </button>

            {openDropdown === 'memory_orbs' && (
              <div className="absolute left-0 mt-2 w-[430px] max-w-[92vw] bg-slate-950 border border-rose-500/70 rounded-xl shadow-2xl p-4 space-y-3 z-50 max-h-[84vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div>
                    <span className="text-xs font-bold text-rose-300 uppercase flex items-center gap-1.5">
                      <span>🔮</span> Nodos de Fase & Efectos O(1) (96 Bytes)
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      Almacenamiento determinista de 96 Bytes independientes por cada capa y sub-capa.
                    </span>
                  </div>
                </div>

                {/* Controles Maestros: Reproducir Pálpito + Ver Esferas 3D + Dividir en 3 Sub-Capas */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() =>
                      setIsMemoryEffectsPlaying(!isMemoryEffectsPlaying)
                    }
                    className={`py-2 px-2.5 rounded-lg font-extrabold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow ${
                      isMemoryEffectsPlaying
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-slate-900 border border-slate-700 text-slate-300'
                    }`}
                  >
                    {isMemoryEffectsPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pálpito & Efectos ACTIVOS</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Reproducir Efectos O(1)</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={handleSplitActiveLayerIntoSubLayers}
                    className="py-2 px-2.5 rounded-lg bg-gradient-to-r from-rose-500 to-amber-400 hover:from-rose-400 hover:to-amber-300 text-slate-950 font-extrabold text-[11px] flex items-center justify-center gap-1 cursor-pointer shadow"
                    title="Divide la imagen actual en 3 Sub-Capas coordinadas (Cúpula + Puente + Núcleo), cada una con su propia Esfera de Recuerdo"
                  >
                    <span>🧬 Dividir en 3 Sub-Capas Vivas</span>
                  </button>
                </div>

                <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[10px]">
                  <label className="flex items-center gap-1.5 text-cyan-200 cursor-pointer font-bold">
                    <input
                      type="checkbox"
                      checked={showMemoryOrbsIn3D}
                      onChange={(e) => setShowMemoryOrbsIn3D(e.target.checked)}
                      className="accent-cyan-400 cursor-pointer"
                    />
                    <span>🔮 Mostrar Esferas de Recuerdo 3D flotando en el Lienzo</span>
                  </label>
                  <span className="text-amber-300 font-bold">
                    {savedMemoryOrbs.length} Esferas · {savedMemoryOrbs.length * 96} B
                  </span>
                </div>

                {/* Selector de Capa / Sub-Capa Activa que recibe la Esfera */}
                {activeLayer && (
                  <div className="p-2.5 rounded-xl bg-slate-900/95 border border-cyan-500/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-cyan-300 uppercase">
                        Capa Activa (Efecto Independiente):
                      </span>
                      <select
                        value={activeLayerId}
                        onChange={(e) => setActiveLayerId(e.target.value)}
                        className="px-2 py-0.5 rounded bg-slate-950 border border-cyan-500/50 text-cyan-200 text-[10px] max-w-[200px]"
                      >
                        {layers.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Región de Sub-Capa */}
                    <div className="grid grid-cols-4 gap-1 text-[9px]">
                      {[
                        { id: 'all' as SubLayerFilterMode, label: '🌕 Completa' },
                        { id: 'womb_shell' as SubLayerFilterMode, label: '🛡️ Cúpula' },
                        { id: 'umbilical_placenta' as SubLayerFilterMode, label: '🧬 Cordón' },
                        { id: 'fetus_core' as SubLayerFilterMode, label: '👶 Núcleo' },
                      ].map((sf) => (
                        <button
                          key={sf.id}
                          onClick={() =>
                            updateActiveLayer({ subLayerFilter: sf.id })
                          }
                          className={`py-1 px-1 rounded border text-center cursor-pointer ${
                            (activeLayer.subLayerFilter || 'all') === sf.id
                              ? 'bg-cyan-400 text-slate-950 border-white font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300'
                          }`}
                        >
                          {sf.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* BANCO DE ESFERAS DE RECUERDO ("INTENSAMENTE") */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-amber-300 uppercase">
                      🌟 Invocar Esfera de Recuerdo en "{activeLayer?.name.slice(0, 22)}":
                    </span>
                    <button
                      onClick={() =>
                        updateActiveLayer({
                          effectArchetype: 'none',
                          effectOrbId: '',
                        })
                      }
                      className="text-[9px] text-rose-400 hover:underline cursor-pointer"
                    >
                      Sin Efecto en esta Capa
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5 max-h-52 overflow-y-auto pr-1">
                    {savedMemoryOrbs.map((orb) => {
                      const isSelectedOnLayer =
                        activeLayer?.effectArchetype === orb.archetype &&
                        (activeLayer?.effectOrbId === orb.id ||
                          !activeLayer?.effectOrbId);
                      return (
                        <div
                          key={orb.id}
                          onClick={() => handleInvokeOrbOnActiveLayer(orb)}
                          className={`p-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-all ${
                            isSelectedOnLayer
                              ? 'bg-rose-950/75 border-rose-400 text-white shadow-md'
                              : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            {/* Esfera Luminosa */}
                            <div
                              style={{
                                background: `radial-gradient(circle at 32% 30%, #ffffff, ${orb.orbColorHex} 60%, #0f172a)`,
                                boxShadow: `0 0 12px ${orb.orbColorHex}88`,
                              }}
                              className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-sm border border-white/40"
                            >
                              {orb.emoji}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] font-bold text-amber-200 truncate">
                                {orb.name}
                              </div>
                              <div className="text-[9px] text-cyan-300 truncate">
                                {orb.mathEquation}
                              </div>
                            </div>
                          </div>
                          <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-[9px] text-emerald-300 font-bold shrink-0">
                            96 B
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* CONTROLES 3D DE LA ESFERA DE RECUERDO EN LA CAPA ACTIVA (POSICIÓN, GIRO, TAMAÑO, FOTOGRAMA) */}
                {activeLayer && (
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-rose-500/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-rose-300 uppercase">
                        🎛️ Transformar Esfera (Giro, Posición, Escala & Fotograma)
                      </span>
                      <button
                        onClick={() =>
                          updateActiveLayer({
                            effectPosX: 0,
                            effectPosY: 0,
                            effectPosZ: 0,
                            effectRotX: 0,
                            effectRotY: 0,
                            effectRotZ: 0,
                            effectScale: 1.0,
                            effectSpeed: 1.0,
                            effectIntensity: 1.0,
                            effectTriggerFrame: -1,
                          })
                        }
                        className="text-[9px] text-amber-300 hover:underline cursor-pointer"
                      >
                        Reset Esfera
                      </button>
                    </div>

                    {/* Posición 3D de la Esfera (X, Y, Z) */}
                    <div className="grid grid-cols-3 gap-1.5 text-[9px]">
                      <div>
                        <div className="flex justify-between text-slate-400">
                          <span>Esfera X:</span>
                          <span className="text-white font-bold">
                            {(activeLayer.effectPosX ?? 0).toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-1.2"
                          max="1.2"
                          step="0.04"
                          value={activeLayer.effectPosX ?? 0}
                          onChange={(e) =>
                            updateActiveLayer({
                              effectPosX: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-rose-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-400">
                          <span>Esfera Y:</span>
                          <span className="text-white font-bold">
                            {(activeLayer.effectPosY ?? 0).toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-1.2"
                          max="1.2"
                          step="0.04"
                          value={activeLayer.effectPosY ?? 0}
                          onChange={(e) =>
                            updateActiveLayer({
                              effectPosY: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-rose-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-400">
                          <span>Esfera Z:</span>
                          <span className="text-white font-bold">
                            {(activeLayer.effectPosZ ?? 0).toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-0.8"
                          max="0.8"
                          step="0.04"
                          value={activeLayer.effectPosZ ?? 0}
                          onChange={(e) =>
                            updateActiveLayer({
                              effectPosZ: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-rose-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Giro 3D de la Esfera (RotX, RotY, RotZ) */}
                    <div className="grid grid-cols-3 gap-1.5 text-[9px]">
                      <div>
                        <div className="flex justify-between text-slate-400">
                          <span>Giro X°:</span>
                          <span className="text-amber-300 font-bold">
                            {activeLayer.effectRotX ?? 0}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-180"
                          max="180"
                          step="5"
                          value={activeLayer.effectRotX ?? 0}
                          onChange={(e) =>
                            updateActiveLayer({
                              effectRotX: parseInt(e.target.value, 10),
                            })
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-400">
                          <span>Giro Y°:</span>
                          <span className="text-amber-300 font-bold">
                            {activeLayer.effectRotY ?? 0}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-180"
                          max="180"
                          step="5"
                          value={activeLayer.effectRotY ?? 0}
                          onChange={(e) =>
                            updateActiveLayer({
                              effectRotY: parseInt(e.target.value, 10),
                            })
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-400">
                          <span>Giro Z°:</span>
                          <span className="text-amber-300 font-bold">
                            {activeLayer.effectRotZ ?? 0}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-180"
                          max="180"
                          step="5"
                          value={activeLayer.effectRotZ ?? 0}
                          onChange={(e) =>
                            updateActiveLayer({
                              effectRotZ: parseInt(e.target.value, 10),
                            })
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Radio/Tamaño, Velocidad e Intensidad */}
                    <div className="grid grid-cols-3 gap-1.5 text-[9px]">
                      <div>
                        <div className="flex justify-between text-slate-400">
                          <span>Tamaño:</span>
                          <span className="text-emerald-300 font-bold">
                            {(activeLayer.effectScale ?? 1.0).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0.25"
                          max="2.5"
                          step="0.05"
                          value={activeLayer.effectScale ?? 1.0}
                          onChange={(e) =>
                            updateActiveLayer({
                              effectScale: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-emerald-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-400">
                          <span>Velocidad:</span>
                          <span className="text-cyan-300 font-bold">
                            {(activeLayer.effectSpeed ?? 1.0).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0.2"
                          max="3.0"
                          step="0.05"
                          value={activeLayer.effectSpeed ?? 1.0}
                          onChange={(e) =>
                            updateActiveLayer({
                              effectSpeed: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-slate-400">
                          <span>Intensidad:</span>
                          <span className="text-rose-300 font-bold">
                            {(activeLayer.effectIntensity ?? 1.0).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0.1"
                          max="2.5"
                          step="0.05"
                          value={activeLayer.effectIntensity ?? 1.0}
                          onChange={(e) =>
                            updateActiveLayer({
                              effectIntensity: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-rose-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Anclaje a Fotograma (Se resuelve sola en el fotograma elegido o de forma continua) */}
                    <div className="flex items-center justify-between pt-1 border-t border-slate-800 text-[10px]">
                      <span className="text-slate-300">
                        ⏱ Disparo en Fotograma:
                      </span>
                      <select
                        value={activeLayer.effectTriggerFrame ?? -1}
                        onChange={(e) =>
                          updateActiveLayer({
                            effectTriggerFrame: parseInt(e.target.value, 10),
                          })
                        }
                        className="px-2 py-0.5 rounded bg-slate-950 border border-amber-500/50 text-amber-200 text-[10px]"
                      >
                        <option value={-1}>
                          ∞ Continuo (Se resuelve siempre)
                        </option>
                        {exoKeyframes.map((kf, idx) => (
                          <option key={kf.id} value={idx}>
                            Activar solo en Pose #{idx + 1} ({kf.name.slice(0, 18)})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Guardar esta configuración como nueva Esfera de Recuerdo de 96 Bytes */}
                    <div className="flex items-center gap-1.5 pt-1.5 border-t border-slate-800">
                      <input
                        type="text"
                        value={customOrbNameInput}
                        onChange={(e) => setCustomOrbNameInput(e.target.value)}
                        placeholder="Nombre del nuevo recuerdo (ej. Explosión Dorada)..."
                        className="flex-1 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-white"
                      />
                      <button
                        onClick={handleSaveCustomMemoryOrb}
                        className="px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[10px] cursor-pointer shrink-0 shadow"
                      >
                        + Crear Recuerdo (96 B)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* MENÚ 3: CAPAS ANIDADAS & ENSAMBLAJE 3D */}
          <div className="relative">
            <button
              onClick={() =>
                setOpenDropdown(openDropdown === 'layers' ? null : 'layers')
              }
              title={`3. Capas Anidadas (${layers.length})`}
              className={`p-2 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                openDropdown === 'layers'
                  ? 'bg-cyan-950 border-cyan-400 text-cyan-200 font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Layers className="w-4 h-4 text-cyan-400 shrink-0" />
            </button>

            {openDropdown === 'layers' && (
              <div className="absolute left-0 mt-2 w-88 max-w-[calc(100vw-2rem)] bg-slate-950 border border-slate-700 rounded-xl shadow-2xl p-4 space-y-3 z-50 max-h-[82vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs font-bold text-cyan-400 uppercase">
                    Capas Anidadas (Montaje de Piezas)
                  </span>
                  <button
                    onClick={() => fileInputNewLayerRef.current?.click()}
                    className="px-2 py-1 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Subir Pieza
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1">
                  <button
                    onClick={() => fileInputMultiPartsRef.current?.click()}
                    className="px-2 py-1.5 rounded bg-indigo-950/80 hover:bg-indigo-900 border border-indigo-400/60 text-indigo-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    title="Subir múltiples archivos de imagen a la vez como capas separadas"
                  >
                    <span>📤</span>
                    <span>Subir por Partes</span>
                  </button>
                  <button
                    onClick={() => handleCutOrCopySphereSelectionToNewLayer('cut')}
                    className="px-2 py-1.5 rounded bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-400/60 text-emerald-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    title="Cortar los píxeles dentro de la Esfera 3D y pegarlos como una Nueva Capa independiente"
                  >
                    <span>✂️</span>
                    <span>Cortar Esfera → Capa</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1">
                  <button
                    onClick={() => handleCloneLayer(activeLayerId)}
                    className="px-2 py-1.5 rounded bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    title="Clonar capa activa"
                  >
                    <span>📋</span>
                    <span>Clonar</span>
                  </button>
                  <button
                    onClick={() => handleInvertLayerDepth(activeLayerId)}
                    className="px-2 py-1.5 rounded bg-amber-950/70 hover:bg-amber-900 border border-amber-500/50 text-amber-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    title="Invertir profundidad Z para cierre de hemisferios"
                  >
                    <span>🔄</span>
                    <span>Invertir Z</span>
                  </button>
                  <button
                    onClick={() => handleDeleteLayer(activeLayerId)}
                    disabled={layers.length <= 1}
                    className={`px-2 py-1.5 rounded text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                      layers.length > 1
                        ? 'bg-rose-950/70 hover:bg-rose-900 border border-rose-500/50 text-rose-200'
                        : 'bg-slate-900 border-slate-800 text-slate-600 cursor-not-allowed'
                    }`}
                    title="Eliminar capa activa"
                  >
                    <span>🗑️</span>
                    <span>Eliminar</span>
                  </button>
                </div>

                <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                  {layers.map((l) => (
                    <div
                      key={l.id}
                      onClick={() => setActiveLayerId(l.id)}
                      className={`p-2 rounded-lg border flex items-center justify-between cursor-pointer transition ${
                        activeLayerId === l.id
                          ? 'bg-cyan-950/80 border-cyan-400 text-white font-bold'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <input
                          type="checkbox"
                          checked={l.visible}
                          onChange={(e) => {
                            e.stopPropagation();
                            setLayers((prev) =>
                              prev.map((item) =>
                                item.id === l.id
                                  ? { ...item, visible: e.target.checked }
                                  : item
                              )
                            );
                          }}
                          className="accent-cyan-400 cursor-pointer"
                        />
                        <span className="truncate text-xs">{l.name}</span>
                      </div>

                      {layers.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            pushUndoSnapshot(`Eliminar ${l.name}`);
                            const filtered = layers.filter(
                              (item) => item.id !== l.id
                            );
                            setLayers(filtered);
                            if (activeLayerId === l.id && filtered[0]) {
                              setActiveLayerId(filtered[0].id);
                            }
                          }}
                          className="text-rose-400 hover:text-rose-300 ml-2 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {activeLayer && (
                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-cyan-300 uppercase">
                        Encajar Pieza: {activeLayer.name}
                      </span>
                      <button
                        onClick={() =>
                          updateActiveLayer({
                            posX: 0,
                            posY: 0,
                            posZ: 0,
                            rotX: 0,
                            rotY: 0,
                            rotZ: 0,
                            scale: 1,
                          })
                        }
                        className="text-[10px] text-amber-300 hover:underline cursor-pointer"
                      >
                        Centrar (0,0,0)
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <div className="flex justify-between text-[9px] text-slate-400">
                          <span>Pos X</span>
                          <span className="text-white">
                            {activeLayer.posX.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-1.4"
                          max="1.4"
                          step="0.02"
                          value={activeLayer.posX}
                          onChange={(e) =>
                            updateActiveLayer({
                              posX: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[9px] text-slate-400">
                          <span>Pos Y</span>
                          <span className="text-white">
                            {activeLayer.posY.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-1.4"
                          max="1.4"
                          step="0.02"
                          value={activeLayer.posY}
                          onChange={(e) =>
                            updateActiveLayer({
                              posY: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[9px] text-slate-400">
                          <span>Pos Z</span>
                          <span className="text-white">
                            {activeLayer.posZ.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-1.4"
                          max="1.4"
                          step="0.02"
                          value={activeLayer.posZ}
                          onChange={(e) =>
                            updateActiveLayer({
                              posZ: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <div className="flex justify-between text-[9px] text-slate-400">
                          <span>Giro X°</span>
                          <span className="text-amber-300">
                            {activeLayer.rotX}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-180"
                          max="180"
                          step="5"
                          value={activeLayer.rotX}
                          onChange={(e) =>
                            updateActiveLayer({
                              rotX: parseInt(e.target.value, 10),
                            })
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[9px] text-slate-400">
                          <span>Giro Y°</span>
                          <span className="text-amber-300">
                            {activeLayer.rotY}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-180"
                          max="180"
                          step="5"
                          value={activeLayer.rotY}
                          onChange={(e) =>
                            updateActiveLayer({
                              rotY: parseInt(e.target.value, 10),
                            })
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[9px] text-slate-400">
                          <span>Giro Z°</span>
                          <span className="text-amber-300">
                            {activeLayer.rotZ}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-180"
                          max="180"
                          step="5"
                          value={activeLayer.rotZ}
                          onChange={(e) =>
                            updateActiveLayer({
                              rotZ: parseInt(e.target.value, 10),
                            })
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="flex justify-between text-[9px] text-slate-400">
                          <span>Escala</span>
                          <span className="text-emerald-300">
                            {activeLayer.scale.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0.25"
                          max="2.5"
                          step="0.05"
                          value={activeLayer.scale}
                          onChange={(e) =>
                            updateActiveLayer({
                              scale: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-emerald-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[9px] text-slate-400">
                          <span>Extrusión Relieve</span>
                          <span className="text-cyan-300">
                            {activeLayer.extrusionMult.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0.1"
                          max="3.0"
                          step="0.1"
                          value={activeLayer.extrusionMult}
                          onChange={(e) =>
                            updateActiveLayer({
                              extrusionMult: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* GRUPO ANATÓMICO Y PUENTE TRIPARTITO A FÁBRICA NPC (POR CAPA O PERSONAJE COMPLETO) */}
                    <div className="p-2 rounded-lg bg-slate-900 border border-amber-500/40 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-amber-300 font-bold">
                          🦾 Grupo / Rol de esta Capa:
                        </span>
                        <select
                          value={activeLayer.anatomicalGroupTag || 'item_objeto'}
                          onChange={(e) =>
                            updateActiveLayer({
                              anatomicalGroupTag: e.target
                                .value as AnatomicalPartGroupTag,
                            })
                          }
                          className="px-1.5 py-0.5 rounded bg-slate-950 border border-amber-500/50 text-amber-200 text-[10px]"
                        >
                          <option value="cabeza">Cabeza / Sol Interno</option>
                          <option value="torso">Torso / Columna</option>
                          <option value="brazo_izq">Brazo Izquierdo</option>
                          <option value="brazo_der">Brazo Derecho</option>
                          <option value="piernas">Piernas / Base 4(3)4</option>
                          <option value="item_objeto">Ítem / Accesorio</option>
                        </select>
                      </div>

                      {activeLayer.assignedVerbs &&
                        activeLayer.assignedVerbs.length > 0 && (
                          <div className="text-[9px] text-emerald-300 bg-emerald-950/50 border border-emerald-500/40 rounded px-1.5 py-0.5">
                            🧬 Verbos NPC activos:{' '}
                            <strong>{activeLayer.assignedVerbs.join(' · ')}</strong>
                          </div>
                        )}

                      <div className="grid grid-cols-1 gap-1 pt-0.5">
                        <button
                          onClick={() =>
                            handleSendSingleLayerToNpcFactory(activeLayer.id)
                          }
                          className="w-full py-1.5 px-2 rounded bg-amber-500/20 hover:bg-amber-400 hover:text-slate-950 border border-amber-400/80 text-amber-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer transition"
                          title="Lleva solo esta pieza/capa a la Hoja NPC para darle VERBOS y devuélvela al ensamblaje"
                        >
                          <span>🤖 Dar &quot;Verbos&quot; a ESTA Capa en NPC</span>
                        </button>
                        <button
                          onClick={handleSendToNpcFactory}
                          className="w-full py-1.5 px-2 rounded bg-cyan-500/20 hover:bg-cyan-400 hover:text-slate-950 border border-cyan-400/80 text-cyan-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer transition"
                          title="Agrupa todas las capas del personaje y llévalas juntas a la Hoja NPC para darle funciones al cuerpo completo"
                        >
                          <span>
                            🤖 Enviar Personaje Completo ({layers.length} Capas) a NPC
                          </span>
                        </button>
                      </div>
                    </div>

                    <button
                      onClick={handleSaveAssemblyAsPreset}
                      className="w-full py-1.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <BookmarkCheck className="w-3.5 h-3.5" />
                      <span>Guardar Ensamblaje Cerrado como Preset</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* MENÚ 4: POLÍGONOS 3D, PÍXEL LIMPIO & PROFUNDIDAD DE COLOR */}
          <div className="relative">
            <button
              onClick={() =>
                setOpenDropdown(
                  openDropdown === 'pixel_color' ? null : 'pixel_color'
                )
              }
              title="4. Polígonos 3D, Píxel Limpio & Profundidad de Color"
              className={`p-2 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                openDropdown === 'pixel_color'
                  ? 'bg-sky-950 border-sky-400 text-sky-200 font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
            </button>

            {openDropdown === 'pixel_color' && (
              <div className="absolute right-0 mt-2 w-84 max-w-[calc(100vw-2rem)] bg-slate-950 border border-slate-700 rounded-xl shadow-2xl p-4 space-y-3 z-50">
                <div className="text-xs font-bold text-sky-400 uppercase border-b border-slate-800 pb-2">
                  Geometría Holográfica (Polígonos / Píxel / Vóxel)
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => setPixelStyle('polygonal_holo_mesh')}
                    className={`p-2 rounded-lg border text-left cursor-pointer ${
                      pixelStyle === 'polygonal_holo_mesh'
                        ? 'bg-cyan-950 border-cyan-400 text-white font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="text-[11px]">🔷 Polígonos 3D</div>
                    <div className="text-[9px] text-cyan-300">
                      Malla facetada
                    </div>
                  </button>
                  <button
                    onClick={() => setPixelStyle('glsl_crisp_pixel')}
                    className={`p-2 rounded-lg border text-left cursor-pointer ${
                      pixelStyle === 'glsl_crisp_pixel'
                        ? 'bg-sky-950 border-sky-400 text-white font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="text-[11px]">◼ Píxel Puro</div>
                    <div className="text-[9px] text-sky-300">
                      Nitidez GLSL
                    </div>
                  </button>
                  <button
                    onClick={() => setPixelStyle('cubic_micro_voxel')}
                    className={`p-2 rounded-lg border text-left cursor-pointer ${
                      pixelStyle === 'cubic_micro_voxel'
                        ? 'bg-amber-950 border-amber-400 text-white font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="text-[11px]">🧱 Vóxel 1:1</div>
                    <div className="text-[9px] text-amber-300">
                      Cubos sólidos
                    </div>
                  </button>
                </div>

                {/* Casillas Gemelas de Memoria de Movimiento (Sin Recortes): Ondeo vs. P-A-L-P-I-T-A-R */}
                <div className="space-y-1.5">
                  <label className="flex items-center justify-between p-2 rounded-lg bg-rose-950/50 border border-rose-500/60 text-[11px] text-slate-200 cursor-pointer">
                    <div>
                      <span className="font-bold text-rose-300 block">
                        💓 Palpitar (P-A-L-P-I-T-A-R · 8+1=9 Bits)
                      </span>
                      <span className="text-[9px] text-rose-200/80 block">
                        Frase en Presente: "EL BEBÉ (TO BE) PALPITAR" · 1 Sola Forma sin recortes
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={isMemoryEffectsPlaying}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setIsMemoryEffectsPlaying(checked);
                        if (checked && activeLayer && (!activeLayer.effectArchetype || activeLayer.effectArchetype === 'none')) {
                          updateActiveLayer({
                            effectArchetype: 'utero_heartbeat',
                            effectIntensity: 1.0,
                            effectSpeed: 1.0,
                          });
                        }
                      }}
                      className="accent-rose-400 cursor-pointer w-4 h-4"
                    />
                  </label>

                  <label className="flex items-center justify-between p-2 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-200 cursor-pointer">
                    <div>
                      <span className="font-bold text-sky-300 block">
                        🌊 Ondeo al Flotar (Respiración Z)
                      </span>
                      <span className="text-[9px] text-slate-400">
                        Efecto gemelo de onda suave sobre toda la forma
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={isPlayingCycle}
                      onChange={(e) => setIsPlayingCycle(e.target.checked)}
                      className="accent-sky-400 cursor-pointer w-4 h-4"
                    />
                  </label>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 uppercase block mb-1">
                    Resolución de Malla por Capa:
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {([64, 96, 128, 192] as SamplingResolution[]).map((res) => (
                      <button
                        key={res}
                        onClick={() => setResolution(res)}
                        className={`py-1 rounded border text-center cursor-pointer ${
                          resolution === res
                            ? 'bg-sky-500 text-slate-950 border-white font-bold'
                            : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        {res}²
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Tamaño de Píxel / Nodo:</span>
                      <span className="text-white">{pixelSize.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.6"
                      max="2.5"
                      step="0.05"
                      value={pixelSize}
                      onChange={(e) => setPixelSize(parseFloat(e.target.value))}
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 space-y-1">
                  {[
                    { id: 'rgb_deep', label: 'Natural RGB + Sombreado Normal 3D' },
                    { id: 'chromostereopsis', label: 'Chromostereopsis (Pop-Out Óptico)' },
                    { id: 'cyan_laser', label: 'Cian Interferométrico Puro' },
                    { id: 'solar_gold', label: 'Oro Solar Volumétrico' },
                    { id: 'thermal_relief', label: 'Mapa Térmico de Cota Z' },
                    { id: 'quartz_diamond_neon', label: '💎 Cuarzo y Diamante Neón (Prismático)' },
                  ].map((cm) => (
                    <button
                      key={cm.id}
                      onClick={() => setColorMode(cm.id as ColorDepthMode)}
                      className={`w-full px-2.5 py-1.5 rounded text-left border cursor-pointer ${
                        colorMode === cm.id
                          ? 'bg-sky-950 border-sky-400 text-sky-200 font-bold'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      {cm.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* MENÚ 5: SOMBRAS DESFASADAS */}
          <div className="relative">
            <button
              onClick={() =>
                setOpenDropdown(openDropdown === 'shadows' ? null : 'shadows')
              }
              title="5. Sombras Desfasadas"
              className={`p-2 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                openDropdown === 'shadows'
                  ? 'bg-purple-950 border-purple-400 text-purple-200 font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Eye className="w-4 h-4 text-purple-400 shrink-0" />
            </button>

            {openDropdown === 'shadows' && (
              <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-slate-950 border border-slate-700 rounded-xl shadow-2xl p-4 space-y-3 z-50">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs font-bold text-purple-400 uppercase">
                    Proyección de Sombras Desfasadas
                  </span>
                  <input
                    type="checkbox"
                    checked={enableDesfasadaShadows}
                    onChange={(e) =>
                      setEnableDesfasadaShadows(e.target.checked)
                    }
                    className="accent-purple-400 cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Separación Profunda de Sombra (ΔZ):</span>
                      <span className="text-purple-300 font-bold">
                        {shadowSeparationZ.toFixed(2)}u
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.10"
                      max="0.75"
                      step="0.02"
                      value={shadowSeparationZ}
                      onChange={(e) =>
                        setShadowSeparationZ(parseFloat(e.target.value))
                      }
                      className="w-full accent-purple-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                      <span>Ángulo de Fase (36° / 63°):</span>
                      <span className="text-amber-300 font-bold">
                        {shadowPhaseAngleDeg}°
                      </span>
                    </div>
                    <div className="flex gap-1.5">
                      {[36, 63, 135, 225].map((ang) => (
                        <button
                          key={ang}
                          onClick={() => setShadowPhaseAngleDeg(ang)}
                          className={`flex-1 py-1 rounded border text-[10px] cursor-pointer ${
                            shadowPhaseAngleDeg === ang
                              ? 'bg-amber-950 border-amber-400 text-amber-200 font-bold'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          {ang}°
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>



          {/* MENÚ 7: EXPORTAR */}
          <div className="relative">
            <button
              onClick={() =>
                setOpenDropdown(openDropdown === 'export' ? null : 'export')
              }
              title="7. Exportar y Guardar"
              className={`p-2 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                openDropdown === 'export'
                  ? 'bg-emerald-950 border-emerald-400 text-emerald-200 font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Download className="w-4 h-4 text-emerald-400 shrink-0" />
            </button>

            {openDropdown === 'export' && (
              <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-slate-950 border border-slate-700 rounded-xl shadow-2xl p-4 space-y-3 z-50">
                <div className="text-xs font-bold text-emerald-400 uppercase border-b border-slate-800 pb-2">
                  Guardar Preset o Enviar a Escenario
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 uppercase block mb-1">
                    Nombre del Holograma / Ensamblaje:
                  </label>
                  <input
                    type="text"
                    value={actorName}
                    onChange={(e) => setActorName(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                </div>

                <button
                  onClick={handleSaveAssemblyAsPreset}
                  className="w-full py-2 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow"
                >
                  <BookmarkCheck className="w-3.5 h-3.5" />
                  <span>Guardar como Preset Multicapa</span>
                </button>

                <button
                  onClick={handleSendToStage07}
                  className="w-full py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Enviar a 07. Mesa de Trabajo</span>
                </button>

                {onNavigateToStage && (
                  <button
                    onClick={onNavigateToStage}
                    className="w-full py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
                    <span>Abrir 07. Mesa de Trabajo</span>
                  </button>
                )}

                <div className="pt-2 border-t border-slate-800 space-y-1.5">
                  <div className="text-[10px] font-black text-amber-400 uppercase">
                    Exportación 3D y Manufactura 4D:
                  </div>
                  <button
                    onClick={() => {
                      setOpenDropdown(null);
                      handleExportOBJ();
                    }}
                    className="w-full py-1.5 px-3 rounded-lg bg-sky-950 hover:bg-sky-900 border border-sky-400 text-sky-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Box className="w-3.5 h-3.5 text-sky-400" />
                    <span>Bajar .OBJ (3D con Color por Vértice)</span>
                  </button>
                  <button
                    onClick={() => {
                      setOpenDropdown(null);
                      handleExportSTL();
                    }}
                    className="w-full py-1.5 px-3 rounded-lg bg-emerald-950 hover:bg-emerald-900 border border-emerald-400 text-emerald-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Printer className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Bajar .STL (Slicers Impresión 3D/4D)</span>
                  </button>
                  <button
                    onClick={() => {
                      setOpenDropdown(null);
                      handleExport4DSequence();
                    }}
                    className="w-full py-1.5 px-3 rounded-lg bg-purple-950 hover:bg-purple-900 border border-purple-400 text-purple-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Clock className="w-3.5 h-3.5 text-purple-400" />
                    <span>Bajar .LUCT4D (Secuencia 4D Temporal)</span>
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-800 flex flex-col gap-1.5">
                  <button
                    onClick={() => {
                      setOpenDropdown(null);
                      setSavePromptModalTab('save_snes');
                      setIsSavePromptModalOpen(true);
                    }}
                    className="w-full py-2 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Guardar .SAV / .JS o Password Super Nintendo</span>
                  </button>

                  <button
                    onClick={handleDownloadSnapshot}
                    className="w-full py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sky-300 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar Captura PNG Limpia</span>
                  </button>

                  <a
                    href="https://www.paypal.com/donate/?business=nelson4ntonio%40gmail.com&currency_code=USD&item_name=Apoyo+Estudio+Holografico+Determinista"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-1.5 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5 text-rose-700 fill-rose-600" />
                    <span>Apoyar Proyecto (PayPal)</span>
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* BOTÓN DIRECTO: GUARDAR .SAV / PASSWORD SUPER NINTENDO */}
          <button
            onClick={() => {
              setOpenDropdown(null);
              setSavePromptModalTab('save_snes');
              setIsSavePromptModalOpen(true);
            }}
            className="p-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center justify-center cursor-pointer shadow transition-colors"
            title="Guardar archivo .SAV / .JS o Password Super Nintendo"
          >
            <Save className="w-4 h-4 shrink-0" />
          </button>

          {/* BOTÓN DIRECTO: FORMULARIO PUNTO A PUNTO & PROMPTS PIXEL-ART */}
          <button
            onClick={() => {
              setOpenDropdown(null);
              setSavePromptModalTab('prompt_math');
              setIsSavePromptModalOpen(true);
            }}
            className="p-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold flex items-center justify-center cursor-pointer shadow transition-colors"
            title="Prompts IA (Punto a Punto / Frente-Dorso)"
          >
            <KeyRound className="w-4 h-4 shrink-0" />
          </button>

          {/* BOTÓN DIRECTO: ENVIAR OBJETO COMO ACTOR A LA MESA DE TRABAJO 4D */}
          <button
            onClick={() => {
              handleSendToStage07();
              if (onNavigateToStage) {
                onNavigateToStage();
              }
            }}
            className="p-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold flex items-center justify-center cursor-pointer shadow transition-colors"
            title="Enviar Actor a 03b. Mesa de Trabajo 4D"
          >
            <Send className="w-4 h-4 shrink-0" />
          </button>
            </>
          )}
        </div>

        {/* CONTROLES RÁPIDOS DE CÁMARA Y PANTALLA COMPLETA */}
        <div className="flex items-center gap-1 font-mono text-xs">
          <button
            onClick={() => {
              const next = !autoRotate;
              autoRotateRef.current = next;
              setAutoRotate(next);
              if (controlsRef.current) {
                controlsRef.current.autoRotate = next;
                controlsRef.current.update();
              }
              showToast(next ? 'Rotación Orbital 360° ACTIVA.' : 'Rotación Orbital 360° DETENIDA.');
            }}
            className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
              autoRotate
                ? 'bg-sky-950 border-sky-400 text-sky-300 font-bold'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
            }`}
            title="Rotación Orbital 360°"
          >
            <Sun className="w-4 h-4 shrink-0" />
          </button>

          <button
            onClick={resetCamera}
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
            title="Centrar Cámara"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
          </button>

          <button
            onClick={() => {
              setIsFullScreen(!isFullScreen);
              setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
            }}
            title={isFullScreen ? 'Salir de Pantalla Completa (Ver Pestañas)' : 'Pantalla Completa'}
            className="p-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black flex items-center justify-center cursor-pointer shadow transition-colors"
          >
            {isFullScreen ? (
              <Minimize2 className="w-4 h-4 shrink-0" />
            ) : (
              <Maximize2 className="w-4 h-4 shrink-0" />
            )}
          </button>

          {!isWorkMenuHidden && (
            <button
              onClick={() => {
                const next = !isMenuDetached;
                setIsMenuDetached(next);
                showToast(
                  next
                    ? '🔓 Menú Desprendido al Lienzo 3D. Muévelo libremente o fíjalo con el Pin.'
                    : '📌 Menú Re-acoplado en la parte superior.'
                );
              }}
              title={
                isMenuDetached
                  ? 'Acoplar Menú Arriba'
                  : 'Desprender todo el menú al lienzo y moverlo con Pin'
              }
              className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                isMenuDetached
                  ? 'bg-amber-950 border-amber-400 text-amber-300 font-bold'
                  : 'bg-slate-900 border-slate-800 text-cyan-300 hover:bg-slate-800'
              }`}
            >
              {isMenuDetached ? '📌' : '🔓'}
            </button>
          )}
        </div>
      </div>

      {/* ═════════════════════════════════════════════════════════════════════════
          MENÚ EXCLUSIVO DE HERRAMIENTAS AGRUPADO POR FUNCIONES + COMENTARIO FLOTANTE
         ═════════════════════════════════════════════════════════════════════════ */}
      {!isWorkMenuHidden && (
      <div className="bg-slate-950/95 border border-slate-800 rounded-xl px-3 py-2 flex flex-col gap-2 font-mono text-xs">
        {/* NIVEL 1: 4 GRUPOS DE FUNCIONES + COMENTARIO FLOTANTE ("Herramienta para X cosa") */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-800/90">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setActiveMenuArea('area_origen_capas')}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                activeMenuArea === 'area_origen_capas'
                  ? 'bg-emerald-400 text-slate-950 border-white shadow'
                  : 'bg-slate-900 border-emerald-500/40 text-emerald-300 hover:bg-slate-800'
              }`}
            >
              <span>🧱 1. Piezas & Capas ({layers.length})</span>
            </button>

            <button
              onClick={() => {
                setActiveMenuArea('area_tejido_costura');
                setActiveTool('sew_layers');
              }}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                activeMenuArea === 'area_tejido_costura' || activeTool === 'sew_layers'
                  ? 'bg-rose-500 text-white border-white shadow-[0_0_12px_rgba(244,63,94,0.5)]'
                  : 'bg-slate-900 border-rose-500/50 text-rose-300 hover:bg-slate-800'
              }`}
            >
              <span>🧵 2. Coser & Combinar</span>
            </button>

            <button
              onClick={() => setActiveMenuArea('area_escultura_lapiz')}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                activeMenuArea === 'area_escultura_lapiz'
                  ? 'bg-cyan-400 text-slate-950 border-white shadow'
                  : 'bg-slate-900 border-cyan-500/40 text-cyan-300 hover:bg-slate-800'
              }`}
            >
              <span>🏺 3. Alfarero (Esculpir & Pulir)</span>
            </button>

            <button
              onClick={() => setActiveMenuArea('area_robot_npc')}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                activeMenuArea === 'area_robot_npc'
                  ? 'bg-amber-400 text-slate-950 border-white shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                  : 'bg-slate-900 border-amber-500/50 text-amber-300 hover:bg-slate-800'
              }`}
            >
              <span>🤖 4. Robot NPC & Escenario</span>
            </button>
          </div>

          {/* Comentario Flotante Directo: "Herramienta para X cosa" */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-cyan-500/40 text-[11px]">
            <span className="text-cyan-300 font-bold">{currentToolFloatingInfo.name}:</span>
            <span className="text-slate-200">{currentToolFloatingInfo.comment}</span>
          </div>
        </div>

        {/* GRUPO 1: PIEZAS & CAPAS (CONSTRUCCIÓN TIPO LEGO POR FOTOS) */}
        {activeMenuArea === 'area_origen_capas' && (
          <div className="p-2 rounded-lg bg-emerald-950/25 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => fileInputMainRef.current?.click()}
                className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
                title="Herramienta para cambiar la imagen de la pieza seleccionada"
              >
                📤 Foto en Pieza Activa
              </button>
              <button
                onClick={() => fileInputNewLayerRef.current?.click()}
                className="px-2.5 py-1 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold cursor-pointer"
                title="Herramienta para agregar una pieza nueva al holograma"
              >
                ➕ Nueva Pieza (Foto)
              </button>
              <button
                onClick={() => fileInputMultiPartsRef.current?.click()}
                className="px-2.5 py-1 rounded bg-indigo-500 hover:bg-indigo-400 text-white font-bold cursor-pointer"
                title="Herramienta para subir varias fotos a la vez como piezas separadas"
              >
                🧩 Subir Varias Piezas
              </button>
              <button
                onClick={() => setIsLayersHudPinned((p) => !p)}
                className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-cyan-400/60 text-cyan-200 font-bold cursor-pointer"
                title="Herramienta para abrir la lista de piezas y moverlas en X, Y, Z"
              >
                📑 {isLayersHudPinned ? 'Ocultar Piezas' : 'Lista de Piezas'} ({layers.length})
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handleInvertLayerDepth(activeLayerId)}
                className="px-2.5 py-1 rounded bg-amber-950 hover:bg-amber-900 border border-amber-400/70 text-amber-200 font-bold cursor-pointer"
                title="Herramienta para invertir la profundidad Z y cerrar cara frontal con cara trasera"
              >
                🔄 Invertir Relieve Z (Cerrar Mitades)
              </button>
            </div>
          </div>
        )}

        {/* GRUPO 2: COSER & COMBINAR (ATRAER AL CENTRO GRADUALMENTE CLIC A CLIC + COMBINAR PIEZAS) */}
        {(activeMenuArea === 'area_tejido_costura' || activeTool === 'sew_layers') && (
          <div className="p-2.5 rounded-xl bg-rose-950/30 border border-rose-500/50 space-y-2 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setActiveTool('sew_layers')}
                  className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${
                    activeTool === 'sew_layers'
                      ? 'bg-rose-500 text-white border-white shadow'
                      : 'bg-slate-900 border-rose-400/50 text-rose-200'
                  }`}
                  title="Herramienta para mostrar el marco de costura en el lienzo (cada clic en el lienzo también atrae al centro)"
                >
                  🔲 Marco de Costura 3D
                </button>

                <div className="flex items-center gap-1 bg-slate-950 px-2 py-0.5 rounded border border-slate-700">
                  <span className="text-cyan-300 font-bold text-[10px]">Pieza A:</span>
                  <select
                    value={sewLayerAId || activeLayerId}
                    onChange={(e) => setSewLayerAId(e.target.value)}
                    className="bg-slate-900 text-cyan-200 border border-cyan-500/40 rounded px-1.5 py-0.5 text-[10px]"
                  >
                    {layers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                  <span className="text-amber-400 font-bold">+</span>
                  <span className="text-amber-300 font-bold text-[10px]">Pieza B:</span>
                  <select
                    value={
                      sewLayerBId ||
                      layers.find((l) => l.id !== (sewLayerAId || activeLayerId))?.id ||
                      activeLayerId
                    }
                    onChange={(e) => setSewLayerBId(e.target.value)}
                    className="bg-slate-900 text-amber-200 border border-amber-500/40 rounded px-1.5 py-0.5 text-[10px]"
                  >
                    {layers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={handleStitchTwoLayersAtCenterPoint}
                  className="px-3 py-1 rounded-lg bg-gradient-to-r from-rose-500 to-amber-400 hover:from-rose-400 hover:to-amber-300 text-slate-950 font-black cursor-pointer shadow-lg"
                  title="Herramienta para atraer los bordes de las piezas hacia el centro de a poco en cada clic"
                >
                  🧵 Atraer al Centro (Paso a Paso)
                </button>
                <button
                  onClick={handleUnstitchLayers}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold cursor-pointer"
                  title="Herramienta para soltar gradualmente la costura"
                >
                  ↩️ Soltar Costura
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-rose-500/30 text-[10px]">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="flex items-center gap-1 text-rose-200 font-bold">
                  <span>Ancho: {sewRectWidth.toFixed(2)}</span>
                  <input
                    type="range"
                    min="0.16"
                    max="2.20"
                    step="0.02"
                    value={sewRectWidth}
                    onChange={(e) => setSewRectWidth(parseFloat(e.target.value))}
                    className="w-20 accent-rose-400 cursor-pointer"
                  />
                </label>

                <label className="flex items-center gap-1 text-rose-200 font-bold">
                  <span>Alto: {sewRectHeight.toFixed(2)}</span>
                  <input
                    type="range"
                    min="0.16"
                    max="2.20"
                    step="0.02"
                    value={sewRectHeight}
                    onChange={(e) => setSewRectHeight(parseFloat(e.target.value))}
                    className="w-20 accent-rose-400 cursor-pointer"
                  />
                </label>

                <button
                  onClick={() => setSewRectHeight(sewRectWidth)}
                  className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 cursor-pointer"
                  title="Igualar Ancho y Alto"
                >
                  ⬛ 1:1
                </button>

                <label className="flex items-center gap-1 text-slate-300">
                  <span>Centro X: {sewRectCenterX.toFixed(2)}</span>
                  <input
                    type="range"
                    min="-1.20"
                    max="1.20"
                    step="0.02"
                    value={sewRectCenterX}
                    onChange={(e) => setSewRectCenterX(parseFloat(e.target.value))}
                    className="w-16 accent-cyan-400 cursor-pointer"
                  />
                </label>

                <label className="flex items-center gap-1 text-slate-300">
                  <span>Centro Y: {sewRectCenterY.toFixed(2)}</span>
                  <input
                    type="range"
                    min="-1.20"
                    max="1.20"
                    step="0.02"
                    value={sewRectCenterY}
                    onChange={(e) => setSewRectCenterY(parseFloat(e.target.value))}
                    className="w-16 accent-cyan-400 cursor-pointer"
                  />
                </label>

                <label className="flex items-center gap-1 text-amber-300 font-bold" title="Fuerza de atracción por cada clic">
                  <span>Paso por Clic: {Math.round((0.08 + sewStitchTension * 0.2) * 100)}%</span>
                  <input
                    type="range"
                    min="0.10"
                    max="1.00"
                    step="0.05"
                    value={sewStitchTension}
                    onChange={(e) => setSewStitchTension(parseFloat(e.target.value))}
                    className="w-16 accent-amber-400 cursor-pointer"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => handleMergeLayersSymbiotic('merge_down', true)}
                  className="px-2 py-1 rounded bg-emerald-950 hover:bg-emerald-900 border border-emerald-400 text-emerald-200 font-bold cursor-pointer"
                  title="Herramienta para unir la pieza actual con la de abajo conservando su relieve"
                >
                  🔗 Combinar Abajo
                </button>
                <button
                  onClick={() => handleMergeLayersSymbiotic('merge_visible', true)}
                  className="px-2 py-1 rounded bg-cyan-950 hover:bg-cyan-900 border border-cyan-400 text-cyan-200 font-bold cursor-pointer"
                  title="Herramienta para unir todas las piezas visibles"
                >
                  🔗 Combinar Visibles
                </button>
                <button
                  onClick={() => handleMergeLayersSymbiotic('merge_down', false)}
                  className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
                  title="Herramienta para fundir dos piezas en una sola malla"
                >
                  ⏬ Fundir en 1 Malla
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GRUPO 3: ALFARERO (TÉCNICAS DE ESCULPIR, SEPARAR/UNIR PUNTOS, DAR VOLUMEN Y PULIR) */}
        {activeMenuArea === 'area_escultura_lapiz' && (
          <div className="p-2 rounded-lg bg-cyan-950/25 border border-cyan-500/40 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-cyan-300 font-bold text-[10px]">🏺 Alfarero:</span>
              <button
                onClick={() => handlePotterSculptAction('separate_points')}
                className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-cyan-400/60 text-cyan-200 font-bold cursor-pointer"
                title="Herramienta para separar los puntos entre sí y ver el interior del holograma"
              >
                ↔️ Separar Puntos
              </button>
              <button
                onClick={() => handlePotterSculptAction('rejoin_points')}
                className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-emerald-400/60 text-emerald-200 font-bold cursor-pointer"
                title="Herramienta para volver a juntar y compactar los puntos de la pieza"
              >
                &gt;&lt; Unir Puntos
              </button>
              <button
                onClick={() => handlePotterSculptAction('curve_dome')}
                className="px-2.5 py-1 rounded bg-amber-950 hover:bg-amber-900 border border-amber-400/70 text-amber-200 font-bold cursor-pointer"
                title="Herramienta para curvar la pieza plana hacia adelante como en un torno de alfarero"
              >
                🏺 Curvar Volumen
              </button>
              <button
                onClick={() => handlePotterSculptAction('polish_smooth')}
                className="px-2.5 py-1 rounded bg-indigo-950 hover:bg-indigo-900 border border-indigo-400/70 text-indigo-200 font-bold cursor-pointer"
                title="Herramienta para pulir y suavizar bordes o picos bruscos de profundidad Z"
              >
                ✨ Pulir Relieve
              </button>
              <button
                onClick={() => {
                  const next = !origamiMultiCrossEnabled;
                  setOrigamiMultiCrossEnabled(next);
                  if (next) setOrigamiSubCrossGrid(2);
                }}
                className={`px-2.5 py-1 rounded border font-bold cursor-pointer ${
                  origamiMultiCrossEnabled
                    ? 'bg-indigo-500 text-white border-white shadow'
                    : 'bg-slate-900 border-indigo-500/40 text-indigo-300 hover:bg-slate-800'
                }`}
                title="Herramienta para plegar la pieza por cuadrantes"
              >
                📐 Plegar
              </button>
              <button
                onClick={() => setActiveTool('move_z')}
                className={`px-2.5 py-1 rounded border font-bold cursor-pointer ${
                  activeTool === 'move_z'
                    ? 'bg-cyan-400 text-slate-950 border-white shadow'
                    : 'bg-slate-900 border-cyan-500/40 text-cyan-300 hover:bg-slate-800'
                }`}
                title="Herramienta para empujar o sacar volumen Z directamente con el mouse sobre el holograma"
              >
                🏔️ Tirar Volumen Z
              </button>
            </div>
          </div>
        )}

        {/* GRUPO 4: ROBOT NPC & ESCENARIO */}
        {activeMenuArea === 'area_robot_npc' && (
          <div className="p-2.5 rounded-xl bg-amber-950/30 border border-amber-500/50 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleLoadRobotNpcForFaceAndAppearance()}
                className="px-3 py-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black cursor-pointer shadow"
                title="Herramienta para traer el Robot NPC con cadera doble y vestirlo con hologramas"
              >
                🤖 1. Traer Robot NPC
              </button>
              <button
                onClick={() => fileInputMainRef.current?.click()}
                className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
                title="Herramienta para subir una foto de rostro o armadura al Robot NPC"
              >
                😊 2. Subir Rostro / Pieza
              </button>
              <button
                onClick={() => {
                  setActiveMenuArea('area_tejido_costura');
                  setActiveTool('sew_layers');
                }}
                className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-bold cursor-pointer"
                title="Herramienta para coser la pieza al cuerpo del Robot NPC"
              >
                🧵 3. Coser al Robot
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={handleSendToNpcFactory}
                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-400 text-cyan-200 font-bold cursor-pointer"
                title="Herramienta para enviar este personaje a la Fábrica NPC"
              >
                ⛄ Enviar a Fábrica NPC
              </button>
              <button
                onClick={handleSendToStage07}
                className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer shadow-lg"
                title="Herramienta para enviar el holograma terminado a la Mesa de Trabajo"
              >
                🎮 Enviar a Mesa de Trabajo →
              </button>
            </div>
          </div>
        )}

        {/* NIVEL 2: BARRA DE HERRAMIENTAS DIRECTAS (ICONO SOLO PARA UNIVERSALES · ICONO + NOMBRE SIMPLE PARA ESPECIALES) */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {/* NAVEGACIÓN Y TORNO (ICONO SOLO) */}
            <button
              onClick={() => setActiveTool('orbit')}
              title="Herramienta para girar la cámara 3D alrededor del holograma"
              className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                activeTool === 'orbit'
                  ? 'bg-cyan-500 text-slate-950 border-white font-bold shadow'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <MousePointer className="w-4 h-4 shrink-0" />
            </button>

            <button
              onClick={() => {
                const next = !isPotterWheelRotating;
                isPotterWheelRotatingRef.current = next;
                setIsPotterWheelRotating(next);
              }}
              title="Herramienta de Torno 360° para rotar el holograma mientras esculpes (Barra Espaciadora)"
              className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                isPotterWheelRotating
                  ? 'bg-amber-400 text-slate-950 border-white font-bold shadow-[0_0_12px_rgba(251,191,36,0.6)]'
                  : 'bg-amber-950/70 border-amber-500/50 text-amber-300 hover:bg-amber-900'
              }`}
            >
              <span className="text-sm leading-none shrink-0">🔄</span>
            </button>

            <div className="w-[1px] h-5 bg-slate-800 mx-0.5" />

            {/* ESCULTURA Y ENSAMBLAJE (ICONO + NOMBRE SIMPLE) */}
            <button
              onClick={() => {
                const nextActive = activeTool !== 'sphere_selector';
                if (nextActive) {
                  setIsPlayingSlowMo(false);
                  setSphereSelectorEnabled(true);
                  setActiveTool('sphere_selector');
                } else {
                  setSphereSelectorEnabled(false);
                  setActiveTool('orbit');
                }
              }}
              className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-colors text-[11px] ${
                activeTool === 'sphere_selector'
                  ? sphereSelectionMode === 'inside'
                    ? 'bg-cyan-400 text-slate-950 border-white font-bold shadow'
                    : 'bg-emerald-400 text-slate-950 border-white font-bold shadow'
                  : sphereSelectorEnabled
                  ? 'bg-cyan-950/80 border-cyan-400 text-cyan-200 font-bold'
                  : 'bg-slate-900 border-cyan-500/50 text-cyan-300 hover:bg-slate-800'
              }`}
              title="Herramienta para aislar una zona esférica y moldear o cortar piezas sin alterar el resto"
            >
              <span className="text-sm leading-none shrink-0">🌐</span>
              <span>Esfera 3D</span>
            </button>

            <button
              onClick={() => setActiveTool('move_xy')}
              title="Herramienta para arrastrar y acomodar puntos en el plano X-Y"
              className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-colors text-[11px] ${
                activeTool === 'move_xy'
                  ? 'bg-sky-500 text-slate-950 border-white font-bold shadow'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Move className="w-3.5 h-3.5 shrink-0" />
              <span>Mover</span>
            </button>

            <button
              onClick={() => setActiveTool('move_z')}
              title="Herramienta para estirar o hundir el volumen Z arrastrando con el mouse"
              className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-colors text-[11px] ${
                activeTool === 'move_z'
                  ? 'bg-indigo-400 text-slate-950 border-white font-bold shadow'
                  : 'bg-slate-900 border-indigo-500/40 text-indigo-300 hover:bg-slate-800'
              }`}
            >
              <span className="text-sm leading-none shrink-0">🏔️</span>
              <span>Volumen Z</span>
            </button>

            <button
              onClick={() => {
                setActiveMenuArea('area_tejido_costura');
                setActiveTool('sew_layers');
              }}
              title="Herramienta para atraer y coser los bordes de 2 piezas hacia el centro clic a clic"
              className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-colors text-[11px] ${
                activeTool === 'sew_layers'
                  ? 'bg-rose-500 text-white border-white font-bold shadow'
                  : 'bg-slate-900 border-rose-500/40 text-rose-300 hover:bg-slate-800'
              }`}
            >
              <span className="text-sm leading-none shrink-0">🧵</span>
              <span>Coser</span>
            </button>

            <button
              onClick={() => {
                setIsPlayingSlowMo(false);
                setActiveTool('synaptic_pen');
              }}
              className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-colors text-[11px] ${
                activeTool === 'synaptic_pen'
                  ? 'bg-cyan-400 text-slate-950 border-white font-bold shadow'
                  : 'bg-cyan-950/70 border-cyan-400/60 text-cyan-200 hover:bg-cyan-900/80'
              }`}
              title="Herramienta para pintar puntos con color y profundidad Z directa"
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>Lápiz 3D</span>
            </button>

            <button
              onClick={() => {
                setIsPlayingSlowMo(false);
                setActiveTool('shape_stamp');
              }}
              className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-colors text-[11px] ${
                activeTool === 'shape_stamp'
                  ? 'bg-amber-400 text-slate-950 border-white font-bold shadow'
                  : 'bg-slate-900 border-amber-400/50 text-amber-200 hover:bg-slate-800'
              }`}
              title="Estampar flechas rectas, curvas, círculos y cuadrados 3D sobre la Grilla 3D"
            >
              <span>📐</span>
              <span>Formas 3D</span>
            </button>

            {/* HERRAMIENTAS CLÁSICAS AUTOEXPLICATIVAS (SOLO ICONO) */}
            <button
              onClick={() => setActiveTool('eyedropper_3d')}
              className={`p-2 rounded-lg border flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTool === 'eyedropper_3d'
                  ? 'bg-amber-300 text-slate-950 border-white font-bold shadow'
                  : 'bg-slate-900 border-amber-400/50 text-amber-200 hover:bg-slate-800'
              }`}
              title="Herramienta para copiar el color y la profundidad Z de cualquier punto"
            >
              <Pipette className="w-4 h-4 shrink-0" />
              <span
                className="w-2 h-2 rounded-xs border border-white/60 inline-block shrink-0"
                style={{ backgroundColor: synapticSample.hex }}
              />
            </button>

            <button
              onClick={() => setActiveTool('erase')}
              title="Herramienta para borrar puntos del holograma"
              className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                activeTool === 'erase'
                  ? 'bg-rose-500 text-white border-white font-bold shadow'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Eraser className="w-4 h-4 shrink-0" />
            </button>

            <button
              onClick={() => setActiveTool('voxel_scale_up')}
              className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                activeTool === 'voxel_scale_up'
                  ? 'bg-purple-400 text-slate-950 border-white font-bold shadow'
                  : 'bg-slate-900 border-purple-500/40 text-purple-300 hover:bg-slate-800'
              }`}
              title="Herramienta para agrandar el grosor de los puntos que toques (+)"
            >
              <ZoomIn className="w-4 h-4 shrink-0" />
            </button>

            <button
              onClick={() => setActiveTool('voxel_scale_down')}
              className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                activeTool === 'voxel_scale_down'
                  ? 'bg-purple-400 text-slate-950 border-white font-bold shadow'
                  : 'bg-slate-900 border-purple-500/40 text-purple-300 hover:bg-slate-800'
              }`}
              title="Herramienta para afinar el grosor de los puntos que toques (-)"
            >
              <ZoomOut className="w-4 h-4 shrink-0" />
            </button>

            <button
              onClick={() => {
                const nextOpen = !isBgCutOptionsOpen;
                setIsBgCutOptionsOpen(nextOpen);
                if (nextOpen && !removeBg) setRemoveBg(true);
              }}
              title="Herramienta para recortar fondo (Opciones: Auto esquinas, fondo blanco, oscuro, tolerancia)"
              className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                isBgCutOptionsOpen || removeBg
                  ? 'bg-emerald-950 border-emerald-400 text-emerald-200 font-bold shadow-[0_0_8px_rgba(16,185,129,0.5)]'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800'
              }`}
            >
              <span className="text-sm leading-none shrink-0">✂️</span>
            </button>

            <button
              onClick={() => setInvertRelief(!invertRelief)}
              title="Herramienta para invertir qué tonos van al frente (+Z) y cuáles atrás (-Z)"
              className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                invertRelief
                  ? 'bg-amber-950 border-amber-400 text-amber-200 font-bold'
                  : 'bg-sky-950 border-sky-400 text-sky-200 font-bold'
              }`}
            >
              <span className="text-sm leading-none shrink-0">
                {invertRelief ? '🌓' : '☀️'}
              </span>
            </button>

            <button
              onClick={() =>
                setPixelStyle(
                  pixelStyle === 'polygonal_holo_mesh'
                    ? 'glsl_crisp_pixel'
                    : 'polygonal_holo_mesh'
                )
              }
              title="Herramienta para alternar entre malla continua o puntos puros"
              className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                pixelStyle === 'polygonal_holo_mesh'
                  ? 'bg-cyan-950 border-cyan-400 text-cyan-200 font-bold'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              <span className="text-sm leading-none shrink-0">
                {pixelStyle === 'polygonal_holo_mesh' ? '🔷' : '◼'}
              </span>
            </button>

            <div className="w-[1px] h-5 bg-slate-800 mx-0.5" />

            {/* ARTICULACIÓN DE ESQUELETO (ICONO + NOMBRE SIMPLE) */}
            <button
              onClick={() => {
                setExoEnabled(true);
                setExoVisibleSuit(true);
                setActiveTool('exo_add');
              }}
              className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-colors text-[11px] ${
                activeTool === 'exo_add'
                  ? 'bg-cyan-400 text-slate-950 border-white font-bold shadow'
                  : 'bg-slate-900 border-cyan-500/40 text-cyan-300 hover:bg-slate-800'
              }`}
              title="Herramienta para colocar un nodo de articulación sobre la pieza"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>+ Nodo</span>
            </button>

            <button
              onClick={() => {
                setExoEnabled(true);
                setExoVisibleSuit(true);
                setPendingConnectOriginId(null);
                setActiveTool('exo_connect');
              }}
              className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-colors text-[11px] ${
                activeTool === 'exo_connect'
                  ? 'bg-emerald-400 text-slate-950 border-white font-bold shadow'
                  : 'bg-slate-900 border-emerald-500/40 text-emerald-300 hover:bg-slate-800'
              }`}
              title="Herramienta para unir dos nodos con un hueso articulado"
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span>A→B</span>
            </button>

            <button
              onClick={() => {
                setExoEnabled(true);
                setActiveTool('exo_drag');
              }}
              className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-colors text-[11px] ${
                activeTool === 'exo_drag'
                  ? 'bg-amber-400 text-slate-950 border-white font-bold shadow'
                  : 'bg-slate-900 border-amber-500/40 text-amber-300 hover:bg-slate-800'
              }`}
              title="Herramienta para doblar y mover las articulaciones del holograma"
            >
              <GitBranch className="w-3.5 h-3.5 shrink-0" />
              <span>Articular</span>
            </button>

            <button
              onClick={() => setExoVisibleSuit(!exoVisibleSuit)}
              className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                !exoVisibleSuit
                  ? 'bg-emerald-500 text-slate-950 border-white font-bold shadow'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
              }`}
              title="Herramienta para mostrar u ocultar los huesos en pantalla"
            >
              {exoVisibleSuit ? (
                <EyeOff className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Eye className="w-4 h-4 shrink-0" />
              )}
            </button>
          </div>

          {/* ANIMACIÓN E HISTORIAL (DERECHA) */}
          <div className="flex flex-wrap items-center gap-1">
            <button
              onClick={() => {
                const next = !isMemoryEffectsPlaying;
                setIsMemoryEffectsPlaying(next);
                if (next && activeLayer && (!activeLayer.effectArchetype || activeLayer.effectArchetype === 'none')) {
                  updateActiveLayer({
                    effectArchetype: 'utero_heartbeat',
                    effectIntensity: 1.0,
                    effectSpeed: 1.0,
                  });
                }
              }}
              className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-colors text-[11px] ${
                isMemoryEffectsPlaying
                  ? 'bg-rose-950 border-rose-400 text-rose-200 font-bold shadow'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
              title="Herramienta para dar efecto de latido/bombeo volumétrico a la pieza"
            >
              <span className="text-sm leading-none shrink-0">💓</span>
              <span>Bombeo</span>
            </button>

            <button
              onClick={() => setIsPlayingCycle(!isPlayingCycle)}
              className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-colors text-[11px] ${
                isPlayingCycle
                  ? 'bg-sky-950 border-sky-400 text-sky-200 font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
              title="Herramienta para dar movimiento suave de flotación en Z"
            >
              <span className="text-sm leading-none shrink-0">🌊</span>
              <span>Ondeo</span>
            </button>

            {/* DESHACER, REHACER, RESTAURAR (ICONO SOLO) */}
            <button
              onClick={handleUndo}
              disabled={undoCount === 0}
              title={`Deshacer (${undoCount})`}
              className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                undoCount > 0
                  ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-amber-300'
                  : 'bg-slate-950 border-slate-900 text-slate-600 cursor-not-allowed'
              }`}
            >
              <Undo2 className="w-4 h-4 shrink-0" />
            </button>

            <button
              onClick={handleRedo}
              disabled={redoCount === 0}
              title={`Rehacer (${redoCount})`}
              className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                redoCount > 0
                  ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-emerald-300'
                  : 'bg-slate-950 border-slate-900 text-slate-600 cursor-not-allowed'
              }`}
            >
              <Redo2 className="w-4 h-4 shrink-0" />
            </button>

            <button
              onClick={handleResetActiveLayerPixels}
              title="Restaurar pieza a su forma original"
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>

        {/* SUB-BARRA DE OPCIONES DE CORTAR FONDO */}
        {isBgCutOptionsOpen && (
          <div className="pt-1.5 border-t border-emerald-500/40 bg-emerald-950/20 rounded-lg px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] text-emerald-300 font-bold flex items-center gap-1">
                <span>✂️ Cortar Fondo:</span>
              </span>

              {/* Modos de Recorte */}
              <div className="flex items-center gap-1 bg-slate-900 px-1 py-0.5 rounded border border-emerald-500/40">
                {(
                  [
                    { id: 'auto_corners', label: 'Auto Esquinas' },
                    { id: 'white_bg', label: 'Fondo Blanco' },
                    { id: 'dark_bg', label: 'Fondo Oscuro' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setBgRemoveMode(m.id);
                      setRemoveBg(true);
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                      bgRemoveMode === m.id
                        ? 'bg-emerald-400 text-slate-950 border border-white'
                        : 'bg-slate-950 border border-slate-800 text-slate-300 hover:text-emerald-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Slider de Tolerancia / Umbral */}
              <div className="flex items-center gap-1 bg-slate-900 px-2 py-0.5 rounded border border-slate-700">
                <span className="text-[10px] text-slate-400">Tolerancia:</span>
                <input
                  type="range"
                  min="4"
                  max="80"
                  step="2"
                  value={bgThreshold}
                  onChange={(e) => {
                    setBgThreshold(parseInt(e.target.value, 10));
                    setRemoveBg(true);
                  }}
                  className="w-16 accent-emerald-400 cursor-pointer"
                />
                <span className="text-emerald-300 font-bold text-[10px]">
                  {bgThreshold}%
                </span>
              </div>

              {/* Inversión de Relieve de Profundidad */}
              <button
                onClick={() => setInvertRelief(!invertRelief)}
                className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer flex items-center gap-1 ${
                  invertRelief
                    ? 'bg-amber-950 border-amber-400 text-amber-200'
                    : 'bg-sky-950 border-sky-400 text-sky-200'
                }`}
                title="Alternar si los tonos claros u oscuros se proyectan hacia el frente en Z"
              >
                <span>{invertRelief ? '🌓 Oscuro al Frente' : '☀️ Blanco al Frente'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setRemoveBg(true)}
                className={`px-2.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                  removeBg
                    ? 'bg-emerald-500 text-slate-950 border border-white'
                    : 'bg-slate-900 border border-emerald-500/50 text-emerald-300'
                }`}
              >
                {removeBg ? '✓ Recorte Activo' : 'Activar Recorte'}
              </button>
              <button
                onClick={() => setRemoveBg(false)}
                className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-400 text-[10px] cursor-pointer"
              >
                Restaurar Fondo
              </button>
            </div>
          </div>
        )}

        {/* SUB-BARRA CONTEXTUAL DE ESFERA 3D */}
        {(activeTool === 'sphere_selector' || sphereSelectorEnabled) && (
          <div className="pt-1.5 border-t border-cyan-500/50 bg-slate-900/95 rounded-lg px-2.5 py-2 flex flex-col gap-2 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => {
                    setSphereSelectorEnabled(true);
                    setActiveTool('sphere_selector');
                    setSphereSelectionMode('inside');
                  }}
                  className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer transition-all flex items-center gap-1 ${
                    sphereSelectionMode === 'inside'
                      ? 'bg-cyan-400 text-slate-950 border-white shadow'
                      : 'bg-slate-950 border-cyan-500/40 text-cyan-300 hover:bg-slate-800'
                  }`}
                  title="Herramienta para moldear solo lo que está dentro de la esfera"
                >
                  <span>🔵 Moldear Dentro</span>
                </button>

                <button
                  onClick={() => {
                    setSphereSelectorEnabled(true);
                    setActiveTool('sphere_selector');
                    setSphereSelectionMode('outside');
                  }}
                  className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer transition-all flex items-center gap-1 ${
                    sphereSelectionMode === 'outside'
                      ? 'bg-emerald-400 text-slate-950 border-white shadow'
                      : 'bg-slate-950 border-emerald-500/40 text-emerald-300 hover:bg-slate-800'
                  }`}
                  title="Herramienta para proteger el interior de la esfera y moldear solo lo de afuera"
                >
                  <span>🛡️ Proteger Interior (Moldear Fuera)</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <button
                  onClick={() => setSphereDragBehavior('move_sphere')}
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                    sphereDragBehavior === 'move_sphere'
                      ? 'bg-sky-400 text-slate-950 border-white shadow'
                      : 'bg-slate-950 border-sky-500/40 text-sky-300 hover:bg-slate-800'
                  }`}
                >
                  ✋ 1. Ubicar Esfera
                </button>
                <button
                  onClick={() => setSphereDragBehavior('elastic_stretch')}
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                    sphereDragBehavior === 'elastic_stretch'
                      ? 'bg-amber-400 text-slate-950 border-white shadow'
                      : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  ✨ 2. Estirar Elástico
                </button>
                <button
                  onClick={() => setSphereDragBehavior('block_move')}
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                    sphereDragBehavior === 'block_move'
                      ? 'bg-amber-400 text-slate-950 border-white shadow'
                      : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  📐 Mover Bloque
                </button>
                <button
                  onClick={() => setSphereDragBehavior('depth_z')}
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                    sphereDragBehavior === 'depth_z'
                      ? 'bg-amber-400 text-slate-950 border-white shadow'
                      : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  🏔️ Volumen Z
                </button>
                <button
                  onClick={() => {
                    setSphereSelectorEnabled(false);
                    if (activeTool === 'sphere_selector') setActiveTool('orbit');
                  }}
                  className="px-2 py-0.5 rounded bg-slate-950 hover:bg-rose-950 border border-slate-700 text-rose-300 text-[10px] cursor-pointer ml-1"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80 text-[10px]">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="flex items-center gap-1.5 text-cyan-200 font-bold">
                  <span>Radio: {sphereRadius.toFixed(2)}</span>
                  <input
                    type="range"
                    min="0.12"
                    max="2.20"
                    step="0.02"
                    value={sphereRadius}
                    onChange={(e) => setSphereRadius(parseFloat(e.target.value))}
                    className="w-24 accent-cyan-400 cursor-pointer"
                  />
                </label>

                <label className="flex items-center gap-1 text-slate-300">
                  <span>X: {sphereCenter.x.toFixed(2)}</span>
                  <input
                    type="range"
                    min="-1.50"
                    max="1.50"
                    step="0.02"
                    value={sphereCenter.x}
                    onChange={(e) =>
                      setSphereCenter((prev) => ({ ...prev, x: parseFloat(e.target.value) }))
                    }
                    className="w-16 accent-sky-400 cursor-pointer"
                  />
                </label>

                <label className="flex items-center gap-1 text-slate-300">
                  <span>Y: {sphereCenter.y.toFixed(2)}</span>
                  <input
                    type="range"
                    min="-1.50"
                    max="1.50"
                    step="0.02"
                    value={sphereCenter.y}
                    onChange={(e) =>
                      setSphereCenter((prev) => ({ ...prev, y: parseFloat(e.target.value) }))
                    }
                    className="w-16 accent-sky-400 cursor-pointer"
                  />
                </label>

                <label className="flex items-center gap-1 text-slate-300">
                  <span>Z: {sphereCenter.z.toFixed(2)}</span>
                  <input
                    type="range"
                    min="-1.20"
                    max="1.20"
                    step="0.02"
                    value={sphereCenter.z}
                    onChange={(e) =>
                      setSphereCenter((prev) => ({ ...prev, z: parseFloat(e.target.value) }))
                    }
                    className="w-16 accent-sky-400 cursor-pointer"
                  />
                </label>

                <button
                  onClick={() => handleCutOrCopySphereSelectionToNewLayer('cut')}
                  className="px-2.5 py-0.5 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold border border-white cursor-pointer flex items-center gap-1"
                  title="Herramienta para cortar la zona esférica y convertirla en una nueva pieza LEGO independiente"
                >
                  <span>✂️ Cortar a Nueva Pieza</span>
                </button>

                <button
                  onClick={() => handleCutOrCopySphereSelectionToNewLayer('copy')}
                  className="px-2 py-0.5 rounded bg-indigo-950 hover:bg-indigo-900 border border-indigo-400 text-indigo-200 font-bold cursor-pointer flex items-center gap-1"
                  title="Herramienta para duplicar la zona esférica en una nueva pieza"
                >
                  <span>📋 Copiar a Nueva Pieza</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUB-BARRA CONTEXTUAL DE TRAZO, FLECHAS/FORMAS 3D, COLOR, PROFUNDIDAD Z Y BORRADOR */}
        {(activeTool === 'synaptic_pen' ||
          activeTool === 'shape_stamp' ||
          activeTool === 'eyedropper_3d' ||
          activeTool === 'erase' ||
          activeTool === 'restore' ||
          activeTool === 'move_xy' ||
          activeTool === 'move_z' ||
          activeTool === 'voxel_scale_up' ||
          activeTool === 'voxel_scale_down') && (
          <div className="pt-1.5 border-t border-cyan-500/40 bg-cyan-950/25 rounded-lg px-2.5 py-1.5 flex flex-col gap-2 text-[11px]">
            {/* LÍNEA 0 (ACTIVA CON FORMAS 3D / LÁPIZ): FLECHAS RECTAS, CURVAS, CÍRCULOS Y CUADRADOS EXPLICATIVOS 3D */}
            {(activeTool === 'shape_stamp' || activeTool === 'synaptic_pen') && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-amber-500/30 bg-amber-950/20 rounded-md px-2 py-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-black text-amber-300 uppercase">
                    📐 Flechas y Formas 3D:
                  </span>
                  {(
                    [
                      { id: 'arrow_straight', label: '➡️ Flecha Recta' },
                      { id: 'arrow_curved', label: '↪️ Flecha Curva' },
                      { id: 'circle', label: '⭕ Círculo' },
                      { id: 'square', label: '⬜ Cuadrado' },
                    ] as const
                  ).map((sh) => (
                    <button
                      key={sh.id}
                      onClick={() => {
                        setShapeStampKind(sh.id);
                        setActiveTool('shape_stamp');
                      }}
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer transition-colors ${
                        activeTool === 'shape_stamp' && shapeStampKind === sh.id
                          ? 'bg-amber-400 text-slate-950 border-white font-black shadow'
                          : 'bg-slate-900 border-amber-500/40 text-amber-200 hover:bg-slate-800'
                      }`}
                    >
                      {sh.label}
                    </button>
                  ))}

                  <div className="flex items-center gap-1 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-700">
                    <span className="text-[9px] text-slate-400">Tamaño:</span>
                    <input
                      type="range"
                      min="0.16"
                      max="0.95"
                      step="0.02"
                      value={shapeStampSize}
                      onChange={(e) => setShapeStampSize(parseFloat(e.target.value))}
                      className="w-16 accent-amber-400 cursor-pointer"
                    />
                    <span className="text-[9px] text-amber-300 font-bold font-mono">
                      {shapeStampSize.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-700">
                    <span className="text-[9px] text-slate-400">Ángulo:</span>
                    <input
                      type="range"
                      min="0"
                      max="345"
                      step="15"
                      value={shapeStampAngleDeg}
                      onChange={(e) => setShapeStampAngleDeg(parseInt(e.target.value, 10))}
                      className="w-16 accent-cyan-400 cursor-pointer"
                    />
                    <span className="text-[9px] text-cyan-300 font-bold font-mono w-8">
                      {shapeStampAngleDeg}°
                    </span>
                    <button
                      onClick={() =>
                        setShapeStampAngleDeg((prev) => (prev + 45) % 360)
                      }
                      className="px-1 py-0.5 rounded bg-slate-950 border border-slate-700 text-[9px] text-cyan-200 cursor-pointer"
                      title="Girar forma +45°"
                    >
                      +45°
                    </button>
                  </div>

                  {shapeStampKind === 'arrow_curved' && (
                    <button
                      onClick={() =>
                        setShapeStampCurveSign((prev) => (prev === 1 ? -1 : 1))
                      }
                      className="px-1.5 py-0.5 rounded bg-slate-900 border border-cyan-500/40 text-[9px] font-bold text-cyan-200 cursor-pointer"
                      title="Invertir sentido de la curva de la flecha"
                    >
                      {shapeStampCurveSign === 1 ? '⤴️ Curva Arriba' : '⤵️ Curva Abajo'}
                    </button>
                  )}

                  <div className="flex items-center gap-0.5 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-700">
                    <span className="text-[9px] text-slate-400 mr-0.5">Trazo:</span>
                    {[
                      { v: 0, l: 'Fino' },
                      { v: 1, l: 'Medio' },
                      { v: 2, l: 'Grueso' },
                    ].map((th) => (
                      <button
                        key={th.v}
                        onClick={() => setShapeStampThickness(th.v)}
                        className={`px-1 py-0.5 rounded text-[9px] cursor-pointer ${
                          shapeStampThickness === th.v
                            ? 'bg-amber-400 text-slate-950 font-black'
                            : 'text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {th.l}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setActiveTool('shape_stamp');
                      if (stampExplanatoryShape3DRef.current) {
                        stampExplanatoryShape3DRef.current(0, 0);
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-400 to-cyan-400 hover:from-amber-300 hover:to-cyan-300 text-slate-950 font-black text-[10px] cursor-pointer shadow"
                    title="Estampa la flecha o forma seleccionada en el centro actual de la Grilla 3D (o haz clic directo en cualquier punto de la grilla)"
                  >
                    ✨ Estampar al Centro (o Clic en Grilla)
                  </button>
                </div>
              </div>
            )}
            {/* LÍNEA 1: PALETA DE COLORES NEÓN, MUESTREADOR, PROFUNDIDAD Z Y GROSOR */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {/* Selector nativo + Código Hex */}
                <label
                  className="flex items-center gap-1 bg-slate-900 px-2 py-0.5 rounded border border-slate-700 cursor-pointer"
                  title="Color personalizado del Lápiz 3D"
                >
                  <input
                    type="color"
                    value={synapticSample.hex}
                    onChange={(e) => {
                      const hex = e.target.value;
                      const r = parseInt(hex.slice(1, 3), 16) || 34;
                      const g = parseInt(hex.slice(3, 5), 16) || 211;
                      const b = parseInt(hex.slice(5, 7), 16) || 238;
                      const updated = { ...synapticSample, r, g, b, hex };
                      synapticSampleRef.current = updated;
                      setSynapticSample(updated);
                    }}
                    className="w-4 h-4 rounded cursor-pointer bg-transparent border-0"
                  />
                  <span className="text-cyan-200 font-bold text-[10px]">
                    {synapticSample.hex.toUpperCase()}
                  </span>
                </label>

                {/* PALETA DE COLORES NEÓN HOLOGRÁFICA */}
                <div className="flex items-center gap-1 bg-slate-900/90 px-1.5 py-0.5 rounded border border-cyan-500/50">
                  <span className="text-[9px] text-cyan-300 font-bold shrink-0">Paleta Neón:</span>
                  <div className="flex items-center gap-1">
                    {SYNAPTIC_NEON_PALETTE.map((pal) => (
                      <button
                        key={pal.hex}
                        onClick={() => {
                          const updated = {
                            ...synapticSample,
                            r: pal.r,
                            g: pal.g,
                            b: pal.b,
                            hex: pal.hex,
                          };
                          synapticSampleRef.current = updated;
                          setSynapticSample(updated);
                        }}
                        className={`w-4 h-4 rounded-xs border transition-transform cursor-pointer shrink-0 ${
                          synapticSample.hex.toLowerCase() === pal.hex.toLowerCase()
                            ? 'scale-125 border-white shadow-[0_0_8px_rgba(34,211,238,0.9)] z-10 ring-1 ring-white'
                            : 'border-slate-700/80 hover:scale-110 opacity-85 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: pal.hex }}
                        title={`${pal.name} (${pal.hex})`}
                      />
                    ))}
                  </div>
                </div>

                <div
                  className="flex items-center gap-1 bg-slate-900 px-2 py-0.5 rounded border border-slate-700"
                  title="Profundidad Z de pintura"
                >
                  <span className="text-[10px] text-slate-400">Profundidad Z:</span>
                  <input
                    type="range"
                    min="-0.60"
                    max="0.60"
                    step="0.02"
                    value={synapticSample.z}
                    onChange={(e) => {
                      const z = parseFloat(e.target.value);
                      const updated = { ...synapticSample, z };
                      synapticSampleRef.current = updated;
                      setSynapticSample(updated);
                    }}
                    className="w-16 accent-cyan-400 cursor-pointer"
                  />
                  <span className="text-amber-300 font-bold text-[10px]">
                    {synapticSample.z.toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center gap-1 bg-slate-900 px-1.5 py-0.5 rounded border border-cyan-500/40">
                  <span className="text-[9px] text-cyan-300 font-bold">Grosor Lápiz:</span>
                  {[1, 2, 3, 4].map((cells) => (
                    <button
                      key={cells}
                      onClick={() => {
                        setActiveTool('synaptic_pen');
                        setSynapticTipCells(cells);
                      }}
                      className={`px-1.5 py-0.5 rounded border text-[10px] cursor-pointer ${
                        activeTool === 'synaptic_pen' && synapticTipCells === cells
                          ? 'bg-cyan-500 text-slate-950 border-white font-bold'
                          : 'bg-slate-950 border-slate-700 text-slate-300'
                      }`}
                    >
                      {cells}×
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 bg-slate-900 px-2 py-0.5 rounded border border-rose-500/50">
                  <span className="text-[9px] text-rose-300 font-bold">Radio Goma:</span>
                  <input
                    type="range"
                    min="0.04"
                    max="0.65"
                    step="0.02"
                    value={brushRadius}
                    onChange={(e) => {
                      const r = parseFloat(e.target.value);
                      setBrushRadius(r);
                      setEraserTipCells(Math.max(1, Math.min(8, Math.round(r * 12))));
                    }}
                    className="w-16 accent-rose-400 cursor-pointer"
                  />
                  <span className="text-[10px] text-rose-200 font-bold">
                    {brushRadius.toFixed(2)}
                  </span>
                  <button
                    onClick={() => setActiveTool('restore')}
                    className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                      activeTool === 'restore'
                        ? 'bg-emerald-400 text-slate-950 border-white'
                        : 'bg-slate-950 border-emerald-500/40 text-emerald-300'
                    }`}
                  >
                    Restaurar
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1 bg-slate-900 px-2 py-0.5 rounded border border-amber-500/50">
                <span className="text-[9px] text-amber-300 font-bold">Cara:</span>
                <button
                  onClick={() => handleSwitchDrawPerspective('front_F')}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                    drawPerspectiveFace === 'front_F'
                      ? 'bg-amber-400 text-slate-950 border border-white'
                      : 'bg-slate-950 text-slate-300 border border-slate-700'
                  }`}
                >
                  🎯 Frente
                </button>
                <button
                  onClick={() => handleSwitchDrawPerspective('back_B')}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                    drawPerspectiveFace === 'back_B'
                      ? 'bg-amber-400 text-slate-950 border border-white'
                      : 'bg-slate-950 text-slate-300 border border-slate-700'
                  }`}
                >
                  🔄 Espalda
                </button>
              </div>
            </div>

            {/* LÍNEA 2: BARRITA DE POSICIÓN (X, Y, Z) Y GIRO / ROTACIÓN (GIRO X°, GIRO Y°, GIRO Z°) DE LA GRILLA 3D (COMO EN CAPAS, SIN ALT+CLICK) */}
            <div className="pt-1 border-t border-cyan-500/20 flex flex-col gap-1.5 text-[10px]">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setDrawingWallEnabled(!drawingWallEnabled)}
                    className={`px-2 py-0.5 rounded border font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      drawingWallEnabled
                        ? 'bg-cyan-500 text-slate-950 border-white shadow-[0_0_8px_rgba(6,182,212,0.5)]'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span>🧱 Grilla 3D: {drawingWallEnabled ? 'ACTIVA' : 'OFF'}</span>
                  </button>

                  {drawingWallEnabled && (
                    <>
                      {/* Orientación Rápida del Plano */}
                      <div className="flex items-center gap-1 bg-slate-900 px-1.5 py-0.5 rounded border border-cyan-500/40">
                        <span className="text-[9px] text-cyan-300 font-bold">Plano:</span>
                        {(
                          [
                            { id: 'frontal_xy', label: 'Frontal (X-Y)', p: 0, y: 0, r: 0 },
                            { id: 'horizontal_xz', label: 'Horizontal (X-Z)', p: 90, y: 0, r: 0 },
                            { id: 'lateral_yz', label: 'Lateral (Y-Z)', p: 0, y: 90, r: 0 },
                            { id: 'diagonal_rot', label: 'Diagonal 45°', p: 0, y: 45, r: 0 },
                          ] as const
                        ).map((or) => (
                          <button
                            key={or.id}
                            onClick={() => {
                              setDrawingWallOrientation(or.id);
                              setDrawingWallPitchDeg(or.p);
                              setDrawingWallRotationDeg(or.y);
                              setDrawingWallRollDeg(or.r);
                            }}
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-bold cursor-pointer transition-colors ${
                              drawingWallOrientation === or.id
                                ? 'bg-cyan-400 text-slate-950 border-white'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-cyan-200'
                            }`}
                          >
                            {or.label}
                          </button>
                        ))}
                      </div>

                      {/* Cantidad de Píxeles / Vóxeles de la Grilla */}
                      <div className="flex items-center gap-1 bg-slate-900 px-1.5 py-0.5 rounded border border-cyan-500/40">
                        <span className="text-[9px] text-cyan-300 font-bold">Resolución:</span>
                        {[16, 32, 48, 64].map((n) => (
                          <button
                            key={n}
                            onClick={() => setDrawingWallGridSize(n)}
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-bold cursor-pointer ${
                              drawingWallGridSize === n
                                ? 'bg-amber-400 text-slate-950 border-white shadow'
                                : 'bg-slate-950 border-slate-800 text-slate-300'
                            }`}
                          >
                            {n}×{n}
                          </button>
                        ))}
                      </div>

                      <button
                        onClick={() => {
                          setDrawingWallPosX(0);
                          setDrawingWallPosY(0);
                          setDrawingWallOffset(0);
                        }}
                        className="px-1.5 py-0.5 rounded border border-cyan-500/40 bg-slate-900 hover:bg-slate-800 text-cyan-300 text-[9px] font-bold cursor-pointer"
                        title="Reiniciar Posición (X, Y, Z) de la grilla a (0, 0, 0)"
                      >
                        📍 Pos (0,0,0)
                      </button>

                      <button
                        onClick={() => {
                          setDrawingWallRotationDeg(0);
                          setDrawingWallPitchDeg(0);
                          setDrawingWallRollDeg(0);
                          setDrawingWallOrientation('frontal_xy');
                        }}
                        className="px-1.5 py-0.5 rounded border border-amber-500/40 bg-slate-900 hover:bg-slate-800 text-amber-300 text-[9px] font-bold cursor-pointer"
                        title="Reiniciar Giro / Rotación (X°, Y°, Z°) de la grilla a (0°, 0°, 0°)"
                      >
                        🔄 Giro (0°,0°,0°)
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* BARRITA DE POSICIÓN (X, Y, Z) Y GIRO / ROTACIÓN (GIRO X°, GIRO Y°, GIRO Z°) ESTILO CAPAS */}
              {drawingWallEnabled && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 pt-1 border-t border-slate-800/80">
                  {/* BLOQUE 1: POSICIÓN GRILLA 3D (Pos X, Pos Y, Profundidad Z) */}
                  <div className="p-1.5 rounded-lg bg-slate-900/90 border border-cyan-500/40">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <div className="flex justify-between text-[9px] text-slate-300 mb-0.5">
                          <span>Pos X</span>
                          <span className="text-cyan-300 font-mono">
                            {drawingWallPosX.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5 mb-0.5">
                          <button
                            onClick={() =>
                              setDrawingWallPosX(
                                Number(
                                  Math.max(-1.2, drawingWallPosX - 0.05).toFixed(2)
                                )
                              )
                            }
                            className="flex-1 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[9px] text-slate-300 cursor-pointer"
                          >
                            -0.05
                          </button>
                          <button
                            onClick={() =>
                              setDrawingWallPosX(
                                Number(
                                  Math.min(1.2, drawingWallPosX + 0.05).toFixed(2)
                                )
                              )
                            }
                            className="flex-1 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[9px] text-slate-300 cursor-pointer"
                          >
                            +0.05
                          </button>
                        </div>
                        <input
                          type="range"
                          min="-1.20"
                          max="1.20"
                          step="0.02"
                          value={drawingWallPosX}
                          onChange={(e) =>
                            setDrawingWallPosX(parseFloat(e.target.value))
                          }
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[9px] text-slate-300 mb-0.5">
                          <span>Pos Y</span>
                          <span className="text-cyan-300 font-mono">
                            {drawingWallPosY.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5 mb-0.5">
                          <button
                            onClick={() =>
                              setDrawingWallPosY(
                                Number(
                                  Math.max(-1.2, drawingWallPosY - 0.05).toFixed(2)
                                )
                              )
                            }
                            className="flex-1 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[9px] text-slate-300 cursor-pointer"
                          >
                            -0.05
                          </button>
                          <button
                            onClick={() =>
                              setDrawingWallPosY(
                                Number(
                                  Math.min(1.2, drawingWallPosY + 0.05).toFixed(2)
                                )
                              )
                            }
                            className="flex-1 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[9px] text-slate-300 cursor-pointer"
                          >
                            +0.05
                          </button>
                        </div>
                        <input
                          type="range"
                          min="-1.20"
                          max="1.20"
                          step="0.02"
                          value={drawingWallPosY}
                          onChange={(e) =>
                            setDrawingWallPosY(parseFloat(e.target.value))
                          }
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[9px] text-cyan-200 font-bold mb-0.5">
                          <span>Pos Z (Prof.)</span>
                          <span className="text-cyan-300 font-mono">
                            {drawingWallOffset.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5 mb-0.5">
                          <button
                            onClick={() => {
                              const val = Number(
                                Math.max(-1.2, drawingWallOffset - 0.05).toFixed(2)
                              );
                              setDrawingWallOffset(val);
                              const updated = { ...synapticSample, z: val };
                              synapticSampleRef.current = updated;
                              setSynapticSample(updated);
                            }}
                            className="flex-1 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[9px] text-cyan-200 cursor-pointer"
                          >
                            -0.05
                          </button>
                          <button
                            onClick={() => {
                              const val = Number(
                                Math.min(1.2, drawingWallOffset + 0.05).toFixed(2)
                              );
                              setDrawingWallOffset(val);
                              const updated = { ...synapticSample, z: val };
                              synapticSampleRef.current = updated;
                              setSynapticSample(updated);
                            }}
                            className="flex-1 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[9px] text-cyan-200 cursor-pointer"
                          >
                            +0.05
                          </button>
                        </div>
                        <input
                          type="range"
                          min="-1.20"
                          max="1.20"
                          step="0.02"
                          value={drawingWallOffset}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setDrawingWallOffset(val);
                            const updated = { ...synapticSample, z: val };
                            synapticSampleRef.current = updated;
                            setSynapticSample(updated);
                          }}
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* BLOQUE 2: GIRO / ROTACIÓN GRILLA 3D (Giro X°, Giro Y°, Giro Z°) */}
                  <div className="p-1.5 rounded-lg bg-slate-900/90 border border-amber-500/40">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <div className="flex justify-between text-[9px] text-slate-300 mb-0.5">
                          <span>Giro X</span>
                          <span className="text-amber-300 font-mono">
                            {drawingWallPitchDeg}°
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5 mb-0.5">
                          <button
                            onClick={() =>
                              setDrawingWallPitchDeg(
                                Math.max(-90, drawingWallPitchDeg - 15)
                              )
                            }
                            className="flex-1 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[9px] text-slate-300 cursor-pointer"
                          >
                            -15°
                          </button>
                          <button
                            onClick={() =>
                              setDrawingWallPitchDeg(
                                Math.min(90, drawingWallPitchDeg + 15)
                              )
                            }
                            className="flex-1 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[9px] text-slate-300 cursor-pointer"
                          >
                            +15°
                          </button>
                        </div>
                        <input
                          type="range"
                          min="-90"
                          max="90"
                          step="1"
                          value={drawingWallPitchDeg}
                          onChange={(e) =>
                            setDrawingWallPitchDeg(parseInt(e.target.value, 10))
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[9px] text-slate-300 mb-0.5">
                          <span>Giro Y</span>
                          <span className="text-amber-300 font-mono">
                            {drawingWallRotationDeg}°
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5 mb-0.5">
                          <button
                            onClick={() =>
                              setDrawingWallRotationDeg(
                                Math.max(-180, drawingWallRotationDeg - 90)
                              )
                            }
                            className="flex-1 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[9px] text-slate-300 cursor-pointer"
                          >
                            -90°
                          </button>
                          <button
                            onClick={() =>
                              setDrawingWallRotationDeg(
                                drawingWallRotationDeg === 180 ? 0 : 180
                              )
                            }
                            className="flex-1 py-0.5 rounded bg-amber-950/60 hover:bg-amber-900 border border-amber-500/40 text-[9px] text-amber-300 font-bold cursor-pointer"
                          >
                            180°
                          </button>
                          <button
                            onClick={() =>
                              setDrawingWallRotationDeg(
                                Math.min(180, drawingWallRotationDeg + 90)
                              )
                            }
                            className="flex-1 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[9px] text-slate-300 cursor-pointer"
                          >
                            +90°
                          </button>
                        </div>
                        <input
                          type="range"
                          min="-180"
                          max="180"
                          step="1"
                          value={drawingWallRotationDeg}
                          onChange={(e) =>
                            setDrawingWallRotationDeg(parseInt(e.target.value, 10))
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[9px] text-slate-300 mb-0.5">
                          <span>Giro Z</span>
                          <span className="text-amber-300 font-mono">
                            {drawingWallRollDeg}°
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5 mb-0.5">
                          <button
                            onClick={() =>
                              setDrawingWallRollDeg(
                                Math.max(-180, drawingWallRollDeg - 15)
                              )
                            }
                            className="flex-1 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[9px] text-slate-300 cursor-pointer"
                          >
                            -15°
                          </button>
                          <button
                            onClick={() =>
                              setDrawingWallRollDeg(
                                Math.min(180, drawingWallRollDeg + 15)
                              )
                            }
                            className="flex-1 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[9px] text-slate-300 cursor-pointer"
                          >
                            +15°
                          </button>
                        </div>
                        <input
                          type="range"
                          min="-180"
                          max="180"
                          step="1"
                          value={drawingWallRollDeg}
                          onChange={(e) =>
                            setDrawingWallRollDeg(parseInt(e.target.value, 10))
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUB-BARRA CONTEXTUAL DE CONEXIÓN A → B Y MODO POSICIONAR NEUTRO VS ANCLAR NODO */}
        {(activeTool === 'exo_add' ||
          activeTool === 'exo_connect' ||
          activeTool === 'exo_drag') && (
          <div className="pt-1 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Interruptor directo 1. Posicionar Neutro vs 2. Anclar (Mover Pieza) */}
              <button
                onClick={() => {
                  isBoneAnchoredModeRef.current = false;
                  setIsBoneAnchoredMode(false);
                  setActiveTool('exo_drag');
                  updateSelectedBone({ dx: 0, dy: 0, dz: 0, rotZDeg: 0 });
                }}
                className={`px-2 py-0.5 rounded border text-[10px] font-black cursor-pointer ${
                  !isBoneAnchoredMode
                    ? 'bg-amber-400 text-slate-950 border-white shadow'
                    : 'bg-slate-900 border-amber-500/40 text-amber-200'
                }`}
                title="Mover el nodo en X, Y, Z de forma neutral sin mover ni deformar la pieza"
              >
                📍 1. Posicionar Nodo (Neutro)
              </button>
              <button
                onClick={() => {
                  isBoneAnchoredModeRef.current = true;
                  setIsBoneAnchoredMode(true);
                  setActiveTool('exo_drag');
                }}
                className={`px-2 py-0.5 rounded border text-[10px] font-black cursor-pointer ${
                  isBoneAnchoredMode
                    ? 'bg-emerald-400 text-slate-950 border-white shadow'
                    : 'bg-slate-900 border-emerald-500/40 text-emerald-300'
                }`}
                title="Anclar el nodo en su posición actual para que al arrastrarlo mueva la pieza"
              >
                🔒 2. Anclar (Mover Pieza)
              </button>

              <span className="text-cyan-400 font-bold text-[10px] ml-1">Nodo A:</span>
              <select
                value={connectNodeAId}
                onChange={(e) => setConnectNodeAId(e.target.value)}
                className="px-1.5 py-0.5 rounded bg-slate-900 border border-cyan-500/50 text-cyan-200 text-[10px]"
              >
                {exoNodes.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <span className="text-slate-500 font-bold">→</span>
              <span className="text-amber-400 font-bold text-[10px]">Nodo B:</span>
              <select
                value={connectNodeBId}
                onChange={(e) => setConnectNodeBId(e.target.value)}
                className="px-1.5 py-0.5 rounded bg-slate-900 border border-amber-500/50 text-amber-200 text-[10px]"
              >
                {exoNodes.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>

              <button
                onClick={() =>
                  handleConnectSelectedNodesAB(connectNodeAId, connectNodeBId)
                }
                disabled={exoNodes.length < 2}
                title="Unir Nodo A con Nodo B"
                className="px-2 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center justify-center cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
              </button>

              {selectedBone && selectedBone.parentId && (
                <button
                  onClick={() => handleDisconnectBone(selectedBone.id)}
                  title="Desconectar nodo"
                  className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-rose-300 flex items-center justify-center cursor-pointer"
                >
                  <Unlink className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                onClick={handleClearAllBones}
                title="Limpiar todos los nodos"
                className="px-2 py-1 rounded bg-slate-900 hover:bg-rose-950 border border-slate-800 text-slate-300 hover:text-rose-200 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
      )}
        </>
      )}

      {statusToast && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-emerald-950/95 border border-emerald-500 text-emerald-200 px-4 py-1.5 rounded-xl text-xs font-mono flex items-center gap-2 shadow-2xl">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusToast}</span>
        </div>
      )}

        {/* MENÚ POP-UP DESPRENDIDO DENTRO DEL LIENZO 3D (FORMATO DE CÉLULAS: MÓVIL, REDIMENSIONABLE Y COMPATIBLE CON CELULARES) */}
        {isMenuDetached && (
          <div
            style={{
              left: `${menuCanvasPos.x}px`,
              top: `${menuCanvasPos.y}px`,
              width: `${menuPopupWidth}px`,
              maxWidth: 'calc(100% - 16px)',
              transform: `scale(${menuPopupScale})`,
              transformOrigin: 'top left',
            }}
            className="absolute z-40 bg-slate-950/95 backdrop-blur-md border-2 border-cyan-400/80 rounded-2xl shadow-[0_0_25px_rgba(34,211,238,0.3)] p-2 font-mono text-xs text-white space-y-2 select-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera de Arrastre (Touch + Mouse), Tamaño Pop-up (- / +) y Celdas */}
            <div
              onPointerDown={handleMenuDragStart}
              onPointerMove={handleMenuDragMove}
              onPointerUp={handleMenuDragEnd}
              style={{ touchAction: 'none' }}
              className={`flex flex-wrap items-center justify-between gap-1.5 border-b border-cyan-500/30 pb-1.5 px-1.5 rounded-t-xl bg-slate-900/90 ${
                isMenuPinned ? 'cursor-default' : 'cursor-move'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className="text-cyan-300 font-bold flex items-center gap-1 text-[11px]">
                  <span className="text-sm text-cyan-400">⠿</span>
                  <span>Pop-up</span>
                </span>
                <button
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    const next = !isMenuPinned;
                    setIsMenuPinned(next);
                    showToast(
                      next
                        ? '📌 Menú FIJADO con Pin en esta posición.'
                        : '📍 Pin liberado: arrastra el Pop-up libremente.'
                    );
                  }}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-0.5 cursor-pointer transition-colors ${
                    isMenuPinned
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-950 text-cyan-300 border border-cyan-500/50 hover:bg-slate-800'
                  }`}
                  title={
                    isMenuPinned
                      ? 'Fijado con Pin. Toca para desbloquear y mover.'
                      : 'Móvil. Toca para fijar con Pin.'
                  }
                >
                  {isMenuPinned ? '📌 Fijo' : '📍 Mover'}
                </button>
              </div>

              {/* Controles de Tamaño del Pop-up (Achicar / Agrandar) + Plegar + Re-acoplar */}
              <div
                className="flex items-center gap-1"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => {
                    setMenuPopupScale((s) => Number(Math.max(0.7, s - 0.1).toFixed(2)));
                    setMenuPopupWidth((w) => Math.max(240, w - 36));
                  }}
                  className="px-1.5 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-amber-500/50 text-amber-300 text-[10px] font-bold cursor-pointer"
                  title="Achicar tamaño del Pop-up (-)"
                >
                  🔍-
                </button>
                <span className="text-[10px] text-cyan-200 font-bold px-0.5">
                  {Math.round(menuPopupScale * 100)}%
                </span>
                <button
                  onClick={() => {
                    setMenuPopupScale((s) => Number(Math.min(1.25, s + 0.1).toFixed(2)));
                    setMenuPopupWidth((w) => Math.min(640, w + 36));
                  }}
                  className="px-1.5 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-emerald-500/50 text-emerald-300 text-[10px] font-bold cursor-pointer"
                  title="Agrandar tamaño del Pop-up (+)"
                >
                  🔍+
                </button>

                <button
                  onClick={() => setIsMenuCollapsed(!isMenuCollapsed)}
                  className="px-1.5 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[10px] font-bold cursor-pointer"
                  title={
                    isMenuCollapsed
                      ? 'Expandir menú Pop-up'
                      : 'Minimizar a célula compacta'
                  }
                >
                  {isMenuCollapsed ? '➕' : '➖'}
                </button>

                <button
                  onClick={() => {
                    setIsMenuDetached(false);
                    showToast('📌 Menú Re-acoplado en la parte superior.');
                  }}
                  className="px-1.5 py-0.5 rounded bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-200 text-[10px] font-bold cursor-pointer"
                  title="Volver a acoplar arriba fuera del lienzo"
                >
                  ↩ Acoplar
                </button>
              </div>
            </div>

            {/* Posición Rápida por Grilla de Células (Celdas 1..9) */}
            {!isMenuCollapsed && (
              <div className="flex items-center justify-between gap-1 px-1 py-0.5 bg-slate-900/70 rounded-lg border border-slate-800 text-[10px]">
                <span className="text-slate-400">Grilla Célula:</span>
                <div className="flex items-center gap-1">
                  {[
                    { cell: 1, label: '↖ C1' },
                    { cell: 2, label: '↑ C2' },
                    { cell: 3, label: '↗ C3' },
                    { cell: 5, label: '🎯 C5' },
                    { cell: 7, label: '↙ C7' },
                    { cell: 8, label: '↓ C8' },
                    { cell: 9, label: '↘ C9' },
                  ].map((g) => (
                    <button
                      key={g.cell}
                      onClick={() => handleSnapMenuToGridCell(g.cell)}
                      className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                        menuCellSlot === g.cell
                          ? 'bg-cyan-500 text-slate-950 border-white font-bold'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-cyan-500/50'
                      }`}
                      title={`Ubicar Pop-up en Celda ${g.cell} de la grilla 3×3`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Accesos rápidos de herramientas y menús desplegables */}
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              <button
                onClick={() => setActiveTool('orbit')}
                title="Orbitar Cámara (Click Derecho o Izquierdo)"
                className={`p-1.5 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                  activeTool === 'orbit'
                    ? 'bg-cyan-500 text-slate-950 border-white font-bold shadow'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <MousePointer className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                onClick={() => {
                  const next = !isPotterWheelRotating;
                  isPotterWheelRotatingRef.current = next;
                  setIsPotterWheelRotating(next);
                  showToast(
                    next
                      ? '🔄 Rotación Axial Norte-Sur ACTIVA (Espacio para pausar)'
                      : '🔄 Rotación Axial Norte-Sur PAUSADA.'
                  );
                }}
                title={
                  isPotterWheelRotating
                    ? 'Pausar Rotación Axial Norte-Sur (Espacio)'
                    : 'Activar Rotación Axial Norte-Sur (Espacio)'
                }
                className={`p-1.5 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                  isPotterWheelRotating
                    ? 'bg-amber-400 text-slate-950 border-white font-bold shadow'
                    : 'bg-slate-900 border-slate-800 text-amber-300 hover:bg-slate-800'
                }`}
              >
                <span className="text-sm">🔄</span>
              </button>

              <button
                onClick={() => {
                  const nextActive = activeTool !== 'sphere_selector';
                  setSphereSelectorEnabled(nextActive);
                  setActiveTool(nextActive ? 'sphere_selector' : 'orbit');
                }}
                title="Seleccionador Esférico 3D (Dentro / Fuera por arrastre)"
                className={`p-1.5 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                  activeTool === 'sphere_selector'
                    ? 'bg-cyan-400 text-slate-950 border-white font-bold shadow'
                    : 'bg-slate-900 border-slate-800 text-cyan-300 hover:bg-slate-800'
                }`}
              >
                <span className="text-sm">🌐</span>
              </button>

              <button
                onClick={() => {
                  setOrigamiMultiCrossEnabled(!origamiMultiCrossEnabled);
                }}
                title="Multi-Cruz Origami (2×2, 3×3, 4×4)"
                className={`p-1.5 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                  origamiMultiCrossEnabled
                    ? 'bg-indigo-600 text-white border-white font-bold shadow'
                    : 'bg-slate-900 border-slate-800 text-indigo-300 hover:bg-slate-800'
                }`}
              >
                <Grid className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                onClick={() => setActiveTool('synaptic_pen')}
                title="Lápiz Sináptico O(1)"
                className={`p-1.5 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                  activeTool === 'synaptic_pen'
                    ? 'bg-cyan-400 text-slate-950 border-white font-bold shadow'
                    : 'bg-slate-900 border-slate-800 text-cyan-300 hover:bg-slate-800'
                }`}
              >
                <Zap className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                onClick={() => setActiveTool('move_xy')}
                title="Mover Píxeles XY"
                className={`p-1.5 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                  activeTool === 'move_xy'
                    ? 'bg-amber-400 text-slate-950 border-white font-bold shadow'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Move className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                onClick={() => setActiveTool('erase')}
                title="Borrador de Píxeles"
                className={`p-1.5 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                  activeTool === 'erase'
                    ? 'bg-rose-500 text-white border-white font-bold shadow'
                    : 'bg-slate-900 border-slate-800 text-rose-300 hover:bg-slate-800'
                }`}
              >
                <Eraser className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                onClick={handleUndo}
                title="Deshacer (Ctrl+Z)"
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <Undo2 className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                onClick={handleRedo}
                title="Rehacer (Ctrl+Y)"
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <Redo2 className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                onClick={() => setIsLayersHudPinned(!isLayersHudPinned)}
                title="Alternar Panel Flotante de Capas"
                className={`p-1.5 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                  isLayersHudPinned
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'bg-slate-900 border-slate-800 text-cyan-300 hover:bg-slate-800'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
              </button>



              <button
                onClick={() => {
                  setSavePromptModalTab('save_snes');
                  setIsSavePromptModalOpen(true);
                }}
                title="Guardar Holograma (.SAV)"
                className="p-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center justify-center cursor-pointer transition-colors"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>

            {/* Fila secundaria si no está plegado: menús desplegables del estudio */}
            {!isMenuCollapsed && (
              <div className="pt-1.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-1 text-[11px]">
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    onClick={() => fileInputMainRef.current?.click()}
                    title="Subir Foto en Capa Activa"
                    className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-emerald-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Foto</span>
                  </button>
                  <button
                    onClick={() => fileInputNewLayerRef.current?.click()}
                    title="Añadir Foto en Nueva Capa"
                    className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>+ Capa</span>
                  </button>
                  <button
                    onClick={() => setPixelStyle(pixelStyle === 'cubic_micro_voxel' ? 'glsl_crisp_pixel' : 'cubic_micro_voxel')}
                    title={`Estilo Píxel actual: ${pixelStyle}`}
                    className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 flex items-center gap-1 cursor-pointer"
                  >
                    <span>{pixelStyle === 'cubic_micro_voxel' ? '🧊 Vóxeles' : '✨ Puntos'}</span>
                  </button>
                  <button
                    onClick={() => {
                      const nextRes = resolution === 192 ? 128 : resolution === 128 ? 96 : 192;
                      setResolution(nextRes);
                      showToast(`Resolución cambiada a ${nextRes}×${nextRes}.`);
                    }}
                    title="Cambiar Resolución por Capa"
                    className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sky-300 flex items-center gap-1 cursor-pointer"
                  >
                    <span>📐 {resolution}</span>
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={handleClearCanvasBlankSheet}
                    title="Limpiar Lienzo"
                    className="p-1 rounded bg-rose-950 hover:bg-rose-900 border border-rose-500/60 text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                  <button
                    onClick={handleSendToNpcFactory}
                    title="Pasar a Fábrica NPC"
                    className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-400 hover:text-slate-950 border border-amber-400/80 text-amber-200 cursor-pointer text-xs"
                  >
                    🤖
                  </button>
                  <button
                    onClick={resetCamera}
                    title="Centrar Cámara"
                    className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => {
                      setIsFullScreen(!isFullScreen);
                      setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
                    }}
                    title={isFullScreen ? 'Salir de Pantalla Completa' : 'Pantalla Completa'}
                    className="p-1 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold cursor-pointer"
                  >
                    {isFullScreen ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            )}

            {/* Esquina inferior derecha para redimensionar arrastrando (Touch / Mouse) */}
            <div
              onPointerDown={handleMenuResizeStart}
              onPointerMove={handleMenuResizeMove}
              onPointerUp={handleMenuResizeEnd}
              style={{ touchAction: 'none' }}
              title="Arrastra esta esquina para agrandar o achicar el Pop-up"
              className="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[9px] text-slate-400 cursor-nwse-resize"
            >
              <span>Ancho: {menuPopupWidth}px · Escala: {Math.round(menuPopupScale * 100)}%</span>
              <span className="px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 font-bold">
                ↘ Redimensionar
              </span>
            </div>
          </div>
        )}



        {/* HUD FLOTANTE DE CAPAS (CON PIN ACTIVABLE PARA MOVERLAS MIENTRAS TRABAJAS + CONTROLES DE GIRO Y POSICIÓN) */}
        {isLayersHudPinned && (
          <div
            className="absolute top-14 right-2.5 z-30 bg-slate-950/95 backdrop-blur-md border border-slate-700 rounded-xl p-3 shadow-2xl w-80 max-w-[90vw] text-xs font-mono text-white space-y-2.5 max-h-[82vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-bold text-cyan-300 uppercase flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" /> Capas & Transformación ({layers.length})
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setIsLayersHudCollapsed(!isLayersHudCollapsed)}
                  className="px-1.5 py-0.5 rounded text-[10px] bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
                  title={isLayersHudCollapsed ? 'Expandir controles de giro y posición' : 'Plegar controles de giro y posición'}
                >
                  {isLayersHudCollapsed ? '➕ Ver Controles' : '➖ Plegar'}
                </button>
                <button
                  onClick={() => setIsLayersHudPinned(false)}
                  className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer"
                  title="Cerrar panel flotante de capas"
                >
                  📌 Fijo
                </button>
              </div>
            </div>

            {/* Lista compacta de Capas */}
            <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
              {layers.map((layer) => {
                const isAct = layer.id === activeLayerId;
                return (
                  <div
                    key={layer.id}
                    className={`p-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-1.5 transition-colors ${
                      isAct
                        ? 'bg-cyan-950/80 border-cyan-400 text-white font-bold shadow'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-850'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 truncate flex-1">
                      <input
                        type="checkbox"
                        checked={layer.visible}
                        onChange={(e) => {
                          e.stopPropagation();
                          setLayers((prev) =>
                            prev.map((l) =>
                              l.id === layer.id ? { ...l, visible: e.target.checked } : l
                            )
                          );
                        }}
                        className="accent-cyan-400 cursor-pointer"
                        title={layer.visible ? 'Ocultar capa' : 'Mostrar capa'}
                      />
                      <button
                        onClick={() => {
                          setActiveLayerId(layer.id);
                          showToast(`Capa activa: ${layer.name}`);
                        }}
                        className="text-left truncate flex-1 cursor-pointer hover:text-cyan-300"
                        title={`Seleccionar ${layer.name}`}
                      >
                        {layer.name}
                      </button>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleCloneLayer(layer.id)}
                        title="Clonar Capa"
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                      >
                        📋
                      </button>
                      <button
                        onClick={() => handleInvertLayerDepth(layer.id)}
                        title="Invertir Profundidad Z (Cierre de Hemisferios)"
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 cursor-pointer"
                      >
                        🔄
                      </button>
                      {layers.length > 1 && (
                        <button
                          onClick={() => handleDeleteLayer(layer.id)}
                          title="Eliminar Capa"
                          className="p-1 rounded bg-slate-800 hover:bg-rose-950 text-rose-400 cursor-pointer"
                        >
                          🗑️
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-1">
              <button
                onClick={() => fileInputNewLayerRef.current?.click()}
                className="py-1 px-2 rounded bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>+ Nueva Capa</span>
              </button>
              <button
                onClick={() => {
                  setActiveMenuArea('area_tejido_costura');
                  setActiveTool('sew_layers');
                }}
                className="py-1 px-2 rounded bg-rose-950 hover:bg-rose-900 border border-rose-500/60 text-rose-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
                title="Abrir Herramienta de Tejido para coser 2 capas en 1 punto central"
              >
                <span>🧵 Coser 2 Capas</span>
              </button>
              <button
                onClick={() => handleMergeLayersSymbiotic('merge_down', true)}
                className="py-1 px-2 rounded bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/50 text-emerald-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
                title="Combinar hacia abajo uniendo 2 células sin perder sus movimientos individuales"
              >
                <span>🔗 Combinar Abajo</span>
              </button>
              <button
                onClick={() => handleMergeLayersSymbiotic('merge_visible', true)}
                className="py-1 px-2 rounded bg-purple-950 hover:bg-purple-900 border border-purple-500/50 text-purple-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
                title="Combinar capas visibles manteniendo el movimiento independiente de cada célula"
              >
                <span>🔗 Comb. Visibles</span>
              </button>
            </div>

            {/* CONTROLES DE GIRO Y POSICIÓN DE LA CAPA ACTIVA */}
            {activeLayer && !isLayersHudCollapsed && (
              <div className="pt-2 border-t border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-cyan-300 uppercase truncate max-w-[170px]" title={activeLayer.name}>
                    Pieza: {activeLayer.name}
                  </span>
                  <button
                    onClick={() =>
                      updateActiveLayer({
                        posX: 0,
                        posY: 0,
                        posZ: 0,
                        rotX: 0,
                        rotY: 0,
                        rotZ: 0,
                        scale: 1,
                      })
                    }
                    className="text-[9px] text-amber-300 hover:underline cursor-pointer"
                    title="Reiniciar posición a (0,0,0) y giros a 0°"
                  >
                    Centrar Todo
                  </button>
                </div>

                {/* SELECTOR RÁPIDO DE ESFERA DE RECUERDO INDEPENDIENTE Y SUB-CAPA POR CAPA */}
                <div className="p-2 rounded-lg bg-rose-950/35 border border-rose-500/40 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-rose-300 flex items-center gap-1">
                      <span>🔮</span> Efecto Independiente (96 B):
                    </span>
                    <button
                      onClick={() => setOpenDropdown('memory_orbs')}
                      className="text-[9px] text-amber-300 hover:underline cursor-pointer"
                    >
                      Abrir Esferas 🔮
                    </button>
                  </div>
                  <select
                    value={activeLayer.effectArchetype || 'none'}
                    onChange={(e) => {
                      const nextArch = e.target.value as MemoryEffectArchetype;
                      const match = BUILTIN_MEMORY_SPHERE_ORBS.find(
                        (o) => o.archetype === nextArch
                      );
                      updateActiveLayer({
                        effectArchetype: nextArch,
                        effectOrbId: match?.id || '',
                      });
                      if (nextArch !== 'none') {
                        setIsMemoryEffectsPlaying(true);
                      }
                    }}
                    className="w-full px-2 py-1 rounded bg-slate-950 border border-rose-500/40 text-rose-200 text-[10px]"
                  >
                    <option value="none">— Sin Efecto (Estático) —</option>
                    <option value="utero_heartbeat">
                      🤱 Latido Materno-Fetal (3/4)³ (27/64)
                    </option>
                    <option value="amniotic_breath">
                      🌊 Respiración Amniótica Campo 15 (9/16)
                    </option>
                    <option value="umbilical_domino">
                      🧬 Pulso Umbilical en Efecto Dominó
                    </option>
                    <option value="supernova_explosion">
                      💥 Explosión Radial & Reconstrucción O(1)
                    </option>
                    <option value="toroidal_vortex">
                      🌀 Vórtice Espiral Toroidal (Celda 9)
                    </option>
                    <option value="shockwave_ripple">
                      ⚡ Onda de Choque Concéntrica (÷7)
                    </option>
                    <option value="harmonic_levitation">
                      ✨ Levitación por Estratos de Luz (÷8)
                    </option>
                  </select>
                </div>

                {/* CONTROLES DE POSICIÓN (X, Y, Z) */}
                <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-300">
                    <span>📍 Posición (X, Y, Z)</span>
                    <button
                      onClick={() => updateActiveLayer({ posX: 0, posY: 0, posZ: 0 })}
                      className="text-[9px] text-cyan-400 hover:underline cursor-pointer"
                    >
                      (0, 0, 0)
                    </button>
                  </div>

                  {/* Pos X */}
                  <div className="space-y-0.5">
                    <div className="flex justify-between items-center text-[9px] text-slate-400">
                      <span>Pos X: <strong className="text-white">{activeLayer.posX.toFixed(2)}</strong></span>
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={() => updateActiveLayer({ posX: Number((activeLayer.posX - 0.05).toFixed(2)) })}
                          className="px-1 py-0.2 rounded bg-slate-800 text-slate-300 hover:text-white"
                        >
                          -0.05
                        </button>
                        <button
                          onClick={() => updateActiveLayer({ posX: Number((activeLayer.posX + 0.05).toFixed(2)) })}
                          className="px-1 py-0.2 rounded bg-slate-800 text-slate-300 hover:text-white"
                        >
                          +0.05
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min="-1.6"
                      max="1.6"
                      step="0.02"
                      value={activeLayer.posX}
                      onChange={(e) => updateActiveLayer({ posX: parseFloat(e.target.value) })}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>

                  {/* Pos Y */}
                  <div className="space-y-0.5">
                    <div className="flex justify-between items-center text-[9px] text-slate-400">
                      <span>Pos Y: <strong className="text-white">{activeLayer.posY.toFixed(2)}</strong></span>
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={() => updateActiveLayer({ posY: Number((activeLayer.posY - 0.05).toFixed(2)) })}
                          className="px-1 py-0.2 rounded bg-slate-800 text-slate-300 hover:text-white"
                        >
                          -0.05
                        </button>
                        <button
                          onClick={() => updateActiveLayer({ posY: Number((activeLayer.posY + 0.05).toFixed(2)) })}
                          className="px-1 py-0.2 rounded bg-slate-800 text-slate-300 hover:text-white"
                        >
                          +0.05
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min="-1.6"
                      max="1.6"
                      step="0.02"
                      value={activeLayer.posY}
                      onChange={(e) => updateActiveLayer({ posY: parseFloat(e.target.value) })}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>

                  {/* Pos Z */}
                  <div className="space-y-0.5">
                    <div className="flex justify-between items-center text-[9px] text-slate-400">
                      <span>Pos Z (Profundidad): <strong className="text-white">{activeLayer.posZ.toFixed(2)}</strong></span>
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={() => updateActiveLayer({ posZ: Number((activeLayer.posZ - 0.05).toFixed(2)) })}
                          className="px-1 py-0.2 rounded bg-slate-800 text-slate-300 hover:text-white"
                        >
                          -0.05
                        </button>
                        <button
                          onClick={() => updateActiveLayer({ posZ: Number((activeLayer.posZ + 0.05).toFixed(2)) })}
                          className="px-1 py-0.2 rounded bg-slate-800 text-slate-300 hover:text-white"
                        >
                          +0.05
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min="-1.6"
                      max="1.6"
                      step="0.02"
                      value={activeLayer.posZ}
                      onChange={(e) => updateActiveLayer({ posZ: parseFloat(e.target.value) })}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>
                </div>

                {/* CONTROLES DE GIRO / ROTACIÓN (X, Y, Z) */}
                <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold text-amber-300">
                    <span>🔄 Giro / Rotación (°)</span>
                    <button
                      onClick={() => updateActiveLayer({ rotX: 0, rotY: 0, rotZ: 0 })}
                      className="text-[9px] text-amber-400 hover:underline cursor-pointer"
                    >
                      (0°, 0°, 0°)
                    </button>
                  </div>

                  {/* Giro X */}
                  <div className="space-y-0.5">
                    <div className="flex justify-between items-center text-[9px] text-slate-400">
                      <span>Giro X (Inclinación Frontal): <strong className="text-amber-300">{activeLayer.rotX}°</strong></span>
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={() => updateActiveLayer({ rotX: (activeLayer.rotX - 15 + 360) % 360 > 180 ? ((activeLayer.rotX - 15 + 360) % 360) - 360 : (activeLayer.rotX - 15) })}
                          className="px-1 py-0.2 rounded bg-slate-800 text-amber-200"
                        >
                          -15°
                        </button>
                        <button
                          onClick={() => updateActiveLayer({ rotX: (activeLayer.rotX + 15) > 180 ? (activeLayer.rotX + 15) - 360 : activeLayer.rotX + 15 })}
                          className="px-1 py-0.2 rounded bg-slate-800 text-amber-200"
                        >
                          +15°
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      step="5"
                      value={activeLayer.rotX}
                      onChange={(e) => updateActiveLayer({ rotX: parseInt(e.target.value, 10) })}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  {/* Giro Y */}
                  <div className="space-y-0.5">
                    <div className="flex justify-between items-center text-[9px] text-slate-400">
                      <span>Giro Y (Pivote Hemisferio): <strong className="text-amber-300">{activeLayer.rotY}°</strong></span>
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={() => updateActiveLayer({ rotY: (activeLayer.rotY - 90 + 360) % 360 > 180 ? ((activeLayer.rotY - 90 + 360) % 360) - 360 : (activeLayer.rotY - 90) })}
                          className="px-1 py-0.2 rounded bg-slate-800 text-amber-200"
                        >
                          -90°
                        </button>
                        <button
                          onClick={() => updateActiveLayer({ rotY: 180 })}
                          className="px-1 py-0.2 rounded bg-slate-800 text-amber-200"
                          title="Voltear 180° para hemisferio posterior"
                        >
                          180°
                        </button>
                        <button
                          onClick={() => updateActiveLayer({ rotY: (activeLayer.rotY + 90) > 180 ? (activeLayer.rotY + 90) - 360 : activeLayer.rotY + 90 })}
                          className="px-1 py-0.2 rounded bg-slate-800 text-amber-200"
                        >
                          +90°
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      step="5"
                      value={activeLayer.rotY}
                      onChange={(e) => updateActiveLayer({ rotY: parseInt(e.target.value, 10) })}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  {/* Giro Z */}
                  <div className="space-y-0.5">
                    <div className="flex justify-between items-center text-[9px] text-slate-400">
                      <span>Giro Z (Inclinación en Plano): <strong className="text-amber-300">{activeLayer.rotZ}°</strong></span>
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={() => updateActiveLayer({ rotZ: (activeLayer.rotZ - 15 + 360) % 360 > 180 ? ((activeLayer.rotZ - 15 + 360) % 360) - 360 : (activeLayer.rotZ - 15) })}
                          className="px-1 py-0.2 rounded bg-slate-800 text-amber-200"
                        >
                          -15°
                        </button>
                        <button
                          onClick={() => updateActiveLayer({ rotZ: (activeLayer.rotZ + 15) > 180 ? (activeLayer.rotZ + 15) - 360 : activeLayer.rotZ + 15 })}
                          className="px-1 py-0.2 rounded bg-slate-800 text-amber-200"
                        >
                          +15°
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      step="5"
                      value={activeLayer.rotZ}
                      onChange={(e) => updateActiveLayer({ rotZ: parseInt(e.target.value, 10) })}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>
                </div>

                {/* ESCALA Y EXTRUSIÓN */}
                <div className="grid grid-cols-2 gap-2 p-2 rounded-lg bg-slate-900/90 border border-slate-800">
                  <div>
                    <div className="flex justify-between text-[9px] text-slate-400">
                      <span>Escala</span>
                      <span className="text-emerald-300">{activeLayer.scale.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.25"
                      max="2.5"
                      step="0.05"
                      value={activeLayer.scale}
                      onChange={(e) => updateActiveLayer({ scale: parseFloat(e.target.value) })}
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[9px] text-slate-400">
                      <span>Extrusión Relieve</span>
                      <span className="text-cyan-300">{activeLayer.extrusionMult.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="3.0"
                      step="0.1"
                      value={activeLayer.extrusionMult}
                      onChange={(e) => updateActiveLayer({ extrusionMult: parseFloat(e.target.value) })}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>
                </div>

                {/* BOTÓN RÁPIDO PARA CIERRE PERFECTO DE 2 HEMISFERIOS */}
                <button
                  onClick={() => handleInvertLayerDepth(activeLayer.id)}
                  className="w-full py-1.5 px-2 rounded-lg bg-amber-950/80 hover:bg-amber-900 border border-amber-500/60 text-amber-200 font-bold text-[10px] flex items-center justify-center gap-1.5 cursor-pointer shadow"
                  title="Invierte la profundidad Z de los píxeles para encajar dos hemisferios simétricos (cara/dorso, conchas, escarabajo)"
                >
                  <span>🔄 Invertir Profundidad Z (Cierre de Hemisferios)</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* HUD Esquina Superior Izquierda + Búfer Plano Motor 9B vs 64B + Comentario Flotante */}
        <div className="absolute top-2.5 left-2.5 max-w-[56vw] sm:max-w-[65vw] lg:max-w-none flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-300 z-20 pointer-events-none">
          <span className="px-2 py-1 rounded-lg bg-slate-950/90 border border-slate-800 text-emerald-400 font-bold flex flex-wrap items-center gap-1 sm:gap-1.5">
            <span>🟢 {activePixelCount.toLocaleString()} <span className="hidden sm:inline">pts</span></span>
            <span className="hidden sm:inline">· 🧱 {layers.length} {layers.length === 1 ? 'pieza' : 'piezas'}</span>
            <span className="text-cyan-300">
              · <span className="hidden sm:inline">Motor </span>9B<span className="hidden sm:inline"> ({flatMemoryStats.layoutMode === 'cap1_i16' ? 'Int16' : 'u8'})</span>:{' '}
              {flatMemoryStats.flatMB.toFixed(3)} MB<span className="hidden md:inline"> vs {flatMemoryStats.classicMB.toFixed(3)} MB (64B/vóxel)</span>
            </span>
            <span className="text-amber-300 hidden sm:inline">· {buildTimeMs.toFixed(2)} ms</span>
          </span>
          <span className="hidden md:flex px-2.5 py-1 rounded-lg bg-slate-950/95 border border-cyan-500/50 text-cyan-200 items-center gap-1.5 shadow-lg">
            <strong className="text-cyan-400">{currentToolFloatingInfo.name}:</strong>
            <span>{currentToolFloatingInfo.comment}</span>
          </span>
        </div>

        {/* HUD Esquina Superior Derecha: MENÚS DE DISEÑO (ON/OFF) + MODO PANTALLA COMPLETA + GIRO 360° + CENTRAR CÁMARA */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1 sm:gap-1.5 z-30">
          <button
            onClick={() => {
              const next = !isWorkMenuHidden;
              setIsWorkMenuHidden(next);
              showToast(
                next
                  ? '🎥 Menús Ocultos (Modo Pantalla Limpia / Grabación de Video).'
                  : '🎨 Menús de Diseño Visibles para Trabajar.'
              );
              setTimeout(() => window.dispatchEvent(new Event('resize')), 80);
            }}
            className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl font-mono text-[11px] sm:text-xs font-black flex items-center gap-1 sm:gap-1.5 shadow-2xl cursor-pointer transition-all border ${
              !isWorkMenuHidden
                ? 'bg-emerald-500 text-slate-950 border-white shadow-[0_0_18px_rgba(16,185,129,0.5)]'
                : 'bg-slate-950/90 hover:bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400 shadow-lg'
            }`}
            title="Alternar Menús de Diseño (Tecla Tab o M). Muestra u oculta herramientas para trabajar como una app de diseño en pantalla completa."
          >
            {!isWorkMenuHidden ? (
              <>
                <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-slate-950" />
                <span className="sm:hidden">Menús</span>
                <span className="hidden sm:inline">Menús Diseño (ON)</span>
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-amber-300" />
                <span className="sm:hidden">Menús</span>
                <span className="hidden sm:inline">Mostrar Menús (Tab)</span>
              </>
            )}
          </button>

          <button
            onClick={toggleFullscreen}
            className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl font-mono text-[11px] sm:text-xs font-black flex items-center gap-1 sm:gap-1.5 shadow-2xl cursor-pointer transition-all border ${
              isFullScreen
                ? 'bg-amber-400 text-slate-950 border-white shadow-[0_0_20px_rgba(251,191,36,0.7)]'
                : 'bg-cyan-950/90 hover:bg-cyan-900 text-cyan-200 border-cyan-400/80 hover:border-white shadow-[0_0_18px_rgba(6,182,212,0.4)]'
            }`}
            title={isFullScreen ? 'Salir de Pantalla Completa (ESC)' : 'Pantalla Completa (Lienzo Total para Grabar Videos)'}
          >
            {isFullScreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-slate-950" />
                <span className="hidden sm:inline">Salir Pantalla Completa</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-cyan-300" />
                <span className="hidden sm:inline">⛶ Pantalla Completa</span>
              </>
            )}
          </button>
          <button
            onClick={() => {
              const next = !autoRotate;
              setAutoRotate(next);
              showToast(next ? 'Rotación Orbital 360° ACTIVA.' : 'Rotación Orbital 360° DETENIDA.');
            }}
            className={`p-1.5 rounded-xl border flex items-center justify-center cursor-pointer transition-all ${
              autoRotate
                ? 'bg-amber-400 text-slate-950 border-white shadow'
                : 'bg-slate-950/90 text-slate-300 border-slate-700 hover:text-white hover:border-cyan-400'
            }`}
            title="Rotación Orbital Automática 360°"
          >
            <Sun className="w-4 h-4" />
          </button>
          <button
            onClick={resetCamera}
            className="p-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-all"
            title="Centrar Cámara 3D"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Barra Inferior Flotante de Control Directo (Debajo del lienzo en celular < lg; flotante abajo en PC lg:) */}
        {!isWorkMenuHidden && (
        <div
          className={`relative z-20 lg:absolute lg:bottom-2.5 lg:left-2.5 lg:right-2.5 lg:z-30 bg-slate-950/95 lg:bg-slate-950/90 backdrop-blur-md border-t border-slate-800/90 lg:border lg:rounded-xl px-2.5 py-2 lg:py-1.5 flex flex-wrap items-center justify-between gap-1.5 text-xs font-mono ${
            isFullScreen ? 'hidden lg:flex' : ''
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Botones de Fotogramas del Exoesqueleto + Duplicar Fotograma + Ediciones de Vóxeles */}
          <div className="flex flex-wrap items-center gap-1">
            {exoKeyframes.map((kf, idx) => (
              <div
                key={kf.id}
                className="inline-flex items-center rounded-lg bg-slate-900 border border-slate-700 overflow-hidden"
              >
                <button
                  onClick={() => handleApplyKeyframe(kf, idx)}
                  className="px-2 py-1 hover:bg-slate-800 text-slate-200 hover:text-amber-300 text-[11px] flex items-center gap-1 cursor-pointer"
                  title={`Aplicar ${kf.name} (Restaura Nodos + Deformaciones de Píxeles)`}
                >
                  <span className="text-amber-400 font-bold">#{idx + 1}</span>
                </button>
                <button
                  onClick={(e) => handleDuplicateKeyframe(kf.id, e)}
                  className="px-1.5 py-1 bg-slate-950 hover:bg-amber-500 text-amber-300 hover:text-slate-950 text-[10px] border-l border-slate-800 cursor-pointer transition"
                  title={`Duplicar Pose #${idx + 1} como respaldo seguro`}
                >
                  📋
                </button>
                <button
                  onClick={(e) => handleDeleteKeyframe(kf.id, e)}
                  className="px-1.5 py-1 bg-slate-950 hover:bg-rose-600 text-slate-400 hover:text-white text-[10px] border-l border-slate-800 cursor-pointer transition"
                  title={`Eliminar Pose ${idx + 1}`}
                >
                  ×
                </button>
              </div>
            ))}
            <button
              onClick={handleCaptureExoKeyframe}
              className="px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 justify-center cursor-pointer shadow"
              title="Capturar Nueva Pose / Fotograma (#) con Nodos + Deformaciones de Vóxeles"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Foto #{exoKeyframes.length + 1}</span>
            </button>
            <button
              onClick={() => handleDuplicateKeyframe()}
              className="px-2 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] flex items-center gap-1 justify-center cursor-pointer shadow"
              title="Duplicar último fotograma para no perder el avance si te equivocas al mover"
            >
              <span>📋 Duplicar</span>
            </button>
            <button
              onClick={handleBakePosePlasticLearning}
              className="p-1.5 rounded-lg bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-200 text-[11px] flex items-center justify-center cursor-pointer"
              title="Fijar Deformación Plástica en Malla Base"
            >
              <span>🧬</span>
            </button>
            {exoKeyframes.length > 1 && (
              <button
                onClick={handleResetKeyframesToSingleBase}
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950 border border-slate-800 text-rose-300 text-[11px] flex items-center justify-center cursor-pointer"
                title="Dejar solo Pose 1"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}
          </div>

          {/* ═══ BOTÓN CENTRAL DE PAUSA GENERAL + REPRODUCIR FOTOGRAMAS (ABAJO CENTRAL) ═══ */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleMasterPauseAll}
              className={`px-3 py-1 rounded-lg border font-extrabold text-[11px] flex items-center gap-1.5 cursor-pointer transition-all shadow-lg ${
                autoRotate ||
                isPotterWheelRotating ||
                isPlayingSlowMo ||
                isMemoryEffectsPlaying ||
                isPlayingCycle
                  ? 'bg-rose-500 hover:bg-rose-400 text-white border-white shadow-[0_0_14px_rgba(244,63,94,0.65)]'
                  : 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border-emerald-500/50'
              }`}
              title="PAUSA GENERAL: Detiene de inmediato todo giro (360° y Axial), palpitación, ondeo y reproducción de fotogramas"
            >
              <Pause className="w-3.5 h-3.5 shrink-0" />
              <span>
                {autoRotate ||
                isPotterWheelRotating ||
                isPlayingSlowMo ||
                isMemoryEffectsPlaying ||
                isPlayingCycle
                  ? 'PAUSA GENERAL'
                  : 'EN PAUSA (QUIETO)'}
              </span>
            </button>

            <button
              onClick={() => {
                if (exoKeyframes.length < 2) {
                  showToast('Captura al menos 2 fotogramas (con el botón + Foto #2) para interpolar el movimiento.');
                  return;
                }
                const next = !isPlayingSlowMo;
                if (next) {
                  isMemoryEffectsPlayingRef.current = false;
                  setIsMemoryEffectsPlaying(false);
                }
                setIsPlayingSlowMo(next);
              }}
              className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors ${
                isPlayingSlowMo
                  ? 'bg-amber-400 text-slate-950 border-white shadow'
                  : 'bg-cyan-950 hover:bg-cyan-900 border-cyan-500/60 text-cyan-200'
              }`}
              title="Reproducir u ocultar interpolación entre Fotogramas (#1, #2...) en 504 pasos"
            >
              {isPlayingSlowMo ? (
                <>
                  <Pause className="w-3.5 h-3.5 shrink-0" />
                  <span>Pausar Poses ({pulseStep504}/504)</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 shrink-0" />
                  <span>Reproducir Poses ({exoKeyframes.length})</span>
                </>
              )}
            </button>

            {(exoNodes.length > 0 || exoVisibleSuit || sphereSelectorEnabled) && (
              <>
                <button
                  onClick={handleToggleNodesAndSphereVisibility}
                  className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/50 text-cyan-200 font-bold text-[10px] cursor-pointer"
                  title="Ocultar o mostrar las guías de nodos y esfera en pantalla sin detener el movimiento"
                >
                  {exoVisibleSuit || sphereSelectorEnabled
                    ? '👁️ Ocultar Nodos'
                    : '👁️ Ver Nodos'}
                </button>
                <button
                  onClick={handleDeactivateAndClearNodes}
                  className="px-2 py-1 rounded-lg bg-rose-950 hover:bg-rose-800 border border-rose-500/70 text-rose-200 font-black text-[10px] cursor-pointer"
                  title="Desactivar y quitar todos los nodos y detener el respiro"
                >
                  🚫 Quitar Nodos
                </button>
              </>
            )}
          </div>

          {/* Deslizador Manual de los 504 Micro-Pasos + Botón Rápido Demo Bebé */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={handleLoadBabyBreathingKeyframeDemo}
              className="px-2 py-1 rounded-lg bg-rose-950/90 hover:bg-rose-900 border border-rose-400/60 text-rose-200 font-bold text-[10px] cursor-pointer"
              title="Activar Demo El Bebé con selección de píxeles y fotogramas de palpitar/respiro"
            >
              👶💓 Demo Bebé
            </button>
            <div
              className="flex items-center gap-1"
              title="Línea de Tiempo Slow-Motion (504 micro-pasos)"
            >
              <Film className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <input
                type="range"
                min="0"
                max="503"
                step="1"
                value={pulseStep504}
                onChange={(e) => {
                  const p = parseInt(e.target.value, 10);
                  setIsPlayingSlowMo(false);
                  setPulseStep504(p);
                  const totalKfs = exoKeyframes.length;
                  if (totalKfs >= 2) {
                    const normT = (p / 504) * totalKfs;
                    const idxA = Math.floor(normT) % totalKfs;
                    const idxB = (idxA + 1) % totalKfs;
                    const localAlpha = normT - Math.floor(normT);
                    const smoothAlpha =
                      localAlpha * localAlpha * (3.0 - 2.0 * localAlpha);
                    const kfA = exoKeyframes[idxA];
                    const kfB = exoKeyframes[idxB];
                    applyInterpolatedKeyframePair(kfA, kfB, smoothAlpha);
                  }
                }}
                className="w-24 accent-cyan-400 cursor-pointer"
              />
            </div>
          </div>
        </div>
        )}
      </div>

      {/* NOTA TÉCNICA PÚBLICA AL PIE DEL HOLOGRAMA (SIN REVELAR EL CÁLCULO INTERNO) */}
      <div className="mt-2 px-4 py-2.5 rounded-xl bg-slate-950/90 border border-cyan-500/30 text-center shadow-md">
        <p className="text-xs sm:text-sm text-cyan-200 font-semibold tracking-wide">
          Este holograma no es una fotografía: es información flotante generada por medio de una arquitectura matemática determinista donde el píxel y la información están ubicados exactamente en el mismo espacio.
        </p>
      </div>

      {/* MODAL CENTRAL DE GUARDADO (.SAV / PASSWORD SNES) Y FORMULARIOS DE PROMPT IA */}
      <SaveAndPromptStudioModal
        isOpen={isSavePromptModalOpen}
        initialTab={savePromptModalTab}
        onClose={() => setIsSavePromptModalOpen(false)}
        actorName={actorName}
        setActorName={setActorName}
        layers={layers}
        exoNodes={exoNodes}
        exoKeyframes={exoKeyframes}
        pixelEditsRef={pixelEditsRef}
        settings={{
          resolution,
          pixelStyle,
          pixelSize,
          pixelCrispness,
          colorMode,
          colorDepthBoost,
          invertRelief,
          removeBg,
          bgRemoveMode,
          bgThreshold,
          extrusionDepth,
          matrixWeights,
        }}
        onRestoreSavePayload={handleRestoreSavePayload}
        onApplyPointByPointModel={handleApplyPointByPointModel}
        onSetupFrontBackLayers={handleSetupFrontBackLayers}
      />
    </div>
  );
};


