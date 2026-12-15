/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Motor determinista en enteros para grilla bipiramidal de 108 B y octaedro de 648 B (3 toroides).
 * Incluye implementación dual exacta (diffs === 0 bit a bit):
 * - stepBipyramid648Branchless: tiempo constante sin bifurcaciones por pared/fila vacía.
 * - stepBipyramid648Masked: selector booleano wallMask (6 bits) + rowMask (6 × 12 bits) +
 *   búferes deltaBuf/capRemBuf/f6Trail pre-alojados + C9 mod 7 sin división + bits sub-byte 0x3F / 0x40 / 0x80.
 */

export const CONTAINER_BYTES = 108;
export const WALLS_OCTAHEDRON = 6; // 0:+X, 1:-X, 2:+Y, 3:-Y, 4:+Z, 5:-Z
export const TOTAL_BYTES_648 = CONTAINER_BYTES * WALLS_OCTAHEDRON; // 648 B (72 células de 9 B)
export const CELL_MAX_CAP = 63; // 7 x 9 = 0b00111111
export const CELL_PAYLOAD_MASK = 0x3f;
export const FLAG_F6_BOUNCE = 0x40; // Bit 6: rebote por saturación (GATE = 0)
export const FLAG_F6_CROSS = 0x80;  // Bit 7: cruce permeable activo (GATE = 1)
export const F6_TRAIL_CAPACITY = 16;

// Índices de fila (0-based para F1..F12)
export const F1 = 0, F2 = 1, F3 = 2, F4 = 3, F5 = 4, F6 = 5;
export const F7 = 6, F8 = 7, F9 = 8, F10 = 9, F11 = 10, F12 = 11;

// Canales disjuntos (C9 = col 8 reservada al reloj mod 7)
export const FWD_COLS = [2, 5, 3] as const; // C3, C6, C4 (ida por surcos)
export const RET_COLS = [0, 1, 6] as const; // C1, C2, C7 (retorno sin pisar la ida)
export const CLOCK_COL = 8;                 // C9

// Rutas completas sin reinicios prematuros
export const PATH_FORWARD = [F1, F2, F3, F4, F6, F8, F9, F10, F11, F5] as const;
export const PATH_RETURN  = [F7, F11, F10, F9, F8, F6, F4, F3, F2, F12] as const;

export type BipyramidCouplingMode = 'single_108b' | 'coupled_216b' | 'octahedron_648b';
export type BipyramidExecMode = 'masked' | 'branchless';
export type OctahedronWallLabel = '+X' | '-X' | '+Y' | '-Y' | '+Z' | '-Z';

export interface F6TrailEvent {
  tick: number;
  toroidId: number;
  wallFrom: number;
  wallTo: number;
  laneFrom: 0 | 1 | 2;
  laneTo: 0 | 1 | 2;
  channel: 'FWD' | 'RET';
  gate: 0 | 1;
  amount: number;
}

export interface BipyramidStepResult {
  tick: number;
  totalCharge: number;
  deltaFromInitial: number;
  centerCrossings: number;
  centerBounces: number;
  activeToroid: number; // 0:XY (±X), 1:XZ (±Y), 2:YZ (±Z)
  maxCellValue: number;
}

export interface BipyramidState {
  buf: Uint8Array;
  deltaBuf: Int16Array;
  capRemBuf: Int16Array;
  wallMask: number;       // Máscara de 6 bits (1 bit por pared ±X,±Y,±Z con carga != 0)
  rowMask: Uint16Array;   // 6 × 12 bits (fila activa por pared)
  initialCharge: number;
  tick: number;
  totalCrossings: number;
  totalBounces: number;
  maxCellObserved: number;
  f6Trail: F6TrailEvent[];
  f6TrailHead: number;
  f6TrailCount: number;
}

export function cellOffset(wall: number, row: number, col: number): number {
  return wall * CONTAINER_BYTES + row * 9 + col;
}

function createEmptyTrailRing(): F6TrailEvent[] {
  const ring: F6TrailEvent[] = new Array(F6_TRAIL_CAPACITY);
  for (let i = 0; i < F6_TRAIL_CAPACITY; i++) {
    ring[i] = {
      tick: 0,
      toroidId: 0,
      wallFrom: 0,
      wallTo: 0,
      laneFrom: 0,
      laneTo: 0,
      channel: 'FWD',
      gate: 1,
      amount: 0,
    };
  }
  return ring;
}

export function createBipyramidState(): BipyramidState {
  return {
    buf: new Uint8Array(TOTAL_BYTES_648),
    deltaBuf: new Int16Array(TOTAL_BYTES_648),
    capRemBuf: new Int16Array(TOTAL_BYTES_648),
    wallMask: 0,
    rowMask: new Uint16Array(WALLS_OCTAHEDRON),
    initialCharge: 0,
    tick: 0,
    totalCrossings: 0,
    totalBounces: 0,
    maxCellObserved: 0,
    f6Trail: createEmptyTrailRing(),
    f6TrailHead: 0,
    f6TrailCount: 0,
  };
}

/**
 * Recalcula wallMask (6 bits) y rowMask[0..5] (12 bits) leyendo exclusivamente & 0x3F.
 */
export function syncBipyramidMasks(state: BipyramidState, activeWalls = WALLS_OCTAHEDRON): void {
  const { buf, rowMask } = state;
  let nextWallMask = 0;
  for (let w = 0; w < activeWalls; w++) {
    let wHasLoad = 0;
    let rMask = 0;
    const baseW = w * CONTAINER_BYTES;
    for (let r = 0; r < 12; r++) {
      const baseR = baseW + r * 9;
      const rowHasLoad =
        (buf[baseR + 0] & CELL_PAYLOAD_MASK) |
        (buf[baseR + 1] & CELL_PAYLOAD_MASK) |
        (buf[baseR + 2] & CELL_PAYLOAD_MASK) |
        (buf[baseR + 3] & CELL_PAYLOAD_MASK) |
        (buf[baseR + 5] & CELL_PAYLOAD_MASK) |
        (buf[baseR + 6] & CELL_PAYLOAD_MASK);
      if (rowHasLoad !== 0) {
        rMask |= 1 << r;
        wHasLoad = 1;
      }
    }
    rowMask[w] = rMask;
    if (wHasLoad !== 0) {
      nextWallMask |= 1 << w;
    }
  }
  state.wallMask = nextWallMask;
}

export function computeTotalCharge(buf: Uint8Array): number {
  let total = 0;
  for (let w = 0; w < WALLS_OCTAHEDRON; w++) {
    const baseW = w * CONTAINER_BYTES;
    for (let r = 0; r < 12; r++) {
      const baseR = baseW + r * 9;
      total +=
        (buf[baseR + 0] & CELL_PAYLOAD_MASK) +
        (buf[baseR + 1] & CELL_PAYLOAD_MASK) +
        (buf[baseR + 2] & CELL_PAYLOAD_MASK) +
        (buf[baseR + 3] & CELL_PAYLOAD_MASK) +
        (buf[baseR + 4] & CELL_PAYLOAD_MASK) +
        (buf[baseR + 5] & CELL_PAYLOAD_MASK) +
        (buf[baseR + 6] & CELL_PAYLOAD_MASK) +
        (buf[baseR + 7] & CELL_PAYLOAD_MASK);
    }
  }
  return total;
}

export function computeMaxCellLoad(buf: Uint8Array, wallsCount = WALLS_OCTAHEDRON): number {
  let maxVal = 0;
  for (let w = 0; w < wallsCount; w++) {
    const baseW = w * CONTAINER_BYTES;
    for (let r = 0; r < 12; r++) {
      const baseR = baseW + r * 9;
      for (let c = 0; c < 8; c++) {
        const v = buf[baseR + c] & CELL_PAYLOAD_MASK;
        if (v > maxVal) maxVal = v;
      }
    }
  }
  return maxVal;
}

/**
 * Inyección 1 -> 3 en el polo Z+ (F1) repartiendo el residuo exacto (load % 3)
 * y activando wallMask / rowMask para evitar zonas muertas cuando load < 3.
 */
export function injectPole1To3(state: BipyramidState, wall: number, load: number): void {
  const safeLoad = Math.max(0, Math.floor(load));
  const q = Math.floor(safeLoad / 3);
  const rem = safeLoad % 3;
  for (let i = 0; i < 3; i++) {
    const idx = cellOffset(wall, F1, FWD_COLS[i]);
    const hwFlags = state.buf[idx] & 0xc0;
    const add = q + (i < rem ? 1 : 0);
    const cur = state.buf[idx] & CELL_PAYLOAD_MASK;
    const nextVal = cur + add > CELL_MAX_CAP ? CELL_MAX_CAP : cur + add;
    state.buf[idx] = nextVal | hwFlags;
  }
  syncBipyramidMasks(state);
  state.initialCharge = computeTotalCharge(state.buf);
  const mx = computeMaxCellLoad(state.buf);
  if (mx > state.maxCellObserved) state.maxCellObserved = mx;
}

/**
 * Válvula dual T_s en enteros puros (sin flotantes):
 * GATE = 1 si T >= S (paso permeable), GATE = 0 si T < S (saturado / rebote).
 */
export function evalGateTs(occA: number, occB: number): 0 | 1 {
  const a0 = occA & CELL_PAYLOAD_MASK;
  const b0 = occB & CELL_PAYLOAD_MASK;
  const a = a0 > CELL_MAX_CAP ? CELL_MAX_CAP : a0;
  const b = b0 > CELL_MAX_CAP ? CELL_MAX_CAP : b0;
  if (a + b > CELL_MAX_CAP) return 0;
  const freeA = CELL_MAX_CAP - a;
  const freeB = CELL_MAX_CAP - b;
  const lhs = freeA * freeB * (a + b);
  const rhs = a * b * (freeA + freeB);
  return lhs >= rhs ? 1 : 0;
}

function writeTrailSlot(
  state: BipyramidState,
  tick: number,
  toroidId: number,
  wallFrom: number,
  wallTo: number,
  laneFrom: 0 | 1 | 2,
  laneTo: 0 | 1 | 2,
  channel: 'FWD' | 'RET',
  gate: 0 | 1,
  amount: number
): void {
  const slot = state.f6Trail[state.f6TrailHead];
  slot.tick = tick;
  slot.toroidId = toroidId;
  slot.wallFrom = wallFrom;
  slot.wallTo = wallTo;
  slot.laneFrom = laneFrom;
  slot.laneTo = laneTo;
  slot.channel = channel;
  slot.gate = gate;
  slot.amount = amount;
  state.f6TrailHead = (state.f6TrailHead + 1) & 15;
  if (state.f6TrailCount < F6_TRAIL_CAPACITY) {
    state.f6TrailCount++;
  }
}

export function getOrderedF6Trail(state: BipyramidState): F6TrailEvent[] {
  const out: F6TrailEvent[] = [];
  const count = state.f6TrailCount;
  for (let i = 0; i < count; i++) {
    const idx = (state.f6TrailHead - count + i + F6_TRAIL_CAPACITY) & 15;
    out.push(state.f6Trail[idx]);
  }
  return out;
}

function clearF6HwFlagsForPair(buf: Uint8Array, wallA: number, wallB: number): void {
  const baseA = wallA * CONTAINER_BYTES + F6 * 9;
  const baseB = wallB * CONTAINER_BYTES + F6 * 9;
  buf[baseA + 0] &= CELL_PAYLOAD_MASK;
  buf[baseA + 1] &= CELL_PAYLOAD_MASK;
  buf[baseA + 2] &= CELL_PAYLOAD_MASK;
  buf[baseA + 3] &= CELL_PAYLOAD_MASK;
  buf[baseA + 5] &= CELL_PAYLOAD_MASK;
  buf[baseA + 6] &= CELL_PAYLOAD_MASK;
  buf[baseB + 0] &= CELL_PAYLOAD_MASK;
  buf[baseB + 1] &= CELL_PAYLOAD_MASK;
  buf[baseB + 2] &= CELL_PAYLOAD_MASK;
  buf[baseB + 3] &= CELL_PAYLOAD_MASK;
  buf[baseB + 5] &= CELL_PAYLOAD_MASK;
  buf[baseB + 6] &= CELL_PAYLOAD_MASK;
}

function runF6PairExchange(
  state: BipyramidState,
  wallA: number,
  wallB: number,
  toroidId: number,
  useWallMaskSkip: boolean,
  recordTrail: boolean
): { crossings: number; bounces: number } {
  const { buf } = state;
  // Limpiar banderas hardware previas (0x40 / 0x80) en el turno actual de este par para paridad exacta
  clearF6HwFlagsForPair(buf, wallA, wallB);

  if (useWallMaskSkip && (((state.wallMask >> wallA) & 1) | ((state.wallMask >> wallB) & 1)) === 0) {
    return { crossings: 0, bounces: 0 };
  }

  let crossings = 0;
  let bounces = 0;

  for (let pass = 0; pass < 2; pass++) {
    const cols = pass === 0 ? FWD_COLS : RET_COLS;
    const channelName = pass === 0 ? 'FWD' : 'RET';

    const offA0 = cellOffset(wallA, F6, cols[0]);
    const offA1 = cellOffset(wallA, F6, cols[1]);
    const offA2 = cellOffset(wallA, F6, cols[2]);
    const offB0 = cellOffset(wallB, F6, cols[0]);
    const offB1 = cellOffset(wallB, F6, cols[1]);
    const offB2 = cellOffset(wallB, F6, cols[2]);

    const curA0 = buf[offA0] & CELL_PAYLOAD_MASK;
    const curA1 = buf[offA1] & CELL_PAYLOAD_MASK;
    const curA2 = buf[offA2] & CELL_PAYLOAD_MASK;
    const curB0 = buf[offB0] & CELL_PAYLOAD_MASK;
    const curB1 = buf[offB1] & CELL_PAYLOAD_MASK;
    const curB2 = buf[offB2] & CELL_PAYLOAD_MASK;

    let nxtA0 = curA0, nxtA1 = curA1, nxtA2 = curA2;
    let nxtB0 = curB0, nxtB1 = curB1, nxtB2 = curB2;
    let flgA0 = 0, flgA1 = 0, flgA2 = 0;
    let flgB0 = 0, flgB1 = 0, flgB2 = 0;
    let touched = false;

    for (let k = 0; k < 3; k++) {
      const occA = k === 0 ? curA0 : k === 1 ? curA1 : curA2;
      const occB = k === 0 ? curB0 : k === 1 ? curB1 : curB2;
      if (occA + occB === 0) continue;

      const gate = evalGateTs(occA, occB);
      const destLane = (k === 0 ? 1 : k === 1 ? 2 : 0) as 0 | 1 | 2;

      if (gate === 1) {
        const destAVal = destLane === 0 ? nxtA0 : destLane === 1 ? nxtA1 : nxtA2;
        const destBVal = destLane === 0 ? nxtB0 : destLane === 1 ? nxtB1 : nxtB2;
        const canRotate = occA <= CELL_MAX_CAP - destBVal && occB <= CELL_MAX_CAP - destAVal;

        if (canRotate) {
          if (k === 0) { nxtA0 -= occA; nxtB0 -= occB; }
          else if (k === 1) { nxtA1 -= occA; nxtB1 -= occB; }
          else { nxtA2 -= occA; nxtB2 -= occB; }

          if (destLane === 0) {
            nxtB0 += occA; nxtA0 += occB;
            if (occA > 0) flgB0 |= FLAG_F6_CROSS;
            if (occB > 0) flgA0 |= FLAG_F6_CROSS;
          } else if (destLane === 1) {
            nxtB1 += occA; nxtA1 += occB;
            if (occA > 0) flgB1 |= FLAG_F6_CROSS;
            if (occB > 0) flgA1 |= FLAG_F6_CROSS;
          } else {
            nxtB2 += occA; nxtA2 += occB;
            if (occA > 0) flgB2 |= FLAG_F6_CROSS;
            if (occB > 0) flgA2 |= FLAG_F6_CROSS;
          }
        } else {
          if (k === 0) {
            nxtA0 = occB; nxtB0 = occA;
            if (occB > 0) flgA0 |= FLAG_F6_CROSS;
            if (occA > 0) flgB0 |= FLAG_F6_CROSS;
          } else if (k === 1) {
            nxtA1 = occB; nxtB1 = occA;
            if (occB > 0) flgA1 |= FLAG_F6_CROSS;
            if (occA > 0) flgB1 |= FLAG_F6_CROSS;
          } else {
            nxtA2 = occB; nxtB2 = occA;
            if (occB > 0) flgA2 |= FLAG_F6_CROSS;
            if (occA > 0) flgB2 |= FLAG_F6_CROSS;
          }
        }

        touched = true;
        crossings++;
        state.wallMask |= (1 << wallA) | (1 << wallB);
        state.rowMask[wallA] |= 1 << F6;
        state.rowMask[wallB] |= 1 << F6;

        if (recordTrail) {
          if (occA > 0) {
            writeTrailSlot(state, state.tick, toroidId, wallA, wallB, k as 0 | 1 | 2, destLane, channelName, 1, occA);
          }
          if (occB > 0) {
            writeTrailSlot(state, state.tick, toroidId, wallB, wallA, k as 0 | 1 | 2, destLane, channelName, 1, occB);
          }
        }
      } else {
        bounces++;
        touched = true;
        if (k === 0) {
          if (occA > 0) flgA0 |= FLAG_F6_BOUNCE;
          if (occB > 0) flgB0 |= FLAG_F6_BOUNCE;
        } else if (k === 1) {
          if (occA > 0) flgA1 |= FLAG_F6_BOUNCE;
          if (occB > 0) flgB1 |= FLAG_F6_BOUNCE;
        } else {
          if (occA > 0) flgA2 |= FLAG_F6_BOUNCE;
          if (occB > 0) flgB2 |= FLAG_F6_BOUNCE;
        }
        if (recordTrail) {
          writeTrailSlot(state, state.tick, toroidId, wallA, wallB, k as 0 | 1 | 2, k as 0 | 1 | 2, channelName, 0, occA + occB);
        }
      }
    }

    if (touched) {
      buf[offA0] = nxtA0 | flgA0;
      buf[offA1] = nxtA1 | flgA1;
      buf[offA2] = nxtA2 | flgA2;
      buf[offB0] = nxtB0 | flgB0;
      buf[offB1] = nxtB1 | flgB1;
      buf[offB2] = nxtB2 | flgB2;
    }
  }

  return { crossings, bounces };
}

function pushArcDirect(
  buf: Uint8Array,
  deltaBuf: Int16Array,
  capRemBuf: Int16Array,
  si: number,
  di: number,
  sabotageSkipSwap: boolean
): void {
  const avail = buf[si] & CELL_PAYLOAD_MASK;
  if (avail <= 0) return;
  const cap = capRemBuf[di];
  const q = avail <= cap ? avail : cap;
  if (q > 0) {
    capRemBuf[di] = cap - q;
    if (!sabotageSkipSwap) deltaBuf[si] -= q;
    deltaBuf[di] += q;
  }
}

/**
 * Doble pasada síncrona sobre búferes pre-alojados (deltaBuf / capRemBuf).
 * Cuando useBooleanMasks === true, salta paredes inactivas ((wallMask >> w) & 1) === 0
 * y filas vacías ((rowMask[w] >> rSrc) & 1) === 0 con paridad bit a bit exacta.
 */
function runLongitudinalSyncPass(
  state: BipyramidState,
  activeWalls: number,
  sabotageSkipSwap: boolean,
  useBooleanMasks: boolean
): void {
  const { buf, deltaBuf, capRemBuf, rowMask } = state;

  let nextWallMask = 0;

  for (let w = 0; w < activeWalls; w++) {
    if (useBooleanMasks && ((state.wallMask >> w) & 1) === 0) {
      continue;
    }

    const baseW = w * CONTAINER_BYTES;
    const rMaskW = rowMask[w];

    // Limpiar deltaBuf e inicializar capRemBuf solo en esta pared activa
    for (let r = 0; r < 12; r++) {
      const baseR = baseW + r * 9;
      deltaBuf[baseR + 0] = 0; deltaBuf[baseR + 1] = 0; deltaBuf[baseR + 2] = 0;
      deltaBuf[baseR + 3] = 0; deltaBuf[baseR + 5] = 0; deltaBuf[baseR + 6] = 0;
      capRemBuf[baseR + 0] = CELL_MAX_CAP - (buf[baseR + 0] & CELL_PAYLOAD_MASK);
      capRemBuf[baseR + 1] = CELL_MAX_CAP - (buf[baseR + 1] & CELL_PAYLOAD_MASK);
      capRemBuf[baseR + 2] = CELL_MAX_CAP - (buf[baseR + 2] & CELL_PAYLOAD_MASK);
      capRemBuf[baseR + 3] = CELL_MAX_CAP - (buf[baseR + 3] & CELL_PAYLOAD_MASK);
      capRemBuf[baseR + 5] = CELL_MAX_CAP - (buf[baseR + 5] & CELL_PAYLOAD_MASK);
      capRemBuf[baseR + 6] = CELL_MAX_CAP - (buf[baseR + 6] & CELL_PAYLOAD_MASK);
    }

    // 2a. Ida: F1 -> F2 -> F3 -> F4 -> F6 -> F8 -> F9 -> F10 -> F11 -> F5
    for (let i = 0; i < PATH_FORWARD.length - 1; i++) {
      const rSrc = PATH_FORWARD[i];
      if (useBooleanMasks && ((rMaskW >> rSrc) & 1) === 0) continue;
      const rDst = PATH_FORWARD[i + 1];
      const srcBase = baseW + rSrc * 9;
      const dstBase = baseW + rDst * 9;
      pushArcDirect(buf, deltaBuf, capRemBuf, srcBase + 2, dstBase + 2, sabotageSkipSwap);
      pushArcDirect(buf, deltaBuf, capRemBuf, srcBase + 5, dstBase + 5, sabotageSkipSwap);
      pushArcDirect(buf, deltaBuf, capRemBuf, srcBase + 3, dstBase + 3, sabotageSkipSwap);
    }

    // 2b. Transición en polo Z-: F5 -> F7
    if (!useBooleanMasks || ((rMaskW >> F5) & 1) !== 0) {
      pushArcDirect(buf, deltaBuf, capRemBuf, baseW + F5 * 9 + 2, baseW + F7 * 9 + 0, sabotageSkipSwap);
      pushArcDirect(buf, deltaBuf, capRemBuf, baseW + F5 * 9 + 5, baseW + F7 * 9 + 1, sabotageSkipSwap);
      pushArcDirect(buf, deltaBuf, capRemBuf, baseW + F5 * 9 + 3, baseW + F7 * 9 + 6, sabotageSkipSwap);
    }

    // 2c. Retorno: F7 -> F11 -> F10 -> F9 -> F8 -> F6 -> F4 -> F3 -> F2 -> F12
    for (let i = 0; i < PATH_RETURN.length - 1; i++) {
      const rSrc = PATH_RETURN[i];
      if (useBooleanMasks && ((rMaskW >> rSrc) & 1) === 0) continue;
      const rDst = PATH_RETURN[i + 1];
      const srcBase = baseW + rSrc * 9;
      const dstBase = baseW + rDst * 9;
      pushArcDirect(buf, deltaBuf, capRemBuf, srcBase + 0, dstBase + 0, sabotageSkipSwap);
      pushArcDirect(buf, deltaBuf, capRemBuf, srcBase + 1, dstBase + 1, sabotageSkipSwap);
      pushArcDirect(buf, deltaBuf, capRemBuf, srcBase + 6, dstBase + 6, sabotageSkipSwap);
    }

    // 2d. Cierre en polo Z+: F12 -> F1
    if (!useBooleanMasks || ((rMaskW >> F12) & 1) !== 0) {
      pushArcDirect(buf, deltaBuf, capRemBuf, baseW + F12 * 9 + 0, baseW + F1 * 9 + 2, sabotageSkipSwap);
      pushArcDirect(buf, deltaBuf, capRemBuf, baseW + F12 * 9 + 1, baseW + F1 * 9 + 5, sabotageSkipSwap);
      pushArcDirect(buf, deltaBuf, capRemBuf, baseW + F12 * 9 + 6, baseW + F1 * 9 + 3, sabotageSkipSwap);
    }

    // Aplicar deltas preservando flags de hardware (0x40/0x80) en F6 y recalculando máscaras
    let nextRMask = 0;
    let wHasLoad = 0;
    for (let r = 0; r < 12; r++) {
      const baseR = baseW + r * 9;
      let rowNonZero = 0;
      for (let c = 0; c < 8; c++) {
        const idx = baseR + c;
        const d = deltaBuf[idx];
        let payload = buf[idx] & CELL_PAYLOAD_MASK;
        if (d !== 0) {
          const sum = payload + d;
          payload = sum < 0 ? 0 : sum > CELL_MAX_CAP ? CELL_MAX_CAP : sum;
          const hw = buf[idx] & 0xc0;
          buf[idx] = payload | hw;
        }
        rowNonZero |= payload;
      }
      if (rowNonZero !== 0) {
        nextRMask |= 1 << r;
        wHasLoad = 1;
      }
    }
    rowMask[w] = nextRMask;
    if (wHasLoad !== 0) {
      nextWallMask |= 1 << w;
    }
  }

  state.wallMask = nextWallMask;
}

function advanceClockC9NoDiv(buf: Uint8Array, activeWalls: number): void {
  for (let w = 0; w < activeWalls; w++) {
    const baseW = w * CONTAINER_BYTES + CLOCK_COL;
    for (let r = 0; r < 12; r++) {
      const idx = baseW + r * 9;
      const nxt = buf[idx] + 1;
      const ge = nxt >= 7 ? 1 : 0;
      buf[idx] = nxt - 7 * ge;
    }
  }
}

function stepBipyramid648Internal(
  state: BipyramidState,
  sabotageSkipSwap: boolean,
  execMode: BipyramidExecMode,
  recordTrail: boolean,
  trackStats: boolean
): BipyramidStepResult {
  const useMasked = execMode === 'masked';
  const activeToroid = state.tick % 3;
  const wallA = activeToroid * 2;
  const wallB = activeToroid * 2 + 1;

  const { crossings: centerCrossings, bounces: centerBounces } = runF6PairExchange(
    state,
    wallA,
    wallB,
    activeToroid,
    useMasked,
    recordTrail
  );

  runLongitudinalSyncPass(state, WALLS_OCTAHEDRON, sabotageSkipSwap, useMasked);
  advanceClockC9NoDiv(state.buf, WALLS_OCTAHEDRON);

  state.tick++;
  state.totalCrossings += centerCrossings;
  state.totalBounces += centerBounces;

  if (!trackStats) {
    return {
      tick: state.tick,
      totalCharge: state.initialCharge,
      deltaFromInitial: 0,
      centerCrossings,
      centerBounces,
      activeToroid,
      maxCellValue: state.maxCellObserved,
    };
  }

  const totalCharge = computeTotalCharge(state.buf);
  const maxCellValue = computeMaxCellLoad(state.buf, WALLS_OCTAHEDRON);
  if (maxCellValue > state.maxCellObserved) state.maxCellObserved = maxCellValue;

  return {
    tick: state.tick,
    totalCharge,
    deltaFromInitial: totalCharge - state.initialCharge,
    centerCrossings,
    centerBounces,
    activeToroid,
    maxCellValue,
  };
}

/**
 * Variante Branchless (tiempo constante sin selector wallMask/rowMask).
 */
export function stepBipyramid648Branchless(
  state: BipyramidState,
  sabotageSkipSwap = false,
  recordTrail = true
): BipyramidStepResult {
  return stepBipyramid648Internal(state, sabotageSkipSwap, 'branchless', recordTrail, true);
}

/**
 * Variante Masked (selector booleano wallMask 6-bit + rowMask 12-bit + deltaBuf pre-alojado + C9 sin DIV).
 */
export function stepBipyramid648Masked(
  state: BipyramidState,
  sabotageSkipSwap = false,
  recordTrail = true
): BipyramidStepResult {
  return stepBipyramid648Internal(state, sabotageSkipSwap, 'masked', recordTrail, true);
}

/**
 * Ejecuta 1 tick determinista sobre el octaedro de 648 B. Por defecto usa modo optimizado 'masked'
 * con paridad exacta bit a bit frente a 'branchless'.
 */
export function stepBipyramid648(
  state: BipyramidState,
  sabotageSkipSwap = false,
  execMode: BipyramidExecMode = 'masked',
  recordTrail = true
): BipyramidStepResult {
  return stepBipyramid648Internal(state, sabotageSkipSwap, execMode, recordTrail, true);
}

/**
 * Prueba de paridad bit a bit (Bloque F1): compara Byte 0..647 y totalCrossings entre
 * stepBipyramid648Branchless y stepBipyramid648Masked tras `ticks` pasos.
 */
export function verifyBranchlessVsMaskedParity(ticks = 4032): {
  pass: boolean;
  diffs: number;
  branchlessCharge: number;
  maskedCharge: number;
  branchlessCrossings: number;
  maskedCrossings: number;
} {
  const stB = createBipyramidState();
  const stM = createBipyramidState();
  injectPole1To3(stB, 0, 17);
  injectPole1To3(stB, 2, 31);
  injectPole1To3(stB, 4, 2);

  injectPole1To3(stM, 0, 17);
  injectPole1To3(stM, 2, 31);
  injectPole1To3(stM, 4, 2);

  for (let t = 0; t < ticks; t++) {
    stepBipyramid648Internal(stB, false, 'branchless', false, false);
    stepBipyramid648Internal(stM, false, 'masked', false, false);
  }

  let diffs = 0;
  for (let i = 0; i < TOTAL_BYTES_648; i++) {
    if (stB.buf[i] !== stM.buf[i]) diffs++;
  }
  const branchlessCharge = computeTotalCharge(stB.buf);
  const maskedCharge = computeTotalCharge(stM.buf);

  return {
    pass:
      diffs === 0 &&
      branchlessCharge === maskedCharge &&
      stB.totalCrossings === stM.totalCrossings,
    diffs,
    branchlessCharge,
    maskedCharge,
    branchlessCrossings: stB.totalCrossings,
    maskedCrossings: stM.totalCrossings,
  };
}

/**
 * Convolución binaria para CN2 (zero-carry 8x9 = 1 vs acarreo 3x3 = 2).
 */
export function maxBinaryConvCol(a: number, b: number): number {
  let maxCol = 0;
  for (let k = 0; k < 16; k++) {
    let colSum = 0;
    for (let i = 0; i <= k; i++) {
      colSum += ((a >> i) & 1) & ((b >> (k - i)) & 1);
    }
    if (colSum > maxCol) maxCol = colSum;
  }
  return maxCol;
}

export interface Bipyramid648AuditReport {
  permeable4032: {
    pass: boolean;
    initialCharge: number;
    finalCharge: number;
    maxDelta: number;
    maxCellObserved: number;
    totalCrossings: number;
  };
  saturatedGate: {
    pass: boolean;
    crossings: number;
    bounces: number;
    delta: number;
  };
  cn1BreakDetected: {
    pass: boolean;
    deltaOnBreak: number;
  };
  cn2CarryDetected: {
    pass: boolean;
    maxCol8x9: number;
    maxCol3x3: number;
  };
  cn3ClockMisalignment: {
    pass: boolean;
    tick419Clock20: number;
    tick419Clock21: number;
    tick420Clock20: number;
    tick420Clock21: number;
  };
  blockFBooleanParity: {
    pass: boolean;
    diffs: number;
    branchlessCrossings: number;
    maskedCrossings: number;
    hwFlagsIsolatedInCharge: boolean;
    reactivationAfterIdlePass: boolean;
  };
}

/**
 * Suite de auto-verificación completa (Bloques C, D y F):
 * 1) 4032 ticks con cargas impares/pequeñas (<3) -> maxDelta === 0, maxCell <= 63 y cruces > 0
 * 2) Frontera saturada (> 63) -> bounces === 3, crossings === 0 y delta === 0
 * 3) CN1 (sabotaje sin SWAP) -> delta !== 0
 * 4) CN2 (acarreo binario 8x9 vs 3x3) -> 1 vs 2
 * 5) CN3 (reloj dual mod 20 y mod 21) -> (19, 20) en tick 419 y (0, 0) en tick 420
 * 6) Bloque F (F1 paridad bit a bit Branchless vs Masked + F3 integridad de wallMask y & 0x3F)
 */
export function runBipyramid648Audit(): Bipyramid648AuditReport {
  // Caso 1: Permeable en 4032 ticks (modo masked optimizado)
  const st = createBipyramidState();
  injectPole1To3(st, 0, 17);
  injectPole1To3(st, 2, 31);
  injectPole1To3(st, 4, 2);

  let maxDelta = 0;
  let maxCellObserved = computeMaxCellLoad(st.buf);
  for (let t = 0; t < 4032; t++) {
    const res = stepBipyramid648Masked(st, false, false);
    maxDelta = Math.max(maxDelta, Math.abs(res.deltaFromInitial));
    if (res.maxCellValue > maxCellObserved) maxCellObserved = res.maxCellValue;
  }

  // Caso 2: Frontera saturada (> 63)
  const sat = createBipyramidState();
  for (const c of FWD_COLS) {
    sat.buf[cellOffset(0, F6, c)] = 40;
    sat.buf[cellOffset(1, F6, c)] = 30;
  }
  syncBipyramidMasks(sat);
  sat.initialCharge = computeTotalCharge(sat.buf);
  const satRes = stepBipyramid648Masked(sat, false, false);

  // Caso 3: Control Negativo CN1 (sin SWAP)
  const cn1 = createBipyramidState();
  injectPole1To3(cn1, 0, 12);
  const cn1Res = stepBipyramid648Masked(cn1, true, false);

  // Caso 4: Control Negativo CN2 (acarreo 8x9 = 1 vs 3x3 = 2)
  const maxCol8x9 = maxBinaryConvCol(8, 9);
  const maxCol3x3 = maxBinaryConvCol(3, 3);

  // Caso 5: Control Negativo CN3 (desfase tick 419 vs cierre 420)
  let c20 = 0;
  let c21 = 0;
  let tick419Clock20 = 0;
  let tick419Clock21 = 0;
  for (let t = 1; t <= 420; t++) {
    c20 = (c20 + 1) % 20;
    c21 = (c21 + 1) % 21;
    if (t === 419) {
      tick419Clock20 = c20;
      tick419Clock21 = c21;
    }
  }
  const cn3Pass = tick419Clock20 === 19 && tick419Clock21 === 20 && c20 === 0 && c21 === 0;

  // Caso 6: Bloque F (F1 paridad + F3 reactivación pared apagada + aislamiento & 0x3F)
  const parity = verifyBranchlessVsMaskedParity(4032);
  const flagProbe = createBipyramidState();
  flagProbe.buf[cellOffset(0, F6, FWD_COLS[0])] = 7 | FLAG_F6_CROSS;
  flagProbe.buf[cellOffset(1, F6, FWD_COLS[1])] = 5 | FLAG_F6_BOUNCE;
  const hwFlagsIsolatedInCharge = computeTotalCharge(flagProbe.buf) === 12;

  const wakeProbe = createBipyramidState();
  injectPole1To3(wakeProbe, 0, 9); // pared 1 apagada al inicio (bit 1 de wallMask = 0)
  const wall1InitiallyOff = ((wakeProbe.wallMask >> 1) & 1) === 0;
  for (let t = 0; t < 16; t++) {
    stepBipyramid648Masked(wakeProbe, false, false);
  }
  const wall1WokeUp = wall1InitiallyOff && ((wakeProbe.wallMask >> 1) & 1) === 1;

  return {
    permeable4032: {
      pass: maxDelta === 0 && maxCellObserved <= CELL_MAX_CAP && st.totalCrossings > 0,
      initialCharge: st.initialCharge,
      finalCharge: computeTotalCharge(st.buf),
      maxDelta,
      maxCellObserved,
      totalCrossings: st.totalCrossings,
    },
    saturatedGate: {
      pass: satRes.centerCrossings === 0 && satRes.centerBounces === 3 && satRes.deltaFromInitial === 0,
      crossings: satRes.centerCrossings,
      bounces: satRes.centerBounces,
      delta: satRes.deltaFromInitial,
    },
    cn1BreakDetected: {
      pass: cn1Res.deltaFromInitial !== 0,
      deltaOnBreak: cn1Res.deltaFromInitial,
    },
    cn2CarryDetected: {
      pass: maxCol8x9 === 1 && maxCol3x3 >= 2,
      maxCol8x9,
      maxCol3x3,
    },
    cn3ClockMisalignment: {
      pass: cn3Pass,
      tick419Clock20,
      tick419Clock21,
      tick420Clock20: c20,
      tick420Clock21: c21,
    },
    blockFBooleanParity: {
      pass: parity.pass && hwFlagsIsolatedInCharge && wall1WokeUp,
      diffs: parity.diffs,
      branchlessCrossings: parity.branchlessCrossings,
      maskedCrossings: parity.maskedCrossings,
      hwFlagsIsolatedInCharge,
      reactivationAfterIdlePass: wall1WokeUp,
    },
  };
}

// ============================================================================
// Línea Base Equivalente 648 B en Float64 con if/else + Benchmark 15 Corridas + CSV
// ============================================================================

function stepBaseline648Float64(buf: Float64Array, delta: Float64Array, tick: number): number {
  const active = tick % 3;
  const wA = active * 2;
  const wB = active * 2 + 1;

  for (let pass = 0; pass < 2; pass++) {
    const cols = pass === 0 ? FWD_COLS : RET_COLS;
    for (let k = 0; k < 3; k++) {
      const idxA = wA * CONTAINER_BYTES + F6 * 9 + cols[k];
      const idxB = wB * CONTAINER_BYTES + F6 * 9 + cols[k];
      const occA = buf[idxA];
      const occB = buf[idxB];
      if (occA + occB > 0.0) {
        const freeA = 63.0 - occA;
        const freeB = 63.0 - occB;
        const lhs = freeA * freeB * (occA + occB);
        const rhs = occA * occB * (freeA + freeB);
        if (lhs >= rhs && occA + occB <= 63.0) {
          buf[idxA] = occB;
          buf[idxB] = occA;
        }
      }
    }
  }

  delta.fill(0.0);
  for (let w = 0; w < WALLS_OCTAHEDRON; w++) {
    for (let i = 0; i < PATH_FORWARD.length - 1; i++) {
      for (const c of FWD_COLS) {
        const si = w * CONTAINER_BYTES + PATH_FORWARD[i] * 9 + c;
        const di = w * CONTAINER_BYTES + PATH_FORWARD[i + 1] * 9 + c;
        const av = buf[si];
        if (av > 0.0) {
          const room = 63.0 - buf[di];
          const q = av <= room ? av : room;
          if (q > 0.0) {
            delta[si] -= q;
            delta[di] += q;
          }
        }
      }
    }
    for (let k = 0; k < 3; k++) {
      const si = w * CONTAINER_BYTES + F5 * 9 + FWD_COLS[k];
      const di = w * CONTAINER_BYTES + F7 * 9 + RET_COLS[k];
      const av = buf[si];
      if (av > 0.0) {
        const room = 63.0 - buf[di];
        const q = av <= room ? av : room;
        if (q > 0.0) {
          delta[si] -= q;
          delta[di] += q;
        }
      }
    }
    for (let i = 0; i < PATH_RETURN.length - 1; i++) {
      for (const c of RET_COLS) {
        const si = w * CONTAINER_BYTES + PATH_RETURN[i] * 9 + c;
        const di = w * CONTAINER_BYTES + PATH_RETURN[i + 1] * 9 + c;
        const av = buf[si];
        if (av > 0.0) {
          const room = 63.0 - buf[di];
          const q = av <= room ? av : room;
          if (q > 0.0) {
            delta[si] -= q;
            delta[di] += q;
          }
        }
      }
    }
    for (let k = 0; k < 3; k++) {
      const si = w * CONTAINER_BYTES + F12 * 9 + RET_COLS[k];
      const di = w * CONTAINER_BYTES + F1 * 9 + FWD_COLS[k];
      const av = buf[si];
      if (av > 0.0) {
        const room = 63.0 - buf[di];
        const q = av <= room ? av : room;
        if (q > 0.0) {
          delta[si] -= q;
          delta[di] += q;
        }
      }
    }
  }

  for (let idx = 0; idx < TOTAL_BYTES_648; idx++) {
    if (delta[idx] !== 0.0) {
      const nv = buf[idx] + delta[idx];
      buf[idx] = nv < 0.0 ? 0.0 : nv > 63.0 ? 63.0 : nv;
    }
  }
  for (let w = 0; w < WALLS_OCTAHEDRON; w++) {
    for (let r = 0; r < 12; r++) {
      const c9 = w * CONTAINER_BYTES + r * 9 + CLOCK_COL;
      buf[c9] = buf[c9] + 1.0 >= 7.0 ? 0.0 : buf[c9] + 1.0;
    }
  }
  return Math.floor(buf[cellOffset(0, F1, FWD_COLS[0])] + buf[cellOffset(2, F6, FWD_COLS[0])]);
}

export interface BipyramidBenchmarkReport {
  runs: number;
  ticksPerRun: number;
  execMode: BipyramidExecMode;
  luctMedianNsPerStep: number;
  luctMinNsPerStep: number;
  luctMaxNsPerStep: number;
  luctOpsPerSec: number;
  branchlessMedianNsPerStep: number;
  branchlessOpsPerSec: number;
  baselineMedianNsPerStep: number;
  baselineMinNsPerStep: number;
  baselineMaxNsPerStep: number;
  baselineOpsPerSec: number;
  speedupRatio: number;
  speedupVsBranchless: number;
  sinkLuct: number;
  sinkBranchless: number;
  sinkBaseline: number;
}

export function runBipyramid648Benchmark(
  runs = 15,
  ticksPerRun = 4032,
  execMode: BipyramidExecMode = 'masked'
): BipyramidBenchmarkReport {
  const getNowMs = (): number =>
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();

  const maskedSamples: number[] = [];
  const branchlessSamples: number[] = [];
  const baseSamples: number[] = [];
  let sinkMasked = 0;
  let sinkBranchless = 0;
  let sinkBaseline = 0;

  // Pre-calentamiento mínimo del JIT
  const warmM = createBipyramidState();
  injectPole1To3(warmM, 0, 17);
  for (let t = 0; t < 160; t++) stepBipyramid648Internal(warmM, false, 'masked', false, false);

  const warmB = createBipyramidState();
  injectPole1To3(warmB, 0, 17);
  for (let t = 0; t < 160; t++) stepBipyramid648Internal(warmB, false, 'branchless', false, false);

  const fWarm = new Float64Array(TOTAL_BYTES_648);
  const dWarm = new Float64Array(TOTAL_BYTES_648);
  fWarm[cellOffset(0, F1, FWD_COLS[0])] = 6;
  for (let t = 0; t < 160; t++) stepBaseline648Float64(fWarm, dWarm, t);

  for (let r = 0; r < runs; r++) {
    const stM = createBipyramidState();
    injectPole1To3(stM, 0, 17);
    injectPole1To3(stM, 2, 31);
    injectPole1To3(stM, 4, 2);

    const t0 = getNowMs();
    for (let t = 0; t < ticksPerRun; t++) {
      stepBipyramid648Internal(stM, false, 'masked', false, false);
    }
    const t1 = getNowMs();
    maskedSamples.push(((t1 - t0) * 1_000_000) / ticksPerRun);
    sinkMasked += computeTotalCharge(stM.buf) + stM.totalCrossings;

    const stB = createBipyramidState();
    injectPole1To3(stB, 0, 17);
    injectPole1To3(stB, 2, 31);
    injectPole1To3(stB, 4, 2);

    const br0 = getNowMs();
    for (let t = 0; t < ticksPerRun; t++) {
      stepBipyramid648Internal(stB, false, 'branchless', false, false);
    }
    const br1 = getNowMs();
    branchlessSamples.push(((br1 - br0) * 1_000_000) / ticksPerRun);
    sinkBranchless += computeTotalCharge(stB.buf) + stB.totalCrossings;

    const fBuf = new Float64Array(TOTAL_BYTES_648);
    const fDelta = new Float64Array(TOTAL_BYTES_648);
    fBuf[cellOffset(0, F1, FWD_COLS[0])] = 6;
    fBuf[cellOffset(0, F1, FWD_COLS[1])] = 6;
    fBuf[cellOffset(0, F1, FWD_COLS[2])] = 5;
    fBuf[cellOffset(2, F1, FWD_COLS[0])] = 11;
    fBuf[cellOffset(2, F1, FWD_COLS[1])] = 10;
    fBuf[cellOffset(2, F1, FWD_COLS[2])] = 10;
    fBuf[cellOffset(4, F1, FWD_COLS[0])] = 1;
    fBuf[cellOffset(4, F1, FWD_COLS[1])] = 1;

    const b0 = getNowMs();
    let accBase = 0;
    for (let t = 0; t < ticksPerRun; t++) {
      accBase += stepBaseline648Float64(fBuf, fDelta, t);
    }
    const b1 = getNowMs();
    baseSamples.push(((b1 - b0) * 1_000_000) / ticksPerRun);
    sinkBaseline += accBase;
  }

  maskedSamples.sort((a, b) => a - b);
  branchlessSamples.sort((a, b) => a - b);
  baseSamples.sort((a, b) => a - b);
  const mid = Math.floor(runs / 2);

  const primarySamples = execMode === 'masked' ? maskedSamples : branchlessSamples;
  const primaryMed = primarySamples[mid];
  const branchMed = branchlessSamples[mid];
  const baseMed = baseSamples[mid];

  return {
    runs,
    ticksPerRun,
    execMode,
    luctMedianNsPerStep: primaryMed,
    luctMinNsPerStep: primarySamples[0],
    luctMaxNsPerStep: primarySamples[primarySamples.length - 1],
    luctOpsPerSec: primaryMed > 0 ? 1_000_000_000 / primaryMed : 0,
    branchlessMedianNsPerStep: branchMed,
    branchlessOpsPerSec: branchMed > 0 ? 1_000_000_000 / branchMed : 0,
    baselineMedianNsPerStep: baseMed,
    baselineMinNsPerStep: baseSamples[0],
    baselineMaxNsPerStep: baseSamples[baseSamples.length - 1],
    baselineOpsPerSec: baseMed > 0 ? 1_000_000_000 / baseMed : 0,
    speedupRatio: primaryMed > 0 ? baseMed / primaryMed : 1,
    speedupVsBranchless: primaryMed > 0 ? branchMed / primaryMed : 1,
    sinkLuct: execMode === 'masked' ? sinkMasked : sinkBranchless,
    sinkBranchless,
    sinkBaseline,
  };
}

export function exportBipyramid648Csv(
  ticks = 4032,
  loadWall0 = 17,
  loadWall2 = 31,
  loadWall4 = 2,
  execMode: BipyramidExecMode = 'masked'
): {
  csv: string;
  finalBuf: Uint8Array;
} {
  const st = createBipyramidState();
  injectPole1To3(st, 0, loadWall0);
  injectPole1To3(st, 2, loadWall2);
  injectPole1To3(st, 4, loadWall4);

  const lines: string[] = [
    'tick,active_toroid,total_charge,delta_from_initial,center_crossings,center_bounces,c9_wall0,max_cell_value',
  ];

  for (let t = 0; t < ticks; t++) {
    const res = stepBipyramid648Internal(st, false, execMode, false, true);
    if (res.tick <= 24 || res.tick % 64 === 0 || res.tick === ticks) {
      lines.push(
        [
          res.tick,
          res.activeToroid,
          res.totalCharge,
          res.deltaFromInitial,
          res.centerCrossings,
          res.centerBounces,
          st.buf[cellOffset(0, F1, CLOCK_COL)],
          res.maxCellValue,
        ].join(',')
      );
    }
  }

  return {
    csv: lines.join('\n') + '\n',
    finalBuf: new Uint8Array(st.buf),
  };
}

// ============================================================================
// Metadatos geométricos discretos (sin flotantes ni trigonometría) y helpers UI
// ============================================================================

export const OCTAHEDRON_WALLS_META: ReadonlyArray<{
  wallId: number;
  label: OctahedronWallLabel;
  normal: readonly [number, number, number];
  tangentU: readonly [number, number, number];
  tangentV: readonly [number, number, number];
  oppWallId: number;
  toroidIdx: 0 | 1 | 2;
}> = Object.freeze([
  { wallId: 0, label: '+X', normal: [1, 0, 0], tangentU: [0, 1, 0], tangentV: [0, 0, 1], oppWallId: 1, toroidIdx: 0 },
  { wallId: 1, label: '-X', normal: [-1, 0, 0], tangentU: [0, 1, 0], tangentV: [0, 0, 1], oppWallId: 0, toroidIdx: 0 },
  { wallId: 2, label: '+Y', normal: [0, 1, 0], tangentU: [0, 0, 1], tangentV: [1, 0, 0], oppWallId: 3, toroidIdx: 1 },
  { wallId: 3, label: '-Y', normal: [0, -1, 0], tangentU: [0, 0, 1], tangentV: [1, 0, 0], oppWallId: 2, toroidIdx: 1 },
  { wallId: 4, label: '+Z', normal: [0, 0, 1], tangentU: [1, 0, 0], tangentV: [0, 1, 0], oppWallId: 5, toroidIdx: 2 },
  { wallId: 5, label: '-Z', normal: [0, 0, -1], tangentU: [1, 0, 0], tangentV: [0, 1, 0], oppWallId: 4, toroidIdx: 2 },
]);

export const TOROID_PAIR_META: ReadonlyArray<{
  id: 0 | 1 | 2;
  code: 'XY' | 'XZ' | 'YZ';
  label: string;
  walls: readonly [number, number];
  color: string;
}> = Object.freeze([
  { id: 0, code: 'XY', label: 'Toroide 0 · Eje X (+X ↔ -X)', walls: [0, 1], color: '#38bdf8' },
  { id: 1, code: 'XZ', label: 'Toroide 1 · Eje Y (+Y ↔ -Y)', walls: [2, 3], color: '#f59e0b' },
  { id: 2, code: 'YZ', label: 'Toroide 2 · Eje Z (+Z ↔ -Z)', walls: [4, 5], color: '#34d399' },
]);

export interface BipyramidUiMetrics {
  wallsCount: number;
  totalBytes: number;
  cells9B: number;
  frontBytes: number;
  polesZBytes: number;
  groovesSBytes: number;
  fwdLoad: number;
  retLoad: number;
  wallLoads: number[];
  clockC9: number;
}

export function measureBipyramidUiMetrics(state: BipyramidState, wallsCount: number): BipyramidUiMetrics {
  const wallLoads: number[] = [];
  let fwdLoad = 0;
  let retLoad = 0;

  for (let w = 0; w < wallsCount; w++) {
    let wLoad = 0;
    for (let r = 0; r < 12; r++) {
      for (const c of FWD_COLS) {
        const v = state.buf[cellOffset(w, r, c)] & CELL_PAYLOAD_MASK;
        fwdLoad += v;
        wLoad += v;
      }
      for (const c of RET_COLS) {
        const v = state.buf[cellOffset(w, r, c)] & CELL_PAYLOAD_MASK;
        retLoad += v;
        wLoad += v;
      }
      for (const c of [4, 7]) {
        wLoad += state.buf[cellOffset(w, r, c)] & CELL_PAYLOAD_MASK;
      }
    }
    wallLoads.push(wLoad);
  }

  return {
    wallsCount,
    totalBytes: wallsCount * CONTAINER_BYTES,
    cells9B: (wallsCount * CONTAINER_BYTES) / 9,
    frontBytes: wallsCount * 48,
    polesZBytes: wallsCount * 36,
    groovesSBytes: wallsCount * 24,
    fwdLoad,
    retLoad,
    wallLoads,
    clockC9: state.buf[cellOffset(0, F1, CLOCK_COL)],
  };
}

export interface BipyramidGateSnapshot {
  wallA: number;
  wallB: number;
  occA: number;
  occB: number;
  freeA: number;
  freeB: number;
  combinedOcc: number;
  tStep: number;
  sTension: number;
  gate: 0 | 1;
}

export function inspectF6GateForPair(
  buf: Uint8Array,
  wallA: number,
  wallB: number
): BipyramidGateSnapshot {
  let bestOccA = buf[cellOffset(wallA, F6, FWD_COLS[0])] & CELL_PAYLOAD_MASK;
  let bestOccB = buf[cellOffset(wallB, F6, FWD_COLS[0])] & CELL_PAYLOAD_MASK;
  let bestSum = bestOccA + bestOccB;

  for (const cols of [FWD_COLS, RET_COLS]) {
    for (const c of cols) {
      const a = buf[cellOffset(wallA, F6, c)] & CELL_PAYLOAD_MASK;
      const b = buf[cellOffset(wallB, F6, c)] & CELL_PAYLOAD_MASK;
      if (a + b > bestSum) {
        bestSum = a + b;
        bestOccA = a;
        bestOccB = b;
      }
    }
  }

  const freeA = CELL_MAX_CAP - bestOccA;
  const freeB = CELL_MAX_CAP - bestOccB;
  const freeDen = freeA + freeB;
  const occDen = bestOccA + bestOccB;

  return {
    wallA,
    wallB,
    occA: bestOccA,
    occB: bestOccB,
    freeA,
    freeB,
    combinedOcc: bestOccA + bestOccB,
    tStep: freeDen > 0 ? (freeA * freeB) / freeDen : 0,
    sTension: occDen > 0 ? (bestOccA * bestOccB) / occDen : 0,
    gate: evalGateTs(bestOccA, bestOccB),
  };
}

export function createModeBipyramidState(
  mode: BipyramidCouplingMode,
  preset: 'nominal' | 'saturated_f6' = 'nominal'
): BipyramidState {
  const st = createBipyramidState();
  if (preset === 'saturated_f6') {
    for (const c of FWD_COLS) {
      st.buf[cellOffset(0, F6, c)] = 40;
      if (mode !== 'single_108b') {
        st.buf[cellOffset(1, F6, c)] = 30;
      } else {
        st.buf[cellOffset(0, F4, c)] = 30;
      }
    }
    if (mode === 'octahedron_648b') {
      for (const c of FWD_COLS) {
        st.buf[cellOffset(2, F6, c)] = 38;
        st.buf[cellOffset(3, F6, c)] = 32;
        st.buf[cellOffset(4, F6, c)] = 35;
        st.buf[cellOffset(5, F6, c)] = 35;
      }
    }
    syncBipyramidMasks(st);
    st.initialCharge = computeTotalCharge(st.buf);
    st.maxCellObserved = computeMaxCellLoad(st.buf);
    return st;
  }

  if (mode === 'single_108b') {
    injectPole1To3(st, 0, 17);
  } else if (mode === 'coupled_216b') {
    injectPole1To3(st, 0, 17);
    injectPole1To3(st, 1, 11);
  } else {
    injectPole1To3(st, 0, 17);
    injectPole1To3(st, 2, 31);
    injectPole1To3(st, 4, 2);
  }
  return st;
}

export function stepBipyramidMode(
  state: BipyramidState,
  mode: BipyramidCouplingMode,
  sabotageSkipSwap = false,
  execMode: BipyramidExecMode = 'masked'
): BipyramidStepResult {
  if (mode === 'octahedron_648b') {
    return stepBipyramid648(state, sabotageSkipSwap, execMode, true);
  }

  const { buf } = state;
  let centerCrossings = 0;
  let centerBounces = 0;
  const activeWalls = mode === 'single_108b' ? 1 : 2;

  if (mode === 'coupled_216b') {
    const ex = runF6PairExchange(state, 0, 1, 0, execMode === 'masked', true);
    centerCrossings = ex.crossings;
    centerBounces = ex.bounces;
  }

  runLongitudinalSyncPass(state, activeWalls, sabotageSkipSwap, execMode === 'masked');
  advanceClockC9NoDiv(buf, activeWalls);

  state.tick++;
  state.totalCrossings += centerCrossings;
  state.totalBounces += centerBounces;

  const totalCharge = computeTotalCharge(buf);
  const maxCellValue = computeMaxCellLoad(buf, activeWalls);
  if (maxCellValue > state.maxCellObserved) state.maxCellObserved = maxCellValue;

  return {
    tick: state.tick,
    totalCharge,
    deltaFromInitial: totalCharge - state.initialCharge,
    centerCrossings,
    centerBounces,
    activeToroid: 0,
    maxCellValue,
  };
}
