/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * MEMORIA CAPACITIVA ESPEJO (LECTURA B ESPACIAL 36×36 + LECTURA A EGOCÉNTRICA)
 * - Plano del recinto 1080 cm × 1080 cm indexado en 36 × 36 = 1296 celdas
 *   (1:1 con 30 cm por celda y con la grilla de olor de 36 × 36; cuerpo = 30 cm × 18 cm).
 * - Cada celda conserva tres registros enteros en base decimal (0..63):
 *   1) muros[i]: bordes/murallas vistas o tocadas con carga y decaimiento gradual (-1/paso).
 *   2) recorrido[i]: celdas ya transitadas con carga y decaimiento gradual (-1/paso).
 *   3) sombra[i]: huecos oscuros bajo bloques apilados (refugios observados por la cabeza).
 * - Oscilación mínima 4 <-> 5 (4 + 5 = 9) en celdas libres para evitar silencio muerto.
 */

import { DUAL_CELDAS_BASE, DUAL_COLS, DUAL_FILAS } from './luct_dual_grid_bridge';
import { ROOM_HALF_SIZE } from './luct_3d_dotfly_world';

export const CAP_MAP_COLS = 36; // 1080 cm / 36 = 30 cm por celda (1:1 con olor 36×36)
export const CAP_MAP_ROWS = 36;
export const CAP_MAP_TOTAL = CAP_MAP_COLS * CAP_MAP_ROWS; // 1296
export const CAP_CELL_SIZE_M = (ROOM_HALF_SIZE * 2) / CAP_MAP_COLS; // 10.8 / 36 = 0.30 m
export const CAP_MAX_CELL_VALUE = 63; // LUCT_MAX_CARGA_CELDA

export interface CapacitiveMemoryState {
  /** Carga persistente de bordes y murallas (0..63) en plano 36×36 */
  muros: Uint8Array;
  /** Carga persistente del recorrido transitado (0..63) en plano 36×36 */
  recorrido: Uint8Array;
  /** Carga persistente de sombra de refugio (0..63) en plano 36×36 */
  sombra: Uint8Array;
  /** Espejo egocéntrico 5×3 izquierdo (0..63) desplazado en sentido opuesto al giro (Lectura A) */
  egoMemL: Uint8Array;
  /** Espejo egocéntrico 5×3 derecho (0..63) desplazado en sentido opuesto al giro (Lectura A) */
  egoMemR: Uint8Array;
  /** Último ángulo de mirada (yaw + headYaw) para desplazamiento angular Δyaw */
  prevYaw: number;
  /** Acumulador angular continuo para desplazamiento discreto de columnas */
  yawShiftAccum: number;
}

export interface CapacitiveDualStepResult {
  /** Grilla capacitiva C izquierda 5×3 (0..63, con base mínima 4↔5 en zona libre) */
  cWindowL: number[];
  /** Grilla capacitiva C derecha 5×3 (0..63, con base mínima 4↔5 en zona libre) */
  cWindowR: number[];
  /** Máscara diferencial filtrada L vs C para NODO_OJO_IZQ (amenazas nuevas o bloqueo frontal) */
  maskNoveltyL: number[];
  /** Máscara diferencial filtrada L vs C para NODO_OJO_DER (amenazas nuevas o bloqueo frontal) */
  maskNoveltyR: number[];
  /** Bits activos de novedad/amenaza hacia OJO_IZQ (0..15) */
  bitsNoveltyL: number;
  /** Bits activos de novedad/amenaza hacia OJO_DER (0..15) */
  bitsNoveltyR: number;
  /** Carga lateral capacitiva acumulada flanco izquierdo (0..63) -> proyecta a C3 */
  cargaFlancoIzq: number;
  /** Carga lateral capacitiva acumulada flanco derecho (0..63) -> proyecta a C6 */
  cargaFlancoDer: number;
  /** Carga de bordes + camino justo adelante en C (0..63) */
  cargaFrontalC: number;
  /** Intensidad discreta (0..15) para inyectar en NODO_CAP_IZQ -> C3 */
  capBitsIzq: number;
  /** Intensidad discreta (0..15) para inyectar en NODO_CAP_DER -> C6 */
  capBitsDer: number;
  /** Base oscilante mínima actual del paso (4 ó 5) */
  baseMinima45: 4 | 5;
  /** True si hay borde paralelo lateral activo sin bloqueo frontal */
  bordeLateralGuiando: boolean;
}

export function createCapacitiveMemoryState(initialYaw = 0): CapacitiveMemoryState {
  return {
    muros: new Uint8Array(CAP_MAP_TOTAL),
    recorrido: new Uint8Array(CAP_MAP_TOTAL),
    sombra: new Uint8Array(CAP_MAP_TOTAL),
    egoMemL: new Uint8Array(DUAL_CELDAS_BASE),
    egoMemR: new Uint8Array(DUAL_CELDAS_BASE),
    prevYaw: initialYaw,
    yawShiftAccum: 0,
  };
}

export function resetCapacitiveMemoryState(
  state: CapacitiveMemoryState,
  initialYaw = 0
): void {
  state.muros.fill(0);
  state.recorrido.fill(0);
  state.sombra.fill(0);
  state.egoMemL.fill(0);
  state.egoMemR.fill(0);
  state.prevYaw = initialYaw;
  state.yawShiftAccum = 0;
}

export function worldToCapCell(x: number, z: number): { col: number; row: number; idx: number } {
  const normX = (x + ROOM_HALF_SIZE) / (ROOM_HALF_SIZE * 2);
  const normZ = (z + ROOM_HALF_SIZE) / (ROOM_HALF_SIZE * 2);
  const col = Math.max(0, Math.min(CAP_MAP_COLS - 1, Math.floor(normX * CAP_MAP_COLS)));
  const row = Math.max(0, Math.min(CAP_MAP_ROWS - 1, Math.floor(normZ * CAP_MAP_ROWS)));
  return { col, row, idx: row * CAP_MAP_COLS + col };
}

function wrapDeltaAngle(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function shiftGrid5x3Mirror(grid: Uint8Array, shiftCols: number): void {
  if (shiftCols === 0) return;
  const copy = new Uint8Array(grid);
  grid.fill(0);
  for (let u = 0; u < DUAL_FILAS; u++) {
    for (let v = 0; v < DUAL_COLS; v++) {
      const dstCol = v + shiftCols;
      if (dstCol >= 0 && dstCol < DUAL_COLS) {
        grid[u * DUAL_COLS + dstCol] = copy[u * DUAL_COLS + v];
      }
    }
  }
}

/**
 * Ejecuta un paso completo de la Memoria Capacitiva Espejo 36×36 (30 cm/celda = cuerpo 30×18 cm):
 * - Los ojos observan en dirección `gazeYaw = pose.yaw + (pose.headYaw ?? 0)`.
 * - Los flancos del cuerpo se consultan respecto a `pose.yaw` (eje de las 6 patas).
 * - Si `shadowDarkness` supera umbral y hay hueco libre en la dirección de mirada, deposita sombra de refugio.
 */
export function stepCapacitiveMirrorMemory(
  state: CapacitiveMemoryState,
  pose: {
    x: number;
    z: number;
    yaw: number;
    headYaw?: number;
    isTouchingWallOrObs: boolean;
    speed?: number;
  },
  grillaL: readonly number[],
  grillaR: readonly number[],
  pasoIdx: number,
  estructuraEscalable = false,
  shadowObservation?: { floorDarkness: number; cabe: boolean; inShadowNow: boolean }
): CapacitiveDualStepResult {
  const baseMinima45: 4 | 5 = (pasoIdx & 1) === 0 ? 4 : 5;
  const gazeYaw = pose.yaw + (pose.headYaw ?? 0);

  // 1. Decaimiento gradual por paso (-1 cada 2 pasos en sombra/muros, -1/paso en recorrido)
  for (let i = 0; i < CAP_MAP_TOTAL; i++) {
    if (state.muros[i] > 0 && (pasoIdx & 1) === 0) state.muros[i] -= 1;
    if (state.recorrido[i] > 0) state.recorrido[i] -= 1;
    if (state.sombra[i] > 0 && (pasoIdx & 3) === 0) state.sombra[i] -= 1;
  }
  for (let i = 0; i < DUAL_CELDAS_BASE; i++) {
    state.egoMemL[i] = state.egoMemL[i] > 2 ? state.egoMemL[i] - 2 : 0;
    state.egoMemR[i] = state.egoMemR[i] > 2 ? state.egoMemR[i] - 2 : 0;
  }

  // 2. Desplazamiento espejo egocéntrico opuesto al giro de mirada (+gazeYaw -> corre a +col derechas)
  const dYaw = wrapDeltaAngle(gazeYaw - state.prevYaw);
  state.prevYaw = gazeYaw;
  state.yawShiftAccum += dYaw;
  const radPerCol = (11 * Math.PI) / 180;
  const colsShift = Math.trunc(state.yawShiftAccum / radPerCol);
  if (colsShift !== 0) {
    state.yawShiftAccum -= colsShift * radPerCol;
    shiftGrid5x3Mirror(state.egoMemL, colsShift);
    shiftGrid5x3Mirror(state.egoMemR, colsShift);
  }

  // 3. Registrar celda transitada en recorrido[] solo si está avanzando (tope 24 en 30 cm/celda)
  const selfCell = worldToCapCell(pose.x, pose.z);
  const isMoving = Math.abs(pose.speed ?? 1) > 0.22;
  if (isMoving) {
    state.recorrido[selfCell.idx] = Math.min(24, state.recorrido[selfCell.idx] + 3);
  }

  const bodyFx = -Math.sin(pose.yaw);
  const bodyFz = -Math.cos(pose.yaw);
  const gazeFx = -Math.sin(gazeYaw);
  const gazeFz = -Math.cos(gazeYaw);

  if (pose.isTouchingWallOrObs) {
    const touchCell = worldToCapCell(pose.x + bodyFx * 0.24, pose.z + bodyFz * 0.24);
    state.muros[touchCell.idx] = CAP_MAX_CELL_VALUE;
  }

  // Registro / limpieza dinámica de sombra: al desplazarse la luz, una celda iluminada pierde su huella de sombra
  if (shadowObservation) {
    if (shadowObservation.inShadowNow) {
      state.sombra[selfCell.idx] = Math.min(CAP_MAX_CELL_VALUE, state.sombra[selfCell.idx] + 10);
    } else {
      // Perdió la sombra en su posición actual -> borrar memoria vieja para forzar cambio de refugio
      state.sombra[selfCell.idx] = 0;
      const nCols = [selfCell.col - 1, selfCell.col + 1];
      const nRows = [selfCell.row - 1, selfCell.row + 1];
      for (let i = 0; i < nCols.length; i++) {
        const nc = nCols[i];
        if (nc >= 0 && nc < CAP_MAP_COLS) {
          const nIdx = selfCell.row * CAP_MAP_COLS + nc;
          state.sombra[nIdx] = Math.floor(state.sombra[nIdx] / 2);
        }
      }
      for (let i = 0; i < nRows.length; i++) {
        const nr = nRows[i];
        if (nr >= 0 && nr < CAP_MAP_ROWS) {
          const nIdx = nr * CAP_MAP_COLS + selfCell.col;
          state.sombra[nIdx] = Math.floor(state.sombra[nIdx] / 2);
        }
      }
    }

    const shCell = worldToCapCell(pose.x + gazeFx * 0.45, pose.z + gazeFz * 0.45);
    if (shadowObservation.cabe && shadowObservation.floorDarkness >= 22) {
      const boost = Math.min(18, Math.max(4, Math.floor(shadowObservation.floorDarkness / 20)));
      state.sombra[shCell.idx] = Math.min(CAP_MAX_CELL_VALUE, state.sombra[shCell.idx] + boost);
    } else if (shadowObservation.floorDarkness < 14 && state.sombra[shCell.idx] > 0) {
      state.sombra[shCell.idx] = Math.floor(state.sombra[shCell.idx] / 2);
    }
  }

  // 4. Lectura B cercana (0.28 m y 0.52 m, calibrada a cuerpo de 30 cm) sobre memoria previa (antes de depositar este tick)
  const sampleSpatialWindow = (eyeOffsetYawRad: number, col: number): number => {
    const relAng = eyeOffsetYawRad + (2 - col) * 0.19;
    const ang = gazeYaw + relAng;
    let peak = 0;
    for (const dist of [0.28, 0.52]) {
      const wx = pose.x - Math.sin(ang) * dist;
      const wz = pose.z - Math.cos(ang) * dist;
      if (
        wx < -ROOM_HALF_SIZE ||
        wx > ROOM_HALF_SIZE ||
        wz < -ROOM_HALF_SIZE ||
        wz > ROOM_HALF_SIZE
      ) {
        peak = Math.max(peak, 52);
      } else {
        const c = worldToCapCell(wx, wz);
        const recContrib = c.idx === selfCell.idx ? 0 : Math.floor(state.recorrido[c.idx] / 3);
        const combined = Math.min(CAP_MAX_CELL_VALUE, state.muros[c.idx] + recContrib);
        if (combined > peak) peak = combined;
      }
    }
    return peak;
  };

  const cWindowL = new Array<number>(DUAL_CELDAS_BASE).fill(0);
  const cWindowR = new Array<number>(DUAL_CELDAS_BASE).fill(0);
  const maskNoveltyL = new Array<number>(DUAL_CELDAS_BASE).fill(0);
  const maskNoveltyR = new Array<number>(DUAL_CELDAS_BASE).fill(0);

  let bitsNoveltyL = 0;
  let bitsNoveltyR = 0;

  for (let u = 0; u < DUAL_FILAS; u++) {
    for (let v = 0; v < DUAL_COLS; v++) {
      const idx = u * DUAL_COLS + v;
      const cellBase: 4 | 5 = ((u + v + pasoIdx) & 1) === 0 ? 4 : 5;

      const spL = sampleSpatialWindow(0.4, v);
      const spR = sampleSpatialWindow(-0.4, v);
      const memL = Math.max(cellBase, spL, state.egoMemL[idx]);
      const memR = Math.max(cellBase, spR, state.egoMemR[idx]);

      cWindowL[idx] = Math.min(CAP_MAX_CELL_VALUE, memL);
      cWindowR[idx] = Math.min(CAP_MAX_CELL_VALUE, memR);

      // Con ojos binoculares a ±0,10 rad, el corredor frontal de colisión ocupa v = 1..3 (centro) + borde interior;
      // solo el flanco periférico extremo (v = 0 en Ojo L, v = 4 en Ojo R) se habitúa al memorizarse en C.
      const isFrontColL = v >= 1;
      const isFrontColR = v <= 3;

      const topClearL = (grillaL[v] ?? 0) === 0;
      const topClearR = (grillaR[v] ?? 0) === 0;
      const ignoreClimbL = estructuraEscalable && u >= 1 && v >= 2 && topClearL;
      const ignoreClimbR = estructuraEscalable && u >= 1 && v <= 2 && topClearR;

      const activeL = (grillaL[idx] ?? 0) !== 0 && !ignoreClimbL;
      const activeR = (grillaR[idx] ?? 0) !== 0 && !ignoreClimbR;

      const keepInReposeL = !isMoving && activeL;
      const keepInReposeR = !isMoving && activeR;

      if (activeL && (isFrontColL || cWindowL[idx] < 20 || keepInReposeL)) {
        maskNoveltyL[idx] = 1;
        bitsNoveltyL += 1;
      }
      if (activeR && (isFrontColR || cWindowR[idx] < 20 || keepInReposeR)) {
        maskNoveltyR[idx] = 1;
        bitsNoveltyR += 1;
      }
    }
  }

  // 5. Proyectar detecciones activas de este tick hacia muros[] (en dirección de la cabeza) y egoMem
  const depositSector = (eyeOffsetYawRad: number, col: number, delta: number) => {
    const relAng = eyeOffsetYawRad + (2 - col) * 0.19;
    const ang = gazeYaw + relAng;
    const wx = pose.x - Math.sin(ang) * 0.48;
    const wz = pose.z - Math.cos(ang) * 0.48;
    const cell = worldToCapCell(wx, wz);
    state.muros[cell.idx] = Math.min(CAP_MAX_CELL_VALUE, state.muros[cell.idx] + delta);
  };

  for (let u = 0; u < DUAL_FILAS; u++) {
    for (let v = 0; v < DUAL_COLS; v++) {
      const idx = u * DUAL_COLS + v;
      const topClearL = (grillaL[v] ?? 0) === 0;
      const topClearR = (grillaR[v] ?? 0) === 0;
      const ignoreClimbCellL = estructuraEscalable && u >= 1 && v >= 2 && topClearL;
      const ignoreClimbCellR = estructuraEscalable && u >= 1 && v <= 2 && topClearR;

      if (grillaL[idx] && !ignoreClimbCellL) {
        state.egoMemL[idx] = Math.min(CAP_MAX_CELL_VALUE, state.egoMemL[idx] + 18);
        if (u >= 1) depositSector(0.4, v, 14);
      }
      if (grillaR[idx] && !ignoreClimbCellR) {
        state.egoMemR[idx] = Math.min(CAP_MAX_CELL_VALUE, state.egoMemR[idx] + 18);
        if (u >= 1) depositSector(-0.4, v, 14);
      }
    }
  }

  // 6. Lectura de flancos laterales del chasis (0.28 m y 0.46 m respecto al eje del cuerpo pose.yaw)
  const sampleFlankCharge = (sideSign: 1 | -1): number => {
    let maxFlank = 0;
    let sumFlank = 0;
    let samples = 0;
    for (const rel of [sideSign * 1.32, sideSign * 0.85]) {
      for (const dist of [0.28, 0.46]) {
        const ang = pose.yaw + rel;
        const wx = pose.x - Math.sin(ang) * dist;
        const wz = pose.z - Math.cos(ang) * dist;
        let val = 0;
        if (
          wx <= -ROOM_HALF_SIZE + 0.06 ||
          wx >= ROOM_HALF_SIZE - 0.06 ||
          wz <= -ROOM_HALF_SIZE + 0.06 ||
          wz >= ROOM_HALF_SIZE - 0.06
        ) {
          val = 48;
        } else {
          const c = worldToCapCell(wx, wz);
          const recContrib = c.idx === selfCell.idx ? 0 : Math.floor(state.recorrido[c.idx] * 0.25);
          val = Math.min(CAP_MAX_CELL_VALUE, state.muros[c.idx] + recContrib);
        }
        if (val > maxFlank) maxFlank = val;
        sumFlank += val;
        samples += 1;
      }
    }
    return Math.min(CAP_MAX_CELL_VALUE, Math.round((maxFlank * 2 + sumFlank / samples) / 3));
  };

  const cargaFlancoIzq = sampleFlankCharge(1);
  const cargaFlancoDer = sampleFlankCharge(-1);

  // Carga frontal inmediata en C delante del cuerpo (0.34 m)
  const frontCell = worldToCapCell(pose.x + bodyFx * 0.34, pose.z + bodyFz * 0.34);
  const frontRec = frontCell.idx === selfCell.idx ? 0 : Math.floor(state.recorrido[frontCell.idx] / 3);
  const cargaFrontalC = Math.min(CAP_MAX_CELL_VALUE, state.muros[frontCell.idx] + frontRec);

  const diffFlank = cargaFlancoIzq - cargaFlancoDer;
  const capBitsIzq =
    diffFlank >= 14 && cargaFlancoIzq >= 18
      ? Math.min(3, Math.max(1, Math.round(diffFlank / 14)))
      : 0;
  const capBitsDer =
    diffFlank <= -14 && cargaFlancoDer >= 18
      ? Math.min(3, Math.max(1, Math.round(-diffFlank / 14)))
      : 0;

  const frontClear = bitsNoveltyL < 7 && bitsNoveltyR < 7 && cargaFrontalC < 48;
  const bordeLateralGuiando =
    !estructuraEscalable && frontClear && (cargaFlancoIzq >= 14 || cargaFlancoDer >= 14);

  return {
    cWindowL,
    cWindowR,
    maskNoveltyL,
    maskNoveltyR,
    bitsNoveltyL,
    bitsNoveltyR,
    cargaFlancoIzq,
    cargaFlancoDer,
    cargaFrontalC,
    capBitsIzq,
    capBitsDer,
    baseMinima45,
    bordeLateralGuiando,
  };
}
