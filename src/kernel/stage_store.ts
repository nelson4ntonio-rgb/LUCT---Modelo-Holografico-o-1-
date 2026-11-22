/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ProjectionSlotKey, ProjectionSlotState } from './luct_cubic_hologram';

export interface StagePivot {
  id: number;
  name: string;
  role: 'root' | 'limb_left' | 'limb_right' | 'head';
  color: string;
  baseX: number;
  baseY: number;
  baseZ: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  radius: number;
  mode?: 'radial' | 'fractal_points';
  pointIndices?: number[];
  clusterSize?: 1 | 3 | 7;
  couplingType?: 'PERNO_5_CODO' | 'ROTULA_2_HOMBRO';
  ingressMode?: 'ENTRADA_1_CONTRAPESO' | 'ENTRADA_2_PAJARITO_EQUILIBRIO';
}

export interface StageKeyframe {
  id: number;
  label: string;
  pivots: {
    id: number;
    offsetX: number;
    offsetY: number;
    offsetZ: number;
  }[];
}

export interface HologramImageLayer {
  id: string;
  name: string;
  enabled: boolean;
  imageSrc: string;
  posX: number;
  posY: number;
  posZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
  extrusion: number;
  opacity: number;
  transparentBg: boolean;
  invertRelief: boolean;
  renderStyle: 'inherit' | 'voxels_v4' | 'trinary_web' | 'textured' | 'wireframe';
  vigaDiente: 1 | 4 | 2 | 8 | 5 | 7;
}

export type KinematicLawType =
  | 'minimum_jerk'     // Polinomio de Mínimo Esfuerzo (10t^3 - 15t^4 + 6t^5): aceleración y frenado natural continuo
  | 'harmonic_cosine'  // Acople Armónico Cosenoidal: 0.5 * (1 - cos(pi * t))
  | 'linear_direct';   // Vector Lineal Directo de velocidad constante: u(t) = t

export interface KinematicStateNode {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  rotDeg: number;
}

export interface KinematicAgentFlow {
  id: string;
  name: string;
  enabled: boolean;
  targetScope: 'limb_pivot' | 'full_actor';
  targetPivotRole: 'limb_left' | 'limb_right' | 'head' | 'root';
  lawType: KinematicLawType;
  arcSagitta: number;       // 0.0 = línea recta directa pura; != 0 = arco natural anatómico de brazo/péndulo
  durationSeconds: number;  // Duración del trayecto directo de Estado A a Estado B
  loopMode: 'ping_pong' | 'one_way' | 'cycle_states';
  states: KinematicStateNode[];
}

export interface GoteroTransparentNode {
  id: string;
  x: number;
  y: number;
  z: number;
  baseX?: number;
  baseY?: number;
  baseZ?: number;
  anchorVertexIdx: number;
  color: string;
  opacity: number;
  size: number;
  neighborIndices: number[]; // Índices de los nodos vecinos acoplados en la malla
}

export interface NodeUnionEndpoint {
  kind: 'mesh_node' | 'gotero_node';
  type?: 'mesh_node' | 'gotero_node';
  vertexIndex?: number;
  meshIndex?: number;
  goteroId?: string;
}

export interface NodeToNodeUnion {
  id: string;
  from: NodeUnionEndpoint;
  to: NodeUnionEndpoint;
  color: string;
  opacity: number;
}

export interface PackedVoxelCloud {
  positions: number[]; // Coordenadas planas [x, y, z, ...] en [Base 10]
  colors: number[];    // Colores RGB normalizados [r, g, b, ...] en [0..1]
  boneIndices?: number[]; // Índice de hueso madre [0..8] opcional
}

export type NpcMotionMode =
  | 'manual_libre'
  | 'normal_caminar'
  | 'cojear'
  | 'caer'
  | 'esquivar_matrix'
  | 'patada_aerea'
  | 'chilena_gol'
  | 'arquero_estirada';

export interface NpcRuntimeProfile {
  presetId: string;
  tibiaLeftLen: number;
  tibiaRightLen: number;
  motionMode: NpcMotionMode;
  assignedVerbs?: string[];
}

export interface StageActor {
  id: string;
  name: string;
  presetType: string;
  imageSrc: string;
  renderStyle: 'trinary_web' | 'textured' | 'wireframe' | 'voxels_v4';
  wireColor: string;
  resolution: 32 | 64 | 128 | 256 | 384;
  extrusionFactor: number;
  shadowThreshold: number;
  isDualShell: boolean;
  dualShellMode?: 'harmonic_shadow_3_4' | 'forward_shadow_core' | 'catenary_shadow_mask' | 'flat_mirror';
  dualShellOffset?: number;
  catenaryFocusFactor?: number;
  transparentBg: boolean;
  pivots: StagePivot[];
  keyframes: StageKeyframe[];
  // Geometría voxel real empaquetada desde 01. Holograma 3D o 03. NPC para preservar forma y colores
  packedVoxels?: PackedVoxelCloud;
  internalMotionMode?: string;
  // Perfil biomecánico transferido desde 03. Hombre Basal / NPC (cojera por tibia, caída, esquiva Matrix)
  npcConfig?: NpcRuntimeProfile;
  // Herramientas de Diseño de Nodos 3D (Cursor Esférico, Gotero Transparente y Dibujador Nodo a Nodo)
  goteroNodes?: GoteroTransparentNode[];
  nodeUnions?: NodeToNodeUnion[];
  erasedNodeIndices?: number[];
  // Sistema de Capas de Imágenes 3D (Hoja 06 -> Hoja 07)
  imageLayers?: HologramImageLayer[];
  // Ensamblaje multi-perspectiva de cámara (Hoja 06 -> Hoja 07)
  projectionArchitectureMode?: 'catenary_single' | 'cubic_6faces' | 'pyraminx_10faces';
  projectionSlots?: Record<ProjectionSlotKey, ProjectionSlotState>;
  cubicProjectionRadius?: number;
  cubicConvergenceDepth?: number;
  // Propiedades en el Escenario Espacial (Hoja 07 - Mesa de Trabajo)
  posX: number;
  posY: number;
  posZ: number;
  rotY: number; // Rotación en grados
  scale: number;
  visible: boolean;
  isAnimPlaying: boolean;
  animSpeed: number;
  // Agente Cinemático asignado desde Hoja 04 o Hoja 07 para mover el holograma o un brazo de Estado A a Estado B
  assignedAgent?: KinematicAgentFlow;
  // Asignar Visión desde nodo interno al transferir desde 01. Holograma 3D -> 02. Mesa de Trabajo
  visionAssigned?: boolean;
  visionNodeAnchor?: 'head' | 'center' | 'hand' | 'foot';
}

export interface SceneShotKeyframe {
  id: number;
  label: string;
  actorTransforms: {
    actorId: string;
    posX: number;
    posY: number;
    posZ: number;
    rotY: number;
    scale: number;
  }[];
}

export interface NestedCellPart {
  id: string; // e.g. 'mouth_neutral', 'mouth_o', 'mouth_smile', 'eyes_open', 'eyes_wink'
  name: string;
  role: 'mouth' | 'eyes' | 'accessory' | 'head_mask' | 'custom';
  slot: number; // índice o ranura celular 0 a 7
  imageSrc?: string;
  presetType?: string;
  offsetPos?: { x: number; y: number; z: number };
}

export interface SpatialThoughtStepData {
  originEntityName: string;
  originCoords: { x: number; y: number };
  targetEntityName: string;
  targetCoords: { x: number; y: number };
  thoughtStep: 'fijacion_origen' | 'calculo_vector' | 'equilibrio_cinetico' | 'concrecion_meta';
  thoughtDescription: string;
  nestedIndex: number;
  totalNestedSteps: number;
  thoughtPhaseLabel: string;
}

export interface GrammaticalSentenceData {
  subjectPronoun?: string; // Determinante/Pronombre (ej: "El", "Este", "Un")
  subjectNoun: string;    // Núcleo del Sujeto (ej: "botón", "escarabajo", "conmutador")
  subjectMod?: string;     // Modificador / Preposición (ej: "de inicio", "del panel", "reactivo")
  verb: string;           // Verbo: 1 sola palabra única (ej: "reproduce", "equilibra", "conmuta", "navega")
  objectTarget: string;   // Objeto directo / meta (ej: "películas", "centro_de_masa", "desde boton_play hacia boton_apagado")
  objectParam?: string;
  formulaMapping?: {
    s0: string; // Tensión / Entrada (Sujeto)
    k: string;  // Movimiento / Verbo
    e: string;  // Objetivo / Salida
  };
  codeDispatch?: string;  // Invocación determinista O(1)
  timeDelayMs?: number;   // Delay temporal en milisegundos
  spatialThought?: SpatialThoughtStepData; // Pensamiento espacial anidado (conexión Hoja 10 -> Hoja 08)
}

export interface StageCommand {
  id: string;
  frame: number;
  label: string;
  type: 'move_actor' | 'swap_cell_node' | 'frequency_pulse' | 'background_cameo' | 'camera_focus' | 'grammatical_cell';
  actorId: string;
  targetPos?: { x: number; y: number; z: number; rotY: number; scale: number };
  swapNode?: {
    partRole: 'mouth' | 'eyes' | 'accessory';
    activePartId: string;
    variantName: string;
  };
  pulse?: {
    frequencyHz: number; // e.g. 432Hz, 528Hz, 144Hz
    lightIntensity: number; // 0 a 100%
    color: string;
  };
  backgroundAngle?: {
    focalX: number;
    focalY: number;
    focalZ: number;
    depthPerspective: number;
    cameoAngleDeg: number;
  };
  grammaticalSentence?: GrammaticalSentenceData;
}

const STORAGE_KEY_ACTORS = 'luct_stage_actors_v1';
const STORAGE_KEY_SHOTS = 'luct_stage_shots_v1';
const STORAGE_KEY_COMMANDS = 'luct_stage_commands_v1';

export const getStoredStageActors = (): StageActor[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACTORS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter(Boolean).map((a: any, idx: number) => ({
          ...a,
          id: typeof a.id === 'string' && a.id ? a.id : `actor_sanitized_${idx}`,
          name: typeof a.name === 'string' && a.name ? a.name : `Modelo ${idx + 1}`,
          posX: Number.isFinite(a.posX) ? a.posX : 0,
          posY: Number.isFinite(a.posY) ? a.posY : 0,
          posZ: Number.isFinite(a.posZ) ? a.posZ : 0,
          rotY: Number.isFinite(a.rotY) ? a.rotY : 0,
          scale: Number.isFinite(a.scale) && a.scale > 0 ? a.scale : 1.0,
          animSpeed: Number.isFinite(a.animSpeed) && a.animSpeed > 0 ? a.animSpeed : 1.0,
          pivots: Array.isArray(a.pivots) ? a.pivots : [],
          keyframes: Array.isArray(a.keyframes) ? a.keyframes : [],
          packedVoxels:
            a.packedVoxels &&
            Array.isArray(a.packedVoxels.positions) &&
            Array.isArray(a.packedVoxels.colors)
              ? {
                  positions: a.packedVoxels.positions,
                  colors: a.packedVoxels.colors,
                  boneIndices: Array.isArray(a.packedVoxels.boneIndices)
                    ? a.packedVoxels.boneIndices
                    : undefined,
                }
              : undefined,
          internalMotionMode:
            typeof a.internalMotionMode === 'string' ? a.internalMotionMode : undefined,
          npcConfig:
            a.npcConfig && typeof a.npcConfig === 'object'
              ? {
                  presetId: String(a.npcConfig.presetId || 'humanoide_3d'),
                  tibiaLeftLen: Number.isFinite(a.npcConfig.tibiaLeftLen)
                    ? Number(a.npcConfig.tibiaLeftLen)
                    : 0.35,
                  tibiaRightLen: Number.isFinite(a.npcConfig.tibiaRightLen)
                    ? Number(a.npcConfig.tibiaRightLen)
                    : 0.35,
                  motionMode:
                    a.npcConfig.motionMode === 'manual_libre' ||
                    a.npcConfig.motionMode === 'cojear' ||
                    a.npcConfig.motionMode === 'caer' ||
                    a.npcConfig.motionMode === 'esquivar_matrix' ||
                    a.npcConfig.motionMode === 'patada_aerea' ||
                    a.npcConfig.motionMode === 'chilena_gol' ||
                    a.npcConfig.motionMode === 'arquero_estirada'
                      ? a.npcConfig.motionMode
                      : 'normal_caminar',
                  assignedVerbs: Array.isArray(a.npcConfig.assignedVerbs)
                    ? a.npcConfig.assignedVerbs
                    : undefined,
                }
              : undefined,
          visionAssigned: Boolean(a.visionAssigned),
          visionNodeAnchor:
            a.visionNodeAnchor === 'head' ||
            a.visionNodeAnchor === 'hand' ||
            a.visionNodeAnchor === 'foot'
              ? a.visionNodeAnchor
              : 'center',
        }));
      }
    }
  } catch (e) {
    console.warn('Error reading stored stage actors:', e);
  }
  return [];
};

export const saveStageActors = (actors: StageActor[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY_ACTORS, JSON.stringify(actors));
    // Sincronizar también con los planos de escena (shots) existentes para que el nuevo actor aparezca en la película
    const rawShots = localStorage.getItem(STORAGE_KEY_SHOTS);
    if (rawShots) {
      try {
        const parsedShots = JSON.parse(rawShots);
        let shotsChanged = false;
        if (Array.isArray(parsedShots)) {
          parsedShots.forEach((s) => {
            if (!s) return;
            if (!Array.isArray(s.actorTransforms)) {
              s.actorTransforms = [];
              shotsChanged = true;
            }
            actors.forEach((act) => {
              const hasTransform = s.actorTransforms.some((t: any) => t && t.actorId === act.id);
              if (!hasTransform) {
                s.actorTransforms.push({
                  actorId: act.id,
                  posX: act.posX || 0,
                  posY: act.posY || 0,
                  posZ: act.posZ || 0,
                  rotY: act.rotY || 0,
                  scale: act.scale || 1.0,
                });
                shotsChanged = true;
              }
            });
          });
          if (shotsChanged) {
            localStorage.setItem(STORAGE_KEY_SHOTS, JSON.stringify(parsedShots));
          }
        }
      } catch (err) {
        console.warn('Error syncing actor into stored shots:', err);
      }
    }
    window.dispatchEvent(new CustomEvent('luct_stage_actors_updated', { detail: actors }));
  } catch (e) {
    console.warn('Error saving stage actors:', e);
  }
};

export const getStoredSceneShots = (): SceneShotKeyframe[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SHOTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((s: any, idx: number) => ({
          id: s?.id ?? idx + 1,
          label: s?.label ?? `Toma ${idx + 1}`,
          actorTransforms: Array.isArray(s?.actorTransforms)
            ? s.actorTransforms.filter((t: any) => t && typeof t.actorId === 'string')
            : [],
        }));
      }
    }
  } catch (e) {
    console.warn('Error reading stored shots:', e);
  }
  return [];
};

export const saveSceneShots = (shots: SceneShotKeyframe[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY_SHOTS, JSON.stringify(shots));
  } catch (e) {
    console.warn('Error saving scene shots:', e);
  }
};

export const getStoredStageCommands = (): StageCommand[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_COMMANDS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Error reading stored stage commands:', e);
  }
  return [];
};

export const saveStageCommands = (commands: StageCommand[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY_COMMANDS, JSON.stringify(commands));
    window.dispatchEvent(new CustomEvent('luct_stage_commands_updated', { detail: commands }));
  } catch (e) {
    console.warn('Error saving stage commands:', e);
  }
};

const STORAGE_KEY_KINEMATIC_AGENTS = 'luct_kinematic_agents_v1';

export const DEFAULT_KINEMATIC_AGENTS: KinematicAgentFlow[] = [
  {
    id: 'agent_natural_arm_swing',
    name: 'Agente 01 · Brazo Natural (Lado a Lado Mínimo Esfuerzo)',
    enabled: true,
    targetScope: 'limb_pivot',
    targetPivotRole: 'limb_right',
    lawType: 'minimum_jerk',
    arcSagitta: 0.16,
    durationSeconds: 1.4,
    loopMode: 'ping_pong',
    states: [
      { id: 'state_a', label: 'Estado A (Reposo / Abajo Izq)', x: -0.38, y: -0.22, z: 0.08, rotDeg: -35 },
      { id: 'state_b', label: 'Estado B (Extensión / Arriba Der)', x: 0.42, y: 0.34, z: 0.32, rotDeg: 45 },
    ],
  },
  {
    id: 'agent_direct_stage_glide',
    name: 'Agente 02 · Trayecto Directo en Escenario (Estado A ↔ Estado B)',
    enabled: true,
    targetScope: 'full_actor',
    targetPivotRole: 'root',
    lawType: 'minimum_jerk',
    arcSagitta: 0.0,
    durationSeconds: 2.2,
    loopMode: 'ping_pong',
    states: [
      { id: 'state_a', label: 'Estado A (Flanco Izquierdo)', x: -3.5, y: 0.0, z: 0.0, rotDeg: -20 },
      { id: 'state_b', label: 'Estado B (Flanco Derecho)', x: 3.5, y: 0.0, z: 0.0, rotDeg: 20 },
    ],
  },
  {
    id: 'agent_harmonic_pendulum',
    name: 'Agente 03 · Arco Armónico de Extremidad Izquierda',
    enabled: true,
    targetScope: 'limb_pivot',
    targetPivotRole: 'limb_left',
    lawType: 'harmonic_cosine',
    arcSagitta: 0.22,
    durationSeconds: 1.6,
    loopMode: 'ping_pong',
    states: [
      { id: 'state_a', label: 'Estado A (Cierre Interior)', x: 0.25, y: -0.15, z: 0.10, rotDeg: 15 },
      { id: 'state_b', label: 'Estado B (Apertura Lateral)', x: -0.46, y: 0.30, z: 0.35, rotDeg: -50 },
    ],
  },
];

export const getStoredKinematicAgents = (): KinematicAgentFlow[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_KINEMATIC_AGENTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter(Boolean).map((ag: any, idx: number) => {
          const fallback = DEFAULT_KINEMATIC_AGENTS[idx % DEFAULT_KINEMATIC_AGENTS.length];
          const validStates =
            Array.isArray(ag.states) && ag.states.length >= 2
              ? ag.states.map((st: any, sIdx: number) => ({
                  id: typeof st?.id === 'string' ? st.id : `state_${sIdx}`,
                  label: typeof st?.label === 'string' ? st.label : `Estado ${sIdx === 0 ? 'A' : 'B'}`,
                  x: Number.isFinite(st?.x) ? Number(st.x) : fallback.states[sIdx % 2].x,
                  y: Number.isFinite(st?.y) ? Number(st.y) : fallback.states[sIdx % 2].y,
                  z: Number.isFinite(st?.z) ? Number(st.z) : fallback.states[sIdx % 2].z,
                  rotDeg: Number.isFinite(st?.rotDeg) ? Number(st.rotDeg) : fallback.states[sIdx % 2].rotDeg,
                }))
              : fallback.states;
          return {
            id: typeof ag.id === 'string' && ag.id ? ag.id : fallback.id,
            name: typeof ag.name === 'string' && ag.name ? ag.name : fallback.name,
            enabled: typeof ag.enabled === 'boolean' ? ag.enabled : true,
            targetScope: ag.targetScope === 'full_actor' || ag.targetScope === 'limb_pivot' ? ag.targetScope : fallback.targetScope,
            targetPivotRole:
              ag.targetPivotRole === 'limb_left' ||
              ag.targetPivotRole === 'limb_right' ||
              ag.targetPivotRole === 'head' ||
              ag.targetPivotRole === 'root'
                ? ag.targetPivotRole
                : fallback.targetPivotRole,
            lawType:
              ag.lawType === 'minimum_jerk' || ag.lawType === 'harmonic_cosine' || ag.lawType === 'linear_direct'
                ? ag.lawType
                : fallback.lawType,
            arcSagitta: Number.isFinite(ag.arcSagitta) ? Number(ag.arcSagitta) : fallback.arcSagitta,
            durationSeconds: Number.isFinite(ag.durationSeconds) && ag.durationSeconds >= 0.15 ? Number(ag.durationSeconds) : fallback.durationSeconds,
            loopMode:
              ag.loopMode === 'ping_pong' || ag.loopMode === 'one_way' || ag.loopMode === 'cycle_states'
                ? ag.loopMode
                : fallback.loopMode,
            states: validStates,
          };
        });
      }
    }
  } catch (e) {
    console.warn('Error reading kinematic agents:', e);
  }
  return DEFAULT_KINEMATIC_AGENTS;
};

export const saveKinematicAgents = (agents: KinematicAgentFlow[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY_KINEMATIC_AGENTS, JSON.stringify(agents));
    window.dispatchEvent(new CustomEvent('luct_kinematic_agents_updated', { detail: agents }));
  } catch (e) {
    console.warn('Error saving kinematic agents:', e);
  }
};

// ============================================================================
// PRESET HUMANOIDE BIOMÉTRICO: MOTOR BOOLEANO DE VERBOS (LATIR / RESPIRAR)
// Y COMPENSACIÓN HOMEOSTÁTICA DEL SISTEMA DE RESCATE DE LA REINA
// ============================================================================

export type HomeostaticOutcomeVerdict =
  | 'VICTORIA_CAMPO_15'
  | 'DUDA_EQUILIBRIO_MARGINAL'
  | 'COLAPSO_DECLARADO';

export interface Campo15ThermalState {
  // Carga instantánea frente al tope modular del Campo 15 (0+1+2+3+4+5 = 15 en [Base 10], 1111 en [Base 2])
  campo15Load: number;                // 0.0 .. 20.0 (umbral de activación = 15.0)
  campo15Ceiling: 15;                 // Tope estructural constante = 15
  campo15Active: boolean;             // true cuando campo15Load >= 15.0 o cuando bloquea salto por fiebre/baja reserva
  jumpBlockedByCampo15: boolean;      // true cuando el Campo 15 evita el salto y desvía el pulso a temperatura
  jumpSuppressionFactor: number;      // 0.0 (salto 100% bloqueado -> calor) .. 1.0 (salto libre)
  bodyTemperatureC: number;           // Temperatura corporal [Base 10]: 36.50 °C basal .. 41.80 °C crítica
  thermalDissipationPct: number;      // 0 .. 100 % de disipación térmica del pulso en las células
  pulseToHeatFluxCPerSec: number;     // °C/s inyectados por disipación del pulso bloqueado en Campo 15
  // Peaje energético del Sistema de Rescate de la Reina y compensación pulmonar fuera del Campo 15
  basalMetabolicDrainPctPerSec: number; // Gasto basal + movimiento (%/s)
  lungCoolingDrainPctPerSec: number;    // Gasto extra del pulmón compensando fuera del Campo 15 (%/s)
  queenTollDrainPctPerSec: number;      // Peaje de energía basal que paga la Reina al rescatar (%/s)
  totalEnergyDrainPctPerSec: number;    // Gasto total neto de reserva celular (%/s)
  // Energía Basal Observable en Vitalidad Celular y Contenedor de Hambre de Vector 37 (Regla CV3: 2000 vs 2500)
  equilibriumContainerUnits: 2000 | 2500; // Capacidad de Equilibrio CV3: 2000 u (1998+2) o 2500 u (50^2)
  basalEnergyUnits: number;           // Energía Basal Observable en Vitalidad Celular (0 .. 2000 o 2500 u)
  hungerDeficitUnits: number;         // Vacío de Hambre dentro del contenedor: H = E_eq - E_basal
  vector37HungerSteps: number;        // Escalones de Hambre en Vector 37: V_37 = H / 37.0
  vector37MaxSteps: number;           // Capacidad total en múltiplos de 37 (54.05 en 2000; 67.57 en 2500)
  vector37ModRemainder: number;       // Residuo modular de Hambre en [Base Modular] mod 37
  pulseEquilibriumGuideFactor: number;// Factor guía del contenedor Vector 37 que equilibra los pulsos (0.65 .. 1.00)
  // Estado global de las células (Cuerpo, Ancla, Pulmones, Corazón) y Veredicto Homeostático
  globalCellVitalityNorm: number;     // 0.0 (colapso) .. 1.0 (plenitud energética celular)
  isCollapsed: boolean;               // true cuando energyReservePct <= 0% -> COLAPSO DECLARADO
  verdict: HomeostaticOutcomeVerdict; // VICTORIA_CAMPO_15 | DUDA_EQUILIBRIO_MARGINAL | COLAPSO_DECLARADO
  verdictLabel: string;               // Descripción legible del desenlace actual
}

export interface BooleanVerbEvaluation {
  // Verbos primarios procesados como estados booleanos (true = 1, false = 0)
  VERBO_RESPIRAR: boolean;            // true (1) = Expansión/Inspiración pulmonar; false (0) = Contracción o Paro
  VERBO_LATIR: boolean;               // true (1) = Sístole/Impulso cardíaco activo; false (0) = Diástole o Paro
  VERBO_VIBRAR_SALTAR: boolean;       // true (1) = Flujo vertical de píxeles activo (+1 impulso / -1 caída)
  POLARIDAD_POSITIVA: boolean;        // true (1) = Polaridad +1 (Subida); false (0) = Polaridad -1 (Reversa)
  CAMPO_15_EVITA_SALTO: boolean;
  VERBO_DISIPAR_TEMPERATURA: boolean;
  COND_HAMBRE_VECTOR_37: boolean;
  COND_AGITACION_ALTA: boolean;
  COND_HIPOXIA_O2: boolean;
  COND_LIMITE_FATIGA: boolean;
  RESCATE_REINA_ACTIVO: boolean;
  VERBO_COMPENSAR: boolean;
  COND_COLAPSO_DECLARADO: boolean;    // true (1) cuando la reserva toca 0% y el sistema cae en modo de fallo
  palabraBinaria6Bits: string;        // Cadena de 6 bits [Base 2] de los verbos orgánicos base
  palabraBinaria8Bits: string;        // Cadena extendida de 8 bits [Base 2] del circuito cerrado completo
}

export interface FractalAnchorLagState {
  // Modo CV3 activo: 'vibrar_cansancio' (oscilación continua gobernada por alimento) o 'salto_impulso' (pulso unitario)
  mode: 'vibrar_cansancio' | 'salto_impulso';
  isActive: boolean;
  polaritySign: 1 | -1 | 0;       // +1 = impulso hacia arriba, -1 = caída por reversa de polaridad, 0 = reposo/bloqueado
  activeTimeSec: number;          // Tiempo acumulado de esfuerzo metabólico continuo (sin corte arbitrario de 5s)
  maxLimitSec: number;            // Referencia histórica (reemplazada por Sistema de Alimento y Campo 15)
  energyReservePct: number;       // Reserva de Alimento / Energía Basal Celular 0..100 % que rige a todas las células
  // Desplazamientos calculados por flujo de coordenada Y (en unidades normalizadas [0..1] y unidades 3D)
  bodyFlowNorm: number;           // Nivel 0 (Cuerpo): flujo instantáneo en eje Y (amortiguado si Campo 15 evita salto)
  anchorNodeFlowNorm: number;     // Nivel 1 (Nodo de Comunicación / Ancla): retraso tau_1 = pi/4 rad, escala 3/4
  lungsFlowNorm: number;          // Nivel 2 (Pulmones Anidados): retraso tau_2 = pi/2 rad, escala (3/4)^2
  heartFlowNorm: number;          // Nivel 3 (Corazón Anidado): retraso tau_3 = 3*pi/4 rad, escala (3/4)^3
  bodyDeltaY3D: number;           // Desplazamiento Y de los píxeles del cuerpo en la malla 3D
  anchorDeltaY3D: number;         // Desplazamiento Y del nodo de comunicación físico
  lungsDeltaY3D: number;          // Desplazamiento Y con retraso fractal de los pulmones
  heartDeltaY3D: number;          // Desplazamiento Y con retraso fractal del corazón
  anchorTensionNorm: number;      // Diferencial de cizalla |bodyFlowNorm - heartFlowNorm| en el nodo de anclaje
}

export interface CardioPulmonaryEvaluation {
  // Entradas normalizadas [Base 10]
  agitationPct: number;           // 0..100 %
  oxygenPct: number;              // 40..100 %
  hypoxiaDeficitNorm: number;     // d_O2 = max(0, (95 - O2) / 55) en [0, 1]
  // Tarea 1: Verbo RESPIRAR (Pulmones y Cavidad Torácica; compensa fuera del Campo 15)
  respFreqHz: number;             // f_resp = 0.25 + 0.55*a + 0.25*d_O2 + 0.30*d_Temp Hz (0 si Colapso)
  respRpm: number;                // f_resp * 60 respiraciones por minuto
  lungExpansionNorm: number;      // R(t) en [0, 1] (0 en Colapso Declarado)
  lungDerivative: number;         // dR/dt (positivo = inspirando, negativo = espirando)
  thoraxDeltaZ: number;           // Expansión anteroposterior del tórax en unidades 3D
  thoraxDeltaX: number;           // Expansión costal lateral en unidades 3D
  // Tarea 2: Verbo LATIR (Corazón y Rescate de la Reina con Peaje Energético)
  heartBaseFreqHz: number;        // f_base = 1.00 + 1.40*a Hz (0 si Colapso)
  queenRescueDeltaHz: number;     // Delta_Reina exigido por hipoxia y temperatura fuera de Campo 15
  heartTotalFreqHz: number;       // f_card = f_base + Delta_Reina Hz (0 si Colapso)
  heartBpm: number;               // f_card * 60 latidos por minuto
  heartPulseNorm: number;         // C(t) en [0, 1] (0 en Colapso Declarado)
  // Tarea 3: Flujo Vertical por Reversa de Polaridad y Ancla de Formas con Desfase Fractal
  fractalAnchor: FractalAnchorLagState;
  // Tarea 4: Campo 15, Energía Basal Observable y Contenedor de Hambre de Vector 37
  campo15State: Campo15ThermalState;
  // Acoplamiento y Equilibrio Homeostático
  cardioRespRatio: number;        // f_card / f_resp (4.00 en reposo basal)
  oxygenSupplyFlux: number;       // Suministro efectivo compensado por el pulso cardíaco
  equilibriumPct: number;         // 0..100 % de equilibrio homeostático logrado (0% en Colapso)
  booleanVerbs: BooleanVerbEvaluation;
}

/**
 * Evalúa la onda triangular/armónica de Reversa de Polaridad (+1 subida, -1 caída al eje 0)
 * para una fase dada phi (en radianes), devolviendo el valor normalizado en [0, 1] y el signo de polaridad.
 */
export function evaluatePolarityReversalWave(phiRad: number): {
  valueNorm: number;
  polaritySign: 1 | -1;
} {
  const twoPi = Math.PI * 2.0;
  const cyc = ((phiRad % twoPi) + twoPi) % twoPi;
  const u = cyc / twoPi; // u en [0, 1)
  // En u in [0, 0.5): Polaridad +1 (Impulso ascendente desde eje 0 hasta +1 unidad)
  // En u in [0.5, 1): Polaridad -1 (Reversa de polaridad, caída desde +1 de vuelta al eje 0)
  const polaritySign: 1 | -1 = u < 0.5 ? 1 : -1;
  // Onda de flujo con envolvente suave en el ápice pero derivada definida por polaridad
  const tri = u < 0.5 ? u * 2.0 : (1.0 - u) * 2.0;
  const harmonic = 0.5 * (1.0 - Math.cos(cyc));
  const valueNorm = 0.65 * tri + 0.35 * harmonic;
  return { valueNorm, polaritySign };
}

/**
 * Evalúa en O(1) el Homeostato de Cadena Cerrada del Humanoide 3D:
 * - Verbos booleanos: `respirar`, `latir`, `vibrar/saltar`, `disipar_temperatura`, `compensar`.
 * - Energía Basal Observable en Vitalidad Celular (`basalEnergyUnits`) y Contenedor de Hambre de Vector 37
 *   con las dos lecturas de Equilibrio CV3 (`2000` vs `2500`).
 * - Campo 15 (`campo15Load` frente al tope 15): evita el salto cuando hay sobrecarga y disipa el pulso en Temperatura (`bodyTemperatureC`).
 * - Peaje de la Reina (`queenTollDrainPctPerSec`): rescatar cuesta energía basal, habilitando los 3 desenlaces honestos:
 *   1. VICTORIA_CAMPO_15 (Rescate amortiguado dentro del Campo 15)
 *   2. DUDA_EQUILIBRIO_MARGINAL (Oscilación crítica al borde)
 *   3. COLAPSO_DECLARADO (Reserva basal toca 0% -> paro real medible)
 */
export function evaluateCardioPulmonaryPreset(
  agitationPct: number,
  oxygenPct: number,
  respPhaseRad: number,
  heartPhaseRad: number,
  jumpVibPhaseRad: number = 0,
  jumpVibEnvelope: number = 0,
  energyReservePct: number = 100,
  activeTimeSec: number = 0,
  maxLimitSec: number = 999.0,
  mode: 'vibrar_cansancio' | 'salto_impulso' = 'vibrar_cansancio',
  bodyTemperatureC: number = 36.5,
  equilibriumContainerUnits: 2000 | 2500 = 2000
): CardioPulmonaryEvaluation {
  const cleanAgitation = Math.max(0, Math.min(100, agitationPct));
  const cleanO2 = Math.max(40, Math.min(100, oxygenPct));
  const cleanEnergy = Math.max(0, Math.min(100, energyReservePct));
  const cleanTempC = Math.max(36.0, Math.min(42.0, bodyTemperatureC));
  const rawPulseEnv = Math.max(0, Math.min(1, jumpVibEnvelope));

  // Condición de Colapso Declarado: si la reserva de alimento celular llega a 0%, el sistema cae de verdad
  const isCollapsed = cleanEnergy <= 0.05;
  const globalCellVitalityNorm = isCollapsed ? 0.0 : Math.max(0.08, cleanEnergy / 100.0);

  // ==========================================================================
  // ENERGÍA BASAL OBSERVABLE EN VITALIDAD CELULAR Y CONTENEDOR DE VECTOR 37 (HAMBRE)
  // Regla CV3: Dos lecturas de contenedor de equilibrio: E_eq = 2000 vs E_eq = 2500
  // - Lectura CV3-A (2000): 37 * 54 = 1998 (residuo +2 mod 37; 20.0 unidades por cada 1% de vitalidad)
  // - Lectura CV3-B (2500): 37 * 67 = 2479 (residuo +21 mod 37; 25.0 unidades por cada 1% de vitalidad)
  // ==========================================================================
  const basalEnergyUnits = isCollapsed
    ? 0
    : Math.round((cleanEnergy / 100.0) * equilibriumContainerUnits);
  const hungerDeficitUnits = Math.max(0, equilibriumContainerUnits - basalEnergyUnits);
  const vector37HungerSteps = Number((hungerDeficitUnits / 37.0).toFixed(2));
  const vector37MaxSteps = Number((equilibriumContainerUnits / 37.0).toFixed(2));
  const vector37ModRemainder = hungerDeficitUnits % 37;

  // El Contenedor de Vector 37 guía el flujo y equilibra los pulsos (pulseEquilibriumGuideFactor):
  // Cuando el hambre crece (V_37 sube), el contenedor modula suavemente el flujo para equilibrar el gasto entre pulsos.
  // Si el contenedor es 2500 (mayor inercia basal que 2000), la amortiguación de reserva tiene factor 2000/2500 = 0.80.
  const hungerRatio = hungerDeficitUnits / equilibriumContainerUnits; // 0.0 (saciado) .. 1.0 (vacío total)
  const pulseEquilibriumGuideFactor = isCollapsed
    ? 0.0
    : Number((1.0 - 0.35 * hungerRatio).toFixed(3));
  const containerCapacityScale = 2000.0 / equilibriumContainerUnits; // 1.00 en modo 2000; 0.80 en modo 2500

  const a = cleanAgitation / 100.0;
  const dO2 = Math.max(0, Math.min(1, (95.0 - cleanO2) / 55.0));
  const dTemp = Math.max(0, Math.min(1, (cleanTempC - 36.5) / 4.5)); // 0 en 36.5°C, 1 en 41.0°C

  // ==========================================================================
  // CAMPO 15 (Tope Modular 15 = 0+1+2+3+4+5 en [Base 10], 1111 en [Base 2])
  // Evalúa la presión combinada de Agitación, Hipoxia, Pulso Cinético, Temperatura y Vector 37 de Hambre
  // ==========================================================================
  const energyStress = Math.max(0, (40.0 - cleanEnergy) / 40.0); // Sube cuando la energía baja de 40%
  const rawCampo15Load =
    6.2 * a +
    5.4 * dO2 +
    4.8 * rawPulseEnv +
    5.6 * dTemp +
    4.5 * energyStress;
  const campo15Load = Number(Math.min(20.0, rawCampo15Load).toFixed(2));
  const campo15Active = !isCollapsed && (campo15Load >= 15.0 || cleanTempC >= 38.4 || cleanEnergy <= 22.0);

  // Cuando el Campo 15 se activa mientras se exige salto/vibración, el Campo 15 EVITA EL SALTO
  // y desvía esa energía cinética directamente a disipación en Temperatura.
  const jumpSuppressionFactor = isCollapsed
    ? 0.0
    : campo15Active
    ? Math.max(0.0, Math.min(0.18, (16.5 - campo15Load) / 4.0))
    : 1.0;

  // El flujo mecánico efectivo está guiado tanto por el Campo 15 como por el Contenedor de Vector 37
  const effectiveMechanicalEnv = rawPulseEnv * jumpSuppressionFactor * pulseEquilibriumGuideFactor;
  const blockedPulseEnv = isCollapsed ? 0.0 : rawPulseEnv * (1.0 - jumpSuppressionFactor);
  const jumpBlockedByCampo15 = !isCollapsed && rawPulseEnv > 0.05 && jumpSuppressionFactor < 0.5;

  // Flujo de disipación térmica (°C/s) generado por el pulso bloqueado en Campo 15 + agitación metabólica
  const pulseToHeatFluxCPerSec = Number(
    (blockedPulseEnv * 1.15 + rawPulseEnv * 0.28 + a * 0.22).toFixed(3)
  );
  const thermalDissipationPct = Math.min(100, Math.round(dTemp * 100));

  // ==========================================================================
  // PEAJE DE LA REINA Y GASTO DE ENERGÍA BASAL EN CADENA CERRADA
  // Movimiento -> Gasta Energía Basal -> Sube Hambre (Vector 37) y Temperatura -> Pulmón y Reina compensan -> Gastan MÁS Energía
  // ==========================================================================
  const COND_HIPOXIA_O2 = cleanO2 < 85;
  const outsideCampo15 = campo15Load >= 15.0 || cleanTempC >= 38.0;
  const RESCATE_REINA_ACTIVO = !isCollapsed && (COND_HIPOXIA_O2 || cleanAgitation >= 75 || outsideCampo15);

  // 1. Gasto por movimiento e intensidad metabólica basal (escalado por la capacidad del contenedor 2000 vs 2500)
  const basalMetabolicDrainPctPerSec = isCollapsed
    ? 0.0
    : Number(((0.45 + 3.2 * a + 9.5 * rawPulseEnv) * containerCapacityScale).toFixed(2));

  // 2. Gasto adicional del Pulmón al hiperventilar para enfriar temperatura fuera del Campo 15
  const lungCoolingDrainPctPerSec = isCollapsed
    ? 0.0
    : Number((((outsideCampo15 ? 2.4 : 0.4) * dTemp + 1.8 * dO2) * containerCapacityScale).toFixed(2));

  // 3. Peaje de la Reina: rescatar NO es gratis; exigir más pulso cardíaco consume reserva basal
  const queenTollDrainPctPerSec = RESCATE_REINA_ACTIVO
    ? Number(
        (
          (3.8 * dO2 + 3.6 * dTemp + 2.5 * Math.max(0, a - 0.5) + (outsideCampo15 ? 2.2 : 0.0)) *
          containerCapacityScale
        ).toFixed(2)
      )
    : 0.0;

  const totalEnergyDrainPctPerSec = Number(
    (basalMetabolicDrainPctPerSec + lungCoolingDrainPctPerSec + queenTollDrainPctPerSec).toFixed(2)
  );

  // ==========================================================================
  // 1. Frecuencia Matemática del Verbo RESPIRAR (Hz y RPM) — Guiada por Vector 37 para equilibrar pulsos
  // ==========================================================================
  const hungerRespEquilibriumShift = 0.08 * hungerRatio; // Ajuste de fase respiratoria por el contenedor de hambre
  const respFreqHz = isCollapsed
    ? 0.0
    : 0.25 + 0.55 * a + 0.25 * dO2 + 0.30 * dTemp + hungerRespEquilibriumShift;
  const respRpm = respFreqHz * 60.0;

  // ==========================================================================
  // 2. Frecuencia Matemática del Verbo LATIR + Exigencia del Sistema de Rescate de la Reina
  // ==========================================================================
  const heartBaseFreqHz = isCollapsed ? 0.0 : (1.00 + 1.40 * a) * (0.88 + 0.12 * pulseEquilibriumGuideFactor);
  const queenRescueFactor = 98.0 / cleanO2;
  const queenRescueDeltaHz = isCollapsed
    ? 0.0
    : (1.25 * dO2 + 0.65 * dTemp) * queenRescueFactor;
  const heartTotalFreqHz = heartBaseFreqHz + queenRescueDeltaHz;
  const heartBpm = heartTotalFreqHz * 60.0;

  // ==========================================================================
  // 3. Onda continua de Expansión y Contracción Pulmonar R(phi) modulada por vitalidad celular y guía Vector 37
  // ==========================================================================
  const cellAmplitudeMod = isCollapsed ? 0.0 : 0.35 + 0.65 * globalCellVitalityNorm;
  const lungExpansionNorm = isCollapsed ? 0.0 : 0.5 * (1.0 - Math.cos(respPhaseRad)) * cellAmplitudeMod;
  const lungDerivative = isCollapsed ? 0.0 : 0.5 * Math.sin(respPhaseRad) * cellAmplitudeMod;

  const maxThoraxZ = isCollapsed ? 0.0 : 0.09 + 0.14 * a + 0.07 * dO2 + 0.04 * dTemp;
  const thoraxDeltaZ = maxThoraxZ * lungExpansionNorm;
  const thoraxDeltaX = maxThoraxZ * 0.65 * lungExpansionNorm;

  // ==========================================================================
  // 4. Onda de Latido Cardíaco C(phi) con pico sistólico R y muesca dicrótica
  // ==========================================================================
  const cyc = ((heartPhaseRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const uHeart = cyc / (Math.PI * 2);
  const systolicPeak = Math.exp(-Math.pow((uHeart - 0.18) / 0.075, 2));
  const dicroticWave = 0.38 * Math.exp(-Math.pow((uHeart - 0.36) / 0.11, 2));
  const heartPulseNorm = isCollapsed
    ? 0.0
    : Math.min(1.0, (systolicPeak + dicroticWave) * cellAmplitudeMod);

  // ==========================================================================
  // 5. Flujo de Píxeles en Eje Y por Reversa de Polaridad y Desfase Fractal en Nodos de Comunicación
  // Anidado con Células y Bot: el contenedor de Vector 37 guía el flujo sin peso computacional extra
  // ==========================================================================
  const tau1 = Math.PI * 0.25;
  const tau2 = Math.PI * 0.50;
  const tau3 = Math.PI * 0.75;

  const waveBody = evaluatePolarityReversalWave(jumpVibPhaseRad);
  const waveAnchor = evaluatePolarityReversalWave(Math.max(0, jumpVibPhaseRad - tau1));
  const waveLungs = evaluatePolarityReversalWave(Math.max(0, jumpVibPhaseRad - tau2));
  const waveHeart = evaluatePolarityReversalWave(Math.max(0, jumpVibPhaseRad - tau3));

  const bodyFlowNorm = effectiveMechanicalEnv * waveBody.valueNorm;
  const anchorNodeFlowNorm = effectiveMechanicalEnv * waveAnchor.valueNorm * 0.75;
  const lungsFlowNorm = effectiveMechanicalEnv * waveLungs.valueNorm * 0.5625;
  const heartFlowNorm = effectiveMechanicalEnv * waveHeart.valueNorm * 0.421875;

  const unitPixelDisplacement3D = 0.19;
  // En Colapso Declarado, los nodos caen levemente (-0.035 en Y) reflejando la pérdida de sostén celular
  const collapseSagY3D = isCollapsed ? -0.035 : 0.0;
  const bodyDeltaY3D = bodyFlowNorm * unitPixelDisplacement3D + collapseSagY3D;
  const anchorDeltaY3D = anchorNodeFlowNorm * unitPixelDisplacement3D + collapseSagY3D;
  const lungsDeltaY3D = lungsFlowNorm * unitPixelDisplacement3D + collapseSagY3D;
  const heartDeltaY3D = heartFlowNorm * unitPixelDisplacement3D + collapseSagY3D;

  const isVibActive = effectiveMechanicalEnv > 0.02;
  const polaritySign: 1 | -1 | 0 = isVibActive ? waveBody.polaritySign : 0;
  const anchorTensionNorm = isCollapsed
    ? 0.0
    : Math.min(1.0, Math.abs(bodyFlowNorm - heartFlowNorm) * 1.45 + blockedPulseEnv * 0.65);

  // ==========================================================================
  // 6. Los 3 Desenlaces Honestos del Homeostato (Victoria / Duda Marginal / Colapso Declarado)
  // ==========================================================================
  let verdict: HomeostaticOutcomeVerdict = 'VICTORIA_CAMPO_15';
  let verdictLabel = '1. VICTORIA: Campo 15 Amortiguado · La Reina Sostiene el Equilibrio';

  if (isCollapsed) {
    verdict = 'COLAPSO_DECLARADO';
    verdictLabel = '2. COLAPSO DECLARADO: Energía Basal 0 u · Modo de Fallo Alcanzado (Paro Funcional)';
  } else if (
    cleanEnergy <= 32.0 ||
    campo15Load >= 14.5 ||
    cleanTempC >= 38.4 ||
    totalEnergyDrainPctPerSec >= 11.5
  ) {
    verdict = 'DUDA_EQUILIBRIO_MARGINAL';
    verdictLabel = '3. DUDA (Equilibrio Marginal): Oscilando al Borde entre Campo 15 y Colapso';
  }

  // ==========================================================================
  // 7. Programación Booleana Mínima de los Verbos y Condiciones [Base 2]
  // ==========================================================================
  const VERBO_RESPIRAR = !isCollapsed && lungDerivative >= 0;
  const VERBO_LATIR = !isCollapsed && heartPulseNorm >= 0.45;
  const VERBO_VIBRAR_SALTAR = isVibActive;
  const POLARIDAD_POSITIVA = polaritySign === 1;
  const CAMPO_15_EVITA_SALTO = jumpBlockedByCampo15 || campo15Active;
  const VERBO_DISIPAR_TEMPERATURA = cleanTempC >= 37.3 || blockedPulseEnv > 0.02;
  const COND_HAMBRE_VECTOR_37 = vector37HungerSteps >= 18.0;
  const COND_AGITACION_ALTA = cleanAgitation >= 50;
  const COND_LIMITE_FATIGA = isCollapsed || cleanEnergy <= 22.0;
  const VERBO_COMPENSAR = RESCATE_REINA_ACTIVO && VERBO_LATIR;
  const COND_COLAPSO_DECLARADO = isCollapsed;

  const palabraBinaria6Bits = [
    VERBO_RESPIRAR ? '1' : '0',
    VERBO_LATIR ? '1' : '0',
    CAMPO_15_EVITA_SALTO ? '1' : '0',
    VERBO_DISIPAR_TEMPERATURA ? '1' : '0',
    COND_HAMBRE_VECTOR_37 ? '1' : '0',
    COND_COLAPSO_DECLARADO ? '1' : '0',
  ].join('');

  const palabraBinaria8Bits = [
    VERBO_RESPIRAR ? '1' : '0',
    VERBO_LATIR ? '1' : '0',
    VERBO_VIBRAR_SALTAR ? '1' : '0',
    CAMPO_15_EVITA_SALTO ? '1' : '0',
    VERBO_DISIPAR_TEMPERATURA ? '1' : '0',
    COND_HAMBRE_VECTOR_37 ? '1' : '0',
    RESCATE_REINA_ACTIVO ? '1' : '0',
    COND_COLAPSO_DECLARADO ? '1' : '0',
  ].join('');

  // 8. Índice de Equilibrio Homeostático guiado por el Contenedor de Vector 37 (0% en Colapso Declarado)
  const cardioRespRatio = isCollapsed ? 0.0 : heartTotalFreqHz / Math.max(0.05, respFreqHz);
  const metabolicDemand = 1.0 + 1.35 * a + 0.45 * rawPulseEnv + 0.65 * dTemp;
  const strokeCompensation = 1.0 + 0.45 * dO2;
  const oxygenSupplyFlux = isCollapsed
    ? 0.0
    : (heartTotalFreqHz / 1.0) * (cleanO2 / 98.0) * strokeCompensation * globalCellVitalityNorm;
  const rawBalance = isCollapsed
    ? 0
    : Math.min(100, Math.round((oxygenSupplyFlux / metabolicDemand) * 96 * pulseEquilibriumGuideFactor));
  const equilibriumPct = isCollapsed ? 0 : Math.max(12, Math.min(100, rawBalance));

  return {
    agitationPct: cleanAgitation,
    oxygenPct: cleanO2,
    hypoxiaDeficitNorm: dO2,
    respFreqHz,
    respRpm,
    lungExpansionNorm,
    lungDerivative,
    thoraxDeltaZ,
    thoraxDeltaX,
    heartBaseFreqHz,
    queenRescueDeltaHz,
    heartTotalFreqHz,
    heartBpm,
    heartPulseNorm,
    fractalAnchor: {
      mode,
      isActive: isVibActive,
      polaritySign,
      activeTimeSec: Number(activeTimeSec.toFixed(2)),
      maxLimitSec,
      energyReservePct: Number(cleanEnergy.toFixed(1)),
      bodyFlowNorm,
      anchorNodeFlowNorm,
      lungsFlowNorm,
      heartFlowNorm,
      bodyDeltaY3D,
      anchorDeltaY3D,
      lungsDeltaY3D,
      heartDeltaY3D,
      anchorTensionNorm,
    },
    campo15State: {
      campo15Load,
      campo15Ceiling: 15,
      campo15Active,
      jumpBlockedByCampo15,
      jumpSuppressionFactor: Number(jumpSuppressionFactor.toFixed(2)),
      bodyTemperatureC: Number(cleanTempC.toFixed(2)),
      thermalDissipationPct,
      pulseToHeatFluxCPerSec,
      basalMetabolicDrainPctPerSec,
      lungCoolingDrainPctPerSec,
      queenTollDrainPctPerSec,
      totalEnergyDrainPctPerSec,
      equilibriumContainerUnits,
      basalEnergyUnits,
      hungerDeficitUnits,
      vector37HungerSteps,
      vector37MaxSteps,
      vector37ModRemainder,
      pulseEquilibriumGuideFactor,
      globalCellVitalityNorm: Number(globalCellVitalityNorm.toFixed(2)),
      isCollapsed,
      verdict,
      verdictLabel,
    },
    cardioRespRatio,
    oxygenSupplyFlux,
    equilibriumPct,
    booleanVerbs: {
      VERBO_RESPIRAR,
      VERBO_LATIR,
      VERBO_VIBRAR_SALTAR,
      POLARIDAD_POSITIVA,
      CAMPO_15_EVITA_SALTO,
      VERBO_DISIPAR_TEMPERATURA,
      COND_HAMBRE_VECTOR_37,
      COND_AGITACION_ALTA,
      COND_HIPOXIA_O2,
      COND_LIMITE_FATIGA,
      RESCATE_REINA_ACTIVO,
      VERBO_COMPENSAR,
      COND_COLAPSO_DECLARADO,
      palabraBinaria6Bits,
      palabraBinaria8Bits,
    },
  };
}

export interface KinematicEvaluationResult {
  // Tiempo normalizado t en [0, 1] entre Estado A y Estado B
  tNormalized: number;
  // Parámetro de interpolación de menor esfuerzo u(t) en [0, 1]
  u: number;
  // Derivada primera: velocidad normalizada du/dt
  velocityNorm: number;
  // Derivada segunda: aceleración normalizada d²u/dt²
  accelerationNorm: number;
  // Coordenadas continuas exactas en el instante actual
  x: number;
  y: number;
  z: number;
  rotDeg: number;
  // Distancia euclidiana directa entre Estado A y Estado B
  directDistance: number;
  // Índices de los estados origen y destino activos
  fromStateIdx: number;
  toStateIdx: number;
}

/**
 * Evalúa en O(1) el flujo continuo de Estado A a Estado B sin pasos discretos de grilla.
 * Implementa:
 * 1. Polinomio de Mínimo Esfuerzo (Minimum-Jerk: u(t) = 10t³ - 15t⁴ + 6t⁵)
 * 2. Acople Cosenoidal Armónico (u(t) = 0.5 * (1 - cos(πt)))
 * 3. Vector Lineal Directo constante (u(t) = t)
 */
export function evaluateKinematicAgentAtTime(
  agent: KinematicAgentFlow,
  elapsedSeconds: number
): KinematicEvaluationResult {
  const states = agent.states && agent.states.length >= 2
    ? agent.states
    : DEFAULT_KINEMATIC_AGENTS[0].states;
  const dur = Math.max(0.15, agent.durationSeconds || 1.4);
  const segCount = states.length - 1;

  let fromIdx = 0;
  let toIdx = 1;
  let t = 0;

  if (agent.loopMode === 'one_way') {
    const totalProgress = Math.min(segCount, Math.max(0, elapsedSeconds / dur));
    fromIdx = Math.min(segCount - 1, Math.floor(totalProgress));
    toIdx = fromIdx + 1;
    t = totalProgress - fromIdx;
  } else if (agent.loopMode === 'ping_pong') {
    const cycleSegs = segCount * 2;
    const rawSeg = (elapsedSeconds / dur) % cycleSegs;
    const segIdx = Math.floor(rawSeg);
    const localFrac = rawSeg - segIdx;
    if (segIdx < segCount) {
      fromIdx = segIdx;
      toIdx = segIdx + 1;
      t = localFrac;
    } else {
      const revIdx = cycleSegs - 1 - segIdx;
      fromIdx = revIdx + 1;
      toIdx = revIdx;
      t = localFrac;
    }
  } else {
    // cycle_states (cierra de último a primero)
    const totalStates = states.length;
    const rawSeg = (elapsedSeconds / dur) % totalStates;
    fromIdx = Math.floor(rawSeg);
    toIdx = (fromIdx + 1) % totalStates;
    t = rawSeg - fromIdx;
  }

  // Cálculo de la ley de movimiento u(t), du/dt y d²u/dt² en Base 10
  let u = t;
  let velocityNorm = 1.0;
  let accelerationNorm = 0.0;

  if (agent.lawType === 'minimum_jerk') {
    const t2 = t * t;
    const t3 = t2 * t;
    const t4 = t3 * t;
    const t5 = t4 * t;
    // u(t) = 10t³ - 15t⁴ + 6t⁵
    u = 10 * t3 - 15 * t4 + 6 * t5;
    // v(t) = 30t² - 60t³ + 30t⁴
    velocityNorm = 30 * t2 - 60 * t3 + 30 * t4;
    // a(t) = 60t - 180t² + 120t³
    accelerationNorm = 60 * t - 180 * t2 + 120 * t3;
  } else if (agent.lawType === 'harmonic_cosine') {
    const piT = Math.PI * t;
    u = 0.5 * (1 - Math.cos(piT));
    velocityNorm = 0.5 * Math.PI * Math.sin(piT);
    accelerationNorm = 0.5 * Math.PI * Math.PI * Math.cos(piT);
  } else {
    u = t;
    velocityNorm = 1.0;
    accelerationNorm = 0.0;
  }

  const sA = states[fromIdx];
  const sB = states[toIdx];

  const dx = sB.x - sA.x;
  const dy = sB.y - sA.y;
  const dz = sB.z - sA.z;
  const directDistance = Math.sqrt(dx * dx + dy * dy + dz * dz);

  // Trayecto directo P(u) = A + u*(B - A) + arco anatómico opcional perpendicular
  const chordLen2D = Math.sqrt(dx * dx + dy * dy);
  const nx = chordLen2D > 0.0001 ? -dy / chordLen2D : 0;
  const ny = chordLen2D > 0.0001 ? dx / chordLen2D : 1;
  const arcOffset = Math.sin(Math.PI * u) * (agent.arcSagitta || 0);

  const x = sA.x + u * dx + nx * arcOffset;
  const y = sA.y + u * dy + ny * arcOffset;
  const z = sA.z + u * dz + Math.abs(arcOffset) * 0.35;

  // Geodésica angular de menor esfuerzo (camino más corto en grados)
  const deltaAngle = ((((sB.rotDeg - sA.rotDeg) % 360) + 540) % 360) - 180;
  const rotDeg = sA.rotDeg + u * deltaAngle;

  return {
    tNormalized: t,
    u,
    velocityNorm,
    accelerationNorm,
    x,
    y,
    z,
    rotDeg,
    directDistance,
    fromStateIdx: fromIdx,
    toStateIdx: toIdx,
  };
}

/**
 * Cinemática Inversa Analítica O(1) de un brazo articulado de 2 eslabones (Hombro -> Codo -> Mano)
 * Dado el origen del hombro (sx, sy), el objetivo continuo (tx, ty) y longitudes L1, L2,
 * retorna la posición exacta del codo y de la mano junto con los ángulos articulares naturales.
 */
export function solveTwoLinkArmIK(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  L1: number,
  L2: number,
  bendDirection: 1 | -1 = 1
): {
  elbowX: number;
  elbowY: number;
  handX: number;
  handY: number;
  shoulderAngleDeg: number;
  elbowAngleDeg: number;
} {
  const dx = tx - sx;
  const dy = ty - sy;
  const rawDist = Math.sqrt(dx * dx + dy * dy);
  const maxReach = (L1 + L2) * 0.998;
  const minReach = Math.abs(L1 - L2) + 0.001;
  const d = Math.max(minReach, Math.min(maxReach, rawDist));

  const baseAngle = Math.atan2(dy, dx);
  // Ley de Cosenos para el ángulo interno del hombro y del codo
  const cosShoulder = Math.max(-1, Math.min(1, (d * d + L1 * L1 - L2 * L2) / (2 * d * L1)));
  const alpha = Math.acos(cosShoulder);
  const theta1 = baseAngle - bendDirection * alpha;

  const elbowX = sx + L1 * Math.cos(theta1);
  const elbowY = sy + L1 * Math.sin(theta1);

  const scaleReach = rawDist > maxReach && rawDist > 0 ? maxReach / rawDist : 1.0;
  const handX = sx + dx * scaleReach;
  const handY = sy + dy * scaleReach;

  const theta2 = Math.atan2(handY - elbowY, handX - elbowX) - theta1;

  return {
    elbowX,
    elbowY,
    handX,
    handY,
    shoulderAngleDeg: (theta1 * 180) / Math.PI,
    elbowAngleDeg: (theta2 * 180) / Math.PI,
  };
}

// ============================================================================
// INVARIANZA DE PROGRAMACIÓN: VOXEL 3D (03b MESA DE TRABAJO) <-> PÍXEL 2.5D (03c DOOM)
// Un Voxel en 3D o un Píxel en Raycast 2.5D es el mismo cálculo matemático.
// Si aportas píxeles a un objeto en el juego DOOM, se anidan a su hueso (boneIdx)
// y nacen con el movimiento natural del ciclo de ese objeto en la Mesa de Trabajo 3D.
// ============================================================================

export interface NestedInvariantVoxel {
  id: string;
  /** ID del actor de Mesa de Trabajo ('actor_medusa_1', 'actor_auto_2', etc.) o 'world_grid' si está anclado al espacio de la grilla */
  targetActorId: string;
  /** Índice del hueso (0..8) al que se anidó para heredar su movimiento natural (Efecto Peluche, Salto, Ruedas, Ramas) */
  boneIdx: number;
  /** Coordenadas locales respecto al centro del actor (cuando targetActorId !== 'world_grid') */
  localX: number;
  localY: number;
  localZ: number;
  /** Coordenadas en la grilla DOOM 16x16 (1..14) */
  gridX: number;
  gridY: number;
  /** Coordenadas equivalentes en el escenario 3D de la Mesa de Trabajo (-4.5 a +4.5) */
  worldX: number;
  worldY: number;
  worldZ: number;
  /** Nivel de carga de píxeles (1 a 5) e integridad actual para el desgaste 1 a 1 */
  chargeTier: number;
  pixelCount: number;
  maxPixels: number;
  colorHex: string;
  r: number;
  g: number;
  b: number;
  /** Nube de micro-nodos que componen la esfera cargada (mismo cálculo para Voxel 3D y Píxel 2.5D) */
  subNodes: { dx: number; dy: number; dz: number }[];
}

const STORAGE_KEY_INVARIANT_VOXELS = 'luct_invariant_voxels_v1';
const STORAGE_KEY_ACTOR_ERASE_COUNTS = 'luct_invariant_actor_erase_v1';

/** Convierte una coordenada X o Z del escenario 3D (-4.5 .. +4.5) a coordenada de grilla amplia 28x28 (2.0 .. 26.0) */
export function worldCoordToDoomGrid(worldCoord: number): number {
  return Math.max(2.0, Math.min(26.0, 14.0 + (worldCoord / 4.5) * 10.5));
}

/** Convierte una coordenada de grilla 28x28 (2.0 .. 26.0) a coordenada X o Z del escenario 3D (-4.5 .. +4.5) */
export function doomGridToWorldCoord(gridCoord: number): number {
  return ((gridCoord - 14.0) / 10.5) * 4.5;
}

/** Convierte un color Hex (#rrggbb) a componentes normalizados [0..1] */
export function hexToRgbNorm(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 6 ? clean : '22d3ee', 16);
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

/** Genera la constelación esférica invariante (idéntica en Voxel 3D y en Píxel 2.5D) según el nivel de carga (1..5) */
export function buildInvariantSphereSubNodes(chargeTier: number): { dx: number; dy: number; dz: number }[] {
  const nodes: { dx: number; dy: number; dz: number }[] = [{ dx: 0, dy: 0, dz: 0 }];
  const layers = Math.max(1, Math.min(5, chargeTier));
  const step = 0.065;

  for (let gx = -layers; gx <= layers; gx++) {
    for (let gy = -layers; gy <= layers; gy++) {
      for (let gz = -layers; gz <= layers; gz++) {
        if (gx === 0 && gy === 0 && gz === 0) continue;
        const dist = Math.hypot(gx, gy, gz);
        if (dist <= layers * 0.85) {
          nodes.push({
            dx: gx * step,
            dy: gy * step,
            dz: gz * step,
          });
        }
      }
    }
  }
  return nodes;
}

export function getStoredInvariantVoxels(): NestedInvariantVoxel[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_INVARIANT_VOXELS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((v) => v && typeof v === 'object')
          .map((v: any, idx: number) => {
            const safeHex =
              typeof v.colorHex === 'string' && v.colorHex.startsWith('#')
                ? v.colorHex
                : '#22d3ee';
            const rgb = hexToRgbNorm(safeHex);
            const safeSubNodes =
              Array.isArray(v.subNodes) && v.subNodes.length > 0
                ? v.subNodes.map((sn: any) => ({
                    dx: Number.isFinite(sn?.dx) ? Number(sn.dx) : 0,
                    dy: Number.isFinite(sn?.dy) ? Number(sn.dy) : 0,
                    dz: Number.isFinite(sn?.dz) ? Number(sn.dz) : 0,
                  }))
                : [{ dx: 0, dy: 0, dz: 0 }];
            const gx = Number.isFinite(v.gridX) ? Number(v.gridX) : 14.0;
            const gy = Number.isFinite(v.gridY) ? Number(v.gridY) : 14.0;
            return {
              id: typeof v.id === 'string' && v.id ? v.id : `voxel_sanitized_${idx}`,
              targetActorId:
                typeof v.targetActorId === 'string' && v.targetActorId
                  ? v.targetActorId
                  : 'world_grid',
              boneIdx: Number.isFinite(v.boneIdx) ? Number(v.boneIdx) : 0,
              localX: Number.isFinite(v.localX) ? Number(v.localX) : 0,
              localY: Number.isFinite(v.localY) ? Number(v.localY) : 0.35,
              localZ: Number.isFinite(v.localZ) ? Number(v.localZ) : 0,
              gridX: gx,
              gridY: gy,
              worldX: Number.isFinite(v.worldX) ? Number(v.worldX) : doomGridToWorldCoord(gx),
              worldY: Number.isFinite(v.worldY) ? Number(v.worldY) : -0.8,
              worldZ: Number.isFinite(v.worldZ) ? Number(v.worldZ) : doomGridToWorldCoord(gy),
              chargeTier: Number.isFinite(v.chargeTier) ? Number(v.chargeTier) : 1,
              pixelCount: Number.isFinite(v.pixelCount)
                ? Number(v.pixelCount)
                : safeSubNodes.length,
              maxPixels: Number.isFinite(v.maxPixels) && v.maxPixels > 0
                ? Number(v.maxPixels)
                : safeSubNodes.length,
              colorHex: safeHex,
              r: Number.isFinite(v.r) ? Number(v.r) : rgb.r,
              g: Number.isFinite(v.g) ? Number(v.g) : rgb.g,
              b: Number.isFinite(v.b) ? Number(v.b) : rgb.b,
              subNodes: safeSubNodes,
            };
          });
      }
    }
  } catch (e) {
    console.warn('Error reading invariant voxels:', e);
  }
  return [];
}

export function saveInvariantVoxels(voxels: NestedInvariantVoxel[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_INVARIANT_VOXELS, JSON.stringify(voxels));
    window.dispatchEvent(new CustomEvent('luct_invariant_voxels_updated', { detail: voxels }));
  } catch (e) {
    console.warn('Error saving invariant voxels:', e);
  }
}

export function getStoredActorEraseCounts(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACTOR_ERASE_COUNTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Error reading actor erase counts:', e);
  }
  return {};
}

export function saveActorEraseCounts(counts: Record<string, number>): void {
  try {
    localStorage.setItem(STORAGE_KEY_ACTOR_ERASE_COUNTS, JSON.stringify(counts));
    window.dispatchEvent(new CustomEvent('luct_invariant_voxels_updated', { detail: counts }));
  } catch (e) {
    console.warn('Error saving actor erase counts:', e);
  }
}

/**
 * Resetea todas las pelotitas, estructuras y desgastes creados en el juego (03c. Sandbox)
 * para limpiar tanto la Mesa de Trabajo (03b) como el Sandbox (03c).
 */
export function clearInvariantGameCreations(): void {
  try {
    localStorage.removeItem(STORAGE_KEY_INVARIANT_VOXELS);
    localStorage.removeItem(STORAGE_KEY_ACTOR_ERASE_COUNTS);
    window.dispatchEvent(new CustomEvent('luct_invariant_voxels_updated', { detail: [] }));
  } catch (e) {
    console.warn('Error clearing invariant game creations:', e);
  }
}



