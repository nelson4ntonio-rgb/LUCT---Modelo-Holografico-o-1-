/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * MOTOR POSICIONAL LUCT 108B / 90 + 18 / 72 Y SINCRONÍA 60/63 (VENTANA 420)
 * ----------------------------------------------------------------------------
 * - Crecimiento jerárquico sin reemplazar la célula base de 9 bytes:
 *     Nivel 0: 1 fila = 1 célula (9 bytes, Celula9B).
 *     Nivel 1: 12 células = 1 Contenedor108B (90 B activos + 18 B Celda 0 = 108 B).
 *     Nivel 2 (Modo 1A): 4 cuadrantes = 432 B (360 B activos + 72 B Celda 0 = 8 x 9 B).
 *     Nivel 3 (Modo 1B): 9 ciclos de 1A = 36 contenedores = 3888 B
 *              (3240 B activos = 360 células + 648 B libres = 72 células).
 * - Aritmética entera pura sin coma flotante en el bucle de actualización.
 * - Transferencia SWAP conservativa en Celda 0 (F6 <-> F7) -> Delta == 0 exacto.
 * - Espejo posicional del 9 (AB <-> BA, k = 1..10) sin multiplicación.
 * - Trayectoria 6k ± 1 con criba real de compuestos (quiebre inicial en k = 4: 23 huérfano, 25 = 5x5).
 */

export const LUCT_POS_CELL_BYTES = 9;
export const LUCT_POS_ROWS_PER_CONTAINER = 12;
export const LUCT_POS_CONTAINER_BYTES = 108; // 12 * 9
export const LUCT_POS_ACTIVE_BYTES = 90;     // 10 * 9 (F1..F5, F8..F12)
export const LUCT_POS_CELL0_BYTES = 18;      // 2 * 9  (F6, F7)
export const LUCT_POS_QUADRANTS = 4;
export const LUCT_POS_1A_BYTES = 432;        // 4 * 108 = 360 + 72
export const LUCT_POS_1A_ACTIVE_BYTES = 360; // 4 * 90
export const LUCT_POS_1A_FREE_BYTES = 72;    // 4 * 18 = 8 * 9
export const LUCT_POS_1B_CYCLES = 9;
export const LUCT_POS_1B_CONTAINERS = 36;    // 4 * 9
export const LUCT_POS_1B_BYTES = 3888;       // 36 * 108 = 3240 + 648
export const LUCT_POS_1B_ACTIVE_CELLS = 360; // 360 * 9 = 3240 B
export const LUCT_POS_1B_FREE_CELLS = 72;    // 72 * 9  = 648 B
export const LUCT_POS_CYCLE_SCREEN = 20;     // 60 / 3
export const LUCT_POS_CYCLE_TORUS = 21;      // 63 / 3
export const LUCT_POS_LCM_WINDOW = 420;      // lcm(20, 21)
export const LUCT_POS_CAMPO15_MASK = 0x0f;   // 64 - 49 = 15

export type PositionalScaleMode = '1A' | '1B';
export type PositionalPivotMode = '2A' | '2B';
export type PositionalCrossingMode = 'direct' | 'respiro_55';
export const LUCT_POS_HEMISPHERE_CEILING = 54;
export const LUCT_POS_MOTHER_FLOOR = 56;

// Offsets dentro de Celula9B (9 bytes exactos)
const OFF_X = 0; // int16
const OFF_Y = 2; // int16
const OFF_Z = 4; // int16 (carga conservada entera del registro)
const OFF_MATERIAL = 6; // uint8
const OFF_DENSIDAD = 7; // uint8
const OFF_FASE = 8; // uint8 (C9 mod 7)

export interface Mirror9Entry {
  readonly k: number;
  readonly mirrorK: number;
  readonly leftPair: string;
  readonly rightPair: string;
  readonly leftVal: number;
  readonly rightVal: number;
  readonly extremesSum: number;
  readonly innerSum: number;
  readonly totalExtremesPlusInner: number;
  readonly pairSum99: number;
  readonly signedDiff: number;
  readonly isPivotInversion: boolean;
}

/**
 * Tabla fija del Espejo Posicional del 9 (AB <-> BA para k = 1..10),
 * sin ejecutar multiplicaciones en tiempo de paso:
 * k=1..5: diferencias 81, 63, 45, 27, 9
 * k=6..10: inversión espejo -9, -27, -45, -63, -81 en pivote 45 <-> 54.
 */
export const MIRROR_9_TABLE: readonly Mirror9Entry[] = Object.freeze([
  { k: 1, mirrorK: 10, leftPair: '09', rightPair: '90', leftVal: 9, rightVal: 90, extremesSum: 0, innerSum: 18, totalExtremesPlusInner: 18, pairSum99: 99, signedDiff: 81, isPivotInversion: false },
  { k: 2, mirrorK: 9, leftPair: '18', rightPair: '81', leftVal: 18, rightVal: 81, extremesSum: 2, innerSum: 16, totalExtremesPlusInner: 18, pairSum99: 99, signedDiff: 63, isPivotInversion: false },
  { k: 3, mirrorK: 8, leftPair: '27', rightPair: '72', leftVal: 27, rightVal: 72, extremesSum: 4, innerSum: 14, totalExtremesPlusInner: 18, pairSum99: 99, signedDiff: 45, isPivotInversion: false },
  { k: 4, mirrorK: 7, leftPair: '36', rightPair: '63', leftVal: 36, rightVal: 63, extremesSum: 6, innerSum: 12, totalExtremesPlusInner: 18, pairSum99: 99, signedDiff: 27, isPivotInversion: false },
  { k: 5, mirrorK: 6, leftPair: '45', rightPair: '54', leftVal: 45, rightVal: 54, extremesSum: 8, innerSum: 10, totalExtremesPlusInner: 18, pairSum99: 99, signedDiff: 9, isPivotInversion: true },
  { k: 6, mirrorK: 5, leftPair: '54', rightPair: '45', leftVal: 54, rightVal: 45, extremesSum: 10, innerSum: 8, totalExtremesPlusInner: 18, pairSum99: 99, signedDiff: -9, isPivotInversion: true },
  { k: 7, mirrorK: 4, leftPair: '63', rightPair: '36', leftVal: 63, rightVal: 36, extremesSum: 12, innerSum: 6, totalExtremesPlusInner: 18, pairSum99: 99, signedDiff: -27, isPivotInversion: false },
  { k: 8, mirrorK: 3, leftPair: '72', rightPair: '27', leftVal: 72, rightVal: 27, extremesSum: 14, innerSum: 4, totalExtremesPlusInner: 18, pairSum99: 99, signedDiff: -45, isPivotInversion: false },
  { k: 9, mirrorK: 2, leftPair: '81', rightPair: '18', leftVal: 81, rightVal: 18, extremesSum: 16, innerSum: 2, totalExtremesPlusInner: 18, pairSum99: 99, signedDiff: -63, isPivotInversion: false },
  { k: 10, mirrorK: 1, leftPair: '90', rightPair: '09', leftVal: 90, rightVal: 9, extremesSum: 18, innerSum: 0, totalExtremesPlusInner: 18, pairSum99: 99, signedDiff: -81, isPivotInversion: false },
]);

export interface PositionalRowSnapshot {
  rowIndex: number;      // 1..12 (F1..F12)
  region: 'ACTIVO_SUP' | 'CELDA0_SUP' | 'CELDA0_INF' | 'ACTIVO_INF';
  zLoad: number;
  material: number;
  densidad: number;
  faseMod7: number;
}

export interface PositionalTickTraceRow {
  tick: number;
  scaleMode: PositionalScaleMode;
  pivotMode: PositionalPivotMode;
  crossingMode: PositionalCrossingMode;
  quadrant: number;
  s0: number;
  vdDiv8: number;
  rMod8: number;
  pivotTriggered: boolean;
  routeFactorLabel: '3/2' | '10/7';
  faseMod7: number;
  clock20: number;
  clock21: number;
  windowClosed420: boolean;
  activeLoad90B: number;
  cell0Load18B: number;
  f6TransitLoad9B: number;
  f7GuardBytesSum: number;
  totalLoad108B: number;
  deltaT0: number;
  mirrorK: number;
  mirrorLeft: string;
  mirrorRight: string;
  mirrorDiff: number;
  support72Accum: number;
  transitStateCode: 0 | 54 | 55 | 56;
  zShadowDeploys: number;
  crossings54_55_56: number;
}

export interface PositionalNegativeControlsReport {
  cn1SwapBreakDetected: boolean;
  cn1DeltaOnBreak: number;
  cn2ZeroCarry8x9MaxCol: number;
  cn2Carry3x3MaxCol: number;
  cn2CarryDetected: boolean;
  cn3Tick419Clock20: number;
  cn3Tick419Clock21: number;
  cn3Tick420Clock20: number;
  cn3Tick420Clock21: number;
  cn3MisalignmentDetected: boolean;
  cn4GuardViolationDetected: boolean;
  cn4F7ByteSumOnBreak: number;
  cn5ExtraBitDetected: boolean;
  cn5DeltaOnExtraBit: number;
  cn5TransitionRejected: boolean;
  allPassed: boolean;
}

export interface Positional108bState {
  scaleMode: PositionalScaleMode;
  pivotMode: PositionalPivotMode;
  crossingMode: PositionalCrossingMode;
  containerCount: number;
  buffer: Uint8Array;
  view: DataView;
  tickCount: number;
  quadrant: number;      // 0..3
  cycleIndex: number;    // 0..8 en modo 1B, siempre 0 en modo 1A
  clock20: number;       // 0..19
  clock21: number;       // 0..20
  window420Count: number;
  mirrorIdx0to9: number; // 0..9 -> k = 1..10
  s0Register: number;
  initialTotalLoad: number;
  currentTotalLoad: number;
  activeLoadSum: number;
  cell0LoadSum: number;
  f6TransitLoadSum: number;
  f7GuardLoadSum: number;
  f7GuardByteSum: number;
  maxF7ByteSumObserved: number;
  f7GuardZeroAllTicks: boolean;
  exact1TickDelayVerified: boolean;
  support72Accum: number;
  pivotHits: number;
  p5OverflowEvents: number;
  swapCount: number;
  respiro55Events: number;
  crossings54_55_56: number;
  zShadowDeploys: number;
  lastTransitStatusCode: 0 | 54 | 55 | 56;
  transitState: Uint8Array;
  transitPacket: Int16Array;
  transitSupToInf: Uint8Array;
  transitEntryTick: Int32Array;
  lastRouteLabel: '3/2' | '10/7';
  lastVdDiv8: number;
  lastRMod8: number;
  lastWindowClosed420: boolean;
  traceHistory: PositionalTickTraceRow[];
}

export interface Mod6SieveStep {
  k: number;
  minusCand: number;   // 6k - 1
  plusCand: number;    // 6k + 1
  minusPrime: boolean;
  plusPrime: boolean;
  naiveX: number;
  naiveY: number;
  sieveX: number;
  sieveY: number;
  isFirstInflection: boolean; // k = 4: 23 primo huerfano, 25 = 5x5 compuesto
}

export function isPrimeInt(n: number): boolean {
  const v = n | 0;
  if (v < 2) return false;
  if (v === 2 || v === 3) return true;
  if ((v & 1) === 0 || v % 3 === 0) return false;
  for (let d = 5; (d * d) <= v; d += 6) {
    if (v % d === 0 || v % (d + 2) === 0) return false;
  }
  return true;
}

/**
 * Calcula la trayectoria comparativa 6k ± 1:
 * - Recta sin criba: siempre (+1X, +1Y) en cada bloque k.
 * - Curva real con criba: +1X solo si 6k-1 es primo, +1Y solo si 6k+1 es primo.
 * El primer quiebre ocurre exactamente en k = 4: 23 es primo y 25 = 5x5 es compuesto -> (4, 3).
 */
export function computeMod6SieveTrajectory(maxK: number): Mod6SieveStep[] {
  const safeMaxK = Math.max(1, Math.min(240, maxK | 0));
  const out: Mod6SieveStep[] = [];
  let naiveX = 0;
  let naiveY = 0;
  let sieveX = 0;
  let sieveY = 0;

  for (let k = 1; k <= safeMaxK; k++) {
    const minusCand = 6 * k - 1;
    const plusCand = 6 * k + 1;
    const minusPrime = isPrimeInt(minusCand);
    const plusPrime = isPrimeInt(plusCand);

    naiveX += 1;
    naiveY += 1;
    if (minusPrime) sieveX += 1;
    if (plusPrime) sieveY += 1;

    out.push({
      k,
      minusCand,
      plusCand,
      minusPrime,
      plusPrime,
      naiveX,
      naiveY,
      sieveX,
      sieveY,
      isFirstInflection: k === 4 && minusPrime && !plusPrime,
    });
  }

  return out;
}

function getContainerBase(containerIndex: number): number {
  return (containerIndex * LUCT_POS_CONTAINER_BYTES) | 0;
}

function getRowOffset(containerIndex: number, rowIndex0to11: number): number {
  return (getContainerBase(containerIndex) + rowIndex0to11 * LUCT_POS_CELL_BYTES) | 0;
}

function recomputeLoadSums(state: Positional108bState): {
  activeSum: number;
  cell0Sum: number;
  f6Sum: number;
  f7Sum: number;
  f7ByteSum: number;
  totalSum: number;
} {
  let activeSum = 0;
  let f6Sum = 0;
  let f7Sum = 0;
  let f7ByteSum = 0;
  const view = state.view;
  const buffer = state.buffer;
  const count = state.containerCount;

  for (let c = 0; c < count; c++) {
    for (let r = 0; r < LUCT_POS_ROWS_PER_CONTAINER; r++) {
      const off = getRowOffset(c, r);
      const z = view.getInt16(off + OFF_Z, true);
      if (r === 5) {
        f6Sum += z;
      } else if (r === 6) {
        f7Sum += z;
        for (let b = 0; b < LUCT_POS_CELL_BYTES; b++) {
          f7ByteSum += buffer[off + b];
        }
      } else {
        activeSum += z;
      }
    }
  }

  const cell0Sum = f6Sum + f7Sum;
  return {
    activeSum,
    cell0Sum,
    f6Sum,
    f7Sum,
    f7ByteSum,
    totalSum: activeSum + cell0Sum,
  };
}

export function verifyF7GuardBytesZero(state: Positional108bState): {
  f7ByteSum: number;
  f7LoadSum: number;
  nonZeroContainers: number;
  isIsolated: boolean;
} {
  let f7ByteSum = 0;
  let f7LoadSum = 0;
  let nonZeroContainers = 0;
  for (let c = 0; c < state.containerCount; c++) {
    const f7Off = getRowOffset(c, 6);
    f7LoadSum += state.view.getInt16(f7Off + OFF_Z, true);
    let boxBytes = 0;
    for (let b = 0; b < LUCT_POS_CELL_BYTES; b++) {
      boxBytes += state.buffer[f7Off + b];
    }
    f7ByteSum += boxBytes;
    if (boxBytes !== 0) nonZeroContainers++;
  }
  return {
    f7ByteSum,
    f7LoadSum,
    nonZeroContainers,
    isIsolated: f7ByteSum === 0 && f7LoadSum === 0,
  };
}

/**
 * Crea e inicializa el Motor Posicional 108B en escala 1A (4 cuadrantes = 432 B)
 * o 1B (9 ciclos = 36 contenedores = 3888 B), con modo de cruce directo o
 * respiro temporal 54 -> 55 -> 56 + guarda F7 = 0x00.
 */
export function createPositional108bState(options?: {
  scaleMode?: PositionalScaleMode;
  pivotMode?: PositionalPivotMode;
  crossingMode?: PositionalCrossingMode;
  initialS0?: number;
}): Positional108bState {
  const scaleMode: PositionalScaleMode = options?.scaleMode ?? '1A';
  const pivotMode: PositionalPivotMode = options?.pivotMode ?? '2A';
  const crossingMode: PositionalCrossingMode = options?.crossingMode ?? 'direct';
  const containerCount =
    scaleMode === '1B' ? LUCT_POS_1B_CONTAINERS : LUCT_POS_QUADRANTS;
  const byteLength = containerCount * LUCT_POS_CONTAINER_BYTES;
  const buffer = new Uint8Array(byteLength);
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const s0 = ((options?.initialS0 ?? 40) | 0) & 0xff;

  // Inicializar cada Contenedor108B con 12 filas x 9 bytes:
  // En modo 'respiro_55': F7 (offsets 054..062) permanece estrictamente 0x00 (9 bytes libres),
  // F6 inicia como búfer de tránsito vacío (z = 0) y F5/F8 arrancan en Techo 54 (2*54 + 8*36 = 396).
  for (let c = 0; c < containerCount; c++) {
    for (let r = 0; r < LUCT_POS_ROWS_PER_CONTAINER; r++) {
      const off = getRowOffset(c, r);
      if (crossingMode === 'respiro_55') {
        if (r === 6) {
          // F7: Canal de guarda SIEMPRE LIBRE (9 bytes = 0x00)
          buffer.fill(0, off, off + LUCT_POS_CELL_BYTES);
          continue;
        }
        if (r === 5) {
          // F6: Soporte Base / Búfer de Tránsito (inicia vacío z = 0)
          view.setInt16(off + OFF_X, 0, true);
          view.setInt16(off + OFF_Y, 0, true);
          view.setInt16(off + OFF_Z, 0, true);
          buffer[off + OFF_MATERIAL] = (s0 + c * 3) & 0x7f;
          buffer[off + OFF_DENSIDAD] = 0;
          buffer[off + OFF_FASE] = c % 7;
          continue;
        }
        const isBoundaryActive = r === 4 || r === 7; // F5 y F8 en Techo 54
        const initLoad = isBoundaryActive ? LUCT_POS_HEMISPHERE_CEILING : 36;
        view.setInt16(off + OFF_X, c, true);
        view.setInt16(off + OFF_Y, r, true);
        view.setInt16(off + OFF_Z, initLoad, true);
        buffer[off + OFF_MATERIAL] = (s0 + c * 3 + r) & 0x7f;
        buffer[off + OFF_DENSIDAD] = initLoad & 0xff;
        buffer[off + OFF_FASE] = (c + r) % 7;
      } else {
        const isCell0 = r === 5 || r === 6;
        const initLoad = isCell0 ? 18 : 36; // 10*36 + 2*18 = 396 por contenedor
        view.setInt16(off + OFF_X, c, true);
        view.setInt16(off + OFF_Y, r, true);
        view.setInt16(off + OFF_Z, initLoad, true);
        buffer[off + OFF_MATERIAL] = (s0 + c * 3 + r) & 0x7f;
        buffer[off + OFF_DENSIDAD] = initLoad & 0xff;
        buffer[off + OFF_FASE] = (c + r) % 7;
      }
    }
  }

  const state: Positional108bState = {
    scaleMode,
    pivotMode,
    crossingMode,
    containerCount,
    buffer,
    view,
    tickCount: 0,
    quadrant: 0,
    cycleIndex: 0,
    clock20: 0,
    clock21: 0,
    window420Count: 0,
    mirrorIdx0to9: 0,
    s0Register: s0,
    initialTotalLoad: 0,
    currentTotalLoad: 0,
    activeLoadSum: 0,
    cell0LoadSum: 0,
    f6TransitLoadSum: 0,
    f7GuardLoadSum: 0,
    f7GuardByteSum: 0,
    maxF7ByteSumObserved: 0,
    f7GuardZeroAllTicks: true,
    exact1TickDelayVerified: true,
    support72Accum: 0,
    pivotHits: 0,
    p5OverflowEvents: 0,
    swapCount: 0,
    respiro55Events: 0,
    crossings54_55_56: 0,
    zShadowDeploys: 0,
    lastTransitStatusCode: 0,
    transitState: new Uint8Array(containerCount),
    transitPacket: new Int16Array(containerCount),
    transitSupToInf: new Uint8Array(containerCount),
    transitEntryTick: new Int32Array(containerCount),
    lastRouteLabel: '10/7',
    lastVdDiv8: s0 >> 3,
    lastRMod8: s0 & 0x07,
    lastWindowClosed420: false,
    traceHistory: [],
  };

  const sums = recomputeLoadSums(state);
  state.initialTotalLoad = sums.totalSum;
  state.currentTotalLoad = sums.totalSum;
  state.activeLoadSum = sums.activeSum;
  state.cell0LoadSum = sums.cell0Sum;
  state.f6TransitLoadSum = sums.f6Sum;
  state.f7GuardLoadSum = sums.f7Sum;
  state.f7GuardByteSum = sums.f7ByteSum;
  state.maxF7ByteSumObserved = sums.f7ByteSum;
  state.f7GuardZeroAllTicks = sums.f7ByteSum === 0;
  return state;
}

/**
 * Avanza exactamente `steps` ticks deterministas enteros sobre el Motor Posicional 108B.
 * - Cero coma flotante en el bucle.
 * - SWAP conservativo entre F6 (Celda 0 Sup) y F7 (Celda 0 Inf), y acople de 4 cuadrantes.
 * - `injectSwapBreak` permite probar el Control Negativo CN1 (ruptura de SWAP).
 */
export function stepPositional108b(
  state: Positional108bState,
  steps = 1,
  options?: {
    injectSwapBreak?: boolean;
    injectGuardF7Violation?: boolean;
    injectExtraBitAt55?: boolean;
    keepTrace?: boolean;
  }
): void {
  const { buffer, view } = state;
  const nSteps = Math.max(0, steps | 0);
  const injectBreak = options?.injectSwapBreak === true;
  const injectF7Break = options?.injectGuardF7Violation === true;
  const injectExtraBit55 = options?.injectExtraBitAt55 === true;
  const keepTrace = options?.keepTrace !== false;
  const usePivot2B = state.pivotMode === '2B';
  const useRespiro55 = state.crossingMode === 'respiro_55';

  for (let s = 0; s < nSteps; s++) {
    const q = state.quadrant;
    const cIdx = (state.cycleIndex * LUCT_POS_QUADRANTS + q) | 0;
    const nextTickNumber = state.tickCount + 1;

    const s0 = state.s0Register & 0xff;
    const vdDiv8 = (s0 >> 3) & 0x1f;
    const rMod8 = s0 & 0x07;
    const isPivot = usePivot2B ? (vdDiv8 & 0x07) === 5 : (s0 & 0x3f) === 40;
    if (isPivot) state.pivotHits++;

    const mirror = MIRROR_9_TABLE[state.mirrorIdx0to9];
    const supToInf = mirror.signedDiff > 0;
    let deltaSwap = 0;
    let traceFaseMod7 = 0;

    if (useRespiro55) {
      let tickStatusCode: 0 | 54 | 55 | 56 = 0;

      // PASO A (55 -> 56): Liberar exactamente 1 tick después cualquier paquete retenido en F6
      for (let c = 0; c < state.containerCount; c++) {
        if (state.transitState[c] === 55) {
          if (nextTickNumber - state.transitEntryTick[c] !== 1) {
            state.exact1TickDelayVerified = false;
          }
          const cF6Off = getRowOffset(c, 5);
          // Reloj C9 mod 7 branchless en F6 durante liberación
          const fn = (buffer[cF6Off + OFF_FASE] + 1) & 0xff;
          const ge7c = (6 - fn) >>> 31;
          buffer[cF6Off + OFF_FASE] = fn & ~(-ge7c | 0);

          const packet = state.transitPacket[c];
          const toInf = state.transitSupToInf[c] === 1;
          const recvActiveOff = getRowOffset(c, toInf ? 7 : 4); // F8 o F5
          const adjActiveOff = getRowOffset(c, toInf ? 8 : 3);  // F9 o F4 (mismo hemisferio)

          const f6Cur = view.getInt16(cF6Off + OFF_Z, true);
          view.setInt16(cF6Off + OFF_Z, f6Cur - packet, true);
          buffer[cF6Off + OFF_DENSIDAD] = Math.min(255, Math.max(0, f6Cur - packet));

          let nextRecvZ = view.getInt16(recvActiveOff + OFF_Z, true) + packet;
          // Piso Cerrado 56 (Contenedor Madre 7 x 8): si excede 56, operador 56 + 1 al anillo del mismo hemisferio
          if (nextRecvZ > LUCT_POS_MOTHER_FLOOR) {
            const overflow = nextRecvZ - LUCT_POS_MOTHER_FLOOR;
            nextRecvZ = LUCT_POS_MOTHER_FLOOR;
            const curAdj = view.getInt16(adjActiveOff + OFF_Z, true);
            view.setInt16(adjActiveOff + OFF_Z, curAdj + overflow, true);
            buffer[adjActiveOff + OFF_DENSIDAD] = Math.min(255, curAdj + overflow);
            state.p5OverflowEvents++;
          }
          view.setInt16(recvActiveOff + OFF_Z, nextRecvZ, true);
          buffer[recvActiveOff + OFF_DENSIDAD] = Math.min(255, Math.max(0, nextRecvZ));

          state.transitPacket[c] = 0;
          state.transitState[c] = 56;
          state.crossings54_55_56++;
          tickStatusCode = 56;
        } else if (state.transitState[c] === 56) {
          state.transitState[c] = 0;
        }
      }

      // PASO B (54 -> 55): En el cuadrante activo cIdx, todo cruce entre hemisferios entra a F6
      // (F7 permanece 0x00 intacto) y queda retenido exactamente 1 tick de reloj.
      const f5Off = getRowOffset(cIdx, 4);
      const f6Off = getRowOffset(cIdx, 5);
      const f7Off = getRowOffset(cIdx, 6);
      const f8Off = getRowOffset(cIdx, 7);

      const fNext = (buffer[f6Off + OFF_FASE] + 1) & 0xff;
      const ge7 = (6 - fNext) >>> 31;
      traceFaseMod7 = fNext & ~(-ge7 | 0);
      buffer[f6Off + OFF_FASE] = traceFaseMod7;

      const emitActiveOff = supToInf ? f5Off : f8Off;
      const feedActiveOff = getRowOffset(cIdx, supToInf ? 3 : 8); // F4 o F9 (mismo hemisferio)
      const recvDirectOff = supToInf ? f8Off : f5Off;

      // Recirculación interna en el mismo hemisferio para mantener alimentación hacia Techo 54
      let emitZ = view.getInt16(emitActiveOff + OFF_Z, true);
      const feedZ = view.getInt16(feedActiveOff + OFF_Z, true);
      if (emitZ < LUCT_POS_HEMISPHERE_CEILING && feedZ > 24) {
        const pull = Math.min(LUCT_POS_HEMISPHERE_CEILING - emitZ, (feedZ - 18) >> 1);
        if (pull > 0) {
          view.setInt16(feedActiveOff + OFF_Z, feedZ - pull, true);
          buffer[feedActiveOff + OFF_DENSIDAD] = Math.min(255, feedZ - pull);
          emitZ += pull;
          view.setInt16(emitActiveOff + OFF_Z, emitZ, true);
          buffer[emitActiveOff + OFF_DENSIDAD] = Math.min(255, emitZ);
        }
      }

      const baseFlux = (rMod8 + 1) & 0x0f;
      const rawScaled = isPivot ? (baseFlux * 3) >> 1 : ((baseFlux * 10) / 7) | 0;
      deltaSwap = rawScaled & LUCT_POS_CAMPO15_MASK;
      if (deltaSwap > emitZ) deltaSwap = emitZ > 0 ? emitZ : 0;

      if (deltaSwap > 0) {
        if (injectF7Break) {
          // Control Negativo CN4: violación directa F5 <-> F8 escribiendo en F7 (rompe aislamiento 0x00)
          view.setInt16(emitActiveOff + OFF_Z, emitZ - deltaSwap, true);
          const curRecv = view.getInt16(recvDirectOff + OFF_Z, true);
          view.setInt16(recvDirectOff + OFF_Z, curRecv + deltaSwap, true);
          view.setInt16(f7Off + OFF_Z, deltaSwap, true);
          buffer[f7Off + OFF_MATERIAL] = 0x55;
        } else {
          // Entrada a F6 (Estado 55 - Respiro Temporal de 1 tick): no salta directo a F8/F5
          view.setInt16(emitActiveOff + OFF_Z, emitZ - deltaSwap, true);
          buffer[emitActiveOff + OFF_DENSIDAD] = Math.min(255, Math.max(0, emitZ - deltaSwap));

          // CN5 (si está activo): agrega +1 unidad de carga en vez de respiro puro
          const extraBit = injectExtraBit55 ? 1 : 0;
          const f6NewZ = view.getInt16(f6Off + OFF_Z, true) + deltaSwap + extraBit;
          view.setInt16(f6Off + OFF_Z, f6NewZ, true);
          buffer[f6Off + OFF_DENSIDAD] = Math.min(255, Math.max(0, f6NewZ));

          // Despliegue del eje Z (profundidad/sombra en F6.x) sin sumar masa de carga
          const nextShadow = (view.getInt16(f6Off + OFF_X, true) + 1) & 0x7fff;
          view.setInt16(f6Off + OFF_X, nextShadow, true);
          state.zShadowDeploys++;

          state.transitState[cIdx] = 55;
          state.transitPacket[cIdx] = deltaSwap + extraBit;
          state.transitSupToInf[cIdx] = supToInf ? 1 : 0;
          state.transitEntryTick[cIdx] = nextTickNumber;
          state.respiro55Events++;
          state.swapCount++;
          tickStatusCode = 55;
        }
      } else if (emitZ >= LUCT_POS_HEMISPHERE_CEILING && tickStatusCode === 0) {
        tickStatusCode = 54;
      }

      state.lastTransitStatusCode = tickStatusCode;

      // Verificar invariante de aislamiento F7 = 0x00 en todos los contenedores
      const f7Check = verifyF7GuardBytesZero(state);
      state.f7GuardByteSum = f7Check.f7ByteSum;
      state.f7GuardLoadSum = f7Check.f7LoadSum;
      if (f7Check.f7ByteSum > state.maxF7ByteSumObserved) {
        state.maxF7ByteSumObserved = f7Check.f7ByteSum;
      }
      if (!f7Check.isIsolated) {
        state.f7GuardZeroAllTicks = false;
      }
    } else {
      // MODO DIRECTO ORIGINAL (SWAP en Celda 0 F6 <-> F7)
      const f6Off = getRowOffset(cIdx, 5);
      const f7Off = getRowOffset(cIdx, 6);

      const fNext = (buffer[f6Off + OFF_FASE] + 1) & 0xff;
      const ge7 = (6 - fNext) >>> 31;
      const maskReset = -ge7 | 0;
      traceFaseMod7 = fNext & ~maskReset;
      buffer[f6Off + OFF_FASE] = traceFaseMod7;
      buffer[f7Off + OFF_FASE] = traceFaseMod7;

      const activeSupOff = getRowOffset(cIdx, 4);
      const activeInfOff = getRowOffset(cIdx, 7);

      const emitterOff = supToInf ? f6Off : f7Off;
      const receiverOff = supToInf ? f7Off : f6Off;
      const outerEmitterOff = supToInf ? activeSupOff : activeInfOff;
      const outerReceiverOff = supToInf ? activeInfOff : activeSupOff;

      const emitterLoad = view.getInt16(emitterOff + OFF_Z, true);
      const outerEmitterLoad = view.getInt16(outerEmitterOff + OFF_Z, true);

      const baseFlux = (rMod8 + 1) & 0x0f;
      const rawScaled = isPivot ? (baseFlux * 3) >> 1 : ((baseFlux * 10) / 7) | 0;
      deltaSwap = rawScaled & LUCT_POS_CAMPO15_MASK;

      if (outerEmitterLoad > 56) {
        state.p5OverflowEvents++;
        const pushActive = Math.min(outerEmitterLoad - 36, deltaSwap + 1);
        if (pushActive > 0) {
          view.setInt16(outerEmitterOff + OFF_Z, outerEmitterLoad - pushActive, true);
          view.setInt16(emitterOff + OFF_Z, emitterLoad + pushActive, true);
        }
      }

      const curEmit = view.getInt16(emitterOff + OFF_Z, true);
      if (deltaSwap > curEmit) deltaSwap = curEmit > 0 ? curEmit : 0;

      if (deltaSwap > 0) {
        view.setInt16(emitterOff + OFF_Z, curEmit - deltaSwap, true);
        if (!injectBreak) {
          const curRecv = view.getInt16(receiverOff + OFF_Z, true);
          view.setInt16(receiverOff + OFF_Z, curRecv + deltaSwap, true);
        }
        state.swapCount++;
      }

      const curRecvAfter = view.getInt16(receiverOff + OFF_Z, true);
      const returnFlux = curRecvAfter > 24 ? ((curRecvAfter - 18) >> 1) : 0;
      if (returnFlux > 0) {
        view.setInt16(receiverOff + OFF_Z, curRecvAfter - returnFlux, true);
        const curOuterRecv = view.getInt16(outerReceiverOff + OFF_Z, true);
        view.setInt16(outerReceiverOff + OFF_Z, curOuterRecv + returnFlux, true);
      }

      buffer[f6Off + OFF_DENSIDAD] = Math.min(255, Math.max(0, view.getInt16(f6Off + OFF_Z, true)));
      buffer[f7Off + OFF_DENSIDAD] = Math.min(255, Math.max(0, view.getInt16(f7Off + OFF_Z, true)));
      state.lastTransitStatusCode = 0;
    }

    // 4. Cierre de cuadrante, acumulador de soporte de 72 bytes y relojes 20/21 (420)
    state.tickCount++;
    state.support72Accum =
      ((state.support72Accum + LUCT_POS_CELL0_BYTES) % LUCT_POS_1A_FREE_BYTES) ||
      LUCT_POS_1A_FREE_BYTES;

    const n20 = state.clock20 + 1;
    const hit20 = (19 - n20) >>> 31;
    state.clock20 = n20 & ~(-hit20 | 0);

    const n21 = state.clock21 + 1;
    const hit21 = (20 - n21) >>> 31;
    state.clock21 = n21 & ~(-hit21 | 0);

    const closed420 = state.clock20 === 0 && state.clock21 === 0;
    if (closed420) {
      state.window420Count++;
    }
    state.lastWindowClosed420 = closed420;
    state.lastRouteLabel = isPivot ? '3/2' : '10/7';
    state.lastVdDiv8 = vdDiv8;
    state.lastRMod8 = rMod8;

    state.s0Register = (state.s0Register + 7 + (deltaSwap & 0x03)) & 0xff;
    state.quadrant = (q + 1) & 0x03;
    if (state.quadrant === 0 && state.scaleMode === '1B') {
      state.cycleIndex = (state.cycleIndex + 1) % LUCT_POS_1B_CYCLES;
    }
    state.mirrorIdx0to9 = (state.mirrorIdx0to9 + 1) % 10;

    if (keepTrace && (s === nSteps - 1 || state.tickCount <= 16 || closed420 || s % 35 === 0)) {
      const sums = recomputeLoadSums(state);
      state.activeLoadSum = sums.activeSum;
      state.cell0LoadSum = sums.cell0Sum;
      state.f6TransitLoadSum = sums.f6Sum;
      state.f7GuardLoadSum = sums.f7Sum;
      state.f7GuardByteSum = sums.f7ByteSum;
      state.currentTotalLoad = sums.totalSum;

      state.traceHistory.push({
        tick: state.tickCount,
        scaleMode: state.scaleMode,
        pivotMode: state.pivotMode,
        crossingMode: state.crossingMode,
        quadrant: q,
        s0,
        vdDiv8,
        rMod8,
        pivotTriggered: isPivot,
        routeFactorLabel: isPivot ? '3/2' : '10/7',
        faseMod7: traceFaseMod7,
        clock20: state.clock20,
        clock21: state.clock21,
        windowClosed420: closed420,
        activeLoad90B: sums.activeSum,
        cell0Load18B: sums.cell0Sum,
        f6TransitLoad9B: sums.f6Sum,
        f7GuardBytesSum: sums.f7ByteSum,
        totalLoad108B: sums.totalSum,
        deltaT0: sums.totalSum - state.initialTotalLoad,
        mirrorK: mirror.k,
        mirrorLeft: mirror.leftPair,
        mirrorRight: mirror.rightPair,
        mirrorDiff: mirror.signedDiff,
        support72Accum: state.support72Accum,
        transitStateCode: state.lastTransitStatusCode,
        zShadowDeploys: state.zShadowDeploys,
        crossings54_55_56: state.crossings54_55_56,
      });
      if (state.traceHistory.length > 240) {
        state.traceHistory.shift();
      }
    }
  }

  const finalSums = recomputeLoadSums(state);
  state.activeLoadSum = finalSums.activeSum;
  state.cell0LoadSum = finalSums.cell0Sum;
  state.f6TransitLoadSum = finalSums.f6Sum;
  state.f7GuardLoadSum = finalSums.f7Sum;
  state.f7GuardByteSum = finalSums.f7ByteSum;
  state.currentTotalLoad = finalSums.totalSum;
}

/** Devuelve las 12 filas del contenedor activo para inspección visual en UI */
export function getActiveContainerRows(
  state: Positional108bState,
  containerIndex = 0
): PositionalRowSnapshot[] {
  const safeC = Math.max(0, Math.min(state.containerCount - 1, containerIndex | 0));
  const rows: PositionalRowSnapshot[] = [];
  for (let r = 0; r < LUCT_POS_ROWS_PER_CONTAINER; r++) {
    const off = getRowOffset(safeC, r);
    const region: PositionalRowSnapshot['region'] =
      r < 5
        ? 'ACTIVO_SUP'
        : r === 5
        ? 'CELDA0_SUP'
        : r === 6
        ? 'CELDA0_INF'
        : 'ACTIVO_INF';
    rows.push({
      rowIndex: r + 1,
      region,
      zLoad: state.view.getInt16(off + OFF_Z, true),
      material: state.buffer[off + OFF_MATERIAL],
      densidad: state.buffer[off + OFF_DENSIDAD],
      faseMod7: state.buffer[off + OFF_FASE],
    });
  }
  return rows;
}

/** Verifica máximo por columna en convolución binaria (0 acarreo si maxCol <= 1) */
function maxBinaryConvolutionCol(a: number, b: number): number {
  let maxCol = 0;
  for (let k = 0; k < 16; k++) {
    let sum = 0;
    for (let i = 0; i <= k; i++) {
      const bitA = (a >>> i) & 1;
      const bitB = (b >>> (k - i)) & 1;
      sum += bitA & bitB;
    }
    if (sum > maxCol) maxCol = sum;
  }
  return maxCol;
}

/**
 * Ejecuta los 5 Controles Negativos obligatorios CN1–CN5 sobre el motor real:
 * - CN1: ruptura de reinyección SWAP en Celda 0 -> debe detectar Delta != 0.
 * - CN2: producto fuera de zero-carry (3 x 3 frente a 8 x 9) -> maxCol > 1.
 * - CN3: desalineación temporal en tick 419 frente a cierre exacto en tick 420.
 * - CN4: violación de guarda F7 (toque directo F5 <-> F8 o escritura en F7) -> F7 != 0.
 * - CN5: inyección de +1 unidad de carga en paso 55 en lugar de retardo de 1 tick -> Delta != 0.
 */
export function runPositionalNegativeControls(): PositionalNegativeControlsReport {
  // CN1: ruptura de SWAP
  const cn1Sim = createPositional108bState({ scaleMode: '1A', pivotMode: '2A', initialS0: 40 });
  stepPositional108b(cn1Sim, 10, { injectSwapBreak: true, keepTrace: false });
  const cn1Delta = cn1Sim.currentTotalLoad - cn1Sim.initialTotalLoad;
  const cn1SwapBreakDetected = cn1Delta !== 0;

  // CN2: zero-carry 8x9 vs 3x3 con acarreo binario
  const cn2ZeroCarry8x9MaxCol = maxBinaryConvolutionCol(8, 9);
  const cn2Carry3x3MaxCol = maxBinaryConvolutionCol(3, 3);
  const cn2CarryDetected = cn2ZeroCarry8x9MaxCol === 1 && cn2Carry3x3MaxCol > 1;

  // CN3: tick 419 vs tick 420
  const cn3Sim = createPositional108bState({ scaleMode: '1A', pivotMode: '2A', initialS0: 40 });
  stepPositional108b(cn3Sim, 419, { keepTrace: false });
  const c20At419 = cn3Sim.clock20;
  const c21At419 = cn3Sim.clock21;
  stepPositional108b(cn3Sim, 1, { keepTrace: false });
  const c20At420 = cn3Sim.clock20;
  const c21At420 = cn3Sim.clock21;
  const cn3MisalignmentDetected =
    (c20At419 !== 0 || c21At419 !== 0) && c20At420 === 0 && c21At420 === 0;

  // CN4: Violación de guarda F7 (cruce directo F5 <-> F8 / escritura en F7 != 0)
  const cn4Sim = createPositional108bState({
    scaleMode: '1A',
    pivotMode: '2A',
    crossingMode: 'respiro_55',
    initialS0: 40,
  });
  stepPositional108b(cn4Sim, 1, { injectGuardF7Violation: true, keepTrace: false });
  const cn4Check = verifyF7GuardBytesZero(cn4Sim);
  const cn4GuardViolationDetected = !cn4Check.isIsolated && !cn4Sim.f7GuardZeroAllTicks;

  // CN5: Bit extra (+1) en el paso 55 en lugar de retardo puro -> Delta != 0 y rechazo
  const cn5Sim = createPositional108bState({
    scaleMode: '1A',
    pivotMode: '2A',
    crossingMode: 'respiro_55',
    initialS0: 40,
  });
  stepPositional108b(cn5Sim, 1, { injectExtraBitAt55: true, keepTrace: false });
  const cn5Delta = cn5Sim.currentTotalLoad - cn5Sim.initialTotalLoad;
  const cn5ExtraBitDetected = cn5Delta !== 0;
  const cn5TransitionRejected = cn5ExtraBitDetected;

  return {
    cn1SwapBreakDetected,
    cn1DeltaOnBreak: cn1Delta,
    cn2ZeroCarry8x9MaxCol,
    cn2Carry3x3MaxCol,
    cn2CarryDetected,
    cn3Tick419Clock20: c20At419,
    cn3Tick419Clock21: c21At419,
    cn3Tick420Clock20: c20At420,
    cn3Tick420Clock21: c21At420,
    cn3MisalignmentDetected,
    cn4GuardViolationDetected,
    cn4F7ByteSumOnBreak: cn4Check.f7ByteSum,
    cn5ExtraBitDetected,
    cn5DeltaOnExtraBit: cn5Delta,
    cn5TransitionRejected,
    allPassed:
      cn1SwapBreakDetected &&
      cn2CarryDetected &&
      cn3MisalignmentDetected &&
      cn4GuardViolationDetected &&
      cn5ExtraBitDetected,
  };
}

/** Genera el contenido determinista CSV para `motor_posicional_estados.csv` */
export function exportPositional108bCsv(
  state: Positional108bState,
  cnReport: PositionalNegativeControlsReport
): string {
  const lines: string[] = [
    'tick,escala,pivote_modo,modo_cruce,cuadrante,s0,vd_div8,r_mod8,pivote_activo,ruta,fase_mod7,reloj_20,reloj_21,ventana_420,carga_activos_90B,carga_celda0_18B,f6_transito_9B,f7_guarda_bytes,carga_total_108B,delta_t0,estado_54_55_56,sombra_z,cruces_54_55_56,espejo_k,espejo_izq,espejo_der,espejo_diff,soporte_72B_acumulado',
  ];

  for (const row of state.traceHistory) {
    lines.push(
      [
        row.tick,
        row.scaleMode,
        row.pivotMode,
        row.crossingMode,
        row.quadrant,
        row.s0,
        row.vdDiv8,
        row.rMod8,
        row.pivotTriggered ? 1 : 0,
        row.routeFactorLabel,
        row.faseMod7,
        row.clock20,
        row.clock21,
        row.windowClosed420 ? 1 : 0,
        row.activeLoad90B,
        row.cell0Load18B,
        row.f6TransitLoad9B,
        row.f7GuardBytesSum,
        row.totalLoad108B,
        row.deltaT0,
        row.transitStateCode,
        row.zShadowDeploys,
        row.crossings54_55_56,
        row.mirrorK,
        row.mirrorLeft,
        row.mirrorRight,
        row.mirrorDiff,
        row.support72Accum,
      ].join(',')
    );
  }

  lines.push('');
  lines.push('control_negativo,estado,detalle');
  lines.push(
    `CN1_ruptura_SWAP,${cnReport.cn1SwapBreakDetected ? 'DETECTADO' : 'FALLO'},delta=${cnReport.cn1DeltaOnBreak}`
  );
  lines.push(
    `CN2_acarreo_binario,${cnReport.cn2CarryDetected ? 'DETECTADO' : 'FALLO'},maxCol_8x9=${cnReport.cn2ZeroCarry8x9MaxCol}_maxCol_3x3=${cnReport.cn2Carry3x3MaxCol}`
  );
  lines.push(
    `CN3_desfase_419_vs_420,${cnReport.cn3MisalignmentDetected ? 'DETECTADO' : 'FALLO'},t419=(${cnReport.cn3Tick419Clock20}:${cnReport.cn3Tick419Clock21})_t420=(${cnReport.cn3Tick420Clock20}:${cnReport.cn3Tick420Clock21})`
  );
  lines.push(
    `CN4_violacion_guarda_F7,${cnReport.cn4GuardViolationDetected ? 'DETECTADO' : 'FALLO'},f7_byte_sum=${cnReport.cn4F7ByteSumOnBreak}`
  );
  lines.push(
    `CN5_bit_extra_paso_55,${cnReport.cn5ExtraBitDetected ? 'RECHAZADO' : 'FALLO'},delta=${cnReport.cn5DeltaOnExtraBit}`
  );

  return lines.join('\n');
}
