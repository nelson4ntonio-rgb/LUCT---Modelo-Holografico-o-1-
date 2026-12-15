/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Especificacion Unificada LUCT: Celula Hexagonal de 9 Bytes y Grilla de 108 B / 432 B.
 *
 * - Estructura fisica empaquetada 6 + 2 + 1 bit a bit:
 *     C1, C2, C4, C5, C7, C8 -> 6 sectores Z7* = {1, 3, 2, 6, 4, 5} (bits 0..5 carga 0..63, bits 6..7 flags)
 *     C3, C6                 -> 2 surcos de acoplamiento (umbral, bit 6 gate, bit 7 saturacion, carril mod 3)
 *     C9                     -> 1 surco temporal aislado (bits 0..2 reloj mod 7 sin DIV, bit 3 paridad, bits 4..7 mod 9)
 * - Modulo Maestro de Aduana IF en t = 0: 504 = 7 x 8 x 9 (7 reglas estrictas).
 * - Cero llamadas trigonometricas (0 Math.cos / Math.sin / rotateZ3D) y memoria plana Uint8Array(432).
 */

export const HEX_CELL_BYTES = 9;
export const HEX_ROWS = 12;
export const HEX_CONTAINER_BYTES = 108;
export const HEX_432_CONTAINERS = 4;
export const HEX_432_BYTES = 432;
export const HEX_SECTOR_MAX_CAP = 63;
export const HEX_PAYLOAD_MASK = 0x3f;
export const HEX_FLAG_MASK = 0xc0;
export const HEX_C3_GATE_BIT = 0x40;
export const HEX_C3_SAT_BIT = 0x80;
export const HEX_C9_CLK_MASK = 0x07;
export const HEX_C9_PARITY_BIT = 0x08;
export const HEX_C9_MOD9_MASK = 0xf0;

export const HEX_ROW_F1 = 0;
export const HEX_ROW_F5 = 4;
export const HEX_ROW_F6 = 5;
export const HEX_ROW_F7 = 6;
export const HEX_ROW_F8 = 7;
export const HEX_ROW_F12 = 11;
export const HEX_SECTORS = 6;
export const HEX_MASTER_MOD_504 = 504;

/** Offsets de bytes dentro de una HexCell9B para los 6 sectores Z7* (C1, C2, C4, C5, C7, C8) */
export const HEX_SECTOR_BYTE_OFF = new Uint8Array([0, 1, 3, 4, 6, 7]);

/** Potencias de 3 mod 7 generando Z7* = {1, 3, 2, 6, 4, 5} */
export const Z7_POWERS = new Uint8Array([1, 3, 2, 6, 4, 5]);

/** Rotacion discreta de retorno en F8 segun carril k mod 3 (sin angulos flotantes) */
export const HEX_LANE_RET_LUT: readonly (readonly [number, number, number])[] = [
  [3, 4, 5],
  [4, 5, 3],
  [5, 3, 4],
];

/** Tabla Z7* de colisiones de 64 entradas (6 bits de sectores ocupados) */
export const LUT_Z7_COLLISION6: Uint8Array = (() => {
  const lut = new Uint8Array(64);
  for (let m = 0; m < 64; m++) {
    let nxt = m;
    if (m === 0x09) nxt = 0x12;
    else if (m === 0x12) nxt = 0x24;
    else if (m === 0x24) nxt = 0x09;
    else if (m === 0x15) nxt = 0x2a;
    else if (m === 0x2a) nxt = 0x15;
    lut[m] = nxt;
  }
  return lut;
})();

export type GateDecision504 =
  | 'RANGO_INSUFICIENTE'
  | 'REPOSO_CIERRE_C9'
  | 'ENLACE_PERMEABLE_F6'
  | 'ENLACE_SATURADO'
  | 'ACTIVO_CONTRACCION'
  | 'ACTIVO_REDISTRIBUCION'
  | 'INCOMPATIBLE_CON_INSTRUMENTO';

export type PivotRuleMode = 'strict' | 'band';

export interface EntryGate504Input {
  n: number;
  sectorLoad: number;
  writesF7?: boolean;
  symmetryViolation?: boolean;
  occA?: number;
  occB?: number;
  requiresActiveFlow?: boolean;
  pivotMode?: PivotRuleMode;
}

export interface EntryGate504Result {
  n: number;
  cMod9: number;
  fDiv9: number;
  qDiv8: number;
  rMod8: number;
  tMod7: number;
  state504: number;
  decision: GateDecision504;
  admitted: boolean;
  gateBit: number;
  routeLabel: string;
  ruleIndex: number;
  pivotMode: PivotRuleMode;
}

/**
 * Aduana de entrada IF en 7, 8, 9 (unica vez en t = 0, Modulo Maestro 504 = 7 x 8 x 9).
 * Soporta dos lecturas documentadas del pivote (regla CV3):
 *   - 'strict': (N mod 64) == 40
 *   - 'band':   (Q mod 8) == 5, donde Q = N >> 3
 */
export function evaluateEntryGate504(input: EntryGate504Input): EntryGate504Result {
  const n = Math.trunc(input.n);
  const sectorLoad = Math.trunc(input.sectorLoad);
  const writesF7 = Boolean(input.writesF7);
  const symmetryViolation = Boolean(input.symmetryViolation);
  const occA = Math.trunc(input.occA ?? 0);
  const occB = Math.trunc(input.occB ?? 0);
  const requiresActiveFlow = Boolean(input.requiresActiveFlow);
  const pivotMode: PivotRuleMode = input.pivotMode ?? 'strict';

  if (n < 0 || sectorLoad < 0 || sectorLoad > HEX_SECTOR_MAX_CAP || writesF7 || symmetryViolation) {
    return {
      n,
      cMod9: 0,
      fDiv9: 0,
      qDiv8: 0,
      rMod8: 0,
      tMod7: 0,
      state504: 0,
      decision: 'RANGO_INSUFICIENTE',
      admitted: false,
      gateBit: 0,
      routeLabel: 'RECHAZO_EXACTITUD',
      ruleIndex: 1,
      pivotMode,
    };
  }

  const cMod9 = n % 9;
  const fDiv9 = (n / 9) | 0;
  const qDiv8 = n >>> 3;
  const rMod8 = n & 7;
  const tMod7 = n % 7;
  const state504 = n % HEX_MASTER_MOD_504;

  // Regla 2: cierre neutro 63 = 9 x 7 (solo si no se exige flujo activo)
  if (cMod9 === 0 && tMod7 === 0 && !requiresActiveFlow) {
    return {
      n,
      cMod9,
      fDiv9,
      qDiv8,
      rMod8,
      tMod7,
      state504,
      decision: 'REPOSO_CIERRE_C9',
      admitted: true,
      gateBit: 0,
      routeLabel: 'REPOSO_C9',
      ruleIndex: 2,
      pivotMode,
    };
  }

  // Reglas 3 y 4: surcos C3 o C6
  if (cMod9 === 3 || cMod9 === 6) {
    if (occA + occB <= HEX_SECTOR_MAX_CAP) {
      return {
        n,
        cMod9,
        fDiv9,
        qDiv8,
        rMod8,
        tMod7,
        state504,
        decision: 'ENLACE_PERMEABLE_F6',
        admitted: true,
        gateBit: 1,
        routeLabel: 'CRUCE_F6_GATE=1',
        ruleIndex: 3,
        pivotMode,
      };
    }
    return {
      n,
      cMod9,
      fDiv9,
      qDiv8,
      rMod8,
      tMod7,
      state504,
      decision: 'ENLACE_SATURADO',
      admitted: true,
      gateBit: 0,
      routeLabel: 'REBOTE_F6_GATE=0',
      ruleIndex: 4,
      pivotMode,
    };
  }

  // Reglas 5 y 6: ejes activos C in {1,2,4,5,7,8} y T in {1..6}
  if (cMod9 !== 0 && tMod7 !== 0) {
    const isPivot = pivotMode === 'band' ? (qDiv8 & 7) === 5 : (n & 63) === 40;
    if (isPivot) {
      return {
        n,
        cMod9,
        fDiv9,
        qDiv8,
        rMod8,
        tMod7,
        state504,
        decision: 'ACTIVO_CONTRACCION',
        admitted: true,
        gateBit: 1,
        routeLabel: '3/2 (CONTRACCION)',
        ruleIndex: 5,
        pivotMode,
      };
    }
    return {
      n,
      cMod9,
      fDiv9,
      qDiv8,
      rMod8,
      tMod7,
      state504,
      decision: 'ACTIVO_REDISTRIBUCION',
      admitted: true,
      gateBit: 1,
      routeLabel: '10/7 (REDISTRIBUCION)',
      ruleIndex: 6,
      pivotMode,
    };
  }

  // Regla 7: C == 0 o T == 0 cuando el regimen exige flujo activo continuo
  return {
    n,
    cMod9,
    fDiv9,
    qDiv8,
    rMod8,
    tMod7,
    state504,
    decision: 'INCOMPATIBLE_CON_INSTRUMENTO',
    admitted: false,
    gateBit: 0,
    routeLabel: 'C=0 o T=0 CON FLUJO ACTIVO',
    ruleIndex: 7,
    pivotMode,
  };
}

export function hexByteOff(container: number, row: number, colByte: number): number {
  return container * HEX_CONTAINER_BYTES + row * HEX_CELL_BYTES + colByte;
}

export function hexSecIdx(container: number, row: number, sector: number): number {
  return (container * HEX_ROWS + row) * HEX_SECTORS + sector;
}

export function hexCellRotatePlus60(cellBytes: Uint8Array, base = 0): void {
  const s0 = cellBytes[base + 0];
  const s1 = cellBytes[base + 1];
  const s2 = cellBytes[base + 3];
  const s3 = cellBytes[base + 4];
  const s4 = cellBytes[base + 6];
  const s5 = cellBytes[base + 7];
  cellBytes[base + 0] = s5;
  cellBytes[base + 1] = s0;
  cellBytes[base + 3] = s1;
  cellBytes[base + 4] = s2;
  cellBytes[base + 6] = s3;
  cellBytes[base + 7] = s4;
}

export function hexCellBounce180(cellBytes: Uint8Array, base = 0): void {
  const s0 = cellBytes[base + 0];
  const s1 = cellBytes[base + 1];
  const s2 = cellBytes[base + 3];
  const s3 = cellBytes[base + 4];
  const s4 = cellBytes[base + 6];
  const s5 = cellBytes[base + 7];
  cellBytes[base + 0] = s3;
  cellBytes[base + 1] = s4;
  cellBytes[base + 3] = s5;
  cellBytes[base + 4] = s0;
  cellBytes[base + 6] = s1;
  cellBytes[base + 7] = s2;
}

export function hexCellApplyCollision(cellBytes: Uint8Array, base = 0): void {
  const s = [
    cellBytes[base + 0] & HEX_PAYLOAD_MASK,
    cellBytes[base + 1] & HEX_PAYLOAD_MASK,
    cellBytes[base + 3] & HEX_PAYLOAD_MASK,
    cellBytes[base + 4] & HEX_PAYLOAD_MASK,
    cellBytes[base + 6] & HEX_PAYLOAD_MASK,
    cellBytes[base + 7] & HEX_PAYLOAD_MASK,
  ];
  let mask = 0;
  for (let k = 0; k < HEX_SECTORS; k++) {
    if (s[k] > 0) mask |= 1 << k;
  }

  if (mask === 0x09 || mask === 0x12 || mask === 0x24) {
    const k = mask === 0x09 ? 0 : mask === 0x12 ? 1 : 2;
    const nxt = (k + 1) % 3;
    const v0 = s[k];
    const v1 = s[k + 3];
    s[k] = 0;
    s[k + 3] = 0;
    s[nxt] = v0;
    s[nxt + 3] = v1;
  } else if (mask === 0x15 || mask === 0x2a) {
    const srcOff = mask === 0x15 ? 0 : 1;
    const dstOff = 1 - srcOff;
    for (let j = 0; j < 3; j++) {
      const val = s[j * 2 + srcOff];
      s[j * 2 + srcOff] = 0;
      s[j * 2 + dstOff] = val;
    }
  }

  for (let k = 0; k < HEX_SECTORS; k++) {
    const idx = base + HEX_SECTOR_BYTE_OFF[k];
    cellBytes[idx] = s[k] | (cellBytes[idx] & HEX_FLAG_MASK);
  }
}

export type HexExecMode = 'masked' | 'branchless';

export interface Hex432State {
  buf: Uint8Array;
  delta: Int16Array;
  capRem: Int16Array;
  respiroState: Uint8Array;
  laneK: Uint8Array;
  bounceTimer: Uint8Array;
  initialCharge: number;
  tick: number;
  clock20: number;
  clock21: number;
  clock56: number;
  clock64: number;
  clock63: number;
  totalCrossings: number;
  totalBounces: number;
  respiro55Events: number;
  respiro56Releases: number;
}

export function createHex432State(): Hex432State {
  const buf = new Uint8Array(HEX_432_BYTES);
  const nSec = HEX_432_CONTAINERS * HEX_ROWS * HEX_SECTORS;
  const delta = new Int16Array(nSec);
  const capRem = new Int16Array(nSec);
  const respiroState = new Uint8Array(HEX_432_CONTAINERS);
  const laneK = new Uint8Array(HEX_432_CONTAINERS);
  const bounceTimer = new Uint8Array(HEX_432_CONTAINERS);

  for (let c = 0; c < HEX_432_CONTAINERS; c++) {
    respiroState[c] = 54;
    const par = (c & 1) !== 0 ? HEX_C9_PARITY_BIT : 0;
    for (let r = 0; r < HEX_ROWS; r++) {
      if (r === HEX_ROW_F7) continue;
      const mod9 = ((r % 9) << 4) & HEX_C9_MOD9_MASK;
      buf[hexByteOff(c, r, 8)] = mod9 | par;
    }
  }

  return {
    buf,
    delta,
    capRem,
    respiroState,
    laneK,
    bounceTimer,
    initialCharge: 0,
    tick: 0,
    clock20: 0,
    clock21: 0,
    clock56: 0,
    clock64: 0,
    clock63: 0,
    totalCrossings: 0,
    totalBounces: 0,
    respiro55Events: 0,
    respiro56Releases: 0,
  };
}

export function computeHex432Charge(buf: Uint8Array): number {
  let total = 0;
  for (let c = 0; c < HEX_432_CONTAINERS; c++) {
    for (let r = 0; r < HEX_ROWS; r++) {
      for (let s = 0; s < HEX_SECTORS; s++) {
        total += buf[hexByteOff(c, r, HEX_SECTOR_BYTE_OFF[s])] & HEX_PAYLOAD_MASK;
      }
    }
  }
  return total;
}

export function computeF7GuardSum(buf: Uint8Array): number {
  let sum = 0;
  for (let c = 0; c < HEX_432_CONTAINERS; c++) {
    for (let col = 0; col < HEX_CELL_BYTES; col++) {
      sum += buf[hexByteOff(c, HEX_ROW_F7, col)];
    }
  }
  return sum;
}

export function injectHexF1Load(st: Hex432State, container: number, load: number): void {
  const safeLoad = Math.max(0, Math.trunc(load));
  const q = (safeLoad / 3) | 0;
  const rem = safeLoad % 3;
  for (let s = 0; s < 3; s++) {
    const bi = hexByteOff(container, HEX_ROW_F1, HEX_SECTOR_BYTE_OFF[s]);
    const add = q + (s < rem ? 1 : 0);
    const cur = st.buf[bi] & HEX_PAYLOAD_MASK;
    const nxt = Math.min(HEX_SECTOR_MAX_CAP, cur + add);
    st.buf[bi] = nxt | (st.buf[bi] & HEX_FLAG_MASK);
  }
  st.initialCharge = computeHex432Charge(st.buf);
}

function clampCap63Branchless(x: number): number {
  const pos = x & ~(x >> 31);
  const over = pos - HEX_SECTOR_MAX_CAP;
  const mLe = over >> 31;
  return (pos & mLe) | (HEX_SECTOR_MAX_CAP & ~mLe);
}

function hexPushArcBranchless(
  buf: Uint8Array,
  delta: Int16Array,
  capRem: Int16Array,
  cSrc: number,
  rSrc: number,
  sSrc: number,
  cDst: number,
  rDst: number,
  sDst: number,
  keepSrcMask: number,
  activeMask: number
): void {
  const bSrc = hexByteOff(cSrc, rSrc, HEX_SECTOR_BYTE_OFF[sSrc]);
  const kSrc = hexSecIdx(cSrc, rSrc, sSrc);
  const kDst = hexSecIdx(cDst, rDst, sDst);

  const avail = buf[bSrc] & HEX_PAYLOAD_MASK;
  const cap = capRem[kDst];
  const mLt = (avail - cap) >> 31;
  const qRaw = (avail & mLt) | (cap & ~mLt);
  const q = (qRaw & ~(qRaw >> 31)) & activeMask;

  capRem[kDst] = cap - q;
  delta[kSrc] -= q & keepSrcMask;
  delta[kDst] += q;
}

export interface HexStepReport {
  crossings: number;
  bounces: number;
  totalCharge: number;
  deltaFromInitial: number;
  f7GuardSum: number;
}

export function stepHex432Branchless(st: Hex432State, sabotageSkipSwap = false): HexStepReport {
  const { buf, delta, capRem } = st;
  const keepSrcMask = sabotageSkipSwap ? 0 : -1;

  for (let c = 0; c < HEX_432_CONTAINERS; c++) {
    for (let r = 0; r < HEX_ROWS; r++) {
      const notF7 = r !== HEX_ROW_F7 ? -1 : 0;
      for (let s = 0; s < HEX_SECTORS; s++) {
        const si = hexSecIdx(c, r, s);
        const bi = hexByteOff(c, r, HEX_SECTOR_BYTE_OFF[s]);
        delta[si] = 0;
        capRem[si] = (HEX_SECTOR_MAX_CAP - (buf[bi] & HEX_PAYLOAD_MASK)) & notF7;
      }
    }
  }

  let cross = 0;
  let bounce = 0;

  for (let c = 0; c < HEX_432_CONTAINERS; c++) {
    const isHeld55 = st.respiroState[c] === 55 ? 1 : 0;
    const isReady54 = 1 - isHeld55;

    const f6OccFwd =
      (buf[hexByteOff(c, HEX_ROW_F6, 0)] & HEX_PAYLOAD_MASK) +
      (buf[hexByteOff(c, HEX_ROW_F6, 1)] & HEX_PAYLOAD_MASK) +
      (buf[hexByteOff(c, HEX_ROW_F6, 3)] & HEX_PAYLOAD_MASK);
    const f8OccRet =
      (buf[hexByteOff(c, HEX_ROW_F8, 4)] & HEX_PAYLOAD_MASK) +
      (buf[hexByteOff(c, HEX_ROW_F8, 6)] & HEX_PAYLOAD_MASK) +
      (buf[hexByteOff(c, HEX_ROW_F8, 7)] & HEX_PAYLOAD_MASK);
    const f5OccFwd =
      (buf[hexByteOff(c, HEX_ROW_F5, 0)] & HEX_PAYLOAD_MASK) +
      (buf[hexByteOff(c, HEX_ROW_F5, 1)] & HEX_PAYLOAD_MASK) +
      (buf[hexByteOff(c, HEX_ROW_F5, 3)] & HEX_PAYLOAD_MASK);

    const hasF6 = f6OccFwd > 0 ? 1 : 0;
    const gate = f6OccFwd + f8OccRet <= HEX_SECTOR_MAX_CAP ? 1 : 0;
    const doRelease = isHeld55 & hasF6;
    const doCross = doRelease & gate;
    const doBounce = doRelease & (1 - gate);

    const maskCross = -doCross;
    const maskBounce = -doBounce;
    const maskHold55 = -(isReady54 & (f5OccFwd > 0 ? 1 : 0));

    const lane = st.laneK[c];
    const rotRet = HEX_LANE_RET_LUT[lane];
    for (let s = 0; s < 3; s++) {
      hexPushArcBranchless(buf, delta, capRem, c, HEX_ROW_F6, s, c, HEX_ROW_F8, rotRet[s], keepSrcMask, maskCross);
      hexPushArcBranchless(buf, delta, capRem, c, HEX_ROW_F6, s, c, HEX_ROW_F5, s, keepSrcMask, maskBounce);
      hexPushArcBranchless(buf, delta, capRem, c, HEX_ROW_F5, s, c, HEX_ROW_F6, s, keepSrcMask, maskHold55);
    }

    for (let r = 0; r < 4; r++) {
      for (let s = 0; s < 3; s++) {
        hexPushArcBranchless(buf, delta, capRem, c, r, s, c, r + 1, s, keepSrcMask, -1);
      }
    }
    for (let r = HEX_ROW_F8; r < HEX_ROW_F12; r++) {
      for (let s = 3; s < 6; s++) {
        hexPushArcBranchless(buf, delta, capRem, c, r, s, c, r + 1, s, keepSrcMask, -1);
      }
    }
    for (let s = 0; s < 3; s++) {
      hexPushArcBranchless(buf, delta, capRem, c, HEX_ROW_F12, s + 3, c, 0, s, keepSrcMask, -1);
    }

    const nxtLane = lane + doCross;
    st.laneK[c] = nxtLane >= 3 ? nxtLane - 3 : nxtLane;

    const c3Th = (f6OccFwd + f8OccRet) & HEX_PAYLOAD_MASK;
    const c3Flags = gate * HEX_C3_GATE_BIT + (1 - gate) * hasF6 * HEX_C3_SAT_BIT;
    buf[hexByteOff(c, HEX_ROW_F6, 2)] = c3Th | c3Flags;
    buf[hexByteOff(c, HEX_ROW_F6, 5)] = (f6OccFwd & HEX_PAYLOAD_MASK) | (st.laneK[c] << 6);

    const enter55 = isReady54 & (f5OccFwd > 0 ? 1 : 0);
    const finish56 = doRelease;
    st.respiroState[c] = enter55 * 55 + finish56 * 56 + (1 - enter55) * (1 - finish56) * 54;
    st.bounceTimer[c] = doBounce * 2;
    st.respiro55Events += enter55;
    st.respiro56Releases += doCross;
    cross += doCross;
    bounce += doBounce;
  }

  for (let c = 0; c < HEX_432_CONTAINERS; c++) {
    for (let r = 0; r < HEX_ROWS; r++) {
      const rowKeep = r !== HEX_ROW_F7 ? 0xff : 0x00;
      for (let s = 0; s < HEX_SECTORS; s++) {
        const si = hexSecIdx(c, r, s);
        const bi = hexByteOff(c, r, HEX_SECTOR_BYTE_OFF[s]);
        const hw = buf[bi] & HEX_FLAG_MASK;
        const nxt = clampCap63Branchless((buf[bi] & HEX_PAYLOAD_MASK) + delta[si]);
        buf[bi] = (nxt | hw) & rowKeep;
      }
      const c9o = hexByteOff(c, r, 8);
      const c9c = buf[c9o];
      const cn = (c9c & HEX_C9_CLK_MASK) + 1;
      const cm = cn - 7 * (cn >= 7 ? 1 : 0);
      const pf = (c9c & HEX_C9_PARITY_BIT) ^ HEX_C9_PARITY_BIT;
      buf[c9o] = ((c9c & HEX_C9_MOD9_MASK) | pf | cm) & rowKeep;
    }
  }

  st.tick++;
  const n20 = st.clock20 + 1;
  st.clock20 = n20 - 20 * (n20 >= 20 ? 1 : 0);
  const n21 = st.clock21 + 1;
  st.clock21 = n21 - 21 * (n21 >= 21 ? 1 : 0);
  const n56 = st.clock56 + 1;
  st.clock56 = n56 - 56 * (n56 >= 56 ? 1 : 0);
  st.clock64 = (st.clock64 + 1) & 63;
  const n63 = st.clock63 + 1;
  st.clock63 = n63 - 63 * (n63 >= 63 ? 1 : 0);
  st.totalCrossings += cross;
  st.totalBounces += bounce;

  const totalCharge = computeHex432Charge(buf);
  return {
    crossings: cross,
    bounces: bounce,
    totalCharge,
    deltaFromInitial: totalCharge - st.initialCharge,
    f7GuardSum: computeF7GuardSum(buf),
  };
}

export function stepHex432Masked(st: Hex432State, sabotageSkipSwap = false): HexStepReport {
  const { buf, delta, capRem } = st;
  const keepSrcMask = sabotageSkipSwap ? 0 : -1;

  let cross = 0;
  let bounce = 0;

  for (let c = 0; c < HEX_432_CONTAINERS; c++) {
    let activeRows = 0;
    for (let r = 0; r < HEX_ROWS; r++) {
      let nz = 0;
      const notF7 = r !== HEX_ROW_F7 ? -1 : 0;
      for (let s = 0; s < HEX_SECTORS; s++) {
        const si = hexSecIdx(c, r, s);
        const bi = hexByteOff(c, r, HEX_SECTOR_BYTE_OFF[s]);
        const v = buf[bi] & HEX_PAYLOAD_MASK;
        delta[si] = 0;
        capRem[si] = (HEX_SECTOR_MAX_CAP - v) & notF7;
        nz |= v;
      }
      if (nz !== 0 && r !== HEX_ROW_F7) activeRows |= 1 << r;
    }

    const isHeld55 = st.respiroState[c] === 55 ? 1 : 0;
    const isReady54 = 1 - isHeld55;

    const f6OccFwd =
      (buf[hexByteOff(c, HEX_ROW_F6, 0)] & HEX_PAYLOAD_MASK) +
      (buf[hexByteOff(c, HEX_ROW_F6, 1)] & HEX_PAYLOAD_MASK) +
      (buf[hexByteOff(c, HEX_ROW_F6, 3)] & HEX_PAYLOAD_MASK);
    const f8OccRet =
      (buf[hexByteOff(c, HEX_ROW_F8, 4)] & HEX_PAYLOAD_MASK) +
      (buf[hexByteOff(c, HEX_ROW_F8, 6)] & HEX_PAYLOAD_MASK) +
      (buf[hexByteOff(c, HEX_ROW_F8, 7)] & HEX_PAYLOAD_MASK);
    const f5OccFwd =
      (buf[hexByteOff(c, HEX_ROW_F5, 0)] & HEX_PAYLOAD_MASK) +
      (buf[hexByteOff(c, HEX_ROW_F5, 1)] & HEX_PAYLOAD_MASK) +
      (buf[hexByteOff(c, HEX_ROW_F5, 3)] & HEX_PAYLOAD_MASK);

    const hasF6 = f6OccFwd > 0 ? 1 : 0;
    const gate = f6OccFwd + f8OccRet <= HEX_SECTOR_MAX_CAP ? 1 : 0;
    const doRelease = isHeld55 & hasF6;
    const doCross = doRelease & gate;
    const doBounce = doRelease & (1 - gate);
    const lane = st.laneK[c];

    if (doCross !== 0) {
      const rotRet = HEX_LANE_RET_LUT[lane];
      for (let s = 0; s < 3; s++) {
        hexPushArcBranchless(buf, delta, capRem, c, HEX_ROW_F6, s, c, HEX_ROW_F8, rotRet[s], keepSrcMask, -1);
      }
      activeRows |= (1 << HEX_ROW_F6) | (1 << HEX_ROW_F8);
    } else if (doBounce !== 0) {
      for (let s = 0; s < 3; s++) {
        hexPushArcBranchless(buf, delta, capRem, c, HEX_ROW_F6, s, c, HEX_ROW_F5, s, keepSrcMask, -1);
      }
      activeRows |= (1 << HEX_ROW_F6) | (1 << HEX_ROW_F5);
    }

    if (isReady54 !== 0 && f5OccFwd > 0) {
      for (let s = 0; s < 3; s++) {
        hexPushArcBranchless(buf, delta, capRem, c, HEX_ROW_F5, s, c, HEX_ROW_F6, s, keepSrcMask, -1);
      }
      activeRows |= (1 << HEX_ROW_F5) | (1 << HEX_ROW_F6);
    }

    for (let r = 0; r < 4; r++) {
      if ((activeRows >> r) & 1) {
        for (let s = 0; s < 3; s++) {
          hexPushArcBranchless(buf, delta, capRem, c, r, s, c, r + 1, s, keepSrcMask, -1);
        }
        activeRows |= 1 << (r + 1);
      }
    }
    for (let r = HEX_ROW_F8; r < HEX_ROW_F12; r++) {
      if ((activeRows >> r) & 1) {
        for (let s = 3; s < 6; s++) {
          hexPushArcBranchless(buf, delta, capRem, c, r, s, c, r + 1, s, keepSrcMask, -1);
        }
        activeRows |= 1 << (r + 1);
      }
    }
    if ((activeRows >> HEX_ROW_F12) & 1) {
      for (let s = 0; s < 3; s++) {
        hexPushArcBranchless(buf, delta, capRem, c, HEX_ROW_F12, s + 3, c, 0, s, keepSrcMask, -1);
      }
      activeRows |= 1;
    }

    const nxtLane = lane + doCross;
    st.laneK[c] = nxtLane >= 3 ? nxtLane - 3 : nxtLane;
    const c3Th = (f6OccFwd + f8OccRet) & HEX_PAYLOAD_MASK;
    const c3Flags = gate * HEX_C3_GATE_BIT + (1 - gate) * hasF6 * HEX_C3_SAT_BIT;
    buf[hexByteOff(c, HEX_ROW_F6, 2)] = c3Th | c3Flags;
    buf[hexByteOff(c, HEX_ROW_F6, 5)] = (f6OccFwd & HEX_PAYLOAD_MASK) | (st.laneK[c] << 6);

    const enter55 = isReady54 & (f5OccFwd > 0 ? 1 : 0);
    const finish56 = doRelease;
    st.respiroState[c] = enter55 * 55 + finish56 * 56 + (1 - enter55) * (1 - finish56) * 54;
    st.bounceTimer[c] = doBounce * 2;
    st.respiro55Events += enter55;
    st.respiro56Releases += doCross;
    cross += doCross;
    bounce += doBounce;

    for (let r = 0; r < HEX_ROWS; r++) {
      if (r === HEX_ROW_F7) continue;
      if ((activeRows >> r) & 1) {
        for (let s = 0; s < HEX_SECTORS; s++) {
          const si = hexSecIdx(c, r, s);
          const bi = hexByteOff(c, r, HEX_SECTOR_BYTE_OFF[s]);
          if (delta[si] !== 0) {
            const hw = buf[bi] & HEX_FLAG_MASK;
            const nxt = clampCap63Branchless((buf[bi] & HEX_PAYLOAD_MASK) + delta[si]);
            buf[bi] = nxt | hw;
          }
        }
      }
      const c9o = hexByteOff(c, r, 8);
      const c9c = buf[c9o];
      const cn = (c9c & HEX_C9_CLK_MASK) + 1;
      const cm = cn - 7 * (cn >= 7 ? 1 : 0);
      const pf = (c9c & HEX_C9_PARITY_BIT) ^ HEX_C9_PARITY_BIT;
      buf[c9o] = (c9c & HEX_C9_MOD9_MASK) | pf | cm;
    }
  }

  st.tick++;
  const n20 = st.clock20 + 1;
  st.clock20 = n20 - 20 * (n20 >= 20 ? 1 : 0);
  const n21 = st.clock21 + 1;
  st.clock21 = n21 - 21 * (n21 >= 21 ? 1 : 0);
  const n56 = st.clock56 + 1;
  st.clock56 = n56 - 56 * (n56 >= 56 ? 1 : 0);
  st.clock64 = (st.clock64 + 1) & 63;
  const n63 = st.clock63 + 1;
  st.clock63 = n63 - 63 * (n63 >= 63 ? 1 : 0);
  st.totalCrossings += cross;
  st.totalBounces += bounce;

  const totalCharge = computeHex432Charge(buf);
  return {
    crossings: cross,
    bounces: bounce,
    totalCharge,
    deltaFromInitial: totalCharge - st.initialCharge,
    f7GuardSum: computeF7GuardSum(buf),
  };
}

export function stepHex432Mode(st: Hex432State, mode: HexExecMode, sabotageSkipSwap = false): HexStepReport {
  return mode === 'masked'
    ? stepHex432Masked(st, sabotageSkipSwap)
    : stepHex432Branchless(st, sabotageSkipSwap);
}

export function exportHex432Csv(ticks = 4032, mode: HexExecMode = 'masked'): {
  csv: string;
  buf: Uint8Array;
  initialCharge: number;
  finalCharge: number;
  totalCrossings: number;
} {
  const st = createHex432State();
  injectHexF1Load(st, 0, 11);
  injectHexF1Load(st, 1, 17);
  injectHexF1Load(st, 2, 23);
  injectHexF1Load(st, 3, 19);

  const lines: string[] = [
    'tick,total_charge,delta,f7_sum,crossings,bounces,c9_c0_clk,c9_c1_par,clock56,clock64,clock63',
  ];
  let lastCharge = st.initialCharge;
  for (let t = 1; t <= ticks; t++) {
    const r = stepHex432Mode(st, mode, false);
    lastCharge = r.totalCharge;
    if (t <= 16 || t % 126 === 0 || t === ticks) {
      const c9c0 = st.buf[hexByteOff(0, 0, 8)] & HEX_C9_CLK_MASK;
      const c9c1p = (st.buf[hexByteOff(1, 0, 8)] & HEX_C9_PARITY_BIT) >> 3;
      lines.push(
        `${t},${r.totalCharge},${r.deltaFromInitial},${r.f7GuardSum},${r.crossings},${r.bounces},${c9c0},${c9c1p},${st.clock56},${st.clock64},${st.clock63}`
      );
    }
  }

  return {
    csv: lines.join('\n') + '\n',
    buf: new Uint8Array(st.buf),
    initialCharge: st.initialCharge,
    finalCharge: lastCharge,
    totalCrossings: st.totalCrossings,
  };
}

function maxBinaryConvColLocal(a: number, b: number): number {
  let maxCol = 0;
  for (let k = 0; k < 16; k++) {
    let sum = 0;
    for (let i = 0; i <= k; i++) {
      sum += ((a >>> i) & 1) & ((b >>> (k - i)) & 1);
    }
    if (sum > maxCol) maxCol = sum;
  }
  return maxCol;
}

export interface HexAuditTestItem {
  id: string;
  label: string;
  pass: boolean;
  measured: string;
}

export interface Hex9b108bAuditReport {
  allPass: boolean;
  tests: HexAuditTestItem[];
  maskedVsBranchlessDiffs: number;
  crossings4032: number;
  sawRespiro55Tick: number;
  sawRespiro56Tick: number;
  cn1Delta: number;
  cn4F7Sum: number;
}

export function runHexagonal9b108bAudit(): Hex9b108bAuditReport {
  // 1. T_HEX_ROT
  const hc = new Uint8Array(9);
  hc[0] = 10;
  hc[1] = 7;
  hc[3] = 3;
  hc[4] = 5;
  hc[6] = 2;
  hc[7] = 1;
  const sumRot0 = hc[0] + hc[1] + hc[3] + hc[4] + hc[6] + hc[7];
  hexCellRotatePlus60(hc);
  const rotOk = hc[1] === 10 && hc[3] === 7 && hc[4] === 3 && hc[6] === 5 && hc[7] === 2 && hc[0] === 1;
  const sumRot1 = hc[0] + hc[1] + hc[3] + hc[4] + hc[6] + hc[7];
  hexCellBounce180(hc);
  const bncOk = hc[4] === 1 && hc[6] === 10 && hc[7] === 7 && hc[0] === 3 && hc[1] === 5 && hc[3] === 2;
  const sumBnc = hc[0] + hc[1] + hc[3] + hc[4] + hc[6] + hc[7];

  const cBin = new Uint8Array(9);
  cBin[0] = 9;
  cBin[4] = 9;
  hexCellApplyCollision(cBin);
  const bin1 = cBin[1] === 9 && cBin[6] === 9 && LUT_Z7_COLLISION6[0x09] === 0x12;
  hexCellApplyCollision(cBin);
  const bin2 = cBin[3] === 9 && cBin[7] === 9 && LUT_Z7_COLLISION6[0x12] === 0x24;
  hexCellApplyCollision(cBin);
  const bin3 = cBin[0] === 9 && cBin[4] === 9 && LUT_Z7_COLLISION6[0x24] === 0x09;

  const cTri = new Uint8Array(9);
  cTri[0] = 4;
  cTri[3] = 5;
  cTri[6] = 6;
  hexCellApplyCollision(cTri);
  const tri1 = cTri[1] === 4 && cTri[4] === 5 && cTri[7] === 6 && LUT_Z7_COLLISION6[0x15] === 0x2a;
  hexCellApplyCollision(cTri);
  const tri2 = cTri[0] === 4 && cTri[3] === 5 && cTri[6] === 6 && LUT_Z7_COLLISION6[0x2a] === 0x15;

  const tHexRotPass = sumRot0 === 28 && sumRot1 === 28 && sumBnc === 28 && rotOk && bncOk && bin1 && bin2 && bin3 && tri1 && tri2;

  // 2. T_RESPIRO (420 & 4200 + saturated)
  const r420 = createHex432State();
  const r4200 = createHex432State();
  injectHexF1Load(r420, 0, 15);
  injectHexF1Load(r4200, 0, 15);
  let maxDelta420 = 0;
  let maxDelta4200 = 0;
  let maxF7420 = 0;
  let maxF74200 = 0;
  let saw55 = -1;
  let saw56 = -1;

  for (let t = 1; t <= 420; t++) {
    const rep = stepHex432Branchless(r420, false);
    if (r420.respiroState[0] === 55 && saw55 < 0) saw55 = t;
    if (r420.respiroState[0] === 56 && saw56 < 0) saw56 = t;
    maxDelta420 = Math.max(maxDelta420, Math.abs(rep.deltaFromInitial));
    maxF7420 = Math.max(maxF7420, rep.f7GuardSum);
  }
  for (let t = 1; t <= 4200; t++) {
    const rep = stepHex432Branchless(r4200, false);
    maxDelta4200 = Math.max(maxDelta4200, Math.abs(rep.deltaFromInitial));
    maxF74200 = Math.max(maxF74200, rep.f7GuardSum);
  }

  const sat = createHex432State();
  sat.buf[hexByteOff(0, HEX_ROW_F6, 0)] = 40;
  sat.buf[hexByteOff(0, HEX_ROW_F8, 4)] = 30;
  sat.respiroState[0] = 55;
  sat.initialCharge = computeHex432Charge(sat.buf);
  const satRep = stepHex432Branchless(sat, false);
  const satOk =
    satRep.crossings === 0 &&
    satRep.bounces === 1 &&
    satRep.deltaFromInitial === 0 &&
    sat.bounceTimer[0] === 2 &&
    (sat.buf[hexByteOff(0, HEX_ROW_F6, 2)] & HEX_C3_SAT_BIT) !== 0;

  const tRespiroPass =
    maxDelta420 === 0 &&
    maxDelta4200 === 0 &&
    maxF7420 === 0 &&
    maxF74200 === 0 &&
    saw55 > 0 &&
    saw56 === saw55 + 1 &&
    r420.clock20 === 0 &&
    r420.clock21 === 0 &&
    r4200.clock20 === 0 &&
    r4200.clock21 === 0 &&
    r4200.respiro56Releases > 0 &&
    satOk;

  // 3. T_QUAD_4032 & 4. T_HASH (dual + masked vs branchless)
  const quad = createHex432State();
  const qMask = createHex432State();
  const loads = [11, 17, 23, 19];
  for (let c = 0; c < 4; c++) {
    injectHexF1Load(quad, c, loads[c]);
    injectHexF1Load(qMask, c, loads[c]);
  }
  let maxDelta4032 = 0;
  let maxF74032 = 0;
  let parityCollisions = 0;
  for (let t = 1; t <= 4032; t++) {
    const rep = stepHex432Branchless(quad, false);
    stepHex432Masked(qMask, false);
    const p0 = (quad.buf[hexByteOff(0, 0, 8)] & HEX_C9_PARITY_BIT) >> 3;
    const p1 = (quad.buf[hexByteOff(1, 0, 8)] & HEX_C9_PARITY_BIT) >> 3;
    const p2 = (quad.buf[hexByteOff(2, 0, 8)] & HEX_C9_PARITY_BIT) >> 3;
    const p3 = (quad.buf[hexByteOff(3, 0, 8)] & HEX_C9_PARITY_BIT) >> 3;
    if (p0 === p1 || p2 === p3) parityCollisions++;
    maxDelta4032 = Math.max(maxDelta4032, Math.abs(rep.deltaFromInitial));
    maxF74032 = Math.max(maxF74032, rep.f7GuardSum);
  }
  let maskedVsBranchlessDiffs = 0;
  for (let i = 0; i < HEX_432_BYTES; i++) {
    if (quad.buf[i] !== qMask.buf[i]) maskedVsBranchlessDiffs++;
  }
  const tQuad4032Pass =
    maxDelta4032 === 0 &&
    maxF74032 === 0 &&
    parityCollisions === 0 &&
    quad.clock56 === 0 &&
    quad.clock64 === 0 &&
    quad.clock63 === 0 &&
    quad.totalCrossings > 0;

  const tHashPass = maskedVsBranchlessDiffs === 0 && quad.totalCrossings === qMask.totalCrossings;

  // 5. T_C9_CEL0
  const c9Clean = createHex432State();
  const c9Mut = createHex432State();
  injectHexF1Load(c9Clean, 0, 12);
  injectHexF1Load(c9Mut, 0, 12);
  for (let t = 0; t < 21; t++) {
    stepHex432Branchless(c9Clean, false);
    stepHex432Branchless(c9Mut, false);
    for (let r = 0; r < HEX_ROWS; r++) {
      if (r === HEX_ROW_F7) continue;
      c9Mut.buf[hexByteOff(0, r, 8)] = 0xa5;
      c9Mut.buf[hexByteOff(0, r, 0)] |= 0xc0;
    }
  }
  let secDiffs = 0;
  for (let c = 0; c < HEX_432_CONTAINERS; c++) {
    for (let r = 0; r < HEX_ROWS; r++) {
      for (let s = 0; s < HEX_SECTORS; s++) {
        const bi = hexByteOff(c, r, HEX_SECTOR_BYTE_OFF[s]);
        if ((c9Clean.buf[bi] & HEX_PAYLOAD_MASK) !== (c9Mut.buf[bi] & HEX_PAYLOAD_MASK)) secDiffs++;
      }
    }
  }
  const tC9Cel0Pass = secDiffs === 0;

  // CN1
  const cn1 = createHex432State();
  injectHexF1Load(cn1, 0, 12);
  const cn1Rep = stepHex432Branchless(cn1, true);
  const cn1Pass = cn1Rep.deltaFromInitial !== 0;

  // CN2
  const cn28x9 = maxBinaryConvColLocal(8, 9);
  const cn23x3 = maxBinaryConvColLocal(3, 3);
  const cn2Pass = cn28x9 <= 1 && cn23x3 >= 2;

  // CN3
  const cn3 = createHex432State();
  for (let t = 1; t < 420; t++) stepHex432Branchless(cn3, false);
  const c20_419 = cn3.clock20;
  const c21_419 = cn3.clock21;
  stepHex432Branchless(cn3, false);
  const c20_420 = cn3.clock20;
  const c21_420 = cn3.clock21;
  const cn3Pass = c20_419 === 19 && c21_419 === 20 && c20_420 === 0 && c21_420 === 0;

  // CN4
  cn3.buf[hexByteOff(0, HEX_ROW_F7, 0)] = 5;
  const cn4F7Sum = computeF7GuardSum(cn3.buf);
  const cn4Gate = evaluateEntryGate504({ n: 40, sectorLoad: 12, writesF7: true, requiresActiveFlow: true });
  const cn4Pass = cn4F7Sum > 0 && cn4Gate.decision === 'RANGO_INSUFICIENTE';

  // CN5
  const gNeg = evaluateEntryGate504({ n: -5, sectorLoad: 10 });
  const gOver = evaluateEntryGate504({ n: 40, sectorLoad: 64 });
  const gRep = evaluateEntryGate504({ n: 63, sectorLoad: 10 });
  const gPerm = evaluateEntryGate504({ n: 12, sectorLoad: 10, occA: 20, occB: 30, requiresActiveFlow: true });
  const gSat = evaluateEntryGate504({ n: 15, sectorLoad: 10, occA: 40, occB: 30, requiresActiveFlow: true });
  const gPiv = evaluateEntryGate504({ n: 40, sectorLoad: 10, requiresActiveFlow: true, pivotMode: 'strict' });
  const gRed = evaluateEntryGate504({ n: 10, sectorLoad: 10, requiresActiveFlow: true, pivotMode: 'strict' });
  const gInc = evaluateEntryGate504({ n: 9, sectorLoad: 10, requiresActiveFlow: true });
  const cn5Pass =
    gNeg.decision === 'RANGO_INSUFICIENTE' &&
    gOver.decision === 'RANGO_INSUFICIENTE' &&
    gRep.decision === 'REPOSO_CIERRE_C9' &&
    gPerm.decision === 'ENLACE_PERMEABLE_F6' &&
    gSat.decision === 'ENLACE_SATURADO' &&
    gPiv.decision === 'ACTIVO_CONTRACCION' &&
    gRed.decision === 'ACTIVO_REDISTRIBUCION' &&
    gInc.decision === 'INCOMPATIBLE_CON_INSTRUMENTO';

  const tests: HexAuditTestItem[] = [
    {
      id: 'T_HEX_ROT',
      label: 'Rotación Z7* +60°, rebote 7-a y LUT colisiones 0x09→0x12→0x24 / 0x15↔0x2A',
      pass: tHexRotPass,
      measured: `suma=${sumRot0}->${sumRot1}->${sumBnc} B · bin=(1,2,3) · tri=(1,2)`,
    },
    {
      id: 'T_RESPIRO',
      label: 'Respiro 54→55→56 (420 & 4200 ticks, retardo 1 tick, F7=0x00, saturación>63)',
      pass: tRespiroPass,
      measured: `Δ=${maxDelta420}/${maxDelta4200} · t55=${saw55},t56=${saw56} · sat_bn=${satRep.bounces}`,
    },
    {
      id: 'T_QUAD_4032',
      label: 'Cuatro flujos (432 B) en ciclo MCM(56,64,63)=4032 con paridad tablero alterna',
      pass: tQuad4032Pass,
      measured: `Δ=${maxDelta4032} · cruces=${quad.totalCrossings} · colisiones=${parityCollisions}`,
    },
    {
      id: 'T_HASH',
      label: 'Paridad exacta Masked vs Branchless en búfer 432 B tras 4032 ticks',
      pass: tHashPass,
      measured: `diffs=${maskedVsBranchlessDiffs}/432 · cruces=${quad.totalCrossings}/${qMask.totalCrossings}`,
    },
    {
      id: 'T_C9_CEL0',
      label: 'Aislamiento estricto C9 y flags 0xC0 respecto a los 6 sectores Z7*',
      pass: tC9Cel0Pass,
      measured: `sectores_alterados=${secDiffs}/288`,
    },
    {
      id: 'CN1',
      label: 'Negativo N8: omitir resta SWAP dispara alarma inmediata de deriva',
      pass: cn1Pass,
      measured: `Δ=+${cn1Rep.deltaFromInitial} B`,
    },
    {
      id: 'CN2',
      label: 'Convolución sin acarreo: 8×9 (maxCol≤1) vs 3×3 (colisión≥2)',
      pass: cn2Pass,
      measured: `8×9 maxCol=${cn28x9} · 3×3 maxCol=${cn23x3}`,
    },
    {
      id: 'CN3',
      label: 'Desfase relojes acoplados t=419 vs cierre conjunto t=420',
      pass: cn3Pass,
      measured: `t=419:(${c20_419},${c21_419}) -> t=420:(${c20_420},${c21_420})`,
    },
    {
      id: 'CN4',
      label: 'Violación de guarda F7 (054..062) detectada + rechazada por Aduana 504',
      pass: cn4Pass,
      measured: `F7_sum=${cn4F7Sum} · Aduana=${cn4Gate.decision}`,
    },
    {
      id: 'CN5',
      label: 'Aduana IF 504 rechaza N<0 o carga>63 y cubre las 7 ramas de decisión',
      pass: cn5Pass,
      measured: `Ramas 7/7 exactas · carga=64 -> ${gOver.decision}`,
    },
  ];

  const allPass = tests.every((t) => t.pass);
  return {
    allPass,
    tests,
    maskedVsBranchlessDiffs,
    crossings4032: quad.totalCrossings,
    sawRespiro55Tick: saw55,
    sawRespiro56Tick: saw56,
    cn1Delta: cn1Rep.deltaFromInitial,
    cn4F7Sum,
  };
}

export interface HexBenchmarkBandStats {
  name: string;
  medianNsPerStep: number;
  minNsPerStep: number;
  maxNsPerStep: number;
  opsPerSec: number;
  sink: number;
}

export interface Hex9b108bBenchmarkReport {
  runs: number;
  ticksPerRun: number;
  masked: HexBenchmarkBandStats;
  branchless: HexBenchmarkBandStats;
  legacyCelula9B: HexBenchmarkBandStats;
  baselineDouble: HexBenchmarkBandStats;
  maskedVsBaseRatio: number;
  maskedVsBranchlessRatio: number;
}

function stepLegacyCelula9b432(
  zBuf: Int16Array,
  faseBuf: Uint8Array,
  delta: Int16Array,
  tick: number
): number {
  delta.fill(0);
  let acc = 0;
  for (let c = 0; c < 4; c++) {
    const base = c * 12;
    const f5 = zBuf[base + 4];
    const f6 = zBuf[base + 5];
    const f8 = zBuf[base + 7];
    if (f6 > 0 && f6 + f8 <= 63) {
      delta[base + 5] -= f6;
      delta[base + 7] += f6;
    }
    if (f5 > 0) {
      const mv = f5 <= 63 - f6 ? f5 : 63 - f6;
      delta[base + 4] -= mv;
      delta[base + 5] += mv;
    }
    for (let r = 0; r < 4; r++) {
      const v = zBuf[base + r];
      if (v > 0) {
        delta[base + r] -= v;
        delta[base + r + 1] += v;
      }
    }
    for (let r = 7; r < 11; r++) {
      const v = zBuf[base + r];
      if (v > 0) {
        delta[base + r] -= v;
        delta[base + r + 1] += v;
      }
    }
    const v11 = zBuf[base + 11];
    if (v11 > 0) {
      delta[base + 11] -= v11;
      delta[base] += v11;
    }
    for (let r = 0; r < 12; r++) {
      if (r === 6) continue;
      zBuf[base + r] += delta[base + r];
      const f = faseBuf[base + r] + 1;
      faseBuf[base + r] = f >= 7 ? f - 7 : f;
      acc += zBuf[base + r] + (tick & 1);
    }
  }
  return acc;
}

function stepBaseline432Double(sectors: Float64Array, c9: Float64Array, delta: Float64Array): number {
  delta.fill(0);
  for (let c = 0; c < 4; c++) {
    const cb = c * 72; // 12 * 6
    const f6Idx = cb + 5 * 6;
    const f8Idx = cb + 7 * 6;
    const f6 = sectors[f6Idx] + sectors[f6Idx + 1] + sectors[f6Idx + 2];
    const f8 = sectors[f8Idx + 3] + sectors[f8Idx + 4] + sectors[f8Idx + 5];
    if (f6 > 0 && f6 + f8 <= 63) {
      for (let s = 0; s < 3; s++) {
        const q = sectors[f6Idx + s];
        delta[f6Idx + s] -= q;
        delta[f8Idx + 3 + s] += q;
      }
    }
    for (let s = 0; s < 3; s++) {
      const f5i = cb + 4 * 6 + s;
      const q5 = sectors[f5i];
      if (q5 > 0) {
        delta[f5i] -= q5;
        delta[f6Idx + s] += q5;
      }
      for (let r = 0; r < 4; r++) {
        const ri = cb + r * 6 + s;
        const q = sectors[ri];
        if (q > 0) {
          delta[ri] -= q;
          delta[ri + 6] += q;
        }
      }
      for (let r = 7; r < 11; r++) {
        const ri = cb + r * 6 + 3 + s;
        const q = sectors[ri];
        if (q > 0) {
          delta[ri] -= q;
          delta[ri + 6] += q;
        }
      }
      const r11i = cb + 11 * 6 + 3 + s;
      const q11 = sectors[r11i];
      if (q11 > 0) {
        delta[r11i] -= q11;
        delta[cb + s] += q11;
      }
    }
    for (let r = 0; r < 12; r++) {
      if (r === 6) continue;
      for (let s = 0; s < 6; s++) {
        const idx = cb + r * 6 + s;
        let v = sectors[idx] + delta[idx];
        if (v > 63) v = 63;
        if (v < 0) v = 0;
        sectors[idx] = v;
      }
      const ci = c * 12 + r;
      c9[ci] = c9[ci] + 1 >= 7 ? 0 : c9[ci] + 1;
    }
  }
  return sectors[5 * 6] + sectors[72 + 7 * 6 + 3] + sectors[144 + 1];
}

function summarizeRuns(name: string, arr: number[], sink: number): HexBenchmarkBandStats {
  const sorted = [...arr].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  return {
    name,
    medianNsPerStep: median,
    minNsPerStep: sorted[0],
    maxNsPerStep: sorted[sorted.length - 1],
    opsPerSec: median > 0 ? 1e9 / median : 0,
    sink,
  };
}

export function runHexagonal9b108bBenchmark(runs = 15, ticksPerRun = 4032): Hex9b108bBenchmarkReport {
  const maskedArr: number[] = [];
  const branchArr: number[] = [];
  const legacyArr: number[] = [];
  const baseArr: number[] = [];

  let sinkMask = 0;
  let sinkBranch = 0;
  let sinkLeg = 0;
  let sinkBase = 0;

  const legZ = new Int16Array(48);
  const legFase = new Uint8Array(48);
  const legDelta = new Int16Array(48);

  const dblSectors = new Float64Array(4 * 12 * 6);
  const dblC9 = new Float64Array(48);
  const dblDelta = new Float64Array(4 * 12 * 6);

  const nowMs = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  for (let r = 0; r < runs; r++) {
    const hm = createHex432State();
    injectHexF1Load(hm, 0, 11);
    injectHexF1Load(hm, 1, 17);
    injectHexF1Load(hm, 2, 23);
    injectHexF1Load(hm, 3, 19);
    const m0 = nowMs();
    for (let t = 0; t < ticksPerRun; t++) stepHex432Masked(hm, false);
    const m1 = nowMs();
    maskedArr.push(((m1 - m0) * 1e6) / ticksPerRun);
    sinkMask += computeHex432Charge(hm.buf) + hm.totalCrossings;

    const hb = createHex432State();
    injectHexF1Load(hb, 0, 11);
    injectHexF1Load(hb, 1, 17);
    injectHexF1Load(hb, 2, 23);
    injectHexF1Load(hb, 3, 19);
    const b0 = nowMs();
    for (let t = 0; t < ticksPerRun; t++) stepHex432Branchless(hb, false);
    const b1 = nowMs();
    branchArr.push(((b1 - b0) * 1e6) / ticksPerRun);
    sinkBranch += computeHex432Charge(hb.buf) + hb.totalCrossings;

    legZ.fill(0);
    legFase.fill(0);
    legZ[0] = 11;
    legZ[12] = 17;
    legZ[24] = 23;
    legZ[36] = 19;
    const l0 = nowMs();
    for (let t = 0; t < ticksPerRun; t++) {
      sinkLeg += stepLegacyCelula9b432(legZ, legFase, legDelta, t);
    }
    const l1 = nowMs();
    legacyArr.push(((l1 - l0) * 1e6) / ticksPerRun);

    dblSectors.fill(0);
    dblC9.fill(0);
    dblSectors[0] = 4; dblSectors[1] = 4; dblSectors[2] = 3;
    dblSectors[72] = 6; dblSectors[73] = 6; dblSectors[74] = 5;
    dblSectors[144] = 8; dblSectors[145] = 8; dblSectors[146] = 7;
    dblSectors[216] = 7; dblSectors[217] = 6; dblSectors[218] = 6;
    const d0 = nowMs();
    for (let t = 0; t < ticksPerRun; t++) {
      sinkBase += stepBaseline432Double(dblSectors, dblC9, dblDelta);
    }
    const d1 = nowMs();
    baseArr.push(((d1 - d0) * 1e6) / ticksPerRun);
  }

  const masked = summarizeRuns('HexContenedor108B_masked', maskedArr, sinkMask);
  const branchless = summarizeRuns('HexContenedor108B_branchless', branchArr, sinkBranch);
  const legacyCelula9B = summarizeRuns('Legacy_Celula9B_432B', legacyArr, sinkLeg);
  const baselineDouble = summarizeRuns('BaselineStruct_432B_double', baseArr, sinkBase);

  return {
    runs,
    ticksPerRun,
    masked,
    branchless,
    legacyCelula9B,
    baselineDouble,
    maskedVsBaseRatio: masked.medianNsPerStep > 0 ? baselineDouble.medianNsPerStep / masked.medianNsPerStep : 0,
    maskedVsBranchlessRatio: masked.medianNsPerStep > 0 ? branchless.medianNsPerStep / masked.medianNsPerStep : 0,
  };
}
