/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * HOJA 02b: DIRECTIVA TÉCNICA Y MANUAL DE EJECUCIÓN (MOTOR LUCT)
 * ARQUITECTURA HOLOGRÁFICA, GOBERNANZA NODAL Y TITIRITERO VIRTUAL
 * + MANUAL ANEXO: FUNCIONES COGNITIVO-MOTRICES, SOMBRA FOCAL DOBLE Y CAMPO 15
 *
 * Incluye:
 * - HOLOGRAMA DE CÚMULOS DE PÍXELES (Cúmulo Fiel P = {p_1, ..., p_k}) con rotación
 *   y traslación solidaria en O(1) por segmento.
 * - ESTRUCTURA POR FUERA (Jaula Cartesiana Inmaterial + Pistones Telescópicos Tipo 1):
 *   La caja y los pistones son inmateriales; al caminar o caer no colisionan con
 *   la materia ni se rompen, manteniendo el soporte estructural y la invariancia de L.
 * - ESTRUCTURA POR DENTRO (Huesos Rígidos Tipo 2 de longitud L invariante +
 *   Cartílagos/Catenaria Tipo 3 flexibles en [L_min, L_max]).
 * - MOVIMIENTOS POR DEFECTO DESTACADOS:
 *   1. 🌟 Caída Hacia Atrás Curvándose (Arco Catenario Dorsal progresivo en -Z)
 *   2. 🌀 Arco Dorsal Extremo y Retorno por Pistones (Efecto Catenaria Elástica)
 *   3. 🚶 Caminata Continua Articulada (Rueda Cíclica 142857 + Péndulo 1..9..1)
 *   4. 💥 Empujón Lateral + Zancada de Auxilio Campo 15 (+0.40u)
 *   5. 🦾 Acción de Ataque / Paso de Caballo (2:1 -> 26.57°)
 */

import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Play,
  Pause,
  Folder,
  Sliders,
  Maximize2,
  Minimize2,
  ArrowLeft,
  ArrowRight,
  Compass,
  Activity,
  Layers,
  Power,
  Eye,
  EyeOff,
  RotateCcw,
  Undo2,
  Redo2,
  Upload,
  Save,
  FolderOpen,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  downloadLuctCoordinateFile,
  readLuctCoordinateFile,
} from '../utils/luctCoordinateFileStorage';
import {
  getPendingHologramToNpcTransfer,
  savePendingNpcToHologramReturn,
  type PendingHologramToNpcTransfer,
  NPC_FACTORY_PROGRAM_CELLS,
  evaluateNpcFactorySymbioticCells,
  type HologramProgramCellDescriptor,
  type SharedVramTierMB,
  type SharedVramPoolStats,
  configureSharedVramPoolMB,
  getSharedVramPoolStats,
  resetSharedVramPoolFrame,
  rentSharedVramFloat32,
} from '../kernel/luct_mother_cell_engine';
import {
  getStoredStageActors,
  saveStageActors,
  type StageActor,
} from '../kernel/stage_store';

// ============================================================================
// 1. TIPOS ESTRICTOS DE LA DIRECTIVA TÉCNICA LUCT
// ============================================================================

export type OctantId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface OctantInfo {
  id: OctantId;
  label: string;
  sign: string;
  anatomicalFunction: string;
  potential: number; // Potencial activo Φ [Base 10]
}

export type LinkType = 'tipo1_titiritero' | 'tipo2_hueso' | 'tipo3_cartilago';

export type JointValveType = 'rotador_360' | 'bisagra_unidireccional';

export type FormGroupCategory =
  | 'forma_centro'
  | 'forma_cabeza'
  | 'forma_torso'
  | 'forma_brazo_der'
  | 'forma_brazo_izq'
  | 'forma_piernas';

export type VerbMoleculeName =
  | 'CAMINAR'
  | 'EQUILIBRAR'
  | 'FLEXIONAR'
  | 'ABSORBER'
  | 'GOLPEAR'
  | 'RECONOCER';

export interface VoxelVolumeSpec {
  shape: 'box' | 'cylinder' | 'sphere';
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  offsetX?: number;
  offsetY?: number;
  offsetZ?: number;
  colorHex: string;
  secondaryColorHex?: string;
}

export interface FolderNodeItem {
  id: string;
  name: string;
  type: 'folder' | 'rule' | 'molecule';
  level: number;
  parentId: string | null;
  formGroup?: FormGroupCategory;
  jointValve?: JointValveType;
  verbMolecule?: VerbMoleculeName;
  inputPort?: string;
  internalKineticOp?: string;
  outputPort?: string;
  isActive: boolean;
  octant?: OctantId;
  // Coordenada base en reposo respecto al Ombligo Origin(0,0,0) [Base 10]
  node3dX: number;
  node3dY: number;
  node3dZ: number;
  // Enlace interno hacia su nodo padre (Tipo 2 Hueso Firme o Tipo 3 Catenaria Flexible)
  linkTypeToParent?: LinkType;
  fixedLengthL?: number;
  minLength?: number;
  maxLength?: number;
  // Si tiene Pistón Exterior Titiritero Tipo 1 anclado al marco externo
  hasExternalPiston?: boolean;
  pistonAnchorX?: number;
  pistonAnchorY?: number;
  pistonAnchorZ?: number;
  pistonPullFactor?: number; // 0.0 (reposo) a 1.0 (tracción máxima hacia el marco)
  // Si es Nodo de Sombra en el suelo (Bota Izquierda A / Bota Derecha B)
  isShadowNode?: 'A' | 'B' | null;
  // Especificación del Cúmulo Fiel de Píxeles Holográficos gobernado por este nodo
  voxelCluster?: VoxelVolumeSpec;
}

export type PresetModelId =
  | 'humanoide_3d'
  | 'megaman_v1'
  | 'lobo_4patas'
  | 'mano_fractal'
  | 'foto_custom';

export type LabTestProtocol =
  | 'reposo'
  | 'caida_y_levantamiento_armonico'
  | 'caida_atras_curvandose'
  | 'arco_matrix_retorno'
  | 'prueba1_caminata'
  | 'prueba2_empujon_lateral'
  | 'prueba4_accion_brazo';

// Pistón Muscular / Estructural Externo con Largo Específico (L0) y Nodo de Apoyo Propio (Bíceps, Tríceps, Rodilla, etc.)
export interface CustomMusclePiston {
  id: string;
  name: string;
  originNodeId: string;
  intermediateJointId?: string;
  targetNodeId: string;
  supportNodeLabel: string;
  supportOffsetX: number;
  supportOffsetY: number;
  supportOffsetZ: number;
  restLengthL0: number; // Largo específico en reposo [Base 10]
  currentTargetLength: number; // Largo controlado por usuario (acortar = contraer, estirar = extender)
  springStiffnessK: number; // Rigidez elástica del resorte k
  dampingC: number; // Amortiguación c
  isActive: boolean;
  colorHex: string;
}

const INITIAL_MUSCLE_PISTONS: CustomMusclePiston[] = [
  {
    id: 'mp_biceps_der',
    name: '💪 Pistón Bíceps Der (Flexor Anterior)',
    originNodeId: 'node_hombro_der',
    intermediateJointId: 'node_codo_der',
    targetNodeId: 'node_muneca_der',
    supportNodeLabel: 'Nodo Apoyo Anterior Bíceps (+Z)',
    supportOffsetX: 0.05,
    supportOffsetY: 0.04,
    supportOffsetZ: 0.16,
    restLengthL0: 0.48,
    currentTargetLength: 0.48,
    springStiffnessK: 0.75,
    dampingC: 0.25,
    isActive: true,
    colorHex: '#22d3ee',
  },
  {
    id: 'mp_triceps_der',
    name: '🦾 Pistón Tríceps Der (Extensor Posterior)',
    originNodeId: 'node_hombro_der',
    intermediateJointId: 'node_codo_der',
    targetNodeId: 'node_muneca_der',
    supportNodeLabel: 'Nodo Apoyo Posterior Tríceps (-Z)',
    supportOffsetX: 0.06,
    supportOffsetY: -0.06,
    supportOffsetZ: -0.16,
    restLengthL0: 0.50,
    currentTargetLength: 0.50,
    springStiffnessK: 0.75,
    dampingC: 0.25,
    isActive: true,
    colorHex: '#f43f5e',
  },
  {
    id: 'mp_cuadriceps_izq',
    name: '🦵 Pistón Rodilla / Cuádriceps Izq (Anterior)',
    originNodeId: 'node_cadera_izq',
    intermediateJointId: 'node_rodilla_izq',
    targetNodeId: 'node_bota_izq',
    supportNodeLabel: 'Nodo Apoyo Rotuliano (+Z)',
    supportOffsetX: -0.02,
    supportOffsetY: -0.12,
    supportOffsetZ: 0.18,
    restLengthL0: 0.64,
    currentTargetLength: 0.64,
    springStiffnessK: 0.80,
    dampingC: 0.28,
    isActive: true,
    colorHex: '#10b981',
  },
  {
    id: 'mp_isquio_izq',
    name: '🦿 Pistón Rodilla / Isquiotibial Izq (Posterior)',
    originNodeId: 'node_cadera_izq',
    intermediateJointId: 'node_rodilla_izq',
    targetNodeId: 'node_bota_izq',
    supportNodeLabel: 'Nodo Apoyo Poplíteo (-Z)',
    supportOffsetX: -0.02,
    supportOffsetY: -0.16,
    supportOffsetZ: -0.18,
    restLengthL0: 0.64,
    currentTargetLength: 0.64,
    springStiffnessK: 0.80,
    dampingC: 0.28,
    isActive: true,
    colorHex: '#f59e0b',
  },
];


// ============================================================================
// 2. DEFINICIÓN DE LOS 4 MODELOS HOLOGRÁFICOS 3D CON ESTRUCTURA INTERNA Y EXTERNA
// ============================================================================

function buildHumanoid3DPreset(): FolderNodeItem[] {
  return [
    {
      id: 'node_ombligo_origen',
      name: '📁 [n1 · Pivote Central + Pistón p0] "OMBLIGO_BALANZA" (0,0,0)',
      type: 'folder',
      level: 0,
      parentId: null,
      verbMolecule: 'EQUILIBRAR',
      inputPort: 'Balanza Central T = (T_Izq · T_Der) / (T_Izq + T_Der) en (0,0,0)',
      internalKineticOp: 'Pistón Central p0 con Límite de Estiramiento L_max -> Si supera L_max cae el Cubo y suelta Esqueleto a Pistones',
      outputPort: 'Gobernanza de Balanza Izquierda/Derecha y Campo 15',
      isActive: true,
      node3dX: 0.0,
      node3dY: 0.0,
      node3dZ: 0.0,
      hasExternalPiston: true,
      pistonAnchorX: 0.0,
      pistonAnchorY: 1.42,
      pistonAnchorZ: -0.08,
      pistonPullFactor: 0.0,
      voxelCluster: {
        shape: 'box',
        sizeX: 0.34,
        sizeY: 0.24,
        sizeZ: 0.20,
        colorHex: '#0ea5e9',
        secondaryColorHex: '#38bdf8',
      },
    },
    // CAPA 1: COLUMNA, TORSO Y CABEZA (CON SOL INTERNO)
    {
      id: 'node_torso_pecho',
      name: '📁 CAPA 1: "TORSO_Y_CATENARIA" (Columna Flexible Tipo 3)',
      type: 'folder',
      level: 1,
      parentId: 'node_ombligo_origen',
      verbMolecule: 'ABSORBER',
      inputPort: 'Gradiente de curvatura dorsal desde Ombligo (0,0,0)',
      internalKineticOp: 'Arco Catenario Flexible [L_min=0.32, L_max=0.44]',
      outputPort: 'Soporte de Hombros y Cuello en arco',
      isActive: true,
      node3dX: 0.0,
      node3dY: 0.38,
      node3dZ: 0.0,
      linkTypeToParent: 'tipo3_cartilago',
      fixedLengthL: 0.38,
      minLength: 0.32,
      maxLength: 0.44,
      hasExternalPiston: true,
      pistonAnchorX: 0.0,
      pistonAnchorY: 0.75,
      pistonAnchorZ: 0.88,
      pistonPullFactor: 0.0,
      voxelCluster: {
        shape: 'box',
        sizeX: 0.44,
        sizeY: 0.38,
        sizeZ: 0.24,
        colorHex: '#0284c7',
        secondaryColorHex: '#38bdf8',
      },
    },
    {
      id: 'node_cabeza_sol',
      name: '📄 CAPA 2: "CABEZA_Y_SOL_INTERNO" [Foco (0, 0.82, 0)]',
      type: 'molecule',
      level: 2,
      parentId: 'node_torso_pecho',
      verbMolecule: 'RECONOCER',
      inputPort: 'Eje de Proyección Focal (Frente -> Ombligo -> Suelo)',
      internalKineticOp: 'Emisión de Sombra Invisible + Curvatura Cervical Tipo 3',
      outputPort: 'Detonador geométrico de Campo 15',
      isActive: true,
      octant: 1,
      node3dX: 0.0,
      node3dY: 0.82,
      node3dZ: 0.02,
      linkTypeToParent: 'tipo3_cartilago',
      fixedLengthL: 0.44,
      hasExternalPiston: true,
      pistonAnchorX: 0.0,
      pistonAnchorY: 1.35,
      pistonAnchorZ: 0.0,
      pistonPullFactor: 0.0,
      voxelCluster: {
        shape: 'sphere',
        sizeX: 0.28,
        sizeY: 0.32,
        sizeZ: 0.28,
        colorHex: '#38bdf8',
        secondaryColorHex: '#bae6fd',
      },
    },
    // CAPA 1: EXTREMIDADES SUPERIORES (BRAZO DERECHO E IZQUIERDO)
    {
      id: 'node_hombro_der',
      name: '📁 CAPA 1: "BRAZO_DERECHO" (Hombro Der)',
      type: 'folder',
      level: 1,
      parentId: 'node_torso_pecho',
      verbMolecule: 'FLEXIONAR',
      inputPort: 'Anclaje escapular derecho',
      internalKineticOp: 'Restricción rígida Hueso Tipo 2 (L=0.28)',
      outputPort: 'Articulación hacia Codo Derecho',
      isActive: true,
      octant: 1,
      node3dX: 0.28,
      node3dY: 0.50,
      node3dZ: 0.0,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.28,
      voxelCluster: {
        shape: 'sphere',
        sizeX: 0.16,
        sizeY: 0.16,
        sizeZ: 0.16,
        colorHex: '#0ea5e9',
      },
    },
    {
      id: 'node_codo_der',
      name: '📄 CAPA 2: "CODO_DERECHO" (Hueso Húmero L=0.28)',
      type: 'molecule',
      level: 2,
      parentId: 'node_hombro_der',
      verbMolecule: 'FLEXIONAR',
      inputPort: 'Pulso de carga Rueda 142857',
      internalKineticOp: 'Hueso Húmero Invariante (L=0.28)',
      outputPort: 'Tracción hacia Muñeca Derecha',
      isActive: true,
      octant: 1,
      node3dX: 0.44,
      node3dY: 0.27,
      node3dZ: 0.04,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.28,
      voxelCluster: {
        shape: 'cylinder',
        sizeX: 0.13,
        sizeY: 0.26,
        sizeZ: 0.13,
        colorHex: '#0284c7',
      },
    },
    {
      id: 'node_muneca_der',
      name: '📄 CAPA 3: "MANO_DERECHA" [Pistón Titiritero #1]',
      type: 'molecule',
      level: 3,
      parentId: 'node_codo_der',
      verbMolecule: 'GOLPEAR',
      inputPort: 'Tracción directa de Hilo Exterior Tipo 1',
      internalKineticOp: 'Hueso Radio Invariante (L=0.28) + Pistón Exterior',
      outputPort: 'Desplazamiento de Cúmulo de Píxeles de Mano Der',
      isActive: true,
      octant: 1,
      node3dX: 0.52,
      node3dY: 0.03,
      node3dZ: 0.18,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.28,
      hasExternalPiston: true,
      pistonAnchorX: 1.18,
      pistonAnchorY: 0.65,
      pistonAnchorZ: 0.75,
      pistonPullFactor: 0.0,
      voxelCluster: {
        shape: 'box',
        sizeX: 0.15,
        sizeY: 0.22,
        sizeZ: 0.15,
        colorHex: '#38bdf8',
      },
    },
    {
      id: 'node_hombro_izq',
      name: '📁 CAPA 1: "BRAZO_IZQUIERDO" (Hombro Izq)',
      type: 'folder',
      level: 1,
      parentId: 'node_torso_pecho',
      verbMolecule: 'FLEXIONAR',
      inputPort: 'Anclaje escapular izquierdo',
      internalKineticOp: 'Restricción rígida Hueso Tipo 2 (L=0.28)',
      outputPort: 'Articulación hacia Codo Izquierdo',
      isActive: true,
      octant: 2,
      node3dX: -0.28,
      node3dY: 0.50,
      node3dZ: 0.0,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.28,
      voxelCluster: {
        shape: 'sphere',
        sizeX: 0.16,
        sizeY: 0.16,
        sizeZ: 0.16,
        colorHex: '#0ea5e9',
      },
    },
    {
      id: 'node_codo_izq',
      name: '📄 CAPA 2: "CODO_IZQUIERDO" (Hueso Húmero L=0.28)',
      type: 'molecule',
      level: 2,
      parentId: 'node_hombro_izq',
      verbMolecule: 'FLEXIONAR',
      inputPort: 'Péndulo Discreto 1..9..1',
      internalKineticOp: 'Hueso Húmero Invariante (L=0.28)',
      outputPort: 'Tracción hacia Muñeca Izquierda',
      isActive: true,
      octant: 2,
      node3dX: -0.44,
      node3dY: 0.27,
      node3dZ: -0.04,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.28,
      voxelCluster: {
        shape: 'cylinder',
        sizeX: 0.13,
        sizeY: 0.26,
        sizeZ: 0.13,
        colorHex: '#0284c7',
      },
    },
    {
      id: 'node_muneca_izq',
      name: '📄 CAPA 3: "MANO_IZQUIERDA" [Pistón Titiritero #2]',
      type: 'molecule',
      level: 3,
      parentId: 'node_codo_izq',
      verbMolecule: 'FLEXIONAR',
      inputPort: 'Tracción directa de Hilo Exterior Tipo 1',
      internalKineticOp: 'Hueso Radio Invariante (L=0.28) + Pistón Exterior',
      outputPort: 'Desplazamiento de Cúmulo de Píxeles de Mano Izq',
      isActive: true,
      octant: 2,
      node3dX: -0.52,
      node3dY: 0.03,
      node3dZ: 0.14,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.28,
      hasExternalPiston: true,
      pistonAnchorX: -1.18,
      pistonAnchorY: 0.65,
      pistonAnchorZ: 0.75,
      pistonPullFactor: 0.0,
      voxelCluster: {
        shape: 'box',
        sizeX: 0.15,
        sizeY: 0.22,
        sizeZ: 0.15,
        colorHex: '#38bdf8',
      },
    },
    // CAPA 1: EXTREMIDADES INFERIORES Y SOMBRA PRINCIPAL
    {
      id: 'node_pelvis_cadera',
      name: '📁 CAPA 1: "EXTREMIDADES_INFERIORES" (Pelvis / Catenaria)',
      type: 'folder',
      level: 1,
      parentId: 'node_ombligo_origen',
      verbMolecule: 'EQUILIBRAR',
      inputPort: 'Centro de Gravedad en Ombligo (0,0,0)',
      internalKineticOp: 'Catenaria Lumbar Tipo 3 (L=0.18)',
      outputPort: 'Soporte de Nodos Sombra A y B',
      isActive: true,
      node3dX: 0.0,
      node3dY: -0.18,
      node3dZ: 0.0,
      linkTypeToParent: 'tipo3_cartilago',
      fixedLengthL: 0.18,
      voxelCluster: {
        shape: 'box',
        sizeX: 0.36,
        sizeY: 0.18,
        sizeZ: 0.22,
        colorHex: '#0369a1',
      },
    },
    {
      id: 'node_cadera_izq',
      name: '📄 CAPA 1B: "CADERA_IZQUIERDA" (Puente Pélvico Izq X=-0.20 · Rotador 360°)',
      type: 'molecule',
      level: 2,
      parentId: 'node_pelvis_cadera',
      verbMolecule: 'EQUILIBRAR',
      inputPort: 'Eje Pélvico Horizontal desde Pelvis Central',
      internalKineticOp: 'Puente Ilíaco Rígido Tipo 2 (L=0.20) + Rótula Coxofemoral Izquierda',
      outputPort: 'Nacimiento independiente de Fémur Izquierdo (Separación 0.40u)',
      isActive: true,
      octant: 4,
      node3dX: -0.20,
      node3dY: -0.20,
      node3dZ: 0.0,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.20,
      jointValve: 'rotador_360',
      formGroup: 'forma_piernas',
      voxelCluster: {
        shape: 'sphere',
        sizeX: 0.14,
        sizeY: 0.14,
        sizeZ: 0.14,
        colorHex: '#0284c7',
      },
    },
    {
      id: 'node_cadera_der',
      name: '📄 CAPA 1B: "CADERA_DERECHA" (Puente Pélvico Der X=+0.20 · Rotador 360°)',
      type: 'molecule',
      level: 2,
      parentId: 'node_pelvis_cadera',
      verbMolecule: 'EQUILIBRAR',
      inputPort: 'Eje Pélvico Horizontal desde Pelvis Central',
      internalKineticOp: 'Puente Ilíaco Rígido Tipo 2 (L=0.20) + Rótula Coxofemoral Derecha',
      outputPort: 'Nacimiento independiente de Fémur Derecho (Separación 0.40u)',
      isActive: true,
      octant: 3,
      node3dX: 0.20,
      node3dY: -0.20,
      node3dZ: 0.0,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.20,
      jointValve: 'rotador_360',
      formGroup: 'forma_piernas',
      voxelCluster: {
        shape: 'sphere',
        sizeX: 0.14,
        sizeY: 0.14,
        sizeZ: 0.14,
        colorHex: '#0284c7',
      },
    },
    {
      id: 'node_rodilla_izq',
      name: '📄 CAPA 2: "RODILLA_IZQUIERDA" (Fémur Fijo L=0.34 desde Cadera Izq)',
      type: 'molecule',
      level: 2,
      parentId: 'node_cadera_izq',
      verbMolecule: 'CAMINAR',
      inputPort: 'Carga de ciclo locomotor / Flexión de arco desde Cadera Izquierda',
      internalKineticOp: 'Hueso Fémur Rígido Tipo 2 (L=0.34 invariante)',
      outputPort: 'Empuje hacia Bota Izquierda (Nodo Sombra A)',
      isActive: true,
      octant: 4,
      node3dX: -0.20,
      node3dY: -0.50,
      node3dZ: 0.04,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.34,
      jointValve: 'bisagra_unidireccional',
      formGroup: 'forma_piernas',
      voxelCluster: {
        shape: 'cylinder',
        sizeX: 0.16,
        sizeY: 0.32,
        sizeZ: 0.16,
        colorHex: '#0284c7',
      },
    },
    {
      id: 'node_bota_izq',
      name: '📄 CAPA 3: "PIE_BOTA_IZQUIERDA" -> [NODO_SOMBRA_A + Pistón #3]',
      type: 'molecule',
      level: 3,
      parentId: 'node_rodilla_izq',
      verbMolecule: 'CAMINAR',
      inputPort: 'Pulso de avance en Z / Zancada Campo 15',
      internalKineticOp: 'Hueso Tibia Rígido Tipo 2 (L=0.35 invariante)',
      outputPort: 'Anclaje de Sombra Invisible A en suelo (1 + 1 = 2)',
      isActive: true,
      octant: 4,
      node3dX: -0.22,
      node3dY: -0.85,
      node3dZ: 0.0,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.35,
      hasExternalPiston: true,
      pistonAnchorX: -0.95,
      pistonAnchorY: -0.85,
      pistonAnchorZ: 0.65,
      pistonPullFactor: 0.0,
      isShadowNode: 'A',
      formGroup: 'forma_piernas',
      voxelCluster: {
        shape: 'box',
        sizeX: 0.20,
        sizeY: 0.24,
        sizeZ: 0.28,
        colorHex: '#10b981',
        secondaryColorHex: '#34d399',
      },
    },
    {
      id: 'node_rodilla_der',
      name: '📄 CAPA 2: "RODILLA_DERECHA" (Fémur Fijo L=0.34 desde Cadera Der)',
      type: 'molecule',
      level: 2,
      parentId: 'node_cadera_der',
      verbMolecule: 'CAMINAR',
      inputPort: 'Carga de ciclo locomotor / Flexión de arco desde Cadera Derecha',
      internalKineticOp: 'Hueso Fémur Rígido Tipo 2 (L=0.34 invariante)',
      outputPort: 'Empuje hacia Bota Derecha (Nodo Sombra B)',
      isActive: true,
      octant: 3,
      node3dX: 0.20,
      node3dY: -0.50,
      node3dZ: 0.04,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.34,
      jointValve: 'bisagra_unidireccional',
      formGroup: 'forma_piernas',
      voxelCluster: {
        shape: 'cylinder',
        sizeX: 0.16,
        sizeY: 0.32,
        sizeZ: 0.16,
        colorHex: '#0284c7',
      },
    },
    {
      id: 'node_bota_der',
      name: '📄 CAPA 3: "PIE_BOTA_DERECHA" -> [NODO_SOMBRA_B + Pistón #4]',
      type: 'molecule',
      level: 3,
      parentId: 'node_rodilla_der',
      verbMolecule: 'CAMINAR',
      inputPort: 'Pulso de avance en Z / Zancada Campo 15',
      internalKineticOp: 'Hueso Tibia Rígido Tipo 2 (L=0.35 invariante)',
      outputPort: 'Anclaje de Sombra Invisible B en suelo (1 + 1 = 2)',
      isActive: true,
      octant: 3,
      node3dX: 0.22,
      node3dY: -0.85,
      node3dZ: 0.0,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.35,
      hasExternalPiston: true,
      pistonAnchorX: 0.95,
      pistonAnchorY: -0.85,
      pistonAnchorZ: 0.65,
      pistonPullFactor: 0.0,
      isShadowNode: 'B',
      voxelCluster: {
        shape: 'box',
        sizeX: 0.20,
        sizeY: 0.24,
        sizeZ: 0.28,
        colorHex: '#06b6d4',
        secondaryColorHex: '#22d3ee',
      },
    },
  ];
}

function buildMegaManKineticPreset(): FolderNodeItem[] {
  const base = buildHumanoid3DPreset();
  return base.map((node) => {
    if (node.id === 'node_ombligo_origen') {
      return {
        ...node,
        name: '📁 PRESET_PADRE: "MEGAMAN_KINÉTIKO_V1" [Ombligo (0,0,0)]',
        voxelCluster: {
          shape: 'box',
          sizeX: 0.38,
          sizeY: 0.24,
          sizeZ: 0.26,
          colorHex: '#2563eb',
          secondaryColorHex: '#60a5fa',
        },
      };
    }
    if (node.id === 'node_cabeza_sol') {
      return {
        ...node,
        name: '📄 CAPA 2: "CASCO_Y_SOL_INTERNO" [Visor (0, 0.84, 0)]',
        voxelCluster: {
          shape: 'sphere',
          sizeX: 0.38,
          sizeY: 0.38,
          sizeZ: 0.38,
          colorHex: '#1d4ed8',
          secondaryColorHex: '#38bdf8',
        },
      };
    }
    if (node.id === 'node_muneca_der') {
      return {
        ...node,
        name: '📄 CAPA 3: "CAÑÓN_MEGA_BUSTER" [Pistón Titiritero #1]',
        voxelCluster: {
          shape: 'cylinder',
          sizeX: 0.24,
          sizeY: 0.36,
          sizeZ: 0.24,
          colorHex: '#0284c7',
          secondaryColorHex: '#facc15',
        },
      };
    }
    if (node.id === 'node_bota_izq' || node.id === 'node_bota_der') {
      return {
        ...node,
        voxelCluster: {
          shape: 'box',
          sizeX: 0.26,
          sizeY: 0.32,
          sizeZ: 0.34,
          colorHex: node.id === 'node_bota_izq' ? '#10b981' : '#06b6d4',
          secondaryColorHex: '#60a5fa',
        },
      };
    }
    return node;
  });
}

function buildWolfQuadrupedPreset(): FolderNodeItem[] {
  return [
    {
      id: 'node_ombligo_origen',
      name: '📁 PRESET_PADRE: "LOBO_CUADRÚPEDO_3D" [Ombligo (0,0,0)]',
      type: 'folder',
      level: 0,
      parentId: null,
      verbMolecule: 'EQUILIBRAR',
      inputPort: 'Centro de Gravedad en Ombligo (0,0,0)',
      internalKineticOp: 'Catenaria dorsal entre Torso Anterior y Grupa Posterior',
      outputPort: 'Balance en las 4 Patas 3D',
      isActive: true,
      node3dX: 0.0,
      node3dY: 0.05,
      node3dZ: 0.0,
      voxelCluster: {
        shape: 'box',
        sizeX: 0.34,
        sizeY: 0.28,
        sizeZ: 0.52,
        colorHex: '#f59e0b',
        secondaryColorHex: '#fbbf24',
      },
    },
    {
      id: 'node_torso_pecho',
      name: '📁 CAPA 1: "PECHO_ANTERIOR_Y_CUELLO" (Catenaria Tipo 3)',
      type: 'folder',
      level: 1,
      parentId: 'node_ombligo_origen',
      verbMolecule: 'ABSORBER',
      inputPort: 'Amortiguación de columna anterior',
      internalKineticOp: 'Enlace Flexible Tipo 3 [L_min=0.30, L_max=0.45]',
      outputPort: 'Soporte de Cabeza y Patas Delanteras',
      isActive: true,
      node3dX: 0.0,
      node3dY: 0.14,
      node3dZ: 0.38,
      linkTypeToParent: 'tipo3_cartilago',
      fixedLengthL: 0.39,
      voxelCluster: {
        shape: 'box',
        sizeX: 0.36,
        sizeY: 0.30,
        sizeZ: 0.34,
        colorHex: '#d97706',
      },
    },
    {
      id: 'node_cabeza_sol',
      name: '📄 CAPA 2: "CRÁNEO_Y_SOL_INTERNO" [Foco (0, 0.48, 0.72)]',
      type: 'molecule',
      level: 2,
      parentId: 'node_torso_pecho',
      verbMolecule: 'RECONOCER',
      inputPort: 'Foco Óptico Frontal del Lobo',
      internalKineticOp: 'Proyección de Sombra Invisible al suelo',
      outputPort: 'Guía de dirección de marcha',
      isActive: true,
      octant: 1,
      node3dX: 0.0,
      node3dY: 0.48,
      node3dZ: 0.72,
      linkTypeToParent: 'tipo3_cartilago',
      fixedLengthL: 0.48,
      hasExternalPiston: true,
      pistonAnchorX: 0.0,
      pistonAnchorY: 1.25,
      pistonAnchorZ: 0.95,
      pistonPullFactor: 0.0,
      voxelCluster: {
        shape: 'box',
        sizeX: 0.26,
        sizeY: 0.26,
        sizeZ: 0.36,
        colorHex: '#fbbf24',
        secondaryColorHex: '#38bdf8',
      },
    },
    {
      id: 'node_pelvis_cadera',
      name: '📁 CAPA 1: "GRUPA_POSTERIOR_Y_COLA" (Catenaria Trasera)',
      type: 'folder',
      level: 1,
      parentId: 'node_ombligo_origen',
      verbMolecule: 'EQUILIBRAR',
      inputPort: 'Tracción posterior en Octantes 5..8',
      internalKineticOp: 'Enlace Flexible Tipo 3 y Contrapeso de Cola',
      outputPort: 'Soporte de Patas Traseras',
      isActive: true,
      node3dX: 0.0,
      node3dY: 0.10,
      node3dZ: -0.40,
      linkTypeToParent: 'tipo3_cartilago',
      fixedLengthL: 0.40,
      voxelCluster: {
        shape: 'box',
        sizeX: 0.34,
        sizeY: 0.26,
        sizeZ: 0.32,
        colorHex: '#b45309',
      },
    },
    {
      id: 'node_bota_izq',
      name: '📄 CAPA 2: "PATA_DELANTERA_IZQ" (-X, +Z) [Nodo Sombra A + Pistón #1]',
      type: 'molecule',
      level: 2,
      parentId: 'node_torso_pecho',
      verbMolecule: 'CAMINAR',
      inputPort: 'Rueda Cíclica 142857 Diagonal A',
      internalKineticOp: 'Hueso Fijo Tipo 2 + Pistón Titiritero Delantero Izq',
      outputPort: 'Apoyo Delantero Izquierdo en suelo',
      isActive: true,
      octant: 4,
      node3dX: -0.26,
      node3dY: -0.80,
      node3dZ: 0.42,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.96,
      hasExternalPiston: true,
      pistonAnchorX: -1.05,
      pistonAnchorY: -0.80,
      pistonAnchorZ: 0.85,
      pistonPullFactor: 0.0,
      isShadowNode: 'A',
      voxelCluster: {
        shape: 'cylinder',
        sizeX: 0.14,
        sizeY: 0.72,
        sizeZ: 0.14,
        colorHex: '#10b981',
      },
    },
    {
      id: 'node_bota_der',
      name: '📄 CAPA 2: "PATA_DELANTERA_DER" (+X, +Z) [Nodo Sombra B + Pistón #2]',
      type: 'molecule',
      level: 2,
      parentId: 'node_torso_pecho',
      verbMolecule: 'CAMINAR',
      inputPort: 'Rueda Cíclica 142857 Diagonal B',
      internalKineticOp: 'Hueso Fijo Tipo 2 + Pistón Titiritero Delantero Der',
      outputPort: 'Apoyo Delantero Derecho en suelo',
      isActive: true,
      octant: 3,
      node3dX: 0.26,
      node3dY: -0.80,
      node3dZ: 0.42,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.96,
      hasExternalPiston: true,
      pistonAnchorX: 1.05,
      pistonAnchorY: -0.80,
      pistonAnchorZ: 0.85,
      pistonPullFactor: 0.0,
      isShadowNode: 'B',
      voxelCluster: {
        shape: 'cylinder',
        sizeX: 0.14,
        sizeY: 0.72,
        sizeZ: 0.14,
        colorHex: '#06b6d4',
      },
    },
    {
      id: 'node_muneca_izq',
      name: '📄 CAPA 2: "PATA_TRASERA_IZQ" (-X, -Z) [Pistón #3]',
      type: 'molecule',
      level: 2,
      parentId: 'node_pelvis_cadera',
      verbMolecule: 'CAMINAR',
      inputPort: 'Empuje posterior izquierdo',
      internalKineticOp: 'Hueso Fijo Tipo 2 + Pistón Titiritero Trasero Izq',
      outputPort: 'Apoyo Trasero Izquierdo en suelo',
      isActive: true,
      octant: 8,
      node3dX: -0.26,
      node3dY: -0.80,
      node3dZ: -0.42,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.94,
      hasExternalPiston: true,
      pistonAnchorX: -1.05,
      pistonAnchorY: -0.80,
      pistonAnchorZ: -0.85,
      pistonPullFactor: 0.0,
      voxelCluster: {
        shape: 'cylinder',
        sizeX: 0.15,
        sizeY: 0.72,
        sizeZ: 0.15,
        colorHex: '#f59e0b',
      },
    },
    {
      id: 'node_muneca_der',
      name: '📄 CAPA 2: "PATA_TRASERA_DER" (+X, -Z) [Pistón #4]',
      type: 'molecule',
      level: 2,
      parentId: 'node_pelvis_cadera',
      verbMolecule: 'CAMINAR',
      inputPort: 'Empuje posterior derecho',
      internalKineticOp: 'Hueso Fijo Tipo 2 + Pistón Titiritero Trasero Der',
      outputPort: 'Apoyo Trasero Derecho en suelo',
      isActive: true,
      octant: 7,
      node3dX: 0.26,
      node3dY: -0.80,
      node3dZ: -0.42,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.94,
      hasExternalPiston: true,
      pistonAnchorX: 1.05,
      pistonAnchorY: -0.80,
      pistonAnchorZ: -0.85,
      pistonPullFactor: 0.0,
      voxelCluster: {
        shape: 'cylinder',
        sizeX: 0.15,
        sizeY: 0.72,
        sizeZ: 0.15,
        colorHex: '#f59e0b',
      },
    },
  ];
}

function buildHandFractalPreset(): FolderNodeItem[] {
  return [
    {
      id: 'node_ombligo_origen',
      name: '📁 PRESET_PADRE: "MANO_BIOMECÁNICA_FRACTAL" [Centro Palma (0,0,0)]',
      type: 'folder',
      level: 0,
      parentId: null,
      verbMolecule: 'EQUILIBRAR',
      inputPort: 'Pulso maestro desde Muñeca / Brazo',
      internalKineticOp: 'Unión simbólica fractal (Palma -> 5 Dedos -> Falanges)',
      outputPort: 'Distribución de tensión a los 5 canales digitales',
      isActive: true,
      node3dX: 0.0,
      node3dY: -0.15,
      node3dZ: 0.0,
      voxelCluster: {
        shape: 'box',
        sizeX: 0.56,
        sizeY: 0.44,
        sizeZ: 0.16,
        colorHex: '#0284c7',
        secondaryColorHex: '#38bdf8',
      },
    },
    {
      id: 'node_dedo_pulgar_base',
      name: '📁 CAPA 1: "SUB_UNIÓN_PULGAR" (Articulación Trapecio Tipo 3)',
      type: 'folder',
      level: 1,
      parentId: 'node_ombligo_origen',
      verbMolecule: 'FLEXIONAR',
      inputPort: 'Canal Pulgar',
      internalKineticOp: 'Cartílago Oponible Tipo 3',
      outputPort: 'Falange Distal Pulgar',
      isActive: true,
      node3dX: -0.38,
      node3dY: -0.02,
      node3dZ: 0.08,
      linkTypeToParent: 'tipo3_cartilago',
      fixedLengthL: 0.40,
      voxelCluster: {
        shape: 'cylinder',
        sizeX: 0.13,
        sizeY: 0.24,
        sizeZ: 0.13,
        colorHex: '#0ea5e9',
      },
    },
    {
      id: 'node_dedo_pulgar_punta',
      name: '📄 CAPA 2: "FALANGE_PULGAR_PUNTA" [Pistón Titiritero #1]',
      type: 'molecule',
      level: 2,
      parentId: 'node_dedo_pulgar_base',
      verbMolecule: 'FLEXIONAR',
      inputPort: 'Rueda 142857 Pulgar',
      internalKineticOp: 'Hueso Fijo Tipo 2 + Pistón Exterior #1',
      outputPort: 'Pinza de agarre (1+1=2)',
      isActive: true,
      node3dX: -0.52,
      node3dY: 0.24,
      node3dZ: 0.18,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.30,
      hasExternalPiston: true,
      pistonAnchorX: -1.15,
      pistonAnchorY: 0.55,
      pistonAnchorZ: 0.70,
      pistonPullFactor: 0.0,
      voxelCluster: {
        shape: 'cylinder',
        sizeX: 0.11,
        sizeY: 0.22,
        sizeZ: 0.11,
        colorHex: '#38bdf8',
      },
    },
    {
      id: 'node_dedo_indice_base',
      name: '📁 CAPA 1: "SUB_UNIÓN_ÍNDICE" (Nudillo Índice)',
      type: 'folder',
      level: 1,
      parentId: 'node_ombligo_origen',
      verbMolecule: 'FLEXIONAR',
      inputPort: 'Canal Índice',
      internalKineticOp: 'Hueso Metacarpiano Tipo 2',
      outputPort: 'Falange Índice',
      isActive: true,
      node3dX: -0.20,
      node3dY: 0.22,
      node3dZ: 0.0,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.42,
      voxelCluster: {
        shape: 'cylinder',
        sizeX: 0.12,
        sizeY: 0.26,
        sizeZ: 0.12,
        colorHex: '#0ea5e9',
      },
    },
    {
      id: 'node_muneca_izq',
      name: '📄 CAPA 2: "FALANGE_ÍNDICE_PUNTA" [Pistón Titiritero #2]',
      type: 'molecule',
      level: 2,
      parentId: 'node_dedo_indice_base',
      verbMolecule: 'FLEXIONAR',
      inputPort: 'Tracción Hilo Titiritero Índice',
      internalKineticOp: 'Giro en Rueda 142857 hacia la palma',
      outputPort: 'Toque de precisión',
      isActive: true,
      node3dX: -0.20,
      node3dY: 0.58,
      node3dZ: 0.04,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.36,
      hasExternalPiston: true,
      pistonAnchorX: -0.55,
      pistonAnchorY: 1.25,
      pistonAnchorZ: 0.65,
      pistonPullFactor: 0.0,
      voxelCluster: {
        shape: 'cylinder',
        sizeX: 0.10,
        sizeY: 0.26,
        sizeZ: 0.10,
        colorHex: '#10b981',
      },
    },
    {
      id: 'node_dedo_medio_base',
      name: '📁 CAPA 1: "SUB_UNIÓN_MEDIO" (Nudillo Central)',
      type: 'folder',
      level: 1,
      parentId: 'node_ombligo_origen',
      verbMolecule: 'FLEXIONAR',
      inputPort: 'Canal Medio',
      internalKineticOp: 'Hueso Metacarpiano Central Tipo 2',
      outputPort: 'Falange Media',
      isActive: true,
      node3dX: 0.0,
      node3dY: 0.25,
      node3dZ: 0.0,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.40,
      voxelCluster: {
        shape: 'cylinder',
        sizeX: 0.12,
        sizeY: 0.28,
        sizeZ: 0.12,
        colorHex: '#0ea5e9',
      },
    },
    {
      id: 'node_cabeza_sol',
      name: '📄 CAPA 2: "FALANGE_MEDIO_PUNTA" [Pistón Titiritero #3]',
      type: 'molecule',
      level: 2,
      parentId: 'node_dedo_medio_base',
      verbMolecule: 'FLEXIONAR',
      inputPort: 'Tracción Hilo Titiritero Medio',
      internalKineticOp: 'Giro en Rueda 142857 hacia la palma',
      outputPort: 'Eje central de puño',
      isActive: true,
      node3dX: 0.0,
      node3dY: 0.64,
      node3dZ: 0.04,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.39,
      hasExternalPiston: true,
      pistonAnchorX: 0.0,
      pistonAnchorY: 1.32,
      pistonAnchorZ: 0.65,
      pistonPullFactor: 0.0,
      voxelCluster: {
        shape: 'cylinder',
        sizeX: 0.10,
        sizeY: 0.28,
        sizeZ: 0.10,
        colorHex: '#38bdf8',
      },
    },
    {
      id: 'node_dedo_anular_base',
      name: '📁 CAPA 1: "SUB_UNIÓN_ANULAR_Y_MEÑIQUE"',
      type: 'folder',
      level: 1,
      parentId: 'node_ombligo_origen',
      verbMolecule: 'FLEXIONAR',
      inputPort: 'Canal Lateral Derecho',
      internalKineticOp: 'Cartílago Catenario Tipo 3',
      outputPort: 'Falanges Anular y Meñique',
      isActive: true,
      node3dX: 0.22,
      node3dY: 0.20,
      node3dZ: 0.0,
      linkTypeToParent: 'tipo3_cartilago',
      fixedLengthL: 0.41,
      voxelCluster: {
        shape: 'box',
        sizeX: 0.22,
        sizeY: 0.25,
        sizeZ: 0.12,
        colorHex: '#0ea5e9',
      },
    },
    {
      id: 'node_muneca_der',
      name: '📄 CAPA 2: "FALANGES_CIERRE_LATERAL" [Pistón Titiritero #4]',
      type: 'molecule',
      level: 2,
      parentId: 'node_dedo_anular_base',
      verbMolecule: 'FLEXIONAR',
      inputPort: 'Tracción Hilo Titiritero Derecho',
      internalKineticOp: 'Plegado automático por restricción L',
      outputPort: 'Cierre completo de puño',
      isActive: true,
      node3dX: 0.24,
      node3dY: 0.54,
      node3dZ: 0.04,
      linkTypeToParent: 'tipo2_hueso',
      fixedLengthL: 0.34,
      hasExternalPiston: true,
      pistonAnchorX: 0.65,
      pistonAnchorY: 1.22,
      pistonAnchorZ: 0.65,
      pistonPullFactor: 0.0,
      voxelCluster: {
        shape: 'box',
        sizeX: 0.20,
        sizeY: 0.26,
        sizeZ: 0.11,
        colorHex: '#06b6d4',
      },
    },
  ];
}

// ============================================================================
// 3. GENERADOR DE CÚMULOS DE PÍXELES HOLOGRÁFICOS (CÚMULO FIEL P = {p1..pk})
// ============================================================================

interface GeneratedClusterPoints {
  positions: Float32Array;
  colors: Float32Array;
  count: number;
}

function generateVoxelClusterPoints(spec: VoxelVolumeSpec): GeneratedClusterPoints {
  const step = 0.032; // Alta densidad de vóxeles holográficos
  const pts: number[] = [];
  const cols: number[] = [];

  const c1 = new THREE.Color(spec.colorHex);
  const c2 = new THREE.Color(spec.secondaryColorHex || spec.colorHex).offsetHSL(0, 0, 0.15);

  const hx = spec.sizeX * 0.5;
  const hy = spec.sizeY * 0.5;
  const hz = spec.sizeZ * 0.5;
  const ox = spec.offsetX || 0;
  const oy = spec.offsetY || 0;
  const oz = spec.offsetZ || 0;

  for (let x = -hx; x <= hx; x += step) {
    for (let y = -hy; y <= hy; y += step) {
      for (let z = -hz; z <= hz; z += step) {
        let inside = false;
        if (spec.shape === 'box') {
          const nx = Math.abs(x) / (hx || 1);
          const ny = Math.abs(y) / (hy || 1);
          const nz = Math.abs(z) / (hz || 1);
          inside =
            nx > 0.65 ||
            ny > 0.65 ||
            nz > 0.65 ||
            (Math.round(x / step) + Math.round(y / step)) % 2 === 0;
        } else if (spec.shape === 'sphere') {
          const d =
            (x * x) / (hx * hx || 1) +
            (y * y) / (hy * hy || 1) +
            (z * z) / (hz * hz || 1);
          inside = d <= 1.0 && d >= 0.35;
        } else if (spec.shape === 'cylinder') {
          const dXZ = (x * x) / (hx * hx || 1) + (z * z) / (hz * hz || 1);
          inside = dXZ <= 1.0 && dXZ >= 0.30;
        }

        if (inside) {
          pts.push(x + ox, y + oy, z + oz);
          const mixFactor = (y + hy) / (spec.sizeY || 1);
          const c = c1.clone().lerp(c2, Math.max(0, Math.min(1, mixFactor)));
          cols.push(c.r, c.g, c.b);
        }
      }
    }
  }

  const posSlab = rentSharedVramFloat32(pts.length);
  posSlab.set(pts);
  const colSlab = rentSharedVramFloat32(cols.length);
  colSlab.set(cols);

  return {
    positions: posSlab,
    colors: colSlab,
    count: pts.length / 3,
  };
}

let sharedVoxelSpriteTex: THREE.CanvasTexture | null = null;
function getHoloVoxelTexture(): THREE.CanvasTexture {
  if (sharedVoxelSpriteTex) return sharedVoxelSpriteTex;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, 3, 26, 26);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  sharedVoxelSpriteTex = tex;
  return tex;
}

const INITIAL_OCTANTS: OctantInfo[] = [
  { id: 1, sign: '+X, +Y, +Z', label: 'Octante 1', anatomicalFunction: 'Lateral Der Superior Frontal (Acción Brazo/Cabeza Der)', potential: 25 },
  { id: 2, sign: '-X, +Y, +Z', label: 'Octante 2', anatomicalFunction: 'Lateral Izq Superior Frontal (Acción Brazo/Cabeza Izq)', potential: 25 },
  { id: 3, sign: '+X, -Y, +Z', label: 'Octante 3', anatomicalFunction: 'Lateral Der Inferior Frontal (Extensión Pierna Der)', potential: 25 },
  { id: 4, sign: '-X, -Y, +Z', label: 'Octante 4', anatomicalFunction: 'Lateral Izq Inferior Frontal (Extensión Pierna Izq)', potential: 25 },
  { id: 5, sign: '+X, +Y, -Z', label: 'Octante 5', anatomicalFunction: 'Lateral Der Superior Posterior (Curvatura Dorsal Der)', potential: 25 },
  { id: 6, sign: '-X, +Y, -Z', label: 'Octante 6', anatomicalFunction: 'Lateral Izq Superior Posterior (Curvatura Dorsal Izq)', potential: 25 },
  { id: 7, sign: '+X, -Y, -Z', label: 'Octante 7', anatomicalFunction: 'Lateral Der Inferior Posterior (Recepción Caída Der)', potential: 25 },
  { id: 8, sign: '-X, -Y, -Z', label: 'Octante 8', anatomicalFunction: 'Lateral Izq Inferior Posterior (Recepción Caída Izq)', potential: 25 },
];

export interface FabricaNpcEsqueletoViewProps {
  onNavigateToPhoto3D: () => void;
  onNavigateToStage: () => void;
}

export const FabricaNpcEsqueletoView: React.FC<FabricaNpcEsqueletoViewProps> = ({
  onNavigateToPhoto3D,
  onNavigateToStage,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Modelo 3D activo
  const [activePreset, setActivePreset] = useState<PresetModelId>('humanoide_3d');
  const [customImageDataUrl, setCustomImageDataUrl] = useState<string | null>(null);
  const [customActorName, setCustomActorName] = useState<string>('HOLOGRAMA_IMPORTADO');

  // Árbol de carpetas y nodos
  const [folderTree, setFolderTree] = useState<FolderNodeItem[]>(buildHumanoid3DPreset);
  const folderTreeRef = useRef<FolderNodeItem[]>(folderTree);
  folderTreeRef.current = folderTree;

  const [selectedFolderId, setSelectedFolderId] = useState<string>('node_ombligo_origen');
  const selectedFolderIdRef = useRef<string>(selectedFolderId);
  selectedFolderIdRef.current = selectedFolderId;

  // Interruptores de Visibilidad de Capas Estructurales (POR DENTRO Y POR FUERA)
  const [showHoloPixels, setShowHoloPixels] = useState<boolean>(true);
  const showHoloPixelsRef = useRef<boolean>(true);
  showHoloPixelsRef.current = showHoloPixels;

  const [showInternalSkeleton, setShowInternalSkeleton] = useState<boolean>(true);
  const showInternalSkeletonRef = useRef<boolean>(true);
  showInternalSkeletonRef.current = showInternalSkeleton;

  const [showExternalPuppeteer, setShowExternalPuppeteer] = useState<boolean>(true);
  const showExternalPuppeteerRef = useRef<boolean>(true);
  showExternalPuppeteerRef.current = showExternalPuppeteer;

  // Desactivados por defecto para mantener la vista 3D limpia y sobria (sin aro azul ni bloque dorado hasta que el usuario los active)
  const [showDualShadow, setShowDualShadow] = useState<boolean>(false);
  const showDualShadowRef = useRef<boolean>(false);
  showDualShadowRef.current = showDualShadow;

  const [showOctantsBubble, setShowOctantsBubble] = useState<boolean>(false);
  const showOctantsBubbleRef = useRef<boolean>(false);
  showOctantsBubbleRef.current = showOctantsBubble;

  // Opacidad del holograma
  const [holoOpacity, setHoloOpacity] = useState<number>(0.82);
  const holoOpacityRef = useRef<number>(0.82);
  holoOpacityRef.current = holoOpacity;

  // Protocolo activo
  const [activeProtocol, setActiveProtocol] = useState<LabTestProtocol>('prueba1_caminata');
  const activeProtocolRef = useRef<LabTestProtocol>(activeProtocol);
  activeProtocolRef.current = activeProtocol;

  // Modo Sin Bucle vs Bucle Continuo
  const [noLoopMode, setNoLoopMode] = useState<boolean>(false);
  const noLoopModeRef = useRef<boolean>(false);
  noLoopModeRef.current = noLoopMode;

  const actionStartTimeRef = useRef<number>(performance.now());
  const [harmonicStageText] = useState<string>(
    'Marcha Bípeda / Articulación Activa'
  );

  // Escalón de Prueba en Piso (Bloque Dorado): apagado por defecto para no confundir la vista inicial
  const [unevenBlockEnabled, setUnevenBlockEnabled] = useState<boolean>(false);
  const unevenBlockEnabledRef = useRef<boolean>(false);
  unevenBlockEnabledRef.current = unevenBlockEnabled;

  const [unevenBlockHeight, setUnevenBlockHeight] = useState<number>(0.22);
  const unevenBlockHeightRef = useRef<number>(0.22);
  unevenBlockHeightRef.current = unevenBlockHeight;

  const [unevenBlockSide, setUnevenBlockSide] = useState<'left' | 'right'>('left');
  const unevenBlockSideRef = useRef<'left' | 'right'>('left');
  unevenBlockSideRef.current = unevenBlockSide;

  // Carpetas y Capas de Forma minimizables
  const [minimizedGroups, setMinimizedGroups] = useState<Record<string, boolean>>({});

  const [isSimulationRunning, setIsSimulationRunning] = useState<boolean>(true);
  const isSimulationRunningRef = useRef<boolean>(true);
  isSimulationRunningRef.current = isSimulationRunning;

  // Velocidad de reproducción
  const [simSpeed, setSimSpeed] = useState<number>(0.55);
  const simSpeedRef = useRef<number>(0.55);
  simSpeedRef.current = simSpeed;

  const [manualPhaseProgress, setManualPhaseProgress] = useState<number | null>(null);
  const manualPhaseProgressRef = useRef<number | null>(null);
  manualPhaseProgressRef.current = manualPhaseProgress;

  // Estados de Telemetría y Células de Programa Simbióticas (N1..N9) + Pool VRAM
  const [octants] = useState<OctantInfo[]>(INITIAL_OCTANTS);
  const [, setDeltaPhi] = useState<number>(0);
  const [, setCyclicStep] = useState<number>(7);
  const [spineArchDeg] = useState<number>(0);
  const [, setCampo15Status] = useState<
    'ESTABLE' | 'ARCO_CATENARIO_CAIDA' | 'ZANCADA_AUXILIO' | 'ARCO_MATRIX_PISTON'
  >('ESTABLE');
  const [totalVoxelCount, setTotalVoxelCount] = useState<number>(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Referencias DOM directas para telemetría en vivo a 60 FPS (0 re-renders de React en animate)
  const fpsBadgeDomRef = useRef<HTMLSpanElement | null>(null);
  const stageCaptionDomRef = useRef<HTMLSpanElement | null>(null);
  const spineArchDomRef = useRef<HTMLSpanElement | null>(null);
  const rebuildPixelClustersRef = useRef<(() => void) | null>(null);

  // Célula Simbiótica Activa (N1..N9) y Pool de Memoria Compartida VRAM/RAM (16 / 32 / 64 MB)
  const [activeNpcCellSlot, setActiveNpcCellSlot] = useState<number>(1);
  const [showNpcCellInspector, setShowNpcCellInspector] = useState<boolean>(false);
  const [vramTierMB, setVramTierMB] = useState<SharedVramTierMB>(32);
  const [vramPoolStats, setVramPoolStats] = useState<SharedVramPoolStats>(() =>
    getSharedVramPoolStats()
  );

  // ─── BALANZA DE TENSIÓN ESTRUCTURAL T = (A·B)/(A+B), PISTÓN CENTRAL p0, COJERA Y RECETA DE MOLÉCULA DE ACCIONES (n, e, p) ───
  const [leftLegExtraLength, setLeftLegExtraLength] = useState<number>(0.0);
  const leftLegExtraLengthRef = useRef<number>(0.0);
  leftLegExtraLengthRef.current = leftLegExtraLength;

  const [rightLegExtraLength, setRightLegExtraLength] = useState<number>(0.0);
  const rightLegExtraLengthRef = useRef<number>(0.0);
  rightLegExtraLengthRef.current = rightLegExtraLength;

  const [externalCubePushForce, setExternalCubePushForce] = useState<number>(0.0);
  const externalCubePushForceRef = useRef<number>(0.0);
  externalCubePushForceRef.current = externalCubePushForce;

  const [centralPistonMaxStretch, setCentralPistonMaxStretch] = useState<number>(0.42);
  const centralPistonMaxStretchRef = useRef<number>(0.42);
  centralPistonMaxStretchRef.current = centralPistonMaxStretch;

  const [showRecipeAndBalancePanel, setShowRecipeAndBalancePanel] = useState<boolean>(true);
  const cubeFallProgressRef = useRef<number>(0.0);

  // ─── PARTÍCULA GRAVITÓN / ANTIGRAVITÓN (TONO MUSCULAR vs MUÑECO DE TRAPO RAGDOLL) ───
  const [gravitonParticleActive, setGravitonParticleActive] = useState<boolean>(true);
  const gravitonParticleActiveRef = useRef<boolean>(true);
  gravitonParticleActiveRef.current = gravitonParticleActive;
  const ragdollBlendRef = useRef<number>(0.0);

  // ─── TENSORES DE TAMBOR DEL CUBO (AMORTIGUADOR c + RESORTE ELÁSTICO k COMO LAVADORA) ───
  const [drumSpringK, setDrumSpringK] = useState<number>(0.48);
  const drumSpringKRef = useRef<number>(0.48);
  drumSpringKRef.current = drumSpringK;

  const [drumDampingC, setDrumDampingC] = useState<number>(0.22);
  const drumDampingCRef = useRef<number>(0.22);
  drumDampingCRef.current = drumDampingC;

  // ─── PISTONES MUSCULARES EXTERNOS CON LARGO ESPECÍFICO (L0) Y NODOS DE APOYO PROPIOS (BÍCEPS, TRÍCEPS, RODILLA) ───
  const [customMusclePistons, setCustomMusclePistons] =
    useState<CustomMusclePiston[]>(INITIAL_MUSCLE_PISTONS);
  const customMusclePistonsRef = useRef<CustomMusclePiston[]>(INITIAL_MUSCLE_PISTONS);
  customMusclePistonsRef.current = customMusclePistons;

  // Estado del creador de nuevos Pistones Musculares + Nodos de Apoyo
  const [newMpName, setNewMpName] = useState<string>('Pistón Gemelo Der');
  const [newMpOriginId, setNewMpOriginId] = useState<string>('node_cadera_der');
  const [newMpJointId, setNewMpJointId] = useState<string>('node_rodilla_der');
  const [newMpTargetId, setNewMpTargetId] = useState<string>('node_bota_der');
  const [newMpSupportLabel, setNewMpSupportLabel] = useState<string>('Nodo Apoyo Talón (-Z)');
  const [newMpOffsetX, setNewMpOffsetX] = useState<number>(0.02);
  const [newMpOffsetY, setNewMpOffsetY] = useState<number>(-0.15);
  const [newMpOffsetZ, setNewMpOffsetZ] = useState<number>(-0.18);
  const [newMpLengthL0, setNewMpLengthL0] = useState<number>(0.64);
  const [newMpStiffnessK, setNewMpStiffnessK] = useState<number>(0.78);

  // Estado del creador de nuevos Nodos de Soporte Estructural en el Esqueleto
  const [newStructNodeName, setNewStructNodeName] = useState<string>('NODO_APOYO_ESCAPULAR');
  const [newStructParentId, setNewStructParentId] = useState<string>('node_torso_pecho');
  const [newStructLinkType, setNewStructLinkType] = useState<LinkType>('tipo2_hueso');
  const [newStructOffsetX, setNewStructOffsetX] = useState<number>(0.0);
  const [newStructOffsetY, setNewStructOffsetY] = useState<number>(0.15);
  const [newStructOffsetZ, setNewStructOffsetZ] = useState<number>(-0.18);
  const [newStructHasDrumTensor, setNewStructHasDrumTensor] = useState<boolean>(true);

  // Cálculo aritmético recomputable en O(1) de la Balanza de Tensión Estructural: T = (A · B) / (A + B)
  // + Reconocimiento de Dos Horizontes (Horizonte Estático del Suelo vs Horizonte Dinámico del Cubo con Gravedad Propia)
  // + Estado de la Partícula Gravitón/Antigravitón (Fuerza Muscular vs Muñeco de Trapo Ragdoll)
  const structuralBalanceTelemetry = useMemo(() => {
    const femurA_Izq = 0.34; // Enlace e4 (Fémur Izquierdo)
    const tibiaB_Izq = Math.max(0.15, Number((0.35 + leftLegExtraLength).toFixed(3))); // Enlace e6 (Tibia/Pie Izquierdo)
    const tensionIzq = (femurA_Izq * tibiaB_Izq) / (femurA_Izq + tibiaB_Izq);

    const femurA_Der = 0.34; // Enlace e5 (Fémur Derecho)
    const tibiaB_Der = Math.max(0.15, Number((0.35 + rightLegExtraLength).toFixed(3))); // Enlace e7 (Tibia/Pie Derecho)
    const tensionDer = (femurA_Der * tibiaB_Der) / (femurA_Der + tibiaB_Der);

    // Conversación de ambas tensiones en el Pivote Central (n1 Ombligo + Pistón Central p0):
    const tensionBalanzaCentral =
      (tensionIzq * tensionDer) / Math.max(0.0001, tensionIzq + tensionDer);

    // Desbalance lateral que estira el Pistón Central p0 y los tensores del tambor p1..p5:
    const rawImbalance = (tensionIzq - tensionDer) * 2.5 + externalCubePushForce;
    const centralPistonStretch = Math.abs(rawImbalance);
    const isCubeTipped = centralPistonStretch > centralPistonMaxStretch;
    const legDiff = Math.abs(tibiaB_Izq - tibiaB_Der);
    const limpAngleDeg = Number(
      ((Math.asin(Math.min(0.95, legDiff / 0.4)) * 180) / Math.PI).toFixed(2)
    );

    // Ángulo entre el Horizonte Estático del Suelo (0°) y el Horizonte Dinámico del Cubo:
    const cubeHorizonRad = isCubeTipped
      ? (rawImbalance >= 0 ? -1 : 1) * (Math.PI * 0.5)
      : -rawImbalance * 0.35;
    const cubeHorizonAngleDeg = Number(
      (Math.abs((cubeHorizonRad * 180) / Math.PI)).toFixed(2)
    );
    // Reconocimiento entre Horizontes: cos(Δθ) = N_suelo · N_cubo
    const horizonCoherenceCos = Number(Math.max(0, Math.cos(cubeHorizonRad)).toFixed(4));
    // Vector de Gravedad Propia dentro del Cubo: g_en_cubo = (-sin θ, -cos θ, 0)
    const fictitiousGravityX = Number((-Math.sin(cubeHorizonRad)).toFixed(3));
    const fictitiousGravityY = Number((-Math.cos(cubeHorizonRad)).toFixed(3));

    // La Partícula Gravitón/Antigravitón se desactiva si el usuario la apaga O automáticamente cuando el Cubo se voltea:
    const isRagdollMode = !gravitonParticleActive || isCubeTipped;

    return {
      femurA_Izq,
      tibiaB_Izq,
      tensionIzq: Number(tensionIzq.toFixed(4)),
      femurA_Der,
      tibiaB_Der,
      tensionDer: Number(tensionDer.toFixed(4)),
      tensionBalanzaCentral: Number(tensionBalanzaCentral.toFixed(4)),
      rawImbalance: Number(rawImbalance.toFixed(3)),
      centralPistonStretch: Number(centralPistonStretch.toFixed(3)),
      isCubeTipped,
      limpAngleDeg,
      hasAsymmetricLimp: legDiff > 0.005,
      cubeHorizonAngleDeg,
      horizonCoherenceCos,
      fictitiousGravityX,
      fictitiousGravityY,
      isRagdollMode,
    };
  }, [
    leftLegExtraLength,
    rightLegExtraLength,
    externalCubePushForce,
    centralPistonMaxStretch,
    gravitonParticleActive,
  ]);

  // Historial Clásico Deshacer (Undo) y Rehacer (Redo)
  interface NpcHistorySnapshot {
    label: string;
    activePreset: PresetModelId;
    folderTree: FolderNodeItem[];
    selectedFolderId: string;
    unevenBlockEnabled: boolean;
    unevenBlockSide: 'left' | 'right';
    unevenBlockHeight: number;
  }
  const undoStackRef = useRef<NpcHistorySnapshot[]>([]);
  const redoStackRef = useRef<NpcHistorySnapshot[]>([]);
  const [undoCount, setUndoCount] = useState<number>(0);
  const [redoCount, setRedoCount] = useState<number>(0);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  const pushNpcUndoSnapshot = useCallback(
    (label: string) => {
      undoStackRef.current.push({
        label,
        activePreset,
        folderTree: JSON.parse(JSON.stringify(folderTreeRef.current)),
        selectedFolderId: selectedFolderIdRef.current,
        unevenBlockEnabled: unevenBlockEnabledRef.current,
        unevenBlockSide: unevenBlockSideRef.current,
        unevenBlockHeight: unevenBlockHeightRef.current,
      });
      if (undoStackRef.current.length > 40) {
        undoStackRef.current.shift();
      }
      redoStackRef.current = [];
      setUndoCount(undoStackRef.current.length);
      setRedoCount(0);
    },
    [activePreset]
  );

  const handleNpcUndo = useCallback(() => {
    if (undoStackRef.current.length === 0) return;
    const prev = undoStackRef.current.pop()!;
    redoStackRef.current.push({
      label: prev.label,
      activePreset,
      folderTree: JSON.parse(JSON.stringify(folderTreeRef.current)),
      selectedFolderId: selectedFolderIdRef.current,
      unevenBlockEnabled: unevenBlockEnabledRef.current,
      unevenBlockSide: unevenBlockSideRef.current,
      unevenBlockHeight: unevenBlockHeightRef.current,
    });
    setActivePreset(prev.activePreset);
    folderTreeRef.current = prev.folderTree;
    setFolderTree(prev.folderTree);
    setSelectedFolderId(prev.selectedFolderId);
    setUnevenBlockEnabled(prev.unevenBlockEnabled);
    setUnevenBlockSide(prev.unevenBlockSide);
    setUnevenBlockHeight(prev.unevenBlockHeight);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
    setActiveNpcCellSlot(9);
    showToast(`↩ Deshacer: ${prev.label}`);
  }, [activePreset, showToast]);

  const handleNpcRedo = useCallback(() => {
    if (redoStackRef.current.length === 0) return;
    const next = redoStackRef.current.pop()!;
    undoStackRef.current.push({
      label: next.label,
      activePreset,
      folderTree: JSON.parse(JSON.stringify(folderTreeRef.current)),
      selectedFolderId: selectedFolderIdRef.current,
      unevenBlockEnabled: unevenBlockEnabledRef.current,
      unevenBlockSide: unevenBlockSideRef.current,
      unevenBlockHeight: unevenBlockHeightRef.current,
    });
    setActivePreset(next.activePreset);
    folderTreeRef.current = next.folderTree;
    setFolderTree(next.folderTree);
    setSelectedFolderId(next.selectedFolderId);
    setUnevenBlockEnabled(next.unevenBlockEnabled);
    setUnevenBlockSide(next.unevenBlockSide);
    setUnevenBlockHeight(next.unevenBlockHeight);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
    setActiveNpcCellSlot(9);
    showToast(`↪ Rehacer: ${next.label}`);
  }, [activePreset, showToast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleNpcRedo();
        } else {
          handleNpcUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleNpcRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNpcUndo, handleNpcRedo]);

  const handleSelectVramTier = useCallback(
    (tier: SharedVramTierMB) => {
      setVramTierMB(tier);
      const stats = configureSharedVramPoolMB(tier);
      setVramPoolStats(stats);
      showToast(
        `💾 Memoria Mínima Compartida VRAM/RAM configurada en ${tier} MB (${(tier * 1048576).toLocaleString()} bytes pre-reservados).`
      );
    },
    [showToast]
  );

  const npcSymbioticAudit = useMemo(
    () =>
      evaluateNpcFactorySymbioticCells({
        activeCellSlot: activeNpcCellSlot,
        activeNodesCount: folderTree.filter((n) => n.isActive).length,
      }),
    [activeNpcCellSlot, folderTree]
  );

  const [incomingTransferMeta, setIncomingTransferMeta] =
    useState<PendingHologramToNpcTransfer | null>(null);

  useEffect(() => {
    const pending = getPendingHologramToNpcTransfer();
    if (pending && pending.imageDataUrl) {
      setIncomingTransferMeta(pending);
      setCustomImageDataUrl(pending.imageDataUrl);
      setCustomActorName(pending.actorName || 'HOLOGRAMA_02');
      setActivePreset('foto_custom');
      setFolderTree(buildHumanoid3DPreset());
      const scopeLabel =
        pending.transferScope === 'single_layer_item'
          ? `Pieza/Capa Individual [${pending.anatomicalGroupTag || 'ÍTEM'}]`
          : `Ensamblaje Multicapa (${pending.layersCount || 1} capas)`;
      showToast(
        `📥 "${pending.actorName}" (${scopeLabel}) recibido desde Estudio Holograma. Asígnale VERBOS y devuélvelo al Holograma o envíalo a la Mesa de Trabajo.`
      );
    }
  }, [showToast]);

  // Mapa O(1) del Pompón Fractal (Nudo Central: node_ombligo_origen en 0,0,0 -> cada articulación tiene su casilla directa sin escaneo lineal)
  const pomponNodeMap = useMemo(() => {
    const map: Record<string, FolderNodeItem> = {};
    for (let i = 0; i < folderTree.length; i++) {
      map[folderTree[i].id] = folderTree[i];
    }
    return map;
  }, [folderTree]);

  const pomponNodeMapRef = useRef<Record<string, FolderNodeItem>>(pomponNodeMap);
  useEffect(() => {
    pomponNodeMapRef.current = pomponNodeMap;
  }, [pomponNodeMap]);

  const selectedItem = useMemo(
    () => pomponNodeMap[selectedFolderId] || folderTree[0],
    [pomponNodeMap, selectedFolderId, folderTree]
  );

  // ============================================================================
  // THREE.JS: ESCENA 3D CON CINEMÁTICA DE LONGITUD DE HUESO INVARIANTE (L = cte)
  //           Y ARCO CATENARIO DORSAL DE CAÍDA HACIA ATRÁS
  // ============================================================================
  const mountRef = useRef<HTMLDivElement | null>(null);
  const customImagePixelsRef = useRef<{
    ByNodeId: Record<string, GeneratedClusterPoints>;
  } | null>(null);

  useEffect(() => {
    if (!customImageDataUrl) {
      customImagePixelsRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const size = 96;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;

      const tree = folderTreeRef.current;
      const buckets: Record<string, { pts: number[]; cols: number[] }> = {};
      tree.forEach((n) => {
        buckets[n.id] = { pts: [], cols: [] };
      });

      for (let py = 0; py < size; py++) {
        for (let px = 0; px < size; px++) {
          const idx = (py * size + px) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const a = data[idx + 3];
          if (a < 40) continue;
          const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          if (luma < 0.06) continue;

          const worldX = (px / size - 0.5) * 1.35;
          const worldY = (0.5 - py / size) * 1.75;
          const halfThickness = 0.08 + luma * 0.16;

          let bestNode = tree[0];
          let bestDist = Infinity;
          for (const n of tree) {
            const dx = worldX - n.node3dX;
            const dy = worldY - n.node3dY;
            const d2 = dx * dx + dy * dy;
            if (d2 < bestDist) {
              bestDist = d2;
              bestNode = n;
            }
          }

          const targetNode = bestNode;
          const bestId = targetNode.id;
          const localX = worldX - targetNode.node3dX;
          const localY = worldY - targetNode.node3dY;

          for (const zLayer of [-halfThickness, 0, halfThickness]) {
            const localZ = zLayer - targetNode.node3dZ;
            buckets[bestId].pts.push(localX, localY, localZ);
            buckets[bestId].cols.push(r / 255, g / 255, b / 255);
          }
        }
      }

      const byNode: Record<string, GeneratedClusterPoints> = {};
      Object.keys(buckets).forEach((k) => {
        byNode[k] = {
          positions: new Float32Array(buckets[k].pts),
          colors: new Float32Array(buckets[k].cols),
          count: buckets[k].pts.length / 3,
        };
      });
      customImagePixelsRef.current = { ByNodeId: byNode };
      setFolderTree((prev) => [...prev]);
    };
    img.src = customImageDataUrl;
  }, [customImageDataUrl]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 540;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#020617');

    // Vista en diagonal lateral para apreciar con total claridad la curvatura de espalda al caer hacia atrás
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(2.25, 0.45, 2.55);

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(1);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;

    const ambientLight = new THREE.AmbientLight('#ffffff', 0.95);
    scene.add(ambientLight);
    const dirLight1 = new THREE.DirectionalLight('#38bdf8', 1.2);
    dirLight1.position.set(3, 5, 4);
    scene.add(dirLight1);
    const dirLight2 = new THREE.DirectionalLight('#facc15', 0.7);
    dirLight2.position.set(-3, 2, -3);
    scene.add(dirLight2);

    // ========================================================================
    // A. GRUPO 1: ORIGEN (0,0,0), NIVEL DE BURBUJA Y 8 OCTANTES CARTESIANOS
    // ========================================================================
    const octantBubbleGroup = new THREE.Group();
    scene.add(octantBubbleGroup);

    const originGeo = new THREE.SphereGeometry(0.065, 20, 20);
    const originMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#eab308',
      emissiveIntensity: 0.85,
      metalness: 0.4,
      roughness: 0.2,
    });
    const originMesh = new THREE.Mesh(originGeo, originMat);
    octantBubbleGroup.add(originMesh);

    const bubbleRingGeo = new THREE.TorusGeometry(0.18, 0.012, 12, 48);
    const bubbleRingMat = new THREE.MeshBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0.85,
    });
    const bubbleRingXZ = new THREE.Mesh(bubbleRingGeo, bubbleRingMat);
    bubbleRingXZ.rotation.x = Math.PI * 0.5;
    octantBubbleGroup.add(bubbleRingXZ);

    const bubbleIndicatorGeo = new THREE.SphereGeometry(0.032, 16, 16);
    const bubbleIndicatorMat = new THREE.MeshBasicMaterial({ color: '#22c55e' });
    const bubbleIndicatorMesh = new THREE.Mesh(bubbleIndicatorGeo, bubbleIndicatorMat);
    bubbleIndicatorMesh.position.set(0, 0, 0.16);
    octantBubbleGroup.add(bubbleIndicatorMesh);

    const axesLinesGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-1.1, 0, 0),
      new THREE.Vector3(1.1, 0, 0),
      new THREE.Vector3(0, -0.95, 0),
      new THREE.Vector3(0, 1.25, 0),
      new THREE.Vector3(0, 0, -0.95),
      new THREE.Vector3(0, 0, 0.95),
    ]);
    const axesLinesMat = new THREE.LineBasicMaterial({
      color: '#334155',
      transparent: true,
      opacity: 0.65,
    });
    const axesSegments = new THREE.LineSegments(axesLinesGeo, axesLinesMat);
    octantBubbleGroup.add(axesSegments);

    // ========================================================================
    // B. GRUPO 2: ESTRUCTURA EXTERIOR DE TITIRITERO (JAULA INMATERIAL + PISTONES TIPO 1)
    // ========================================================================
    const externalPuppeteerGroup = new THREE.Group();
    scene.add(externalPuppeteerGroup);

    // Subgrupo para el Cubo/Jaula Cartesiana Inmaterial que acompaña sin romperse ni deformarse
    // Base del Cubo (Horizonte Dinámico del Cubo): Y_base = -0.85u | Techo del Cubo: Y_techo = +1.42u (Altura = 2.27u, Centro Y = +0.285u)
    const cageFrameGroup = new THREE.Group();
    externalPuppeteerGroup.add(cageFrameGroup);

    const cageGeo = new THREE.BoxGeometry(2.50, 2.27, 2.15);
    const cageEdges = new THREE.EdgesGeometry(cageGeo);
    const cageLines = new THREE.LineSegments(
      cageEdges,
      new THREE.LineBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.72 })
    );
    cageLines.position.set(0, 0.285, -0.08);
    cageFrameGroup.add(cageLines);

    // Plataforma visual del HORIZONTE DEL CUBO (Base portadora de los Pistones Inferiores p4 y p5 en Y = -0.85u)
    const cubeHorizonGeo = new THREE.PlaneGeometry(2.50, 2.15);
    const cubeHorizonMat = new THREE.MeshBasicMaterial({
      color: '#9333ea',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
    });
    const cubeHorizonMesh = new THREE.Mesh(cubeHorizonGeo, cubeHorizonMat);
    cubeHorizonMesh.rotation.x = Math.PI * 0.5;
    cubeHorizonMesh.position.set(0, -0.85, -0.08);
    cageFrameGroup.add(cubeHorizonMesh);

    const cornerPostGeo = new THREE.BoxGeometry(0.045, 2.27, 0.045);
    const cornerPostMat = new THREE.MeshStandardMaterial({
      color: '#6b21a8',
      metalness: 0.6,
      roughness: 0.3,
    });
    [
      [-1.25, 0.285, -1.15],
      [1.25, 0.285, -1.15],
      [-1.25, 0.285, 0.99],
      [1.25, 0.285, 0.99],
    ].forEach(([cx, cy, cz]) => {
      const post = new THREE.Mesh(cornerPostGeo, cornerPostMat);
      post.position.set(cx, cy, cz);
      cageFrameGroup.add(post);
    });

    // ========================================================================
    // C. GRUPO 3: SOMBRA FOCAL DOBLE Y SOL INTERNO + ARCO GUÍA CATENARIO
    // ========================================================================
    const dualShadowGroup = new THREE.Group();
    scene.add(dualShadowGroup);

    const floorGrid = new THREE.GridHelper(3.8, 19, '#0284c7', '#0f172a');
    floorGrid.position.y = -0.88;
    scene.add(floorGrid);

    const focalSunGeo = new THREE.SphereGeometry(0.068, 20, 20);
    const focalSunMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    const focalSunMesh = new THREE.Mesh(focalSunGeo, focalSunMat);
    dualShadowGroup.add(focalSunMesh);

    const sunHaloGeo = new THREE.RingGeometry(0.08, 0.13, 24);
    const sunHaloMat = new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    });
    const sunHaloMesh = new THREE.Mesh(sunHaloGeo, sunHaloMat);
    dualShadowGroup.add(sunHaloMesh);

    const focalRaysGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.85, 0),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.25, -0.85, 0),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.25, -0.85, 0),
    ]);
    const focalRaysMat = new THREE.LineDashedMaterial({
      color: '#38bdf8',
      dashSize: 0.06,
      gapSize: 0.03,
      transparent: true,
      opacity: 0.85,
    });
    const focalRaysLines = new THREE.LineSegments(focalRaysGeo, focalRaysMat);
    dualShadowGroup.add(focalRaysLines);

    const shadowPolygonGeo = new THREE.BufferGeometry();
    const shadowPolyArray = new Float32Array(18);
    const shadowPolyAttr = new THREE.BufferAttribute(shadowPolyArray, 3);
    shadowPolyAttr.setUsage(THREE.DynamicDrawUsage);
    shadowPolygonGeo.setAttribute('position', shadowPolyAttr);
    const shadowPolygonMat = new THREE.MeshBasicMaterial({
      color: '#0ea5e9',
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const shadowPolygonMesh = new THREE.Mesh(shadowPolygonGeo, shadowPolygonMat);
    shadowPolygonMesh.position.y = -0.87;
    dualShadowGroup.add(shadowPolygonMesh);

    // Curva visual de la Catenaria Dorsal (Pelvis -> Ombligo -> Torso -> Cabeza)
    const spineCurveGeo = new THREE.BufferGeometry();
    const spineCurveMat = new THREE.LineBasicMaterial({
      color: '#fb7185',
      linewidth: 2,
    });
    const spineCurveLine = new THREE.Line(spineCurveGeo, spineCurveMat);
    scene.add(spineCurveLine);

    // ========================================================================
    // C.2. BLOQUE DE DESNIVEL / PIEDRA EN EL PISO (PRUEBA DE APOYO ASIMÉTRICO 4(3)4)
    // ========================================================================
    const unevenBlockGroup = new THREE.Group();
    scene.add(unevenBlockGroup);

    const blockUnitGeo = new THREE.BoxGeometry(0.46, 1.0, 0.56);
    const blockMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#b45309',
      emissiveIntensity: 0.28,
      metalness: 0.35,
      roughness: 0.45,
      transparent: true,
      opacity: 0.86,
    });
    const unevenBlockMesh = new THREE.Mesh(blockUnitGeo, blockMat);
    unevenBlockGroup.add(unevenBlockMesh);

    const blockEdgesGeo = new THREE.EdgesGeometry(blockUnitGeo);
    const blockEdgesLine = new THREE.LineSegments(
      blockEdgesGeo,
      new THREE.LineBasicMaterial({ color: '#fde047' })
    );
    unevenBlockGroup.add(blockEdgesLine);

    // ========================================================================
    // D. GRUPO 4: ESTRUCTURA INTERNA (NODOS + HUESOS TIPO 2 + CARTÍLAGOS TIPO 3)
    // ========================================================================
    const internalSkeletonGroup = new THREE.Group();
    scene.add(internalSkeletonGroup);

    // ========================================================================
    // E. GRUPO 5: CÚMULOS FIELES DE PÍXELES HOLOGRÁFICOS (NUBE 3D POR NODO)
    // ========================================================================
    const holoPixelsGroup = new THREE.Group();
    scene.add(holoPixelsGroup);

    const nodeJointMeshes: Record<
      string,
      THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>
    > = {};
    const internalBoneMeshes: Record<string, THREE.Group> = {};
    const externalPistonMeshes: Record<
      string,
      {
        group: THREE.Group;
        anchorSocket: THREE.Mesh;
        outerBarrel: THREE.Mesh;
        innerRod: THREE.Mesh;
        tensionLine: THREE.Line;
        springHelixLine: THREE.Line;
      }
    > = {};
    const customMusclePistonMeshes: Record<
      string,
      {
        group: THREE.Group;
        supportNodeSocket: THREE.Mesh;
        originStrutLine: THREE.Line;
        outerBarrel: THREE.Mesh;
        innerRod: THREE.Mesh;
        springHelixLine: THREE.Line;
      }
    > = {};
    const voxelPointClouds: Record<
      string,
      THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>
    > = {};

    const jointSphereGeo = new THREE.SphereGeometry(1, 16, 16);
    const cylinderUnitGeo = new THREE.CylinderGeometry(1, 1, 1, 14);
    const torusRingGeo = new THREE.TorusGeometry(1, 0.28, 10, 18);

    const rebuildPixelClusters = () => {
      resetSharedVramPoolFrame();
      Object.values(voxelPointClouds).forEach((pts) => {
        holoPixelsGroup.remove(pts);
        pts.geometry.dispose();
        pts.material.dispose();
      });
      for (const k in voxelPointClouds) delete voxelPointClouds[k];

      let countSum = 0;
      const tree = folderTreeRef.current;
      const voxelTex = getHoloVoxelTexture();

      tree.forEach((node) => {
        let clusterData: GeneratedClusterPoints | null = null;
        if (
          customImagePixelsRef.current &&
          customImagePixelsRef.current.ByNodeId[node.id]
        ) {
          clusterData = customImagePixelsRef.current.ByNodeId[node.id];
        } else if (node.voxelCluster) {
          clusterData = generateVoxelClusterPoints(node.voxelCluster);
        }

        if (clusterData && clusterData.count > 0) {
          countSum += clusterData.count;
          const geo = new THREE.BufferGeometry();
          geo.setAttribute(
            'position',
            new THREE.BufferAttribute(clusterData.positions, 3)
          );
          geo.setAttribute('color', new THREE.BufferAttribute(clusterData.colors, 3));

          const mat = new THREE.PointsMaterial({
            size: 0.044,
            map: voxelTex,
            vertexColors: true,
            transparent: true,
            opacity: holoOpacityRef.current,
            alphaTest: 0.1,
          });

          const points = new THREE.Points(geo, mat);
          holoPixelsGroup.add(points);
          voxelPointClouds[node.id] = points;
        }
      });

      setTotalVoxelCount(countSum);
      setVramPoolStats(getSharedVramPoolStats());
    };

    rebuildPixelClustersRef.current = rebuildPixelClusters;
    rebuildPixelClusters();

    const upVec = new THREE.Vector3(0, 1, 0);
    const xAxis = new THREE.Vector3(1, 0, 0);
    let rafId: number;
    let lastUiUpdate = 0;
    let fpsFrames = 0;
    let fpsLastTime = performance.now();
    let lastReportedFps = 60;

    // Función auxiliar que preserva estrictamente la longitud fija L de cualquier hueso Tipo 2
    const placeChildAtFixedLength = (
      parentPos: THREE.Vector3,
      dirX: number,
      dirY: number,
      dirZ: number,
      lengthL: number
    ): THREE.Vector3 => {
      const v = new THREE.Vector3(dirX, dirY, dirZ);
      if (v.lengthSq() < 1e-6) v.set(0, -1, 0);
      v.normalize().multiplyScalar(lengthL);
      return parentPos.clone().add(v);
    };

    const animate = (now: number) => {
      controls.update();

      const tree = folderTreeRef.current;
      const protocol = activeProtocolRef.current;
      const running = isSimulationRunningRef.current;
      const speed = simSpeedRef.current;
      const manualProgress = manualPhaseProgressRef.current;
      const isNoLoop = noLoopModeRef.current;
      const hasBlock = unevenBlockEnabledRef.current;
      const blockH = hasBlock ? unevenBlockHeightRef.current : 0.0;
      const blockSide = unevenBlockSideRef.current;

      // Actualizar malla del Bloque de Desnivel en el piso
      unevenBlockGroup.visible = hasBlock && blockH > 0.01;
      if (unevenBlockGroup.visible) {
        const blockX = blockSide === 'left' ? -0.24 : 0.24;
        unevenBlockMesh.scale.set(1, blockH, 1);
        unevenBlockMesh.position.set(blockX, -0.86 + blockH * 0.5, -0.04);
        blockEdgesLine.scale.set(1, blockH, 1);
        blockEdgesLine.position.copy(unevenBlockMesh.position);
      }

      const floorYIzq = -0.82 + (hasBlock && blockSide === 'left' ? blockH : 0.0);
      const floorYDer = -0.82 + (hasBlock && blockSide === 'right' ? blockH : 0.0);

      const elapsedSec = running
        ? Math.max(0, (now - actionStartTimeRef.current) * 0.001 * speed * 1.428571)
        : 0;
      const t = running ? now * 0.0028 * speed : 0;

      holoPixelsGroup.visible = showHoloPixelsRef.current;
      internalSkeletonGroup.visible = showInternalSkeletonRef.current;
      externalPuppeteerGroup.visible = showExternalPuppeteerRef.current;
      dualShadowGroup.visible = showDualShadowRef.current;
      octantBubbleGroup.visible = showOctantsBubbleRef.current;
      spineCurveLine.visible = showInternalSkeletonRef.current;

      // ======================================================================
      // RESOLUCIÓN CINEMÁTICA CON INVARIANCIA ESTRICTA DE HUESOS (L = cte)
      // + SECUENCIA OBLIGATORIA POR CONMUTACIÓN ARMÓNICA (SIN BUCLE)
      // ======================================================================
      const livePositions: Record<string, THREE.Vector3> = {};
      const liveQuaternions: Record<string, THREE.Quaternion> = {};

      // Inicializar con las coordenadas base
      tree.forEach((node) => {
        livePositions[node.id] = new THREE.Vector3(
          node.node3dX,
          node.node3dY,
          node.node3dZ
        );
        liveQuaternions[node.id] = new THREE.Quaternion();
      });

      const isBiped =
        activePreset === 'humanoide_3d' ||
        activePreset === 'megaman_v1' ||
        activePreset === 'foto_custom';

      let currentArchDegrees = 0;
      let stageCaption = 'Equilibrio Homeostático 4(3)4 (ΔΦ = 0)';

      // Función de interpolación suave (smoothstep)
      const smooth01 = (x: number) => {
        const c = Math.max(0, Math.min(1, x));
        return c * c * (3 - 2 * c);
      };

      if (isBiped) {
        if (protocol === 'caida_y_levantamiento_armonico') {
          // ------------------------------------------------------------------
          // ⚡ CADENA DE EVENTOS POR ARMONÍA: CAÍDA -> APOYO ASIMÉTRICO EN PISO/BLOQUE
          //    -> CONMUTACIÓN DE PISTÓN OPUESTO -> LEVANTAMIENTO SIN BUCLE
          // Vector de flujo unidireccional 10/7 (1.428571): τ recorre [0.0 .. 4.0]
          // Si isNoLoop === true, en τ = 4.0 se detiene de pie sobre el desnivel.
          // ------------------------------------------------------------------
          let tau = 0;
          if (manualProgress !== null) {
            tau = manualProgress * 4.0;
          } else if (isNoLoop) {
            tau = Math.min(4.0, elapsedSec * 0.95);
          } else {
            tau = (elapsedSec * 0.95) % 4.6;
          }

          // Etapa 1 (0..1): Caída Catenaria 1428[5]7142 hacia atrás
          // Etapa 2 (1..2): Apoyo de Codos/Manos (Bisagra Unidireccional 5 -> 3/2) en suelo/bloque
          // Etapa 3 (2..3): Tensión desbalanceada ΔT acciona Pistón Exterior Tipo 1 opuesto y recoge rodillas
          // Etapa 4 (3..4): Extensión final 4(3)4 quedando erguido con pie adaptado al Bloque de Desnivel
          const sFall = smooth01(tau);
          const sPush = smooth01(tau - 1.0);
          const sOppositePiston = smooth01(tau - 2.0);
          const sStand = smooth01(tau - 3.0);

          if (tau < 1.0) {
            stageCaption =
              'Etapa 1/4: Caída Catenaria 1428[5]7142 (15 - 14 = 1 de flexibilidad)';
          } else if (tau < 2.0) {
            stageCaption =
              'Etapa 2/4: Contacto con Piso/Desnivel → Apoyo Bisagras Unidireccionales (Operador 5 · 3/2)';
          } else if (tau < 3.0) {
            stageCaption =
              'Etapa 3/4: Desbalance de Tensión ΔT dispara Pistón Exterior Opuesto y pliega rodillas';
          } else if (tau < 3.98) {
            stageCaption =
              'Etapa 4/4: Incorporación 4(3)4 y nivelación de Ombligo sobre Bloque de Desnivel';
          } else {
            stageCaption =
              '✅ Secuencia Completada (Sin Bucle): Estabilizado en Piso/Desnivel con ΔΦ = 0';
          }

          // Inclinación asimétrica provocada por el Bloque de Desnivel durante el apoyo en el piso:
          const sideSign = blockSide === 'left' ? 1 : -1;
          const supportRoll =
            sideSign * (0.22 * sPush * (1 - sStand) + 0.14 * sOppositePiston * (1 - sStand));

          // Factor global de arqueo dorsal (sube en Etapa 1, se reduce en Etapas 2..4 al empujar y traccionar)
          const netArch = sFall * (1 - 0.35 * sPush) * (1 - 0.55 * sOppositePiston) * (1 - sStand);
          const netDrop = sFall * (1 - 0.22 * sPush) * (1 - 0.48 * sOppositePiston) * (1 - sStand);

          // 1. OMBLIGO ORIGIN(0,0,0):
          const navelX = sideSign * 0.10 * sOppositePiston * (1 - sStand);
          const navelY =
            -0.60 * netDrop + (hasBlock ? blockH * 0.22 * sStand : 0.0);
          const navelZ = -0.34 * netDrop + 0.08 * sOppositePiston * (1 - sStand);
          const ombligoPos = new THREE.Vector3(navelX, navelY, navelZ);
          livePositions['node_ombligo_origen'] = ombligoPos;

          const pelvisPitch = 1.05 * netArch;
          const torsoPitch = 1.48 * netArch + 0.25 * sOppositePiston * (1 - sStand);
          const headPitch = 1.62 * netArch;

          currentArchDegrees = Math.round((torsoPitch * 180) / Math.PI);

          // 2. PELVIS (L = 0.18)
          const pelvisPos = placeChildAtFixedLength(
            ombligoPos,
            Math.sin(supportRoll) * 0.2,
            -Math.cos(pelvisPitch),
            Math.sin(pelvisPitch),
            0.18
          );
          livePositions['node_pelvis_cadera'] = pelvisPos;

          // 3. TORSO / PECHO (Catenaria Tipo 3: 1428[5]7142)
          const torsoLen = 0.38 + 0.03 * netArch;
          const torsoPos = placeChildAtFixedLength(
            ombligoPos,
            Math.sin(supportRoll) * 0.35,
            Math.cos(torsoPitch),
            -Math.sin(torsoPitch),
            torsoLen
          );
          torsoPos.y = Math.max(-0.74, torsoPos.y);
          livePositions['node_torso_pecho'] = torsoPos;
          liveQuaternions['node_torso_pecho'] = new THREE.Quaternion().setFromEuler(
            new THREE.Euler(torsoPitch, 0, -supportRoll)
          );

          // 4. CABEZA / SOL INTERNO (Forma independiente anidada al Torso, L = 0.44)
          const headPos = placeChildAtFixedLength(
            torsoPos,
            Math.sin(supportRoll) * 0.25,
            Math.cos(headPitch),
            -Math.sin(headPitch),
            0.44
          );
          headPos.y = Math.max(-0.72, headPos.y);
          livePositions['node_cabeza_sol'] = headPos;
          liveQuaternions['node_cabeza_sol'] = new THREE.Quaternion().setFromEuler(
            new THREE.Euler(headPitch, 0, -supportRoll * 0.6)
          );

          // 5. HOMBROS (Rotadores 360° Operador 5)
          const shoulderOffsetY = 0.12 * Math.cos(torsoPitch);
          const shoulderOffsetZ = -0.12 * Math.sin(torsoPitch);
          const hombroDerPos = new THREE.Vector3(
            torsoPos.x + 0.28,
            torsoPos.y + shoulderOffsetY - supportRoll * 0.18,
            torsoPos.z + shoulderOffsetZ
          );
          const hombroIzqPos = new THREE.Vector3(
            torsoPos.x - 0.28,
            torsoPos.y + shoulderOffsetY + supportRoll * 0.18,
            torsoPos.z + shoulderOffsetZ
          );
          livePositions['node_hombro_der'] = hombroDerPos;
          livePositions['node_hombro_izq'] = hombroIzqPos;

          // 6. BRAZOS Y CODOS (Bisagra Unidireccional Operador 5: L=0.28 invariante):
          // En Etapa 2 (sPush), los codos y manos apoyan atrás hacia el piso/bloque y empujan el torso arriba
          const pushGroundFactor = sPush * (1 - sStand);
          const codoIzqPos = placeChildAtFixedLength(
            hombroIzqPos,
            -0.42,
            -0.75 * pushGroundFactor - 0.55 * (1 - pushGroundFactor),
            -0.38 * pushGroundFactor + 0.25 * netArch * (1 - sPush),
            0.28
          );
          codoIzqPos.y = Math.max(floorYIzq + 0.04, codoIzqPos.y);
          livePositions['node_codo_izq'] = codoIzqPos;

          const munecaIzqPos = placeChildAtFixedLength(
            codoIzqPos,
            -0.22,
            -0.88 * pushGroundFactor - 0.65 * (1 - pushGroundFactor),
            -0.18 * pushGroundFactor + 0.35 * netArch * (1 - sPush),
            0.28
          );
          munecaIzqPos.y = Math.max(floorYIzq, munecaIzqPos.y);
          livePositions['node_muneca_izq'] = munecaIzqPos;

          const codoDerPos = placeChildAtFixedLength(
            hombroDerPos,
            0.42,
            -0.75 * pushGroundFactor - 0.55 * (1 - pushGroundFactor),
            -0.38 * pushGroundFactor + 0.25 * netArch * (1 - sPush),
            0.28
          );
          codoDerPos.y = Math.max(floorYDer + 0.04, codoDerPos.y);
          livePositions['node_codo_der'] = codoDerPos;

          const munecaDerPos = placeChildAtFixedLength(
            codoDerPos,
            0.22,
            -0.88 * pushGroundFactor - 0.65 * (1 - pushGroundFactor),
            -0.18 * pushGroundFactor + 0.35 * netArch * (1 - sPush),
            0.28
          );
          munecaDerPos.y = Math.max(floorYDer, munecaDerPos.y);
          livePositions['node_muneca_der'] = munecaDerPos;

          // 7. CADERAS COXOFEMORALES (Puente Pélvico X = ±0.20) Y PIERNAS (Fémur L=0.34, Tibia L=0.35)
          const hipIzq = new THREE.Vector3(
            pelvisPos.x - 0.20,
            pelvisPos.y - 0.02 + supportRoll * 0.08,
            pelvisPos.z
          );
          const hipDer = new THREE.Vector3(
            pelvisPos.x + 0.20,
            pelvisPos.y - 0.02 - supportRoll * 0.08,
            pelvisPos.z
          );
          livePositions['node_cadera_izq'] = hipIzq;
          livePositions['node_cadera_der'] = hipDer;

          const kneeFlexIzq =
            0.85 * netDrop + (hasBlock && blockSide === 'left' ? blockH * 2.15 * sStand : 0.05);
          const rodillaIzqPos = placeChildAtFixedLength(
            hipIzq,
            -0.04,
            -Math.cos(kneeFlexIzq),
            Math.sin(kneeFlexIzq),
            0.34
          );
          rodillaIzqPos.y = Math.max(floorYIzq + 0.18, rodillaIzqPos.y);
          livePositions['node_rodilla_izq'] = rodillaIzqPos;

          const shinFlexIzq =
            -0.35 * netDrop - (hasBlock && blockSide === 'left' ? blockH * 1.45 * sStand : 0.0);
          const botaIzqPos = placeChildAtFixedLength(
            rodillaIzqPos,
            -0.02,
            -Math.cos(shinFlexIzq),
            Math.sin(shinFlexIzq),
            0.35
          );
          botaIzqPos.y = Math.max(floorYIzq, botaIzqPos.y);
          livePositions['node_bota_izq'] = botaIzqPos;

          const kneeFlexDer =
            0.85 * netDrop + (hasBlock && blockSide === 'right' ? blockH * 2.15 * sStand : 0.05);
          const rodillaDerPos = placeChildAtFixedLength(
            hipDer,
            0.04,
            -Math.cos(kneeFlexDer),
            Math.sin(kneeFlexDer),
            0.34
          );
          rodillaDerPos.y = Math.max(floorYDer + 0.18, rodillaDerPos.y);
          livePositions['node_rodilla_der'] = rodillaDerPos;

          const shinFlexDer =
            -0.35 * netDrop - (hasBlock && blockSide === 'right' ? blockH * 1.45 * sStand : 0.0);
          const botaDerPos = placeChildAtFixedLength(
            rodillaDerPos,
            0.02,
            -Math.cos(shinFlexDer),
            Math.sin(shinFlexDer),
            0.35
          );
          botaDerPos.y = Math.max(floorYDer, botaDerPos.y);
          livePositions['node_bota_der'] = botaDerPos;
        } else if (
          protocol === 'caida_atras_curvandose' ||
          protocol === 'arco_matrix_retorno'
        ) {
          // ------------------------------------------------------------------
          // 🌟 CAÍDA HACIA ATRÁS CURVÁNDOSE EN ARCO CATENARIO DORSAL
          // u va de 0.0 (erguido) -> 1.0 (máxima curvatura / aterrizaje dorsal)
          // Respeta modo Sin Bucle (se detiene tras caer o tras reincorporarse)
          // ------------------------------------------------------------------
          let u = 0;
          if (manualProgress !== null) {
            u = manualProgress;
          } else if (isNoLoop) {
            const oneShot = Math.min(2.4, elapsedSec * 0.65);
            if (oneShot < 1.0) {
              u = oneShot * oneShot * (3 - 2 * oneShot);
              stageCaption = 'Caída Catenaria Dorsal en curso (1428[5]7142)';
            } else if (oneShot < 1.55) {
              u = 1.0;
              stageCaption = 'Recepción en Piso: Tensión Dorsal acumulada en Pistones Tipo 1';
            } else {
              const rec = (oneShot - 1.55) / 0.85;
              u = 1.0 - rec * rec * (3 - 2 * rec);
              stageCaption =
                rec >= 0.99
                  ? '✅ Retorno Completado (Sin Bucle): Estabilizado en (0,0,0)'
                  : 'Conmutación de Pistones Tipo 1 reincorporando Catenaria';
            }
          } else {
            // Ciclo periódico suave con pausa en el arco y en el suelo para apreciarlo
            const rawCycle = (t * 0.55) % 2.4;
            if (rawCycle < 1.0) {
              u = rawCycle * rawCycle * (3 - 2 * rawCycle);
            } else if (rawCycle < 1.55) {
              u = 1.0;
            } else {
              const rec = (rawCycle - 1.55) / 0.85;
              u = 1.0 - rec * rec * (3 - 2 * rec);
            }
          }

          // En 'arco_matrix_retorno' llega hasta 0.72 (arco dorsal extremo suspendido por pistones sin tocar suelo)
          const effectiveU =
            protocol === 'arco_matrix_retorno' ? u * 0.72 : u;

          // Fase 1 (0..0.6): Se arquea la columna hacia atrás (Octantes 5 y 6, -Z)
          // Fase 2 (0.4..1.0): El centro de gravedad desciende hacia el suelo Y = -0.76
          const archPhase = Math.min(1.0, effectiveU * 1.35);
          const dropPhase = Math.max(0.0, (effectiveU - 0.22) / 0.78);

          // 1. OMBLIGO ORIGIN(0,0,0): Se desplaza en parábola hacia atrás (-Z) y abajo (-Y)
          const navelY = -0.62 * Math.pow(dropPhase, 1.35);
          const navelZ =
            0.08 * Math.sin(archPhase * Math.PI) - 0.38 * dropPhase;
          const ombligoPos = new THREE.Vector3(0, navelY, navelZ);
          livePositions['node_ombligo_origen'] = ombligoPos;

          // Ángulos progresivos de la Catenaria Dorsal (en radianes):
          // Cada eslabón se curva más hacia atrás (+rotación en X mira al cielo / arquea espalda a -Z)
          const pelvisPitch = 0.25 * archPhase + 0.85 * dropPhase;
          const torsoPitch = 0.78 * archPhase + 0.72 * dropPhase; // Llega hasta ~86° (casi horizontal en el suelo)
          const headPitch = 1.18 * archPhase + 0.45 * dropPhase; // La cabeza se curva aún más atrás siguiendo el arco

          currentArchDegrees = Math.round((torsoPitch * 180) / Math.PI);

          liveQuaternions['node_ombligo_origen'] =
            new THREE.Quaternion().setFromAxisAngle(xAxis, pelvisPitch * 0.7);

          // 2. PELVIS (Enlace Tipo 3 hacia abajo/adelante del arco, L = 0.18)
          const pelvisPos = placeChildAtFixedLength(
            ombligoPos,
            0,
            -Math.cos(pelvisPitch),
            Math.sin(pelvisPitch),
            0.18
          );
          livePositions['node_pelvis_cadera'] = pelvisPos;
          liveQuaternions['node_pelvis_cadera'] =
            new THREE.Quaternion().setFromAxisAngle(xAxis, pelvisPitch);

          // 3. TORSO / PECHO (Enlace Cartílago Tipo 3 que se estira ligeramente en el arco: L = 0.38 -> 0.41)
          const torsoLen = 0.38 + 0.03 * archPhase;
          const torsoPos = placeChildAtFixedLength(
            ombligoPos,
            0,
            Math.cos(torsoPitch),
            -Math.sin(torsoPitch),
            torsoLen
          );
          // Nunca atravesar el suelo Y = -0.78
          torsoPos.y = Math.max(-0.76, torsoPos.y);
          livePositions['node_torso_pecho'] = torsoPos;
          liveQuaternions['node_torso_pecho'] =
            new THREE.Quaternion().setFromAxisAngle(xAxis, torsoPitch);

          // 4. CABEZA / SOL INTERNO (Continúa el arco dorsal hacia atrás, L = 0.44)
          const headPos = placeChildAtFixedLength(
            torsoPos,
            0,
            Math.cos(headPitch),
            -Math.sin(headPitch),
            0.44
          );
          headPos.y = Math.max(-0.75, headPos.y);
          livePositions['node_cabeza_sol'] = headPos;
          liveQuaternions['node_cabeza_sol'] =
            new THREE.Quaternion().setFromAxisAngle(xAxis, headPitch);

          // 5. HOMBROS (Solidarios al Torso inclinado, manteniendo ancho escapular X = ±0.28)
          const shoulderOffsetY = 0.12 * Math.cos(torsoPitch);
          const shoulderOffsetZ = -0.12 * Math.sin(torsoPitch);
          const hombroDerPos = new THREE.Vector3(
            0.28,
            torsoPos.y + shoulderOffsetY,
            torsoPos.z + shoulderOffsetZ
          );
          const hombroIzqPos = new THREE.Vector3(
            -0.28,
            torsoPos.y + shoulderOffsetY,
            torsoPos.z + shoulderOffsetZ
          );
          livePositions['node_hombro_der'] = hombroDerPos;
          livePositions['node_hombro_izq'] = hombroIzqPos;
          liveQuaternions['node_hombro_der'] =
            liveQuaternions['node_torso_pecho'].clone();
          liveQuaternions['node_hombro_izq'] =
            liveQuaternions['node_torso_pecho'].clone();

          // 6. BRAZOS Y MANOS (Huesos Tipo 2 L=0.28 estrictamente constantes):
          // Al caer hacia atrás curvándose, los brazos se abren y suben en arco dramático hacia arriba/adelante
          const armLift = Math.sin(archPhase * Math.PI * 0.85);
          const codoDerPos = placeChildAtFixedLength(
            hombroDerPos,
            0.55,
            0.35 * armLift - 0.35 * dropPhase,
            0.45 * armLift,
            0.28
          );
          codoDerPos.y = Math.max(floorYDer, codoDerPos.y);
          livePositions['node_codo_der'] = codoDerPos;

          const munecaDerPos = placeChildAtFixedLength(
            codoDerPos,
            0.35,
            0.65 * armLift - 0.25 * dropPhase,
            0.55 * armLift,
            0.28
          );
          munecaDerPos.y = Math.max(floorYDer, munecaDerPos.y);
          livePositions['node_muneca_der'] = munecaDerPos;

          const codoIzqPos = placeChildAtFixedLength(
            hombroIzqPos,
            -0.55,
            0.35 * armLift - 0.35 * dropPhase,
            0.45 * armLift,
            0.28
          );
          codoIzqPos.y = Math.max(floorYIzq, codoIzqPos.y);
          livePositions['node_codo_izq'] = codoIzqPos;

          const munecaIzqPos = placeChildAtFixedLength(
            codoIzqPos,
            -0.35,
            0.65 * armLift - 0.25 * dropPhase,
            0.55 * armLift,
            0.28
          );
          munecaIzqPos.y = Math.max(floorYIzq, munecaIzqPos.y);
          livePositions['node_muneca_izq'] = munecaIzqPos;

          // 7. CADERAS COXOFEMORALES (X = ±0.20) Y PIERNAS (Fémur L=0.34 y Tibia L=0.35 estrictamente constantes):
          const hipIzq = new THREE.Vector3(pelvisPos.x - 0.20, pelvisPos.y - 0.02, pelvisPos.z);
          const hipDer = new THREE.Vector3(pelvisPos.x + 0.20, pelvisPos.y - 0.02, pelvisPos.z);
          livePositions['node_cadera_izq'] = hipIzq;
          livePositions['node_cadera_der'] = hipDer;

          const thighAngleIzq =
            0.15 + 0.95 * dropPhase + (hasBlock && blockSide === 'left' ? blockH * 1.6 * (1 - dropPhase) : 0);
          const rodillaIzqPos = placeChildAtFixedLength(
            hipIzq,
            0,
            -Math.cos(thighAngleIzq),
            Math.sin(thighAngleIzq),
            0.34
          );
          rodillaIzqPos.y = Math.max(floorYIzq + 0.16, rodillaIzqPos.y);
          livePositions['node_rodilla_izq'] = rodillaIzqPos;

          const thighAngleDer =
            0.15 + 0.95 * dropPhase * 0.92 + (hasBlock && blockSide === 'right' ? blockH * 1.6 * (1 - dropPhase) : 0);
          const rodillaDerPos = placeChildAtFixedLength(
            hipDer,
            0.05,
            -Math.cos(thighAngleDer),
            Math.sin(thighAngleDer),
            0.34
          );
          rodillaDerPos.y = Math.max(floorYDer + 0.16, rodillaDerPos.y);
          livePositions['node_rodilla_der'] = rodillaDerPos;

          // Tibias (L=0.35 constante desde la rodilla hacia el suelo o el bloque de desnivel)
          const shinAngle = -0.25 * dropPhase;
          const botaIzqPos = placeChildAtFixedLength(
            rodillaIzqPos,
            -0.04,
            -Math.cos(shinAngle),
            Math.sin(shinAngle),
            0.35
          );
          botaIzqPos.y = Math.max(floorYIzq, botaIzqPos.y);
          livePositions['node_bota_izq'] = botaIzqPos;

          const botaDerPos = placeChildAtFixedLength(
            rodillaDerPos,
            0.04,
            -Math.cos(shinAngle),
            Math.sin(shinAngle),
            0.35
          );
          botaDerPos.y = Math.max(floorYDer, botaDerPos.y);
          livePositions['node_bota_der'] = botaDerPos;
        } else if (protocol === 'prueba1_caminata') {
          // ------------------------------------------------------------------
          // 🚶 CAMINATA CONTINUA ARTICULADA (FÉMUR L=0.34 Y TIBIA L=0.35 CONSTANTES)
          // ------------------------------------------------------------------
          const phase = manualProgress !== null ? manualProgress * Math.PI * 2 : t * 2.6;
          const bounceY = Math.abs(Math.sin(phase)) * 0.045;
          const swayX = Math.cos(phase) * 0.035;

          // ------------------------------------------------------------------
          // 🚶 CAMINATA DIRECTA GOBERNADA POR LA BALANZA T = (A·B)/(A+B)
          // Si una pierna/tibia es más larga que la otra (e6 != e7), el apoyo en el piso
          // inclina automáticamente la cadera y el Ombligo produciendo COJERA NATURAL.
          // ------------------------------------------------------------------
          const extraIzq = leftLegExtraLengthRef.current;
          const extraDer = rightLegExtraLengthRef.current;
          const lenTibiaIzq = Math.max(0.15, 0.35 + extraIzq);
          const lenTibiaDer = Math.max(0.15, 0.35 + extraDer);

          const stanceIzqWeight = Math.max(0, -Math.sin(phase)); // 1 cuando el pie izquierdo apoya en el suelo
          const stanceDerWeight = Math.max(0, -Math.sin(phase + Math.PI)); // 1 cuando el pie derecho apoya
          const limpVaultY = extraIzq * stanceIzqWeight + extraDer * stanceDerWeight;
          const limpTiltRoll = (extraIzq - extraDer) * (0.65 + 0.35 * Math.sin(phase));

          const ombligoPos = new THREE.Vector3(
            swayX - limpTiltRoll * 0.45,
            bounceY + limpVaultY * 0.85,
            0.08
          );
          livePositions['node_ombligo_origen'] = ombligoPos;

          const pelvisPos = new THREE.Vector3(
            swayX - limpTiltRoll * 0.4,
            -0.18 + bounceY + limpVaultY * 0.85,
            0.08
          );
          livePositions['node_pelvis_cadera'] = pelvisPos;

          const torsoPos = new THREE.Vector3(
            swayX - limpTiltRoll * 0.75,
            0.38 + bounceY + limpVaultY * 0.8,
            0.12
          );
          livePositions['node_torso_pecho'] = torsoPos;

          const headPos = new THREE.Vector3(
            swayX - limpTiltRoll * 1.05,
            0.82 + bounceY + limpVaultY * 0.75,
            0.15
          );
          livePositions['node_cabeza_sol'] = headPos;

          // Caderas Izquierda (n3) y Derecha (n4) con inclinación directa por asimetría de pierna (cojera)
          const hipRollY = Math.sin(phase) * 0.024 + (extraIzq - extraDer) * 0.48;
          const hipYawZ = Math.sin(phase) * 0.032;
          const hipIzq = new THREE.Vector3(
            -0.20 + swayX - limpTiltRoll * 0.35,
            pelvisPos.y - 0.02 + hipRollY,
            pelvisPos.z + hipYawZ
          );
          const hipDer = new THREE.Vector3(
            0.20 + swayX - limpTiltRoll * 0.35,
            pelvisPos.y - 0.02 - hipRollY,
            pelvisPos.z - hipYawZ
          );
          livePositions['node_cadera_izq'] = hipIzq;
          livePositions['node_cadera_der'] = hipDer;

          // Pierna Izquierda (Enlace Fémur e4: A_Izq=0.34, Enlace Tibia e6: B_Izq=lenTibiaIzq)
          const swingIzq = Math.sin(phase) * 0.55;
          const kneeBendIzq = Math.max(0, Math.cos(phase)) * 0.65;
          const rodillaIzqPos = placeChildAtFixedLength(
            hipIzq,
            0,
            -Math.cos(swingIzq),
            Math.sin(swingIzq),
            0.34
          );
          livePositions['node_rodilla_izq'] = rodillaIzqPos;

          const shinAngleIzq = swingIzq - kneeBendIzq;
          const botaIzqPos = placeChildAtFixedLength(
            rodillaIzqPos,
            0,
            -Math.cos(shinAngleIzq),
            Math.sin(shinAngleIzq),
            lenTibiaIzq
          );
          botaIzqPos.y = Math.max(-0.85, botaIzqPos.y);
          livePositions['node_bota_izq'] = botaIzqPos;

          // Pierna Derecha (Enlace Fémur e5: A_Der=0.34, Enlace Tibia e7: B_Der=lenTibiaDer)
          const swingDer = Math.sin(phase + Math.PI) * 0.55;
          const kneeBendDer = Math.max(0, Math.cos(phase + Math.PI)) * 0.65;
          const rodillaDerPos = placeChildAtFixedLength(
            hipDer,
            0,
            -Math.cos(swingDer),
            Math.sin(swingDer),
            0.34
          );
          livePositions['node_rodilla_der'] = rodillaDerPos;

          const shinAngleDer = swingDer - kneeBendDer;
          const botaDerPos = placeChildAtFixedLength(
            rodillaDerPos,
            0,
            -Math.cos(shinAngleDer),
            Math.sin(shinAngleDer),
            lenTibiaDer
          );
          botaDerPos.y = Math.max(-0.85, botaDerPos.y);
          livePositions['node_bota_der'] = botaDerPos;

          // Brazos en contrafase pendular 1..9..1 manteniendo L=0.28
          const hombroDerPos = new THREE.Vector3(0.28 + swayX, torsoPos.y + 0.12, torsoPos.z);
          const hombroIzqPos = new THREE.Vector3(-0.28 + swayX, torsoPos.y + 0.12, torsoPos.z);
          livePositions['node_hombro_der'] = hombroDerPos;
          livePositions['node_hombro_izq'] = hombroIzqPos;

          const armSwingDer = -swingDer * 0.85;
          const codoDerPos = placeChildAtFixedLength(
            hombroDerPos,
            0.35,
            -Math.cos(armSwingDer),
            Math.sin(armSwingDer),
            0.28
          );
          livePositions['node_codo_der'] = codoDerPos;
          livePositions['node_muneca_der'] = placeChildAtFixedLength(
            codoDerPos,
            0.15,
            -Math.cos(armSwingDer + 0.35),
            Math.sin(armSwingDer + 0.35),
            0.28
          );

          const armSwingIzq = -swingIzq * 0.85;
          const codoIzqPos = placeChildAtFixedLength(
            hombroIzqPos,
            -0.35,
            -Math.cos(armSwingIzq),
            Math.sin(armSwingIzq),
            0.28
          );
          livePositions['node_codo_izq'] = codoIzqPos;
          livePositions['node_muneca_izq'] = placeChildAtFixedLength(
            codoIzqPos,
            -0.15,
            -Math.cos(armSwingIzq + 0.35),
            Math.sin(armSwingIzq + 0.35),
            0.28
          );

          // Desplazar sutilmente la grilla del suelo para percibir el avance
          floorGrid.position.z = -((t * 0.45) % 0.4);
          currentArchDegrees = 8;
        } else if (protocol === 'prueba2_empujon_lateral') {
          // ------------------------------------------------------------------
          // 💥 EMPUJÓN LATERAL EN +X -> ZANCADA CAMPO 15 (+0.40u) EN BOTA IZQ
          // ------------------------------------------------------------------
          const pulse = manualProgress !== null ? manualProgress : (Math.sin(t * 2.2) + 1) * 0.5;
          const leanX = -0.18 * pulse;
          livePositions['node_ombligo_origen'].set(leanX * 0.6, -0.04 * pulse, 0);
          livePositions['node_torso_pecho'].set(leanX, 0.36 - 0.04 * pulse, 0);
          livePositions['node_cabeza_sol'].set(leanX * 1.25, 0.80 - 0.05 * pulse, 0.02);
          livePositions['node_pelvis_cadera'].set(leanX * 0.4, -0.20, 0);
          const hipIzq = new THREE.Vector3(-0.20 + leanX * 0.4, -0.20, 0);
          const hipDer = new THREE.Vector3(0.20 + leanX * 0.4, -0.20, 0);
          livePositions['node_cadera_izq'] = hipIzq;
          livePositions['node_cadera_der'] = hipDer;

          const rodillaIzqPos = placeChildAtFixedLength(
            hipIzq,
            -0.55 * pulse,
            -0.85,
            0.1,
            0.34
          );
          livePositions['node_rodilla_izq'] = rodillaIzqPos;
          livePositions['node_bota_izq'] = placeChildAtFixedLength(
            rodillaIzqPos,
            -0.35 * pulse,
            -0.95,
            0,
            0.35
          );
          currentArchDegrees = Math.round(18 * pulse);
        } else if (protocol === 'prueba4_accion_brazo') {
          // ------------------------------------------------------------------
          // 🦾 ACCIÓN DE ATAQUE / PASO DE CABALLO (2:1 -> 26.57°)
          // ------------------------------------------------------------------
          const pulse = manualProgress !== null ? manualProgress : (Math.sin(t * 2.8) + 1) * 0.5;
          const hombroDerPos = livePositions['node_hombro_der'];
          const codoDerPos = placeChildAtFixedLength(
            hombroDerPos,
            0.45,
            0.15 * pulse - 0.3 * (1 - pulse),
            0.85 * pulse,
            0.28
          );
          livePositions['node_codo_der'] = codoDerPos;
          livePositions['node_muneca_der'] = placeChildAtFixedLength(
            codoDerPos,
            0.25,
            0.25 * pulse - 0.2 * (1 - pulse),
            0.95 * pulse,
            0.28
          );
          currentArchDegrees = Math.round(26.57 * pulse);
        }
      } else {
        // Para Lobo 4 Patas o Mano Fractal: aplicar también curvatura / caminata
        const phase = manualProgress !== null ? manualProgress * Math.PI * 2 : t * 2.4;
        if (protocol === 'caida_atras_curvandose' || protocol === 'arco_matrix_retorno') {
          const u = manualProgress !== null ? manualProgress : (Math.sin(t * 1.5) + 1) * 0.5;
          tree.forEach((n) => {
            const p = livePositions[n.id];
            const rotQ = new THREE.Quaternion().setFromAxisAngle(xAxis, u * 0.85);
            p.applyQuaternion(rotQ);
            p.y -= u * 0.25;
            liveQuaternions[n.id].copy(rotQ);
          });
          currentArchDegrees = Math.round(u * 48);
        } else if (protocol === 'prueba1_caminata') {
          if (livePositions['node_bota_izq']) livePositions['node_bota_izq'].z += Math.sin(phase) * 0.22;
          if (livePositions['node_bota_der']) livePositions['node_bota_der'].z -= Math.sin(phase) * 0.22;
          if (livePositions['node_muneca_izq']) livePositions['node_muneca_izq'].z -= Math.sin(phase) * 0.22;
          if (livePositions['node_muneca_der']) livePositions['node_muneca_der'].z += Math.sin(phase) * 0.22;
        }
      }

      // ------------------------------------------------------------------
      // ⚖️ EVALUACIÓN EN VIVO DE LA BALANZA T = (A·B)/(A+B), CUBO COMO GRAVEDAD PROPIA,
      //    PARTÍCULA GRAVITÓN/ANTIGRAVITÓN (MUÑECO DE TRAPO), TENSORES DE TAMBOR (LAVADORA)
      //    Y PISTONES MUSCULARES EXTERNOS CON NODOS DE APOYO PROPIOS
      // ------------------------------------------------------------------
      const extraL = leftLegExtraLengthRef.current;
      const extraR = rightLegExtraLengthRef.current;
      const pushF = externalCubePushForceRef.current;
      const maxStretchP0 = centralPistonMaxStretchRef.current;
      const kDrum = drumSpringKRef.current;
      const cDrum = drumDampingCRef.current;

      const A_L = 0.34;
      const B_L = Math.max(0.15, 0.35 + extraL);
      const T_Izq = (A_L * B_L) / (A_L + B_L);

      const A_R = 0.34;
      const B_R = Math.max(0.15, 0.35 + extraR);
      const T_Der = (A_R * B_R) / (A_R + B_R);

      const netImbalance = (T_Izq - T_Der) * 2.5 + pushF;
      const centralStretch = Math.abs(netImbalance);
      const isTipped = centralStretch > maxStretchP0;

      // Suavizar la transición de caída o recuperación del Cubo Rígido (0 = en pie, 1 = cubo volcado 90° sobre el suelo estático)
      const targetFall = isTipped ? 1.0 : 0.0;
      cubeFallProgressRef.current += (targetFall - cubeFallProgressRef.current) * 0.08;
      const fallProg = cubeFallProgressRef.current;
      const tiltDir = netImbalance >= 0 ? -1 : 1;

      // Ángulo del Horizonte del Cubo respecto al Horizonte Estático del Suelo (0 rad -> ±π/2 rad)
      const cubeRollRad =
        fallProg > 0.01
          ? tiltDir * (fallProg * (Math.PI * 0.5) + (1 - fallProg) * Math.abs(netImbalance) * 0.35)
          : -netImbalance * 0.35;

      // CONDICIÓN 1: SOLO EL SUELO DESPLAZA AL CUBO RÍGIDO (pivote sobre arista inferior X = ±1.25u, Y = -0.85u)
      const cubeQuat = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 0, 1),
        cubeRollRad
      );
      const pivotEdgeX = cubeRollRad <= 0 ? 1.25 : -1.25;
      const cubePivotEdge = new THREE.Vector3(pivotEdgeX, -0.85, 0);
      const cubeOriginOffset = cubePivotEdge
        .clone()
        .sub(cubePivotEdge.clone().applyQuaternion(cubeQuat));

      cageFrameGroup.quaternion.copy(cubeQuat);
      cageFrameGroup.position.copy(cubeOriginOffset);

      // CONDICIÓN 2: PARTÍCULA GRAVITÓN / ANTIGRAVITÓN (Sostén Muscular vs Muñeco de Trapo Ragdoll)
      // Si se apaga la Partícula Gravitón/Antigravitón O si el Cubo se voltea, el esqueleto suelta su postura
      // y pasa a Muñeco de Trapo (Ragdoll) sostenido únicamente por sus pivotes y los Tensores de Tambor del Cubo:
      const isRagdollTarget = !gravitonParticleActiveRef.current || isTipped ? 1.0 : 0.0;
      ragdollBlendRef.current += (isRagdollTarget - ragdollBlendRef.current) * 0.09;
      const ragdoll = ragdollBlendRef.current;

      // Vector de Gravedad Propia dentro del marco del Cubo (al girar el Cubo, el peso tira hacia la pared inferior del Cubo):
      const gCubeLocal = new THREE.Vector3(
        -Math.sin(cubeRollRad),
        -Math.cos(cubeRollRad),
        0
      );

      // Oscilación elástica amortiguada de los Tensores de Tambor de Lavadora (Resorte kDrum + Amortiguador cDrum):
      const drumElasticSag = (0.24 / Math.max(0.18, kDrum)) * ragdoll;
      const drumOscillation =
        Math.sin(now * 0.0055 * Math.sqrt(Math.max(0.2, kDrum))) *
        0.038 *
        Math.max(0.05, 1.0 - cDrum) *
        ragdoll;
      const netDrumDisplacement = gCubeLocal
        .clone()
        .multiplyScalar(drumElasticSag + drumOscillation);

      if (ragdoll > 0.01 && isBiped) {
        // Postura de Muñeco de Trapo (Ragdoll) en coordenadas internas del Cubo respetando largos fijos de huesos (L = cte) en pivotes:
        const ragOmbligo = new THREE.Vector3(0, 0, 0).add(netDrumDisplacement);
        const ragPelvis = placeChildAtFixedLength(
          ragOmbligo,
          gCubeLocal.x * 0.35,
          -0.85 + gCubeLocal.y * 0.25,
          0.18,
          0.18
        );
        const ragTorso = placeChildAtFixedLength(
          ragOmbligo,
          gCubeLocal.x * 0.55,
          0.72 + gCubeLocal.y * 0.35,
          0.32,
          0.38
        );
        const ragCabeza = placeChildAtFixedLength(
          ragTorso,
          gCubeLocal.x * 0.65,
          0.45 + gCubeLocal.y * 0.45,
          0.52,
          0.44
        );

        const ragHombroDer = new THREE.Vector3(
          ragTorso.x + 0.26,
          ragTorso.y + 0.06,
          ragTorso.z
        );
        const ragHombroIzq = new THREE.Vector3(
          ragTorso.x - 0.26,
          ragTorso.y + 0.06,
          ragTorso.z
        );

        const ragCodoDer = placeChildAtFixedLength(
          ragHombroDer,
          0.32 + gCubeLocal.x * 0.75,
          gCubeLocal.y * 0.85 - 0.25,
          0.22,
          0.28
        );
        const ragMunecaDer = placeChildAtFixedLength(
          ragCodoDer,
          0.18 + gCubeLocal.x * 0.85,
          gCubeLocal.y * 0.90 - 0.15,
          0.28,
          0.28
        );

        const ragCodoIzq = placeChildAtFixedLength(
          ragHombroIzq,
          -0.32 + gCubeLocal.x * 0.75,
          gCubeLocal.y * 0.85 - 0.25,
          0.22,
          0.28
        );
        const ragMunecaIzq = placeChildAtFixedLength(
          ragCodoIzq,
          -0.18 + gCubeLocal.x * 0.85,
          gCubeLocal.y * 0.90 - 0.15,
          0.28,
          0.28
        );

        const ragHipIzq = new THREE.Vector3(ragPelvis.x - 0.20, ragPelvis.y - 0.02, ragPelvis.z);
        const ragHipDer = new THREE.Vector3(ragPelvis.x + 0.20, ragPelvis.y - 0.02, ragPelvis.z);

        // En modo Muñeco de Trapo las rodillas se doblan pasivamente por peso mientras los tensores de tambor sostienen:
        const ragRodillaIzq = placeChildAtFixedLength(
          ragHipIzq,
          -0.06 + gCubeLocal.x * 0.65,
          -0.55 + gCubeLocal.y * 0.35,
          0.65,
          0.34
        );
        const ragBotaIzq = placeChildAtFixedLength(
          ragRodillaIzq,
          -0.05 + gCubeLocal.x * 0.55,
          -0.82 + gCubeLocal.y * 0.25,
          -0.42,
          B_L
        );

        const ragRodillaDer = placeChildAtFixedLength(
          ragHipDer,
          0.06 + gCubeLocal.x * 0.65,
          -0.55 + gCubeLocal.y * 0.35,
          0.65,
          0.34
        );
        const ragBotaDer = placeChildAtFixedLength(
          ragRodillaDer,
          0.05 + gCubeLocal.x * 0.55,
          -0.82 + gCubeLocal.y * 0.25,
          -0.42,
          B_R
        );

        const ragMap: Record<string, THREE.Vector3> = {
          node_ombligo_origen: ragOmbligo,
          node_pelvis_cadera: ragPelvis,
          node_torso_pecho: ragTorso,
          node_cabeza_sol: ragCabeza,
          node_hombro_der: ragHombroDer,
          node_hombro_izq: ragHombroIzq,
          node_codo_der: ragCodoDer,
          node_muneca_der: ragMunecaDer,
          node_codo_izq: ragCodoIzq,
          node_muneca_izq: ragMunecaIzq,
          node_cadera_izq: ragHipIzq,
          node_cadera_der: ragHipDer,
          node_rodilla_izq: ragRodillaIzq,
          node_bota_izq: ragBotaIzq,
          node_rodilla_der: ragRodillaDer,
          node_bota_der: ragBotaDer,
        };

        tree.forEach((node) => {
          const p = livePositions[node.id];
          if (!p) return;
          const targetRagPos =
            ragMap[node.id] ||
            new THREE.Vector3(node.node3dX, node.node3dY, node.node3dZ).add(
              netDrumDisplacement
            );
          p.lerp(targetRagPos, ragdoll);

          // Suspensión elástica de cada Tensor del Tambor del Cubo (Resorte kDrum + Amortiguador cDrum):
          if (
            node.hasExternalPiston &&
            node.pistonAnchorX !== undefined &&
            node.pistonAnchorY !== undefined &&
            node.pistonAnchorZ !== undefined
          ) {
            const localAnchor = new THREE.Vector3(
              node.pistonAnchorX,
              node.pistonAnchorY,
              node.pistonAnchorZ
            );
            const tensorPull = Math.min(0.48, kDrum * 0.42) * ragdoll;
            p.lerp(localAnchor, tensorPull);
          }
        });

        stageCaption = isTipped
          ? `🧲 Gravitón Desactivado al Volcar Cubo: Cuerpo en Muñeco de Trapo sostenido por Tensores de Tambor (k=${kDrum.toFixed(2)}, c=${cDrum.toFixed(2)})`
          : `🧲 Partícula Gravitón APAGADA: Cuerpo en Muñeco de Trapo suspendido por Tensores de Tambor del Cubo`;
      }

      // ------------------------------------------------------------------
      // 💪 ACCIÓN DE LOS PISTONES MUSCULARES EXTERNOS CON LARGO ESPECÍFICO (L0) Y NODO DE APOYO PROPIO
      //    (Bíceps, Tríceps, Cuádriceps/Rodilla, Isquiotibial y Pistones Creados por el Usuario)
      // ------------------------------------------------------------------
      const activeMuscles = customMusclePistonsRef.current;
      for (let mIdx = 0; mIdx < activeMuscles.length; mIdx++) {
        const mp = activeMuscles[mIdx];
        if (!mp.isActive) continue;
        const originPos = livePositions[mp.originNodeId];
        const targetPos = livePositions[mp.targetNodeId];
        if (!originPos || !targetPos) continue;

        const deltaL = mp.restLengthL0 - mp.currentTargetLength; // > 0 contrae hacia el Nodo de Apoyo, < 0 extiende
        if (Math.abs(deltaL) > 0.004) {
          const supportLocalPos = new THREE.Vector3(
            originPos.x + mp.supportOffsetX,
            originPos.y + mp.supportOffsetY,
            originPos.z + mp.supportOffsetZ
          );
          const pullStrength = Math.min(
            0.92,
            Math.abs(deltaL) * mp.springStiffnessK * 2.4
          );

          if (mp.intermediateJointId && livePositions[mp.intermediateJointId]) {
            const jointPos = livePositions[mp.intermediateJointId];
            const jointNode = pomponNodeMapRef.current[mp.intermediateJointId];
            const targetNode = pomponNodeMapRef.current[mp.targetNodeId];
            const len1 = jointNode?.fixedLengthL || 0.28;
            const len2 =
              mp.targetNodeId === 'node_bota_izq'
                ? B_L
                : mp.targetNodeId === 'node_bota_der'
                ? B_R
                : targetNode?.fixedLengthL || 0.28;

            if (deltaL > 0) {
              // Contracción hacia el Nodo de Apoyo Externo (ej. Bíceps dobla el brazo hacia +Z o Tríceps extiende hacia -Z)
              const dirToSupport = new THREE.Vector3()
                .subVectors(supportLocalPos, originPos)
                .normalize();
              const curJointDir = new THREE.Vector3()
                .subVectors(jointPos, originPos)
                .normalize()
                .lerp(dirToSupport, pullStrength * 0.65);
              const newJointPos = placeChildAtFixedLength(
                originPos,
                curJointDir.x,
                curJointDir.y,
                curJointDir.z,
                len1
              );
              jointPos.copy(newJointPos);

              const dirTargetToSupport = new THREE.Vector3()
                .subVectors(supportLocalPos, newJointPos)
                .normalize();
              const curTargetDir = new THREE.Vector3()
                .subVectors(targetPos, newJointPos)
                .normalize()
                .lerp(dirTargetToSupport, pullStrength);
              const newTargetPos = placeChildAtFixedLength(
                newJointPos,
                curTargetDir.x,
                curTargetDir.y,
                curTargetDir.z,
                len2
              );
              targetPos.copy(newTargetPos);
            } else {
              // Extensión alejándose del Nodo de Apoyo Externo
              const dirAway = new THREE.Vector3()
                .subVectors(targetPos, supportLocalPos)
                .normalize();
              const curTargetDir = new THREE.Vector3()
                .subVectors(targetPos, jointPos)
                .normalize()
                .lerp(dirAway, pullStrength);
              targetPos.copy(
                placeChildAtFixedLength(
                  jointPos,
                  curTargetDir.x,
                  curTargetDir.y,
                  curTargetDir.z,
                  len2
                )
              );
            }
          } else {
            // Pistón directo entre originNode y targetNode a través del Nodo de Apoyo
            if (deltaL > 0) {
              targetPos.lerp(supportLocalPos, pullStrength * 0.65);
            } else {
              const pushAway = new THREE.Vector3()
                .subVectors(targetPos, supportLocalPos)
                .normalize()
                .multiplyScalar(Math.abs(deltaL) * 0.5);
              targetPos.add(pushAway);
            }
          }
        }
      }

      // ------------------------------------------------------------------
      // 📦 CONDICIÓN ESTRICTA DEL CUBO: SOLO EL CUBO INTERACTÚA CON EL CUERPO
      //    1° Confinamos todos los nodos dentro de las paredes internas del Cubo.
      //    2° Transformamos todos los nodos solidariamente con el giro/desplazamiento del Cubo.
      // ------------------------------------------------------------------
      tree.forEach((node) => {
        const p = livePositions[node.id];
        if (!p) return;

        // Si el usuario acciona manualmente el deslizador de Tensor de Tambor de un nodo:
        if (
          node.hasExternalPiston &&
          typeof node.pistonPullFactor === 'number' &&
          node.pistonPullFactor > 0 &&
          node.pistonAnchorX !== undefined &&
          node.pistonAnchorY !== undefined &&
          node.pistonAnchorZ !== undefined
        ) {
          const localAnchor = new THREE.Vector3(
            node.pistonAnchorX,
            node.pistonAnchorY,
            node.pistonAnchorZ
          );
          p.lerp(localAnchor, node.pistonPullFactor * 0.65);
        }

        // Límites físicos exclusivos de las caras internas del Cubo (X ∈ [-1.14, 1.14], Y ∈ [-0.83, 1.34], Z ∈ [-0.96, 0.90]):
        p.x = Math.max(-1.14, Math.min(1.14, p.x));
        p.y = Math.max(-0.83, Math.min(1.34, p.y));
        p.z = Math.max(-0.96, Math.min(0.90, p.z));

        // Transformación al espacio del Cubo (el Suelo desplaza al Cubo y el Cubo contiene al Cuerpo):
        p.applyQuaternion(cubeQuat).add(cubeOriginOffset);
      });

      fpsFrames++;
      if (now - fpsLastTime >= 500) {
        const measured = Math.min(
          60,
          Math.max(1, Math.round((fpsFrames * 1000) / (now - fpsLastTime)))
        );
        fpsFrames = 0;
        fpsLastTime = now;
        if (measured !== lastReportedFps && fpsBadgeDomRef.current) {
          lastReportedFps = measured;
          fpsBadgeDomRef.current.textContent = `⚡ ${measured} FPS`;
        }
      }

      if (now - lastUiUpdate > 250) {
        if (spineArchDomRef.current) {
          spineArchDomRef.current.textContent = `${currentArchDegrees}°`;
        }
        if (stageCaptionDomRef.current) {
          stageCaptionDomRef.current.textContent = stageCaption;
        }
        lastUiUpdate = now;
      }

      // 2. Actualizar la Curva Visual de la Catenaria Dorsal (Pelvis -> Ombligo -> Torso -> Cabeza)
      if (
        livePositions['node_pelvis_cadera'] &&
        livePositions['node_ombligo_origen'] &&
        livePositions['node_torso_pecho'] &&
        livePositions['node_cabeza_sol']
      ) {
        const catenaryCurve = new THREE.CatmullRomCurve3([
          livePositions['node_pelvis_cadera'],
          livePositions['node_ombligo_origen'],
          livePositions['node_torso_pecho'],
          livePositions['node_cabeza_sol'],
        ]);
        const curvePts = catenaryCurve.getPoints(24);
        spineCurveGeo.setFromPoints(curvePts);
      }

      // 3. Actualizar Nodos, Cúmulos de Píxeles (con rotación solidaria), Huesos (Tipo 2), Cartílagos (Tipo 3) y Tensores del Tambor (Tipo 1)
      // Enrutado en O(1) vía Mapa del Pompón Fractal (pomponNodeMapRef) sin búsquedas lineales .find() ni realocaciones de vectores
      const selectedId = selectedFolderIdRef.current;
      const knotNodeMap = pomponNodeMapRef.current;
      const restVecScratch = new THREE.Vector3();
      const curVecScratch = new THREE.Vector3();

      // Función auxiliar para actualizar los puntos 3D de una espiral de resorte helicoidal entre dos puntos A y B:
      const updateHelicalSpringPoints = (
        lineAttr: THREE.BufferAttribute,
        ptA: THREE.Vector3,
        ptB: THREE.Vector3,
        radius: number,
        turns: number
      ) => {
        const numPts = lineAttr.count;
        const axis = new THREE.Vector3().subVectors(ptB, ptA);
        const len = Math.max(0.001, axis.length());
        const dir = axis.clone().divideScalar(len);
        const refUp = Math.abs(dir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
        const ortho1 = new THREE.Vector3().crossVectors(dir, refUp).normalize();
        const ortho2 = new THREE.Vector3().crossVectors(dir, ortho1).normalize();

        for (let i = 0; i < numPts; i++) {
          const u = i / (numPts - 1);
          const basePt = new THREE.Vector3().lerpVectors(ptA, ptB, u);
          // Extremos rectos en el primer y último 10% del tensor
          const env = u < 0.1 || u > 0.9 ? 0.0 : Math.sin(((u - 0.1) / 0.8) * Math.PI);
          const angle = u * Math.PI * 2 * turns;
          const r = radius * (0.45 + 0.55 * env);
          basePt.addScaledVector(ortho1, Math.cos(angle) * r);
          basePt.addScaledVector(ortho2, Math.sin(angle) * r);
          lineAttr.setXYZ(i, basePt.x, basePt.y, basePt.z);
        }
        lineAttr.needsUpdate = true;
      };

      tree.forEach((node) => {
        const pos = livePositions[node.id];
        if (!pos) return;
        const isSelected = node.id === selectedId;

        // Calcular orientación del segmento hacia su padre en O(1) directo desde el Nudo Central
        let segQuat = liveQuaternions[node.id] || new THREE.Quaternion();
        if (node.parentId && livePositions[node.parentId] && node.id !== 'node_torso_pecho' && node.id !== 'node_cabeza_sol') {
          const parentPos = livePositions[node.parentId];
          const restParent = knotNodeMap[node.parentId];
          if (restParent) {
            restVecScratch
              .set(
                node.node3dX - restParent.node3dX,
                node.node3dY - restParent.node3dY,
                node.node3dZ - restParent.node3dZ
              )
              .normalize();
            curVecScratch.subVectors(pos, parentPos).normalize();
            if (restVecScratch.lengthSq() > 0.001 && curVecScratch.lengthSq() > 0.001) {
              segQuat = segQuat.clone().setFromUnitVectors(restVecScratch, curVecScratch);
            }
          }
        }

        // 3.A. Cúmulo Fiel de Píxeles Holográficos: traslación + orientación solidaria en O(1)
        const cloud = voxelPointClouds[node.id];
        if (cloud) {
          cloud.position.copy(pos);
          cloud.quaternion.copy(segQuat);
          cloud.visible = node.isActive && showHoloPixelsRef.current;
          cloud.material.opacity = isSelected
            ? Math.min(1.0, holoOpacityRef.current + 0.22)
            : holoOpacityRef.current;
        }

        // 3.B. Esfera de Articulación Nodal Interna
        let jointMesh = nodeJointMeshes[node.id];
        if (!jointMesh) {
          const mat = new THREE.MeshStandardMaterial({ metalness: 0.35, roughness: 0.25 });
          jointMesh = new THREE.Mesh(jointSphereGeo, mat);
          internalSkeletonGroup.add(jointMesh);
          nodeJointMeshes[node.id] = jointMesh;
        }
        jointMesh.position.copy(pos);
        const baseRadius = node.level === 0 ? 0.068 : node.level === 1 ? 0.052 : 0.044;
        jointMesh.scale.setScalar(isSelected ? baseRadius * 1.35 : baseRadius);
        jointMesh.visible = node.isActive;

        if (isSelected) {
          jointMesh.material.color.set('#facc15');
          jointMesh.material.emissive.set('#eab308');
          jointMesh.material.emissiveIntensity = 0.85;
        } else if (node.isShadowNode) {
          jointMesh.material.color.set('#10b981');
          jointMesh.material.emissive.set('#059669');
          jointMesh.material.emissiveIntensity = 0.5;
        } else if (node.linkTypeToParent === 'tipo3_cartilago') {
          jointMesh.material.color.set('#f43f5e');
          jointMesh.material.emissive.set('#e11d48');
          jointMesh.material.emissiveIntensity = 0.45;
        } else {
          jointMesh.material.color.set('#38bdf8');
          jointMesh.material.emissive.set('#0284c7');
          jointMesh.material.emissiveIntensity = 0.4;
        }

        // 3.C. Enlaces Internos: Tipo 2 (Hueso Rígido Invariante) o Tipo 3 (Cartílago/Catenaria)
        if (node.parentId && node.linkTypeToParent) {
          const parentPos = livePositions[node.parentId];
          if (parentPos) {
            const linkKey = `${node.parentId}__${node.id}__${node.linkTypeToParent}`;
            let boneGroup = internalBoneMeshes[linkKey];

            if (!boneGroup) {
              boneGroup = new THREE.Group();
              if (node.linkTypeToParent === 'tipo2_hueso') {
                const boneMat = new THREE.MeshStandardMaterial({
                  color: '#fde047',
                  emissive: '#ca8a04',
                  emissiveIntensity: 0.35,
                  metalness: 0.5,
                  roughness: 0.25,
                });
                const shaft = new THREE.Mesh(cylinderUnitGeo, boneMat);
                shaft.scale.set(0.026, 1.0, 0.026);
                boneGroup.add(shaft);
              } else {
                const coreMat = new THREE.MeshStandardMaterial({
                  color: '#fb7185',
                  emissive: '#e11d48',
                  emissiveIntensity: 0.45,
                });
                const coreShaft = new THREE.Mesh(cylinderUnitGeo, coreMat);
                coreShaft.scale.set(0.018, 1.0, 0.018);
                boneGroup.add(coreShaft);

                for (let rIdx = -1.5; rIdx <= 1.5; rIdx += 1.0) {
                  const ring = new THREE.Mesh(torusRingGeo, coreMat);
                  ring.rotation.x = Math.PI * 0.5;
                  ring.position.y = rIdx * 0.22;
                  ring.scale.set(0.036, 0.036, 0.036);
                  boneGroup.add(ring);
                }
              }
              internalSkeletonGroup.add(boneGroup);
              internalBoneMeshes[linkKey] = boneGroup;
            }

            const diff = new THREE.Vector3().subVectors(pos, parentPos);
            const dist = Math.max(0.001, diff.length());
            const mid = new THREE.Vector3().addVectors(parentPos, pos).multiplyScalar(0.5);

            boneGroup.position.copy(mid);
            boneGroup.quaternion.setFromUnitVectors(upVec, diff.clone().normalize());
            boneGroup.scale.set(1, dist, 1);
            boneGroup.visible = node.isActive;
          }
        }

        // 3.D. Enlace Exterior Tipo 1: TENSORES DEL TAMBOR DEL CUBO (Amortiguador + Resorte Elástico tipo Lavadora)
        if (
          node.hasExternalPiston &&
          node.pistonAnchorX !== undefined &&
          node.pistonAnchorY !== undefined &&
          node.pistonAnchorZ !== undefined
        ) {
          // El anclaje del tensor pertenece exclusivamente a las caras/base del Cubo Rígido (cageFrameGroup):
          const anchorPos = new THREE.Vector3(
            node.pistonAnchorX,
            node.pistonAnchorY,
            node.pistonAnchorZ
          )
            .applyQuaternion(cubeQuat)
            .add(cubeOriginOffset);
          let pObj = externalPistonMeshes[node.id];

          if (!pObj) {
            const pGroup = new THREE.Group();
            const isCentralPiston = node.id === 'node_ombligo_origen';

            const socketMat = new THREE.MeshStandardMaterial({
              color: isCentralPiston ? '#facc15' : '#c084fc',
              emissive: isCentralPiston ? '#ca8a04' : '#9333ea',
              emissiveIntensity: 0.65,
            });
            const anchorSocket = new THREE.Mesh(jointSphereGeo, socketMat);
            anchorSocket.scale.setScalar(isCentralPiston ? 0.072 : 0.055);
            pGroup.add(anchorSocket);

            const barrelMat = new THREE.MeshStandardMaterial({
              color: isCentralPiston ? '#f59e0b' : '#a855f7',
              emissive: isCentralPiston ? '#b45309' : '#7e22ce',
              emissiveIntensity: 0.45,
              metalness: 0.65,
              roughness: 0.25,
            });
            const outerBarrel = new THREE.Mesh(cylinderUnitGeo, barrelMat);
            pGroup.add(outerBarrel);

            const rodMat = new THREE.MeshStandardMaterial({
              color: isCentralPiston ? '#fef08a' : '#e9d5ff',
              emissive: isCentralPiston ? '#eab308' : '#c084fc',
              emissiveIntensity: 0.55,
              metalness: 0.8,
              roughness: 0.15,
            });
            const innerRod = new THREE.Mesh(cylinderUnitGeo, rodMat);
            pGroup.add(innerRod);

            const lineGeo = new THREE.BufferGeometry().setFromPoints([anchorPos, pos]);
            const lineMat = new THREE.LineDashedMaterial({
              color: isCentralPiston ? '#fde047' : '#d8b4fe',
              dashSize: 0.05,
              gapSize: 0.03,
            });
            const tensionLine = new THREE.Line(lineGeo, lineMat);
            pGroup.add(tensionLine);

            // Espiral 3D de Resorte Elástico alrededor del amortiguador (Tensor de Tambor de Lavadora):
            const springPtsArray = new Float32Array(32 * 3);
            const springGeo = new THREE.BufferGeometry();
            const springAttr = new THREE.BufferAttribute(springPtsArray, 3);
            springAttr.setUsage(THREE.DynamicDrawUsage);
            springGeo.setAttribute('position', springAttr);
            const springMat = new THREE.LineBasicMaterial({
              color: isCentralPiston ? '#facc15' : '#e879f9',
              transparent: true,
              opacity: 0.88,
            });
            const springHelixLine = new THREE.Line(springGeo, springMat);
            pGroup.add(springHelixLine);

            externalPuppeteerGroup.add(pGroup);
            pObj = {
              group: pGroup,
              anchorSocket,
              outerBarrel,
              innerRod,
              tensionLine,
              springHelixLine,
            };
            externalPistonMeshes[node.id] = pObj;
          }

          pObj.anchorSocket.position.copy(anchorPos);

          const diff = new THREE.Vector3().subVectors(pos, anchorPos);
          const totalDist = Math.max(0.01, diff.length());
          const dir = diff.clone().normalize();
          const quat = new THREE.Quaternion().setFromUnitVectors(upVec, dir);

          const barrelLen = totalDist * 0.42;
          const barrelMid = anchorPos.clone().addScaledVector(dir, barrelLen * 0.5);
          pObj.outerBarrel.position.copy(barrelMid);
          pObj.outerBarrel.quaternion.copy(quat);
          pObj.outerBarrel.scale.set(0.034, barrelLen, 0.034);

          const rodLen = totalDist * 0.85;
          const rodMid = anchorPos.clone().addScaledVector(dir, rodLen * 0.5);
          pObj.innerRod.position.copy(rodMid);
          pObj.innerRod.quaternion.copy(quat);
          pObj.innerRod.scale.set(0.016, rodLen, 0.016);

          const lAttr = pObj.tensionLine.geometry.attributes
            .position as THREE.BufferAttribute;
          lAttr.setXYZ(0, anchorPos.x, anchorPos.y, anchorPos.z);
          lAttr.setXYZ(1, pos.x, pos.y, pos.z);
          lAttr.needsUpdate = true;
          pObj.tensionLine.computeLineDistances();

          const sAttr = pObj.springHelixLine.geometry.attributes
            .position as THREE.BufferAttribute;
          updateHelicalSpringPoints(sAttr, anchorPos, pos, 0.052, 6.5);

          pObj.group.visible = node.isActive;
        }
      });

      // 3.E. Renderizar Pistones Musculares Externos con Largo Específico (L0) y Nodos de Apoyo Propios (Bíceps, Tríceps, Rodilla, etc.)
      Object.values(customMusclePistonMeshes).forEach((mObj) => {
        mObj.group.visible = false;
      });
      for (let mIdx = 0; mIdx < activeMuscles.length; mIdx++) {
        const mp = activeMuscles[mIdx];
        if (!mp.isActive) continue;
        const originWorld = livePositions[mp.originNodeId];
        const targetWorld = livePositions[mp.targetNodeId];
        if (!originWorld || !targetWorld) continue;

        const supportOffsetWorld = new THREE.Vector3(
          mp.supportOffsetX,
          mp.supportOffsetY,
          mp.supportOffsetZ
        ).applyQuaternion(cubeQuat);
        const supportWorld = originWorld.clone().add(supportOffsetWorld);

        let mObj = customMusclePistonMeshes[mp.id];
        if (!mObj) {
          const mGroup = new THREE.Group();

          const supMat = new THREE.MeshStandardMaterial({
            color: mp.colorHex,
            emissive: mp.colorHex,
            emissiveIntensity: 0.75,
          });
          const supportNodeSocket = new THREE.Mesh(jointSphereGeo, supMat);
          supportNodeSocket.scale.setScalar(0.042);
          mGroup.add(supportNodeSocket);

          const strutGeo = new THREE.BufferGeometry().setFromPoints([
            originWorld,
            supportWorld,
          ]);
          const strutMat = new THREE.LineBasicMaterial({
            color: '#fde047',
          });
          const originStrutLine = new THREE.Line(strutGeo, strutMat);
          mGroup.add(originStrutLine);

          const barrelMat = new THREE.MeshStandardMaterial({
            color: mp.colorHex,
            emissive: mp.colorHex,
            emissiveIntensity: 0.4,
            metalness: 0.7,
            roughness: 0.25,
          });
          const outerBarrel = new THREE.Mesh(cylinderUnitGeo, barrelMat);
          mGroup.add(outerBarrel);

          const rodMat = new THREE.MeshStandardMaterial({
            color: '#f8fafc',
            emissive: mp.colorHex,
            emissiveIntensity: 0.35,
            metalness: 0.85,
            roughness: 0.15,
          });
          const innerRod = new THREE.Mesh(cylinderUnitGeo, rodMat);
          mGroup.add(innerRod);

          const springPts = new Float32Array(28 * 3);
          const springGeo = new THREE.BufferGeometry();
          const springAttr = new THREE.BufferAttribute(springPts, 3);
          springAttr.setUsage(THREE.DynamicDrawUsage);
          springGeo.setAttribute('position', springAttr);
          const springMat = new THREE.LineBasicMaterial({
            color: mp.colorHex,
          });
          const springHelixLine = new THREE.Line(springGeo, springMat);
          mGroup.add(springHelixLine);

          externalPuppeteerGroup.add(mGroup);
          mObj = {
            group: mGroup,
            supportNodeSocket,
            originStrutLine,
            outerBarrel,
            innerRod,
            springHelixLine,
          };
          customMusclePistonMeshes[mp.id] = mObj;
        }

        mObj.group.visible = true;
        mObj.supportNodeSocket.position.copy(supportWorld);

        const stAttr = mObj.originStrutLine.geometry.attributes
          .position as THREE.BufferAttribute;
        stAttr.setXYZ(0, originWorld.x, originWorld.y, originWorld.z);
        stAttr.setXYZ(1, supportWorld.x, supportWorld.y, supportWorld.z);
        stAttr.needsUpdate = true;

        const diffM = new THREE.Vector3().subVectors(targetWorld, supportWorld);
        const distM = Math.max(0.01, diffM.length());
        const dirM = diffM.clone().normalize();
        const quatM = new THREE.Quaternion().setFromUnitVectors(upVec, dirM);

        const bLen = distM * 0.48;
        mObj.outerBarrel.position
          .copy(supportWorld)
          .addScaledVector(dirM, bLen * 0.5);
        mObj.outerBarrel.quaternion.copy(quatM);
        mObj.outerBarrel.scale.set(0.025, bLen, 0.025);

        const rLen = distM * 0.92;
        mObj.innerRod.position
          .copy(supportWorld)
          .addScaledVector(dirM, rLen * 0.5);
        mObj.innerRod.quaternion.copy(quatM);
        mObj.innerRod.scale.set(0.013, rLen, 0.013);

        const spAttr = mObj.springHelixLine.geometry.attributes
          .position as THREE.BufferAttribute;
        updateHelicalSpringPoints(spAttr, supportWorld, targetWorld, 0.036, 5.5);
      }

      // 4. Actualizar Sol Interno, Nivel de Burbuja en Ombligo y Polígono de Sombra Focal Doble
      const headNodePos =
        livePositions['node_cabeza_sol'] || new THREE.Vector3(0, 0.82, 0);
      const ombligoPos =
        livePositions['node_ombligo_origen'] || new THREE.Vector3(0, 0, 0);
      const shadowAPos =
        livePositions['node_bota_izq'] || new THREE.Vector3(-0.25, -0.85, 0);
      const shadowBPos =
        livePositions['node_bota_der'] || new THREE.Vector3(0.25, -0.85, 0);

      // El Nivel de Burbuja acompaña al Ombligo
      originMesh.position.copy(ombligoPos);
      bubbleRingXZ.position.copy(ombligoPos);
      bubbleIndicatorMesh.position.set(
        ombligoPos.x + THREE.MathUtils.clamp((headNodePos.x - ombligoPos.x) * 0.35, -0.15, 0.15),
        ombligoPos.y,
        ombligoPos.z + THREE.MathUtils.clamp((headNodePos.z - ombligoPos.z) * 0.35, -0.15, 0.15)
      );

      focalSunMesh.position.set(
        headNodePos.x,
        headNodePos.y + 0.12,
        headNodePos.z + 0.10
      );
      sunHaloMesh.position.copy(focalSunMesh.position);
      sunHaloMesh.lookAt(camera.position);

      const fAttr = focalRaysLines.geometry.attributes
        .position as THREE.BufferAttribute;
      fAttr.setXYZ(
        0,
        focalSunMesh.position.x,
        focalSunMesh.position.y,
        focalSunMesh.position.z
      );
      fAttr.setXYZ(1, ombligoPos.x, ombligoPos.y, ombligoPos.z);
      fAttr.setXYZ(2, ombligoPos.x, ombligoPos.y, ombligoPos.z);
      fAttr.setXYZ(3, shadowAPos.x, -0.87, shadowAPos.z);
      fAttr.setXYZ(4, ombligoPos.x, ombligoPos.y, ombligoPos.z);
      fAttr.setXYZ(5, shadowBPos.x, -0.87, shadowBPos.z);
      fAttr.needsUpdate = true;
      focalRaysLines.computeLineDistances();

      if (showDualShadowRef.current) {
        const minZ = Math.min(shadowAPos.z, shadowBPos.z, headNodePos.z) - 0.18;
        const maxZ = Math.max(shadowAPos.z, shadowBPos.z, ombligoPos.z) + 0.18;
        const padX = 0.16;
        shadowPolyArray[0] = shadowAPos.x - padX;
        shadowPolyArray[1] = 0;
        shadowPolyArray[2] = minZ;
        shadowPolyArray[3] = shadowAPos.x - padX;
        shadowPolyArray[4] = 0;
        shadowPolyArray[5] = maxZ;
        shadowPolyArray[6] = shadowBPos.x + padX;
        shadowPolyArray[7] = 0;
        shadowPolyArray[8] = maxZ;

        shadowPolyArray[9] = shadowAPos.x - padX;
        shadowPolyArray[10] = 0;
        shadowPolyArray[11] = minZ;
        shadowPolyArray[12] = shadowBPos.x + padX;
        shadowPolyArray[13] = 0;
        shadowPolyArray[14] = maxZ;
        shadowPolyArray[15] = shadowBPos.x + padX;
        shadowPolyArray[16] = 0;
        shadowPolyArray[17] = minZ;
        shadowPolyAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, []);

  // Reconstruir cúmulos de vóxeles en O(1) sin destruir el contexto WebGL
  useEffect(() => {
    if (rebuildPixelClustersRef.current) {
      rebuildPixelClustersRef.current();
    }
  }, [activePreset, folderTree]);

  // ============================================================================
  // CLASIFICACIÓN EN CAPAS DE FORMAS ANIDADAS (CABEZA != TORSO != BRAZOS != PIERNAS)
  // ============================================================================
  const getFormGroupForNode = (node: FolderNodeItem): FormGroupCategory => {
    if (node.formGroup) return node.formGroup;
    const id = node.id.toLowerCase();
    if (id.includes('cabeza') || id.includes('sol')) return 'forma_cabeza';
    if (id.includes('torso') || id.includes('pelvis')) return 'forma_torso';
    if (id.includes('hombro_der') || id.includes('codo_der') || id.includes('muneca_der') || id.includes('dedo_anular') || id.includes('dedo_menique')) {
      return 'forma_brazo_der';
    }
    if (id.includes('hombro_izq') || id.includes('codo_izq') || id.includes('muneca_izq') || id.includes('dedo_pulgar') || id.includes('dedo_indice')) {
      return 'forma_brazo_izq';
    }
    if (id.includes('rodilla') || id.includes('bota') || id.includes('pata')) {
      return 'forma_piernas';
    }
    return 'forma_centro';
  };

  const getJointValveForNode = (node: FolderNodeItem): JointValveType => {
    if (node.jointValve) return node.jointValve;
    const id = node.id.toLowerCase();
    if (id.includes('codo') || id.includes('rodilla') || id.includes('punta')) {
      return 'bisagra_unidireccional';
    }
    return 'rotador_360';
  };

  const FORM_GROUP_META: {
    id: FormGroupCategory;
    title: string;
    subtitle: string;
    badgeColor: string;
  }[] = [
    {
      id: 'forma_centro',
      title: '📦 GRUPO 1: CENTRO DE GRAVEDAD (0,0,0)',
      subtitle: 'Origen de equilibrio del personaje · Giro Libre 360°',
      badgeColor: 'border-cyan-400/50 bg-cyan-950/40 text-cyan-200',
    },
    {
      id: 'forma_cabeza',
      title: '📦 GRUPO 2: CABEZA Y ORIENTACIÓN',
      subtitle: 'Pieza superior anidada al Torso · Guía de mirada y eje vertical',
      badgeColor: 'border-sky-400/50 bg-sky-950/40 text-sky-200',
    },
    {
      id: 'forma_torso',
      title: '📦 GRUPO 3: TORSO Y COLUMNA VERTEBRAL',
      subtitle: 'Columna flexible con amortiguación suave',
      badgeColor: 'border-rose-400/50 bg-rose-950/40 text-rose-200',
    },
    {
      id: 'forma_brazo_der',
      title: '📦 GRUPO 4: BRAZO DERECHO',
      subtitle: 'Hombro (Giro 360°) + Codo (Bisagra de 1 Eje · Longitud fija L=0.28)',
      badgeColor: 'border-amber-400/50 bg-amber-950/40 text-amber-200',
    },
    {
      id: 'forma_brazo_izq',
      title: '📦 GRUPO 5: BRAZO IZQUIERDO',
      subtitle: 'Hombro (Giro 360°) + Codo (Bisagra de 1 Eje · Longitud fija L=0.28)',
      badgeColor: 'border-amber-400/50 bg-amber-950/40 text-amber-200',
    },
    {
      id: 'forma_piernas',
      title: '📦 GRUPO 6: PIERNAS Y BASE DE APOYO',
      subtitle: 'Muslo L=0.34 · Pantorrilla L=0.35 · Adaptación automática al piso o escalón',
      badgeColor: 'border-emerald-400/50 bg-emerald-950/40 text-emerald-200',
    },
  ];

  const toggleGroupMinimized = (groupId: string) => {
    setMinimizedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const handleMinimizeAllGroups = (minimize: boolean) => {
    const next: Record<string, boolean> = {};
    FORM_GROUP_META.forEach((g) => {
      next[g.id] = minimize;
    });
    setMinimizedGroups(next);
  };

  // ============================================================================
  // CAMBIO DE MODELO 3D, SUBIDA DE FOTO Y PROTOCOLOS DE MOVIMIENTO POR DEFECTO
  // ============================================================================

  const handleSelectModel = (modelId: PresetModelId) => {
    pushNpcUndoSnapshot(`Cambiar modelo a ${modelId}`);
    setActiveNpcCellSlot(1);
    setActivePreset(modelId);
    setManualPhaseProgress(null);
    actionStartTimeRef.current = performance.now();

    if (modelId === 'humanoide_3d') {
      setCustomImageDataUrl(null);
      const tree = buildHumanoid3DPreset();
      setFolderTree(tree);
      setSelectedFolderId(tree[0].id);
      showToast('🧍 Modelo cargado: Humanoide 3D Articulado.');
    } else if (modelId === 'megaman_v1') {
      setCustomImageDataUrl(null);
      const tree = buildMegaManKineticPreset();
      setFolderTree(tree);
      setSelectedFolderId(tree[0].id);
      showToast('🤖 Modelo cargado: MegaMan_v1 Articulado.');
    } else if (modelId === 'lobo_4patas') {
      setCustomImageDataUrl(null);
      const tree = buildWolfQuadrupedPreset();
      setFolderTree(tree);
      setSelectedFolderId(tree[0].id);
      showToast('🐺 Modelo cargado: Lobo Cuadrúpedo 3D (4 Patas).');
    } else if (modelId === 'mano_fractal') {
      setCustomImageDataUrl(null);
      const tree = buildHandFractalPreset();
      setFolderTree(tree);
      setSelectedFolderId(tree[0].id);
      showToast('✋ Modelo cargado: Mano Articulada (Palma, Dedos y Falanges).');
    }
  };

  const handleUploadCustomImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        pushNpcUndoSnapshot(`Subir imagen ${file.name}`);
        setActiveNpcCellSlot(1);
        setCustomImageDataUrl(reader.result);
        setCustomActorName(file.name.replace(/\.[^/.]+$/, '').toUpperCase());
        setActivePreset('foto_custom');
        const tree = buildHumanoid3DPreset();
        setFolderTree(tree);
        setSelectedFolderId(tree[0].id);
        actionStartTimeRef.current = performance.now();
        showToast(
          `📷 Imagen "${file.name}" vinculada al esqueleto 3D.`
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRunProtocol = (protocol: LabTestProtocol) => {
    setActiveProtocol(protocol);
    setManualPhaseProgress(null);
    actionStartTimeRef.current = performance.now();

    if (protocol === 'caida_y_levantamiento_armonico') {
      setActiveNpcCellSlot(3);
      setCampo15Status('ARCO_CATENARIO_CAIDA');
      setCyclicStep(5);
      setDeltaPhi(0);
      showToast(
        '⚡ Secuencia: Caída con espalda flexible → Apoyo en piso → Impulso de retorno → Equilibrio de pie.'
      );
    } else if (protocol === 'caida_atras_curvandose') {
      setActiveNpcCellSlot(3);
      setCampo15Status('ARCO_CATENARIO_CAIDA');
      setCyclicStep(8);
      setDeltaPhi(-36);
      showToast(
        '🌟 Movimiento Activo: Caída hacia atrás curvando la columna sin deformar el largo de brazos ni piernas.'
      );
    } else if (protocol === 'arco_matrix_retorno') {
      setActiveNpcCellSlot(3);
      setCampo15Status('ARCO_MATRIX_PISTON');
      setCyclicStep(5);
      setDeltaPhi(-24);
      showToast(
        '🌀 Movimiento Activo: Flexión dorsal profunda y recuperación elástica.'
      );
    } else if (protocol === 'prueba1_caminata') {
      setActiveNpcCellSlot(2);
      setCampo15Status('ESTABLE');
      setCyclicStep(7);
      setDeltaPhi(12);
      showToast(
        '🚶 Movimiento Activo: Caminata continua articulada con brazos y piernas en contrafase.'
      );
    } else if (protocol === 'prueba2_empujon_lateral') {
      setActiveNpcCellSlot(2);
      setCampo15Status('ZANCADA_AUXILIO');
      setCyclicStep(4);
      setDeltaPhi(-18);
      showToast(
        '💥 Movimiento Activo: Empujón lateral y paso automático de apoyo para conservar el equilibrio.'
      );
    } else if (protocol === 'prueba4_accion_brazo') {
      setActiveNpcCellSlot(2);
      setCampo15Status('ESTABLE');
      setCyclicStep(2);
      setDeltaPhi(8);
      showToast(
        '🦾 Movimiento Activo: Extensión articulada de brazo.'
      );
    } else {
      setActiveNpcCellSlot(2);
      setCampo15Status('ESTABLE');
      setCyclicStep(1);
      setDeltaPhi(0);
      showToast('⚖️ Postura de reposo centrada en (0,0,0).');
    }
  };

  // Configurador Paso 1: Cambiar Volumen Geométrico de la Pieza (Esfera, Caja, Cilindro)
  const handleUpdateNodeVoxelShape = (
    nodeId: string,
    newShape: 'sphere' | 'box' | 'cylinder'
  ) => {
    pushNpcUndoSnapshot(`Volumen de ${selectedItem.name} -> ${newShape}`);
    setActiveNpcCellSlot(4);
    setFolderTree((prev) =>
      prev.map((item) =>
        item.id === nodeId && item.voxelCluster
          ? {
              ...item,
              voxelCluster: {
                ...item.voxelCluster,
                shape: newShape,
              },
            }
          : item
      )
    );
    showToast(`📦 Volumen de "${selectedItem.name}" cambiado a [${newShape.toUpperCase()}].`);
  };

  // Configurador Paso 2: Cambiar Rigidez del Tramo (Hueso Rígido vs Columna Flexible)
  const handleUpdateNodeLinkType = (nodeId: string, newLink: LinkType) => {
    pushNpcUndoSnapshot(`Rigidez de ${selectedItem.name} -> ${newLink}`);
    setActiveNpcCellSlot(5);
    setFolderTree((prev) =>
      prev.map((item) =>
        item.id === nodeId
          ? {
              ...item,
              linkTypeToParent: newLink,
              internalKineticOp:
                newLink === 'tipo2_hueso'
                  ? `Hueso Rígido de Longitud Fija (L=${item.fixedLengthL ?? 0.30}, sin estiramiento)`
                  : 'Tramo Flexible de Columna (permite arquearse con suavidad)',
            }
          : item
      )
    );
    showToast(
      newLink === 'tipo2_hueso'
        ? `🦴 Tramo configurado como Hueso Rígido (Longitud Fija).`
        : `〰️ Tramo configurado como Columna Flexible (Curvatura Suave).`
    );
  };

  // Configurador Paso 3: Cambiar Tipo de Articulación (Giro Libre 360° vs Bisagra de 1 Eje)
  const handleUpdateJointValve = (nodeId: string, valve: JointValveType) => {
    pushNpcUndoSnapshot(`Articulación de ${selectedItem.name} -> ${valve}`);
    setActiveNpcCellSlot(6);
    setFolderTree((prev) =>
      prev.map((item) =>
        item.id === nodeId
          ? {
              ...item,
              jointValve: valve,
              outputPort:
                valve === 'rotador_360'
                  ? 'Giro Libre 3D en 360° (ideal para Hombro, Cadera o Cuello)'
                  : 'Flexión de 1 Eje con tope anatómico (ideal para Codo, Rodilla o Dedos)',
            }
          : item
      )
    );
    showToast(
      valve === 'rotador_360'
        ? `🔄 Articulación configurada como Giro Libre 360°.`
        : `📐 Articulación configurada como Bisagra de 1 Eje (Codo/Rodilla).`
    );
  };

  const handleUpdatePistonPull = (nodeId: string, pullVal: number) => {
    setFolderTree((prev) =>
      prev.map((item) =>
        item.id === nodeId ? { ...item, pistonPullFactor: pullVal } : item
      )
    );
  };

  const handleUpdateVerbMolecule = (nodeId: string, verb: VerbMoleculeName) => {
    pushNpcUndoSnapshot(`Acción de ${selectedItem.name} -> ${verb}`);
    setActiveNpcCellSlot(7);
    const opMap: Record<VerbMoleculeName, { input: string; op: string; out: string }> = {
      CAMINAR: {
        input: 'Impulso de avance continuo',
        op: 'Alternancia rítmica de zancada manteniendo longitud de pierna fija',
        out: 'Apoyo coordinado de pie izquierdo y derecho en el suelo',
      },
      EQUILIBRAR: {
        input: 'Detección de inclinación o desnivel en el piso',
        op: 'Compensación automática del centro de gravedad (0,0,0)',
        out: 'Estabilidad vertical sin caída',
      },
      FLEXIONAR: {
        input: 'Orden de pliegue en articulación de 1 eje',
        op: 'Doblado de codo, rodilla o falange respetando el tope anatómico',
        out: 'Recogida o impulso mecánico de la extremidad',
      },
      ABSORBER: {
        input: 'Empuje externo o caída hacia atrás',
        op: 'Curvatura progresiva de la columna para amortiguar el impacto',
        out: 'Disipación suave de fuerza sin romper la estructura',
      },
      GOLPEAR: {
        input: 'Activación rápida de tracción frontal',
        op: 'Extensión directa de brazo o pierna hacia el objetivo',
        out: 'Contacto frontal con retorno a guardia',
      },
      RECONOCER: {
        input: 'Orientación de cámara / mirada del personaje',
        op: 'Lectura de altura del terreno y obstáculos cercanos',
        out: 'Adaptación anticipada de la pisada',
      },
    };

    const meta = opMap[verb];
    setFolderTree((prev) =>
      prev.map((item) =>
        item.id === nodeId
          ? {
              ...item,
              verbMolecule: verb,
              inputPort: meta.input,
              internalKineticOp: meta.op,
              outputPort: meta.out,
            }
          : item
      )
    );
    showToast(`🧬 Acción [${verb}] asignada a "${selectedItem.name}".`);
  };

  const handleToggleNodeActive = (id: string) => {
    pushNpcUndoSnapshot(`Mostrar/Ocultar pieza ${id}`);
    setFolderTree((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isActive: !item.isActive } : item))
    );
  };

  const handleResetNpcToDefault = () => {
    pushNpcUndoSnapshot('Restaurar NPC al estado inicial');
    setActiveNpcCellSlot(9);
    const tree =
      activePreset === 'megaman_v1'
        ? buildMegaManKineticPreset()
        : activePreset === 'lobo_4patas'
        ? buildWolfQuadrupedPreset()
        : activePreset === 'mano_fractal'
        ? buildHandFractalPreset()
        : buildHumanoid3DPreset();
    setFolderTree(tree);
    setSelectedFolderId(tree[0].id);
    setUnevenBlockEnabled(false);
    setManualPhaseProgress(null);
    actionStartTimeRef.current = performance.now();
    showToast('🔄 Personaje restaurado a su configuración limpia original.');
  };

  const npcCoordinateFileInputRef = useRef<HTMLInputElement>(null);

  const handleExportNpcCoordinateFile = () => {
    downloadLuctCoordinateFile(
      `npc_${activePreset}`,
      'npc_factory',
      `NPC ${activePreset.toUpperCase()}`,
      {
        activePreset,
        folderTree,
        unevenBlockEnabled,
      },
      {
        activeNpcCellSlot,
      }
    );
    showToast(`💾 Coordenadas del NPC guardadas en archivo .luct local.`);
  };

  const handleImportNpcCoordinateFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const pkg = await readLuctCoordinateFile(file);
      if (pkg.coordinates?.folderTree && Array.isArray(pkg.coordinates.folderTree)) {
        pushNpcUndoSnapshot('Cargar NPC desde archivo .luct');
        setFolderTree(pkg.coordinates.folderTree);
        if (pkg.coordinates.folderTree.length > 0) {
          setSelectedFolderId(pkg.coordinates.folderTree[0].id);
        }
      }
      if (pkg.coordinates?.activePreset) {
        setActivePreset(pkg.coordinates.activePreset);
      }
      showToast(`📂 Coordenadas de NPC cargadas exitosamente desde "${file.name}".`);
    } catch (err: any) {
      showToast(err?.message || 'Error al procesar archivo de coordenadas.');
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleClearNpcBlank = () => {
    pushNpcUndoSnapshot('Limpiar NPC a Blanco');
    const rootItem: FolderNodeItem = {
      id: 'blank_root',
      name: 'Ombligo Origen (0,0,0)',
      type: 'folder',
      level: 0,
      parentId: null,
      formGroup: 'forma_torso',
      node3dX: 0,
      node3dY: 0,
      node3dZ: 0,
      verbMolecule: 'EQUILIBRAR',
      isActive: true,
    };
    setFolderTree([rootItem]);
    setSelectedFolderId('blank_root');
    showToast('🗑️ Estructura NPC limpiada (Lienzo en Blanco).');
  };

  const handleSendBackToHologram = () => {
    const activeVerbs: string[] = Array.from(
      new Set(
        folderTree
          .filter((f) => f.isActive && Boolean(f.verbMolecule))
          .map((f) => String(f.verbMolecule))
      )
    );
    // Capturar snapshot 2D del Robot NPC si no viene de una imagen subida, para vestirlo / darle rostro en 02. Holograma 3D
    let robotSnapshotUrl = customImageDataUrl;
    if (!robotSnapshotUrl && mountRef.current) {
      const glCanvas = mountRef.current.querySelector('canvas');
      if (glCanvas) {
        try {
          robotSnapshotUrl = glCanvas.toDataURL('image/png');
        } catch {
          robotSnapshotUrl = null;
        }
      }
    }
    const exportedVertebrateNodes = folderTree.map((f, idx) => ({
      id: f.id,
      code: `N${idx + 1}`,
      name: f.name.replace(/^📁|^📄/g, '').trim(),
      anatomicalKind: (
        f.formGroup === 'forma_piernas' ||
        f.formGroup === 'forma_brazo_izq' ||
        f.formGroup === 'forma_brazo_der'
          ? 'limb_appendage'
          : f.formGroup === 'forma_cabeza'
          ? 'perspective_sensor'
          : 'vertebra_spine'
      ) as 'vertebra_spine' | 'limb_appendage' | 'perspective_sensor',
      parentId: f.parentId,
      restX: f.node3dX,
      restY: f.node3dY,
      restZ: f.node3dZ,
      actionRadius: 0.22,
      supportRadius: 0.35,
      assignedMotherCellId: 'MC_MOVER' as const,
      assignedVerbWord: f.verbMolecule || 'CAMINAR',
      paraQuePurpose: f.internalKineticOp || 'Preservar estabilidad y marcha con cadera doble',
      phaseOffsetSteps504: (idx * 36) % 504,
      amplitudeScale: 1.0,
    }));

    savePendingNpcToHologramReturn({
      actorName:
        activePreset === 'foto_custom'
          ? customActorName
          : `ROBOT_NPC_${activePreset.toUpperCase()}`,
      sourceType: robotSnapshotUrl ? 'custom_image' : 'preset',
      presetId: activePreset,
      imageDataUrl: robotSnapshotUrl,
      extrusionDepth: incomingTransferMeta?.extrusionDepth ?? 34,
      invertRelief: incomingTransferMeta?.invertRelief ?? false,
      removeBg: incomingTransferMeta?.removeBg ?? true,
      transferredAt: Date.now(),
      transferScope: incomingTransferMeta?.transferScope || 'composite_character',
      targetLayerId: incomingTransferMeta?.targetLayerId,
      anatomicalGroupTag: incomingTransferMeta?.anatomicalGroupTag || 'robot_npc_con_cadera_doble',
      assignedVerbsList: activeVerbs,
      vertebrateNodes: exportedVertebrateNodes,
    });
    onNavigateToPhoto3D();
  };

  const handleSendNpcToStageAndNavigate = () => {
    const activeVerbs: string[] = Array.from(
      new Set(
        folderTree
          .filter((f) => f.isActive && Boolean(f.verbMolecule))
          .map((f) => String(f.verbMolecule))
      )
    );
    const tibiaLeftLen = Number(Math.max(0.15, 0.35 + leftLegExtraLength).toFixed(3));
    const tibiaRightLen = Number(Math.max(0.15, 0.35 + rightLegExtraLength).toFixed(3));
    const motionMode: 'normal_caminar' | 'cojear' | 'caer' | 'esquivar_matrix' =
      activeProtocol === 'arco_matrix_retorno'
        ? 'esquivar_matrix'
        : activeProtocol === 'caida_atras_curvandose' ||
          activeProtocol === 'caida_y_levantamiento_armonico'
        ? 'caer'
        : Math.abs(tibiaLeftLen - tibiaRightLen) > 0.015
        ? 'cojear'
        : 'normal_caminar';

    const stored = getStoredStageActors();
    const npcName =
      (activePreset === 'foto_custom' ? customActorName : `NPC_${activePreset.toUpperCase()}`) +
      ` [${motionMode === 'esquivar_matrix' ? 'MATRIX' : motionMode === 'cojear' ? 'COJEAR' : motionMode === 'caer' ? 'CAER' : 'CAMINAR'}]`;
    const newActor: StageActor = {
      id: `actor_npc_${Date.now()}`,
      name: npcName,
      presetType: 'npc_articulado',
      imageSrc: customImageDataUrl || '',
      renderStyle: 'voxels_v4',
      wireColor: '#22d3ee',
      resolution: 128,
      extrusionFactor: 36,
      shadowThreshold: 18,
      isDualShell: true,
      dualShellMode: 'harmonic_shadow_3_4',
      dualShellOffset: 0.24,
      transparentBg: true,
      pivots: [],
      keyframes: [],
      packedVoxels: incomingTransferMeta?.packedVoxels,
      npcConfig: {
        presetId: activePreset,
        tibiaLeftLen,
        tibiaRightLen,
        motionMode,
        assignedVerbs: activeVerbs,
      },
      posX: 0,
      posY: 0,
      posZ: 0.2,
      rotY: 0,
      scale: 1.15,
      visible: true,
      isAnimPlaying: true,
      animSpeed: 1.0,
    };
    stored.push(newActor);
    saveStageActors(stored);
    onNavigateToStage();
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      if (containerRef.current?.requestFullscreen) {
        containerRef.current
          .requestFullscreen()
          .catch(() => setIsFullscreen((p) => !p));
      } else {
        setIsFullscreen((p) => !p);
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`font-mono text-xs text-slate-100 ${
        isFullscreen
          ? 'fixed inset-0 z-50 overflow-y-auto bg-slate-950 p-4 md:p-6 space-y-4'
          : 'space-y-4'
      }`}
    >
      {/* CABECERA MAESTRA SOBRIA + HISTORIAL DESHACER/REHACER */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-950 via-cyan-950 to-slate-950 border-2 border-cyan-400 shadow-2xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-cyan-400 text-slate-950 font-black text-[11px]">
                03. 🧍‍♂️ HOMBRE BASAL &amp; FÁBRICA DE NPC ARTICULADO (ESTADO 0)
              </span>
              <span
                ref={fpsBadgeDomRef}
                className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-400/70 text-emerald-300 font-black text-[10px]"
              >
                ⚡ 60 FPS
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-cyan-400/50 text-cyan-200 font-bold text-[10px]">
                Células 8+1=9 Activas · Memoria VRAM {vramTierMB} MB
              </span>
            </div>
            <h1 className="text-base sm:text-lg font-black text-white tracking-tight">
              Modelo del Hombre Basal Anatómico (16 Segmentos, Caderas Dobles, Ombligo 0,0,0) y Configurador de NPC
            </h1>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Botones Clásicos: Deshacer / Rehacer / Restaurar */}
            <button
              onClick={handleNpcUndo}
              disabled={undoCount === 0}
              title={`Deshacer último cambio (Ctrl+Z) · ${undoCount} disponibles`}
              className={`px-2.5 py-1.5 rounded-xl border font-black flex items-center gap-1 cursor-pointer transition ${
                undoCount > 0
                  ? 'bg-slate-900 hover:bg-slate-800 border-amber-400/70 text-amber-300 shadow'
                  : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
              }`}
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Deshacer ({undoCount})</span>
            </button>

            <button
              onClick={handleNpcRedo}
              disabled={redoCount === 0}
              title={`Rehacer cambio (Ctrl+Y) · ${redoCount} disponibles`}
              className={`px-2.5 py-1.5 rounded-xl border font-black flex items-center gap-1 cursor-pointer transition ${
                redoCount > 0
                  ? 'bg-slate-900 hover:bg-slate-800 border-emerald-400/70 text-emerald-300 shadow'
                  : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
              }`}
            >
              <Redo2 className="w-3.5 h-3.5" />
              <span>Rehacer ({redoCount})</span>
            </button>

            {/* BOTONES DE COORDENADAS (.LUCT) Y PRIVACIDAD EN TEMA NEÓN CALIPSO */}
            <button
              onClick={handleExportNpcCoordinateFile}
              title="Guardar coordenadas de huesos y pistones en archivo local .luct"
              className="px-2.5 py-1.5 rounded-xl bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-400/80 text-cyan-200 font-bold flex items-center gap-1 cursor-pointer transition shadow"
            >
              <Save className="w-3.5 h-3.5 text-cyan-300" />
              <span>💾 Guardar (.luct)</span>
            </button>

            <button
              onClick={() => npcCoordinateFileInputRef.current?.click()}
              title="Cargar archivo de coordenadas .luct desde tu equipo"
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-500/50 text-cyan-100 font-bold flex items-center gap-1 cursor-pointer transition shadow"
            >
              <FolderOpen className="w-3.5 h-3.5 text-cyan-400" />
              <span>📂 Cargar (.luct)</span>
            </button>
            <input
              ref={npcCoordinateFileInputRef}
              type="file"
              accept=".luct,.json"
              onChange={handleImportNpcCoordinateFile}
              className="hidden"
            />

            <button
              onClick={handleResetNpcToDefault}
              title="Cargar el Hombre Basal Anatómico (Proporción Humana con Cadera Doble)"
              className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-400 hover:from-cyan-400 hover:to-teal-300 text-slate-950 font-black flex items-center gap-1 cursor-pointer transition shadow"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>🧍‍♂️ Restaurar Hombre Basal</span>
            </button>

            <button
              onClick={handleClearNpcBlank}
              title="Limpiar la estructura a un único nodo neutro en blanco"
              className="px-2 py-1.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-500/60 text-rose-200 font-bold flex items-center gap-1 cursor-pointer transition shadow"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-300" />
              <span>🗑️ En Blanco</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadCustomImage}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black flex items-center gap-1.5 cursor-pointer shadow transition"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Subir Foto → Crear NPC</span>
            </button>

            <button
              onClick={toggleFullscreen}
              className="px-3 py-1.5 rounded-xl bg-purple-900/80 hover:bg-purple-800 text-purple-200 border border-purple-500/50 font-black flex items-center gap-1.5 cursor-pointer transition"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
              <span>{isFullscreen ? 'Salir Full Screen' : 'Full Screen'}</span>
            </button>

            <button
              onClick={handleSendBackToHologram}
              title="Pasar este Hombre Basal / NPC a la Hoja 01. Holograma 3D para darle Rostro / Apariencia por capas"
              className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 border border-cyan-200 text-slate-950 font-black flex items-center gap-1.5 cursor-pointer transition shadow"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>
                {incomingTransferMeta?.transferScope === 'single_layer_item'
                  ? '↩ Devolver Pieza a Holograma'
                  : '🔮 Pasar a Holograma 3D (Moldear Rostro/Capas)'}
              </span>
            </button>

            <button
              onClick={handleSendNpcToStageAndNavigate}
              title="Enviar este Hombre Basal / NPC directamente a la Mesa de Trabajo (Teatro & Fotogramas)"
              className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black flex items-center gap-1.5 cursor-pointer shadow transition"
            >
              <span>🎭 Enviar a Mesa de Trabajo (Teatro) →</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {toastMsg && (
          <div className="p-2.5 rounded-xl bg-cyan-400/20 border border-cyan-300 text-cyan-200 font-bold">
            {toastMsg}
          </div>
        )}
      </div>

      {/* PANEL DETALLADO DEL HOMBRE BASAL ANATÓMICO (PROPORCIÓN HUMANA, 16 SEGMENTOS Y POSES BASALES) */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-950 via-emerald-950/35 to-slate-950 border-2 border-emerald-400/60 shadow-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/30 pb-2">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-emerald-300 block">
              🧍‍♂️ MODELO DEL HOMBRE BASAL ANATÓMICO (PROPORCIÓN CANÓNICA DE 8 CABEZAS · OMBLIGO 0,0,0)
            </span>
            <p className="text-[10px] text-slate-300">
              [Base decimal] El Hombre Basal estructura 16 segmentos anatómicos articulados desde el Ombligo (0,0,0) con Caderas Dobles (Izquierda/Derecha), Columna Catenaria Tipo 3 y Pies de Sombra Dual (0.72 + 0.72 = 1.44). Selecciona cualquier segmento anatómico para detallar su volumen o envíalo directo al Teatro.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => {
                handleSelectModel('humanoide_3d');
                setManualPhaseProgress(0.0);
                setIsSimulationRunning(false);
                setToastMsg('🧍‍♂️ Hombre Basal en Postura Anatómica Estado 0 (Reposo Basal).');
              }}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-[10px] cursor-pointer shadow"
            >
              🧘 Postura Basal Estado 0 (Quieto)
            </button>
            <button
              onClick={() => {
                handleSelectModel('humanoide_3d');
                setManualPhaseProgress(null);
                setIsSimulationRunning(true);
                handleRunProtocol('prueba1_caminata');
              }}
              className="px-2.5 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-[10px] cursor-pointer shadow"
            >
              🚶 Marcha Basal (142857)
            </button>
            <button
              onClick={() => {
                handleSelectModel('humanoide_3d');
                setManualPhaseProgress(null);
                setIsSimulationRunning(true);
                handleRunProtocol('caida_y_levantamiento_armonico');
              }}
              className="px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] cursor-pointer shadow"
            >
              ⚡ Reflejo Basal (Caer y Levantarse)
            </button>
            <button
              onClick={handleSendNpcToStageAndNavigate}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-black text-[10px] cursor-pointer shadow"
            >
              🎭 Llevar Hombre Basal a Mesa de Trabajo →
            </button>
          </div>
        </div>

        {/* Mapa rápido de los segmentos anatómicos del Hombre Basal para inspección en 1 clic */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5 text-[10px]">
          {[
            { id: 'node_ombligo_origen', label: '1. Ombligo (0,0,0)', role: 'Centro Gravedad · 37.5% alt' },
            { id: 'node_torso_pecho', label: '2. Tórax & Columna', role: 'Catenaria Tipo 3 · L=0.38u' },
            { id: 'node_cabeza_sol', label: '3. Cráneo / Sol (+Y)', role: '1/8 Canon · Polo Sensorial' },
            { id: 'node_hombro_izq', label: '4. Hombro & Brazo Izq', role: 'Péndulo Fase B · L=0.28u' },
            { id: 'node_hombro_der', label: '5. Hombro & Brazo Der', role: 'Péndulo Fase A · L=0.28u' },
            { id: 'node_cadera_izq', label: '6. Cadera & Fémur Izq', role: 'Pivote Pélvico (-0.13, -0.10)' },
            { id: 'node_cadera_der', label: '7. Cadera & Fémur Der', role: 'Pivote Pélvico (+0.13, -0.10)' },
            { id: 'node_bota_izq', label: '8. Tibias & Pies (A/B)', role: 'Sombra Dual 0.72+0.72=1.44' },
          ].map((seg) => {
            const isSelected = selectedFolderId === seg.id;
            return (
              <button
                key={seg.id}
                onClick={() => {
                  if (activePreset !== 'humanoide_3d') {
                    handleSelectModel('humanoide_3d');
                  }
                  setSelectedFolderId(seg.id);
                }}
                className={`p-2 rounded-xl border text-left cursor-pointer transition ${
                  isSelected
                    ? 'bg-emerald-500/25 border-emerald-300 text-white shadow'
                    : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-emerald-500/50'
                }`}
              >
                <div className="font-black text-emerald-300 truncate">{seg.label}</div>
                <div className="text-[9px] text-slate-400 truncate mt-0.5">{seg.role}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* BARRA SIMBIÓTICA DE CÉLULAS DE PROGRAMA (N1..N9 · 8+1=9) + MEMORIA MÍNIMA COMPARTIDA VRAM */}
      <div className="p-2.5 rounded-2xl bg-slate-950 border border-emerald-500/40 space-y-2 text-[10px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/60 text-emerald-300 font-black">
              🧬 CÉLULAS DE PROGRAMA NPC (8+1=9):
            </span>
            {NPC_FACTORY_PROGRAM_CELLS.map((cell: HologramProgramCellDescriptor) => {
              const isInvoked = cell.slot1to9 === npcSymbioticAudit.activeCell.slot1to9;
              return (
                <button
                  key={cell.cellId}
                  onClick={() => {
                    setActiveNpcCellSlot(cell.slot1to9);
                    if (cell.slot1to9 === 2) handleRunProtocol('prueba1_caminata');
                    if (cell.slot1to9 === 3) handleRunProtocol('caida_y_levantamiento_armonico');
                    if (cell.slot1to9 === 8) {
                      pushNpcUndoSnapshot('Alternar Escalón Dorado de Prueba');
                      setUnevenBlockEnabled((p) => !p);
                    }
                  }}
                  title={`${cell.shortLabel} (${cell.verbMolecule8}) · ${cell.arithmeticProof}`}
                  className={`px-2 py-0.5 rounded border flex items-center gap-1 cursor-pointer transition-all ${
                    isInvoked
                      ? 'bg-cyan-400 text-slate-950 border-white font-black shadow'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-cyan-500/50 hover:text-cyan-200'
                  }`}
                >
                  <span>{cell.iconSymbol}</span>
                  <span>{cell.shortLabel}</span>
                  <span
                    className={`px-1 rounded text-[9px] ${
                      isInvoked ? 'bg-slate-950 text-emerald-300' : 'bg-slate-950/60 text-slate-500'
                    }`}
                  >
                    {isInvoked ? '9°:1' : '9°:0'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-amber-500/50 text-amber-200"
              title={`Pool de Memoria Mínima Compartida VRAM/RAM: ${vramPoolStats.arithmeticProof}`}
            >
              <span className="font-bold text-amber-300">💾 VRAM Mínima Compartida:</span>
              {([16, 32, 64] as SharedVramTierMB[]).map((mb) => (
                <button
                  key={mb}
                  onClick={() => handleSelectVramTier(mb)}
                  className={`px-1.5 py-0.2 rounded text-[9px] font-black cursor-pointer transition ${
                    vramTierMB === mb
                      ? 'bg-amber-400 text-slate-950 shadow'
                      : 'bg-slate-950 text-slate-400 hover:text-amber-200'
                  }`}
                >
                  {mb}MB
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowNpcCellInspector((v) => !v)}
              className="px-2 py-0.5 rounded bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/60 text-emerald-200 font-bold cursor-pointer"
            >
              {showNpcCellInspector ? '▲ Ocultar Detalle Celular' : '▼ Ver Estado de Célula'}
            </button>
          </div>
        </div>

        {showNpcCellInspector && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1.5 border-t border-slate-800">
            <div className="p-2 rounded-lg bg-slate-900 border border-emerald-500/30">
              <div className="font-bold text-emerald-300">[Base decimal] Presupuesto Simbiótico y VRAM</div>
              <div className="text-slate-300">
                Células totales: <strong>{npcSymbioticAudit.totalCells}</strong> (1 activa, {npcSymbioticAudit.dormantCellsCount} en reposo · ahorro {npcSymbioticAudit.symbioticEfficiencyPct}%). Pool VRAM reservado: <strong>{vramPoolStats.totalReservedBytes.toLocaleString()}</strong> bytes ({vramPoolStats.tierMB} MB).
              </div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-cyan-500/30">
              <div className="font-bold text-cyan-300">[Base binaria] Registro de 9 Bits (4:1:3 + 9° Bit)</div>
              <div className="text-slate-300">
                Célula activa ({npcSymbioticAudit.activeCell.shortLabel}):{' '}
                <code className="px-1 rounded bg-slate-950 text-emerald-300 border border-emerald-500/40">
                  {npcSymbioticAudit.activeByte9.binary9ClosureString}
                </code>
              </div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-amber-500/30">
              <div className="font-bold text-amber-300">[Base modular] Cierre dr9 de la Célula</div>
              <div className="text-slate-300">
                Slot {npcSymbioticAudit.activeCell.slot1to9} · Molécula: <strong>{npcSymbioticAudit.activeCell.verbMolecule8}</strong> · Prueba: {npcSymbioticAudit.activeCell.arithmeticProof}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* BARRA 1: SELECTOR DE PERSONAJE 3D, PRUEBAS DE MOVIMIENTO Y ESCALÓN DE PRUEBA (BLOQUE DORADO) */}
      <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-black text-amber-300 uppercase mr-1">
              1. Personaje 3D:
            </span>
            <button
              onClick={() => handleSelectModel('humanoide_3d')}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-black cursor-pointer transition ${
                activePreset === 'humanoide_3d'
                  ? 'bg-cyan-400 text-slate-950 border-white shadow'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              🧍‍♂️ Hombre Basal 3D
            </button>
            <button
              onClick={() => handleSelectModel('megaman_v1')}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-black cursor-pointer transition ${
                activePreset === 'megaman_v1'
                  ? 'bg-blue-500 text-white border-white shadow'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              🤖 Robot Articulado
            </button>
            <button
              onClick={() => handleSelectModel('lobo_4patas')}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-black cursor-pointer transition ${
                activePreset === 'lobo_4patas'
                  ? 'bg-amber-400 text-slate-950 border-white shadow'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              🐺 Cuadrúpedo (4 Patas)
            </button>
            <button
              onClick={() => handleSelectModel('mano_fractal')}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-black cursor-pointer transition ${
                activePreset === 'mano_fractal'
                  ? 'bg-emerald-400 text-slate-950 border-white shadow'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              ✋ Mano Articulada
            </button>
            {customImageDataUrl && (
              <button
                onClick={() => setActivePreset('foto_custom')}
                className={`px-3 py-1.5 rounded-xl border text-[11px] font-black cursor-pointer transition ${
                  activePreset === 'foto_custom'
                    ? 'bg-purple-500 text-white border-white shadow'
                    : 'bg-slate-900 border-purple-500/40 text-purple-300'
                }`}
              >
                📷 {customActorName}
              </button>
            )}
          </div>

          {/* Explicación Clara del Escalón Dorado de Prueba en Piso */}
          <div
            className="flex items-center gap-1.5 flex-wrap bg-slate-900/90 px-2.5 py-1.5 rounded-xl border border-amber-500/40"
            title="El Bloque Dorado es un escalón opcional de prueba en el piso: al activarlo bajo un pie, la rodilla de ese lado se flexiona automáticamente para adaptarse a la altura del obstáculo sin perder el equilibrio."
          >
            <button
              onClick={() => {
                pushNpcUndoSnapshot('Alternar Escalón Dorado de Prueba en Piso');
                setActiveNpcCellSlot(8);
                setUnevenBlockEnabled((p) => !p);
              }}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer transition ${
                unevenBlockEnabled
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              🧱 Escalón de Prueba (Bloque Dorado): {unevenBlockEnabled ? 'ACTIVO' : 'OCULTO'}
            </button>
            {unevenBlockEnabled && (
              <>
                <button
                  onClick={() => {
                    pushNpcUndoSnapshot('Cambiar lado del Escalón Dorado');
                    setUnevenBlockSide((s) => (s === 'left' ? 'right' : 'left'));
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-200 text-[10px] font-bold cursor-pointer border border-amber-500/30"
                >
                  Bajo: {unevenBlockSide === 'left' ? 'Pie Izquierdo' : 'Pie Derecho'}
                </button>
                <div className="flex items-center gap-1 text-[10px] text-amber-200">
                  <span>Altura:</span>
                  {[0.14, 0.22, 0.30].map((hVal) => (
                    <button
                      key={hVal}
                      onClick={() => {
                        pushNpcUndoSnapshot(`Altura escalón ${hVal}`);
                        setUnevenBlockHeight(hVal);
                      }}
                      className={`px-1.5 py-0.5 rounded font-bold cursor-pointer ${
                        unevenBlockHeight === hVal
                          ? 'bg-amber-300 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {hVal.toFixed(2)}u
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Botones Sobrios de Pruebas de Movimiento */}
        <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-black text-cyan-300 uppercase mr-1">
              2. Probar Movimiento:
            </span>
            <button
              onClick={() => handleRunProtocol('prueba1_caminata')}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-black cursor-pointer transition ${
                activeProtocol === 'prueba1_caminata'
                  ? 'bg-emerald-400 text-slate-950 border-white shadow'
                  : 'bg-slate-900 border-emerald-500/40 text-emerald-300 hover:bg-slate-800'
              }`}
            >
              🚶 Caminar
            </button>

            <button
              onClick={() => handleRunProtocol('caida_y_levantamiento_armonico')}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-black cursor-pointer transition ${
                activeProtocol === 'caida_y_levantamiento_armonico'
                  ? 'bg-cyan-400 text-slate-950 border-white shadow'
                  : 'bg-slate-900 border-cyan-400/50 text-cyan-200 hover:bg-slate-800'
              }`}
            >
              ⚡ Caer y Levantarse Solo
            </button>

            <button
              onClick={() => handleRunProtocol('caida_atras_curvandose')}
              className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-bold cursor-pointer transition ${
                activeProtocol === 'caida_atras_curvandose'
                  ? 'bg-rose-500 text-white border-white font-black shadow'
                  : 'bg-slate-900 border-rose-500/40 text-rose-200 hover:bg-slate-800'
              }`}
            >
              🌟 Caída Amortiguada (Espalda Curva)
            </button>

            <button
              onClick={() => handleRunProtocol('arco_matrix_retorno')}
              className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-bold cursor-pointer transition ${
                activeProtocol === 'arco_matrix_retorno'
                  ? 'bg-purple-500 text-white border-white font-black'
                  : 'bg-slate-900 border-purple-500/40 text-purple-300 hover:bg-slate-800'
              }`}
            >
              🌀 Esquiva Dorsal y Retorno
            </button>

            <button
              onClick={() => handleRunProtocol('prueba2_empujon_lateral')}
              className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-bold cursor-pointer transition ${
                activeProtocol === 'prueba2_empujon_lateral'
                  ? 'bg-amber-400 text-slate-950 border-white font-black'
                  : 'bg-slate-900 border-amber-500/40 text-amber-300 hover:bg-slate-800'
              }`}
            >
              💥 Paso Lateral de Equilibrio
            </button>

            <button
              onClick={() => handleRunProtocol('prueba4_accion_brazo')}
              className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-bold cursor-pointer transition ${
                activeProtocol === 'prueba4_accion_brazo'
                  ? 'bg-cyan-400 text-slate-950 border-white font-black'
                  : 'bg-slate-900 border-cyan-500/40 text-cyan-300 hover:bg-slate-800'
              }`}
            >
              🦾 Acción de Brazo
            </button>
          </div>

          {/* Controles de Reproducción y Velocidad */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => {
                setNoLoopMode((p) => !p);
                actionStartTimeRef.current = performance.now();
              }}
              className={`px-2.5 py-1 rounded-lg border text-[10px] font-black cursor-pointer transition ${
                noLoopMode
                  ? 'bg-emerald-400 text-slate-950 border-white shadow'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              {noLoopMode ? '🛑 Ejecutar 1 Vez y Parar' : '🔁 Repetición Continua'}
            </button>

            {[
              { label: '0.3x Lenta', val: 0.3 },
              { label: '0.55x Media', val: 0.55 },
              { label: '1.0x Normal', val: 1.0 },
            ].map((sp) => (
              <button
                key={sp.val}
                onClick={() => {
                  setManualPhaseProgress(null);
                  setSimSpeed(sp.val);
                }}
                className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                  simSpeed === sp.val && manualPhaseProgress === null
                    ? 'bg-amber-400 text-slate-950 border-white font-black'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                {sp.label}
              </button>
            ))}

            <div className="flex items-center gap-1.5 bg-slate-900 px-2.5 py-1 rounded-lg border border-rose-500/40">
              <span className="text-[10px] text-rose-300 font-bold">
                Control Manual:
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={manualPhaseProgress ?? 0.5}
                onChange={(e) => setManualPhaseProgress(parseFloat(e.target.value))}
                className="w-20 accent-rose-400 cursor-pointer"
              />
              {manualPhaseProgress !== null && (
                <button
                  onClick={() => {
                    setManualPhaseProgress(null);
                    actionStartTimeRef.current = performance.now();
                  }}
                  className="text-[9px] text-cyan-300 underline cursor-pointer"
                >
                  Auto
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ═════════════════════════════════════════════════════════════════════════
          BALANZA DE TENSIÓN ESTRUCTURAL T = (A·B)/(A+B), PISTÓN CENTRAL p0, COJERA Y RECETA DE MOLÉCULA DE ACCIONES (n, e, p)
         ═════════════════════════════════════════════════════════════════════════ */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-slate-950 via-indigo-950/60 to-slate-950 border-2 border-amber-400/70 shadow-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[11px]">
              ⚖️ BALANZA T = (A · B) / (A + B) · TENSORES DE TAMBOR (LAVADORA) · PISTONES MUSCULARES
            </span>
            <button
              onClick={() => {
                const next = !gravitonParticleActive;
                setGravitonParticleActive(next);
                showToast(
                  next
                    ? '🧲 Partícula Gravitón/Antigravitón ACTIVADA: Fuerza muscular restaura la postura erguida.'
                    : '🧸 Partícula Gravitón/Antigravitón DESACTIVADA: El cuerpo suelta su postura y pasa a Muñeco de Trapo sostenido por los Tensores del Tambor del Cubo.'
                );
              }}
              className={`px-2.5 py-0.5 rounded-lg font-black text-[10px] border cursor-pointer transition shadow ${
                !structuralBalanceTelemetry.isRagdollMode
                  ? 'bg-emerald-400 text-slate-950 border-white'
                  : 'bg-rose-500 text-white border-white animate-pulse'
              }`}
              title="Activa o desactiva la Partícula Gravitón/Antigravitón que sostiene la fuerza muscular del esqueleto. Al desactivarse (o al volcar el Cubo), el cuerpo se vuelve un Muñeco de Trapo sostenido por sus pivotes y por los Tensores del Tambor."
            >
              {!structuralBalanceTelemetry.isRagdollMode
                ? '🧲 Partícula Gravitón: ACTIVA (Fuerza Muscular Sostiene Postura)'
                : '🧸 Partícula Gravitón: DESACTIVADA (Muñeco de Trapo en Tambor del Cubo)'}
            </button>
            <span className="px-2 py-0.5 rounded bg-purple-950 border border-purple-400/60 text-purple-200 font-bold text-[10px]">
              📦 Solo el Cubo interactúa con el Cuerpo · Giro Cubo: {structuralBalanceTelemetry.cubeHorizonAngleDeg}° · Peso en Cubo: ({structuralBalanceTelemetry.fictitiousGravityX}, {structuralBalanceTelemetry.fictitiousGravityY})
            </span>
            {structuralBalanceTelemetry.hasAsymmetricLimp && (
              <span className="px-2 py-0.5 rounded bg-cyan-950 border border-cyan-400 text-cyan-200 font-bold text-[10px]">
                🦵 Cojera Natural Activa: Inclinación Pélvica {structuralBalanceTelemetry.limpAngleDeg}°
              </span>
            )}
          </div>

          <button
            onClick={() => setShowRecipeAndBalancePanel((v) => !v)}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-400/60 text-amber-200 font-bold text-[10px] cursor-pointer"
          >
            {showRecipeAndBalancePanel
              ? '▲ Plegar Panel de Tensores y Pistones'
              : '▼ Abrir Tensores de Tambor, Gravitón y Pistones Musculares'}
          </button>
        </div>

        {showRecipeAndBalancePanel && (
          <div className="space-y-3 pt-1 border-t border-slate-800">
            {/* FILA 1: LAS 3 LECTURAS DE LA BALANZA + TENSORES DE TAMBOR DEL CUBO (RESORTE k + AMORTIGUADOR c) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
              {/* Tensión Estructural Izquierda */}
              <div className="p-2.5 rounded-xl bg-slate-900/95 border border-cyan-500/40 space-y-1.5">
                <div className="flex items-center justify-between font-black text-cyan-300">
                  <span>1. Tensión Izquierda (n4→e4→n6→e6→n8)</span>
                  <span className="px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-200">
                    T_Izq = {structuralBalanceTelemetry.tensionIzq}u
                  </span>
                </div>
                <div className="text-[10px] text-slate-300">
                  Fórmula: <code>(A_Izq · B_Izq) / (A_Izq + B_Izq)</code> ={' '}
                  <code>
                    ({structuralBalanceTelemetry.femurA_Izq} × {structuralBalanceTelemetry.tibiaB_Izq}) / (
                    {structuralBalanceTelemetry.femurA_Izq} + {structuralBalanceTelemetry.tibiaB_Izq})
                  </code>
                </div>
                <label className="flex items-center justify-between gap-2 pt-1 text-[10px] text-amber-200 font-bold">
                  <span>Largo Tibia/Pie Izq (`e6`): {structuralBalanceTelemetry.tibiaB_Izq.toFixed(2)}u</span>
                  <input
                    type="range"
                    min={-0.14}
                    max={0.20}
                    step={0.02}
                    value={leftLegExtraLength}
                    onChange={(e) => setLeftLegExtraLength(parseFloat(e.target.value))}
                    className="w-28 accent-cyan-400 cursor-pointer"
                  />
                </label>
              </div>

              {/* Pivote Central n1 + Tensores de Tambor de Lavadora (Resorte k + Amortiguador c) */}
              <div className="p-2.5 rounded-xl bg-slate-900/95 border-2 border-amber-400/70 space-y-1.5">
                <div className="flex items-center justify-between font-black text-amber-300">
                  <span>🌀 Tambor del Cubo (`p0..p5` Resorte + Amortiguador)</span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-950 text-amber-200">
                    T_Balanza = {structuralBalanceTelemetry.tensionBalanzaCentral}u
                  </span>
                </div>
                <div className="text-[10px] text-slate-300">
                  Estiramiento Tensor Central <code>p0</code>:{' '}
                  <strong
                    className={
                      structuralBalanceTelemetry.isCubeTipped ? 'text-rose-400' : 'text-emerald-300'
                    }
                  >
                    {structuralBalanceTelemetry.centralPistonStretch}u
                  </strong>{' '}
                  / Límite <code>L_max = {centralPistonMaxStretch.toFixed(2)}u</code>
                </div>
                <div className="flex flex-col gap-1 pt-1">
                  <label className="flex items-center justify-between gap-2 text-[10px] text-rose-200 font-bold">
                    <span>Inclinar/Volcar Cubo (`F`): {externalCubePushForce.toFixed(2)}u</span>
                    <input
                      type="range"
                      min={-0.75}
                      max={0.75}
                      step={0.05}
                      value={externalCubePushForce}
                      onChange={(e) => setExternalCubePushForce(parseFloat(e.target.value))}
                      className="w-28 accent-rose-400 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 text-[10px] text-purple-200 font-bold">
                    <span>Resorte de Tambor (`k`): {drumSpringK.toFixed(2)}</span>
                    <input
                      type="range"
                      min={0.20}
                      max={1.00}
                      step={0.04}
                      value={drumSpringK}
                      onChange={(e) => setDrumSpringK(parseFloat(e.target.value))}
                      className="w-28 accent-purple-400 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 text-[10px] text-cyan-200 font-bold">
                    <span>Amortiguador de Tambor (`c`): {drumDampingC.toFixed(2)}</span>
                    <input
                      type="range"
                      min={0.05}
                      max={0.90}
                      step={0.05}
                      value={drumDampingC}
                      onChange={(e) => setDrumDampingC(parseFloat(e.target.value))}
                      className="w-28 accent-cyan-400 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Tensión Estructural Derecha */}
              <div className="p-2.5 rounded-xl bg-slate-900/95 border border-emerald-500/40 space-y-1.5">
                <div className="flex items-center justify-between font-black text-emerald-300">
                  <span>2. Tensión Derecha (n5→e5→n7→e7→n9)</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-200">
                    T_Der = {structuralBalanceTelemetry.tensionDer}u
                  </span>
                </div>
                <div className="text-[10px] text-slate-300">
                  Fórmula: <code>(A_Der · B_Der) / (A_Der + B_Der)</code> ={' '}
                  <code>
                    ({structuralBalanceTelemetry.femurA_Der} × {structuralBalanceTelemetry.tibiaB_Der}) / (
                    {structuralBalanceTelemetry.femurA_Der} + {structuralBalanceTelemetry.tibiaB_Der})
                  </code>
                </div>
                <label className="flex items-center justify-between gap-2 pt-1 text-[10px] text-amber-200 font-bold">
                  <span>Largo Tibia/Pie Der (`e7`): {structuralBalanceTelemetry.tibiaB_Der.toFixed(2)}u</span>
                  <input
                    type="range"
                    min={-0.14}
                    max={0.20}
                    step={0.02}
                    value={rightLegExtraLength}
                    onChange={(e) => setRightLegExtraLength(parseFloat(e.target.value))}
                    className="w-28 accent-emerald-400 cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* FILA 2: PISTONES MUSCULARES EXTERNOS CON LARGO ESPECÍFICO (L0) Y NODOS DE APOYO PROPIOS (BÍCEPS, TRÍCEPS, RODILLA) */}
            <div className="p-3 rounded-xl bg-slate-900/95 border border-cyan-500/40 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-black text-cyan-300 text-xs">
                    💪 PISTONES MUSCULARES EXTERNOS CON LARGO ESPECÍFICO (L₀) Y NODOS DE APOYO (Bíceps, Tríceps, Rodillas)
                  </span>
                  <p className="text-[10px] text-slate-300">
                    Cada pistón muscular pasa por un <strong>Nodo de Apoyo externo</strong> (esfera luminosa por fuera del hueso) con un largo específico <code>L₀</code>. Acorta el largo actual (<code>L &lt; L₀</code>) para contraer el músculo o alárgalo (<code>L &gt; L₀</code>) para empujar, incluso en modo <strong>Muñeco de Trapo</strong>.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setCustomMusclePistons((prev) =>
                      prev.map((mp) => ({ ...mp, currentTargetLength: mp.restLengthL0 }))
                    );
                    showToast('💪 Todos los pistones musculares restaurados a su largo específico de reposo L₀.');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-400/50 text-cyan-200 text-[10px] font-bold cursor-pointer"
                >
                  ↺ Restaurar Largos L₀
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 text-[10px]">
                {customMusclePistons.map((mp) => {
                  const delta = Number((mp.restLengthL0 - mp.currentTargetLength).toFixed(2));
                  return (
                    <div
                      key={mp.id}
                      className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-black text-white truncate" title={mp.name}>
                          {mp.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() =>
                              setCustomMusclePistons((prev) =>
                                prev.map((item) =>
                                  item.id === mp.id ? { ...item, isActive: !item.isActive } : item
                                )
                              )
                            }
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black cursor-pointer ${
                              mp.isActive
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {mp.isActive ? 'ON' : 'OFF'}
                          </button>
                          {!mp.id.startsWith('mp_') && (
                            <button
                              onClick={() =>
                                setCustomMusclePistons((prev) =>
                                  prev.filter((item) => item.id !== mp.id)
                                )
                              }
                              className="px-1.5 py-0.5 rounded bg-rose-900 text-rose-200 text-[9px] font-bold cursor-pointer"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="text-[9px] text-amber-200 truncate">
                        📍 {mp.supportNodeLabel} · Offset ({mp.supportOffsetX}, {mp.supportOffsetY}, {mp.supportOffsetZ})
                      </div>

                      <div className="flex items-center justify-between text-[9px] text-slate-300">
                        <span>
                          Largo L₀: <strong>{mp.restLengthL0.toFixed(2)}u</strong>
                        </span>
                        <span
                          className={
                            delta > 0.01
                              ? 'text-cyan-300 font-black'
                              : delta < -0.01
                              ? 'text-rose-300 font-black'
                              : 'text-slate-400'
                          }
                        >
                          Actual: {mp.currentTargetLength.toFixed(2)}u (
                          {delta > 0 ? `Contrae -${delta}u` : delta < 0 ? `Extiende +${Math.abs(delta)}u` : 'Reposo'})
                        </span>
                      </div>

                      <input
                        type="range"
                        min={Number(Math.max(0.12, mp.restLengthL0 - 0.28).toFixed(2))}
                        max={Number((mp.restLengthL0 + 0.24).toFixed(2))}
                        step={0.02}
                        value={mp.currentTargetLength}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setCustomMusclePistons((prev) =>
                            prev.map((item) =>
                              item.id === mp.id ? { ...item, currentTargetLength: val } : item
                            )
                          );
                        }}
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                    </div>
                  );
                })}
              </div>

              {/* CREADOR DE NUEVOS PISTONES CON LARGO ESPECÍFICO Y NODOS DE APOYO + AGREGAR NODO ESTRUCTURAL */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800 text-[10px]">
                {/* Formulario 1: Crear Pistón con Largo Específico y Nodo de Apoyo */}
                <div className="p-2.5 rounded-xl bg-slate-950 border border-cyan-500/40 space-y-2">
                  <div className="font-black text-cyan-300">
                    ➕ Crear Nuevo Pistón Muscular con Largo Específico (L₀) y Nodo de Apoyo Externo
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    <input
                      type="text"
                      value={newMpName}
                      onChange={(e) => setNewMpName(e.target.value)}
                      placeholder="Nombre del Pistón"
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[10px]"
                    />
                    <select
                      value={newMpOriginId}
                      onChange={(e) => setNewMpOriginId(e.target.value)}
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-cyan-200 text-[10px]"
                    >
                      {folderTree.map((n) => (
                        <option key={n.id} value={n.id}>
                          Origen: {n.id.replace('node_', '')}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newMpJointId}
                      onChange={(e) => setNewMpJointId(e.target.value)}
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-amber-200 text-[10px]"
                    >
                      <option value="">(Sin Bisagra Intermedia)</option>
                      {folderTree.map((n) => (
                        <option key={n.id} value={n.id}>
                          Pivote: {n.id.replace('node_', '')}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newMpTargetId}
                      onChange={(e) => setNewMpTargetId(e.target.value)}
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-emerald-200 text-[10px]"
                    >
                      {folderTree.map((n) => (
                        <option key={n.id} value={n.id}>
                          Destino: {n.id.replace('node_', '')}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={newMpSupportLabel}
                      onChange={(e) => setNewMpSupportLabel(e.target.value)}
                      placeholder="Etiqueta Nodo Apoyo"
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-amber-200 text-[10px]"
                    />
                    <label className="flex items-center gap-1 bg-slate-900 px-2 py-1 rounded border border-slate-700 text-white">
                      <span>L₀:</span>
                      <input
                        type="number"
                        step={0.04}
                        min={0.15}
                        max={1.4}
                        value={newMpLengthL0}
                        onChange={(e) => setNewMpLengthL0(parseFloat(e.target.value) || 0.5)}
                        className="w-12 bg-transparent text-cyan-300 font-bold"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[9px] text-slate-300">
                      <span>Offset Nodo Apoyo:</span>
                      <label>
                        dX:
                        <input
                          type="number"
                          step={0.04}
                          value={newMpOffsetX}
                          onChange={(e) => setNewMpOffsetX(parseFloat(e.target.value) || 0)}
                          className="w-11 ml-0.5 px-1 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <label>
                        dY:
                        <input
                          type="number"
                          step={0.04}
                          value={newMpOffsetY}
                          onChange={(e) => setNewMpOffsetY(parseFloat(e.target.value) || 0)}
                          className="w-11 ml-0.5 px-1 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <label>
                        dZ:
                        <input
                          type="number"
                          step={0.04}
                          value={newMpOffsetZ}
                          onChange={(e) => setNewMpOffsetZ(parseFloat(e.target.value) || 0)}
                          className="w-11 ml-0.5 px-1 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                    </div>

                    <button
                      onClick={() => {
                        const created: CustomMusclePiston = {
                          id: `custom_mp_${Date.now()}`,
                          name: newMpName.trim() || 'Pistón Personalizado',
                          originNodeId: newMpOriginId,
                          intermediateJointId: newMpJointId || undefined,
                          targetNodeId: newMpTargetId,
                          supportNodeLabel: newMpSupportLabel.trim() || 'Nodo de Apoyo Externo',
                          supportOffsetX: newMpOffsetX,
                          supportOffsetY: newMpOffsetY,
                          supportOffsetZ: newMpOffsetZ,
                          restLengthL0: newMpLengthL0,
                          currentTargetLength: newMpLengthL0,
                          springStiffnessK: newMpStiffnessK,
                          dampingC: 0.25,
                          isActive: true,
                          colorHex: '#38bdf8',
                        };
                        setCustomMusclePistons((prev) => [...prev, created]);
                        showToast(
                          `💪 Pistón "${created.name}" creado con Largo Específico L₀ = ${created.restLengthL0.toFixed(2)}u y Nodo de Apoyo "${created.supportNodeLabel}".`
                        );
                      }}
                      className="px-3 py-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black cursor-pointer shadow"
                    >
                      + Agregar Pistón y Nodo de Apoyo
                    </button>
                  </div>
                </div>

                {/* Formulario 2: Agregar Nuevo Nodo y Soporte Estructural al Cuerpo */}
                <div className="p-2.5 rounded-xl bg-slate-950 border border-amber-500/40 space-y-2">
                  <div className="font-black text-amber-300">
                    🏗️ Agregar Nuevo Nodo y Soporte Estructural al Esqueleto (con Tensor de Tambor Opcional)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    <input
                      type="text"
                      value={newStructNodeName}
                      onChange={(e) => setNewStructNodeName(e.target.value)}
                      placeholder="Nombre del Nodo"
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[10px]"
                    />
                    <select
                      value={newStructParentId}
                      onChange={(e) => setNewStructParentId(e.target.value)}
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-amber-200 text-[10px]"
                    >
                      {folderTree.map((n) => (
                        <option key={n.id} value={n.id}>
                          Padre: {n.id.replace('node_', '')}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newStructLinkType}
                      onChange={(e) => setNewStructLinkType(e.target.value as LinkType)}
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-cyan-200 text-[10px]"
                    >
                      <option value="tipo2_hueso">Soporte Rígido (Hueso)</option>
                      <option value="tipo3_cartilago">Soporte Elástico (Resorte)</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[9px] text-slate-300">
                      <label>
                        dX:
                        <input
                          type="number"
                          step={0.05}
                          value={newStructOffsetX}
                          onChange={(e) => setNewStructOffsetX(parseFloat(e.target.value) || 0)}
                          className="w-11 ml-0.5 px-1 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <label>
                        dY:
                        <input
                          type="number"
                          step={0.05}
                          value={newStructOffsetY}
                          onChange={(e) => setNewStructOffsetY(parseFloat(e.target.value) || 0)}
                          className="w-11 ml-0.5 px-1 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <label>
                        dZ:
                        <input
                          type="number"
                          step={0.05}
                          value={newStructOffsetZ}
                          onChange={(e) => setNewStructOffsetZ(parseFloat(e.target.value) || 0)}
                          className="w-11 ml-0.5 px-1 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <label className="flex items-center gap-1 text-purple-200 font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newStructHasDrumTensor}
                          onChange={(e) => setNewStructHasDrumTensor(e.target.checked)}
                        />
                        <span>Tensor al Cubo</span>
                      </label>
                    </div>

                    <button
                      onClick={() => {
                        pushNpcUndoSnapshot(`Agregar Nodo Estructural ${newStructNodeName}`);
                        const parentNode =
                          folderTree.find((n) => n.id === newStructParentId) || folderTree[0];
                        const nx = Number((parentNode.node3dX + newStructOffsetX).toFixed(2));
                        const ny = Number((parentNode.node3dY + newStructOffsetY).toFixed(2));
                        const nz = Number((parentNode.node3dZ + newStructOffsetZ).toFixed(2));
                        const distL = Number(
                          Math.max(
                            0.12,
                            Math.hypot(newStructOffsetX, newStructOffsetY, newStructOffsetZ)
                          ).toFixed(2)
                        );
                        const newNodeId = `node_struct_${Date.now()}`;
                        const createdNode: FolderNodeItem = {
                          id: newNodeId,
                          name: `📄 [Soporte Estructural] "${newStructNodeName.trim() || 'NODO_APOYO'}"`,
                          type: 'molecule',
                          level: Math.min(3, parentNode.level + 1),
                          parentId: parentNode.id,
                          formGroup: parentNode.formGroup || 'forma_torso',
                          jointValve: 'bisagra_unidireccional',
                          verbMolecule: 'EQUILIBRAR',
                          inputPort: `Soporte estructural desde ${parentNode.id}`,
                          internalKineticOp: `Enlace ${newStructLinkType === 'tipo2_hueso' ? 'Rígido' : 'Elástico'} (L=${distL}u)`,
                          outputPort: 'Punto de anclaje para pistones y tensores del tambor',
                          isActive: true,
                          octant: 1,
                          node3dX: nx,
                          node3dY: ny,
                          node3dZ: nz,
                          linkTypeToParent: newStructLinkType,
                          fixedLengthL: distL,
                          hasExternalPiston: newStructHasDrumTensor,
                          pistonAnchorX: Number(Math.max(-1.2, Math.min(1.2, nx * 1.8)).toFixed(2)),
                          pistonAnchorY: Number(Math.max(-0.85, Math.min(1.42, ny + 0.35)).toFixed(2)),
                          pistonAnchorZ: Number(Math.max(-0.95, Math.min(0.95, nz - 0.45)).toFixed(2)),
                          pistonPullFactor: 0.0,
                          voxelCluster: {
                            shape: 'sphere',
                            sizeX: 0.14,
                            sizeY: 0.14,
                            sizeZ: 0.14,
                            colorHex: '#facc15',
                          },
                        };
                        const updated = [...folderTreeRef.current, createdNode];
                        folderTreeRef.current = updated;
                        setFolderTree(updated);
                        setSelectedFolderId(newNodeId);
                        if (rebuildPixelClustersRef.current) {
                          rebuildPixelClustersRef.current();
                        }
                        showToast(
                          `🏗️ Nodo de Soporte Estructural "${createdNode.name}" agregado en (${nx}, ${ny}, ${nz}) con largo L = ${distL}u.`
                        );
                      }}
                      className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer shadow"
                    >
                      + Agregar Nodo Estructural
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Botones Rápidos de Demostración Directa */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => {
                    setGravitonParticleActive(false);
                    setExternalCubePushForce(0.0);
                    showToast(
                      '🧸 Partícula Gravitón APAGADA: El cuerpo suelta su postura y queda como Muñeco de Trapo suspendido por los Tensores del Tambor (Resorte + Amortiguador).'
                    );
                  }}
                  className="px-2.5 py-1 rounded-lg bg-purple-500 hover:bg-purple-400 text-white font-black text-[10px] cursor-pointer shadow"
                >
                  🧸 Probar Muñeco de Trapo (Apagar Gravitón → Sostienen Tensores de Tambor)
                </button>

                <button
                  onClick={() => {
                    setExternalCubePushForce(0.55);
                    showToast(
                      '💥 Cubo Volcado (90°): El suelo desplaza al Cubo, se apaga el Gravitón y el cuerpo cae como Muñeco de Trapo dentro de la gravedad propia del Cubo.'
                    );
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-black text-[10px] cursor-pointer shadow"
                >
                  💥 Volcar Cubo (Cubo = Gravedad Propia + Muñeco de Trapo)
                </button>

                <button
                  onClick={() => {
                    setLeftLegExtraLength(0.14);
                    setRightLegExtraLength(0.0);
                    setExternalCubePushForce(0.0);
                    setGravitonParticleActive(true);
                    handleRunProtocol('prueba1_caminata');
                    showToast(
                      '🦵 Prueba de Cojera Activa: Tibia Izquierda e6 = 0.49u vs Derecha e7 = 0.35u.'
                    );
                  }}
                  className="px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-[10px] cursor-pointer shadow"
                >
                  🦵 Probar Pie Izquierdo Más Largo (+0.14u → Ver Cojear)
                </button>

                <button
                  onClick={() => {
                    setLeftLegExtraLength(0.0);
                    setRightLegExtraLength(0.0);
                    setExternalCubePushForce(0.0);
                    setGravitonParticleActive(true);
                    setCustomMusclePistons((prev) =>
                      prev.map((mp) => ({ ...mp, currentTargetLength: mp.restLengthL0 }))
                    );
                    showToast('⚖️ Gravitón Activo, Balanza nivelada y Pistones en reposo L₀.');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-[10px] cursor-pointer"
                >
                  ⚖️ Restaurar Gravitón y Levantar Cubo
                </button>
              </div>

              <span className="text-[10px] text-slate-400">
                Receta Universal: <code>n1..n15</code> (Nodos) · <code>e1..e14</code> (Enlaces) ·{' '}
                <code>p0..p5</code> (Tensores de Tambor del Cubo) · <code>mp1..mp4</code> (Pistones Musculares)
              </span>
            </div>
          </div>
        )}
      </div>

      {/* BARRA 2: INTERRUPTORES SOBRIOS DE ELEMENTOS VISIBLES EN ESCENA */}
      <div className="p-3 rounded-2xl bg-slate-900/90 border border-cyan-500/40 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-black text-cyan-300 uppercase">
            👁️ Mostrar en el Visor 3D:
          </span>

          <button
            onClick={() => setShowHoloPixels((p) => !p)}
            className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-black flex items-center gap-1.5 cursor-pointer transition ${
              showHoloPixels
                ? 'bg-cyan-500 text-slate-950 border-white shadow'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            {showHoloPixels ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>Cuerpo Holográfico ({totalVoxelCount} vóxeles)</span>
          </button>

          <button
            onClick={() => setShowInternalSkeleton((p) => !p)}
            className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-black flex items-center gap-1.5 cursor-pointer transition ${
              showInternalSkeleton
                ? 'bg-amber-400 text-slate-950 border-white shadow'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            {showInternalSkeleton ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>Esqueleto Interno (Huesos y Columna)</span>
          </button>

          <button
            onClick={() => setShowExternalPuppeteer((p) => !p)}
            className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-black flex items-center gap-1.5 cursor-pointer transition ${
              showExternalPuppeteer
                ? 'bg-purple-500 text-white border-white shadow'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            {showExternalPuppeteer ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>Guías de Tracción Exterior</span>
          </button>

          <button
            onClick={() => setShowDualShadow((p) => !p)}
            title="Muestra u oculta el indicador superior de orientación y la sombra proyectada en el piso"
            className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-black flex items-center gap-1.5 cursor-pointer transition ${
              showDualShadow
                ? 'bg-emerald-400 text-slate-950 border-white shadow'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            {showDualShadow ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>Guía de Equilibrio y Sombra en Piso</span>
          </button>

          <button
            onClick={() => setShowOctantsBubble((p) => !p)}
            title="Muestra u oculta los ejes cartesianos X/Y/Z alrededor del centro de gravedad (0,0,0)"
            className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-black flex items-center gap-1.5 cursor-pointer transition ${
              showOctantsBubble
                ? 'bg-yellow-400 text-slate-950 border-white shadow'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            {showOctantsBubble ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>Ejes de Centro (0,0,0)</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-300 font-bold">
            Opacidad:
          </span>
          <input
            type="range"
            min={0.15}
            max={1.0}
            step={0.05}
            value={holoOpacity}
            onChange={(e) => setHoloOpacity(parseFloat(e.target.value))}
            className="w-24 accent-cyan-400 cursor-pointer"
          />
          <span className="text-[10px] text-cyan-300 font-black">
            {Math.round(holoOpacity * 100)}%
          </span>
        </div>
      </div>

      {/* GRILLA PRINCIPAL: VISOR 3D (7 COLUMNAS) + CAPAS Y CONFIGURADOR EN 4 PASOS CLAROS (5 COLUMNAS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* COLUMNA IZQUIERDA (7 COLS): VISOR 3D HOLOGRÁFICO INTERACTIVO */}
        <div className="lg:col-span-7 space-y-3">
          <div className="rounded-2xl bg-slate-950 border-2 border-cyan-500/60 overflow-hidden shadow-2xl">
            <div className="px-3.5 py-2 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px]">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  ref={stageCaptionDomRef}
                  className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-black"
                >
                  {harmonicStageText}
                </span>
                <span className="flex items-center gap-1 font-bold text-yellow-300">
                  <span className="w-2 h-2 rounded-full bg-yellow-400 inline-block" />
                  Huesos Rígidos (Largo Fijo)
                </span>
                <span className="flex items-center gap-1 font-bold text-rose-300">
                  <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                  Inclinación Columna: <span ref={spineArchDomRef}>{spineArchDeg}°</span>
                </span>
              </div>

              <button
                onClick={() => setIsSimulationRunning((p) => !p)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 font-black flex items-center gap-1 cursor-pointer"
              >
                {isSimulationRunning ? (
                  <Pause className="w-3 h-3" />
                ) : (
                  <Play className="w-3 h-3" />
                )}
                <span>{isSimulationRunning ? 'Pausar Movimiento' : 'Reanudar Movimiento'}</span>
              </button>
            </div>

            {/* Lienzo 3D */}
            <div
              ref={mountRef}
              className="w-full h-[520px] bg-slate-950 cursor-grab active:cursor-grabbing"
            />

            {/* Resumen Sobrio Inferior del Visor */}
            <div className="p-3 bg-slate-900 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block text-[9px]">
                  COLUMNA VERTEBRAL:
                </span>
                <strong className="text-rose-300">
                  Amortiguación Flexible Activa
                </strong>
              </div>
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block text-[9px]">
                  EXTREMIDADES (BRAZOS/PIERNAS):
                </span>
                <strong className="text-yellow-300">
                  Longitud Fija sin Deformación
                </strong>
              </div>
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block text-[9px]">
                  PIEZA SELECCIONADA:
                </span>
                <strong className="text-cyan-300 truncate block">
                  {selectedItem.name.replace(/^.*?:\s*/, '')}
                </strong>
              </div>
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block text-[9px]">
                  TERRENO / ESCALÓN DE PRUEBA:
                </span>
                <strong className="text-emerald-300">
                  {unevenBlockEnabled
                    ? `Escalón Dorado Activo (+${unevenBlockHeight.toFixed(2)}u)`
                    : 'Piso Plano (Escalón Oculto)'}
                </strong>
              </div>
            </div>
          </div>

          {/* EXPLICACIÓN SOBRIA DE ZONAS DE MOVIMIENTO 3D */}
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="font-black text-cyan-300 text-xs flex items-center gap-1.5 uppercase">
                <Compass className="w-4 h-4 text-cyan-400" />
                <span>Zonas Espaciales de Movimiento 3D del Personaje</span>
              </span>
              <span className="text-[10px] text-slate-400">
                Frente (+Z) · Dorso (-Z) · Izquierda (-X) · Derecha (+X)
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
              {octants.map((oct) => (
                <div
                  key={oct.id}
                  className={`p-2 rounded-lg border ${
                    oct.id <= 4
                      ? 'bg-slate-900/90 border-cyan-500/30 text-cyan-200'
                      : 'bg-slate-900/90 border-purple-500/30 text-purple-200'
                  }`}
                >
                  <div className="flex justify-between font-bold">
                    <span>Zona {oct.id}</span>
                    <span className="text-white text-[9px]">{oct.sign}</span>
                  </div>
                  <div className="text-[9px] opacity-75 truncate">
                    {oct.anatomicalFunction}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* COLUMNA DERECHA (5 COLS): PARTES DEL CUERPO AGRUPADAS + CONFIGURADOR CLARO EN 4 PASOS */}
        <div className="lg:col-span-5 space-y-3">
          {/* 1. PARTES DEL CUERPO AGRUPADAS POR CAPAS */}
          <div className="p-4 rounded-2xl bg-slate-950 border-2 border-cyan-500/50 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="font-black text-white text-xs uppercase flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-cyan-400" />
                <span>Partes del Cuerpo por Capas (Click para Configurar)</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => handleMinimizeAllGroups(true)}
                  className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[9px] font-bold cursor-pointer"
                >
                  [-] Contraer Grupos
                </button>
                <button
                  onClick={() => handleMinimizeAllGroups(false)}
                  className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 text-[9px] font-bold cursor-pointer"
                >
                  [+] Expandir Grupos
                </button>
              </div>
            </div>

            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {FORM_GROUP_META.map((group) => {
                const groupNodes = folderTree.filter(
                  (item) => getFormGroupForNode(item) === group.id
                );
                if (groupNodes.length === 0) return null;
                const isMin = !!minimizedGroups[group.id];
                const hasSelected = groupNodes.some((n) => n.id === selectedFolderId);

                return (
                  <div
                    key={group.id}
                    className={`rounded-xl border transition overflow-hidden ${
                      hasSelected
                        ? 'border-amber-400/80 bg-slate-900/90'
                        : 'border-slate-800 bg-slate-900/40'
                    }`}
                  >
                    <div
                      onClick={() => toggleGroupMinimized(group.id)}
                      className={`px-3 py-2 flex items-center justify-between gap-2 cursor-pointer border-b ${group.badgeColor}`}
                    >
                      <div className="min-w-0">
                        <div className="font-black text-[11px] truncate">
                          {group.title} ({groupNodes.length})
                        </div>
                        <div className="text-[9px] opacity-80 truncate">
                          {group.subtitle}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-slate-950/80 text-white font-black text-[10px] shrink-0">
                        {isMin ? '[+] Abrir' : '[-] Cerrar'}
                      </span>
                    </div>

                    {!isMin && (
                      <div className="p-2 space-y-1.5">
                        {groupNodes.map((item) => {
                          const isSel = item.id === selectedFolderId;
                          const valveType = getJointValveForNode(item);
                          return (
                            <div
                              key={item.id}
                              onClick={() => setSelectedFolderId(item.id)}
                              className={`p-2 rounded-lg border transition cursor-pointer ${
                                isSel
                                  ? 'bg-slate-950 border-amber-400 shadow ring-1 ring-amber-400/50'
                                  : item.isActive
                                  ? 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                                  : 'bg-slate-950 border-rose-950 text-slate-500 opacity-60'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {item.type === 'folder' ? (
                                    <Folder className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                  ) : (
                                    <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                  )}
                                  <span className="font-black text-[10px] text-white truncate">
                                    {item.name}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-slate-800 text-cyan-200 border border-slate-700">
                                    {valveType === 'rotador_360'
                                      ? 'Giro 360°'
                                      : 'Bisagra 1 Eje'}
                                  </span>
                                  {item.linkTypeToParent && (
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[8px] font-black ${
                                        item.linkTypeToParent === 'tipo2_hueso'
                                          ? 'bg-yellow-400/20 text-yellow-300 border border-yellow-400/40'
                                          : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                      }`}
                                    >
                                      {item.linkTypeToParent === 'tipo2_hueso'
                                        ? 'Rígido'
                                        : 'Flexible'}
                                    </span>
                                  )}
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleToggleNodeActive(item.id);
                                    }}
                                    title={item.isActive ? 'Ocultar esta pieza' : 'Mostrar esta pieza'}
                                    className={`w-5 h-5 rounded flex items-center justify-center cursor-pointer ${
                                      item.isActive
                                        ? 'bg-emerald-500 text-slate-950'
                                        : 'bg-rose-900 text-rose-200'
                                    }`}
                                  >
                                    <Power className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. CONFIGURADOR SOBRIO Y CLARO EN 4 PASOS FUNCIONALES */}
          <div className="p-4 rounded-2xl bg-slate-950 border-2 border-amber-400/60 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Sliders className="w-4 h-4 text-amber-400 shrink-0" />
                <h3 className="font-black text-white text-xs uppercase truncate">
                  Configurar Pieza Seleccionada: {selectedItem.name}
                </h3>
              </div>
            </div>

            {/* PASO 1: VOLUMEN 3D DE LA PIEZA */}
            {selectedItem.voxelCluster && (
              <div className="p-2.5 rounded-xl bg-slate-900 border border-cyan-500/40 space-y-1.5">
                <span className="text-[10px] font-black text-cyan-300 block">
                  PASO 1 · Volumen Geométrico de la Pieza:
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'sphere', label: '🔵 Esfera (Cabeza/Nudo)' },
                      { id: 'box', label: '🟦 Caja (Torso/Pie)' },
                      { id: 'cylinder', label: '🟨 Cilindro (Brazo/Pierna)' },
                    ] as const
                  ).map((sh) => (
                    <button
                      key={sh.id}
                      onClick={() =>
                        handleUpdateNodeVoxelShape(selectedItem.id, sh.id)
                      }
                      className={`px-2 py-1.5 rounded-lg border text-[9px] font-black cursor-pointer transition ${
                        selectedItem.voxelCluster?.shape === sh.id
                          ? 'bg-cyan-400 text-slate-950 border-white shadow'
                          : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {sh.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* PASO 2: RIGIDEZ DEL TRAMO (HUESO RÍGIDO vs COLUMNA FLEXIBLE) */}
            {selectedItem.parentId && (
              <div className="p-2.5 rounded-xl bg-slate-900 border border-rose-500/40 space-y-1.5">
                <span className="text-[10px] font-black text-rose-300 block">
                  PASO 2 · Rigidez del Tramo (Unión con la pieza superior):
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() =>
                      handleUpdateNodeLinkType(selectedItem.id, 'tipo2_hueso')
                    }
                    className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-black cursor-pointer transition ${
                      selectedItem.linkTypeToParent === 'tipo2_hueso'
                        ? 'bg-yellow-400 text-slate-950 border-white shadow'
                        : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    🦴 Hueso Rígido (Longitud Fija)
                  </button>
                  <button
                    onClick={() =>
                      handleUpdateNodeLinkType(selectedItem.id, 'tipo3_cartilago')
                    }
                    className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-black cursor-pointer transition ${
                      selectedItem.linkTypeToParent === 'tipo3_cartilago'
                        ? 'bg-rose-500 text-white border-white shadow'
                        : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    〰️ Columna Flexible (Curvatura Suave)
                  </button>
                </div>
              </div>
            )}

            {/* PASO 3: TIPO DE ARTICULACIÓN (GIRO 360° vs BISAGRA DE 1 EJE) */}
            <div className="p-2.5 rounded-xl bg-slate-900 border border-amber-500/40 space-y-1.5">
              <span className="text-[10px] font-black text-amber-300 block">
                PASO 3 · Movimiento de la Articulación:
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() =>
                    handleUpdateJointValve(selectedItem.id, 'rotador_360')
                  }
                  className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-black cursor-pointer transition ${
                    getJointValveForNode(selectedItem) === 'rotador_360'
                      ? 'bg-amber-400 text-slate-950 border-white shadow'
                      : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  🔄 Giro Libre 360° (Hombro/Cadera)
                </button>
                <button
                  onClick={() =>
                    handleUpdateJointValve(
                      selectedItem.id,
                      'bisagra_unidireccional'
                    )
                  }
                  className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-black cursor-pointer transition ${
                    getJointValveForNode(selectedItem) ===
                    'bisagra_unidireccional'
                      ? 'bg-emerald-400 text-slate-950 border-white shadow'
                      : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  📐 Bisagra de 1 Eje (Codo/Rodilla)
                </button>
              </div>
            </div>

            {selectedItem.hasExternalPiston && (
              <div className="p-2.5 rounded-xl bg-purple-950/40 border border-purple-400/50 space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-black text-purple-200">
                    🏗️ Estirar / Mover Extremidad Manualmente:
                  </span>
                  <span className="font-black text-purple-300">
                    {Math.round((selectedItem.pistonPullFactor || 0) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={selectedItem.pistonPullFactor || 0}
                  onChange={(e) =>
                    handleUpdatePistonPull(
                      selectedItem.id,
                      parseFloat(e.target.value)
                    )
                  }
                  className="w-full accent-purple-400 cursor-pointer"
                />
              </div>
            )}

            {/* PASO 4: ACCIÓN O FUNCIÓN DEL NODO */}
            <div className="space-y-1.5">
              <span className="text-[10px] text-emerald-300 font-black block">
                PASO 4 · Asignar Acción de Programa (Verbo Funcional):
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    'CAMINAR',
                    'EQUILIBRAR',
                    'FLEXIONAR',
                    'ABSORBER',
                    'GOLPEAR',
                    'RECONOCER',
                  ] as VerbMoleculeName[]
                ).map((verb) => (
                  <button
                    key={verb}
                    onClick={() => handleUpdateVerbMolecule(selectedItem.id, verb)}
                    className={`px-2 py-1.5 rounded-lg border text-[10px] font-black cursor-pointer transition ${
                      selectedItem.verbMolecule === verb
                        ? 'bg-amber-400 text-slate-950 border-white shadow'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {verb}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 text-[10px]">
              <div className="p-2 rounded-xl bg-slate-900 border border-cyan-500/40">
                <span className="text-[9px] text-cyan-300 font-bold block uppercase">
                  1. Estímulo de Entrada:
                </span>
                <div className="text-white font-bold">{selectedItem.inputPort}</div>
              </div>

              <div className="p-2 rounded-xl bg-slate-900 border border-amber-500/40">
                <span className="text-[9px] text-amber-300 font-bold block uppercase">
                  2. Comportamiento Articular:
                </span>
                <div className="text-amber-300 font-black">
                  {selectedItem.internalKineticOp}
                </div>
              </div>

              <div className="p-2 rounded-xl bg-slate-900 border border-emerald-500/40">
                <span className="text-[9px] text-emerald-300 font-bold block uppercase">
                  3. Resultado en el Personaje:
                </span>
                <div className="text-white font-bold">{selectedItem.outputPort}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

