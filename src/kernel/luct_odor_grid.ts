/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * GRILLA DE NÚCLEO ÚNICO, HUELLA DE MEMORIA 36×36 Y CÁMARA DE SELLOS DUAL (COMIDA + AGUA)
 * - Sin expansión volátil de olor: la 3.ª cámara proyecta ambos núcleos simultáneos
 *   (Comida = bloque compacto oscuro; Pocillo de Agua = anillo con hueco central)
 *   sobre fondo blanco (255), detectando dirección sin depender del tamaño/distancia.
 * - Conservación estricta Δ = 0 (Lectura A): la comida solo se descuenta al absorber bloques
 *   (1 bloque = 48 u internas de 720); los sobrantes tras saciarse en 108 permanecen en sitio
 *   y solo reaparece otra comida en otro cuadrante al consumir el último bloque (0/15).
 */

import {
  BEETLE_MAX_STEP_UP_M,
  EYE_TEX_HEIGHT,
  EYE_TEX_WIDTH,
  FoodSource3D,
  Obstacle3D,
  ROOM_HALF_SIZE,
  WaterBowl3D,
} from './luct_3d_dotfly_world';
import { DUAL_CELDAS_BASE, DUAL_COLS, DUAL_FILAS } from './luct_dual_grid_bridge';
import { resetFoodGep5x3 } from './luct_food_gep_sync';

export const ODOR_GRID_SIZE = 36;
export const ODOR_CELL_SIZE_M = (ROOM_HALF_SIZE * 2) / ODOR_GRID_SIZE; // 10.8 / 36 = 0.30 m
export const ODOR_GRID_CELLS = ODOR_GRID_SIZE * ODOR_GRID_SIZE; // 1296
export const ODOR_MAX_CONC = 63;

export const FOOD_INITIAL_INTERNAL_ENERGY = 720;
export const FOOD_EMIT_STEP = 6;
export const FOOD_EMIT_INTERVAL_SEC = 0.5;
export const FOOD_DIFFUSE_INTERVAL_SEC = 0.05;
export const FOOD_DECAY_INTERVAL_SEC = 2.5;
export const FOOD_VOLATILE_GAIN = 960;
export const ODOR_VOLATILE_MAX = 32767;
export const ODOR_CONC_DIVISOR = 64;

export const MADRIGUERA_SUBCELL_DIM = 6; // 6 × 6 = 36 sub-cuadros por celda del Núcleo
export const MADRIGUERA_SUBCELL_MAX = MADRIGUERA_SUBCELL_DIM * MADRIGUERA_SUBCELL_DIM; // 36
export const MADRIGUERA_FOCO_FAR_MAX_SQUARES = 5; // <= 5 sub-cuadros: lejos u ocluido -> VUELO
export const MADRIGUERA_FOCO_NEAR_LAND_SQUARES = 14; // >= 14 sub-cuadros: cerca -> aterrizaje

export type SealDetectedKind = 'NINGUNA' | 'COMIDA' | 'AGUA' | 'AMBAS';

export interface PerceptionFocusReading {
  detected: boolean;
  /** Índice de la celda 5×3 principal detectada (0..14), o -1 si no hay señal */
  primaryCellIdx: number;
  primaryRow: number;
  primaryCol: number;
  /** Subdivisión 6×6 (36 sub-cuadros) únicamente de la celda principal detectada */
  subGrid6x6: number[];
  /** Cantidad de sub-cuadros activos dentro de la celda subdividida (0..36) */
  primarySubSquares: number;
  /** Total de sub-cuadros activos de Madriguera en la cámara 30×18 */
  totalSubSquares: number;
  /** Dimensión de la sub-grilla (6 -> 6×6 = 36) */
  subDim: number;
  /** True si el conteo indica distancia lejana u oclusión parcial (<= 5 sub-cuadros) */
  suggestsFlightShortcut: boolean;
  /** True si el conteo indica cercanía suficiente para descender (>= 14 sub-cuadros) */
  suggestsLandingApproach: boolean;
}

export interface OdorGridState {
  grid: Int32Array;
  scratch: Int32Array;
  blocked: Uint8Array;
  huellaComida: Uint8Array; // Bits de huella de comida por celda 36×36 (0..15)
  huellaAgua: Uint8Array; // Bits de huella de pocillo de agua por celda 36×36 (0..15)
  comidaFootprintBits: number; // Última cantidad de bits detectada en memoria de comida
  aguaFootprintBits: number; // Última cantidad de bits detectada en memoria de agua
  diffuseAccumSec: number;
  decayAccumSec: number;
  cycleCount: number;
  maxActiveConc: number;
  activeCellsCount: number;
  respawnCursor: number;
  respawnCount: number;
}

export interface OdorCaloricExtraction {
  cellDarkness5x3: number[]; // 15 celdas (0 = blanco, 235 = núcleo más oscuro)
  grayBuffer30x18: Uint8Array; // 30×18 B/N para renderizar la 3.ª cámara
  comidaMask5x3: number[]; // 15 bits (1 donde la 3.ª cámara ve núcleo compacto de comida)
  aguaMask5x3: number[]; // 15 bits (1 donde la 3.ª cámara ve anillo de agua)
  madrigueraMask5x3: number[]; // 15 bits (Canal 3 del Núcleo: Madriguera violeta)
  detectedSealType: SealDetectedKind;
  leftDarkness: number;
  centerDarkness: number;
  rightDarkness: number;
  comidaLeftDarkness: number;
  comidaCenterDarkness: number;
  comidaRightDarkness: number;
  aguaLeftDarkness: number;
  aguaCenterDarkness: number;
  aguaRightDarkness: number;
  madrigueraLeftDarkness: number;
  madrigueraCenterDarkness: number;
  madrigueraRightDarkness: number;
  frontDarkness: number;
  backDarkness: number;
  peakDarkness: number;
  comidaBitsCount: number;
  aguaBitsCount: number;
  madrigueraBitsCount: number;
  madrigueraSteerBias: number; // -1..+1 (+ izquierda, - derecha)
  perceptionFocus: PerceptionFocusReading;
  activeTargetSteered: 'NINGUNO' | 'COMIDA' | 'AGUA' | 'MADRIGUERA';
  targetSteerBias: number; // -1..+1 (+ izquierda, - derecha)
  olfIzqBits: number;
  olfDerBits: number;
  /** Oscuridad del objetivo activo en fila superior u=0 (arriba del horizonte) */
  targetRowTopDarkness: number;
  /** Oscuridad del objetivo activo en fila media u=1 (horizonte) */
  targetRowMidDarkness: number;
  /** Oscuridad del objetivo activo en fila inferior u=2 (abajo del horizonte) */
  targetRowBotDarkness: number;
  /** Centroide vertical fino del objetivo activo (-1 abajo .. +1 arriba) */
  targetVerticalBias: number;
  /** True si el núcleo biológico necesitado está claramente en altura (u=0 -> obliga a subir la mirada) */
  targetElevatedAbove: boolean;
  /** True si el núcleo biológico necesitado está por debajo del horizonte (u=2 -> descenso/aterrizaje) */
  targetBelowHorizon: boolean;
}

export function worldToOdorCell(x: number, z: number): { col: number; row: number; idx: number } {
  const half = ROOM_HALF_SIZE;
  const col = Math.max(
    0,
    Math.min(ODOR_GRID_SIZE - 1, Math.floor(((x + half) / (half * 2)) * ODOR_GRID_SIZE))
  );
  const row = Math.max(
    0,
    Math.min(ODOR_GRID_SIZE - 1, Math.floor(((z + half) / (half * 2)) * ODOR_GRID_SIZE))
  );
  return { col, row, idx: row * ODOR_GRID_SIZE + col };
}

export function odorCellToWorld(col: number, row: number): { x: number; z: number } {
  const half = ROOM_HALF_SIZE;
  return {
    x: -half + (col + 0.5) * ODOR_CELL_SIZE_M,
    z: -half + (row + 0.5) * ODOR_CELL_SIZE_M,
  };
}

export function rebuildOdorObstacleMask(
  blocked: Uint8Array,
  obstacles: readonly Obstacle3D[]
): void {
  blocked.fill(0);
  const pad = 0.04;
  for (let r = 0; r < ODOR_GRID_SIZE; r++) {
    for (let c = 0; c < ODOR_GRID_SIZE; c++) {
      const { x, z } = odorCellToWorld(c, r);
      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        if ((obs.elevationY ?? 0) >= BEETLE_MAX_STEP_UP_M + 0.06) continue;
        if (obs.height <= BEETLE_MAX_STEP_UP_M) continue;
        if (obs.shape === 'triangular_cave') {
          const outerHalfW = obs.width / 2;
          const innerHalfW = outerHalfW * 0.59;
          const relX = Math.abs(x - obs.x);
          if (
            relX >= innerHalfW - pad &&
            relX <= outerHalfW + pad &&
            Math.abs(z - obs.z) <= obs.depth / 2 + pad
          ) {
            blocked[r * ODOR_GRID_SIZE + c] = 1;
            break;
          }
        } else if (obs.shape === 'box') {
          if (
            Math.abs(x - obs.x) <= obs.width / 2 + pad &&
            Math.abs(z - obs.z) <= obs.depth / 2 + pad
          ) {
            blocked[r * ODOR_GRID_SIZE + c] = 1;
            break;
          }
        } else {
          if (Math.hypot(x - obs.x, z - obs.z) <= obs.radius + pad) {
            blocked[r * ODOR_GRID_SIZE + c] = 1;
            break;
          }
        }
      }
    }
  }
}

export function createOdorGridState(obstacles: readonly Obstacle3D[]): OdorGridState {
  const blocked = new Uint8Array(ODOR_GRID_CELLS);
  rebuildOdorObstacleMask(blocked, obstacles);
  return {
    grid: new Int32Array(ODOR_GRID_CELLS),
    scratch: new Int32Array(ODOR_GRID_CELLS),
    blocked,
    huellaComida: new Uint8Array(ODOR_GRID_CELLS),
    huellaAgua: new Uint8Array(ODOR_GRID_CELLS),
    comidaFootprintBits: 0,
    aguaFootprintBits: 0,
    diffuseAccumSec: 0,
    decayAccumSec: 0,
    cycleCount: 0,
    maxActiveConc: 0,
    activeCellsCount: 0,
    respawnCursor: 0,
    respawnCount: 0,
  };
}

export function resetOdorGridState(
  state: OdorGridState,
  obstacles: readonly Obstacle3D[]
): void {
  state.grid.fill(0);
  state.scratch.fill(0);
  state.huellaComida.fill(0);
  state.huellaAgua.fill(0);
  state.comidaFootprintBits = 0;
  state.aguaFootprintBits = 0;
  rebuildOdorObstacleMask(state.blocked, obstacles);
  state.diffuseAccumSec = 0;
  state.decayAccumSec = 0;
  state.cycleCount = 0;
  state.maxActiveConc = 0;
  state.activeCellsCount = 0;
  state.respawnCursor = 0;
  state.respawnCount = 0;
}

/**
 * Registra en la memoria 36×36 la huella de bits asociada al núcleo detectado/contactado.
 */
export function recordResourceFootprint(
  state: OdorGridState,
  wx: number,
  wz: number,
  kind: 'COMIDA' | 'AGUA',
  bitCount: number
): void {
  const cell = worldToOdorCell(wx, wz);
  const clampedBits = Math.max(0, Math.min(15, Math.round(bitCount)));
  if (kind === 'COMIDA') {
    state.huellaComida[cell.idx] = clampedBits;
    state.comidaFootprintBits = clampedBits;
  } else {
    state.huellaAgua[cell.idx] = clampedBits;
    state.aguaFootprintBits = clampedBits;
  }
}

function getWorldQuadrantSector(x: number, z: number): 0 | 1 | 2 | 3 {
  if (x < 0 && z < 0) return 0; // Noroeste
  if (x >= 0 && z < 0) return 1; // Noreste
  if (x >= 0 && z >= 0) return 2; // Sureste
  return 3; // Suroeste
}

function positionOverlapsObstacle(
  wx: number,
  wz: number,
  obstacles?: readonly Obstacle3D[] | null,
  pad = 0.46
): boolean {
  if (!obstacles) return false;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if ((obs.elevationY ?? 0) >= BEETLE_MAX_STEP_UP_M + 0.06) continue;
    if (obs.shape === 'triangular_cave') {
      const outerHalfW = obs.width / 2;
      const innerHalfW = outerHalfW * 0.59;
      const relX = Math.abs(wx - obs.x);
      if (
        relX >= innerHalfW - pad * 0.5 &&
        relX <= outerHalfW + pad &&
        Math.abs(wz - obs.z) <= obs.depth / 2 + pad
      ) {
        return true;
      }
    } else if (obs.shape === 'box') {
      if (
        Math.abs(wx - obs.x) <= obs.width / 2 + pad &&
        Math.abs(wz - obs.z) <= obs.depth / 2 + pad
      ) {
        return true;
      }
    } else if (Math.hypot(wx - obs.x, wz - obs.z) <= obs.radius + pad) {
      return true;
    }
  }
  return false;
}

function pickNextOpenFoodPosition(
  state: OdorGridState,
  foods: readonly FoodSource3D[],
  selfIdx: number,
  beetlePos?: { x: number; z: number } | null,
  obstacles?: readonly Obstacle3D[] | null,
  waterBowls?: readonly WaterBowl3D[] | null
): { x: number; z: number } {
  const prevFood = foods[selfIdx];
  const prevX = prevFood?.x ?? 0;
  const prevZ = prevFood?.z ?? 0;
  const prevSector = getWorldQuadrantSector(prevX, prevZ);

  const marginCols = 4;
  const span = ODOR_GRID_SIZE - marginCols * 2;
  const halfGrid = ODOR_GRID_SIZE / 2;

  const sectorOrder: Array<0 | 1 | 2 | 3> = [
    ((prevSector + 1 + (state.respawnCount % 3)) % 4) as 0 | 1 | 2 | 3,
    ((prevSector + 2) % 4) as 0 | 1 | 2 | 3,
    ((prevSector + 3) % 4) as 0 | 1 | 2 | 3,
    prevSector,
  ];

  const isCellValid = (col: number, row: number): { x: number; z: number } | null => {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (state.blocked[(row + dr) * ODOR_GRID_SIZE + (col + dc)]) {
          return null;
        }
      }
    }
    const pos = odorCellToWorld(col, row);
    if (positionOverlapsObstacle(pos.x, pos.z, obstacles)) return null;
    const tooCloseOtherFood = foods.some(
      (f, idx) => idx !== selfIdx && f.active && Math.hypot(f.x - pos.x, f.z - pos.z) < 1.8
    );
    if (tooCloseOtherFood) return null;
    const tooCloseWater = waterBowls?.some(
      (w) => w.active && Math.hypot(w.x - pos.x, w.z - pos.z) < 1.6
    );
    if (tooCloseWater) return null;
    return pos;
  };

  for (let pass = 0; pass < 2; pass++) {
    const minDistPrev = pass === 0 ? 3.2 : 1.6;
    const minDistBeetle = pass === 0 ? 2.2 : 1.0;

    for (let sIdx = 0; sIdx < (pass === 0 ? 3 : 4); sIdx++) {
      const targetSector = sectorOrder[sIdx];
      for (let attempt = 0; attempt < 48; attempt++) {
        state.respawnCursor = (state.respawnCursor + 37) % (span * span);
        const rawCol = marginCols + (state.respawnCursor % span);
        const rawRow = marginCols + Math.floor(state.respawnCursor / span);
        const colInHalf = rawCol % (halfGrid - marginCols);
        const rowInHalf = rawRow % (halfGrid - marginCols);

        const col =
          targetSector === 1 || targetSector === 2
            ? halfGrid + 2 + colInHalf
            : marginCols + colInHalf;
        const row =
          targetSector === 2 || targetSector === 3
            ? halfGrid + 2 + rowInHalf
            : marginCols + rowInHalf;

        if (col < marginCols || col >= ODOR_GRID_SIZE - marginCols) continue;
        if (row < marginCols || row >= ODOR_GRID_SIZE - marginCols) continue;

        const pos = isCellValid(col, row);
        if (!pos) continue;
        if (Math.hypot(pos.x - prevX, pos.z - prevZ) < minDistPrev) continue;
        if (beetlePos && Math.hypot(pos.x - beetlePos.x, pos.z - beetlePos.z) < minDistBeetle) {
          continue;
        }
        return pos;
      }
    }
  }

  // Respaldo determinista sobre toda la grilla libre (nunca devolver una celda sobre obstáculo)
  for (let r = marginCols; r < ODOR_GRID_SIZE - marginCols; r++) {
    for (let c = marginCols; c < ODOR_GRID_SIZE - marginCols; c++) {
      const pos = isCellValid(c, r);
      if (pos) return pos;
    }
  }

  return { x: Number((-prevX).toFixed(2)) || 1.8, z: Number((-prevZ).toFixed(2)) || -1.8 };
}

/**
 * Actualiza fuentes de comida sin expansión volátil ni desgaste pasivo:
 * - Solo se descuenta energía por bits absorbidos (Lectura A).
 * - Solo al llegar a 0/15 bits desaparece 1,8 s y reaparece en otro cuadrante.
 * - Mantiene en state.grid los núcleos puntuales (sin pluma expandida) para minimapa/huella.
 */
export function stepOdorGridAndFoods(
  state: OdorGridState,
  foods: FoodSource3D[],
  dtSec: number,
  beetlePos?: { x: number; z: number } | null,
  obstacles?: readonly Obstacle3D[] | null,
  waterBowls?: readonly WaterBowl3D[] | null
): void {
  const dt = Math.min(0.1, Math.max(0.0, dtSec));

  state.grid.fill(0);
  let activeCnt = 0;
  let maxConc = 0;

  for (let i = 0; i < foods.length; i++) {
    const f = foods[i];
    if (!f.active) {
      f.respawnSec = Math.max(0, f.respawnSec - dt);
      if (f.respawnSec <= 0) {
        const nextPos = pickNextOpenFoodPosition(
          state,
          foods,
          i,
          beetlePos,
          obstacles,
          waterBowls
        );
        state.respawnCount += 1;
        f.x = nextPos.x;
        f.y = 0;
        f.z = nextPos.z;
        f.internalEnergy = f.maxEnergy;
        f.emitAccumSec = 0;
        f.ageSec = 0;
        f.active = true;
        resetFoodGep5x3(f.gep);
      }
      continue;
    }

    // Si la comida está en suelo (y <= 0.18) y un bloque manual quedó encima, liberarla;
    // si está intencionalmente sobre una plataforma aérea (y > 0.18), mantenerla en su plataforma.
    if ((f.y ?? 0) <= 0.18 && obstacles && positionOverlapsObstacle(f.x, f.z, obstacles, 0.36)) {
      const safePos = pickNextOpenFoodPosition(
        state,
        foods,
        i,
        beetlePos,
        obstacles,
        waterBowls
      );
      f.x = safePos.x;
      f.z = safePos.z;
    }

    // Lectura A estricta: la energía interna refleja exactamente los bits activos restantes (48 u/bit)
    const energyPerBit = Math.floor(f.maxEnergy / Math.max(1, f.gep.initialBits));
    f.internalEnergy = f.gep.activeBits * energyPerBit;

    if (f.gep.activeBits <= 0) {
      f.active = false;
      f.internalEnergy = 0;
      f.respawnSec = 1.8;
      continue;
    }

    f.ageSec += dt;
    const cell = worldToOdorCell(f.x, f.z);
    if (!state.blocked[cell.idx]) {
      const val = Math.min(ODOR_VOLATILE_MAX, f.gep.activeBits * 260);
      state.grid[cell.idx] = val;
      const conc = Math.max(1, Math.min(ODOR_MAX_CONC, Math.floor(val / ODOR_CONC_DIVISOR)));
      activeCnt += 1;
      if (conc > maxConc) maxConc = conc;
      state.huellaComida[cell.idx] = f.gep.activeBits;
      state.comidaFootprintBits = f.gep.activeBits;
    }
  }

  if (waterBowls) {
    for (let w = 0; w < waterBowls.length; w++) {
      const bowl = waterBowls[w];
      if (!bowl.active) continue;
      const wCell = worldToOdorCell(bowl.x, bowl.z);
      state.huellaAgua[wCell.idx] = 8; // Sello anillo 8 bits
      state.aguaFootprintBits = 8;
    }
  }

  state.activeCellsCount = activeCnt;
  state.maxActiveConc = maxConc;
}

export function concentrationToAchromaticLbn(conc0to63: number): number {
  const c = Math.max(0, Math.min(ODOR_MAX_CONC, Math.round(conc0to63)));
  if (c === 0) return 255;
  return 238 - Math.round((c / ODOR_MAX_CONC) * 203);
}

export function paintOdorFloorRgbaTexture(
  state: OdorGridState,
  rgbaOut: Uint8Array
): void {
  for (let i = 0; i < ODOR_GRID_CELLS; i++) {
    const foodBits = state.huellaComida[i] ?? 0;
    const waterBits = state.huellaAgua[i] ?? 0;
    const p = i * 4;
    if (foodBits > 0) {
      const lum = Math.max(35, 225 - foodBits * 12);
      rgbaOut[p] = lum;
      rgbaOut[p + 1] = lum;
      rgbaOut[p + 2] = lum;
      rgbaOut[p + 3] = 255;
    } else if (waterBits > 0) {
      rgbaOut[p] = 104;
      rgbaOut[p + 1] = 104;
      rgbaOut[p + 2] = 104;
      rgbaOut[p + 3] = 255;
    } else {
      rgbaOut[p] = 255;
      rgbaOut[p + 1] = 255;
      rgbaOut[p + 2] = 255;
      rgbaOut[p + 3] = 255;
    }
  }
}

/**
 * Extrae ambos núcleos simultáneos (Comida = punto compacto oscuro <= 58; Pocillo Agua = anillo 59..175)
 * desde el buffer RGBA (30×18 px) de la 3.ª cámara sin expansión de olor.
 * La cámara siempre reporta ambos sellos 5×3; el Cerebro Mayor arbitra según hambre_gate y sed_gate.
 */
export function extractOdorCaloric5x3FromRgbaBuffer(
  rgbaBottomUp: Uint8Array,
  hungerGate: 0 | 1,
  evasionSign: 1 | -1,
  sedGate: 0 | 1 = 0,
  estomagoMasa = 42,
  aguaMasa = 60
): OdorCaloricExtraction {
  const grayBuffer30x18 = new Uint8Array(EYE_TEX_WIDTH * EYE_TEX_HEIGHT);
  const madrigueraPx30x18 = new Uint8Array(EYE_TEX_WIDTH * EYE_TEX_HEIGHT);
  const cellDarkness5x3 = new Array<number>(DUAL_CELDAS_BASE).fill(0);
  const comidaMask5x3 = new Array<number>(DUAL_CELDAS_BASE).fill(0);
  const aguaMask5x3 = new Array<number>(DUAL_CELDAS_BASE).fill(0);
  const madrigueraMask5x3 = new Array<number>(DUAL_CELDAS_BASE).fill(0);

  const cellW = EYE_TEX_WIDTH / DUAL_COLS; // 6 px
  const cellH = EYE_TEX_HEIGHT / DUAL_FILAS; // 6 px

  for (let topY = 0; topY < EYE_TEX_HEIGHT; topY++) {
    const glY = EYE_TEX_HEIGHT - 1 - topY;
    for (let x = 0; x < EYE_TEX_WIDTH; x++) {
      const srcIdx = (glY * EYE_TEX_WIDTH + x) * 4;
      const r = rgbaBottomUp[srcIdx] ?? 255;
      const g = rgbaBottomUp[srcIdx + 1] ?? 255;
      const b = rgbaBottomUp[srcIdx + 2] ?? 255;
      // Canal 3 del Núcleo (Madriguera): firma cromática violeta/magenta (ortogonal a grises de Comida y Agua)
      const isMadrigueraPx = r >= 135 && b >= 135 && r - g >= 55 && b - g >= 55;
      if (isMadrigueraPx) {
        madrigueraPx30x18[topY * EYE_TEX_WIDTH + x] = 1;
        grayBuffer30x18[topY * EYE_TEX_WIDTH + x] = 255;
      } else {
        grayBuffer30x18[topY * EYE_TEX_WIDTH + x] = Math.round((r + g + b) / 3);
      }
    }
  }

  let comidaLeftDarkness = 0;
  let comidaCenterDarkness = 0;
  let comidaRightDarkness = 0;
  let comidaTopDarkness = 0;
  let comidaMidDarkness = 0;
  let comidaBotDarkness = 0;
  let aguaLeftDarkness = 0;
  let aguaCenterDarkness = 0;
  let aguaRightDarkness = 0;
  let aguaTopDarkness = 0;
  let aguaMidDarkness = 0;
  let aguaBotDarkness = 0;
  let madrigueraLeftDarkness = 0;
  let madrigueraCenterDarkness = 0;
  let madrigueraRightDarkness = 0;
  let madrigueraTopDarkness = 0;
  let madrigueraMidDarkness = 0;
  let madrigueraBotDarkness = 0;
  let comidaPxMoment = 0;
  let comidaPyMoment = 0;
  let comidaPxSum = 0;
  let aguaPxMoment = 0;
  let aguaPyMoment = 0;
  let aguaPxSum = 0;
  let madrigueraPxMoment = 0;
  let madrigueraPyMoment = 0;
  let madrigueraPxSum = 0;
  let frontDarkness = 0;
  let backDarkness = 0;
  let peakDarkness = 0;
  let comidaBitsCount = 0;
  let aguaBitsCount = 0;
  let madrigueraBitsCount = 0;

  let primaryMadCellIdx = -1;
  let primaryMadRow = -1;
  let primaryMadCol = -1;
  let primaryMadSquares = 0;
  let totalMadSquares = 0;

  for (let u = 0; u < DUAL_FILAS; u++) {
    for (let v = 0; v < DUAL_COLS; v++) {
      let comidaScore = 0;
      let aguaScore = 0;
      let madCellSquares = 0;
      let maxCellDark = 0;

      for (let dy = 0; dy < cellH; dy++) {
        const topY = u * cellH + dy;
        const yMomentWeight = (8.5 - topY) / 8.5; // +1 arriba (u=0), -1 abajo (u=2)
        for (let dx = 0; dx < cellW; dx++) {
          const x = v * cellW + dx;
          const pxIdx = topY * EYE_TEX_WIDTH + x;
          const xMomentWeight = (14.5 - x) / 14.5; // +1 izq, -1 der

          if (madrigueraPx30x18[pxIdx] === 1) {
            madCellSquares += 1;
            totalMadSquares += 1;
            const madW = 200;
            madrigueraPxMoment += madW * xMomentWeight;
            madrigueraPyMoment += madW * yMomentWeight;
            madrigueraPxSum += madW;
            continue;
          }

          const lum = grayBuffer30x18[pxIdx];
          const dark = Math.max(0, 255 - lum);
          if (dark > maxCellDark) maxCellDark = dark;

          // Núcleo Comida: oscuro profundo (lum <= 58, dark >= 197)
          if (lum <= 58) {
            comidaScore += dark;
            comidaPxMoment += dark * xMomentWeight;
            comidaPyMoment += dark * yMomentWeight;
            comidaPxSum += dark;
          } else if (lum <= 175) {
            // Núcleo Pocillo de Agua: gris anillo medio-oscuro (59..175)
            aguaScore += dark;
            aguaPxMoment += dark * xMomentWeight;
            aguaPyMoment += dark * yMomentWeight;
            aguaPxSum += dark;
          }
        }
      }

      const cellIdx = u * DUAL_COLS + v;
      cellDarkness5x3[cellIdx] = maxCellDark;
      if (maxCellDark > peakDarkness) peakDarkness = maxCellDark;

      const lateralWeight = v === 0 || v === 4 ? 1.3 : 1.0;

      if (comidaScore > 0) {
        comidaMask5x3[cellIdx] = 1;
        comidaBitsCount += 1;
        if (v <= 1) comidaLeftDarkness += Math.round(comidaScore * lateralWeight);
        else if (v === 2) comidaCenterDarkness += comidaScore;
        else comidaRightDarkness += Math.round(comidaScore * lateralWeight);
        if (u === 0) comidaTopDarkness += comidaScore;
        else if (u === 1) comidaMidDarkness += comidaScore;
        else comidaBotDarkness += comidaScore;
      }

      // Evitar que 1 px de borde suavizado alrededor de comida negra dispare agua falsa en la misma celda
      if (aguaScore > 0 && (comidaScore === 0 || aguaScore >= 240)) {
        aguaMask5x3[cellIdx] = 1;
        aguaBitsCount += 1;
        if (v <= 1) aguaLeftDarkness += Math.round(aguaScore * lateralWeight);
        else if (v === 2) aguaCenterDarkness += aguaScore;
        else aguaRightDarkness += Math.round(aguaScore * lateralWeight);
        if (u === 0) aguaTopDarkness += aguaScore;
        else if (u === 1) aguaMidDarkness += aguaScore;
        else aguaBotDarkness += aguaScore;
      }

      if (madCellSquares > 0) {
        madrigueraMask5x3[cellIdx] = 1;
        madrigueraBitsCount += 1;
        const madScore = madCellSquares * 200;
        if (v <= 1) madrigueraLeftDarkness += Math.round(madScore * lateralWeight);
        else if (v === 2) madrigueraCenterDarkness += madScore;
        else madrigueraRightDarkness += Math.round(madScore * lateralWeight);
        if (u === 0) madrigueraTopDarkness += madScore;
        else if (u === 1) madrigueraMidDarkness += madScore;
        else madrigueraBotDarkness += madScore;

        if (madCellSquares > primaryMadSquares) {
          primaryMadSquares = madCellSquares;
          primaryMadCellIdx = cellIdx;
          primaryMadRow = u;
          primaryMadCol = v;
        }
      }

      if (u === 0) frontDarkness += maxCellDark;
      else if (u === 2) backDarkness += maxCellDark;
    }
  }

  // Foco de Percepción: subdividir SOLO la celda 5×3 principal donde se detectó Madriguera en 6×6 = 36 sub-cuadros
  const subGrid6x6 = new Array<number>(MADRIGUERA_SUBCELL_MAX).fill(0);
  if (primaryMadCellIdx >= 0 && primaryMadRow >= 0 && primaryMadCol >= 0) {
    for (let dy = 0; dy < MADRIGUERA_SUBCELL_DIM; dy++) {
      const topY = primaryMadRow * cellH + dy;
      for (let dx = 0; dx < MADRIGUERA_SUBCELL_DIM; dx++) {
        const x = primaryMadCol * cellW + dx;
        subGrid6x6[dy * MADRIGUERA_SUBCELL_DIM + dx] = madrigueraPx30x18[topY * EYE_TEX_WIDTH + x];
      }
    }
  }

  const effectiveMadSquares = Math.max(primaryMadSquares, totalMadSquares);
  const perceptionFocus: PerceptionFocusReading = {
    detected: primaryMadCellIdx >= 0 && totalMadSquares > 0,
    primaryCellIdx: primaryMadCellIdx,
    primaryRow: primaryMadRow,
    primaryCol: primaryMadCol,
    subGrid6x6,
    primarySubSquares: primaryMadSquares,
    totalSubSquares: totalMadSquares,
    subDim: MADRIGUERA_SUBCELL_DIM,
    suggestsFlightShortcut:
      primaryMadCellIdx >= 0 &&
      totalMadSquares > 0 &&
      effectiveMadSquares <= MADRIGUERA_FOCO_FAR_MAX_SQUARES,
    suggestsLandingApproach:
      primaryMadCellIdx >= 0 && effectiveMadSquares >= MADRIGUERA_FOCO_NEAR_LAND_SQUARES,
  };

  const sawComida = comidaBitsCount > 0;
  const sawAgua = aguaBitsCount > 0;
  const sawMadriguera = madrigueraBitsCount > 0;
  const detectedSealType: SealDetectedKind =
    sawComida && sawAgua ? 'AMBAS' : sawComida ? 'COMIDA' : sawAgua ? 'AGUA' : 'NINGUNA';

  const leftDarkness = comidaLeftDarkness + aguaLeftDarkness;
  const centerDarkness = comidaCenterDarkness + aguaCenterDarkness;
  const rightDarkness = comidaRightDarkness + aguaRightDarkness;

  const madTotalLat = madrigueraLeftDarkness + madrigueraCenterDarkness + madrigueraRightDarkness;
  const madFineBias = madrigueraPxSum > 0 ? madrigueraPxMoment / madrigueraPxSum : 0;
  const madRelDiff = madTotalLat > 0 ? (madrigueraLeftDarkness - madrigueraRightDarkness) / madTotalLat : 0;
  const madrigueraSteerBias = sawMadriguera
    ? Math.max(-1, Math.min(1, Math.abs(madFineBias) >= 0.015 ? madFineBias * 1.45 : madRelDiff * 1.45))
    : 0;

  // Arbitraje en el Cerebro Mayor según compuertas activas (hambre_gate, sed_gate y retorno a Madriguera)
  let activeTargetSteered: 'NINGUNO' | 'COMIDA' | 'AGUA' | 'MADRIGUERA' = 'NINGUNO';
  if (hungerGate === 1 && sedGate === 1) {
    if (sawComida && sawAgua) {
      activeTargetSteered = estomagoMasa <= aguaMasa ? 'COMIDA' : 'AGUA';
    } else if (sawComida) {
      activeTargetSteered = 'COMIDA';
    } else if (sawAgua) {
      activeTargetSteered = 'AGUA';
    }
  } else if (hungerGate === 1 && sawComida) {
    activeTargetSteered = 'COMIDA';
  } else if (sedGate === 1 && sawAgua) {
    activeTargetSteered = 'AGUA';
  } else if (hungerGate === 0 && sedGate === 0 && sawMadriguera) {
    activeTargetSteered = 'MADRIGUERA';
  }

  let olfIzqBits = 0;
  let olfDerBits = 0;
  let targetSteerBias = 0;
  let targetRowTopDarkness = 0;
  let targetRowMidDarkness = 0;
  let targetRowBotDarkness = 0;
  let targetVerticalBias = 0;

  if (activeTargetSteered !== 'NINGUNO') {
    const tL =
      activeTargetSteered === 'COMIDA'
        ? comidaLeftDarkness
        : activeTargetSteered === 'AGUA'
          ? aguaLeftDarkness
          : madrigueraLeftDarkness;
    const tC =
      activeTargetSteered === 'COMIDA'
        ? comidaCenterDarkness
        : activeTargetSteered === 'AGUA'
          ? aguaCenterDarkness
          : madrigueraCenterDarkness;
    const tR =
      activeTargetSteered === 'COMIDA'
        ? comidaRightDarkness
        : activeTargetSteered === 'AGUA'
          ? aguaRightDarkness
          : madrigueraRightDarkness;
    targetRowTopDarkness =
      activeTargetSteered === 'COMIDA'
        ? comidaTopDarkness
        : activeTargetSteered === 'AGUA'
          ? aguaTopDarkness
          : madrigueraTopDarkness;
    targetRowMidDarkness =
      activeTargetSteered === 'COMIDA'
        ? comidaMidDarkness
        : activeTargetSteered === 'AGUA'
          ? aguaMidDarkness
          : madrigueraMidDarkness;
    targetRowBotDarkness =
      activeTargetSteered === 'COMIDA'
        ? comidaBotDarkness
        : activeTargetSteered === 'AGUA'
          ? aguaBotDarkness
          : madrigueraBotDarkness;

    const totalLateral = tL + tR + tC;
    let relDiff = totalLateral > 0 ? (tL - tR) / totalLateral : 0;

    // Si la mancha cae dentro de la columna central v=2 a gran distancia, usar centroide fino 30×18 px
    const pxSum =
      activeTargetSteered === 'COMIDA'
        ? comidaPxSum
        : activeTargetSteered === 'AGUA'
          ? aguaPxSum
          : madrigueraPxSum;
    const pxMoment =
      activeTargetSteered === 'COMIDA'
        ? comidaPxMoment
        : activeTargetSteered === 'AGUA'
          ? aguaPxMoment
          : madrigueraPxMoment;
    const pyMoment =
      activeTargetSteered === 'COMIDA'
        ? comidaPyMoment
        : activeTargetSteered === 'AGUA'
          ? aguaPyMoment
          : madrigueraPyMoment;
    const fineBias = pxSum > 0 ? pxMoment / pxSum : 0;
    targetVerticalBias = pxSum > 0 ? Math.max(-1, Math.min(1, pyMoment / pxSum)) : 0;

    if (Math.abs(relDiff) < 0.04 && Math.abs(fineBias) >= 0.03) {
      relDiff = fineBias * 0.72;
    }

    targetSteerBias = Math.max(
      -1,
      Math.min(1, Math.abs(fineBias) >= 0.015 ? fineBias * 1.45 : relDiff * 1.45)
    );

    if (relDiff >= 0.08) {
      olfIzqBits = Math.min(9, Math.max(5, Math.round(5 + relDiff * 4)));
    } else if (relDiff <= -0.08) {
      olfDerBits = Math.min(9, Math.max(5, Math.round(5 - relDiff * 4)));
    }
  }

  const targetElevatedAbove =
    activeTargetSteered !== 'NINGUNO' &&
    activeTargetSteered !== 'MADRIGUERA' &&
    targetRowTopDarkness > targetRowBotDarkness &&
    targetVerticalBias >= 0.22;
  const targetBelowHorizon =
    activeTargetSteered !== 'NINGUNO' &&
    targetRowBotDarkness > targetRowTopDarkness &&
    targetVerticalBias <= -0.22;

  return {
    cellDarkness5x3,
    grayBuffer30x18,
    comidaMask5x3,
    aguaMask5x3,
    madrigueraMask5x3,
    detectedSealType,
    leftDarkness,
    centerDarkness,
    rightDarkness,
    comidaLeftDarkness,
    comidaCenterDarkness,
    comidaRightDarkness,
    aguaLeftDarkness,
    aguaCenterDarkness,
    aguaRightDarkness,
    madrigueraLeftDarkness,
    madrigueraCenterDarkness,
    madrigueraRightDarkness,
    frontDarkness,
    backDarkness,
    peakDarkness,
    comidaBitsCount,
    aguaBitsCount,
    madrigueraBitsCount,
    madrigueraSteerBias,
    perceptionFocus,
    activeTargetSteered,
    targetSteerBias,
    olfIzqBits,
    olfDerBits,
    targetRowTopDarkness,
    targetRowMidDarkness,
    targetRowBotDarkness,
    targetVerticalBias,
    targetElevatedAbove,
    targetBelowHorizon,
  };
}
