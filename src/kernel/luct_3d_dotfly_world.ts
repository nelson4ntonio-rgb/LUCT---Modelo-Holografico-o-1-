/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * MUNDO 3D DEL CONTENEDOR Y TUBERÍA ÓPTICA L/R -> RETINA 5×3 (LUCT / dotFly)
 * - Geometría del contenedor cerrado, obstáculos 3D geométricos y cinemática del escarabajo.
 * - Extracción de 5×3 celdas desde WebGLRenderTarget (30×18 px) mediante Lectura Sombra |RGB - B/N|.
 */

import {
  ACCION_FRENAR_ESQUIVAR,
  ACCION_GIRO_DER,
  ACCION_GIRO_IZQ,
  BIT_PULSE_FLOW_CLOSED,
  BIT_PULSE_FLOW_OPEN,
  BitPulsePacemakerResult,
  FirmaCruzada3D,
  Foco3DState,
  LUCT_TECHO_F6,
  LUCT_VALVE_CEILING,
  LuctPortSnapshot,
  StructuralTensionValveResult,
  ThreeCameraPulseRegulator,
  branchlessSelect,
  computeBeetleStructuralValve,
  structuralTensionFloor,
} from './luct_ports_engine';
import { DUAL_CELDAS_BASE, DUAL_COLS, DUAL_FILAS } from './luct_dual_grid_bridge';
import { FoodGep5x3, SELLO_AGUA_5X3, createFullFoodGep5x3 } from './luct_food_gep_sync';

export const ROOM_HALF_SIZE = 5.4; // Contenedor de 1080 cm × 1080 cm (10.8 m × 10.8 m)
export const ROOM_HEIGHT = 3.2;
export const BEETLE_CM_PER_BIT = 6; // 6 cm por celda de grilla 5×3 -> 30 cm × 18 cm
export const BEETLE_RADIUS = 0.15; // 15 cm radio
export const BEETLE_WIDTH_M = BEETLE_RADIUS * 2; // 0.30 m (30 cm ancho propio del chasis)
export const BEETLE_HEIGHT_M = 0.18; // 0.18 m (18 cm altura escalable del chasis)
export const BEETLE_MAX_STEP_UP_M = 0.18;
export const BEETLE_MIN_SUPPORT_WIDTH_M = 0.28; // Mínimo para sostener chasis de 30 cm
export type BeetleBodyBitCols = 2 | 3 | 4;

export const EYE_TEX_WIDTH = 30; // 5 cols × 6 px
export const EYE_TEX_HEIGHT = 18; // 3 filas × 6 px

export type ObstacleShape = 'cylinder' | 'box' | 'hex' | 'pyramid' | 'triangular_cave';

export type ObstaclePresetId =
  | 'plataforma_vuelo'
  | 'sala_mixta'
  | 'slalom_columnas'
  | 'laberinto_geometrico'
  | 'camara_sombra'
  | 'tuneles_estrechos'
  | 'escalada_estructuras'
  | 'formas_desordenadas';

export type CapacitiveReferenceMode =
  | 'MEMORIA_CAPACITIVA_ESPEJO'
  | 'ESCENA_VACIA_REF'
  | 'CUADRO_ANTERIOR_T1';

export interface CapacitiveNavContext {
  cargaFlancoIzq: number;
  cargaFlancoDer: number;
  cargaFrontalC: number;
  bordeLateralGuiando: boolean;
}

export interface Obstacle3D {
  id: string;
  shape: ObstacleShape;
  x: number;
  z: number;
  radius: number; // Radio envolvente (para cylinder/hex/pyramid y fallback)
  width: number; // Ancho en X (para box)
  depth: number; // Profundidad en Z (para box)
  height: number;
  elevationY?: number; // Base Y sobre el suelo (para techos/puentes con sombra transitable debajo)
  colorHex: string;
  accentHex: string;
  label: string;
}

export interface BeetlePose3D {
  x: number;
  y: number;
  z: number;
  yaw: number; // 0 rad apunta hacia -Z; +yaw gira a la izquierda (-X)
  headYaw: number; // Ángulo relativo de la cabeza rotatoria (-1.05..+1.05 rad)
  speed: number;
  yawRate: number;
  gaitPhase: number;
  evasionSign: 1 | -1; // Sentido sostenido al esquivar (evita oscilación ±)
  evasionHoldSec: number; // Ventana mínima de compromiso al despejar un bloqueo frontal
  tactileEscapeSec: number; // Maniobra de despegue + rotación en sitio al chocar
  isTouchingWallOrObs: boolean;
  cornerScanActive: boolean;
  goalHeadingYaw: number | null;
  goalConditionType: 'OLOR' | 'SOMBRA' | 'EXPLORAR' | null;
  /** Ventana de avance tangencial tras despejar una esquina (evita re-entradas en bucle) */
  cornerHoldForwardSec?: number;
  /** Acumulador continuo de rotación sin desplazamiento en esquina */
  cornerStuckSec?: number;
  isAirborne?: boolean;
  /** Velocidad vertical real (m/s), integrada desde sustentación - gravedad + viento */
  vy?: number;
  /** Demanda lateral de giro del cerebro (rad/s) convertida a alabeo (roll/bank) en vuelo */
  desiredTurnCmd?: number;
  pitchRad?: number;
  pitchRate?: number;
  rollRad?: number;
  rollRate?: number;
  headPitchRad?: number;
  elytraOpen?: number;
  wingBeatPhase?: number;
}

export interface FlightPhysicsContext {
  isAirborne: boolean;
  /** True durante descenso controlado sobre objetivo/suelo dentro de Campo 15 */
  isLandingDescent?: boolean;
  /** Aceleración vertical real generada por las alas (salto 3/2 sobre 54+54 B), m/s² */
  liftAccelMps2?: number;
  /** Par de alabeo real generado por el diferencial elitroIzq - elitroDer (rad/s²) */
  wingRollTorque?: number;
  /** Par de cabeceo restaurador real del equilibrador Campo 15 (rad/s²) */
  wingPitchTorque?: number;
  /** Viento y turbulencias externas activas */
  windY?: number;
  windX?: number;
  windZ?: number;
  gustRollTorque?: number;
  gustPitchTorque?: number;
  campo15Enabled?: boolean;
  targetAltitudeM: number;
  targetPitchRad: number;
  targetRollRad: number;
  targetHeadPitchRad?: number;
  airTurnBiasRadSec: number;
  airSpeedScale: number;
  obstaculoDebajo: boolean;
  elitroIzqLoad: number;
  elitroDerLoad: number;
}

export interface GapSelfPerception {
  binOccupied: boolean[]; // 5 sectores frontales
  maxFreeBins: number; // 0..7 columnas libres contiguas en bits
  bodyBitCols: BeetleBodyBitCols; // Patrón de ancho propio en bits (2, 3 ó 4)
  estimatedGapM: number; // Equivalencia visual en m (maxFreeBins × 6 cm)
  cabe: boolean; // Comparación pura de bits: maxFreeBins >= bodyBitCols
  flankedByWalls: boolean; // Hay paredes/pilares a ambos lados (túnel)
  tunnelSteerBias: number; // -1..+1 hacia el centro del hueco libre
  brechaBits: number; // 0 si cabe, 9 si no cabe (54 unidades en NODO_BRECHA)
  estructuraEscalable: boolean; // Borde bajo (u=0 libre, u=1,2 activo) >= bodyBitCols bits
  estructuraDescartada: boolean; // Estructura baja < bodyBitCols bits (más pequeña que su cuerpo)
  climbSteerBias: number; // -1..+1 hacia el centro de la estructura escalable
  altoNoEscalable: boolean; // Fila superior u=0 ocupada (> 18 cm alto)
  hasShadowRefuge: boolean; // Hueco oscuro transitable (sombra pura bajo bloques + cabe)
  /** Máscara de 5 bits del ancho del chasis centrada en sector 2 (ej. 3 bits = 0b01110) */
  mCuerpoMask5: number;
  /** Máscara de 5 bits de muros sólidos extraída SOLO de filas u=0,1 (aislada de sombra en piso u=2) */
  mHuecoMask5: number;
  /** Comparación sin medir O(1): (M_cuerpo & M_hueco) === 0 implica paso frontal libre */
  bodyAndGapMask: number;
  /** True si (M_cuerpo & M_hueco) === 0 */
  bodyFitsCenter: boolean;
  /** Compuerta de flujo frontal por comparación de tamaño: 0xFF abierto / 0x00 bloqueado */
  frontFlowMask: 0x00 | 0xff;
  /** True cuando la autopercepción proviene de la caja ortográfica 1:1 (5×3, 0,10 m/celda) */
  orthoActive?: boolean;
  /** Máscara fija 10 bits (u=0,1; excluye suelo u=2): M_cuerpo = 00000 01110 (0,30 m × 0,18 m) */
  mCuerpoMask10?: number;
  /** Máscara ortográfica 10 bits del hueco frontal (u=0 en bits 9..5, u=1 en bits 4..0) */
  mHuecoMask10?: number;
  /** Fila superior u=0 (techo/dintel sobre el chasis, 0,20..0,85 m) en 5 bits izq->der */
  mHuecoU0Mask5?: number;
  /** Fila media u=1 (banda sólida del chasis, 0,04..0,20 m) en 5 bits izq->der */
  mHuecoU1Mask5?: number;
  /** Resultado O(1) de 10 bits: (M_cuerpo & M_hueco) */
  orthoAndMask10?: number;
  /** True si hay plataforma/dintel elevado en u=0 con paso de chasis u=1 100% libre (cabe debajo) */
  overheadArchPass?: boolean;
  /** True si hay un techo/plataforma elevado en el corredor frontal (0,00..2,20 m) con u=1 despejado */
  overheadRoofInCorridor?: boolean;
  /** Dirección de giro preferente (+1 izq C3, -1 der C6, 0 simétrico) ante bloqueo ortográfico */
  orthoAvoidTurnSign?: -1 | 0 | 1;
}

export interface EyeRetinaExtraction {
  grillaL: number[]; // 15 celdas (5×3, fila superior = índice 0..4)
  cellLuminances: number[]; // 15 luminancias medias 0..255
  cellCroma: number[]; // 15 residuales cromáticos |RGB - B/N|
  cromaDescartadaTotal: number;
  luminanciaMedia: number;
  darkPct: number;
  floorShadowMask5: number[]; // Intensidad de sombra proyectada en piso u=2 (0..125) por columna 0..4
  floorShadowDarkness: number; // Suma de oscuridad de sombra en piso sin obstáculo alto
  depthOccGrid15: number[]; // 0..63 proximidad/profundidad aparente por celda (niebla progresiva)
  depthOccFront: number; // 0..63 ocupación de profundidad frontal (v=1..3, u=0..1)
  depthOccLeft: number; // 0..63 ocupación de profundidad flanco izquierdo (v=0..1)
  depthOccRight: number; // 0..63 ocupación de profundidad flanco derecho (v=3..4)
  grayBuffer30x18: Uint8Array; // 30×18 luminancias top-down para dibujar en canvas 2D
}

export interface BinocularShadowTriangulation {
  detected: boolean;
  darkL: number;
  darkR: number;
  totalDark: number;
  cxL: number; // Centroide horizontal 0..40 en Ojo Izquierdo (centro 20)
  cxR: number; // Centroide horizontal 0..40 en Ojo Derecho (centro 20)
  disparityLR: number; // Disparidad binocular cxL - cxR (>0 frente convergente)
  triangulatedDistM: number | null; // Distancia estimada por base ocular 0,084 m
  steerBias: number; // -1..+1 (+ izquierda, - derecha)
  guideIzqBits: number; // Bits de guía a ducto C3
  guideDerBits: number; // Bits de guía a ducto C6
}

export interface BinocularDepthTension {
  occFront: number; // 0..63
  freeFront: number; // 63 - occFront
  occLeft: number; // 0..63
  occRight: number; // 0..63
  tensionTs: number; // floor((freeFront * occFront) / 63), máximo 15 en 31/32
  tIzq: number;
  tDer: number;
  equilibriumReached: boolean; // occFront >= 31 (cruce de equilibrio hacia campo cercano)
  inEquilibriumBand: boolean; // Banda Campo 15 alrededor de 31,5
  steerSign: -1 | 0 | 1; // +1 izq más profunda, -1 der más profunda
  steerStrength: number; // 0..1 intensidad de desvío temprano por profundidad
}

export interface DorsalShadowReading {
  inShadow: boolean;
  dorsalLux: number; // <= 110 en sombra real, > 110 bajo luz directa
  occluderLabel: string | null;
  litBySpot?: boolean;
  underRoof?: boolean;
  underRoofFullBody?: boolean;
}

/**
 * Lectura física táctil O(1) por compuerta booleana AND != 0:
 * - Cuerno frontal tipo martillo (sonda delantera antes del impacto del chasis).
 * - 2 antenas diferenciales independientes (separación ~0,42 m: Izq → C3, Der → C6, techo < 54).
 * - Patas laterales I1..I3 / D1..D3 para tigmotaxis (guiado físico sin retroceder).
 */
export const ANTENNA_MAX_C3C6_BITS = 3; // 3 bits × 6 = 18 < 54 (guarda anti-saturación F6)

export interface TactileProbesReading {
  /** Sonda frontal tipo martillo (AND != 0 antes del choque del chasis) */
  hornBit: 0 | 1;
  /** Etiqueta del objeto tocado por el cuerno, si existe */
  hornHitLabel: string | null;
  /** Antena izquierda (AND != 0, lateral ~-0,21 m) → inyecta presión acotada a C3 */
  antennaLeftBit: 0 | 1;
  /** Antena derecha (AND != 0, lateral ~+0,21 m) → inyecta presión acotada a C6 */
  antennaRightBit: 0 | 1;
  /** Bits acotados para ducto C3 (0..3, nunca dispara F6 >= 54) */
  antennaLeftC3Bits: number;
  /** Bits acotados para ducto C6 (0..3, nunca dispara F6 >= 54) */
  antennaRightC6Bits: number;
  /** Máscara de 3 bits de contacto en patas izquierdas (b0=I1, b1=I2, b2=I3) */
  legLeftMask3: number;
  /** Máscara de 3 bits de contacto en patas derechas (b0=D1, b1=D2, b2=D3) */
  legRightMask3: number;
  /** Retorno binario flanco izquierdo I1..I3 (AND != 0 → corrección suave hacia C6) */
  legLeftHit: 0 | 1;
  /** Retorno binario flanco derecho D1..D3 (AND != 0 → corrección suave hacia C3) */
  legRightHit: 0 | 1;
  /** Palabra binaria compacta de 5 bits: [Cuerno, AntI, AntD, PatI, PatD] */
  word5Bin: string;
}

export function createEmptyTactileProbesReading(): TactileProbesReading {
  return {
    hornBit: 0,
    hornHitLabel: null,
    antennaLeftBit: 0,
    antennaRightBit: 0,
    antennaLeftC3Bits: 0,
    antennaRightC6Bits: 0,
    legLeftMask3: 0,
    legRightMask3: 0,
    legLeftHit: 0,
    legRightHit: 0,
    word5Bin: '00000',
  };
}

export type RoomLightMode = 'ORBITA_SOLAR' | 'FOCO_BARRIDO' | 'MANUAL' | 'FIJA';

export interface RoomLightState {
  mode: RoomLightMode;
  azimuthDeg: number; // 0..360° (0° = +Z, 90° = +X, 180° = -Z, 270° = -X)
  elevationDeg: number; // 12..68°
  speedDegPerSec: number; // Velocidad angular en modo automático
  intensity: number;
  x: number;
  y: number;
  z: number;
  spotActive: boolean;
  spotX: number;
  spotZ: number;
  spotRadiusM: number;
  spotSweepPhaseSec: number;
}

const ROOM_LIGHT_ORBIT_RADIUS = 9.4;

export function syncRoomLightPosition(state: RoomLightState): RoomLightState {
  const azRad = (state.azimuthDeg * Math.PI) / 180;
  const elClamped = Math.max(11, Math.min(72, state.elevationDeg));
  const elRad = (elClamped * Math.PI) / 180;
  const horiz = ROOM_LIGHT_ORBIT_RADIUS * Math.cos(elRad);
  state.elevationDeg = elClamped;
  state.x = Number((horiz * Math.sin(azRad)).toFixed(3));
  state.y = Number((ROOM_LIGHT_ORBIT_RADIUS * Math.sin(elRad)).toFixed(3));
  state.z = Number((horiz * Math.cos(azRad)).toFixed(3));
  return state;
}

export function createDefaultRoomLightState(
  mode: RoomLightMode = 'ORBITA_SOLAR'
): RoomLightState {
  const base: RoomLightState = {
    mode,
    azimuthDeg: mode === 'FIJA' ? 40.9 : 42,
    elevationDeg: mode === 'FIJA' ? 50.0 : 28,
    speedDegPerSec: 9, // 360 / 9 = 40 s por vuelta completa
    intensity: 1.95,
    x: 4.5,
    y: 8.2,
    z: 5.2,
    spotActive: mode === 'FOCO_BARRIDO',
    spotX: 0,
    spotZ: 0,
    spotRadiusM: 1.55,
    spotSweepPhaseSec: 0,
  };
  if (mode === 'FIJA') {
    return base;
  }
  return syncRoomLightPosition(base);
}

export function stepRoomLightState(state: RoomLightState, dtSec: number): RoomLightState {
  const dt = Math.min(0.1, Math.max(0, dtSec));
  if (state.mode === 'FIJA') {
    state.x = 4.5;
    state.y = 8.2;
    state.z = 5.2;
    state.spotActive = false;
    return state;
  }
  if (state.mode === 'MANUAL') {
    return syncRoomLightPosition(state);
  }

  // Órbita continua de la luz direccional + oscilación de elevación (13°..41°)
  // para que los rayos rasantes penetren también en refugios de 3 bloques abiertos en ±Z/±X.
  state.azimuthDeg = (state.azimuthDeg + state.speedDegPerSec * dt) % 360;
  if (state.azimuthDeg < 0) state.azimuthDeg += 360;
  state.spotSweepPhaseSec += dt;

  const azRad = (state.azimuthDeg * Math.PI) / 180;
  // Elevación baja cerca de 0°/180° (bocas de arcos 3-bloques) y más alta en 90°/270°
  const cos2Az = Math.cos(azRad * 2); // +1 en 0°/180°, -1 en 90°/270°
  state.elevationDeg = Number((27 - cos2Az * 14).toFixed(2)); // 13° .. 41°

  if (state.mode === 'FOCO_BARRIDO') {
    state.spotActive = true;
    const t = state.spotSweepPhaseSec * 0.42;
    state.spotX = Number((Math.sin(t) * 3.15).toFixed(3));
    state.spotZ = Number((Math.sin(t * 0.65 + 0.8) * 2.85).toFixed(3));
  } else {
    state.spotActive = false;
  }

  return syncRoomLightPosition(state);
}

/**
 * Orienta la luz espacial para iluminar directamente la posición actual del escarabajo,
 * obligándolo a perder la sombra de su refugio actual y buscar otro de forma autónoma.
 */
export function aimLightToExposePose(
  state: RoomLightState,
  pose: { x: number; y: number; z: number },
  obstacles: readonly Obstacle3D[]
): RoomLightState {
  const candidateElevations = [13, 22, 34, 48];
  for (let ei = 0; ei < candidateElevations.length; ei++) {
    const el = candidateElevations[ei];
    for (let step = 0; step < 24; step++) {
      const az = (step * 15) % 360;
      const probe: RoomLightState = syncRoomLightPosition({
        ...state,
        azimuthDeg: az,
        elevationDeg: el,
        spotActive: state.spotActive,
        spotX: pose.x,
        spotZ: pose.z,
      });
      const reading = computeDorsalShadowSensor(pose, obstacles, probe);
      if (!reading.inShadow) {
        state.azimuthDeg = az;
        state.elevationDeg = el;
        state.spotX = Number(pose.x.toFixed(2));
        state.spotZ = Number(pose.z.toFixed(2));
        return syncRoomLightPosition(state);
      }
    }
  }
  // Si estuviera completamente encerrado, al menos alinear el foco puntual encima
  state.spotActive = true;
  state.spotX = Number(pose.x.toFixed(2));
  state.spotZ = Number(pose.z.toFixed(2));
  return syncRoomLightPosition(state);
}

export interface PhysicsStepResult {
  pose: BeetlePose3D;
  collided: boolean;
  hitLabel: string | null;
  valve?: StructuralTensionValveResult;
}

export interface FoodSource3D {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  energy: number;
  internalEnergy: number; // Reserva interna de olor E_0 = 360 (se desgasta q = 6/ciclo)
  maxEnergy: number;
  emitAccumSec: number;
  ageSec: number;
  active: boolean;
  respawnSec: number;
  label: string;
  gep: FoodGep5x3; // Grilla GEP 5×3 (15 bits activos L_comida + 15 huecos C_comida)
}

export interface WaterBowl3D {
  id: string;
  x: number;
  z: number;
  radius: number;
  active: boolean;
  label: string;
  sealMask5x3: readonly number[]; // Sello geométrico anillo hueco 5×3
}

export interface OlfactoryReading {
  olfIzqBits: number;
  olfDerBits: number;
  smellIzqRaw: number;
  smellDerRaw: number;
  nearestFoodDistM: number | null;
  nearestWaterDistM?: number | null;
  activeFoodsCount: number;
  minRemainingLifePct: number;
  peakOdorConc: number;
}

function mkFood(
  id: string,
  x: number,
  z: number,
  label: string,
  y = 0
): FoodSource3D {
  return {
    id,
    x,
    y,
    z,
    radius: 0.16,
    energy: 90,
    internalEnergy: 720,
    maxEnergy: 720,
    emitAccumSec: 0.45, // Primer pulso inmediato al iniciar la sala
    ageSec: 0,
    active: true,
    respawnSec: 0,
    label,
    gep: createFullFoodGep5x3(),
  };
}

export function getFoodPreset(preset: ObstaclePresetId, seed = 1): FoodSource3D[] {
  switch (preset) {
    case 'plataforma_vuelo':
      return [
        // Comida elevada a 0,96 m sobre la Plataforma Aérea central (inalcanzable caminando: 0,96 m > 0,18 m)
        mkFood('food_1', 0.0, -0.85, 'Néctar en Plataforma (0,96 m)', 0.96),
      ];
    case 'slalom_columnas':
      return [mkFood('food_1', 0.4, -3.4, 'Néctar Único')];
    case 'laberinto_geometrico':
      return [
        // Detrás del ala izquierda de muro_centro (x=0, z=-1.4, ancho 2.4 m) con margen libre >= 0.65 m
        mkFood('food_1', -0.75, -2.45, 'Néctar Único Tras Muro'),
      ];
    case 'tuneles_estrechos':
      return [mkFood('food_1', 0.0, -1.75, 'Néctar Único Túnel')];
    case 'escalada_estructuras':
      return [mkFood('food_1', -1.85, -0.95, 'Néctar Único Plataforma')];
    case 'camara_sombra':
      return [mkFood('food_1', -1.55, -2.85, 'Néctar Único Sombra')];
    case 'formas_desordenadas': {
      const fx = seed % 2 === 0 ? 3.1 : -3.1;
      const fz = -3.35;
      return [mkFood('food_1', fx, fz, `Néctar Único (#${seed})`)];
    }
    case 'sala_mixta':
    default:
      return [mkFood('food_1', -0.95, -0.85, 'Néctar Único')];
  }
}

export function getNearestActiveFoodDist(
  pose: { x: number; z: number },
  foods: readonly FoodSource3D[]
): number | null {
  let nearest: number | null = null;
  for (let i = 0; i < foods.length; i++) {
    if (!foods[i].active) continue;
    const d = Math.hypot(foods[i].x - pose.x, foods[i].z - pose.z);
    if (nearest === null || d < nearest) nearest = d;
  }
  return nearest;
}

export function getWaterBowlPreset(preset: ObstaclePresetId, seed = 1): WaterBowl3D[] {
  switch (preset) {
    case 'plataforma_vuelo':
      return [{ id: 'water_1', x: 2.35, z: 0.85, radius: 0.22, active: true, label: 'Pocillo Único (Suelo)', sealMask5x3: SELLO_AGUA_5X3 }];
    case 'slalom_columnas':
      return [{ id: 'water_1', x: -1.85, z: -0.15, radius: 0.22, active: true, label: 'Pocillo Único', sealMask5x3: SELLO_AGUA_5X3 }];
    case 'laberinto_geometrico':
      return [{ id: 'water_1', x: 1.85, z: -0.85, radius: 0.22, active: true, label: 'Pocillo Único', sealMask5x3: SELLO_AGUA_5X3 }];
    case 'tuneles_estrechos':
      return [{ id: 'water_1', x: 1.95, z: 0.95, radius: 0.22, active: true, label: 'Pocillo Único', sealMask5x3: SELLO_AGUA_5X3 }];
    case 'escalada_estructuras':
      return [{ id: 'water_1', x: 2.1, z: 0.25, radius: 0.22, active: true, label: 'Pocillo Único', sealMask5x3: SELLO_AGUA_5X3 }];
    case 'camara_sombra':
      return [{ id: 'water_1', x: 2.25, z: -0.15, radius: 0.22, active: true, label: 'Pocillo Único', sealMask5x3: SELLO_AGUA_5X3 }];
    case 'formas_desordenadas': {
      const wx = seed % 2 === 0 ? -3.45 : 3.45;
      return [{ id: 'water_1', x: wx, z: -1.65, radius: 0.22, active: true, label: 'Pocillo Único', sealMask5x3: SELLO_AGUA_5X3 }];
    }
    case 'sala_mixta':
    default:
      return [{ id: 'water_1', x: 1.25, z: -0.45, radius: 0.22, active: true, label: 'Pocillo Único', sealMask5x3: SELLO_AGUA_5X3 }];
  }
}

export function getNearestWaterBowlDist(
  pose: { x: number; z: number },
  bowls: readonly WaterBowl3D[]
): number | null {
  let nearest: number | null = null;
  for (let i = 0; i < bowls.length; i++) {
    if (!bowls[i].active) continue;
    const d = Math.hypot(bowls[i].x - pose.x, bowls[i].z - pose.z);
    if (nearest === null || d < nearest) nearest = d;
  }
  return nearest;
}

export function findContactWaterBowl(
  pose: { x: number; z: number },
  bowls: readonly WaterBowl3D[]
): WaterBowl3D | null {
  let closest: WaterBowl3D | null = null;
  let closestDist = Infinity;
  for (let i = 0; i < bowls.length; i++) {
    const b = bowls[i];
    if (!b.active) continue;
    const dist = Math.hypot(b.x - pose.x, b.z - pose.z);
    if (dist <= BEETLE_RADIUS + b.radius + 0.08 && dist < closestDist) {
      closest = b;
      closestDist = dist;
    }
  }
  return closest;
}

export function computeOlfactoryGradients(
  pose: BeetlePose3D,
  foods: readonly FoodSource3D[],
  hungerGate: 0 | 1
): OlfactoryReading {
  const nearestFoodDistM = getNearestActiveFoodDist(pose, foods);
  const activeFoods = foods.filter((f) => f.active);
  const minRemainingLifePct =
    activeFoods.length > 0
      ? Math.round(
          Math.min(
            ...activeFoods.map((f) => (f.internalEnergy / Math.max(1, f.maxEnergy)) * 100)
          )
        )
      : 0;

  if (hungerGate === 0) {
    return {
      olfIzqBits: 0,
      olfDerBits: 0,
      smellIzqRaw: 0,
      smellDerRaw: 0,
      nearestFoodDistM,
      activeFoodsCount: activeFoods.length,
      minRemainingLifePct,
      peakOdorConc: 0,
    };
  }

  // Fallback analítico solo para pruebas aisladas sin render WebGL
  const antAngle = 0.48;
  const antDist = 0.44;
  const lx = pose.x - Math.sin(pose.yaw + antAngle) * antDist;
  const lz = pose.z - Math.cos(pose.yaw + antAngle) * antDist;
  const rx = pose.x - Math.sin(pose.yaw - antAngle) * antDist;
  const rz = pose.z - Math.cos(pose.yaw - antAngle) * antDist;

  let smellIzqRaw = 0;
  let smellDerRaw = 0;
  let bestTarget: FoodSource3D | null = null;
  let bestScore = -1;

  for (let i = 0; i < activeFoods.length; i++) {
    const f = activeFoods[i];
    const dl = Math.hypot(f.x - lx, f.z - lz);
    const dr = Math.hypot(f.x - rx, f.z - rz);
    const sL = 1 / (0.35 + dl * dl * 0.22);
    const sR = 1 / (0.35 + dr * dr * 0.22);
    smellIzqRaw += sL;
    smellDerRaw += sR;
    const total = sL + sR;
    if (total > bestScore) {
      bestScore = total;
      bestTarget = f;
    }
  }

  const totalSmell = smellIzqRaw + smellDerRaw;
  let relDiff = totalSmell > 1e-4 ? (smellIzqRaw - smellDerRaw) / totalSmell : 0;

  if (bestTarget && Math.abs(relDiff) < 0.1) {
    const fx = -Math.sin(pose.yaw);
    const fz = -Math.cos(pose.yaw);
    const dot = fx * (bestTarget.x - pose.x) + fz * (bestTarget.z - pose.z);
    if (dot < 0) {
      relDiff = pose.evasionSign * 0.45;
    }
  }

  let olfIzqBits = 0;
  let olfDerBits = 0;
  if (relDiff >= 0.08) {
    olfIzqBits = Math.min(9, Math.max(6, Math.round(5 + relDiff * 6)));
  } else if (relDiff <= -0.08) {
    olfDerBits = Math.min(9, Math.max(6, Math.round(5 - relDiff * 6)));
  }

  return {
    olfIzqBits,
    olfDerBits,
    smellIzqRaw,
    smellDerRaw,
    nearestFoodDistM,
    activeFoodsCount: activeFoods.length,
    minRemainingLifePct,
    peakOdorConc: 0,
  };
}

export function findContactFoodSource(
  pose: { x: number; y?: number; z: number },
  foods: readonly FoodSource3D[]
): FoodSource3D | null {
  let closest: FoodSource3D | null = null;
  let closestDist = Infinity;
  const maxRange = BEETLE_RADIUS + 0.16 + 0.17;
  const poseY = pose.y ?? 0;
  for (let i = 0; i < foods.length; i++) {
    const f = foods[i];
    if (!f.active || f.gep.activeBits <= 0) continue;
    // Contacto real en 3D: exige coincidir también en altura (no come comida elevada desde el suelo)
    if (Math.abs((f.y ?? 0) - poseY) > 0.34) continue;
    const dist = Math.hypot(f.x - pose.x, f.z - pose.z);
    if (dist <= Math.max(maxRange, BEETLE_RADIUS + f.radius + 0.08) && dist < closestDist) {
      closest = f;
      closestDist = dist;
    }
  }
  return closest;
}

export function stepFoodInteractions(
  pose: BeetlePose3D,
  foods: FoodSource3D[],
  _dtSec: number,
  hungerGate: 0 | 1,
  estomagoMasa: number,
  estomagoMax = 90
): { fedEnergy: number; fedLabel: string | null } {
  let fedEnergy = 0;
  let fedLabel: string | null = null;

  for (let i = 0; i < foods.length; i++) {
    const f = foods[i];
    if (!f.active) continue;

    const dist = Math.hypot(f.x - pose.x, f.z - pose.z);
    const canEat = hungerGate === 1 && estomagoMasa < estomagoMax;
    if (canEat && dist <= BEETLE_RADIUS + f.radius + 0.08) {
      f.active = false;
      f.respawnSec = 10;
      f.internalEnergy = 0;
      f.gep.gepL.fill(0);
      f.gep.gepC.fill(1);
      f.gep.bitMask15 = 0;
      f.gep.activeBits = 0;
      f.gep.absorbedBits = f.gep.initialBits;
      fedEnergy += f.energy;
      fedLabel = f.label;
    }
  }

  return { fedEnergy, fedLabel };
}

export function getObstaclePresetMeta(preset: ObstaclePresetId): {
  id: ObstaclePresetId;
  nombre: string;
  descripcion: string;
} {
  switch (preset) {
    case 'plataforma_vuelo':
      return {
        id: 'plataforma_vuelo',
        nombre: 'Plataforma Aérea',
        descripcion:
          'Comida sobre plataforma de 0,96 m: solo despega cuando hay hambre y el núcleo en u=0 obliga a subir la mirada',
      };
    case 'slalom_columnas':
      return {
        id: 'slalom_columnas',
        nombre: 'Slalom Columnas',
        descripcion: 'Cilindros y prismas hexagonales alternados para asimetría C3/C6',
      };
    case 'laberinto_geometrico':
      return {
        id: 'laberinto_geometrico',
        nombre: 'Bloques & Muros',
        descripcion: 'Cubos, pilares y muro central de alto contraste',
      };
    case 'camara_sombra':
      return {
        id: 'camara_sombra',
        nombre: 'Cámara Sombra |RGB−B/N|',
        descripcion: 'Cromática pura y siluetas oscuras para prueba de Lectura Sombra',
      };
    case 'tuneles_estrechos':
      return {
        id: 'tuneles_estrechos',
        nombre: 'Túneles & Brechas',
        descripcion: 'Paso de 58 cm (cabe 30 cm / 3b) vs rendija de 20 cm (no cabe, rota cabeza)',
      };
    case 'escalada_estructuras':
      return {
        id: 'escalada_estructuras',
        nombre: 'Escalada & Tamaños',
        descripcion:
          'Plataformas escalables (12–22 cm alto, ≥30 cm) vs viga estrecha (18 cm) y muro alto',
      };
    case 'formas_desordenadas':
      return {
        id: 'formas_desordenadas',
        nombre: 'Formas Desordenadas',
        descripcion:
          'Bloques mixtos por semilla + refugios de 3 bloques apilados con sombra oscura real',
      };
    case 'sala_mixta':
    default:
      return {
        id: 'sala_mixta',
        nombre: 'Contenedor Mixto',
        descripcion: 'Cilindros, cubo, prisma hexagonal y pirámide dentro de la sala',
      };
  }
}

export function generateDisorderedShapesPreset(seed = 1): Obstacle3D[] {
  let s = (Math.floor(seed) * 1664525 + 1013904223) >>> 0;
  const nextRand = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const shapes: ObstacleShape[] = ['box', 'cylinder', 'hex', 'pyramid'];
  const palette = [
    { color: '#0F4C5C', accent: '#22D3EE' },
    { color: '#1E293B', accent: '#38BDF8' },
    { color: '#78350F', accent: '#FBBF24' },
    { color: '#064E3B', accent: '#34D399' },
    { color: '#312E81', accent: '#A78BFA' },
    { color: '#7C2D12', accent: '#FB7185' },
  ];

  const items: Obstacle3D[] = [];

  // 2 conjuntos de 3 bloques apilados (2 laterales + 1 dintel superior) -> sombra oscura real (vano 54×28 cm)
  const roof1X = -1.95 + (nextRand() - 0.5) * 0.6;
  const roof1Z = -0.35 + (nextRand() - 0.5) * 0.7;
  const roof2X = 1.95 + (nextRand() - 0.5) * 0.6;
  const roof2Z = 0.55 + (nextRand() - 0.5) * 0.7;
  const roofs = [
    { id: 'refugio_1', x: Number(roof1X.toFixed(2)), z: Number(roof1Z.toFixed(2)), label: '3 Bloques Oeste' },
    { id: 'refugio_2', x: Number(roof2X.toFixed(2)), z: Number(roof2Z.toFixed(2)), label: '3 Bloques Este' },
  ];

  roofs.forEach((rf, idx) => {
    const pal = palette[idx % palette.length];
    const sideW = 0.24;
    const sideD = 0.96;
    const clearH = 0.28; // > 18 cm alto del escarabajo achicado
    const sideOff = 0.39; // Vano libre interior = 0.78 - 0.24 = 0.54 m (54 cm > 30 cm)
    items.push({
      id: `${rf.id}_techo`,
      shape: 'box',
      x: rf.x,
      z: rf.z,
      radius: 0.62,
      width: 1.06,
      depth: sideD,
      height: 0.16,
      elevationY: clearH,
      colorHex: '#1E293B',
      accentHex: pal.accent,
      label: `${rf.label} Dintel`,
    });
    items.push({
      id: `${rf.id}_pilar_a`,
      shape: 'box',
      x: Number((rf.x - sideOff).toFixed(2)),
      z: rf.z,
      radius: 0.2,
      width: sideW,
      depth: sideD,
      height: clearH,
      elevationY: 0,
      colorHex: pal.color,
      accentHex: pal.accent,
      label: `${rf.label} Bloque A`,
    });
    items.push({
      id: `${rf.id}_pilar_b`,
      shape: 'box',
      x: Number((rf.x + sideOff).toFixed(2)),
      z: rf.z,
      radius: 0.2,
      width: sideW,
      depth: sideD,
      height: clearH,
      elevationY: 0,
      colorHex: pal.color,
      accentHex: pal.accent,
      label: `${rf.label} Bloque B`,
    });
  });

  // 7 formas geométricas desordenadas por semilla sin bloquear spawn (0, 2.65), comida ni pocillo de agua
  const foodSpot = getFoodPreset('formas_desordenadas', seed)[0];
  const waterSpot = getWaterBowlPreset('formas_desordenadas', seed)[0];
  let created = 0;
  let guard = 0;
  while (created < 7 && guard < 80) {
    guard += 1;
    const cx = Number((-3.85 + nextRand() * 7.7).toFixed(2));
    const cz = Number((-3.85 + nextRand() * 7.5).toFixed(2));
    if (Math.hypot(cx - 0, cz - 2.65) < 1.35) continue;
    if (foodSpot && Math.hypot(cx - foodSpot.x, cz - foodSpot.z) < 1.25) continue;
    if (waterSpot && Math.hypot(cx - waterSpot.x, cz - waterSpot.z) < 1.25) continue;
    const nearOther = items.some((it) => Math.hypot(it.x - cx, it.z - cz) < 1.2);
    if (nearOther) continue;

    const shape = shapes[Math.floor(nextRand() * shapes.length)];
    const pal = palette[(created + 2) % palette.length];
    const isLowStep = created === 0 && shape === 'box';
    const w = Number((isLowStep ? 0.85 : 0.64 + nextRand() * 0.65).toFixed(2));
    const d = Number((isLowStep ? 0.85 : 0.64 + nextRand() * 0.65).toFixed(2));
    const r = Number((0.42 + nextRand() * 0.22).toFixed(2));
    const h = Number((isLowStep ? 0.13 : 0.85 + nextRand() * 1.15).toFixed(2));

    items.push({
      id: `rand_${seed}_${created}`,
      shape,
      x: cx,
      z: cz,
      radius: r,
      width: w,
      depth: d,
      height: h,
      elevationY: 0,
      colorHex: pal.color,
      accentHex: pal.accent,
      label: `Forma #${created + 1} (${shape})`,
    });
    created += 1;
  }

  return items;
}

export function getObstaclePreset(preset: ObstaclePresetId, seed = 1): Obstacle3D[] {
  switch (preset) {
    case 'formas_desordenadas':
      return generateDisorderedShapesPreset(seed);
    case 'slalom_columnas':
      return [
        {
          id: 'col_1',
          shape: 'cylinder',
          x: -1.3,
          z: -1.8,
          radius: 0.56,
          width: 1.12,
          depth: 1.12,
          height: 2.3,
          colorHex: '#0F4C5C',
          accentHex: '#22D3EE',
          label: 'Cilindro Cian 1',
        },
        {
          id: 'hex_2',
          shape: 'hex',
          x: 1.45,
          z: -0.2,
          radius: 0.62,
          width: 1.24,
          depth: 1.24,
          height: 2.2,
          colorHex: '#1E293B',
          accentHex: '#F59E0B',
          label: 'Prisma Hexagonal 2',
        },
        {
          id: 'col_3',
          shape: 'cylinder',
          x: -1.35,
          z: 1.65,
          radius: 0.58,
          width: 1.16,
          depth: 1.16,
          height: 2.3,
          colorHex: '#7C2D12',
          accentHex: '#FBBF24',
          label: 'Cilindro Ámbar 3',
        },
        {
          id: 'pyr_4',
          shape: 'pyramid',
          x: 2.4,
          z: -2.9,
          radius: 0.72,
          width: 1.44,
          depth: 1.44,
          height: 1.9,
          colorHex: '#312E81',
          accentHex: '#A78BFA',
          label: 'Pirámide Indigo',
        },
        {
          id: 'box_5',
          shape: 'box',
          x: -2.8,
          z: -3.2,
          radius: 0.68,
          width: 1.15,
          depth: 1.15,
          height: 1.8,
          colorHex: '#1F2937',
          accentHex: '#38BDF8',
          label: 'Cubo Pizarra',
        },
      ];

    case 'laberinto_geometrico':
      return [
        {
          id: 'muro_centro',
          shape: 'box',
          x: 0.0,
          z: -1.4,
          radius: 0.85,
          width: 2.4,
          depth: 0.75,
          height: 1.9,
          colorHex: '#111827',
          accentHex: '#F43F5E',
          label: 'Bloque Frontal',
        },
        {
          id: 'muro_izq',
          shape: 'box',
          x: -2.85,
          z: 0.8,
          radius: 0.75,
          width: 1.2,
          depth: 2.2,
          height: 2.1,
          colorHex: '#164E63',
          accentHex: '#22D3EE',
          label: 'Bloque Izquierdo',
        },
        {
          id: 'muro_der',
          shape: 'box',
          x: 2.85,
          z: 0.9,
          radius: 0.75,
          width: 1.2,
          depth: 2.2,
          height: 2.1,
          colorHex: '#78350F',
          accentHex: '#F59E0B',
          label: 'Bloque Derecho',
        },
        // 3 bloques apilados formando hueco de sombra (vano 54 cm × 28 cm)
        {
          id: 'cueva_lab_a',
          shape: 'box',
          x: 1.36,
          z: 1.55,
          radius: 0.2,
          width: 0.24,
          depth: 0.92,
          height: 0.28,
          colorHex: '#0F4C5C',
          accentHex: '#38BDF8',
          label: '3 Bloques Lab A',
        },
        {
          id: 'cueva_lab_b',
          shape: 'box',
          x: 2.14,
          z: 1.55,
          radius: 0.2,
          width: 0.24,
          depth: 0.92,
          height: 0.28,
          colorHex: '#0F4C5C',
          accentHex: '#38BDF8',
          label: '3 Bloques Lab B',
        },
        {
          id: 'cueva_lab_techo',
          shape: 'box',
          x: 1.75,
          z: 1.55,
          radius: 0.6,
          width: 1.06,
          depth: 0.92,
          height: 0.16,
          elevationY: 0.28,
          colorHex: '#1E293B',
          accentHex: '#38BDF8',
          label: '3 Bloques Lab Dintel',
        },
        {
          id: 'hex_norte',
          shape: 'hex',
          x: -2.2,
          z: -3.3,
          radius: 0.65,
          width: 1.3,
          depth: 1.3,
          height: 2.4,
          colorHex: '#064E3B',
          accentHex: '#34D399',
          label: 'Prisma Norte',
        },
        {
          id: 'col_sur',
          shape: 'cylinder',
          x: 2.3,
          z: -3.2,
          radius: 0.6,
          width: 1.2,
          depth: 1.2,
          height: 2.4,
          colorHex: '#3B0764',
          accentHex: '#C084FC',
          label: 'Columna Este',
        },
      ];

    case 'camara_sombra':
      return [
        {
          id: 'croma_rojo',
          shape: 'box',
          x: -1.65,
          z: -1.65,
          radius: 0.65,
          width: 1.05,
          depth: 1.05,
          height: 1.7,
          colorHex: '#B91C1C',
          accentHex: '#FCA5A5',
          label: 'Cubo Croma Rojo',
        },
        {
          id: 'croma_cian',
          shape: 'cylinder',
          x: 1.75,
          z: -1.45,
          radius: 0.56,
          width: 1.12,
          depth: 1.12,
          height: 2.0,
          colorHex: '#0284C7',
          accentHex: '#7DD3FC',
          label: 'Cilindro Croma Cian',
        },
        {
          id: 'sombra_obsidiana',
          shape: 'pyramid',
          x: 0.0,
          z: -3.1,
          radius: 0.8,
          width: 1.5,
          depth: 1.5,
          height: 2.1,
          colorHex: '#090D16',
          accentHex: '#E2E8F0',
          label: 'Pirámide Sombra',
        },
        {
          id: 'croma_esmeralda',
          shape: 'hex',
          x: 2.8,
          z: 1.8,
          radius: 0.62,
          width: 1.24,
          depth: 1.24,
          height: 1.85,
          colorHex: '#047857',
          accentHex: '#6EE7B7',
          label: 'Hexágono Verde',
        },
        {
          id: 'croma_ambar',
          shape: 'cylinder',
          x: -2.7,
          z: 1.9,
          radius: 0.55,
          width: 1.1,
          depth: 1.1,
          height: 2.1,
          colorHex: '#B45309',
          accentHex: '#FDE68A',
          label: 'Columna Ámbar',
        },
      ];

    case 'tuneles_estrechos':
      return [
        // Túnel pasable: caras internas en x = -0.29 y +0.29 -> brecha de 58 cm (> 30 cm chasis)
        {
          id: 'tunel_ok_izq',
          shape: 'box',
          x: -0.89,
          z: -0.1,
          radius: 0.75,
          width: 1.2,
          depth: 1.85,
          height: 1.6,
          colorHex: '#0F4C5C',
          accentHex: '#22D3EE',
          label: 'Muro Túnel Izq (58cm)',
        },
        {
          id: 'tunel_ok_der',
          shape: 'box',
          x: 0.89,
          z: -0.1,
          radius: 0.75,
          width: 1.2,
          depth: 1.85,
          height: 1.6,
          colorHex: '#0F4C5C',
          accentHex: '#22D3EE',
          label: 'Muro Túnel Der (58cm)',
        },
        // Rendija estrecha al fondo: caras internas en x = -0.10 y +0.10 -> 20 cm (< 30 cm: NO CABE)
        {
          id: 'rendija_izq',
          shape: 'box',
          x: -0.8,
          z: -3.1,
          radius: 0.78,
          width: 1.4,
          depth: 0.9,
          height: 1.8,
          colorHex: '#7F1D1D',
          accentHex: '#FB7185',
          label: 'Rendija 20cm Izq',
        },
        {
          id: 'rendija_der',
          shape: 'box',
          x: 0.8,
          z: -3.1,
          radius: 0.78,
          width: 1.4,
          depth: 0.9,
          height: 1.8,
          colorHex: '#7F1D1D',
          accentHex: '#FB7185',
          label: 'Rendija 20cm Der',
        },
      ];

    case 'escalada_estructuras':
      return [
        // Escalón 1 compatible con tamaño del cuerpo (12 cm <= 18 cm, ancho 78 cm >= 30 cm) -> ESCALA
        {
          id: 'escalon_1',
          shape: 'box',
          x: -0.65,
          z: 0.95,
          radius: 0.5,
          width: 0.78,
          depth: 0.85,
          height: 0.12,
          colorHex: '#0D9488',
          accentHex: '#5EEAD4',
          label: 'Escalón Cuerpo 1 (12×78cm)',
        },
        // Escalón 2 conectado (+10 cm sobre Escalón 1 -> 22 cm total) -> ESCALA SI VIENE DE ESCALÓN 1
        {
          id: 'escalon_2',
          shape: 'box',
          x: -0.65,
          z: -0.1,
          radius: 0.5,
          width: 0.78,
          depth: 0.85,
          height: 0.22,
          colorHex: '#0284C7',
          accentHex: '#7DD3FC',
          label: 'Plataforma Nivel 2 (22×78cm)',
        },
        // Viga estrecha más pequeña que su cuerpo (18 cm < 30 cm) -> DESCARTA Y RODEA
        {
          id: 'viga_estrecha',
          shape: 'box',
          x: 1.15,
          z: 0.65,
          radius: 0.25,
          width: 0.18,
          depth: 1.35,
          height: 0.14,
          colorHex: '#B45309',
          accentHex: '#FCD34D',
          label: 'Viga Estrecha 18cm (< 30cm)',
        },
        // Muro alto no escalable (1.45 m > 18 cm) -> CAMINA POR LA ORILLA
        {
          id: 'muro_orilla',
          shape: 'box',
          x: 2.15,
          z: -1.85,
          radius: 0.8,
          width: 1.45,
          depth: 1.45,
          height: 1.45,
          colorHex: '#1E293B',
          accentHex: '#F43F5E',
          label: 'Muro Alto 1.45m (No escalable)',
        },
        // Plataforma baja independiente al norte (14 cm <= 18 cm, ancho 76 cm) -> ESCALA
        {
          id: 'puente_norte',
          shape: 'box',
          x: -2.2,
          z: -2.4,
          radius: 0.5,
          width: 0.76,
          depth: 0.76,
          height: 0.14,
          colorHex: '#047857',
          accentHex: '#6EE7B7',
          label: 'Plataforma Norte (14×76cm)',
        },
      ];

    case 'plataforma_vuelo':
      return [
        // Plataforma aérea de comida (losa 0,72..0,96 m) sostenida por pilares laterales:
        // deja una cueva cuadrada transitable y con sombra real justo debajo del alimento (vano 1,12 × 0,72 m)
        {
          id: 'plataforma_pilar_izq',
          shape: 'box',
          x: -0.7,
          z: -0.85,
          radius: 0.24,
          width: 0.28,
          depth: 1.44,
          height: 0.72,
          elevationY: 0,
          colorHex: '#1E293B',
          accentHex: '#38BDF8',
          label: 'Pilar Izq Cueva Plataforma',
        },
        {
          id: 'plataforma_pilar_der',
          shape: 'box',
          x: 0.7,
          z: -0.85,
          radius: 0.24,
          width: 0.28,
          depth: 1.44,
          height: 0.72,
          elevationY: 0,
          colorHex: '#1E293B',
          accentHex: '#38BDF8',
          label: 'Pilar Der Cueva Plataforma',
        },
        {
          id: 'plataforma_aerea_comida',
          shape: 'box',
          x: 0.0,
          z: -0.85,
          radius: 0.92,
          width: 1.68,
          depth: 1.56,
          height: 0.24,
          elevationY: 0.72,
          colorHex: '#0F2942',
          accentHex: '#38BDF8',
          label: 'Losa Aérea Néctar (0,72–0,96 m)',
        },
        // Refugio de sombra en suelo al oeste (cueva cuadrada secundaria)
        {
          id: 'refugio_vuelo_izq',
          shape: 'box',
          x: -2.95,
          z: -1.85,
          radius: 0.28,
          width: 0.34,
          depth: 1.05,
          height: 0.65,
          elevationY: 0,
          colorHex: '#1E293B',
          accentHex: '#64748B',
          label: 'Pilar Refugio Oeste A',
        },
        {
          id: 'refugio_vuelo_der',
          shape: 'box',
          x: -1.75,
          z: -1.85,
          radius: 0.28,
          width: 0.34,
          depth: 1.05,
          height: 0.65,
          elevationY: 0,
          colorHex: '#1E293B',
          accentHex: '#64748B',
          label: 'Pilar Refugio Oeste B',
        },
        {
          id: 'refugio_vuelo_techo',
          shape: 'box',
          x: -2.35,
          z: -1.85,
          radius: 0.85,
          width: 1.68,
          depth: 1.18,
          height: 0.24,
          elevationY: 0.65,
          colorHex: '#0F172A',
          accentHex: '#22D3EE',
          label: 'Techo Refugio Oeste',
        },
        // Cueva triangular abierta al noreste (00100 / 01010 / 10001) para probar el invariante T H I D S = 11111
        {
          id: 'cueva_triangular_ne',
          shape: 'triangular_cave',
          x: 2.35,
          z: -1.85,
          radius: 0.96,
          width: 1.76,
          depth: 1.32,
          height: 1.18,
          elevationY: 0,
          colorHex: '#3B2818',
          accentHex: '#FBBF24',
          label: 'Cueva Triangular Abierta (NE)',
        },
      ];

    case 'sala_mixta':
    default:
      return [
        {
          id: 'cyl_nw',
          shape: 'cylinder',
          x: -2.1,
          z: -1.75,
          radius: 0.58,
          width: 1.16,
          depth: 1.16,
          height: 2.25,
          colorHex: '#0F4C5C',
          accentHex: '#22D3EE',
          label: 'Columna Cian',
        },
        {
          id: 'box_ne',
          shape: 'box',
          x: 2.2,
          z: -1.9,
          radius: 0.72,
          width: 1.22,
          depth: 1.22,
          height: 1.65,
          colorHex: '#78350F',
          accentHex: '#FBBF24',
          label: 'Cubo Ámbar',
        },
        {
          id: 'pyr_center',
          shape: 'pyramid',
          x: 0.05,
          z: -3.25,
          radius: 0.78,
          width: 1.48,
          depth: 1.48,
          height: 2.0,
          colorHex: '#1E1B4B',
          accentHex: '#818CF8',
          label: 'Pirámide Norte',
        },
        {
          id: 'hex_sw',
          shape: 'hex',
          x: -2.55,
          z: 2.1,
          radius: 0.64,
          width: 1.28,
          depth: 1.28,
          height: 1.9,
          colorHex: '#064E3B',
          accentHex: '#34D399',
          label: 'Prisma Hexagonal',
        },
        {
          id: 'cyl_se',
          shape: 'cylinder',
          x: 2.45,
          z: 1.95,
          radius: 0.54,
          width: 1.08,
          depth: 1.08,
          height: 2.35,
          colorHex: '#1F2937',
          accentHex: '#F43F5E',
          label: 'Columna Obsidiana',
        },
      ];
  }
}

export function createInitialBeetlePose(): BeetlePose3D {
  return {
    x: 0.0,
    y: 0.0,
    z: 2.65,
    yaw: 0.08, // Ligeramente inclinado hacia el interior de la sala (-Z)
    headYaw: 0,
    speed: 0,
    yawRate: 0,
    gaitPhase: 0,
    evasionSign: 1,
    evasionHoldSec: 0,
    tactileEscapeSec: 0,
    isTouchingWallOrObs: false,
    cornerScanActive: false,
    goalHeadingYaw: null,
    goalConditionType: null,
    cornerHoldForwardSec: 0,
    cornerStuckSec: 0,
    isAirborne: false,
    pitchRad: 0,
    rollRad: 0,
    headPitchRad: 0,
    elytraOpen: 0,
    wingBeatPhase: 0,
  };
}

/**
 * Verifica si un obstáculo sólido es escalable caminando desde la altura poseY:
 * - Superficie superior plana (no pirámide ni cueva triangular)
 * - Base apoyada cerca o debajo de poseY
 * - Ancho/fondo >= BEETLE_MIN_SUPPORT_WIDTH_M (0,28 m)
 * - Escalón neto (topY - poseY) <= BEETLE_MAX_STEP_UP_M (0,18 m)
 */
export function isObstacleClimbableFromY(obs: Obstacle3D, poseY: number): boolean {
  if (obs.shape === 'pyramid' || obs.shape === 'triangular_cave') return false;
  const obsBaseY = obs.elevationY ?? 0;
  const obsTopY = obsBaseY + obs.height;
  if (obsBaseY > poseY + 0.05) return false;
  const obsSpanX = obs.shape === 'box' ? obs.width : obs.radius * 2;
  const obsSpanZ = obs.shape === 'box' ? obs.depth : obs.radius * 2;
  if (obsSpanX < BEETLE_MIN_SUPPORT_WIDTH_M || obsSpanZ < BEETLE_MIN_SUPPORT_WIDTH_M) {
    return false;
  }
  const stepDelta = obsTopY - poseY;
  return stepDelta <= BEETLE_MAX_STEP_UP_M + 0.005;
}

/**
 * Detecta si existe un objeto escalable caminando directamente frente al escarabajo (0,18..0,44 m)
 * para permitir que el marcapasos abra paso de subida sin confundirlo con muro alto.
 */
export function hasClimbableObjectAhead(
  pose: { x: number; y: number; z: number; yaw: number },
  obstacles: readonly Obstacle3D[]
): boolean {
  const fx = -Math.sin(pose.yaw);
  const fz = -Math.cos(pose.yaw);
  for (let dStep = 0; dStep < 2; dStep++) {
    const dist = dStep === 0 ? 0.24 : 0.42;
    const px = pose.x + fx * dist;
    const pz = pose.z + fz * dist;
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (!isObstacleClimbableFromY(obs, pose.y)) continue;
      const topY = (obs.elevationY ?? 0) + obs.height;
      if (topY <= pose.y + 0.025) continue;
      const inside =
        obs.shape === 'box'
          ? Math.abs(px - obs.x) <= obs.width / 2 + 0.06 &&
            Math.abs(pz - obs.z) <= obs.depth / 2 + 0.06
          : Math.hypot(px - obs.x, pz - obs.z) <= obs.radius + 0.06;
      if (inside) return true;
    }
  }
  return false;
}

/**
 * Calcula la altura máxima de soporte/obstáculo directamente debajo de (x, z)
 * para el sensor ventral a 180° en Z7* (ignora puentes/techos por encima del cuerpo).
 */
export function computeGroundHeightAtPose(
  x: number,
  z: number,
  obstacles: readonly Obstacle3D[],
  currentY = ROOM_HEIGHT
): number {
  let maxTopY = 0;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.shape === 'triangular_cave') continue;
    const obsBaseY = obs.elevationY ?? 0;
    const obsTopY = obsBaseY + obs.height;
    // Ignorar techos elevados por encima del cuerpo
    if (obsBaseY >= currentY + BEETLE_HEIGHT_M + 0.04) continue;
    let inside = false;
    if (obs.shape === 'box') {
      inside =
        Math.abs(x - obs.x) <= obs.width / 2 + BEETLE_RADIUS * 0.65 &&
        Math.abs(z - obs.z) <= obs.depth / 2 + BEETLE_RADIUS * 0.65;
    } else {
      inside = Math.hypot(x - obs.x, z - obs.z) <= obs.radius + BEETLE_RADIUS * 0.65;
    }
    if (inside && obsTopY > maxTopY) {
      maxTopY = obsTopY;
    }
  }
  return maxTopY;
}

/**
 * Percepción posicional del tamaño por comparación directa de bits en las grillas inductivas 5×3
 * (sin cálculos trigonométricos ni mediciones métricas externas):
 * - Cada celda libre equivale 1 bit de ancho (6 cm/bit -> cuerpo base = 3 bits centrales / 30 cm total).
 * - Si los bits contiguos libres en L (7 sectores frontales) >= bodyBitCols -> CABE.
 * - Si los bits libres son < bodyBitCols -> NO CABE (inyecta 54 en NODO_BRECHA).
 * - Si las cámaras 2D detectan sombra oscura en piso (u=2) con paso abierto sin muro alto -> refugio de sombra.
 */
export function evaluarBrechaYAutopercepcion(
  maskDeltaL: readonly number[],
  maskDeltaR: readonly number[],
  bodyBitCols: BeetleBodyBitCols = 3,
  floorShadowDarkness = 0
): GapSelfPerception {
  const cellAt = (mask: readonly number[], row: number, col: number) =>
    (mask[row * 5 + col] ?? 0) !== 0;

  const colSumU01 = (mask: readonly number[], col: number) =>
    (mask[col] ? 1 : 0) + (mask[5 + col] ? 1 : 0);

  // 5 sectores frontales: [0]=L2, [1]=L3, [2]=centro(L4|R0), [3]=R1, [4]=R2
  const sectorTop = [
    cellAt(maskDeltaL, 0, 2),
    cellAt(maskDeltaL, 0, 3),
    cellAt(maskDeltaL, 0, 4) || cellAt(maskDeltaR, 0, 0),
    cellAt(maskDeltaR, 0, 1),
    cellAt(maskDeltaR, 0, 2),
  ];
  const sectorMid = [
    cellAt(maskDeltaL, 1, 2),
    cellAt(maskDeltaL, 1, 3),
    cellAt(maskDeltaL, 1, 4) || cellAt(maskDeltaR, 1, 0),
    cellAt(maskDeltaR, 1, 1),
    cellAt(maskDeltaR, 1, 2),
  ];
  // Fila inferior u=2 aislada: corresponde a sombra en suelo o escalón bajo, nunca a muro sólido por sí sola
  const sectorBot = [
    cellAt(maskDeltaL, 2, 2),
    cellAt(maskDeltaL, 2, 3),
    cellAt(maskDeltaL, 2, 4) || cellAt(maskDeltaR, 2, 0),
    cellAt(maskDeltaR, 2, 1),
    cellAt(maskDeltaR, 2, 2),
  ];

  const altoNoEscalable = sectorTop[1] || sectorTop[2] || sectorTop[3];

  // Detectar borde bajo escalable (u=1 activo junto a apoyo u=2, SIN u=0 encima)
  const sectorLowOnly = sectorMid.map((m, i) => (m || sectorBot[i]) && !sectorTop[i]);
  let bestClimbLen = 0;
  let bestClimbStart = 0;
  let curClimbLen = 0;
  let curClimbStart = 0;
  for (let i = 0; i < 5; i++) {
    if (sectorLowOnly[i]) {
      if (curClimbLen === 0) curClimbStart = i;
      curClimbLen += 1;
      if (curClimbLen > bestClimbLen) {
        bestClimbLen = curClimbLen;
        bestClimbStart = curClimbStart;
      }
    } else {
      curClimbLen = 0;
    }
  }

  // Comparación directa de bits: escalable solo si huella en bits >= bodyBitCols
  const estructuraEscalable = bestClimbLen >= bodyBitCols && !altoNoEscalable;
  const estructuraDescartada =
    bestClimbLen >= 1 && bestClimbLen < bodyBitCols && !altoNoEscalable;

  let climbSteerBias = 0;
  if (bestClimbLen > 0) {
    const cCenter = bestClimbStart + (bestClimbLen - 1) / 2;
    climbSteerBias = (2 - cCenter) / 2;
  }

  // Ocupación sólida de muros ESTRICTAMENTE en filas u=0,1 (separada de sombra en piso u=2)
  const sectorBlocked = [0, 1, 2, 3, 4].map((i) => {
    if (estructuraEscalable && sectorLowOnly[i]) return false;
    const wallRowsU01 = (sectorTop[i] ? 1 : 0) + (sectorMid[i] ? 1 : 0);
    return wallRowsU01 >= 2 || (sectorTop[i] && (i === 2 || sectorTop[2])) || (sectorMid[i] && !estructuraEscalable && sectorBot[i]);
  });

  // Flancos exteriores evaluados únicamente en filas de muro u=0,1 (sombra en u=2 no crea muros falsos)
  const leftOuterClose = colSumU01(maskDeltaL, 0) + colSumU01(maskDeltaL, 1) >= 2;
  const rightOuterClose = colSumU01(maskDeltaR, 3) + colSumU01(maskDeltaR, 4) >= 2;

  // Comparación de tamaño sin medir O(1): M_cuerpo & M_hueco == 0
  // bodyBitCols: 2 -> 0b00110 (6), 3 -> 0b01110 (14), 4 -> 0b01111 (15)
  const mCuerpoMask5 =
    bodyBitCols === 2 ? 0b00110 : bodyBitCols === 4 ? 0b01111 : 0b01110;
  let mHuecoMask5 = 0;
  for (let i = 0; i < 5; i++) {
    if (sectorBlocked[i]) {
      mHuecoMask5 |= 1 << i;
    }
  }
  const bodyAndGapMask = (mCuerpoMask5 & mHuecoMask5) >>> 0;
  const bodyFitsCenter = bodyAndGapMask === 0;
  const frontFlowMask: 0x00 | 0xff =
    bodyFitsCenter || estructuraEscalable ? BIT_PULSE_FLOW_OPEN : BIT_PULSE_FLOW_CLOSED;

  // Panorama de 7 bits-columna: [0]=FlancoIzq, [1..5]=Centrales 0..4, [6]=FlancoDer
  const span7Occupied = [leftOuterClose, ...sectorBlocked, rightOuterClose];

  let bestLen = 0;
  let bestStart = 0;
  let curLen = 0;
  let curStart = 0;
  for (let i = 0; i < 7; i++) {
    if (!span7Occupied[i]) {
      if (curLen === 0) curStart = i;
      curLen += 1;
      if (curLen > bestLen) {
        bestLen = curLen;
        bestStart = curStart;
      }
    } else {
      curLen = 0;
    }
  }

  // Decisión puramente posicional por comparación de bits (0 fórmulas de ancho/distancia)
  const cabe = bestLen >= bodyBitCols;
  const estimatedGapM = Number(((bestLen * BEETLE_CM_PER_BIT) / 100).toFixed(2));

  const leftSideBusy = leftOuterClose || sectorBlocked[0] || sectorBlocked[1];
  const rightSideBusy = rightOuterClose || sectorBlocked[3] || sectorBlocked[4];
  const flankedByWalls = leftSideBusy && rightSideBusy;

  let bestCenterLen = 0;
  let bestCenterStart = 0;
  let cLen = 0;
  let cStart = 0;
  for (let i = 0; i < 5; i++) {
    if (!sectorBlocked[i]) {
      if (cLen === 0) cStart = i;
      cLen += 1;
      if (cLen > bestCenterLen) {
        bestCenterLen = cLen;
        bestCenterStart = cStart;
      }
    } else {
      cLen = 0;
    }
  }

  let tunnelSteerBias = 0;
  if (bestCenterLen > 0) {
    const centerIdx = bestCenterStart + (bestCenterLen - 1) / 2;
    tunnelSteerBias = (2 - centerIdx) / 2;
  } else if (bestLen > 0) {
    const spanCenter = bestStart + (bestLen - 1) / 2 - 1;
    tunnelSteerBias = Math.max(-1, Math.min(1, (2 - spanCenter) / 2));
  }

  const anyCloseBlocking = sectorBlocked.some(Boolean);
  const brechaBits = anyCloseBlocking && !cabe && !estructuraEscalable ? 9 : 0;
  const hasShadowRefuge = cabe && !altoNoEscalable && floorShadowDarkness >= 40;

  return {
    binOccupied: sectorBlocked,
    maxFreeBins: bestLen,
    bodyBitCols,
    estimatedGapM,
    cabe,
    flankedByWalls:
      flankedByWalls && cabe && bestCenterLen >= Math.max(2, bodyBitCols - 1) && bestCenterLen <= 4,
    tunnelSteerBias,
    brechaBits,
    estructuraEscalable,
    estructuraDescartada,
    climbSteerBias,
    altoNoEscalable,
    hasShadowRefuge,
    mCuerpoMask5,
    mHuecoMask5,
    bodyAndGapMask,
    bodyFitsCenter,
    frontFlowMask,
  };
}

/**
 * CONSTANTES DE LA GRILLA FRONTAL ORTOGRÁFICA 1:1 (LECTURA B):
 * - Chasis físico real: 0,30 m de ancho × 0,18 m de alto (sin reescalar el modelo 3D).
 * - 5 columnas × 0,10 m = 0,50 m de ancho total; 01110 = 3 × 0,10 m = 0,30 m exactos.
 * - Solo filas de obstáculos sólidos u=0 (techo 0,20..0,85 m) y u=1 (chasis 0,04..0,20 m).
 * - Fila u=2 (suelo y sombra) excluida por completo de M_cuerpo y M_hueco.
 * - Silueta fija de 10 bits (u=0 seguido de u=1, izq→der): M_cuerpo = 00000 01110 (14 decimal).
 */
export const ORTHO_CELL_WIDTH_M = 0.1;
export const ORTHO_BOX_NEAR_M = 0.16;
export const ORTHO_BOX_FAR_M = 0.66;
export const ORTHO_CHASSIS_Y_MIN_M = 0.04;
export const ORTHO_CHASSIS_Y_MAX_M = 0.2;
export const ORTHO_OVERHEAD_Y_MAX_M = 1.35;
export const ORTHO_M_CUERPO_10B = 0b00000_01110;
export const ORTHO_M_CUERPO_U1_5B = 0b01110;

export interface OrthographicBodyBoxReading {
  mCuerpoMask10: number;
  mHuecoMask10: number;
  mHuecoU0Mask5: number;
  mHuecoU1Mask5: number;
  orthoAndMask10: number;
  bodyFitsCenter: boolean;
  frontFlowMask: 0x00 | 0xff;
  overheadArchPass: boolean;
  overheadRoofInCorridor: boolean;
  flankedByWalls: boolean;
  leftFlankWall: boolean;
  rightFlankWall: boolean;
  tunnelSteerBias: number;
  orthoAvoidTurnSign: -1 | 0 | 1;
  u1OccupiedCols5: boolean[];
  maxFreeColsU1: number;
}

/**
 * Proyección ortográfica frontal 1:1 (Lectura B) para autopercepción corporal sin distorsión
 * de perspectiva. Evalúa en O(1) la operación binaria: colision = (M_cuerpo & M_hueco) con
 * M_cuerpo = 00000 01110 (10 bits sobre u=0,1; suelo u=2 excluido).
 */
export function evaluateOrthographicBodyBox5x3(
  pose: BeetlePose3D,
  obstacles: readonly Obstacle3D[]
): OrthographicBodyBoxReading {
  const fwdX = -Math.sin(pose.yaw);
  const fwdZ = -Math.cos(pose.yaw);
  const rightX = Math.cos(pose.yaw);
  const rightZ = -Math.sin(pose.yaw);

  const chassisMinY = pose.y + ORTHO_CHASSIS_Y_MIN_M;
  const chassisMaxY = pose.y + ORTHO_CHASSIS_Y_MAX_M;
  const overheadMaxY = pose.y + ORTHO_OVERHEAD_Y_MAX_M;

  const depthSlices = [0.17, 0.27, 0.38, 0.5, 0.62];
  const subColOffsets = [-0.048, 0, 0.048];
  const wallLimit = ROOM_HALF_SIZE - 0.02;

  let mHuecoU0Mask5 = 0;
  let mHuecoU1Mask5 = 0;
  const u1OccupiedCols5 = [false, false, false, false, false];

  for (let col = 0; col < 5; col++) {
    const colBit = 1 << (4 - col); // Izq -> Der: col0=10000, col1=01000, col2=00100, col3=00010, col4=00001
    const colCenterRight = (col - 2) * ORTHO_CELL_WIDTH_M;
    let hitU0 = false;
    let hitU1 = false;

    for (let ds = 0; ds < depthSlices.length && !(hitU0 && hitU1); ds++) {
      const dist = depthSlices[ds];
      for (let so = 0; so < subColOffsets.length && !(hitU0 && hitU1); so++) {
        const lateral = colCenterRight + subColOffsets[so];
        const wx = pose.x + fwdX * dist + rightX * lateral;
        const wz = pose.z + fwdZ * dist + rightZ * lateral;

        // Paredes exteriores de la sala (bloquean u=0 y u=1)
        if (Math.abs(wx) >= wallLimit || Math.abs(wz) >= wallLimit) {
          hitU0 = true;
          hitU1 = true;
          break;
        }

        for (let oi = 0; oi < obstacles.length; oi++) {
          const obs = obstacles[oi];
          const baseY = obs.elevationY ?? 0;
          const topY = baseY + obs.height;

          // Obstáculos debajo de los pies o escalones transitables (<= 0,18 m) no bloquean el chasis
          if (topY <= chassisMinY) continue;
          if (pose.y >= topY - 0.05) continue;
          if (isObstacleClimbableFromY(obs, pose.y)) continue;

          if (obs.shape === 'triangular_cave') {
            const hd = obs.depth / 2;
            if (Math.abs(wz - obs.z) > hd) continue;
            const outerHalfW = obs.width / 2;
            const dxAbs = Math.abs(wx - obs.x);
            if (dxAbs > outerHalfW) continue;
            const innerHalfW = outerHalfW * 0.59;
            if (dxAbs >= innerHalfW) {
              // Paredes laterales sólidas de la cueva triangular
              if (baseY < chassisMaxY && topY > chassisMinY) hitU1 = true;
              if (baseY < overheadMaxY && topY > chassisMaxY) hitU0 = true;
            } else {
              // Techo inclinado sobre el paso libre de la cueva triangular
              const roofY = baseY + obs.height * (1 - dxAbs / outerHalfW);
              if (roofY < chassisMaxY) {
                hitU1 = true;
              } else if (roofY <= overheadMaxY + 0.4) {
                hitU0 = true;
              }
            }
            continue;
          }

          let insideXZ = false;
          if (obs.shape === 'box') {
            insideXZ =
              Math.abs(wx - obs.x) <= obs.width / 2 && Math.abs(wz - obs.z) <= obs.depth / 2;
          } else {
            insideXZ = Math.hypot(wx - obs.x, wz - obs.z) <= obs.radius;
          }
          if (!insideXZ) continue;

          if (baseY < chassisMaxY && topY > chassisMinY) {
            hitU1 = true;
          }
          if (baseY < overheadMaxY && topY > chassisMaxY) {
            hitU0 = true;
          }
        }
      }
    }

    if (hitU0) mHuecoU0Mask5 |= colBit;
    if (hitU1) {
      mHuecoU1Mask5 |= colBit;
      u1OccupiedCols5[col] = true;
    }
  }

  const mHuecoMask10 = ((mHuecoU0Mask5 & 0b11111) << 5) | (mHuecoU1Mask5 & 0b11111);
  // Operación binaria única en O(1): M_cuerpo (00000 01110) & M_hueco
  const orthoAndMask10 = (ORTHO_M_CUERPO_10B & mHuecoMask10) >>> 0;
  const bodyFitsCenter = orthoAndMask10 === 0;
  const frontFlowMask: 0x00 | 0xff = bodyFitsCenter
    ? BIT_PULSE_FLOW_OPEN
    : BIT_PULSE_FLOW_CLOSED;

  // Escaneo del corredor central (0,00..2,20 m, ancho 0,30 m) para identificar plataformas/techos
  // elevados encima o delante sin pared sólida bloqueando u=1 (evita que eyeCamL/R confunda el techo con muro)
  let overheadDirectlyAbove = false;
  let overheadRoofInCorridor = false;
  if (bodyFitsCenter) {
    const corridorLaterals = [-0.11, 0, 0.11];
    let corridorWallHit = false;
    for (let step = 0; step <= 10 && !corridorWallHit; step++) {
      const dist = step * 0.22; // 0,00 .. 2,20 m
      for (let li = 0; li < corridorLaterals.length && !corridorWallHit; li++) {
        const lat = corridorLaterals[li];
        const wx = pose.x + fwdX * dist + rightX * lat;
        const wz = pose.z + fwdZ * dist + rightZ * lat;
        if (Math.abs(wx) >= wallLimit || Math.abs(wz) >= wallLimit) {
          corridorWallHit = true;
          break;
        }
        for (let oi = 0; oi < obstacles.length; oi++) {
          const obs = obstacles[oi];
          const baseY = obs.elevationY ?? 0;
          const topY = baseY + obs.height;
          if (topY <= chassisMinY) continue;
          if (pose.y >= topY - 0.05) continue;
          if (isObstacleClimbableFromY(obs, pose.y)) continue;

          if (obs.shape === 'triangular_cave') {
            const hd = obs.depth / 2;
            if (Math.abs(wz - obs.z) > hd) continue;
            const outerHalfW = obs.width / 2;
            const dxAbs = Math.abs(wx - obs.x);
            if (dxAbs > outerHalfW) continue;
            const innerHalfW = outerHalfW * 0.59;
            if (dxAbs >= innerHalfW) {
              if (baseY < chassisMaxY && topY > chassisMinY) {
                corridorWallHit = true;
                break;
              }
            } else {
              const roofY = baseY + obs.height * (1 - dxAbs / outerHalfW);
              if (roofY < chassisMaxY) {
                corridorWallHit = true;
                break;
              }
              overheadRoofInCorridor = true;
              if (dist <= 0.22) overheadDirectlyAbove = true;
            }
            continue;
          }

          let insideXZ = false;
          if (obs.shape === 'box') {
            insideXZ =
              Math.abs(wx - obs.x) <= obs.width / 2 && Math.abs(wz - obs.z) <= obs.depth / 2;
          } else {
            insideXZ = Math.hypot(wx - obs.x, wz - obs.z) <= obs.radius;
          }
          if (!insideXZ) continue;

          if (baseY < chassisMaxY && topY > chassisMinY) {
            corridorWallHit = true;
            break;
          }
          if (baseY >= chassisMaxY && baseY < overheadMaxY + 0.45) {
            overheadRoofInCorridor = true;
            if (dist <= 0.22) overheadDirectlyAbove = true;
          }
        }
      }
    }
  }

  const overheadArchPass = bodyFitsCenter && (mHuecoU0Mask5 !== 0 || overheadDirectlyAbove);

  const leftFlankWall = (mHuecoU1Mask5 & 0b10000) !== 0;
  const rightFlankWall = (mHuecoU1Mask5 & 0b00001) !== 0;
  const flankedByWalls = bodyFitsCenter && leftFlankWall && rightFlankWall;

  // Centrado dentro de pasos estrechos o túneles (C3 ≈ C6 cuando ambos flancos marcan pared)
  let tunnelSteerBias = 0;
  if (bodyFitsCenter) {
    if (leftFlankWall && !rightFlankWall) {
      tunnelSteerBias = -0.35; // Alejarse suavemente de pared izquierda
    } else if (!leftFlankWall && rightFlankWall) {
      tunnelSteerBias = 0.35; // Alejarse suavemente de pared derecha
    } else {
      tunnelSteerBias = 0;
    }
  }

  // Giro preferente en bloqueo frontal: contar columnas ocupadas izquierda vs derecha en u=1
  const leftBlockCount = (u1OccupiedCols5[0] ? 1 : 0) + (u1OccupiedCols5[1] ? 2 : 0);
  const rightBlockCount = (u1OccupiedCols5[4] ? 1 : 0) + (u1OccupiedCols5[3] ? 2 : 0);
  const orthoAvoidTurnSign: -1 | 0 | 1 =
    bodyFitsCenter
      ? 0
      : leftBlockCount > rightBlockCount
        ? -1
        : rightBlockCount > leftBlockCount
          ? 1
          : 0;

  if (!bodyFitsCenter) {
    tunnelSteerBias = orthoAvoidTurnSign * 0.75;
  }

  let maxFreeColsU1 = 0;
  let run = 0;
  for (let i = 0; i < 5; i++) {
    if (!u1OccupiedCols5[i]) {
      run += 1;
      if (run > maxFreeColsU1) maxFreeColsU1 = run;
    } else {
      run = 0;
    }
  }

  return {
    mCuerpoMask10: ORTHO_M_CUERPO_10B,
    mHuecoMask10,
    mHuecoU0Mask5,
    mHuecoU1Mask5,
    orthoAndMask10,
    bodyFitsCenter,
    frontFlowMask,
    overheadArchPass,
    overheadRoofInCorridor,
    flankedByWalls,
    leftFlankWall,
    rightFlankWall,
    tunnelSteerBias,
    orthoAvoidTurnSign,
    u1OccupiedCols5,
    maxFreeColsU1,
  };
}

/**
 * Combina la evaluación perspectiva auxiliar (escalabilidad/sombras) con el filtro ortográfico
 * 1:1 (Lectura B), otorgando autoridad exclusiva de tamaño (M_cuerpo & M_hueco) a la caja ortográfica.
 */
export function mergeOrthographicSelfPerception(
  baseGap: GapSelfPerception | null,
  ortho: OrthographicBodyBoxReading
): GapSelfPerception {
  const estEscalable = Boolean(baseGap?.estructuraEscalable);
  const effectiveFlowMask: 0x00 | 0xff =
    ortho.bodyFitsCenter || estEscalable ? BIT_PULSE_FLOW_OPEN : BIT_PULSE_FLOW_CLOSED;
  return {
    binOccupied: ortho.u1OccupiedCols5,
    maxFreeBins: ortho.maxFreeColsU1,
    bodyBitCols: 3,
    estimatedGapM: Number((ortho.maxFreeColsU1 * ORTHO_CELL_WIDTH_M).toFixed(2)),
    cabe: ortho.bodyFitsCenter,
    flankedByWalls: ortho.flankedByWalls,
    tunnelSteerBias: ortho.tunnelSteerBias,
    brechaBits: ortho.bodyFitsCenter || estEscalable ? 0 : 9,
    estructuraEscalable: estEscalable,
    estructuraDescartada: Boolean(baseGap?.estructuraDescartada),
    climbSteerBias: baseGap?.climbSteerBias ?? 0,
    altoNoEscalable: !ortho.bodyFitsCenter && ortho.mHuecoU0Mask5 !== 0,
    hasShadowRefuge: Boolean(baseGap?.hasShadowRefuge && ortho.bodyFitsCenter),
    mCuerpoMask5: ORTHO_M_CUERPO_U1_5B,
    mHuecoMask5: ortho.mHuecoU1Mask5,
    bodyAndGapMask: ortho.orthoAndMask10,
    bodyFitsCenter: ortho.bodyFitsCenter,
    frontFlowMask: effectiveFlowMask,
    orthoActive: true,
    mCuerpoMask10: ortho.mCuerpoMask10,
    mHuecoMask10: ortho.mHuecoMask10,
    mHuecoU0Mask5: ortho.mHuecoU0Mask5,
    mHuecoU1Mask5: ortho.mHuecoU1Mask5,
    orthoAndMask10: ortho.orthoAndMask10,
    overheadArchPass: ortho.overheadArchPass,
    overheadRoofInCorridor: ortho.overheadRoofInCorridor,
    orthoAvoidTurnSign: ortho.orthoAvoidTurnSign,
  };
}

/**
 * Extrae una grilla binaria 5×3 (15 celdas) y textura gris 30×18 desde el buffer RGBA
 * leído por gl.readRenderTargetPixels (WebGL almacena fila 0 abajo; aquí se invierte Y
 * para que la fila 0 de la retina corresponda a la parte superior del campo visual).
 */
export function extractRetina5x3FromRgbaBuffer(
  rgbaBottomUp: Uint8Array,
  umbralSombraOscura = 92,
  umbralCroma = 26
): EyeRetinaExtraction {
  const grayBuffer30x18 = new Uint8Array(EYE_TEX_WIDTH * EYE_TEX_HEIGHT);
  const grillaL = new Array<number>(DUAL_CELDAS_BASE).fill(0);
  const cellLuminances = new Array<number>(DUAL_CELDAS_BASE).fill(0);
  const cellCroma = new Array<number>(DUAL_CELDAS_BASE).fill(0);
  const floorShadowMask5 = new Array<number>(DUAL_COLS).fill(0);
  const depthOccGrid15 = new Array<number>(DUAL_CELDAS_BASE).fill(0);

  const cellW = EYE_TEX_WIDTH / DUAL_COLS; // 6 px
  const cellH = EYE_TEX_HEIGHT / DUAL_FILAS; // 6 px
  const pxPerCell = cellW * cellH; // 36 px

  let sumGlobalLum = 0;
  let darkPixels = 0;
  let cromaDescartadaTotal = 0;

  for (let topY = 0; topY < EYE_TEX_HEIGHT; topY++) {
    const glY = EYE_TEX_HEIGHT - 1 - topY;
    for (let x = 0; x < EYE_TEX_WIDTH; x++) {
      const srcIdx = (glY * EYE_TEX_WIDTH + x) * 4;
      const r = rgbaBottomUp[srcIdx] ?? 0;
      const g = rgbaBottomUp[srcIdx + 1] ?? 0;
      const b = rgbaBottomUp[srcIdx + 2] ?? 0;
      const bn = Math.round((r + g + b) / 3);
      grayBuffer30x18[topY * EYE_TEX_WIDTH + x] = bn;
      sumGlobalLum += bn;
      if (bn < umbralSombraOscura) darkPixels += 1;
    }
  }

  for (let u = 0; u < DUAL_FILAS; u++) {
    for (let v = 0; v < DUAL_COLS; v++) {
      let sumBn = 0;
      let sumCroma = 0;

      for (let dy = 0; dy < cellH; dy++) {
        const topY = u * cellH + dy;
        const glY = EYE_TEX_HEIGHT - 1 - topY;
        for (let dx = 0; dx < cellW; dx++) {
          const x = v * cellW + dx;
          const srcIdx = (glY * EYE_TEX_WIDTH + x) * 4;
          const r = rgbaBottomUp[srcIdx] ?? 0;
          const g = rgbaBottomUp[srcIdx + 1] ?? 0;
          const b = rgbaBottomUp[srcIdx + 2] ?? 0;
          const bn = Math.round((r + g + b) / 3);
          const croma = Math.abs(r - bn) + Math.abs(g - bn) + Math.abs(b - bn);
          sumBn += bn;
          sumCroma += croma;
        }
      }

      const avgBn = Math.round(sumBn / pxPerCell);
      const avgCroma = Math.round(sumCroma / pxPerCell);
      const cellIdx = u * DUAL_COLS + v;
      cellLuminances[cellIdx] = avgBn;
      cellCroma[cellIdx] = avgCroma;
      cromaDescartadaTotal += avgCroma;

      // Lectura Sombra |RGB - B/N| + contraste de silueta sólida frente a fondo neutro de sala (cerca)
      const esSolidoOCroma =
        avgCroma >= umbralCroma || avgBn <= umbralSombraOscura;
      grillaL[cellIdx] = esSolidoOCroma ? 1 : 0;
    }
  }

  // Opción A: separar sombra proyectada en el piso (u=2) de muro sólido sin descartar refugios techados (u=0)
  // Referencia de piso iluminado en u=2 (acromático claro) para detectar contraste de sombra real a distancia
  let litFloorRef = 180;
  for (let v = 0; v < DUAL_COLS; v++) {
    const floorIdx = 2 * DUAL_COLS + v;
    if (cellCroma[floorIdx] <= 22 && cellLuminances[floorIdx] > litFloorRef) {
      litFloorRef = cellLuminances[floorIdx];
    }
  }
  const shadowUpperLum = Math.min(176, litFloorRef - 16);

  let floorShadowDarkness = 0;
  for (let v = 0; v < DUAL_COLS; v++) {
    const midIdx = DUAL_COLS + v;
    const floorIdx = 2 * DUAL_COLS + v;
    const avgBn = cellLuminances[floorIdx];
    const avgCroma = cellCroma[floorIdx];
    // Solo bloquea como muro sólido si la fila media u=1 tiene pared coloreada/opaca pegada al suelo oscuro
    const midSolidWall =
      grillaL[midIdx] !== 0 && cellCroma[midIdx] >= 24 && avgBn < 72;
    if (!midSolidWall && avgCroma <= 22 && avgBn <= shadowUpperLum && avgBn > 26) {
      grillaL[floorIdx] = 0;
      const darkVal = Math.min(125, Math.max(0, shadowUpperLum + 2 - avgBn));
      floorShadowMask5[v] = darkVal;
      floorShadowDarkness += darkVal;
    }
  }

  // Mapa de profundidad binocular por niebla y contraste respecto al horizonte (#E2E6EC: lum≈231, croma≈11)
  for (let u = 0; u < DUAL_FILAS; u++) {
    for (let v = 0; v < DUAL_COLS; v++) {
      const cellIdx = u * DUAL_COLS + v;
      const avgBn = cellLuminances[cellIdx];
      const avgCroma = cellCroma[cellIdx];
      // Descartar suelo neutro y manchas de sombra en piso u=2
      if (u === 2 && ((avgCroma <= 18 && avgBn >= 120) || floorShadowMask5[v] > 0)) {
        depthOccGrid15[cellIdx] = 0;
        continue;
      }
      const contrastLum = Math.max(0, 220 - avgBn);
      const contrastCroma = Math.max(0, avgCroma - 13);
      const rawOcc = Math.min(
        LUCT_VALVE_CEILING,
        Math.round(contrastLum * 0.44 + contrastCroma * 0.9)
      );
      const occ = rawOcc >= 6 ? rawOcc : 0;
      depthOccGrid15[cellIdx] = occ;
    }
  }

  let depthOccFront = 0;
  let depthOccLeft = 0;
  let depthOccRight = 0;
  for (let u = 0; u < DUAL_FILAS; u++) {
    for (let v = 0; v < DUAL_COLS; v++) {
      const cellIdx = u * DUAL_COLS + v;
      const occ = depthOccGrid15[cellIdx];
      if (occ <= 0) continue;

      if (u === 0) {
        // Un techo o losa elevada en u=0 sin muro sólido debajo en u=1 (misma columna)
        // NO es un muro frontal: se excluye de depthOccFront para permitir cruzar por debajo
        const u1HasWall = depthOccGrid15[DUAL_COLS + v] >= 12 || grillaL[DUAL_COLS + v] !== 0;
        if (!u1HasWall) continue;
        if (v >= 1 && v <= 3 && occ > depthOccFront) depthOccFront = occ;
        if (v <= 1 && occ > depthOccLeft) depthOccLeft = occ;
        if (v >= 3 && occ > depthOccRight) depthOccRight = occ;
      } else if (u === 1) {
        if (v >= 1 && v <= 3 && occ > depthOccFront) depthOccFront = occ;
        if (v <= 1 && occ > depthOccLeft) depthOccLeft = occ;
        if (v >= 3 && occ > depthOccRight) depthOccRight = occ;
      } else {
        // Fila inferior u=2 aporta señal de obstáculos bajos cercanos
        const lowOcc = Math.round(occ * 0.8);
        if (v >= 1 && v <= 3 && lowOcc > depthOccFront) depthOccFront = lowOcc;
        if (v <= 1 && lowOcc > depthOccLeft) depthOccLeft = lowOcc;
        if (v >= 3 && lowOcc > depthOccRight) depthOccRight = lowOcc;
      }
    }
  }

  const totalPx = EYE_TEX_WIDTH * EYE_TEX_HEIGHT;
  return {
    grillaL,
    cellLuminances,
    cellCroma,
    cromaDescartadaTotal,
    luminanciaMedia: Math.round(sumGlobalLum / totalPx),
    darkPct: Math.round((darkPixels / totalPx) * 100),
    floorShadowMask5,
    floorShadowDarkness,
    depthOccGrid15,
    depthOccFront,
    depthOccLeft,
    depthOccRight,
    grayBuffer30x18,
  };
}

/**
 * Triangulación binocular pura de sombras visibles en el piso (u=2) entre Ojo Izquierdo y Ojo Derecho:
 * - Calcula el centroide horizontal (0..40, centro 20) en cada retina usando floorShadowMask5[0..4].
 * - Obtiene el ángulo de giro (steerBias ∈ [-1..+1]) desde ambos ojos y la disparidad binocular
 *   disp = cxL − cxR para estimar cercanía sin usar coordenadas del mundo.
 */
export function computeBinocularShadowTriangulation(
  left: EyeRetinaExtraction,
  right: EyeRetinaExtraction
): BinocularShadowTriangulation {
  let sumWL = 0;
  let sumPosL = 0;
  let sumWR = 0;
  let sumPosR = 0;
  for (let v = 0; v < DUAL_COLS; v++) {
    const wL = left.floorShadowMask5[v] ?? 0;
    const wR = right.floorShadowMask5[v] ?? 0;
    sumWL += wL;
    sumPosL += v * 10 * wL;
    sumWR += wR;
    sumPosR += v * 10 * wR;
  }

  const totalDark = sumWL + sumWR;
  const detected = totalDark >= 20;
  if (!detected) {
    return {
      detected: false,
      darkL: sumWL,
      darkR: sumWR,
      totalDark,
      cxL: 20,
      cxR: 20,
      disparityLR: 0,
      triangulatedDistM: null,
      steerBias: 0,
      guideIzqBits: 0,
      guideDerBits: 0,
    };
  }

  const cxL = sumWL > 0 ? Math.round(sumPosL / sumWL) : Math.round(sumPosR / Math.max(1, sumWR));
  const cxR = sumWR > 0 ? Math.round(sumPosR / sumWR) : cxL;
  const avgCx = sumWL > 0 && sumWR > 0 ? (cxL + cxR) / 2 : sumWL > 0 ? cxL : cxR;
  // v=0 (cx=0) => izquierda (+1); v=2 (cx=20) => centro (0); v=4 (cx=40) => derecha (-1)
  const colBias = Math.max(-1, Math.min(1, (20 - avgCx) / 20));
  const eyeDiffBias = Math.max(-1, Math.min(1, (sumWL - sumWR) / Math.max(40, totalDark)));
  const steerBias = Number(
    Math.max(-1, Math.min(1, colBias * 0.8 + eyeDiffBias * 0.2)).toFixed(3)
  );

  // Disparidad binocular cxL - cxR (>0 cuando la sombra converge delante entre ambos ojos)
  const disparityLR = sumWL > 0 && sumWR > 0 ? cxL - cxR : 0;
  // Base ocular B = 0,084 m, FOV horizontal ~72° (5 columnas => ~14,4°/col = 0,25 rad/10 unidades)
  const triangulatedDistM =
    disparityLR > 0
      ? Number(Math.max(0.25, Math.min(6.5, (0.084 * 40) / (disparityLR * 0.25))).toFixed(2))
      : null;

  let guideIzqBits = 0;
  let guideDerBits = 0;
  if (steerBias >= 0.08) {
    guideIzqBits = Math.min(8, Math.max(5, Math.round(5 + steerBias * 3)));
  } else if (steerBias <= -0.08) {
    guideDerBits = Math.min(8, Math.max(5, Math.round(5 + -steerBias * 3)));
  }

  return {
    detected: true,
    darkL: sumWL,
    darkR: sumWR,
    totalDark,
    cxL,
    cxR,
    disparityLR,
    triangulatedDistM,
    steerBias,
    guideIzqBits,
    guideDerBits,
  };
}

/**
 * Fórmula de Tensión Estructural aplicada a profundidad binocular (techo 63):
 * T_s(free, occ) = floor((free * occ) / 63) marca el punto de equilibrio en 31/32 (T_s = 15, Campo 15).
 * Permite distinguir objetos a distancia y desviar suave antes de entrar al rango cercano F6.
 */
export function computeBinocularDepthTension(
  left: EyeRetinaExtraction,
  right: EyeRetinaExtraction
): BinocularDepthTension {
  const occFront = Math.min(
    LUCT_VALVE_CEILING,
    Math.max(
      left.depthOccFront,
      right.depthOccFront,
      Math.round((left.depthOccFront + right.depthOccFront) / 2)
    )
  );
  const freeFront = LUCT_VALVE_CEILING - occFront;
  const occLeft = Math.min(
    LUCT_VALVE_CEILING,
    Math.round(left.depthOccLeft * 0.65 + left.depthOccFront * 0.35)
  );
  const occRight = Math.min(
    LUCT_VALVE_CEILING,
    Math.round(right.depthOccRight * 0.65 + right.depthOccFront * 0.35)
  );

  const tensionTs = structuralTensionFloor(freeFront, occFront);
  const freeLeft = LUCT_VALVE_CEILING - occLeft;
  const freeRight = LUCT_VALVE_CEILING - occRight;
  const tIzq = structuralTensionFloor(freeFront, freeLeft);
  const tDer = structuralTensionFloor(freeFront, freeRight);

  const equilibriumReached = occFront >= 31;
  const inEquilibriumBand = occFront >= 20 && Math.abs(freeFront - occFront) <= 15;

  let steerSign: -1 | 0 | 1 = 0;
  if (occFront >= 8 && Math.abs(occLeft - occRight) >= 4) {
    steerSign = freeLeft >= freeRight ? 1 : -1;
  }
  const steerStrength = Math.min(1, Math.max(0, (occFront - 6) / 26));

  return {
    occFront,
    freeFront,
    occLeft,
    occRight,
    tensionTs,
    tIzq,
    tDer,
    equilibriumReached,
    inEquilibriumBand,
    steerSign,
    steerStrength,
  };
}

function rayOccludedByObstacles(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  obstacles: readonly Obstacle3D[]
): string | null {
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const baseY = obs.elevationY ?? 0;
    const topY = baseY + obs.height;
    if (topY <= oy) continue;

    if (obs.shape === 'box') {
      const minX = obs.x - obs.width / 2;
      const maxX = obs.x + obs.width / 2;
      const minZ = obs.z - obs.depth / 2;
      const maxZ = obs.z + obs.depth / 2;

      const invX = Math.abs(dx) > 1e-6 ? 1 / dx : 1e9;
      const invY = Math.abs(dy) > 1e-6 ? 1 / dy : 1e9;
      const invZ = Math.abs(dz) > 1e-6 ? 1 / dz : 1e9;

      const tx1 = (minX - ox) * invX;
      const tx2 = (maxX - ox) * invX;
      const ty1 = (baseY - oy) * invY;
      const ty2 = (topY - oy) * invY;
      const tz1 = (minZ - oz) * invZ;
      const tz2 = (maxZ - oz) * invZ;

      const tmin = Math.max(Math.min(tx1, tx2), Math.min(ty1, ty2), Math.min(tz1, tz2));
      const tmax = Math.min(Math.max(tx1, tx2), Math.max(ty1, ty2), Math.max(tz1, tz2));

      if (tmax >= Math.max(0.02, tmin) && tmin <= maxDist) {
        return obs.label;
      }
    } else if (obs.shape === 'triangular_cave') {
      const halfW = obs.width / 2;
      const halfD = obs.depth / 2;
      const innerHalfW = halfW * 0.59;
      const innerApex = obs.height * 0.63;
      const minX = obs.x - halfW;
      const maxX = obs.x + halfW;
      const minZ = obs.z - halfD;
      const maxZ = obs.z + halfD;

      const invX = Math.abs(dx) > 1e-6 ? 1 / dx : 1e9;
      const invY = Math.abs(dy) > 1e-6 ? 1 / dy : 1e9;
      const invZ = Math.abs(dz) > 1e-6 ? 1 / dz : 1e9;

      const tx1 = (minX - ox) * invX;
      const tx2 = (maxX - ox) * invX;
      const ty1 = (baseY - oy) * invY;
      const ty2 = (topY - oy) * invY;
      const tz1 = (minZ - oz) * invZ;
      const tz2 = (maxZ - oz) * invZ;

      const tmin = Math.max(0.02, Math.min(tx1, tx2), Math.min(ty1, ty2), Math.min(tz1, tz2));
      const tmax = Math.min(maxDist, Math.max(tx1, tx2), Math.max(ty1, ty2), Math.max(tz1, tz2));
      if (tmax >= tmin) {
        const samples = 8;
        for (let s = 0; s <= samples; s++) {
          const t = tmin + ((tmax - tmin) * s) / samples;
          const px = ox + dx * t;
          const py = oy + dy * t;
          const relX = Math.abs(px - obs.x);
          if (relX > halfW) continue;
          const outerRoofY = baseY + obs.height * (1 - relX / halfW);
          const innerRoofY =
            relX < innerHalfW ? baseY + innerApex * (1 - relX / innerHalfW) : baseY - 0.01;
          if (py <= outerRoofY && py >= innerRoofY) {
            return obs.label;
          }
        }
      }
    } else if (dy > 1e-4) {
      const steps = 7;
      for (let s = 1; s <= steps; s++) {
        const sampleY = Math.max(oy + 0.04, baseY + (obs.height * s) / (steps + 1));
        const t = (sampleY - oy) / dy;
        if (t <= 0.02 || t > maxDist) continue;
        const px = ox + dx * t;
        const pz = oz + dz * t;
        const effRadius =
          obs.shape === 'pyramid'
            ? obs.radius * Math.max(0.15, 1 - (sampleY - baseY) / Math.max(0.1, obs.height))
            : obs.radius;
        if (Math.hypot(px - obs.x, pz - obs.z) <= effRadius) {
          return obs.label;
        }
      }
    }
  }
  return null;
}

/**
 * Sensor dorsal de luz/sombra proyectada hacia la fuente direccional activa (fija o móvil)
 * y foco puntual de barrido opcional. Usa intersección real rayo-AABB/cilindro/cueva sin atajos fijos,
 * e informa si existe techo físico directamente sobre el cuerpo (underRoof).
 */
export function computeDorsalShadowSensor(
  pose: { x: number; y: number; z: number; yaw?: number },
  obstacles: readonly Obstacle3D[],
  lightState?: RoomLightState | null
): DorsalShadowReading {
  const ox = pose.x;
  const oy = pose.y + 0.14;
  const oz = pose.z;

  // Verificar si existe techo físico directamente encima (cueva cuadrada bajo plataforma, refugio o cueva triangular)
  const roofHit = rayOccludedByObstacles(ox, oy, oz, 0, 1, 0, 2.8, obstacles);
  const underRoof = roofHit !== null;
  let underRoofFullBody = underRoof;
  if (underRoof && typeof pose.yaw === 'number') {
    const fx = -Math.sin(pose.yaw);
    const fz = -Math.cos(pose.yaw);
    const tailRoofHit = rayOccludedByObstacles(
      ox - fx * 0.16,
      oy,
      oz - fz * 0.16,
      0,
      1,
      0,
      2.8,
      obstacles
    );
    underRoofFullBody = tailRoofHit !== null;
  }

  // 1) Si el foco puntual móvil barre sobre la posición del escarabajo con línea de vista despejada,
  //    ilumina directamente la zona y elimina la sombra incluso si estaba a cubierto del sol principal.
  if (lightState?.spotActive) {
    const distFloor = Math.hypot(ox - lightState.spotX, oz - lightState.spotZ);
    if (distFloor <= lightState.spotRadiusM) {
      const sx = lightState.spotX - ox;
      const sy = 2.75 - oy;
      const sz = lightState.spotZ - oz;
      const sLen = Math.hypot(sx, sy, sz);
      if (sLen > 1e-4) {
        const spotOccluded = rayOccludedByObstacles(
          ox,
          oy,
          oz,
          sx / sLen,
          sy / sLen,
          sz / sLen,
          sLen,
          obstacles
        );
        if (!spotOccluded) {
          return {
            inShadow: false,
            dorsalLux: 228,
            occluderLabel: null,
            litBySpot: true,
            underRoof,
            underRoofFullBody,
          };
        }
      }
    }
  }

  // 2) Rayo hacia la luz direccional principal (dinámica o por defecto 4.5, 8.2, 5.2)
  const lx = lightState ? lightState.x : 4.5;
  const ly = lightState ? lightState.y : 8.2;
  const lz = lightState ? lightState.z : 5.2;
  const len = Math.hypot(lx, ly, lz);
  const dx = lx / len;
  const dy = ly / len;
  const dz = lz / len;

  const occluder = rayOccludedByObstacles(ox, oy, oz, dx, dy, dz, 30, obstacles);
  if (occluder) {
    return {
      inShadow: true,
      dorsalLux: underRoof ? 52 : 66,
      occluderLabel: occluder,
      litBySpot: false,
      underRoof,
      underRoofFullBody,
    };
  }

  return {
    inShadow: false,
    dorsalLux: 215,
    occluderLabel: null,
    litBySpot: false,
    underRoof,
    underRoofFullBody,
  };
}

function sampleSolidPointHitLabel(
  px: number,
  py: number,
  pz: number,
  obstacles: readonly Obstacle3D[],
  probeMargin = 0.02,
  poseY = 0
): string | null {
  const wallEdge = ROOM_HALF_SIZE - probeMargin;
  if (px < -wallEdge) return 'Muro Oeste';
  if (px > wallEdge) return 'Muro Este';
  if (pz < -wallEdge) return 'Muro Norte';
  if (pz > wallEdge) return 'Muro Sur';

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const baseY = obs.elevationY ?? 0;
    const topY = baseY + obs.height;
    // Techos elevados sobre la cabeza o plataformas ya superadas en altura no activan sonda horizontal
    if (py < baseY - 0.02 || py > topY + 0.01) continue;
    // Micro-relieves pisables (<= 0,06 m) y objetos escalables caminando (<= 0,18 m) no bloquean el cuerno
    if (topY <= 0.06 || isObstacleClimbableFromY(obs, poseY)) continue;

    if (obs.shape === 'triangular_cave') {
      const outerHalfW = obs.width / 2;
      const innerHalfW = outerHalfW * 0.59;
      const wallHalfW = (outerHalfW - innerHalfW) / 2;
      const hd = obs.depth / 2;
      if (Math.abs(pz - obs.z) <= hd + probeMargin) {
        const wallCenters = [obs.x - innerHalfW - wallHalfW, obs.x + innerHalfW + wallHalfW];
        for (let w = 0; w < wallCenters.length; w++) {
          if (Math.abs(px - wallCenters[w]) <= wallHalfW + probeMargin) {
            return obs.label;
          }
        }
      }
      continue;
    }

    if (obs.shape === 'box') {
      if (
        Math.abs(px - obs.x) <= obs.width / 2 + probeMargin &&
        Math.abs(pz - obs.z) <= obs.depth / 2 + probeMargin
      ) {
        return obs.label;
      }
    } else {
      const effRadius =
        obs.shape === 'pyramid'
          ? obs.radius * Math.max(0.2, 1 - (py - baseY) / Math.max(0.1, obs.height))
          : obs.radius;
      if (Math.hypot(px - obs.x, pz - obs.z) <= effRadius + probeMargin) {
        return obs.label;
      }
    }
  }
  return null;
}

/**
 * Evalúa en O(1) las 3 familias de sensores táctiles físicos del escarabajo LUCT:
 * 1) Cuerno frontal tipo martillo (sonda delantera AND != 0 antes del choque del chasis).
 * 2) Dos antenas diferenciales independientes (separación ~0,42 m: Izq → C3, Der → C6, techo < 54).
 * 3) Sensibilidad táctil en patas I1..I3 / D1..D3 (AND != 0 para tigmotaxis en tierra).
 */
export function evaluateBeetleTactileProbes(
  pose: { x: number; y: number; z: number; yaw: number },
  obstacles: readonly Obstacle3D[],
  groundBelowY = 0
): TactileProbesReading {
  const fx = -Math.sin(pose.yaw);
  const fz = -Math.cos(pose.yaw);
  const rx = Math.cos(pose.yaw);
  const rz = -Math.sin(pose.yaw);
  const probeY = pose.y + 0.085;

  const sampleLocal = (fwd: number, lat: number): string | null =>
    sampleSolidPointHitLabel(
      pose.x + fx * fwd + rx * lat,
      probeY,
      pose.z + fz * fwd + rz * lat,
      obstacles,
      0.015,
      pose.y
    );

  // 1.1 Cuerno táctil delantero tipo martillo (por delante del chasis de radio 0,15 m)
  const hornCenter = sampleLocal(0.29, 0);
  const hornLeft = sampleLocal(0.25, -0.075);
  const hornRight = sampleLocal(0.25, 0.075);
  const hornHitLabel = hornCenter ?? hornLeft ?? hornRight;
  const hornBit: 0 | 1 = hornHitLabel !== null ? 1 : 0;

  // 1.2 Antenas laterales desactivadas por diseño (el cuerno martillo cubre el frente sin redundancia)
  const antennaLeftBit: 0 | 1 = 0;
  const antennaLeftC3Bits = 0;
  const antennaRightBit: 0 | 1 = 0;
  const antennaRightC6Bits = 0;

  // 1.3 Sensibilidad táctil en patas I1..I3 / D1..D3 (solo en tierra / contacto superficial)
  let legLeftMask3 = 0;
  let legRightMask3 = 0;
  const grounded = pose.y - groundBelowY <= 0.08;
  if (grounded) {
    const legFwdOffsets = [0.06, -0.02, -0.1];
    for (let i = 0; i < 3; i++) {
      if (sampleLocal(legFwdOffsets[i], -0.205) !== null) {
        legLeftMask3 |= 1 << i;
      }
      if (sampleLocal(legFwdOffsets[i], 0.205) !== null) {
        legRightMask3 |= 1 << i;
      }
    }
  }
  const legLeftHit: 0 | 1 = legLeftMask3 !== 0 ? 1 : 0;
  const legRightHit: 0 | 1 = legRightMask3 !== 0 ? 1 : 0;

  return {
    hornBit,
    hornHitLabel,
    antennaLeftBit,
    antennaRightBit,
    antennaLeftC3Bits,
    antennaRightC6Bits,
    legLeftMask3,
    legRightMask3,
    legLeftHit,
    legRightHit,
    word5Bin: `${hornBit}${antennaLeftBit}${antennaRightBit}${legLeftHit}${legRightHit}`,
  };
}

/**
 * Integra la cinemática del escarabajo a partir de las salidas del motor luct-c99.
 * Si motorActivo === false (CN4), avanza en línea recta sin evadir hasta colisionar.
 */
export function stepBeetlePhysics3D(
  prev: BeetlePose3D,
  snapshot: LuctPortSnapshot,
  motorActivo: boolean,
  obstacles: readonly Obstacle3D[],
  colisionesActivas: boolean,
  _pasoActual: number,
  dtSec: number,
  bitsBalance = 0,
  gapInfo?: GapSelfPerception | null,
  capContext?: CapacitiveNavContext | null,
  legKinematics?: { causalSpeedScale: number; causalTurnBiasRadSec: number } | null,
  bounceContext?: { bounceTicksRemaining: number; bounceSign: 1 | -1 } | null,
  shadeContext?: { inShadow: boolean; dorsalLux: number; preferCaveSearch?: boolean } | null,
  headContext?: {
    headYaw: number;
    legsHoldForScan: boolean;
    goalHeadingYaw: number | null;
    cornerScanActive: boolean;
    goalConditionType?: 'OLOR' | 'SOMBRA' | 'EXPLORAR' | null;
  } | null,
  navContext?: {
    depth?: BinocularDepthTension | null;
    odorGuidanceActive?: boolean;
    odorSteerBias?: number;
    foco3D?: Foco3DState | null;
    firmaCruzada?: FirmaCruzada3D | null;
    pulseRegulator?: ThreeCameraPulseRegulator | null;
    caveThresholdStraight?: boolean;
    tactile?: TactileProbesReading | null;
    /** Marcapasos discreto t_mod7 + compuerta flow_mask / move_mask (especificación pulso de bit) */
    bitPulsePacemaker?: BitPulsePacemakerResult | null;
  } | null,
  flightContext?: FlightPhysicsContext | null
): PhysicsStepResult {
  const dt = Math.min(0.05, Math.max(0.004, dtSec));

  const nextHeadYaw = headContext ? headContext.headYaw : prev.headYaw;
  const nextCornerScanActive = headContext ? headContext.cornerScanActive : false;
  const nextGoalHeadingYaw = headContext ? headContext.goalHeadingYaw : prev.goalHeadingYaw;
  const nextGoalConditionType = headContext
    ? headContext.goalConditionType ?? null
    : prev.goalConditionType;

  const pulseReg = navContext?.pulseRegulator ?? null;
  const cruiseSpeed = pulseReg
    ? pulseReg.pulseSpeedMps
    : snapshot.hambre_gate === 1 || snapshot.sed_gate === 1
      ? 1.82
      : 1.68;
  let targetSpeed = cruiseSpeed;
  let targetYawRate = 0;
  let nextEvasionSign: 1 | -1 = prev.evasionSign;
  let nextEvasionHold = Math.max(0, prev.evasionHoldSec - dt);
  let nextTactileEscape = Math.max(0, prev.tactileEscapeSec - dt);
  let nextCornerHoldForward = Math.max(0, (prev.cornerHoldForwardSec ?? 0) - dt);
  let nextCornerStuck = prev.cornerStuckSec ?? 0;

  void bitsBalance;

  const sinEnergia = snapshot.estomago_masa <= 0;
  const sinNecesidad = snapshot.hambre_gate === 0 && snapshot.sed_gate === 0;
  const satiatedNeedsShade =
    sinNecesidad && Boolean(shadeContext && (!shadeContext.inShadow || shadeContext.preferCaveSearch));
  const saciadoSinRebote =
    sinNecesidad &&
    !(bounceContext && bounceContext.bounceTicksRemaining > 0) &&
    !satiatedNeedsShade;

  let activeValve: StructuralTensionValveResult | undefined;
  const depthInfo = navContext?.depth ?? null;
  const foco3D = navContext?.foco3D ?? null;
  const firmaCruzada = navContext?.firmaCruzada ?? null;
  const caveThresholdStraight = Boolean(navContext?.caveThresholdStraight);
  const focoEnObjetivo = Boolean(
    (foco3D?.enFoco && firmaCruzada?.puedeAbsorber) ||
      (pulseReg && pulseReg.crossBits > 0 && pulseReg.crossMatchesNeed)
  );
  const odorBias =
    pulseReg && pulseReg.crossBits > 0 && pulseReg.crossMatchesNeed && Math.abs(pulseReg.crossSteerBias) >= 0.08
      ? pulseReg.crossSteerBias
      : navContext?.odorSteerBias ?? 0;

  const orthoClearPass = Boolean(
    !flightContext?.isAirborne &&
      gapInfo?.orthoActive &&
      gapInfo.bodyFitsCenter &&
      (gapInfo.overheadArchPass || gapInfo.overheadRoofInCorridor || gapInfo.flankedByWalls)
  );

  if (motorActivo) {
    activeValve = computeBeetleStructuralValve({
      snapshot,
      pasoActual: _pasoActual,
      capContext: capContext ?? null,
      shadeInShadow: shadeContext?.inShadow ?? false,
      depthContext:
        !focoEnObjetivo &&
        !caveThresholdStraight &&
        !orthoClearPass &&
        depthInfo &&
        (foco3D?.enFoco || depthInfo.occFront >= 14)
          ? {
              occFront: depthInfo.occFront,
              occLeft: depthInfo.occLeft,
              occRight: depthInfo.occRight,
            }
          : null,
    });

    if (bounceContext && bounceContext.bounceTicksRemaining > 0) {
      // P2: Choque por saciedad / puerta cerrada (gate = 0) -> reflejo lateral en 2 ticks
      targetSpeed = 0.65;
      targetYawRate = bounceContext.bounceSign * 2.65;
    } else if (sinEnergia || saciadoSinRebote) {
      // Sin energía en Estómago (0) o saciado protegido en sombra -> reposo completo observando (CN1)
      targetSpeed = 0;
      targetYawRate = 0;
      nextEvasionHold = 0;
      nextTactileEscape = 0;
    } else {
      // 1. Respuesta táctil de emergencia del núcleo TACTO_BUMPER (despegue atrás + rotación hacia flanco menor en C)
      if (snapshot.f6_tacto > 0 && nextTactileEscape <= 0) {
        nextTactileEscape = 0.68;
        nextEvasionSign = activeValve.bestFlankSign;
      }

      if (nextTactileEscape > 0) {
        if (nextTactileEscape > 0.45) {
          targetSpeed = -0.78;
          targetYawRate = nextEvasionSign * 1.7;
        } else {
          targetSpeed = 0.0;
          targetYawRate = nextEvasionSign * 2.6;
        }
      } else if (headContext?.legsHoldForScan) {
        // La cabeza rotatoria barre los sectores en sitio sin arrastrar las 6 patas
        targetSpeed = 0;
        targetYawRate = 0;
      } else {
        // Evaluación sin saltos condicionales (branchless) entre ruta directa (gate=1) y ruta alternativa (gate=0)
        let directSpeed = cruiseSpeed;
        let directYawRate = 0;
        const obstacleF6 =
          snapshot.f6 > 0 || snapshot.f6_brecha > 0 || snapshot.f6_tacto > 0;
        const eyeAsymmetry =
          snapshot.disparos_ojo_izq !== snapshot.disparos_ojo_der;
        const tactile = navContext?.tactile ?? null;

        const climbingToElevatedTarget = Boolean(
          flightContext?.isAirborne &&
            !flightContext.isLandingDescent &&
            prev.y < 1.18 &&
            (snapshot.hambre_gate === 1 || snapshot.sed_gate === 1) &&
            navContext?.odorGuidanceActive
        );
        const hornBlocked =
          Boolean(tactile?.hornBit === 1) &&
          !focoEnObjetivo &&
          !caveThresholdStraight &&
          !climbingToElevatedTarget;
        const bothAntennasBlocked =
          Boolean(tactile && tactile.antennaLeftBit === 1 && tactile.antennaRightBit === 1) &&
          !focoEnObjetivo &&
          !caveThresholdStraight;
        const singleAntennaDiff =
          tactile && (tactile.antennaLeftBit ^ tactile.antennaRightBit) === 1
            ? tactile.antennaRightBit - tactile.antennaLeftBit // +1 gira IZQ (antena der tocó), -1 gira DER (antena izq tocó)
            : 0;
        const singleLegDiff =
          tactile && (tactile.legLeftHit ^ tactile.legRightHit) === 1
            ? tactile.legRightHit - tactile.legLeftHit // +1 desliza IZQ (pata der tocó), -1 desliza DER (pata izq tocó)
            : 0;

        const orthoBlocked = Boolean(
          gapInfo?.orthoActive &&
            !gapInfo.bodyFitsCenter &&
            !gapInfo.estructuraEscalable &&
            !climbingToElevatedTarget
        );

        // Saturación simétrica frontal (ambos canales oculares bloqueados, F6 >= 54 o cuerno/ambas antenas tocando):
        // fija sentido con cerrojo (evasionHoldSec) y anula traslación lineal (0.00 m/s) mientras gira vía C3/C6.
        const bothEyesSaturated =
          !focoEnObjetivo &&
          !caveThresholdStraight &&
          !orthoClearPass &&
          ((snapshot.disparos_ojo_izq >= 6 && snapshot.disparos_ojo_der >= 6) ||
            Boolean(depthInfo && depthInfo.occFront >= 36 && Math.abs(depthInfo.occLeft - depthInfo.occRight) < 6) ||
            snapshot.f6 >= LUCT_TECHO_F6 ||
            snapshot.f6 >= 48);

        if (focoEnObjetivo && (orthoClearPass || !obstacleF6) && !hornBlocked && !orthoBlocked) {
          // Cruce 3 cámaras C = (V_L | V_R) & N sobre sólido (comida) o hueco (agua):
          // centrar por dirección del cruce y modular avance por ritmo de pulsos Campo 15 (1/4 -> 3/4 -> u=2)
          nextEvasionHold = 0;
          const avgCx = foco3D?.enFoco ? (foco3D.cxL + foco3D.cxR) / 2 : 20;
          const focoCenterErr = (20 - avgCx) / 20;
          const lockSteer = Math.abs(odorBias) >= 0.06 ? odorBias : focoCenterErr;
          directSpeed = pulseReg ? pulseReg.pulseSpeedMps : 1.18;
          directYawRate = Math.max(-2.25, Math.min(2.25, lockSteer * 2.4));
        } else if (caveThresholdStraight && !hornBlocked && !orthoBlocked && snapshot.f6_tacto === 0) {
          // Escototaxis de umbral (< 0,60 m) + tigmotaxis de antenas/patas:
          // convierte los muros laterales de la cueva en guías físicas sin evadir hacia afuera
          const tactileGuide = singleAntennaDiff * 1.15 + singleLegDiff * 0.55;
          directSpeed = Math.min(1.16, Math.max(0.84, cruiseSpeed));
          directYawRate = Math.max(-1.65, Math.min(1.65, odorBias * 1.75 + tactileGuide));
        } else if (orthoClearPass && !hornBlocked && snapshot.f6_tacto === 0) {
          // Paso validado 1:1 por caja ortográfica (M_cuerpo & M_hueco == 0):
          // bajo plataforma/arco elevado o dentro de túnel estrecho, entra equilibrando flancos (C3 ≈ C6)
          nextEvasionHold = 0;
          const flankCenterGuide = (gapInfo?.tunnelSteerBias ?? 0) * 1.25 + singleLegDiff * 0.55;
          const goalSteer = navContext?.odorGuidanceActive ? odorBias * 1.85 : 0;
          directSpeed = Math.min(1.42, Math.max(0.96, cruiseSpeed));
          directYawRate = Math.max(-2.05, Math.min(2.05, goalSteer + flankCenterGuide));
        } else if (orthoBlocked || hornBlocked || bothAntennasBlocked || bothEyesSaturated) {
          // Bloqueo frontal (M_cuerpo & M_hueco != 0 / F6 >= 54 / cuerno): traslación = 0,00 m/s y giro puro C3/C6
          if (prev.evasionHoldSec <= 0.05) {
            if (orthoBlocked && gapInfo?.orthoAvoidTurnSign) {
              nextEvasionSign = gapInfo.orthoAvoidTurnSign;
            } else if (singleAntennaDiff !== 0) {
              nextEvasionSign = singleAntennaDiff > 0 ? 1 : -1;
            } else if (depthInfo && depthInfo.steerSign !== 0) {
              nextEvasionSign = depthInfo.steerSign;
            } else {
              nextEvasionSign = activeValve.bestFlankSign;
            }
            nextEvasionHold = 0.56;
          } else {
            nextEvasionHold = Math.max(nextEvasionHold, 0.24);
          }
          // Reserva 0,50 s de avance tangencial una vez despeje el frente para cruzar la esquina sin volver a chocar
          nextCornerHoldForward = 0.5;
          directSpeed = 0;
          directYawRate = nextEvasionSign * 2.55;
        } else if (singleAntennaDiff !== 0 && !focoEnObjetivo) {
          // Antena diferencial única (Izq→C3 o Der→C6) con guarda anti-saturación:
          // bordea esquinas y paredes suavemente sin disparar F6 >= 54 ni retroceder
          nextEvasionSign = singleAntennaDiff > 0 ? 1 : -1;
          nextEvasionHold = Math.max(nextEvasionHold, 0.22);
          directSpeed = Math.min(1.36, cruiseSpeed);
          directYawRate = singleAntennaDiff * 1.75 + singleLegDiff * 0.35;
        } else if (
          nextGoalHeadingYaw !== null &&
          !(navContext?.odorGuidanceActive && nextGoalConditionType === 'EXPLORAR' && nextCornerHoldForward <= 0)
        ) {
          // Rumbo objetivo validado por observación de cabeza + condición (cabe + olor/sombra/C)
          let err = nextGoalHeadingYaw - prev.yaw;
          while (err > Math.PI) err -= Math.PI * 2;
          while (err < -Math.PI) err += Math.PI * 2;
          directYawRate = Math.max(-2.5, Math.min(2.5, err * 3.1));
          directSpeed = Math.abs(err) > 0.72 ? 0.58 : 1.56;
        } else if (
          gapInfo?.estructuraEscalable &&
          snapshot.f6 === 0 &&
          !focoEnObjetivo &&
          !navContext?.odorGuidanceActive
        ) {
          directSpeed = 1.44;
          directYawRate = gapInfo.climbSteerBias * 1.1;
        } else if (snapshot.accion === ACCION_GIRO_IZQ) {
          const esGiroOlfato =
            !eyeAsymmetry &&
            (snapshot.disparos_olfato_izq > 0 || snapshot.disparos_olfato_der > 0);
          if (esGiroOlfato) {
            nextEvasionSign = 1;
            directSpeed = 1.54;
            directYawRate =
              Math.abs(odorBias) >= 0.01
                ? Math.max(0.08, Math.min(2.35, Math.abs(odorBias) * 2.4))
                : 1.65;
            if (
              !focoEnObjetivo &&
              !caveThresholdStraight &&
              !orthoClearPass &&
              depthInfo &&
              (foco3D?.enFoco || depthInfo.occFront >= 20) &&
              depthInfo.steerSign !== 0
            ) {
              directSpeed = depthInfo.occFront >= 26 ? 1.15 : 1.4;
              directYawRate = depthInfo.steerSign * (1.1 + 0.95 * depthInfo.steerStrength);
            }
          } else {
            directSpeed = 1.52;
            directYawRate = nextEvasionHold > 0 ? nextEvasionSign * 1.9 : 1.9;
            if (nextEvasionHold <= 0) nextEvasionSign = 1;
          }
        } else if (snapshot.accion === ACCION_GIRO_DER) {
          const esGiroOlfato =
            !eyeAsymmetry &&
            (snapshot.disparos_olfato_izq > 0 || snapshot.disparos_olfato_der > 0);
          if (esGiroOlfato) {
            nextEvasionSign = -1;
            directSpeed = 1.54;
            directYawRate =
              Math.abs(odorBias) >= 0.01
                ? -Math.max(0.08, Math.min(2.35, Math.abs(odorBias) * 2.4))
                : -1.65;
            if (
              !focoEnObjetivo &&
              !caveThresholdStraight &&
              !orthoClearPass &&
              depthInfo &&
              (foco3D?.enFoco || depthInfo.occFront >= 20) &&
              depthInfo.steerSign !== 0
            ) {
              directSpeed = depthInfo.occFront >= 26 ? 1.15 : 1.4;
              directYawRate = depthInfo.steerSign * (1.1 + 0.95 * depthInfo.steerStrength);
            }
          } else {
            directSpeed = 1.52;
            directYawRate = nextEvasionHold > 0 ? nextEvasionSign * 1.9 : -1.9;
            if (nextEvasionHold <= 0) nextEvasionSign = -1;
          }
        } else if (gapInfo?.flankedByWalls && gapInfo.cabe && !focoEnObjetivo) {
          directSpeed = 1.32;
          directYawRate = gapInfo.tunnelSteerBias * 1.25 + singleLegDiff * 0.5;
        } else if (nextCornerHoldForward > 0 && !focoEnObjetivo && !obstacleF6) {
          // Tras despejar una esquina de plataforma/bloque, avanza tangencialmente para superar el vértice
          // en vez de girar de vuelta contra la misma esquina por el punto fijado
          directSpeed = Math.max(1.32, cruiseSpeed * 0.9);
          directYawRate = singleLegDiff * 0.65;
        } else if (nextEvasionHold > 0) {
          directSpeed = 1.36;
          directYawRate = nextEvasionSign * 0.95 + singleLegDiff * 0.45;
        } else if (
          !focoEnObjetivo &&
          !caveThresholdStraight &&
          !orthoClearPass &&
          depthInfo &&
          ((foco3D?.enFoco && depthInfo.occFront >= 14) || depthInfo.occFront >= 16) &&
          depthInfo.steerSign !== 0 &&
          snapshot.f6 === 0
        ) {
          // Desvío binocular temprano en u=0,1 frente a muros, pilares y esquinas antes del contacto táctil
          directSpeed = depthInfo.equilibriumReached ? 1.28 : 1.58;
          directYawRate = depthInfo.steerSign * (0.85 + 1.05 * depthInfo.steerStrength);
        } else if (
          navContext?.odorGuidanceActive &&
          (snapshot.hambre_gate === 1 || snapshot.sed_gate === 1 || satiatedNeedsShade) &&
          !obstacleF6
        ) {
          // Régimen 2D Global: orientación continua plana hacia el núcleo o sombra en piso + tigmotaxis de patas
          directSpeed = cruiseSpeed;
          directYawRate = Math.max(-2.25, Math.min(2.25, odorBias * 2.45 + singleLegDiff * 0.75));
        } else if (singleLegDiff !== 0 && !focoEnObjetivo) {
          // Tigmotaxis en patas (I1..I3 → C6 / D1..D3 → C3): despegue lateral suave sin retroceder
          directSpeed = Math.min(1.42, cruiseSpeed);
          directYawRate = singleLegDiff * 0.95;
        } else if (
          navContext &&
          navContext.odorGuidanceActive === false &&
          (snapshot.hambre_gate === 1 || snapshot.sed_gate === 1 || satiatedNeedsShade) &&
          snapshot.f6 === 0 &&
          snapshot.f6_brecha === 0
        ) {
          // Búsqueda amplia cuando el objetivo no está en el cono frontal (arco amplio sin girar en círculos cerrados)
          directSpeed = satiatedNeedsShade ? 1.05 : 1.22;
          directYawRate = nextEvasionSign * (satiatedNeedsShade ? 0.62 : 0.72);
        } else if (activeValve.antiStasis19Active) {
          // Pulso anti-estasis 1/9 cada 9 pasos hacia el flanco con menor carga capacitiva C
          nextEvasionSign = activeValve.antiStasisSign;
          nextEvasionHold = 0.16;
          directSpeed = 1.72;
          directYawRate = activeValve.antiStasisSign * 1.45;
        } else if (capContext?.bordeLateralGuiando) {
          // Guiado suave de carril solo cuando no hay giro olfativo/ocular ni pulso 1/9
          directSpeed = 1.66;
          const diffCap = capContext.cargaFlancoDer - capContext.cargaFlancoIzq;
          const corridorSteer = (diffCap / 63) * 0.55;
          directYawRate = Math.max(-0.38, Math.min(0.38, corridorSteer));
        } else if (snapshot.f6_brecha > 0 || snapshot.f6 > 0) {
          // Si gate == 1 con presión frontal moderada (T >= S), avanza cauto bordeando sin bloquearse
          directSpeed = 1.12;
          directYawRate = activeValve.bestFlankSign * 0.95;
        } else {
          directSpeed = cruiseSpeed;
          directYawRate = 0;
        }

        // Ruta alternativa cuando gate == 0 (T < S, occA + occB > 63):
        // Si la caja ortográfica 1:1 valida paso libre bajo techo/plataforma o túnel sin choque (M_cuerpo & M_hueco == 0),
        // la válvula no debe desviar al escarabajo por la silueta superior del techo.
        const effectiveValveGate: 0 | 1 =
          orthoClearPass && !hornBlocked && snapshot.f6_tacto === 0 ? 1 : activeValve.gate;

        let altFlankSign: 1 | -1 = activeValve.bestFlankSign;
        if (
          prev.evasionHoldSec > 0.15 ||
          (activeValve.tIzq === activeValve.tDer &&
            snapshot.disparos_olfato_izq === snapshot.disparos_olfato_der &&
            nextEvasionHold > 0)
        ) {
          altFlankSign = nextEvasionSign;
        }
        if (effectiveValveGate === 0) {
          nextEvasionSign = altFlankSign;
          nextEvasionHold = Math.max(nextEvasionHold, 0.34);
        }

        const hasCampo15Clearance =
          activeValve.inCampo15Band &&
          Math.max(activeValve.tIzq, activeValve.tDer) >= 1 &&
          snapshot.f6_brecha === 0 &&
          !hornBlocked;
        const altSpeed = hasCampo15Clearance
          ? 1.24
          : hornBlocked || Boolean(navContext?.bitPulsePacemaker)
            ? 0
            : 0.28;
        const altYawRate = altFlankSign * (hasCampo15Clearance ? 2.25 : 2.5);

        // Selección branchless exacta: gate * ruta_directa + (1 - gate) * ruta_alternativa
        targetSpeed = branchlessSelect(effectiveValveGate, directSpeed, altSpeed);
        targetYawRate = branchlessSelect(effectiveValveGate, directYawRate, altYawRate);

        // Regulador gradual de pulsos Campo 15 (0..15): al entrar en 1/4..3/4 o bajar el cruce a u=2,
        // la tensión binocular T_s(A, B) frena el avance bit a bit en lugar de mantener velocidad constante.
        if (
          pulseReg &&
          nextTactileEscape <= 0 &&
          (pulseReg.u2TargetBrakeActive || (!orthoClearPass && pulseReg.overlapPct >= 25))
        ) {
          targetSpeed = Math.min(targetSpeed, pulseReg.pulseSpeedMps);
        }
      }

      const hasActiveFlightDrive = Boolean(
        flightContext &&
          flightContext.isAirborne &&
          flightContext.elitroIzqLoad + flightContext.elitroDerLoad > 0
      );

      if (hasActiveFlightDrive && flightContext) {
        // En vuelo activo, la propulsión proviene de los élitros 54+54 B (C3/C6), modulada por el
        // regulador de pulsos Campo 15 (sin velocidad mínima fija al acercarse o descender sobre el objetivo).
        const wallAheadInFlight =
          nextTactileEscape > 0 ||
          activeValve.gate === 0 ||
          snapshot.f6 > 0 ||
          snapshot.f6_brecha > 0;
        const brakingForTouchdown = Boolean(flightContext.isLandingDescent);
        if (brakingForTouchdown) {
          // Descenso sobre alimento/agua: frena a 0,08..0,24 m/s para posarse dentro de la cubierta sin pasarse de largo
          const landingCap = pulseReg ? Math.min(0.24, Math.max(0.08, pulseReg.pulseSpeedMps)) : 0.22;
          targetSpeed = Math.min(targetSpeed, landingCap);
        } else if (
          flightContext.isAirborne &&
          prev.y < 1.18 &&
          navContext?.tactile?.hornBit === 1 &&
          navContext?.odorGuidanceActive
        ) {
          // Subiendo frente al borde frontal de la plataforma: sostiene rumbo hacia el alimento y asciende limpio
          targetSpeed = Math.min(targetSpeed, 0.12);
          targetYawRate = Math.max(-1.2, Math.min(1.2, odorBias * 1.6));
        } else if (!wallAheadInFlight && prev.y >= 0.42) {
          if (pulseReg) {
            targetSpeed =
              pulseReg.overlapPct < 25
                ? Math.max(targetSpeed, Math.min(1.08, pulseReg.pulseSpeedMps))
                : Math.min(targetSpeed, pulseReg.pulseSpeedMps);
          } else if (targetSpeed < 1.05) {
            targetSpeed = 1.18;
          }
        } else if (wallAheadInFlight && prev.y < 1.16 && nextTactileEscape <= 0) {
          // Al despegar pegado a una plataforma/muro, priorizar ascenso vertical hasta superar 1,16 m antes de cruzar
          targetSpeed = Math.min(targetSpeed, 0.22);
        }
        targetSpeed *= flightContext.airSpeedScale;
        targetYawRate += flightContext.airTurnBiasRadSec;
      } else if (legKinematics) {
        // Acoplamiento causal de las 6 patas Celula9B en tierra
        targetSpeed *= legKinematics.causalSpeedScale;
        if (legKinematics.causalSpeedScale <= 0) {
          targetYawRate = 0;
        } else if (Math.abs(targetSpeed) > 0.05 || Math.abs(targetYawRate) > 0.05) {
          targetYawRate += legKinematics.causalTurnBiasRadSec;
        }
      }
      const pacemaker = navContext?.bitPulsePacemaker ?? null;
      let cornerEscapeImpulse = false;
      if (pacemaker) {
        if (pacemaker.flowMask === BIT_PULSE_FLOW_CLOSED) {
          // flow_mask == 0x00: traslación estrictamente nula (0,00 m/s)
          targetSpeed = 0;
          if (pacemaker.blockedFrontRotateOnly) {
            // Bloqueo frontal (F6 >= 54 / M_cuerpo & M_hueco != 0 / cuerno): giro puro diferencial C3/C6
            nextCornerStuck += dt;
            nextCornerHoldForward = Math.max(nextCornerHoldForward, 0.5);
            if (Math.abs(targetYawRate) < 1.35) {
              targetYawRate = nextEvasionSign * 2.55;
            }
            // Desbloqueo anti-traba de esquina: si lleva >= 0,90 s rotando en sitio sin avanzar
            // en una esquina de plataforma/bloque, da un despegue corto hacia atrás + flanco y resetea el contador
            if (nextCornerStuck >= 0.9) {
              cornerEscapeImpulse = true;
              nextTactileEscape = Math.max(nextTactileEscape, 0.58);
              nextCornerHoldForward = 0.65;
              nextCornerStuck = 0;
              targetSpeed = -0.62;
              targetYawRate = nextEvasionSign * 2.85;
            }
          } else {
            nextCornerStuck = 0;
            targetYawRate = 0;
          }
        } else if (pacemaker.moveMask === BIT_PULSE_FLOW_CLOSED) {
          // Pausa neutra t_mod7 == 0 o fase de recuperación: 0 impulsos emitidos (0 gasto), planeo/inercia pasiva sin saltitos
          nextCornerStuck = Math.max(0, nextCornerStuck - dt * 1.5);
          const isLanding = Boolean(hasActiveFlightDrive && flightContext?.isLandingDescent);
          targetSpeed = isLanding ? Math.min(prev.speed, 0.22) : 0;
        } else if (nextTactileEscape <= 0.45) {
          // Pulso de bit efectivo (flow_mask == 0xFF y move_mask == 0xFF): impulso discreto acotado por marcha
          nextCornerStuck = Math.max(0, nextCornerStuck - dt * 2.5);
          const isLanding = Boolean(hasActiveFlightDrive && flightContext?.isLandingDescent);
          if (!isLanding && targetSpeed > 0) {
            const minPulse =
              pulseReg && (pulseReg.u2TargetBrakeActive || pulseReg.overlapPct >= 25)
                ? 0
                : pacemaker.bitPulseSpeedMps * 0.9;
            targetSpeed = Math.min(pacemaker.bitPulseSpeedMps, Math.max(minPulse, targetSpeed));
            if (hasActiveFlightDrive && flightContext) {
              targetSpeed *= flightContext.airSpeedScale;
            } else if (legKinematics) {
              targetSpeed *= legKinematics.causalSpeedScale;
            }
          }
        }
      }
      if (cornerEscapeImpulse) {
        // Permite ejecutar el paso de despegue trasero en esquina bloqueada
        nextEvasionHold = Math.max(nextEvasionHold, 0.55);
      }
    }
  } else {
    // MOTOR OFF: parada física total en 0,00 m/s sin deriva ni giro residual
    targetSpeed = 0;
    targetYawRate = 0;
    nextEvasionHold = 0;
    nextTactileEscape = 0;
    nextCornerHoldForward = 0;
    nextCornerStuck = 0;
  }

  const pacemakerOut = navContext?.bitPulsePacemaker ?? null;
  const hardFullStop =
    !motorActivo ||
    sinEnergia ||
    Boolean(
      pacemakerOut &&
        pacemakerOut.flowMask === BIT_PULSE_FLOW_CLOSED &&
        !pacemakerOut.blockedFrontRotateOnly
    );
  const hardLinearStop =
    hardFullStop ||
    Boolean(
      pacemakerOut &&
        pacemakerOut.flowMask === BIT_PULSE_FLOW_CLOSED &&
        targetSpeed >= 0
    );

  // Impulso discreto por pulso de bit + planeo pasivo fluido entre latidos cuando flow_mask == 0xFF:
  // - flow_mask == 0x00 / MOTOR OFF / Estómago = 0 / Reposo / Bloqueo frontal -> parada exacta 0,00 m/s.
  // - move_mask == 0xFF -> impulso activo hacia la velocidad de marcha.
  // - move_mask == 0x00 con flow_mask == 0xFF -> 0 impulso (0 gasto), planeo aerodinámico/zancada suave sin saltitos.
  const damp = 1 - Math.exp(-10.0 * dt);
  let speed: number;
  if (hardLinearStop) {
    speed = 0;
  } else if (pacemakerOut && targetSpeed < 0) {
    speed = targetSpeed;
  } else if (pacemakerOut) {
    if (pacemakerOut.moveMask === BIT_PULSE_FLOW_OPEN) {
      const impulseDamp = 1 - Math.exp(-16.0 * dt);
      speed = prev.speed + (targetSpeed - prev.speed) * impulseDamp;
    } else if (Math.abs(prev.speed) <= 0.01) {
      // Desde reposo completo, nunca arranca en fase neutra t_mod7 == 0 (move_mask == 0x00)
      speed = 0;
    } else {
      const isAirGlide = Boolean(flightContext?.isAirborne);
      const glideDecay = Math.exp(-(isAirGlide ? 1.15 : 2.6) * dt);
      const glided = prev.speed * glideDecay;
      speed =
        flightContext?.isLandingDescent && glided > 0.22
          ? Math.max(0.08, glided * 0.72)
          : glided;
    }
  } else {
    speed = prev.speed + (targetSpeed - prev.speed) * damp;
  }
  const prevAirborneReal = Boolean(
    flightContext &&
      flightContext.liftAccelMps2 !== undefined &&
      prev.y > 0.04 &&
      flightContext.isAirborne
  );
  const prevRollForTurn = prev.rollRad ?? 0;
  const liftTurnFactor =
    flightContext && flightContext.liftAccelMps2 !== undefined
      ? Math.min(1.4, Math.max(0, flightContext.liftAccelMps2 / 4.8))
      : 0;
  const vEffTurn = Math.max(1.15, Math.abs(speed) + 0.35);
  // Giro aerodinámico acoplado al alabeo: ω_yaw = (g · tan(roll)) / v_eff * factorSustentación
  const bankedTargetYawRate =
    ((4.8 * Math.tan(Math.max(-0.62, Math.min(0.62, prevRollForTurn)))) / vEffTurn) *
      liftTurnFactor +
    (flightContext?.airTurnBiasRadSec ?? 0);
  const effectiveTargetYawRate = prevAirborneReal ? bankedTargetYawRate : targetYawRate;
  const yawRate = hardFullStop ? 0 : prev.yawRate + (effectiveTargetYawRate - prev.yawRate) * damp;

  const nextYaw = prev.yaw + yawRate * dt;
  const fx = -Math.sin(nextYaw);
  const fz = -Math.cos(nextYaw);

  let nextX = prev.x + fx * speed * dt;
  let nextZ = prev.z + fz * speed * dt;

  let collided = false;
  let hitLabel: string | null = null;

  // Límites de las paredes del contenedor cerrado
  const wallLimit = ROOM_HALF_SIZE - BEETLE_RADIUS;
  if (nextX < -wallLimit) {
    nextX = -wallLimit;
    collided = true;
    hitLabel = 'Muro Oeste';
  } else if (nextX > wallLimit) {
    nextX = wallLimit;
    collided = true;
    hitLabel = 'Muro Este';
  }

  if (nextZ < -wallLimit) {
    nextZ = -wallLimit;
    collided = true;
    hitLabel = 'Muro Norte';
  } else if (nextZ > wallLimit) {
    nextZ = wallLimit;
    collided = true;
    hitLabel = 'Muro Sur';
  }

  // Soporte vertical 3D (escalada sobre estructuras <= 0.34 m de salto y ancho >= 0.64 m)
  // y colisión horizontal contra muros altos o vigas más estrechas que su cuerpo
  let targetSupportY = 0;

  if (colisionesActivas) {
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      const obsBaseY = obs.elevationY ?? 0;
      const obsTopY = obsBaseY + obs.height;

      // Puentes/techos elevados (vano >= altura del escarabajo + margen) dejan caminar por debajo sin colisión
      if (obsBaseY >= prev.y + BEETLE_HEIGHT_M + 0.04) {
        continue;
      }

      const obsSpanX = obs.shape === 'box' ? obs.width : obs.radius * 2;
      const obsSpanZ = obs.shape === 'box' ? obs.depth : obs.radius * 2;
      const isFlatWalkableTop = obs.shape !== 'pyramid';
      const isWideEnoughForBody =
        obsSpanX >= BEETLE_MIN_SUPPORT_WIDTH_M &&
        obsSpanZ >= BEETLE_MIN_SUPPORT_WIDTH_M;
      const canClimbStep = isObstacleClimbableFromY(obs, prev.y);

      if (canClimbStep) {
        const stancePad = 0.08;
        let onSurface = false;
        if (obs.shape === 'box') {
          onSurface =
            Math.abs(nextX - obs.x) <= obs.width / 2 + stancePad &&
            Math.abs(nextZ - obs.z) <= obs.depth / 2 + stancePad;
        } else {
          const d = Math.hypot(nextX - obs.x, nextZ - obs.z);
          onSurface = d <= obs.radius + stancePad;
        }
        if (onSurface) {
          targetSupportY = Math.max(targetSupportY, obsTopY);
        }
        continue;
      }

      // Micro-relieves despreciables (<= 0.06 m) no bloquean el paso
      if (obsTopY <= 0.06) continue;

      // Al bajar caminando desde el borde/esquina de una plataforma o losa elevada: no chocar lateralmente contra la propia losa
      if (
        prev.y >= obsTopY - 0.05 ||
        (prev.y > obsBaseY + 0.05 && prev.y < obsTopY && (prev.vy ?? 0) < -0.04 && !flightContext?.isAirborne)
      ) {
        const stancePad = 0.06;
        let overTop = false;
        if (obs.shape === 'box') {
          overTop =
            Math.abs(nextX - obs.x) <= obs.width / 2 + stancePad &&
            Math.abs(nextZ - obs.z) <= obs.depth / 2 + stancePad;
        } else {
          overTop = Math.hypot(nextX - obs.x, nextZ - obs.z) <= obs.radius + stancePad;
        }
        if (overTop && isFlatWalkableTop && prev.y >= obsTopY - 0.05) {
          targetSupportY = Math.max(targetSupportY, obsTopY);
        }
        continue;
      }

      // Si el escarabajo está por encima de esta estructura no soportable (> prev.y + 0.05 aún no choca)
      if (!isWideEnoughForBody && prev.y > obsTopY + 0.04) continue;

      if (obs.shape === 'triangular_cave') {
        if (prev.y >= obsTopY + 0.04) continue;
        const outerHalfW = obs.width / 2;
        const innerHalfW = outerHalfW * 0.59;
        const wallHalfW = (outerHalfW - innerHalfW) / 2;
        const hd = obs.depth / 2;
        const wallCenters = [obs.x - innerHalfW - wallHalfW, obs.x + innerHalfW + wallHalfW];
        for (let w = 0; w < wallCenters.length; w++) {
          const wx = wallCenters[w];
          const closestX = Math.max(wx - wallHalfW, Math.min(nextX, wx + wallHalfW));
          const closestZ = Math.max(obs.z - hd, Math.min(nextZ, obs.z + hd));
          const dx = nextX - closestX;
          const dz = nextZ - closestZ;
          const distSq = dx * dx + dz * dz;
          if (distSq < BEETLE_RADIUS * BEETLE_RADIUS) {
            collided = true;
            hitLabel = obs.label;
            const dist = Math.sqrt(distSq);
            if (dist > 1e-4) {
              nextX = closestX + (dx / dist) * BEETLE_RADIUS;
              nextZ = closestZ + (dz / dist) * BEETLE_RADIUS;
            } else {
              nextZ = obs.z + hd + BEETLE_RADIUS;
            }
          }
        }
        continue;
      }

      if (obs.shape === 'box') {
        const hw = obs.width / 2;
        const hd = obs.depth / 2;
        const closestX = Math.max(obs.x - hw, Math.min(nextX, obs.x + hw));
        const closestZ = Math.max(obs.z - hd, Math.min(nextZ, obs.z + hd));
        const dx = nextX - closestX;
        const dz = nextZ - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < BEETLE_RADIUS * BEETLE_RADIUS) {
          collided = true;
          hitLabel = obs.label;
          const dist = Math.sqrt(distSq);
          if (dist > 1e-4) {
            const nx = dx / dist;
            const nz = dz / dist;
            nextX = closestX + nx * BEETLE_RADIUS;
            nextZ = closestZ + nz * BEETLE_RADIUS;
          } else {
            nextZ = obs.z + hd + BEETLE_RADIUS;
          }
        }
      } else {
        const minSep = obs.radius + BEETLE_RADIUS;
        const dx = nextX - obs.x;
        const dz = nextZ - obs.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < minSep * minSep) {
          collided = true;
          hitLabel = obs.label;
          const dist = Math.sqrt(distSq);
          if (dist > 1e-4) {
            const nx = dx / dist;
            const nz = dz / dist;
            nextX = obs.x + nx * minSep;
            nextZ = obs.z + nz * minSep;
          } else {
            nextZ = obs.z + minSep;
          }
        }
      }
    }
  }

  // Deriva lateral real por ráfaga de viento cuando está en el aire (reducida cuando Campo 15 inclina contra el viento)
  const windX = flightContext?.windX ?? 0;
  const windY = flightContext?.windY ?? 0;
  const windZ = flightContext?.windZ ?? 0;
  if (flightContext?.isAirborne && (windX !== 0 || windZ !== 0)) {
    const driftFactor = flightContext.campo15Enabled === false ? 0.34 : 0.14;
    nextX = Math.max(-wallLimit, Math.min(wallLimit, nextX + windX * driftFactor * dt));
    nextZ = Math.max(-wallLimit, Math.min(wallLimit, nextZ + windZ * driftFactor * dt));
  }

  // Dinámica vertical física real: y += vy * dt, vy += (liftAccel - G + windY - drag * vy) * dt
  // Sin altura fija: el equilibrio vertical emerge del gradiente geométrico ΔV de Campo 15.
  const prevVy = prev.vy ?? 0;
  const hasRealLiftModel = flightContext !== undefined && flightContext !== null && flightContext.liftAccelMps2 !== undefined;
  let nextY = targetSupportY;
  let nextVy = 0;

  if (hasRealLiftModel && flightContext) {
    const liftAccel = flightContext.liftAccelMps2 ?? 0;
    const gravity = 4.8;
    const inAirOrLifting = prev.y > targetSupportY + 0.004 || liftAccel + windY > gravity;
    if (inAirOrLifting) {
      const airDrag = 1.85;
      const ay = liftAccel - gravity + windY - airDrag * prevVy;
      nextVy = Math.max(-3.4, Math.min(3.4, prevVy + ay * dt));
      const candidateY = prev.y + nextVy * dt;
      if (candidateY <= targetSupportY) {
        nextY = targetSupportY;
        nextVy = 0;
      } else if (candidateY >= ROOM_HEIGHT - 0.32) {
        nextY = ROOM_HEIGHT - 0.32;
        nextVy = Math.min(0, nextVy);
      } else {
        nextY = candidateY;
      }
    } else {
      // Apoyado en suelo o escalando escalón <= 0,18 m con 6 patas
      const yDamp = 1 - Math.exp(-9.5 * dt);
      const rawNextY = prev.y + (targetSupportY - prev.y) * yDamp;
      nextY = rawNextY < 0.002 ? 0 : rawNextY;
      nextVy = 0;
    }
  } else {
    // Compatibilidad con llamadas sin modelo de sustentación (solo escalada en tierra)
    const desiredY =
      flightContext && flightContext.isAirborne
        ? Math.max(targetSupportY, Math.min(ROOM_HEIGHT - 0.35, flightContext.targetAltitudeM))
        : targetSupportY;
    const yRate = flightContext && flightContext.isAirborne ? 5.2 : 9.5;
    const yDamp = 1 - Math.exp(-yRate * dt);
    const rawNextY = prev.y + (desiredY - prev.y) * yDamp;
    nextY = rawNextY < 0.002 ? 0 : rawNextY;
    nextVy = (nextY - prev.y) / Math.max(0.004, dt);
  }

  const isAirborneNow = Boolean(
    nextY - targetSupportY > 0.04 ||
      (flightContext &&
        flightContext.isAirborne &&
        (flightContext.elitroIzqLoad + flightContext.elitroDerLoad > 0))
  );
  const hasElytraLift = Boolean(
    flightContext &&
      flightContext.elitroIzqLoad + flightContext.elitroDerLoad > 0
  );
  const attDamp = 1 - Math.exp(-8.0 * dt);
  const prevElytra = prev.elytraOpen ?? 0;
  const prevPitch = prev.pitchRad ?? 0;
  const prevPitchRate = prev.pitchRate ?? 0;
  const prevRoll = prev.rollRad ?? 0;
  const prevRollRate = prev.rollRate ?? 0;
  const prevHeadPitch = prev.headPitchRad ?? 0;
  const prevWingPhase = prev.wingBeatPhase ?? 0;
  const nextElytraOpen = prevElytra + ((hasElytraLift ? 1 : 0) - prevElytra) * attDamp;

  // Dinámica angular real de alabeo (roll) y cabeceo (pitch) perturbada por ráfagas y nivelada por Campo 15
  let nextRollRad = 0;
  let nextRollRate = 0;
  let nextPitchRad = 0;
  let nextPitchRate = 0;

  if (isAirborneNow && hasRealLiftModel && flightContext) {
    const gustRoll = flightContext.gustRollTorque ?? 0;
    const wingRoll = flightContext.wingRollTorque ?? 0;
    const rollDampAir = 2.6;
    const rollAccel = gustRoll + wingRoll - rollDampAir * prevRollRate;
    nextRollRate = Math.max(-4.0, Math.min(4.0, prevRollRate + rollAccel * dt));
    nextRollRad = Math.max(-0.82, Math.min(0.82, prevRoll + nextRollRate * dt));

    const gustPitch = flightContext.gustPitchTorque ?? 0;
    const wingPitch = flightContext.wingPitchTorque ?? 0;
    const pitchDampAir = 2.4;
    const pitchAccel = gustPitch + wingPitch - pitchDampAir * prevPitchRate;
    nextPitchRate = Math.max(-3.5, Math.min(3.5, prevPitchRate + pitchAccel * dt));
    nextPitchRad = Math.max(-0.55, Math.min(0.55, prevPitch + nextPitchRate * dt));
  } else {
    nextRollRad = prevRoll + (0 - prevRoll) * attDamp;
    nextPitchRad = prevPitch + (0 - prevPitch) * attDamp;
    nextRollRate = 0;
    nextPitchRate = 0;
  }

  const nextHeadPitchRad =
    prevHeadPitch + ((flightContext?.targetHeadPitchRad ?? 0) - prevHeadPitch) * attDamp;
  const nextWingBeatPhase =
    nextElytraOpen > 0.08 ? prevWingPhase + (42 + 16 * nextElytraOpen) * dt : prevWingPhase;

  const nextGait = prev.gaitPhase + (Math.abs(speed) * 7.5 + Math.abs(yawRate) * 2.2) * dt;

  return {
    pose: {
      x: nextX,
      y: nextY,
      z: nextZ,
      yaw: nextYaw,
      headYaw: nextHeadYaw,
      speed,
      yawRate,
      gaitPhase: nextGait,
      evasionSign: nextEvasionSign,
      evasionHoldSec: nextEvasionHold,
      tactileEscapeSec: nextTactileEscape,
      isTouchingWallOrObs: collided,
      cornerScanActive: nextCornerScanActive,
      goalHeadingYaw: nextGoalHeadingYaw,
      goalConditionType: nextGoalConditionType,
      cornerHoldForwardSec: nextCornerHoldForward,
      cornerStuckSec: nextCornerStuck,
      isAirborne: isAirborneNow,
      vy: nextVy,
      desiredTurnCmd: targetYawRate,
      pitchRad: nextPitchRad,
      pitchRate: nextPitchRate,
      rollRad: nextRollRad,
      rollRate: nextRollRate,
      headPitchRad: nextHeadPitchRad,
      elytraOpen: nextElytraOpen,
      wingBeatPhase: nextWingBeatPhase,
    },
    collided,
    hitLabel,
    valve: activeValve,
  };
}

export type PriorityNeedKind = 'COMIDA' | 'AGUA' | 'MADRIGUERA' | 'REFUGIO' | 'REPOSO' | 'PARADA';

export interface PriorityWaypointState {
  priority: PriorityNeedKind;
  x: number;
  y: number;
  z: number;
  hasPoint: boolean;
  distHorizM: number;
  deltaYM: number;
  /** Sesgo angular directo hacia el punto fijado (-1 derecha .. +1 izquierda) */
  steerBias: number;
  /** True si el punto fijado está elevado sobre la cubierta actual (> 0,34 m) */
  elevatedTarget: boolean;
  /** Desvío de sombra aplicado al regresar a la Madriguera (-35°, 0°, +35°) */
  shadowOffsetDeg?: -35 | 0 | 35;
  /** True si la trayectoria hacia la Madriguera eligió corredor sombreado */
  shadowCorridorActive?: boolean;
  label: string;
  reason: string;
  switchCount: number;
}

export function createEmptyPriorityWaypointState(): PriorityWaypointState {
  return {
    priority: 'REPOSO',
    x: 0,
    y: 0,
    z: 0,
    hasPoint: false,
    distHorizM: 0,
    deltaYM: 0,
    steerBias: 0,
    elevatedTarget: false,
    shadowOffsetDeg: 0,
    shadowCorridorActive: false,
    label: 'Sin punto fijado',
    reason: 'INICIO',
    switchCount: 0,
  };
}

export interface Burrow3D {
  id: string;
  x: number;
  y: number;
  z: number;
  /** Radio de entrada/reposo en el suelo (m) */
  entryRadiusM: number;
  /** Ancho físico de la boca/emisor violeta del 3.er canal del Núcleo (m) */
  portalWidthM: number;
  /** Alto físico de la boca/emisor violeta del 3.er canal del Núcleo (m) */
  portalHeightM: number;
  /** Orientación de la boca (rad, 0 mirando hacia +Z) */
  facingYaw: number;
  label: string;
}

/**
 * Devuelve la Madriguera única de la escena (Canal 3 del Núcleo, violeta #D946EF),
 * garantizando una posición físicamente libre de obstáculos en el suelo.
 */
export function getBurrowPreset(
  preset: ObstaclePresetId,
  obstacles: readonly Obstacle3D[] = []
): Burrow3D {
  const candidates: Array<{ x: number; z: number; yaw: number; label: string }> = (() => {
    switch (preset) {
      case 'plataforma_vuelo':
        return [
          { x: -3.35, z: -3.15, yaw: 0.72, label: 'Madriguera NO (Núcleo Ch3)' },
          { x: 3.35, z: -3.15, yaw: -0.72, label: 'Madriguera NE (Núcleo Ch3)' },
          { x: -3.35, z: 2.85, yaw: 2.35, label: 'Madriguera SO (Núcleo Ch3)' },
        ];
      case 'slalom_columnas':
        return [
          { x: -3.45, z: 3.15, yaw: 2.35, label: 'Madriguera SO (Núcleo Ch3)' },
          { x: 3.45, z: -3.15, yaw: -0.72, label: 'Madriguera NE (Núcleo Ch3)' },
        ];
      case 'laberinto_geometrico':
        return [
          { x: -3.55, z: -3.25, yaw: 0.65, label: 'Madriguera NO (Núcleo Ch3)' },
          { x: 3.55, z: 3.05, yaw: -2.35, label: 'Madriguera SE (Núcleo Ch3)' },
        ];
      case 'tuneles_estrechos':
        return [
          { x: -3.45, z: -3.1, yaw: 0.75, label: 'Madriguera NO (Núcleo Ch3)' },
          { x: 3.45, z: -3.1, yaw: -0.75, label: 'Madriguera NE (Núcleo Ch3)' },
        ];
      case 'escalada_estructuras':
        return [
          { x: 3.45, z: -3.15, yaw: -0.72, label: 'Madriguera NE (Núcleo Ch3)' },
          { x: -3.45, z: 3.05, yaw: 2.35, label: 'Madriguera SO (Núcleo Ch3)' },
        ];
      case 'camara_sombra':
        return [
          { x: 3.45, z: -3.25, yaw: -0.75, label: 'Madriguera NE (Núcleo Ch3)' },
          { x: -3.45, z: 3.15, yaw: 2.35, label: 'Madriguera SO (Núcleo Ch3)' },
        ];
      case 'formas_desordenadas':
        return [
          { x: -3.55, z: 3.15, yaw: 2.35, label: 'Madriguera SO (Núcleo Ch3)' },
          { x: 3.55, z: 3.15, yaw: -2.35, label: 'Madriguera SE (Núcleo Ch3)' },
          { x: -3.55, z: -3.15, yaw: 0.72, label: 'Madriguera NO (Núcleo Ch3)' },
        ];
      case 'sala_mixta':
      default:
        return [
          { x: -3.45, z: -3.15, yaw: 0.72, label: 'Madriguera NO (Núcleo Ch3)' },
          { x: 3.45, z: -3.15, yaw: -0.72, label: 'Madriguera NE (Núcleo Ch3)' },
        ];
    }
  })();

  let chosen = candidates[0];
  if (obstacles.length > 0) {
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (isShelterPointPhysicallyClear(c.x, 0, c.z, obstacles)) {
        chosen = c;
        break;
      }
    }
  }

  return {
    id: `madriguera_${preset}`,
    x: chosen.x,
    y: 0,
    z: chosen.z,
    entryRadiusM: 0.56,
    portalWidthM: 1.05,
    portalHeightM: 0.68,
    facingYaw: chosen.yaw,
    label: chosen.label,
  };
}

export type PerceptionFocusDecision =
  | 'INACTIVO'
  | 'TIERRA_SOMBRA'
  | 'VUELO_ATAJO'
  | 'ATERRIZAR_MADRIGUERA'
  | 'EN_MADRIGUERA';

export interface PerceptionFocusSample {
  detected: boolean;
  primaryCellIdx: number;
  primaryRow: number;
  primaryCol: number;
  subGrid6x6: readonly number[];
  primarySubSquares: number;
  totalSubSquares: number;
  subDim: number;
  suggestsFlightShortcut: boolean;
  suggestsLandingApproach: boolean;
}

export interface PerceptionFocusLatchState {
  decision: PerceptionFocusDecision;
  /** Última celda 5×3 subdividida en la inspección de 1 sola vez (0..14), o -1 */
  inspectedCellIdx: number;
  inspectedRow: number;
  inspectedCol: number;
  /** Fotografía 6×6 (36 sub-cuadros) tomada en la inspección rápida de 1 vez */
  subGrid6x6: number[];
  primarySubSquares: number;
  totalSubSquares: number;
  /** Lectura en vivo actual (para monitoreo visual sin re-disparar la decisión enclavada) */
  liveSubSquares: number;
  inspectedAtTick: number;
  inspectionCount: number;
  /** True mientras la decisión enclavada exige volar sobre obstáculos hacia la Madriguera */
  flightShortcutActive: boolean;
  /** True cuando ya se acercó a la Madriguera y debe descender suavemente */
  wantsLandingAtBurrow: boolean;
}

export function createPerceptionFocusLatchState(): PerceptionFocusLatchState {
  return {
    decision: 'INACTIVO',
    inspectedCellIdx: -1,
    inspectedRow: -1,
    inspectedCol: -1,
    subGrid6x6: new Array<number>(36).fill(0),
    primarySubSquares: 0,
    totalSubSquares: 0,
    liveSubSquares: 0,
    inspectedAtTick: 0,
    inspectionCount: 0,
    flightShortcutActive: false,
    wantsLandingAtBurrow: false,
  };
}

export function resetPerceptionFocusLatchState(state: PerceptionFocusLatchState): void {
  state.decision = 'INACTIVO';
  state.inspectedCellIdx = -1;
  state.inspectedRow = -1;
  state.inspectedCol = -1;
  state.subGrid6x6 = new Array<number>(36).fill(0);
  state.primarySubSquares = 0;
  state.totalSubSquares = 0;
  state.liveSubSquares = 0;
  state.inspectedAtTick = 0;
  state.flightShortcutActive = false;
  state.wantsLandingAtBurrow = false;
}

/**
 * Máquina de estado de 1 sola inspección (Foco de Percepción):
 * - Al iniciar retorno hacia la Madriguera y detectarse el 3.er canal del Núcleo,
 *   subdivide únicamente esa celda en 6×6 = 36 sub-cuadros UNA sola vez y enclava:
 *   * VUELO_ATAJO si los cuadros activos <= 5 (lejos u ocluido por obstáculos) y Estómago > 48.
 *   * TIERRA_SOMBRA si los cuadros activos > 5 (cerca y despejado) o energía <= 48.
 * - Mantiene la decisión fija hasta acercarse (>= 14 sub-cuadros o <= 1,45 m) para aterrizar y entrar.
 */
export function stepPerceptionFocusLatch(
  state: PerceptionFocusLatchState,
  params: {
    returningToBurrow: boolean;
    insideBurrow: boolean;
    distToBurrowM: number;
    estomagoMasa: number;
    focusSample: PerceptionFocusSample | null;
    pasoActual: number;
  }
): PerceptionFocusLatchState {
  const {
    returningToBurrow,
    insideBurrow,
    distToBurrowM,
    estomagoMasa,
    focusSample,
    pasoActual,
  } = params;

  state.liveSubSquares = focusSample?.detected ? focusSample.totalSubSquares : 0;

  if (insideBurrow) {
    state.decision = 'EN_MADRIGUERA';
    state.flightShortcutActive = false;
    state.wantsLandingAtBurrow = true;
    return state;
  }

  if (!returningToBurrow) {
    if (state.decision !== 'INACTIVO') {
      state.decision = 'INACTIVO';
      state.flightShortcutActive = false;
      state.wantsLandingAtBurrow = false;
    }
    return state;
  }

  // Si ya estaba en vuelo de atajo: mantener hasta acercarse a la Madriguera o bajar energía de margen
  if (state.decision === 'VUELO_ATAJO') {
    const closeByFocus = Boolean(focusSample?.detected && focusSample.suggestsLandingApproach);
    if (closeByFocus || distToBurrowM <= 1.45 || estomagoMasa <= 36) {
      state.decision = 'ATERRIZAR_MADRIGUERA';
      state.flightShortcutActive = false;
      state.wantsLandingAtBurrow = true;
      if (focusSample?.detected) {
        state.subGrid6x6 = [...focusSample.subGrid6x6];
        state.primarySubSquares = focusSample.primarySubSquares;
        state.totalSubSquares = focusSample.totalSubSquares;
      }
    } else {
      state.flightShortcutActive = true;
      state.wantsLandingAtBurrow = false;
    }
    return state;
  }

  if (state.decision === 'ATERRIZAR_MADRIGUERA') {
    state.flightShortcutActive = false;
    state.wantsLandingAtBurrow = true;
    return state;
  }

  // Si ya decidió caminar por sombra en este viaje de retorno, respetar la decisión de 1 sola vez
  if (state.decision === 'TIERRA_SOMBRA') {
    state.flightShortcutActive = false;
    state.wantsLandingAtBurrow = false;
    return state;
  }

  // Estado INACTIVO / EN_MADRIGUERA iniciando nuevo retorno: esperar detección del 3.er canal del Núcleo
  if (focusSample && focusSample.detected) {
    state.inspectedCellIdx = focusSample.primaryCellIdx;
    state.inspectedRow = focusSample.primaryRow;
    state.inspectedCol = focusSample.primaryCol;
    state.subGrid6x6 = [...focusSample.subGrid6x6];
    state.primarySubSquares = focusSample.primarySubSquares;
    state.totalSubSquares = focusSample.totalSubSquares;
    state.inspectedAtTick = pasoActual;
    state.inspectionCount += 1;

    if (focusSample.suggestsFlightShortcut && estomagoMasa > 48 && distToBurrowM > 1.8) {
      state.decision = 'VUELO_ATAJO';
      state.flightShortcutActive = true;
      state.wantsLandingAtBurrow = false;
    } else {
      state.decision = 'TIERRA_SOMBRA';
      state.flightShortcutActive = false;
      state.wantsLandingAtBurrow = false;
    }
  }

  return state;
}

export interface ShadowPathChoice {
  desiredYaw: number;
  offsetDeg: -35 | 0 | 35;
  inShadowCorridor: boolean;
  centerShadowScore: number;
  chosenShadowScore: number;
}

/**
 * Evalúa 3 trayectorias candidatas alrededor del rumbo directo a la Madriguera (-35°, 0°, +35°).
 * Única condición de la sombra: guiar la elección del camino al regresar a la Madriguera.
 * Al rotar la luz orbital (0°..360°), la sombra rota en el mapa y el escarabajo elige el flanco
 * sombreado libre de obstáculos para avanzar hacia la misma Madriguera.
 */
export function evaluateShadowPathSteerBias(
  pose: BeetlePose3D,
  targetX: number,
  targetZ: number,
  obstacles: readonly Obstacle3D[],
  roomLight?: RoomLightState | null
): ShadowPathChoice {
  const dx = targetX - pose.x;
  const dz = targetZ - pose.z;
  const dist = Math.hypot(dx, dz);
  const directYaw = Math.atan2(-dx, -dz);

  // Muy cerca de la boca de la Madriguera (<= 1,15 m) entrar recto sin desviarse
  if (dist <= 1.15 || !roomLight || roomLight.intensity <= 0.05) {
    return {
      desiredYaw: directYaw,
      offsetDeg: 0,
      inShadowCorridor: false,
      centerShadowScore: 0,
      chosenShadowScore: 0,
    };
  }

  const degToRad = Math.PI / 180;
  const candidates: Array<{ offsetDeg: -35 | 0 | 35; yaw: number }> = [
    { offsetDeg: 0, yaw: directYaw },
    { offsetDeg: -35, yaw: directYaw + 35 * degToRad },
    { offsetDeg: 35, yaw: directYaw - 35 * degToRad },
  ];

  const lookNear = Math.min(0.85, dist * 0.45);
  const lookFar = Math.min(1.65, dist * 0.78);

  const scoreCandidate = (candYaw: number): { clear: boolean; shadowScore: number } => {
    const fx = -Math.sin(candYaw);
    const fz = -Math.cos(candYaw);
    const x1 = pose.x + fx * lookNear;
    const z1 = pose.z + fz * lookNear;
    if (!isShelterPointPhysicallyClear(x1, pose.y, z1, obstacles)) {
      return { clear: false, shadowScore: -1 };
    }
    const r1 = computeDorsalShadowSensor({ ...pose, x: x1, z: z1 }, obstacles, roomLight);
    let score = r1.inShadow || r1.underRoof ? 2 : 0;

    const x2 = pose.x + fx * lookFar;
    const z2 = pose.z + fz * lookFar;
    if (isShelterPointPhysicallyClear(x2, pose.y, z2, obstacles)) {
      const r2 = computeDorsalShadowSensor({ ...pose, x: x2, z: z2 }, obstacles, roomLight);
      if (r2.inShadow || r2.underRoof) score += 1;
    }
    return { clear: true, shadowScore: score };
  };

  const c0 = scoreCandidate(candidates[0].yaw);
  const cL = scoreCandidate(candidates[1].yaw);
  const cR = scoreCandidate(candidates[2].yaw);

  // Si el tramo recto ya está despejado y en sombra, mantener rumbo recto en sombra
  if (c0.clear && c0.shadowScore >= 2) {
    return {
      desiredYaw: candidates[0].yaw,
      offsetDeg: 0,
      inShadowCorridor: true,
      centerShadowScore: c0.shadowScore,
      chosenShadowScore: c0.shadowScore,
    };
  }

  // Buscar el flanco sombreado más fuerte entre -35° y +35°
  let best = {
    offsetDeg: 0 as -35 | 0 | 35,
    yaw: candidates[0].yaw,
    shadowScore: c0.clear ? c0.shadowScore : 0,
  };

  if (cL.clear && cL.shadowScore > best.shadowScore) {
    best = { offsetDeg: -35, yaw: candidates[1].yaw, shadowScore: cL.shadowScore };
  }
  if (cR.clear && cR.shadowScore > best.shadowScore) {
    best = { offsetDeg: 35, yaw: candidates[2].yaw, shadowScore: cR.shadowScore };
  }

  return {
    desiredYaw: best.yaw,
    offsetDeg: best.offsetDeg,
    inShadowCorridor: best.shadowScore > 0,
    centerShadowScore: Math.max(0, c0.shadowScore),
    chosenShadowScore: best.shadowScore,
  };
}

export const SHELTER_MEMORY_CAPACITY = 2;

export interface MemorizedShelterSlot {
  id: string;
  x: number;
  y: number;
  z: number;
  label: string;
  underRoof: boolean;
  recognizedAtTick: number;
  lastVerifiedTick: number;
  visits: number;
  occluderLabel: string | null;
}

export interface ShelterMemoryState {
  capacity: 2;
  slots: MemorizedShelterSlot[];
  totalRecognitions: number;
  activeMemoryTargetId: string | null;
  usingMemoryOverride: boolean;
  /** Contador interno de confirmación continua en sombra abierta (evita memorizar sombras fugaces) */
  shadeConfirmTicks: number;
}

export function createShelterMemoryState(): ShelterMemoryState {
  return {
    capacity: 2,
    slots: [],
    totalRecognitions: 0,
    activeMemoryTargetId: null,
    usingMemoryOverride: false,
    shadeConfirmTicks: 0,
  };
}

export function resetShelterMemoryState(state: ShelterMemoryState): void {
  state.slots = [];
  state.totalRecognitions = 0;
  state.activeMemoryTargetId = null;
  state.usingMemoryOverride = false;
  state.shadeConfirmTicks = 0;
}

/**
 * Comprueba si el punto (x, y, z) sigue siendo físicamente habitable por el cuerpo del escarabajo
 * (no enterrado dentro de un obstáculo sólido y dentro de la sala).
 */
export function isShelterPointPhysicallyClear(
  x: number,
  y: number,
  z: number,
  obstacles: readonly Obstacle3D[]
): boolean {
  const limit = ROOM_HALF_SIZE - BEETLE_RADIUS - 0.08;
  if (Math.abs(x) > limit || Math.abs(z) > limit) return false;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const baseY = obs.elevationY ?? 0;
    const topY = baseY + obs.height;
    // Techos sobre la altura del cuerpo no bloquean el interior
    if (baseY >= y + BEETLE_HEIGHT_M + 0.03) continue;
    // Superficies debajo de los pies no bloquean
    if (topY <= y + 0.04) continue;
    if (obs.shape === 'triangular_cave') {
      const outerHalfW = obs.width / 2;
      const innerHalfW = outerHalfW * 0.59;
      const wallHalfW = (outerHalfW - innerHalfW) / 2;
      const hd = obs.depth / 2;
      if (Math.abs(z - obs.z) <= hd + BEETLE_RADIUS * 0.6) {
        const wallCenters = [obs.x - innerHalfW - wallHalfW, obs.x + innerHalfW + wallHalfW];
        for (let w = 0; w < wallCenters.length; w++) {
          if (Math.abs(x - wallCenters[w]) <= wallHalfW + BEETLE_RADIUS * 0.6) {
            return false;
          }
        }
      }
      continue;
    }
    if (obs.shape === 'box') {
      if (
        Math.abs(x - obs.x) <= obs.width / 2 + BEETLE_RADIUS * 0.6 &&
        Math.abs(z - obs.z) <= obs.depth / 2 + BEETLE_RADIUS * 0.6
      ) {
        return false;
      }
    } else if (Math.hypot(x - obs.x, z - obs.z) <= obs.radius + BEETLE_RADIUS * 0.6) {
      return false;
    }
  }
  return true;
}

/**
 * Elimina refugios memorizados que dejaron de existir físicamente (p.ej. al limpiar bloques)
 * o quedaron bloqueados, conservando aquellos cuya estructura física sigue ahí aunque el ángulo
 * de la sombra/visión presente errores temporales.
 */
export function pruneInvalidMemorizedShelters(
  state: ShelterMemoryState,
  obstacles: readonly Obstacle3D[],
  roomLight?: RoomLightState | null
): void {
  state.slots = state.slots.filter((slot) => {
    if (!isShelterPointPhysicallyClear(slot.x, slot.y, slot.z, obstacles)) {
      return false;
    }
    const probe = computeDorsalShadowSensor(
      { x: slot.x, y: slot.y, z: slot.z, yaw: 0 },
      obstacles,
      roomLight
    );
    if (slot.underRoof) {
      // Un refugio bajo techo/puente sigue siendo válido mientras conserve techo físico encima
      return Boolean(probe.underRoof);
    }
    // Si era sombra proyectada de un bloque, sigue válido si el oclusor aún existe en la escena
    if (slot.occluderLabel) {
      return obstacles.some((o) => o.label === slot.occluderLabel);
    }
    return Boolean(probe.inShadow);
  });
  if (
    state.activeMemoryTargetId &&
    !state.slots.some((s) => s.id === state.activeMemoryTargetId)
  ) {
    state.activeMemoryTargetId = null;
    state.usingMemoryOverride = false;
  }
}

/**
 * Actualiza la memoria corta de refugios (capacidad estricta = 2 ranuras) durante la exploración:
 * - Si el insecto entra en un hueco cubierto donde cabe su cuerpo completo (underRoofFullBody)
 *   o confirma sombra real sostenida (>= 4 ticks), reconoce y marca ese refugio en memoria.
 * - Si ya hay 2 refugios distintos, reemplaza el más antiguo / menos verificado (priorizando conservar techos).
 */
export function updateShelterMemoryFromExploration(
  state: ShelterMemoryState,
  params: {
    pose: BeetlePose3D;
    groundBelowY: number;
    dorsal: DorsalShadowReading;
    obstacles: readonly Obstacle3D[];
    pasoActual: number;
  }
): boolean {
  const { pose, groundBelowY, dorsal, obstacles, pasoActual } = params;
  const grounded = pose.y - groundBelowY <= 0.08;
  if (!grounded) {
    state.shadeConfirmTicks = 0;
    return false;
  }

  const roofedFit = Boolean(dorsal.underRoof && dorsal.underRoofFullBody);
  const shadedPocket = Boolean(dorsal.inShadow && dorsal.occluderLabel);

  if (!roofedFit && !shadedPocket) {
    state.shadeConfirmTicks = 0;
    return false;
  }

  state.shadeConfirmTicks = Math.min(20, state.shadeConfirmTicks + 1);
  // Bajo techo físico donde cabe el cuerpo completo basta 2 ticks; sombra abierta exige 4 ticks sostenidos
  const neededTicks = roofedFit ? 2 : 4;
  if (state.shadeConfirmTicks < neededTicks) {
    return false;
  }

  const rx = Number(pose.x.toFixed(2));
  const ry = Number(groundBelowY.toFixed(2));
  const rz = Number(pose.z.toFixed(2));
  if (!isShelterPointPhysicallyClear(rx, ry, rz, obstacles)) {
    return false;
  }

  // Deduplicar si ya existe un refugio reconocido en un radio de 0,95 m
  const existing = state.slots.find(
    (s) => Math.hypot(s.x - rx, s.z - rz) <= 0.95 && Math.abs(s.y - ry) <= 0.35
  );
  if (existing) {
    existing.lastVerifiedTick = pasoActual;
    if (roofedFit && !existing.underRoof) {
      existing.underRoof = true;
      existing.x = rx;
      existing.y = ry;
      existing.z = rz;
    }
    if (dorsal.occluderLabel) {
      existing.occluderLabel = dorsal.occluderLabel;
    }
    if (state.shadeConfirmTicks === neededTicks) {
      existing.visits += 1;
    }
    return false;
  }

  const baseLabel = dorsal.occluderLabel
    ? roofedFit
      ? `Techo · ${dorsal.occluderLabel}`
      : `Sombra · ${dorsal.occluderLabel}`
    : roofedFit
      ? `Refugio Techado #${state.totalRecognitions + 1}`
      : `Refugio Sombra #${state.totalRecognitions + 1}`;

  const newSlot: MemorizedShelterSlot = {
    id: `mem_ref_${state.totalRecognitions + 1}_${pasoActual}`,
    x: rx,
    y: ry,
    z: rz,
    label: baseLabel,
    underRoof: roofedFit,
    recognizedAtTick: pasoActual,
    lastVerifiedTick: pasoActual,
    visits: 1,
    occluderLabel: dorsal.occluderLabel,
  };

  if (state.slots.length < SHELTER_MEMORY_CAPACITY) {
    state.slots.push(newSlot);
  } else {
    // Política de reemplazo (capacidad = 2): preferir reemplazar una sombra abierta antes que un techo, o el menos reciente
    let replaceIdx = 0;
    const s0 = state.slots[0];
    const s1 = state.slots[1];
    if (s0.underRoof !== s1.underRoof) {
      replaceIdx = s0.underRoof ? 1 : 0;
    } else {
      replaceIdx = s0.lastVerifiedTick <= s1.lastVerifiedTick ? 0 : 1;
    }
    state.slots[replaceIdx] = newSlot;
  }

  state.totalRecognitions += 1;
  return true;
}

/**
 * Selector dinámico de punto fijado por prioridad de necesidad principal:
 * - Orden entero en base decimal sin pesos mágicos:
 *   1) MOTOR OFF o Estómago == 0 -> PARADA (sin punto, 0,00 m/s).
 *   2) Si hambre_gate == 1 y sed_gate == 1 -> gana el menor nivel (Estómago <= Agua -> COMIDA; Agua < Estómago -> AGUA).
 *   3) Si solo hambre_gate == 1 -> COMIDA; si solo sed_gate == 1 -> AGUA.
 *   4) Si saciado e hidratado fuera de sombra/techo -> REFUGIO:
 *      primero consulta los hasta 2 refugios reconocidos en memoria (inmune a errores de visión/ángulo de sombra);
 *      si no hay memoria válida, busca el refugio/sombra más cercano en la escena.
 *   5) Si saciado, hidratado y resguardado -> REPOSO (sin punto, 0,00 m/s).
 */
export function evaluatePriorityWaypoint(params: {
  pose: BeetlePose3D;
  snapshot: LuctPortSnapshot;
  motorActivo: boolean;
  foods: readonly FoodSource3D[];
  waterBowls: readonly WaterBowl3D[];
  obstacles: readonly Obstacle3D[];
  roomLight?: RoomLightState | null;
  groundBelowY: number;
  satiatedNeedsShade: boolean;
  shelterMemory?: ShelterMemoryState | null;
  /** Madriguera fija del mapa (Canal 3 del Núcleo). Cuando existe, reemplaza la búsqueda de refugios viejos. */
  burrow?: Burrow3D | null;
  /** True si el Foco de Percepción enclavó vuelo de atajo aéreo sobre obstáculos hacia la Madriguera */
  burrowFlightShortcut?: boolean;
  prev?: PriorityWaypointState | null;
}): PriorityWaypointState {
  const {
    pose,
    snapshot,
    motorActivo,
    foods,
    waterBowls,
    obstacles,
    roomLight,
    groundBelowY,
    satiatedNeedsShade,
    shelterMemory,
    burrow,
    burrowFlightShortcut,
    prev,
  } = params;

  const prevSwitches = prev?.switchCount ?? 0;
  if (shelterMemory) {
    shelterMemory.activeMemoryTargetId = null;
    shelterMemory.usingMemoryOverride = false;
  }

  const finalize = (
    priority: PriorityNeedKind,
    target: { x: number; y: number; z: number; label: string } | null,
    reason: string,
    shadowOverride?: { desiredYaw: number; offsetDeg: -35 | 0 | 35; inShadowCorridor: boolean } | null
  ): PriorityWaypointState => {
    const switched = prev && prev.priority !== priority ? 1 : 0;
    if (!target) {
      return {
        priority,
        x: pose.x,
        y: pose.y,
        z: pose.z,
        hasPoint: false,
        distHorizM: 0,
        deltaYM: 0,
        steerBias: 0,
        elevatedTarget: false,
        shadowOffsetDeg: 0,
        shadowCorridorActive: false,
        label:
          priority === 'PARADA'
            ? 'Parada total'
            : reason === 'EN_MADRIGUERA'
              ? 'En Madriguera'
              : 'Reposo en sombra',
        reason,
        switchCount: prevSwitches + switched,
      };
    }
    const dx = target.x - pose.x;
    const dz = target.z - pose.z;
    const distHorizM = Number(Math.hypot(dx, dz).toFixed(2));
    const deltaYM = Number((target.y - pose.y).toFixed(2));
    const desiredYaw = shadowOverride ? shadowOverride.desiredYaw : Math.atan2(-dx, -dz);
    let errYaw = desiredYaw - pose.yaw;
    while (errYaw > Math.PI) errYaw -= Math.PI * 2;
    while (errYaw < -Math.PI) errYaw += Math.PI * 2;
    const steerBias = Number(Math.max(-1, Math.min(1, errYaw / 0.72)).toFixed(3));
    const elevatedTarget = target.y > groundBelowY + 0.34;
    return {
      priority,
      x: Number(target.x.toFixed(2)),
      y: Number(target.y.toFixed(2)),
      z: Number(target.z.toFixed(2)),
      hasPoint: true,
      distHorizM,
      deltaYM,
      steerBias,
      elevatedTarget,
      shadowOffsetDeg: shadowOverride?.offsetDeg ?? 0,
      shadowCorridorActive: shadowOverride?.inShadowCorridor ?? false,
      label: target.label,
      reason,
      switchCount: prevSwitches + switched,
    };
  };

  if (!motorActivo || snapshot.estomago_masa <= 0) {
    return finalize('PARADA', null, !motorActivo ? 'MOTOR_OFF' : 'ESTOMAGO_0');
  }

  const pickNearestFood = (): { x: number; y: number; z: number; label: string } | null => {
    let best: FoodSource3D | null = null;
    let bestD = Infinity;
    for (let i = 0; i < foods.length; i++) {
      const f = foods[i];
      if (!f.active) continue;
      const d = Math.hypot(f.x - pose.x, f.z - pose.z);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    return best ? { x: best.x, y: best.y ?? 0, z: best.z, label: best.label } : null;
  };

  const pickNearestWater = (): { x: number; y: number; z: number; label: string } | null => {
    let best: WaterBowl3D | null = null;
    let bestD = Infinity;
    for (let i = 0; i < waterBowls.length; i++) {
      const w = waterBowls[i];
      if (!w.active) continue;
      const d = Math.hypot(w.x - pose.x, w.z - pose.z);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    return best ? { x: best.x, y: 0, z: best.z, label: best.label } : null;
  };

  const pickMemorizedRefuge = (): {
    slot: MemorizedShelterSlot;
    x: number;
    y: number;
    z: number;
    label: string;
  } | null => {
    if (!shelterMemory || shelterMemory.slots.length === 0) return null;
    let bestRoofed: { slot: MemorizedShelterSlot; d: number } | null = null;
    let bestAny: { slot: MemorizedShelterSlot; d: number } | null = null;
    for (let i = 0; i < shelterMemory.slots.length; i++) {
      const slot = shelterMemory.slots[i];
      if (!isShelterPointPhysicallyClear(slot.x, slot.y, slot.z, obstacles)) continue;
      const d = Math.hypot(slot.x - pose.x, slot.z - pose.z);
      if (slot.underRoof) {
        if (!bestRoofed || d < bestRoofed.d) {
          bestRoofed = { slot, d };
        }
      } else {
        if (!bestAny || d < bestAny.d) {
          bestAny = { slot, d };
        }
      }
    }
    const chosen = bestRoofed?.slot ?? bestAny?.slot ?? null;
    if (!chosen) return null;
    return {
      slot: chosen,
      x: chosen.x,
      y: chosen.y,
      z: chosen.z,
      label: `[MEM] ${chosen.label}`,
    };
  };

  const pickNearestRefuge = (): { x: number; y: number; z: number; label: string } | null => {
    const candidates: Array<{ x: number; y: number; z: number; label: string; roofed: boolean }> = [];
    const lPos = roomLight
      ? { x: roomLight.x, y: roomLight.y, z: roomLight.z }
      : { x: 2.8, y: 2.8, z: 2.4 };

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      const isRoofed = (obs.elevationY ?? 0) >= 0.24 || obs.shape === 'triangular_cave';
      if (isRoofed && isShelterPointPhysicallyClear(obs.x, 0, obs.z, obstacles)) {
        candidates.push({ x: obs.x, y: 0, z: obs.z, label: obs.label, roofed: true });
      } else if (obs.height >= 0.55) {
        // Sombra proyectada en piso detrás del obstáculo opuesto a la dirección del foco de luz
        const vx = obs.x - lPos.x;
        const vz = obs.z - lPos.z;
        const vLen = Math.hypot(vx, vz);
        if (vLen > 0.05) {
          const ux = vx / vLen;
          const uz = vz / vLen;
          const offset = (obs.shape === 'box' ? Math.max(obs.width, obs.depth) * 0.5 : obs.radius) + 0.42;
          const sx = Math.max(-(ROOM_HALF_SIZE - 0.5), Math.min(ROOM_HALF_SIZE - 0.5, obs.x + ux * offset));
          const sz = Math.max(-(ROOM_HALF_SIZE - 0.5), Math.min(ROOM_HALF_SIZE - 0.5, obs.z + uz * offset));
          if (isShelterPointPhysicallyClear(sx, 0, sz, obstacles)) {
            candidates.push({ x: sx, y: 0, z: sz, label: `Sombra ${obs.label}`, roofed: false });
          }
        }
      }
    }

    let bestRoofed: { x: number; y: number; z: number; label: string; d: number } | null = null;
    let bestShade: { x: number; y: number; z: number; label: string; d: number } | null = null;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const probePose: BeetlePose3D = { ...pose, x: c.x, y: 0, z: c.z };
      const reading = computeDorsalShadowSensor(probePose, obstacles, roomLight);
      const d = Math.hypot(c.x - pose.x, c.z - pose.z);
      if (c.roofed && (reading.underRoof || reading.inShadow)) {
        if (!bestRoofed || d < bestRoofed.d) {
          bestRoofed = { x: c.x, y: 0, z: c.z, label: c.label, d };
        }
      } else if (reading.inShadow) {
        if (!bestShade || d < bestShade.d) {
          bestShade = { x: c.x, y: 0, z: c.z, label: c.label, d };
        }
      }
    }
    if (bestRoofed) return { x: bestRoofed.x, y: 0, z: bestRoofed.z, label: bestRoofed.label };
    if (bestShade) return { x: bestShade.x, y: 0, z: bestShade.z, label: bestShade.label };
    return candidates[0] ? { x: candidates[0].x, y: 0, z: candidates[0].z, label: candidates[0].label } : null;
  };

  const hungry = snapshot.hambre_gate === 1;
  const thirsty = snapshot.sed_gate === 1;

  if (hungry && thirsty) {
    if (snapshot.estomago_masa <= snapshot.agua_masa) {
      const food = pickNearestFood();
      if (food) return finalize('COMIDA', food, 'HAMBRE_PRIMARIA');
      const water = pickNearestWater();
      if (water) return finalize('AGUA', water, 'SED_ALTERNATIVA');
    } else {
      const water = pickNearestWater();
      if (water) return finalize('AGUA', water, 'SED_PRIMARIA');
      const food = pickNearestFood();
      if (food) return finalize('COMIDA', food, 'HAMBRE_ALTERNATIVA');
    }
  } else if (hungry) {
    const food = pickNearestFood();
    if (food) return finalize('COMIDA', food, 'HAMBRE_ACTIVA');
  } else if (thirsty) {
    const water = pickNearestWater();
    if (water) return finalize('AGUA', water, 'SED_ACTIVA');
  } else if (burrow) {
    // Limpieza: cuando existe Madriguera (Núcleo Ch3), el retorno apunta siempre a ella.
    // La sombra actúa únicamente como guía de trayectoria en tierra (-35° / 0° / +35°).
    const distBurrow = Math.hypot(burrow.x - pose.x, burrow.z - pose.z);
    if (distBurrow <= burrow.entryRadiusM && pose.y <= 0.16) {
      return finalize('REPOSO', null, 'EN_MADRIGUERA');
    }
    if (burrowFlightShortcut) {
      return finalize(
        'MADRIGUERA',
        { x: burrow.x, y: burrow.y, z: burrow.z, label: burrow.label },
        'VUELO_ATAJO_MADRIGUERA'
      );
    }
    const shadowChoice = evaluateShadowPathSteerBias(
      pose,
      burrow.x,
      burrow.z,
      obstacles,
      roomLight
    );
    return finalize(
      'MADRIGUERA',
      { x: burrow.x, y: burrow.y, z: burrow.z, label: burrow.label },
      shadowChoice.inShadowCorridor ? 'RETORNO_SOMBRA_MADRIGUERA' : 'RETORNO_DIRECTO_MADRIGUERA',
      shadowChoice
    );
  } else if (satiatedNeedsShade) {
    const memorized = pickMemorizedRefuge();
    if (memorized && shelterMemory) {
      shelterMemory.activeMemoryTargetId = memorized.slot.id;
      shelterMemory.usingMemoryOverride = true;
      return finalize(
        'REFUGIO',
        { x: memorized.x, y: memorized.y, z: memorized.z, label: memorized.label },
        'MEMORIA_REFUGIO'
      );
    }
    const refuge = pickNearestRefuge();
    if (refuge) return finalize('REFUGIO', refuge, 'BUSCAR_REFUGIO');
  }

  return finalize('REPOSO', null, 'RESGUARDADO_SOMBRA');
}

export interface FallingObject3D {
  obstacle: Obstacle3D;
  vy: number;
  targetBaseY: number;
  settled: boolean;
}

function boxesOverlapXZ(a: Obstacle3D, b: Obstacle3D, pad = 0.02): boolean {
  const aHalfX = (a.shape === 'box' ? a.width : a.radius * 2) * 0.5;
  const aHalfZ = (a.shape === 'box' ? a.depth : a.radius * 2) * 0.5;
  const bHalfX = (b.shape === 'box' ? b.width : b.radius * 2) * 0.5;
  const bHalfZ = (b.shape === 'box' ? b.depth : b.radius * 2) * 0.5;
  return (
    Math.abs(a.x - b.x) < aHalfX + bHalfX - pad &&
    Math.abs(a.z - b.z) < aHalfZ + bHalfZ - pad
  );
}

/**
 * Calcula la altura física de apoyo donde reposará un bloque al caer (piso = 0 o encima de bloques inferiores).
 */
export function computeDropSupportY(
  candidate: Obstacle3D,
  supportObstacles: readonly Obstacle3D[]
): number {
  let maxTopY = 0;
  for (let i = 0; i < supportObstacles.length; i++) {
    const s = supportObstacles[i];
    if (s.id === candidate.id) continue;
    if (s.shape === 'pyramid' || s.shape === 'triangular_cave') continue;
    if (!boxesOverlapXZ(candidate, s, 0.03)) continue;
    const topY = (s.elevationY ?? 0) + s.height;
    if (topY > maxTopY && topY <= 1.85) {
      maxTopY = topY;
    }
  }
  return Number(maxTopY.toFixed(2));
}

/**
 * Genera una caída de 5 objetos aleatorios que se ordenan por gravedad en:
 * - 2 pilares laterales + 1 losa superior que cae sobre ellos (forma hueco de refugio transitable >= 0,28 m alto × 0,60 m ancho)
 * - 2 bloques bajos escalables caminando (0,14..0,16 m <= 0,18 m) para probar que el insecto suba y camine sobre ellos.
 */
export function spawnRandomDroppedObjects(params: {
  seed: number;
  existingObstacles: readonly Obstacle3D[];
  pose: { x: number; z: number };
  foods: readonly FoodSource3D[];
  waterBowls: readonly WaterBowl3D[];
}): FallingObject3D[] {
  const { seed, existingObstacles, pose, foods, waterBowls } = params;
  let s = (Math.floor(seed) * 1664525 + 1013904223) >>> 0;
  const nextRand = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  // Elegir zona de caída libre de comida, agua y del propio escarabajo
  let cx = 0;
  let cz = 0;
  for (let attempt = 0; attempt < 40; attempt++) {
    const tx = Number((-3.35 + nextRand() * 6.7).toFixed(2));
    const tz = Number((-3.25 + nextRand() * 6.4).toFixed(2));
    if (Math.hypot(tx - pose.x, tz - pose.z) < 1.35) continue;
    if (foods.some((f) => f.active && Math.hypot(tx - f.x, tz - f.z) < 1.35)) continue;
    if (waterBowls.some((w) => w.active && Math.hypot(tx - w.x, tz - w.z) < 1.25)) continue;
    const crowding = existingObstacles.some(
      (o) => !o.id.startsWith('drop_') && Math.hypot(tx - o.x, tz - o.z) < 1.25
    );
    if (crowding && attempt < 28) continue;
    cx = tx;
    cz = tz;
    break;
  }

  const palette = [
    { color: '#1E3A5F', accent: '#38BDF8' },
    { color: '#312E81', accent: '#A78BFA' },
    { color: '#0F4C5C', accent: '#22D3EE' },
    { color: '#1F2937', accent: '#34D399' },
    { color: '#3F2E21', accent: '#F59E0B' },
  ];
  const palA = palette[Math.floor(nextRand() * palette.length)];
  const palB = palette[(Math.floor(nextRand() * palette.length) + 1) % palette.length];
  const rotate90 = nextRand() >= 0.5;
  const batchTag = `drop_${seed}_${Math.floor(nextRand() * 9999)}`;

  const pillarH = Number((0.28 + nextRand() * 0.06).toFixed(2)); // 0,28..0,34 m (> 0,18 m altura chasis)
  const pillarThick = 0.26;
  const pillarLen = Number((0.86 + nextRand() * 0.16).toFixed(2));
  const halfSpan = Number((0.43 + nextRand() * 0.05).toFixed(2)); // Vano interior libre = 0,60..0,70 m (> 0,30 m)
  const slabThick = 0.14;
  const slabSpan = Number((halfSpan * 2 + pillarThick + 0.14).toFixed(2));
  const step1H = Number((0.14 + nextRand() * 0.03).toFixed(2)); // <= 0,18 m escalable caminando
  const step2H = Number((0.15 + nextRand() * 0.02).toFixed(2)); // <= 0,18 m escalable caminando

  const makePillar = (idx: number, sign: -1 | 1): Obstacle3D => ({
    id: `${batchTag}_pil_${idx}`,
    shape: 'box',
    x: Number((cx + (rotate90 ? 0 : sign * halfSpan)).toFixed(2)),
    z: Number((cz + (rotate90 ? sign * halfSpan : 0)).toFixed(2)),
    radius: 0.3,
    width: rotate90 ? pillarLen : pillarThick,
    depth: rotate90 ? pillarThick : pillarLen,
    height: pillarH,
    elevationY: 2.0 + idx * 0.18,
    colorHex: palA.color,
    accentHex: palA.accent,
    label: `Bloque Caído P${idx + 1} (#${seed})`,
  });

  const p1 = makePillar(0, -1);
  const p2 = makePillar(1, 1);

  const roofSlab: Obstacle3D = {
    id: `${batchTag}_losa`,
    shape: 'box',
    x: Number((cx + (nextRand() - 0.5) * 0.06).toFixed(2)),
    z: Number((cz + (nextRand() - 0.5) * 0.06).toFixed(2)),
    radius: Number((slabSpan * 0.5).toFixed(2)),
    width: rotate90 ? Number((pillarLen + 0.06).toFixed(2)) : slabSpan,
    depth: rotate90 ? slabSpan : Number((pillarLen + 0.06).toFixed(2)),
    height: slabThick,
    elevationY: 2.95,
    colorHex: '#1E293B',
    accentHex: '#A78BFA',
    label: `Losa Refugio Caída #${seed}`,
  };

  // Escalón 1 pegado al costado para permitir subir caminando sobre los objetos caídos
  const stepSign: -1 | 1 = nextRand() >= 0.5 ? 1 : -1;
  const step1: Obstacle3D = {
    id: `${batchTag}_esc1`,
    shape: 'box',
    x: Number(
      Math.max(
        -4.4,
        Math.min(4.4, cx + (rotate90 ? stepSign * (pillarLen * 0.5 + 0.38) : (nextRand() - 0.5) * 0.2))
      ).toFixed(2)
    ),
    z: Number(
      Math.max(
        -4.4,
        Math.min(4.4, cz + (rotate90 ? (nextRand() - 0.5) * 0.2 : stepSign * (pillarLen * 0.5 + 0.38)))
      ).toFixed(2)
    ),
    radius: 0.42,
    width: 0.72,
    depth: 0.66,
    height: step1H,
    elevationY: 2.35,
    colorHex: palB.color,
    accentHex: palB.accent,
    label: `Escalón Caído A #${seed}`,
  };

  // Escalón 2 (bloque bajo independiente pisable o apilado a nivel 2 = 0,29..0,32 m)
  const stackStep2OnStep1 = nextRand() >= 0.45;
  const step2: Obstacle3D = {
    id: `${batchTag}_esc2`,
    shape: stackStep2OnStep1 ? 'box' : nextRand() >= 0.5 ? 'cylinder' : 'box',
    x: Number(
      Math.max(
        -4.4,
        Math.min(
          4.4,
          stackStep2OnStep1
            ? step1.x + (nextRand() - 0.5) * 0.12
            : cx - (rotate90 ? stepSign * (pillarLen * 0.5 + 0.42) : (nextRand() - 0.5) * 0.25)
        )
      ).toFixed(2)
    ),
    z: Number(
      Math.max(
        -4.4,
        Math.min(
          4.4,
          stackStep2OnStep1
            ? step1.z + (nextRand() - 0.5) * 0.12
            : cz - (rotate90 ? (nextRand() - 0.5) * 0.25 : stepSign * (pillarLen * 0.5 + 0.42))
        )
      ).toFixed(2)
    ),
    radius: 0.34,
    width: stackStep2OnStep1 ? 0.54 : 0.68,
    depth: stackStep2OnStep1 ? 0.52 : 0.64,
    height: step2H,
    elevationY: stackStep2OnStep1 ? 2.85 : 2.55,
    colorHex: '#064E3B',
    accentHex: '#34D399',
    label: `Escalón Caído B #${seed}`,
  };

  const ordered = [p1, p2, step1, step2, roofSlab];
  const virtualSupports: Obstacle3D[] = [...existingObstacles];
  const result: FallingObject3D[] = [];

  for (let i = 0; i < ordered.length; i++) {
    const ob = ordered[i];
    const targetBaseY = computeDropSupportY(ob, virtualSupports);
    result.push({
      obstacle: ob,
      vy: 0,
      targetBaseY,
      settled: false,
    });
    // Registrar posición final asentada para que piezas superiores (losa / escalón 2) se apilen encima
    virtualSupports.push({ ...ob, elevationY: targetBaseY });
  }

  return result;
}

/**
 * Integra la caída por gravedad real (g = 9,8 m/s²) y rebote amortiguado de objetos aleatorios.
 * Devuelve true cuando todos los objetos del lote ya se asentaron en sus formas finales.
 */
export function stepFallingObjects3D(
  falling: FallingObject3D[],
  dtSec: number
): boolean {
  if (falling.length === 0) return true;
  const dt = Math.min(0.05, Math.max(0.004, dtSec));
  const gravity = 9.8;
  let allSettled = true;

  for (let i = 0; i < falling.length; i++) {
    const item = falling[i];
    if (item.settled) continue;
    allSettled = false;
    item.vy -= gravity * dt;
    const curY = item.obstacle.elevationY ?? item.targetBaseY;
    const nextY = curY + item.vy * dt;
    if (nextY <= item.targetBaseY) {
      item.obstacle.elevationY = item.targetBaseY;
      if (Math.abs(item.vy) > 1.1) {
        item.vy = -item.vy * 0.16;
      } else {
        item.vy = 0;
        item.settled = true;
      }
    } else {
      item.obstacle.elevationY = Number(nextY.toFixed(3));
    }
  }

  return allSettled;
}

