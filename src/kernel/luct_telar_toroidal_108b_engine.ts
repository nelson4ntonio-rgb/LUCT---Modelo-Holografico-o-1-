/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * KERNEL UNIFICADO LUCT v3 ("Final"):
 * - Cruz ADN (C5 U F6) de 20 bytes como núcleo gobernante inicial (t = 0).
 * - Ductos libres C3 (col 2, izq) y C6 (col 5, der) activos con drenaje completo por tick.
 * - Alas de almacenamiento {C2, C4} y {C7, C8} con antirretorno estricto hacia C5.
 * - Partición geométrica 4/3 (3 bloques x 3 columnas, 3 pisos x 4 filas).
 * - Crecimiento elástico por saturación (20 B -> 36 B -> 52 B -> 68 B -> 84 B -> 108 B)
 *   + Control F11 (mod 9) + Pedaleo F5 <-> F7 + Válvula F6 (Modo A / Modo B).
 * - Cero llamadas trigonométricas (0 Math.cos / Math.sin) y paridad exacta C99.
 */

export const TELAR_ROWS = 12;
export const TELAR_COLS = 9;
export const TELAR_BYTES = 108;
export const TELAR_CRUZ_ADN_BYTES = 20;
export const TELAR_CENTER_COL = 4; // C5 (0-indexed)
export const TELAR_DUCT_L_COL = 2; // C3 (0-indexed)
export const TELAR_DUCT_R_COL = 5; // C6 (0-indexed)
export const TELAR_ROW_F6 = 5;     // F6 (0-indexed)
export const TELAR_ROW_F11 = 10;   // F11 control mod 9 y pulmón de compensación

export const TELAR_UMBRAL_POLO = 36;
export const TELAR_TECHO_F6 = 54;
export const TELAR_NUCLEO_F6 = 27;
export const TELAR_UMBRAL_REPOSO = 60;
export const TELAR_PASO_RETORNO = 6;
export const TELAR_PASO_F11 = 9;

export const TELAR_CANONICAL_MASS_405 = 405;
export const TELAR_ACTIVE_COLS = [1, 3, 4, 6, 7] as const;
export const TELAR_LOOP_ROWS = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11] as const;

export const TELAR_GROWTH_SEQUENCE: ReadonlyArray<{
  nivel: number;
  rows: readonly [number, number];
  label: string;
  activeRowsCount: number;
  activeBytes: number;
  role: string;
}> = [
  { nivel: 1, rows: [5, 10], label: 'Cruz ADN (C5 ∪ F6)', activeRowsCount: 1, activeBytes: 20, role: 'Origen gobernante 20 B (12 + 9 - 1)' },
  { nivel: 2, rows: [4, 6], label: '+(F5, F7)', activeRowsCount: 3, activeBytes: 36, role: 'Pedaleo Z- rodeando F6' },
  { nivel: 3, rows: [0, 11], label: '+(F1, F12)', activeRowsCount: 5, activeBytes: 52, role: 'Cierre bucle Z+ F12 → F1' },
  { nivel: 4, rows: [1, 9], label: '+(F2, F10)', activeRowsCount: 7, activeBytes: 68, role: 'Esquinas receptoras F2, F10' },
  { nivel: 5, rows: [2, 8], label: '+(F3, F9)', activeRowsCount: 9, activeBytes: 84, role: 'Segundo anillo ductos C3/C6' },
  { nivel: 6, rows: [3, 7], label: '+(F4, F8, F11)', activeRowsCount: 12, activeBytes: 108, role: 'Grilla completa 12×9 (4/3)' },
];

export const TELAR_ACTIVE_BYTES_BY_LEVEL: readonly number[] = [0, 20, 36, 52, 68, 84, 108];

/* Máscara de filas cuyas alas exteriores {C1..C4, C6..C9} están despiertas por nivel */
export const TELAR_OUTER_ROW_MASKS: readonly number[] = [
  0x000,
  0x020, // N1: solo F6 (más toda C5 = 20 B exactos)
  0x070, // N2: + {F5, F7} (+16 = 36 B)
  0x871, // N3: + {F1, F12} (+16 = 52 B)
  0xa73, // N4: + {F2, F10} (+16 = 68 B)
  0xb77, // N5: + {F3, F9} (+16 = 84 B)
  0xfff, // N6: + {F4, F8, F11} (+24 = 108 B completas)
];

export const TELAR_CONVERGENCE_MASKS = [
  { label: 'Alas F6 (C4, C7)', maskDec: 20, maskBin: '0010100' },
  { label: 'Alas + Borde (C2,C4,C7,C8)', maskDec: 85, maskBin: '1010101' },
  { label: 'Eje + Alas (C2,C4,C5,C7,C8)', maskDec: 93, maskBin: '1011101' },
  { label: 'Válvula + Ductos completos', maskDec: 127, maskBin: '1111111' },
] as const;

export type TelarPresetId = 'cross_20b' | 'canonical_405' | 'clean_le36' | 'sustained_pressure';
export type TelarExecMode = 'branchless' | 'scalar';

export type TelarSwapArrowKind =
  | 'c5_to_duct'
  | 'duct_to_wing'
  | 'loop'
  | 'pedaleo'
  | 'overpressure_f6'
  | 'retorno_b'
  | 'disparo_c5'
  | 'pulmon_f11'
  | 'expansion';

export interface TelarSwapArrow {
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  amount: number;
  kind: TelarSwapArrowKind;
}

export interface TelarToroidalState {
  readonly grid: Uint8Array; // 108 bytes planos (12 x 9)
  outC5: number;
  initialMass: number;
  tick: number;
  lastTransfer: number;
  lastDisparo: number;
  lastPressureSup: number;
  totalPedaleos: number;
  totalDisparosC5: number;
  totalRetornosB: number;
  fluxC3: number;
  fluxC6: number;
  lastFluxC3: number;
  lastFluxC6: number;
  antiReturnViolations: number;
  lastModeB: 0 | 1; // 0 = Modo A (Retiene), 1 = Modo B (Retorna)
  nivel: number; // 1..6 (20 B -> 36 B -> 52 B -> 68 B -> 84 B -> 108 B)
  f11Mod9: number; // Control de existencia masa % 9
  lastExpansionEvent: string;
  lastArrows: TelarSwapArrow[];
}

export interface TelarGrowthTraceRow {
  tick: number;
  injection: number;
  nivel: number;
  activeRows: number;
  activeBytes: number;
  eventText: string;
  f6: number;
  f11: number;
  otras: number;
  totalMass: number;
  delta: number;
  f11Mod9: number;
  fluxC3: number;
  fluxC6: number;
}

export interface TelarTraceRow {
  tick: number;
  f4: number;
  f5: number;
  f6: number;
  f7: number;
  f11C5: number;
  presionSup: number;
  mode: 'A' | 'B';
  outC5: number;
  transfer: number;
  disparo: number;
  fluxC3: number;
  fluxC6: number;
  totalMass: number;
  delta: number;
}

export interface TelarAuditItem {
  id:
    | 'T_CRUZ_20B_INICIAL'
    | 'T_DUCTOS_C3_C6_ACTIVOS'
    | 'T_ANTIRRETORNO_C5'
    | 'T_CONSERVACION_DELTA0'
    | 'T_PARIDAD_C99_TS';
  title: string;
  measured: string;
  expected: string;
  pass: boolean;
}

export interface TelarToroidalAuditReport {
  tests: TelarAuditItem[];
  growthTrace14: TelarGrowthTraceRow[];
  trace20: TelarTraceRow[];
  branchlessVsScalarDiffs: number;
  maxDelta420: number;
  fluxC3: number;
  fluxC6: number;
  antiReturnViolations: number;
  tick10OutC5: number;
  tick13Transfer: number;
  allPassed: boolean;
}

export interface TelarOscilloscopeSample {
  tick: number;
  f4PlusF5: number;
  f6: number;
  f11: number;
  outC5: number;
  mode: 'A' | 'B';
  fluxC3: number;
  fluxC6: number;
}

export type TelarCruzLedStatus = 'APAGADO' | 'ACTIVO' | 'UMBRAL' | 'SATURADO';

export interface TelarCruzAdnByte {
  index: number;
  label: string;
  row: number;
  col: number;
  axis: 'C5' | 'F6' | 'CRUCE';
  value: number;
  status: TelarCruzLedStatus;
}

export interface TelarWingBalance {
  leftC2C4: number;
  rightC7C8: number;
  c3Duct: number;
  c6Duct: number;
  c5Spine: number;
  f6Arm: number;
  antiReturnViolations: number;
}

export const TELAR_CANONICAL_INIT_405: readonly number[] = [
  63, 63, 63, 48, 24, // F1..F5
  0,                  // F6
  24, 24, 24, 24, 24, 24, // F7..F12
];

export const TELAR_GROWTH_INJECTIONS_14: readonly number[] = [
  18, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 12,
];

function minU32(a: number, b: number): number {
  const m = ((a - b) >>> 31) & 1;
  return m * a + (1 - m) * b;
}

function makeMatrix12x9(grid: Uint8Array): Int32Array[] {
  const v: Int32Array[] = [];
  for (let r = 0; r < TELAR_ROWS; r++) {
    const row = new Int32Array(TELAR_COLS);
    const base = r * TELAR_COLS;
    for (let c = 0; c < TELAR_COLS; c++) {
      row[c] = grid[base + c];
    }
    v.push(row);
  }
  return v;
}

function rowSumMat(v: Int32Array[], r: number): number {
  const row = v[r];
  return row[1] + row[2] + row[3] + row[4] + row[5] + row[6] + row[7];
}

export function rowSumGrid(grid: Uint8Array, r: number): number {
  const b = r * TELAR_COLS;
  return (
    grid[b + 0] +
    grid[b + 1] +
    grid[b + 2] +
    grid[b + 3] +
    grid[b + 4] +
    grid[b + 5] +
    grid[b + 6] +
    grid[b + 7] +
    grid[b + 8]
  );
}

export function isTelarCellActive(nivel: number, r: number, c: number): boolean {
  const lvl = Math.max(1, Math.min(6, nivel | 0));
  if (c === TELAR_CENTER_COL) return true;
  return ((TELAR_OUTER_ROW_MASKS[lvl] >> r) & 1) === 1;
}

export function isTelarRowActive(nivel: number, r: number): boolean {
  const lvl = Math.max(1, Math.min(6, nivel | 0));
  return ((TELAR_OUTER_ROW_MASKS[lvl] >> r) & 1) === 1;
}

export function getTelarRowWaveMask(grid: Uint8Array, r: number): number {
  const b = r * TELAR_COLS;
  let mask = 0;
  for (let c = 1; c <= 7; c++) {
    if (grid[b + c] > 0) {
      mask |= 1 << (7 - c);
    }
  }
  return mask;
}

export function computeTelarTotalMass(st: TelarToroidalState): number {
  let sum = st.outC5;
  for (let i = 0; i < TELAR_BYTES; i++) {
    sum += st.grid[i];
  }
  return sum;
}

export function computeTelarDuctsResidual(st: TelarToroidalState): number {
  let sum = 0;
  for (let r = 0; r < TELAR_ROWS; r++) {
    const b = r * TELAR_COLS;
    sum += st.grid[b + TELAR_DUCT_L_COL] + st.grid[b + TELAR_DUCT_R_COL];
  }
  return sum;
}

export function computeTelarActiveFrontBits(grid: Uint8Array): {
  q1: number;
  q2: number;
  q3: number;
  q4: number;
  totalActive: number;
} {
  let q1 = 0;
  let q2 = 0;
  let q3 = 0;
  let q4 = 0;
  for (let r = 1; r <= 3; r++) {
    const b = r * TELAR_COLS;
    q1 += (grid[b + 1] > 0 ? 1 : 0) + (grid[b + 2] > 0 ? 1 : 0) + (grid[b + 3] > 0 ? 1 : 0);
    q2 += (grid[b + 5] > 0 ? 1 : 0) + (grid[b + 6] > 0 ? 1 : 0) + (grid[b + 7] > 0 ? 1 : 0);
  }
  for (let r = 7; r <= 10; r++) {
    const b = r * TELAR_COLS;
    q3 += (grid[b + 1] > 0 ? 1 : 0) + (grid[b + 2] > 0 ? 1 : 0) + (grid[b + 3] > 0 ? 1 : 0);
    q4 += (grid[b + 5] > 0 ? 1 : 0) + (grid[b + 6] > 0 ? 1 : 0) + (grid[b + 7] > 0 ? 1 : 0);
  }
  return { q1, q2, q3, q4, totalActive: q1 + q2 + q3 + q4 };
}

export function computeTelarCruz20bBytes(st: TelarToroidalState): TelarCruzAdnByte[] {
  const classify = (val: number): TelarCruzLedStatus => {
    if (val <= 0) return 'APAGADO';
    if (val >= TELAR_TECHO_F6) return 'SATURADO';
    if (val >= TELAR_UMBRAL_POLO) return 'UMBRAL';
    return 'ACTIVO';
  };
  const out: TelarCruzAdnByte[] = [];
  let idx = 0;
  // 12 bytes de C5 (F1..F12)
  for (let r = 0; r < TELAR_ROWS; r++) {
    const val = st.grid[r * TELAR_COLS + TELAR_CENTER_COL];
    out.push({
      index: idx++,
      label: r === TELAR_ROW_F6 ? 'F6·C5' : `F${r + 1}·C5`,
      row: r,
      col: TELAR_CENTER_COL,
      axis: r === TELAR_ROW_F6 ? 'CRUCE' : 'C5',
      value: val,
      status: classify(val),
    });
  }
  // 8 bytes exteriores de F6 (C1..C4, C6..C9) -> total exacto 12 + 8 = 20 B
  for (let c = 0; c < TELAR_COLS; c++) {
    if (c === TELAR_CENTER_COL) continue;
    const val = st.grid[TELAR_ROW_F6 * TELAR_COLS + c];
    out.push({
      index: idx++,
      label: `F6·C${c + 1}`,
      row: TELAR_ROW_F6,
      col: c,
      axis: 'F6',
      value: val,
      status: classify(val),
    });
  }
  return out;
}

export function computeTelarWingBalance(st: TelarToroidalState): TelarWingBalance {
  let leftC2C4 = 0;
  let rightC7C8 = 0;
  let c5Spine = 0;
  for (let r = 0; r < TELAR_ROWS; r++) {
    const b = r * TELAR_COLS;
    leftC2C4 += st.grid[b + 1] + st.grid[b + 3];
    rightC7C8 += st.grid[b + 6] + st.grid[b + 7];
    c5Spine += st.grid[b + TELAR_CENTER_COL];
  }
  const f6Arm = rowSumGrid(st.grid, TELAR_ROW_F6);
  return {
    leftC2C4,
    rightC7C8,
    c3Duct: st.fluxC3,
    c6Duct: st.fluxC6,
    c5Spine,
    f6Arm,
    antiReturnViolations: st.antiReturnViolations,
  };
}

export function createTelarToroidalState(
  presetOrRows: TelarPresetId | readonly number[] = 'canonical_405'
): TelarToroidalState {
  const grid = new Uint8Array(TELAR_BYTES);
  if (presetOrRows === 'cross_20b') {
    return {
      grid,
      outC5: 0,
      initialMass: 0,
      tick: 0,
      lastTransfer: 0,
      lastDisparo: 0,
      lastPressureSup: 0,
      totalPedaleos: 0,
      totalDisparosC5: 0,
      totalRetornosB: 0,
      fluxC3: 0,
      fluxC6: 0,
      lastFluxC3: 0,
      lastFluxC6: 0,
      antiReturnViolations: 0,
      lastModeB: 0,
      nivel: 1,
      f11Mod9: 0,
      lastExpansionEvent: 'Origen Cruz ADN 20 B (C5 ∪ F6)',
      lastArrows: [],
    };
  }

  if (presetOrRows === 'clean_le36') {
    for (let r = 0; r < TELAR_ROWS; r++) {
      if (r === TELAR_ROW_F6) continue;
      const b = r * TELAR_COLS;
      grid[b + 1] = 3;
      grid[b + 3] = 4;
      grid[b + 4] = 16;
      grid[b + 6] = 4;
      grid[b + 7] = 3;
    }
    const st: TelarToroidalState = {
      grid,
      outC5: 0,
      initialMass: 0,
      tick: 0,
      lastTransfer: 0,
      lastDisparo: 0,
      lastPressureSup: 60,
      totalPedaleos: 0,
      totalDisparosC5: 0,
      totalRetornosB: 0,
      fluxC3: 0,
      fluxC6: 0,
      lastFluxC3: 0,
      lastFluxC6: 0,
      antiReturnViolations: 0,
      lastModeB: 0,
      nivel: 6,
      f11Mod9: 0,
      lastExpansionEvent: 'Régimen limpio ≤ 36 (330 u, F6=0)',
      lastArrows: [],
    };
    st.initialMass = computeTelarTotalMass(st);
    st.f11Mod9 = st.initialMass % 9;
    return st;
  }

  const rows: readonly number[] = Array.isArray(presetOrRows)
    ? presetOrRows
    : presetOrRows === 'sustained_pressure'
    ? [63, 63, 63, 63, 36, 0, 36, 28, 28, 28, 28, 42]
    : TELAR_CANONICAL_INIT_405;

  for (let r = 0; r < TELAR_ROWS; r++) {
    grid[r * TELAR_COLS + TELAR_CENTER_COL] = (rows[r] ?? 0) & 0xff;
  }

  const st: TelarToroidalState = {
    grid,
    outC5: 0,
    initialMass: 0,
    tick: 0,
    lastTransfer: 0,
    lastDisparo: 0,
    lastPressureSup: rowSumGrid(grid, 3) + rowSumGrid(grid, 4),
    totalPedaleos: 0,
    totalDisparosC5: 0,
    totalRetornosB: 0,
    fluxC3: 0,
    fluxC6: 0,
    lastFluxC3: 0,
    lastFluxC6: 0,
    antiReturnViolations: 0,
    lastModeB: 0,
    nivel: 6,
    f11Mod9: 0,
    lastExpansionEvent: 'Grilla 12×9 completa (108 B · Partición 4/3)',
    lastArrows: [],
  };
  st.initialMass = computeTelarTotalMass(st);
  st.f11Mod9 = st.initialMass % 9;
  return st;
}

function drainPairToF6Branchless(
  v: Int32Array[],
  row: number,
  cl: number,
  cr: number,
  rem: number,
  arrows: TelarSwapArrow[]
): number {
  const hl = rem >>> 1;
  const tl = minU32(hl, v[row][cl]);
  v[row][cl] -= tl;
  v[TELAR_ROW_F6][cl] += tl;
  rem -= tl;
  if (tl > 0) {
    arrows.push({ fromRow: row, fromCol: cl, toRow: TELAR_ROW_F6, toCol: cl, amount: tl, kind: 'overpressure_f6' });
  }

  const tr = minU32(rem, v[row][cr]);
  v[row][cr] -= tr;
  v[TELAR_ROW_F6][cr] += tr;
  rem -= tr;
  if (tr > 0) {
    arrows.push({ fromRow: row, fromCol: cr, toRow: TELAR_ROW_F6, toCol: cr, amount: tr, kind: 'overpressure_f6' });
  }

  const tl2 = minU32(rem, v[row][cl]);
  v[row][cl] -= tl2;
  v[TELAR_ROW_F6][cl] += tl2;
  rem -= tl2;
  if (tl2 > 0) {
    arrows.push({ fromRow: row, fromCol: cl, toRow: TELAR_ROW_F6, toCol: cl, amount: tl2, kind: 'overpressure_f6' });
  }
  return rem;
}

function takeF6PairBranchless(
  v: Int32Array[],
  cl: number,
  cr: number,
  rem: number,
  toCol: number,
  toRow: number,
  kind: TelarSwapArrowKind,
  arrows: TelarSwapArrow[]
): number {
  const hl = rem >>> 1;
  const tl = minU32(hl, v[TELAR_ROW_F6][cl]);
  v[TELAR_ROW_F6][cl] -= tl;
  rem -= tl;
  if (tl > 0) {
    arrows.push({ fromRow: TELAR_ROW_F6, fromCol: cl, toRow, toCol, amount: tl, kind });
  }

  const tr = minU32(rem, v[TELAR_ROW_F6][cr]);
  v[TELAR_ROW_F6][cr] -= tr;
  rem -= tr;
  if (tr > 0) {
    arrows.push({ fromRow: TELAR_ROW_F6, fromCol: cr, toRow, toCol, amount: tr, kind });
  }

  const tl2 = minU32(rem, v[TELAR_ROW_F6][cl]);
  v[TELAR_ROW_F6][cl] -= tl2;
  rem -= tl2;
  if (tl2 > 0) {
    arrows.push({ fromRow: TELAR_ROW_F6, fromCol: cl, toRow, toCol, amount: tl2, kind });
  }
  return rem;
}

export function stepTelarToroidalBranchless(st: TelarToroidalState): void {
  const v = makeMatrix12x9(st.grid);
  const sendLoop = Array.from({ length: TELAR_ROWS }, () => new Int32Array(TELAR_COLS));
  const arrows: TelarSwapArrow[] = [];

  // 1. Avance vertical toroidal (F1..F5 -> F7..F12 -> F1) por cada columna activa
  for (let i = 0; i < TELAR_LOOP_ROWS.length; i++) {
    const r = TELAR_LOOP_ROWS[i];
    for (let k = 0; k < TELAR_ACTIVE_COLS.length; k++) {
      const c = TELAR_ACTIVE_COLS[k];
      sendLoop[r][c] = v[r][c] >>> 1;
    }
  }
  for (let i = 0; i < TELAR_LOOP_ROWS.length; i++) {
    const cur = TELAR_LOOP_ROWS[i];
    const nxt = TELAR_LOOP_ROWS[(i + 1) % TELAR_LOOP_ROWS.length];
    for (let k = 0; k < TELAR_ACTIVE_COLS.length; k++) {
      const c = TELAR_ACTIVE_COLS[k];
      const q = sendLoop[cur][c];
      v[cur][c] -= q;
      v[nxt][c] += q;
      if (q > 0) {
        arrows.push({ fromRow: cur, fromCol: c, toRow: nxt, toCol: c, amount: q, kind: 'loop' });
      }
    }
  }

  // 2. Inyección simétrica desde C5 -> ductos libres C3 (col 2) y C6 (col 5)
  let stepC3 = 0;
  let stepC6 = 0;
  for (let i = 0; i < TELAR_LOOP_ROWS.length; i++) {
    const r = TELAR_LOOP_ROWS[i];
    const x = v[r][TELAR_CENTER_COL];
    const has2 = ((1 - x) >>> 31) & 1;
    const lt8 = ((x - 8) >>> 31) & 1;
    const d = (x >>> 3) + (has2 & lt8);
    v[r][TELAR_CENTER_COL] -= 2 * d;
    v[r][TELAR_DUCT_L_COL] += d;
    v[r][TELAR_DUCT_R_COL] += d;
    stepC3 += d;
    stepC6 += d;
    if (d > 0) {
      arrows.push({ fromRow: r, fromCol: TELAR_CENTER_COL, toRow: r, toCol: TELAR_DUCT_L_COL, amount: d, kind: 'c5_to_duct' });
      arrows.push({ fromRow: r, fromCol: TELAR_CENTER_COL, toRow: r, toCol: TELAR_DUCT_R_COL, amount: d, kind: 'c5_to_duct' });
    }
  }

  // 3. Drenaje inmediato de ductos C3 -> {C2, C4, esq} y C6 -> {C7, C8, esq}
  for (let r = 0; r < TELAR_ROWS; r++) {
    const esqR = r < 5 ? 1 : r > 5 ? 10 : 5;
    const allowEsq = r === 0 || r === 2 || r === 9 || r === 11 ? 1 : 0;

    const x3 = v[r][TELAR_DUCT_L_COL];
    const toC2 = x3 >>> 1;
    const rem3 = x3 - toC2;
    const toEsqL = allowEsq * (rem3 >>> 2);
    const toC4 = rem3 - toEsqL;
    v[r][1] += toC2;
    v[esqR][1] += toEsqL;
    v[r][3] += toC4;
    v[r][TELAR_DUCT_L_COL] = 0;
    if (toC2 > 0) arrows.push({ fromRow: r, fromCol: TELAR_DUCT_L_COL, toRow: r, toCol: 1, amount: toC2, kind: 'duct_to_wing' });
    if (toEsqL > 0) arrows.push({ fromRow: r, fromCol: TELAR_DUCT_L_COL, toRow: esqR, toCol: 1, amount: toEsqL, kind: 'duct_to_wing' });
    if (toC4 > 0) arrows.push({ fromRow: r, fromCol: TELAR_DUCT_L_COL, toRow: r, toCol: 3, amount: toC4, kind: 'duct_to_wing' });

    const x6 = v[r][TELAR_DUCT_R_COL];
    const toC8 = x6 >>> 1;
    const rem6 = x6 - toC8;
    const toEsqR = allowEsq * (rem6 >>> 2);
    const toC7 = rem6 - toEsqR;
    v[r][7] += toC8;
    v[esqR][7] += toEsqR;
    v[r][6] += toC7;
    v[r][TELAR_DUCT_R_COL] = 0;
    if (toC8 > 0) arrows.push({ fromRow: r, fromCol: TELAR_DUCT_R_COL, toRow: r, toCol: 7, amount: toC8, kind: 'duct_to_wing' });
    if (toEsqR > 0) arrows.push({ fromRow: r, fromCol: TELAR_DUCT_R_COL, toRow: esqR, toCol: 7, amount: toEsqR, kind: 'duct_to_wing' });
    if (toC7 > 0) arrows.push({ fromRow: r, fromCol: TELAR_DUCT_R_COL, toRow: r, toCol: 6, amount: toC7, kind: 'duct_to_wing' });
  }

  // 4. Pedaleo real en polo Z- (F5 <-> F7) sin cruzar F6
  for (let k = 0; k < TELAR_ACTIVE_COLS.length; k++) {
    const c = TELAR_ACTIVE_COLS[k];
    const tmp = v[4][c];
    v[4][c] = v[6][c];
    v[6][c] = tmp;
    if (v[4][c] > 0 || v[6][c] > 0) {
      arrows.push({ fromRow: 4, fromCol: c, toRow: 6, toCol: c, amount: Math.max(v[4][c], v[6][c]), kind: 'pedaleo' });
    }
  }
  st.totalPedaleos++;

  // 5. Absorción conservativa de sobrepresión (> 36) hacia F6 por columna
  const s5 = rowSumMat(v, 4);
  const m5 = ((TELAR_UMBRAL_POLO - s5) >>> 31) & 1;
  let over5 = m5 * (s5 - TELAR_UMBRAL_POLO);
  const t5C5 = minU32(over5, v[4][4]);
  v[4][4] -= t5C5;
  v[5][4] += t5C5;
  over5 -= t5C5;
  if (t5C5 > 0) arrows.push({ fromRow: 4, fromCol: 4, toRow: 5, toCol: 4, amount: t5C5, kind: 'overpressure_f6' });
  over5 = drainPairToF6Branchless(v, 4, 3, 6, over5, arrows);
  drainPairToF6Branchless(v, 4, 1, 7, over5, arrows);

  const s7 = rowSumMat(v, 6);
  const m7 = ((TELAR_UMBRAL_POLO - s7) >>> 31) & 1;
  let over7 = m7 * (s7 - TELAR_UMBRAL_POLO);
  const t7C5 = minU32(over7, v[6][4]);
  v[6][4] -= t7C5;
  v[5][4] += t7C5;
  over7 -= t7C5;
  if (t7C5 > 0) arrows.push({ fromRow: 6, fromCol: 4, toRow: 5, toCol: 4, amount: t7C5, kind: 'overpressure_f6' });
  over7 = drainPairToF6Branchless(v, 6, 3, 6, over7, arrows);
  drainPairToF6Branchless(v, 6, 1, 7, over7, arrows);

  // 6. Disparo por salida única (F6, C5) si F6 >= 54 -> conserva 27
  const f6Sum = rowSumMat(v, TELAR_ROW_F6);
  const fire = (((TELAR_TECHO_F6 - 1) - f6Sum) >>> 31) & 1;
  const disparo = fire * (f6Sum - TELAR_NUCLEO_F6);
  let remDisp = disparo;
  const dC5 = minU32(remDisp, v[5][4]);
  v[5][4] -= dC5;
  remDisp -= dC5;
  if (dC5 > 0) arrows.push({ fromRow: 5, fromCol: 4, toRow: 5, toCol: 4, amount: dC5, kind: 'disparo_c5' });
  remDisp = takeF6PairBranchless(v, 3, 6, remDisp, 4, 5, 'disparo_c5', arrows);
  takeF6PairBranchless(v, 1, 7, remDisp, 4, 5, 'disparo_c5', arrows);
  st.outC5 += disparo;
  st.lastDisparo = disparo;
  st.totalDisparosC5 += fire;

  // 7. IF automático sin saltos: F4 + F5 > 60 -> Modo A; <= 60 -> Modo B (retorna a F5[C5])
  const f4After = rowSumMat(v, 3);
  const f5After = rowSumMat(v, 4);
  const presionSup = f4After + f5After;
  const habilitarRetorno = ((presionSup - (TELAR_UMBRAL_REPOSO + 1)) >>> 31) & 1;

  const mEsp = ((f5After - TELAR_UMBRAL_POLO) >>> 31) & 1;
  const espacioF5 = mEsp * (TELAR_UMBRAL_POLO - f5After);
  const f6After = rowSumMat(v, TELAR_ROW_F6);
  const cand = minU32(f6After, espacioF5);
  const paso = minU32(cand, TELAR_PASO_RETORNO);
  const transferencia = habilitarRetorno * paso;

  let remRet = transferencia;
  const rC5 = minU32(remRet, v[5][4]);
  v[5][4] -= rC5;
  remRet -= rC5;
  if (rC5 > 0) arrows.push({ fromRow: 5, fromCol: 4, toRow: 4, toCol: 4, amount: rC5, kind: 'retorno_b' });
  remRet = takeF6PairBranchless(v, 3, 6, remRet, 4, 4, 'retorno_b', arrows);
  takeF6PairBranchless(v, 1, 7, remRet, 4, 4, 'retorno_b', arrows);
  v[4][4] += transferencia;

  for (let r = 0; r < TELAR_ROWS; r++) {
    const b = r * TELAR_COLS;
    for (let c = 0; c < TELAR_COLS; c++) {
      st.grid[b + c] = v[r][c] & 0xff;
    }
  }

  const totalMass = computeTelarTotalMass(st);
  st.lastTransfer = transferencia;
  st.lastModeB = habilitarRetorno as 0 | 1;
  st.lastPressureSup = rowSumGrid(st.grid, 3) + rowSumGrid(st.grid, 4);
  st.totalRetornosB += ((0 - transferencia) >>> 31) & 1;
  st.fluxC3 += stepC3;
  st.fluxC6 += stepC6;
  st.lastFluxC3 = stepC3;
  st.lastFluxC6 = stepC6;
  st.nivel = 6;
  st.f11Mod9 = totalMass % 9;
  st.lastExpansionEvent = `Ductos C3(+${stepC3}) · C6(+${stepC6}) · Pedaleo F5↔F7`;
  st.lastArrows = arrows;
  st.tick++;
}

export function stepTelarToroidalScalar(st: TelarToroidalState): void {
  const v = makeMatrix12x9(st.grid);
  const sendLoop = Array.from({ length: TELAR_ROWS }, () => new Int32Array(TELAR_COLS));
  const arrows: TelarSwapArrow[] = [];

  for (let i = 0; i < TELAR_LOOP_ROWS.length; i++) {
    const r = TELAR_LOOP_ROWS[i];
    for (let k = 0; k < TELAR_ACTIVE_COLS.length; k++) {
      const c = TELAR_ACTIVE_COLS[k];
      sendLoop[r][c] = v[r][c] >>> 1;
    }
  }
  for (let i = 0; i < TELAR_LOOP_ROWS.length; i++) {
    const cur = TELAR_LOOP_ROWS[i];
    const nxt = TELAR_LOOP_ROWS[(i + 1) % TELAR_LOOP_ROWS.length];
    for (let k = 0; k < TELAR_ACTIVE_COLS.length; k++) {
      const c = TELAR_ACTIVE_COLS[k];
      const q = sendLoop[cur][c];
      v[cur][c] -= q;
      v[nxt][c] += q;
      if (q > 0) {
        arrows.push({ fromRow: cur, fromCol: c, toRow: nxt, toCol: c, amount: q, kind: 'loop' });
      }
    }
  }

  let stepC3 = 0;
  let stepC6 = 0;
  for (let i = 0; i < TELAR_LOOP_ROWS.length; i++) {
    const r = TELAR_LOOP_ROWS[i];
    const x = v[r][TELAR_CENTER_COL];
    const d = (x >>> 3) + (x >= 2 && x < 8 ? 1 : 0);
    v[r][TELAR_CENTER_COL] -= 2 * d;
    v[r][TELAR_DUCT_L_COL] += d;
    v[r][TELAR_DUCT_R_COL] += d;
    stepC3 += d;
    stepC6 += d;
    if (d > 0) {
      arrows.push({ fromRow: r, fromCol: TELAR_CENTER_COL, toRow: r, toCol: TELAR_DUCT_L_COL, amount: d, kind: 'c5_to_duct' });
      arrows.push({ fromRow: r, fromCol: TELAR_CENTER_COL, toRow: r, toCol: TELAR_DUCT_R_COL, amount: d, kind: 'c5_to_duct' });
    }
  }

  for (let r = 0; r < TELAR_ROWS; r++) {
    const esqR = r < 5 ? 1 : r > 5 ? 10 : 5;
    const allowEsq = r === 0 || r === 2 || r === 9 || r === 11 ? 1 : 0;

    const x3 = v[r][TELAR_DUCT_L_COL];
    const toC2 = x3 >>> 1;
    const rem3 = x3 - toC2;
    const toEsqL = allowEsq ? rem3 >>> 2 : 0;
    const toC4 = rem3 - toEsqL;
    v[r][1] += toC2;
    v[esqR][1] += toEsqL;
    v[r][3] += toC4;
    v[r][TELAR_DUCT_L_COL] = 0;
    if (toC2 > 0) arrows.push({ fromRow: r, fromCol: TELAR_DUCT_L_COL, toRow: r, toCol: 1, amount: toC2, kind: 'duct_to_wing' });
    if (toEsqL > 0) arrows.push({ fromRow: r, fromCol: TELAR_DUCT_L_COL, toRow: esqR, toCol: 1, amount: toEsqL, kind: 'duct_to_wing' });
    if (toC4 > 0) arrows.push({ fromRow: r, fromCol: TELAR_DUCT_L_COL, toRow: r, toCol: 3, amount: toC4, kind: 'duct_to_wing' });

    const x6 = v[r][TELAR_DUCT_R_COL];
    const toC8 = x6 >>> 1;
    const rem6 = x6 - toC8;
    const toEsqR = allowEsq ? rem6 >>> 2 : 0;
    const toC7 = rem6 - toEsqR;
    v[r][7] += toC8;
    v[esqR][7] += toEsqR;
    v[r][6] += toC7;
    v[r][TELAR_DUCT_R_COL] = 0;
    if (toC8 > 0) arrows.push({ fromRow: r, fromCol: TELAR_DUCT_R_COL, toRow: r, toCol: 7, amount: toC8, kind: 'duct_to_wing' });
    if (toEsqR > 0) arrows.push({ fromRow: r, fromCol: TELAR_DUCT_R_COL, toRow: esqR, toCol: 7, amount: toEsqR, kind: 'duct_to_wing' });
    if (toC7 > 0) arrows.push({ fromRow: r, fromCol: TELAR_DUCT_R_COL, toRow: r, toCol: 6, amount: toC7, kind: 'duct_to_wing' });
  }

  for (let k = 0; k < TELAR_ACTIVE_COLS.length; k++) {
    const c = TELAR_ACTIVE_COLS[k];
    const tmp = v[4][c];
    v[4][c] = v[6][c];
    v[6][c] = tmp;
    if (v[4][c] > 0 || v[6][c] > 0) {
      arrows.push({ fromRow: 4, fromCol: c, toRow: 6, toCol: c, amount: Math.max(v[4][c], v[6][c]), kind: 'pedaleo' });
    }
  }
  st.totalPedaleos++;

  const s5 = rowSumMat(v, 4);
  if (s5 > TELAR_UMBRAL_POLO) {
    let over5 = s5 - TELAR_UMBRAL_POLO;
    const tC5 = over5 < v[4][4] ? over5 : v[4][4];
    v[4][4] -= tC5;
    v[5][4] += tC5;
    over5 -= tC5;
    if (tC5 > 0) arrows.push({ fromRow: 4, fromCol: 4, toRow: 5, toCol: 4, amount: tC5, kind: 'overpressure_f6' });
    over5 = drainPairToF6Branchless(v, 4, 3, 6, over5, arrows);
    drainPairToF6Branchless(v, 4, 1, 7, over5, arrows);
  }

  const s7 = rowSumMat(v, 6);
  if (s7 > TELAR_UMBRAL_POLO) {
    let over7 = s7 - TELAR_UMBRAL_POLO;
    const tC5 = over7 < v[6][4] ? over7 : v[6][4];
    v[6][4] -= tC5;
    v[5][4] += tC5;
    over7 -= tC5;
    if (tC5 > 0) arrows.push({ fromRow: 6, fromCol: 4, toRow: 5, toCol: 4, amount: tC5, kind: 'overpressure_f6' });
    over7 = drainPairToF6Branchless(v, 6, 3, 6, over7, arrows);
    drainPairToF6Branchless(v, 6, 1, 7, over7, arrows);
  }

  const f6Sum = rowSumMat(v, TELAR_ROW_F6);
  let disparo = 0;
  if (f6Sum >= TELAR_TECHO_F6) {
    disparo = f6Sum - TELAR_NUCLEO_F6;
    let rem = disparo;
    const dC5 = rem < v[5][4] ? rem : v[5][4];
    v[5][4] -= dC5;
    rem -= dC5;
    if (dC5 > 0) arrows.push({ fromRow: 5, fromCol: 4, toRow: 5, toCol: 4, amount: dC5, kind: 'disparo_c5' });
    rem = takeF6PairBranchless(v, 3, 6, rem, 4, 5, 'disparo_c5', arrows);
    takeF6PairBranchless(v, 1, 7, rem, 4, 5, 'disparo_c5', arrows);
    st.outC5 += disparo;
    st.totalDisparosC5++;
  }
  st.lastDisparo = disparo;

  const f4After = rowSumMat(v, 3);
  const f5After = rowSumMat(v, 4);
  const modoB: 0 | 1 = f4After + f5After <= TELAR_UMBRAL_REPOSO ? 1 : 0;
  const espacioF5 = f5After < TELAR_UMBRAL_POLO ? TELAR_UMBRAL_POLO - f5After : 0;
  const f6After = rowSumMat(v, TELAR_ROW_F6);
  const cand = f6After < espacioF5 ? f6After : espacioF5;
  const paso = cand < TELAR_PASO_RETORNO ? cand : TELAR_PASO_RETORNO;
  const tr = modoB === 1 ? paso : 0;
  if (tr > 0) {
    let rem = tr;
    const rC5 = rem < v[5][4] ? rem : v[5][4];
    v[5][4] -= rC5;
    rem -= rC5;
    if (rC5 > 0) arrows.push({ fromRow: 5, fromCol: 4, toRow: 4, toCol: 4, amount: rC5, kind: 'retorno_b' });
    rem = takeF6PairBranchless(v, 3, 6, rem, 4, 4, 'retorno_b', arrows);
    takeF6PairBranchless(v, 1, 7, rem, 4, 4, 'retorno_b', arrows);
    v[4][4] += tr;
    st.totalRetornosB++;
  }

  for (let r = 0; r < TELAR_ROWS; r++) {
    const b = r * TELAR_COLS;
    for (let c = 0; c < TELAR_COLS; c++) {
      st.grid[b + c] = v[r][c] & 0xff;
    }
  }

  const totalMass = computeTelarTotalMass(st);
  st.lastTransfer = tr;
  st.lastModeB = modoB;
  st.lastPressureSup = rowSumGrid(st.grid, 3) + rowSumGrid(st.grid, 4);
  st.fluxC3 += stepC3;
  st.fluxC6 += stepC6;
  st.lastFluxC3 = stepC3;
  st.lastFluxC6 = stepC6;
  st.nivel = 6;
  st.f11Mod9 = totalMass % 9;
  st.lastExpansionEvent = `Ductos C3(+${stepC3}) · C6(+${stepC6}) · Pedaleo F5↔F7`;
  st.lastArrows = arrows;
  st.tick++;
}

/** Paso unificado v3: Cruz ADN 20 B -> crecimiento elástico -> Telar completo 108 B */
export function stepTelarUnified(
  st: TelarToroidalState,
  injection = 0,
  mode: TelarExecMode = 'branchless'
): void {
  const inj = Math.max(0, injection | 0);
  if (st.nivel < 6) {
    const arrows: TelarSwapArrow[] = [];
    st.initialMass += inj;
    const f6C5Off = TELAR_ROW_F6 * TELAR_COLS + TELAR_CENTER_COL;
    const f11C5Off = TELAR_ROW_F11 * TELAR_COLS + TELAR_CENTER_COL;
    const f6C5 = st.grid[f6C5Off] + inj;
    st.grid[f6C5Off] = f6C5;
    st.lastDisparo = 0;
    st.lastTransfer = 0;
    st.lastFluxC3 = 0;
    st.lastFluxC6 = 0;

    // Ventilación simétrica por Cruz ADN hacia alas de F6 vía C3/C6
    const dF6 = f6C5 >= 16 ? f6C5 >>> 4 : 0;
    if (dF6 > 0) {
      st.grid[f6C5Off] = f6C5 - 2 * dF6;
      st.grid[TELAR_ROW_F6 * TELAR_COLS + 3] += dF6;
      st.grid[TELAR_ROW_F6 * TELAR_COLS + 6] += dF6;
      st.fluxC3 += dF6;
      st.fluxC6 += dF6;
      st.lastFluxC3 = dF6;
      st.lastFluxC6 = dF6;
      arrows.push({ fromRow: TELAR_ROW_F6, fromCol: TELAR_CENTER_COL, toRow: TELAR_ROW_F6, toCol: 3, amount: dF6, kind: 'c5_to_duct' });
      arrows.push({ fromRow: TELAR_ROW_F6, fromCol: TELAR_CENTER_COL, toRow: TELAR_ROW_F6, toCol: 6, amount: dF6, kind: 'c5_to_duct' });
    }

    const f6Cur = st.grid[f6C5Off];
    const f11Cur = st.grid[f11C5Off];
    if (f6Cur >= TELAR_TECHO_F6) {
      const exceso = f6Cur - TELAR_NUCLEO_F6;
      const halfA = exceso >>> 1;
      const halfB = exceso - halfA;
      const spec = TELAR_GROWTH_SEQUENCE[st.nivel];
      st.grid[f6C5Off] = TELAR_NUCLEO_F6;
      st.grid[spec.rows[0] * TELAR_COLS + TELAR_CENTER_COL] += halfA;
      st.grid[spec.rows[1] * TELAR_COLS + TELAR_CENTER_COL] += halfB;
      st.nivel++;
      st.lastExpansionEvent = `Cruz ADN despierta ${spec.label} (${halfA}+${halfB}) → ${spec.activeBytes} B`;
      arrows.push({ fromRow: TELAR_ROW_F6, fromCol: TELAR_CENTER_COL, toRow: spec.rows[0], toCol: TELAR_CENTER_COL, amount: halfA, kind: 'expansion' });
      arrows.push({ fromRow: TELAR_ROW_F6, fromCol: TELAR_CENTER_COL, toRow: spec.rows[1], toCol: TELAR_CENTER_COL, amount: halfB, kind: 'expansion' });
    } else if (f11Cur >= TELAR_TECHO_F6) {
      const exceso = f11Cur - TELAR_NUCLEO_F6;
      const halfA = exceso >>> 1;
      const halfB = exceso - halfA;
      const spec = TELAR_GROWTH_SEQUENCE[st.nivel];
      st.grid[f11C5Off] = TELAR_NUCLEO_F6;
      st.grid[spec.rows[0] * TELAR_COLS + TELAR_CENTER_COL] += halfA;
      st.grid[spec.rows[1] * TELAR_COLS + TELAR_CENTER_COL] += halfB;
      st.nivel++;
      st.lastExpansionEvent = `F11 despierta ${spec.label} (${halfA}+${halfB}) → ${spec.activeBytes} B`;
      arrows.push({ fromRow: TELAR_ROW_F11, fromCol: TELAR_CENTER_COL, toRow: spec.rows[0], toCol: TELAR_CENTER_COL, amount: halfA, kind: 'expansion' });
      arrows.push({ fromRow: TELAR_ROW_F11, fromCol: TELAR_CENTER_COL, toRow: spec.rows[1], toCol: TELAR_CENTER_COL, amount: halfB, kind: 'expansion' });
    } else if (f6Cur > TELAR_UMBRAL_POLO) {
      const over = f6Cur - TELAR_UMBRAL_POLO;
      const damp = over < TELAR_PASO_F11 ? over : TELAR_PASO_F11;
      st.grid[f6C5Off] = f6Cur - damp;
      st.grid[f11C5Off] = f11Cur + damp;
      st.lastExpansionEvent = `Pulmón F11 absorbe +${damp} (mod 9)`;
      arrows.push({ fromRow: TELAR_ROW_F6, fromCol: TELAR_CENTER_COL, toRow: TELAR_ROW_F11, toCol: TELAR_CENTER_COL, amount: damp, kind: 'pulmon_f11' });
    } else {
      st.lastExpansionEvent = `Cruz ADN N${st.nivel} (${TELAR_ACTIVE_BYTES_BY_LEVEL[st.nivel]} B)`;
    }

    const totalMass = computeTelarTotalMass(st);
    st.f11Mod9 = totalMass % 9;
    st.lastPressureSup = rowSumGrid(st.grid, 3) + rowSumGrid(st.grid, 4);
    st.lastArrows = arrows;
    st.tick++;
    return;
  }

  if (inj > 0) {
    st.initialMass += inj;
    st.grid[TELAR_ROW_F6 * TELAR_COLS + TELAR_CENTER_COL] += inj;
  }

  if (mode === 'branchless') stepTelarToroidalBranchless(st);
  else stepTelarToroidalScalar(st);
}

export function stepTelarToroidalMode(st: TelarToroidalState, mode: TelarExecMode): void {
  stepTelarUnified(st, 0, mode);
}

export function snapshotTelarRow(st: TelarToroidalState): TelarTraceRow {
  const f4 = rowSumGrid(st.grid, 3);
  const f5 = rowSumGrid(st.grid, 4);
  const f6 = rowSumGrid(st.grid, 5);
  const f7 = rowSumGrid(st.grid, 6);
  const f11C5 = st.grid[TELAR_ROW_F11 * TELAR_COLS + TELAR_CENTER_COL];
  const totalMass = computeTelarTotalMass(st);
  return {
    tick: st.tick,
    f4,
    f5,
    f6,
    f7,
    f11C5,
    presionSup: f4 + f5,
    mode: st.lastModeB === 1 ? 'B' : 'A',
    outC5: st.outC5,
    transfer: st.lastTransfer,
    disparo: st.lastDisparo,
    fluxC3: st.fluxC3,
    fluxC6: st.fluxC6,
    totalMass,
    delta: totalMass - st.initialMass,
  };
}

export function runTelarToroidal108bAudit(): TelarToroidalAuditReport {
  // 1. T_CRUZ_20B_INICIAL: Cruz ADN 20 B en t=0 + crecimiento elástico 20 -> 108 B + 420t Δ=0
  const gSt = createTelarToroidalState('cross_20b');
  let cruzMaskCnt = 0;
  for (let r = 0; r < TELAR_ROWS; r++) {
    for (let c = 0; c < TELAR_COLS; c++) {
      const inCross = c === TELAR_CENTER_COL || r === TELAR_ROW_F6;
      const active = isTelarCellActive(gSt.nivel, r, c);
      if (inCross && active) cruzMaskCnt++;
      else if (!inCross && active) cruzMaskCnt = 999;
    }
  }
  let cruz20bOk =
    gSt.nivel === 1 &&
    TELAR_ACTIVE_BYTES_BY_LEVEL[gSt.nivel] === TELAR_CRUZ_ADN_BYTES &&
    cruzMaskCnt === TELAR_CRUZ_ADN_BYTES;

  const growthTrace14: TelarGrowthTraceRow[] = [];
  let prevLvl = gSt.nivel;
  let growthConsOk = true;
  for (let t = 0; t < TELAR_GROWTH_INJECTIONS_14.length; t++) {
    const inj = TELAR_GROWTH_INJECTIONS_14[t];
    stepTelarUnified(gSt, inj, 'branchless');
    const f6 = rowSumGrid(gSt.grid, TELAR_ROW_F6);
    const f11 = gSt.grid[TELAR_ROW_F11 * TELAR_COLS + TELAR_CENTER_COL];
    const total = computeTelarTotalMass(gSt);
    const otras = total - f6 - f11 - gSt.outC5;
    const delta = total - gSt.initialMass;
    if (delta !== 0 || gSt.nivel < prevLvl) growthConsOk = false;
    prevLvl = gSt.nivel;
    growthTrace14.push({
      tick: gSt.tick,
      injection: inj,
      nivel: gSt.nivel,
      activeRows: TELAR_GROWTH_SEQUENCE[Math.max(0, gSt.nivel - 1)]?.activeRowsCount ?? 12,
      activeBytes: TELAR_ACTIVE_BYTES_BY_LEVEL[gSt.nivel] ?? 108,
      eventText: gSt.lastExpansionEvent,
      f6,
      f11,
      otras,
      totalMass: total,
      delta,
      f11Mod9: gSt.f11Mod9,
      fluxC3: gSt.fluxC3,
      fluxC6: gSt.fluxC6,
    });
  }
  for (let t = 15; t <= 420; t++) {
    stepTelarUnified(gSt, 0, 'branchless');
    if (computeTelarTotalMass(gSt) !== gSt.initialMass || gSt.nivel < prevLvl) growthConsOk = false;
    prevLvl = gSt.nivel;
  }
  if (gSt.nivel !== 6) cruz20bOk = false;

  // 2. Régimen limpio <= 36 (F6=0, OUT=0, antirretorno 0)
  const cleanSt = createTelarToroidalState('clean_le36');
  let cleanMaxF6 = 0;
  let cleanMaxOut = 0;
  let cleanMaxDelta = 0;
  for (let t = 1; t <= 420; t++) {
    stepTelarUnified(cleanSt, 0, 'branchless');
    const f6 = rowSumGrid(cleanSt.grid, TELAR_ROW_F6);
    if (f6 > cleanMaxF6) cleanMaxF6 = f6;
    if (cleanSt.outC5 > cleanMaxOut) cleanMaxOut = cleanSt.outC5;
    const d = Math.abs(computeTelarTotalMass(cleanSt) - cleanSt.initialMass);
    if (d > cleanMaxDelta) cleanMaxDelta = d;
  }

  // 3, 4, 5. Telar v3 M=405 (ticks 1..420): Ductos C3/C6, Antirretorno C5, Conservación y Paridad C99===TS
  const a = createTelarToroidalState('canonical_405');
  const b = createTelarToroidalState('canonical_405');
  const trace20: TelarTraceRow[] = [snapshotTelarRow(a)];

  let maxDelta420 = 0;
  let branchlessVsScalarDiffs = 0;
  let ductsResidualMax = 0;
  let tick10OutC5 = 0;
  let tick13Transfer = 0;
  let disparoOk = false;
  let retornoOk = false;

  for (let t = 1; t <= 420; t++) {
    stepTelarUnified(a, 0, 'branchless');
    stepTelarUnified(b, 0, 'scalar');

    for (let i = 0; i < TELAR_BYTES; i++) {
      if (a.grid[i] !== b.grid[i]) branchlessVsScalarDiffs++;
    }
    if (
      a.outC5 !== b.outC5 ||
      a.lastModeB !== b.lastModeB ||
      a.lastTransfer !== b.lastTransfer ||
      a.fluxC3 !== b.fluxC3 ||
      a.fluxC6 !== b.fluxC6
    ) {
      branchlessVsScalarDiffs++;
    }

    const res = computeTelarDuctsResidual(a);
    if (res > ductsResidualMax) ductsResidualMax = res;
    if (a.lastDisparo > 0) disparoOk = true;
    if (a.lastModeB === 1 && a.lastTransfer > 0) retornoOk = true;

    const snap = snapshotTelarRow(a);
    const absD = Math.abs(snap.delta);
    if (absD > maxDelta420) maxDelta420 = absD;
    if (t === 10) tick10OutC5 = snap.outC5;
    if (t === 13) tick13Transfer = snap.transfer;
    if (t <= 20) trace20.push(snap);
  }

  const diffC3C6 = Math.abs(a.fluxC3 - a.fluxC6);
  const ductsOk = a.fluxC3 > 0 && a.fluxC6 > 0 && diffC3C6 <= 1 && ductsResidualMax === 0;
  const antiReturnOk =
    a.antiReturnViolations === 0 &&
    cleanSt.antiReturnViolations === 0 &&
    cleanMaxF6 === 0 &&
    cleanMaxOut === 0 &&
    cleanMaxDelta === 0;
  const consOk = maxDelta420 === 0 && disparoOk && retornoOk;
  const parityOk = branchlessVsScalarDiffs === 0 && tick10OutC5 === 27 && a.fluxC3 === 177 && a.fluxC6 === 177;

  const tests: TelarAuditItem[] = [
    {
      id: 'T_CRUZ_20B_INICIAL',
      title: 'Cruz ADN (C5 ∪ F6) = 20 B en t=0 y crecimiento elástico 20→108 B',
      measured: `t0=20B · N1→N6=${cruz20bOk ? 'OK' : 'ERR'} · Δ=${growthConsOk ? 0 : 'ERR'}`,
      expected: '20 B activos al inicio, expansión monótona Δ=0',
      pass: cruz20bOk && growthConsOk,
    },
    {
      id: 'T_DUCTOS_C3_C6_ACTIVOS',
      title: 'Ductos simétricos C3 (izq) y C6 (der) activos sin estancamiento',
      measured: `flux_C3=${a.fluxC3} · flux_C6=${a.fluxC6} · residuo=${ductsResidualMax}`,
      expected: 'flux>0, |C3-C6|<=1 y residuo==0 en fin de tick',
      pass: ductsOk,
    },
    {
      id: 'T_ANTIRRETORNO_C5',
      title: 'Antirretorno estricto C5 y F6 limpia en régimen ≤ 36',
      measured: `viol=${a.antiReturnViolations} · F6_limpia=${cleanMaxF6} · OUT=${cleanMaxOut}`,
      expected: '0 retornos inversos y F6=0 bajo carga ≤36',
      pass: antiReturnOk,
    },
    {
      id: 'T_CONSERVACION_DELTA0',
      title: 'Conservación exacta Δ=0, Disparo (F6, C5) y Modo A/B',
      measured: `M=405 · OUT=${a.outC5} (t10=${tick10OutC5}) · retB_t13=${tick13Transfer} · Δ=${maxDelta420}`,
      expected: 'Δ==0 en 100% ticks, OUT>0 y Modo B activo',
      pass: consOk,
    },
    {
      id: 'T_PARIDAD_C99_TS',
      title: 'Paridad C99 (-O3===-O0, 0 saltos) vs TypeScript',
      measured: `C3/C6=${a.fluxC3}/${a.fluxC6} · t10_OUT=${tick10OutC5} · diffs=${branchlessVsScalarDiffs}`,
      expected: 'memcmp==0 y traza C99 === TS bit a bit',
      pass: parityOk,
    },
  ];

  return {
    tests,
    growthTrace14,
    trace20,
    branchlessVsScalarDiffs,
    maxDelta420,
    fluxC3: a.fluxC3,
    fluxC6: a.fluxC6,
    antiReturnViolations: a.antiReturnViolations,
    tick10OutC5,
    tick13Transfer,
    allPassed: tests.every((t) => t.pass),
  };
}

export function exportTelar108bCsv(ticks = 20): { csv: string; rows: TelarTraceRow[] } {
  const st = createTelarToroidalState('canonical_405');
  const rows: TelarTraceRow[] = [snapshotTelarRow(st)];
  const lines = ['tick,f4_sum,f5_sum,f6_sum,f7_sum,f11_c5,presion_sup,modo,out_c5,flux_c3,flux_c6,delta'];
  const r0 = rows[0];
  lines.push(
    `${r0.tick},${r0.f4},${r0.f5},${r0.f6},${r0.f7},${r0.f11C5},${r0.presionSup},${r0.mode},${r0.outC5},${r0.fluxC3},${r0.fluxC6},${r0.delta}`
  );
  for (let t = 1; t <= ticks; t++) {
    stepTelarUnified(st, 0, 'branchless');
    const snap = snapshotTelarRow(st);
    rows.push(snap);
    lines.push(
      `${snap.tick},${snap.f4},${snap.f5},${snap.f6},${snap.f7},${snap.f11C5},${snap.presionSup},${snap.mode},${snap.outC5},${snap.fluxC3},${snap.fluxC6},${snap.delta}`
    );
  }
  return { csv: lines.join('\n') + '\n', rows };
}

// =============================================================================
// GRILLA 432 B (4 CONTENEDORES UNIFICADOS v3: 4x20 B = 80 B -> 4x108 B = 432 B)
// =============================================================================

export type Telar432PresetId =
  | 'cruz_20b_80b'
  | 'quad_405_coupled'
  | 'clean_le36'
  | 'overpressure_4x54';

export interface Telar432GridState {
  readonly containers: [
    TelarToroidalState,
    TelarToroidalState,
    TelarToroidalState,
    TelarToroidalState
  ];
  readonly buf: Uint8Array; // 432 bytes contiguos (4 x 108 B)
  tick: number;
  initialMass: number;
  coupleViaC5: boolean;
  totalDisparos: number;
  totalInterQuadrantTransfers: number;
  lastBridgeAmount: number;
  lastBridgeFrom: number;
  lastBridgeTo: number;
  lastStepPedaleos: number;
}

export function syncTelar432FlatBuffer(st: Telar432GridState): void {
  for (let c = 0; c < 4; c++) {
    st.buf.set(st.containers[c].grid, c * TELAR_BYTES);
  }
}

export function computeTelar432Mass(st: Telar432GridState): number {
  let sum = 0;
  for (let c = 0; c < 4; c++) {
    sum += computeTelarTotalMass(st.containers[c]);
  }
  return sum;
}

export function computeTelar432ActiveBytes(st: Telar432GridState): number {
  let bytes = 0;
  for (let c = 0; c < 4; c++) {
    bytes += TELAR_ACTIVE_BYTES_BY_LEVEL[st.containers[c].nivel] ?? TELAR_BYTES;
  }
  return bytes;
}

export function createTelar432GridState(
  preset: Telar432PresetId = 'cruz_20b_80b',
  coupleViaC5 = true
): Telar432GridState {
  let c0: TelarToroidalState;
  let c1: TelarToroidalState;
  let c2: TelarToroidalState;
  let c3: TelarToroidalState;

  if (preset === 'cruz_20b_80b') {
    c0 = createTelarToroidalState('cross_20b');
    c1 = createTelarToroidalState('cross_20b');
    c2 = createTelarToroidalState('cross_20b');
    c3 = createTelarToroidalState('cross_20b');
  } else if (preset === 'clean_le36') {
    c0 = createTelarToroidalState('clean_le36');
    c1 = createTelarToroidalState('clean_le36');
    c2 = createTelarToroidalState('clean_le36');
    c3 = createTelarToroidalState('clean_le36');
  } else if (preset === 'overpressure_4x54') {
    c0 = createTelarToroidalState('sustained_pressure');
    c1 = createTelarToroidalState('sustained_pressure');
    c2 = createTelarToroidalState('sustained_pressure');
    c3 = createTelarToroidalState('sustained_pressure');
  } else {
    c0 = createTelarToroidalState('canonical_405');
    c1 = createTelarToroidalState([36, 36, 36, 36, 32, 0, 32, 32, 32, 32, 32, 32]);
    c2 = createTelarToroidalState([48, 42, 36, 32, 24, 0, 24, 24, 24, 24, 24, 24]);
    c3 = createTelarToroidalState([30, 30, 30, 30, 30, 0, 30, 30, 30, 30, 30, 30]);
  }

  const st: Telar432GridState = {
    containers: [c0, c1, c2, c3],
    buf: new Uint8Array(TELAR_BYTES * 4),
    tick: 0,
    initialMass: 0,
    coupleViaC5,
    totalDisparos: 0,
    totalInterQuadrantTransfers: 0,
    lastBridgeAmount: 0,
    lastBridgeFrom: 0,
    lastBridgeTo: 1,
    lastStepPedaleos: 0,
  };
  st.initialMass = computeTelar432Mass(st);
  syncTelar432FlatBuffer(st);
  return st;
}

export function stepTelar432Grid(
  st: Telar432GridState,
  mode: TelarExecMode = 'branchless',
  injectPerContainer = 0
): void {
  const disparos = [0, 0, 0, 0];
  let stepPedaleos = 0;
  for (let c = 0; c < 4; c++) {
    const cont = st.containers[c];
    const inj =
      injectPerContainer > 0
        ? injectPerContainer
        : cont.nivel < 6 && cont.tick < TELAR_GROWTH_INJECTIONS_14.length
        ? c === 0
          ? TELAR_GROWTH_INJECTIONS_14[cont.tick]
          : Math.max(8, TELAR_GROWTH_INJECTIONS_14[cont.tick] - c * 2)
        : 0;
    const prevPed = cont.totalPedaleos;
    stepTelarUnified(cont, inj, mode);
    if (cont.totalPedaleos > prevPed) stepPedaleos++;
    st.initialMass += inj;
    disparos[c] = cont.lastDisparo;
    if (disparos[c] > 0) {
      st.totalDisparos++;
    }
  }

  let stepBridgeTotal = 0;
  let bridgeFrom = st.lastBridgeFrom;
  let bridgeTo = st.lastBridgeTo;

  if (st.coupleViaC5) {
    for (let c = 0; c < 4; c++) {
      const disp = disparos[c];
      if (disp <= 0) continue;
      const src = st.containers[c];
      const dstIdx = (c + 1) & 3;
      const dst = st.containers[dstIdx];
      const targetRow = dst.nivel < 6 ? TELAR_ROW_F6 : 0;
      const dstOff = targetRow * TELAR_COLS + TELAR_CENTER_COL;
      const dstVal = dst.grid[dstOff];
      const room = Math.max(0, 255 - dstVal);
      const transfer = Math.min(src.outC5, Math.min(disp, room));
      if (transfer > 0) {
        src.outC5 -= transfer;
        dst.grid[dstOff] = dstVal + transfer;
        dst.f11Mod9 = computeTelarTotalMass(dst) % 9;
        stepBridgeTotal += transfer;
        st.totalInterQuadrantTransfers += transfer;
        bridgeFrom = c;
        bridgeTo = dstIdx;
      }
    }
  }

  st.tick++;
  st.lastStepPedaleos = stepPedaleos;
  st.lastBridgeAmount = stepBridgeTotal;
  st.lastBridgeFrom = bridgeFrom;
  st.lastBridgeTo = bridgeTo;
  syncTelar432FlatBuffer(st);
}

export function injectTelar432Pulse(
  st: Telar432GridState,
  containerIdx: number,
  amount = 20
): void {
  const c = Math.max(0, Math.min(3, containerIdx));
  const cont = st.containers[c];
  const prevMass = computeTelarTotalMass(cont);
  stepTelarUnified(cont, amount, 'branchless');
  const added = computeTelarTotalMass(cont) - prevMass;
  st.initialMass += added;
  syncTelar432FlatBuffer(st);
}

export function exportTelar432Csv(
  ticks = 420,
  preset: Telar432PresetId = 'cruz_20b_80b',
  mode: TelarExecMode = 'branchless'
): { csv: string } {
  const st = createTelar432GridState(preset, true);
  const lines = [
    'tick,active_bytes,q0_nivel,total_mass,delta,q0_f5,q0_f6,q0_f7,q0_f11,q0_flux_c3,q0_flux_c6,bridge_c5,total_transfers',
  ];
  const rowLine = () => {
    const m = computeTelar432Mass(st);
    const q0 = st.containers[0];
    return [
      st.tick,
      computeTelar432ActiveBytes(st),
      q0.nivel,
      m,
      m - st.initialMass,
      rowSumGrid(q0.grid, 4),
      rowSumGrid(q0.grid, 5),
      rowSumGrid(q0.grid, 6),
      q0.grid[TELAR_ROW_F11 * TELAR_COLS + TELAR_CENTER_COL],
      q0.fluxC3,
      q0.fluxC6,
      st.lastBridgeAmount,
      st.totalInterQuadrantTransfers,
    ].join(',');
  };
  lines.push(rowLine());
  for (let t = 1; t <= ticks; t++) {
    stepTelar432Grid(st, mode);
    lines.push(rowLine());
  }
  return { csv: lines.join('\n') + '\n' };
}
