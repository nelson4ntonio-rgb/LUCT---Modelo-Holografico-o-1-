/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * BANCO DE PRUEBAS DEL RESONADOR TANQUE LC CONSERVATIVO (Δ = 0)
 * Circuito completo:
 *   Inductancia L (3 × 5 = 15) >> Motor 12 × 9 (108 B, luct_c99_red_mirror) >> Capacitancia C (4 × 5 = 20)
 *
 * Principio geométrico de necesidad negativa:
 * - L (3 × 5 = 15 celdas) solo puede compensar las primeras 3 filas de C (15 celdas).
 * - La 4.ª fila abierta de C (20 - 15 = 5 celdas vacantes) mantiene ΔV ≠ 0 sin umbrales arbitrarios.
 * - Solo un cierre externo que complete las 5 celdas de la fila 4 produce ΔV = 0 en Celda 0 (reposo).
 * - Si occA + occB > 63 (o compuerta {C3, C6} = 0), la válvula refleja el pulso en 2 ticks e invierte
 *   el flujo hacia el hemisferio opuesto.
 * - Inmutable: no altera luct_automata.h ni luct_automata.c.
 */

import {
  LUCT_COLS,
  LUCT_FILAS,
  LUCT_MAX_CARGA_CELDA,
  LuctContenedor,
  LuctTicketAduana,
  luctAduanaEvaluar,
  luctConfigDefault,
  luctContenedorCruz20b,
  luctContenedorInit,
  luctContenedorInyectarC5,
  luctContenedorMasaInterna,
  luctContenedorMasaTotal,
  luctContenedorStep,
  luctContenedorSumaAlaDer,
  luctContenedorSumaAlaIzq,
  luctContenedorSumaFila,
} from './luct_c99_red_mirror';
import {
  LUCT_CAMPO_15,
  LUCT_VALVE_CEILING,
  StructuralTensionBoundaryEval,
  evaluateBoundaryCrossGate,
} from './luct_ports_engine';

export const LC_L_ROWS = 3;
export const LC_L_COLS = 5;
export const LC_L_CELLS = LC_L_ROWS * LC_L_COLS; // 15

export const LC_C_ROWS = 4;
export const LC_C_COLS = 5;
export const LC_C_CELLS = LC_C_ROWS * LC_C_COLS; // 20
export const LC_ROW4_OPEN_CELLS = LC_C_CELLS - LC_L_CELLS; // 5

export const LC_UNIT_PER_CELL = 6; // 15 * 6 = 90 (L max), 20 * 6 = 120 (C max), 5 * 6 = 30 (fila 4)
export const LC_POLO_BYTES = 54; // 6 * 9
export const LC_MOTOR_BYTES = 108; // 12 * 9
export const LC_BISAGRA_5_BIN = '101₂';
export const LC_REFLECTION_TICKS = 2;

export type LcResonatorRegime =
  | 'FILA_4_ABIERTA'
  | 'CIERRE_EXACTO_EQUILIBRIO'
  | 'TECHO_SATURADO_INVERSION';

export type LcLateralDirection = 'IZQUIERDA' | 'CENTRO' | 'DERECHA';
export type LcBreatherCode = 54 | 55 | 56;

export interface LcStationReadout {
  id: 'E1' | 'E2' | 'E3' | 'E4';
  label: string;
  syncNode: 'F3' | 'F6' | 'F9' | 'F12';
  rowIndices: [number, number, number];
  mass: number;
  syncNodeMass: number;
}

export interface LcMirrorPairReadout {
  northRow1Based: number;
  southRow1Based: number;
  northMass: number;
  southMass: number;
  pairSum: number;
  complementMod99: number;
}

export interface LcTelemetrySnapshot {
  tick: number;
  regime: LcResonatorRegime;
  // Masa y conservación Δ = 0
  massPoolIn: number;
  massL: number;
  massMotor: number;
  massMotorInternal: number;
  massMotorOutF6: number;
  massC: number;
  massPoolOut: number;
  totalAccountedMass: number;
  totalSeededMass: number;
  conservationDelta: number;
  // Geometría L (3x5) vs C (4x5)
  lActiveCells: number;
  lOpenCells: number;
  cActiveCells: number;
  cCoreActiveCells: number; // Filas 1..3 (0..15)
  cRow4ActiveCells: number; // Fila 4 (0..5)
  cRow4OpenCells: number; // 5 - cRow4ActiveCells (necesidad negativa)
  deltaVCells: number; // 20 - cActiveCells
  deltaVMass: number; // (20 * 6) - massC
  cFlankLeftMass: number; // cols 0..1 de C
  cFlankRightMass: number; // cols 3..4 de C
  cAxisMass: number; // col 2 de C
  // Motor 12x9
  stations: LcStationReadout[];
  poloNorteMass: number; // F1..F6
  poloSurMass: number; // F7..F12
  mirrorPairs: LcMirrorPairReadout[];
  alaIzqMotorMass: number; // C2..C4
  alaDerMotorMass: number; // C6..C8
  c3GateMass: number; // col 2 (C3)
  c6GateMass: number; // col 5 (C6)
  c5AxisMass: number; // col 4 (C5)
  f6Mass: number; // F6 (idx 5)
  f7Mass: number; // F7 (idx 6)
  celda0Mass: number; // F6[C5] + F7[C5]
  breatherCode: LcBreatherCode;
  adn20Mask: number;
  // Válvula, aduana y cinemática del banco
  occA: number;
  occB: number;
  occSum: number;
  boundaryEval: StructuralTensionBoundaryEval;
  aduanaTicket: LuctTicketAduana;
  valveOpenC3C6: boolean;
  reflectionTicksLeft: number;
  activeHemisphere: 'IZQ' | 'DER';
  suctionActive: boolean;
  steerDirection: LcLateralDirection;
  legSpeedUnits: number; // 0 cuando ΔV = 0 o durante inversión de pausa
  reasonText: string;
}

export interface LcResonatorTickEvent {
  tick: number;
  regime: LcResonatorRegime;
  steerDirection: LcLateralDirection;
  cRow4OpenCells: number;
  occSum: number;
  valveOpenC3C6: boolean;
  reflectionTicksLeft: number;
  conservationDelta: number;
  note: string;
}

export interface LcResonatorBenchState {
  tick: number;
  // Reservorios para SWAP conservativo (Δ = 0)
  poolIn: number;
  poolOut: number;
  totalSeededMass: number;
  // Capa Inductiva L (3 x 5 = 15)
  L: number[][];
  // Motor Central 12 x 9 (108 B, espejo C99 real)
  motor: LuctContenedor;
  // Capa Capacitiva C (4 x 5 = 20)
  C: number[][];
  // Dinámica de válvula / inversión / desgaste
  activeHemisphere: 'IZQ' | 'DER';
  reflectionTicksLeft: number;
  wearEnabled: boolean;
  wearCadenceTicks: number;
  ticksSinceLastWear: number;
  breatherCode: LcBreatherCode;
  lastTelemetry: LcTelemetrySnapshot;
  history: LcResonatorTickEvent[];
}

export interface LcBenchTestResult {
  id:
    | 'LC_T1_GEOMETRIA_3X5_VS_4X5'
    | 'LC_T2_SUCCION_FILA4_ABIERTA'
    | 'LC_T3_CIERRE_EXACTO_DV0'
    | 'LC_T4_TECHO_63_REFLEXION_2TICKS'
    | 'LC_T5_COMPENSACION_LATERAL_C3_C6_C5'
    | 'LC_T6_DESGASTE_CICLICO_CONSERVATIVO'
    | 'LC_T7_CN1_RUPTURA_CONSERVACION';
  titulo: string;
  medido: string;
  esperado: string;
  pass: boolean;
}

export interface LcBenchAuditReport {
  allPass: boolean;
  passed: number;
  total: number;
  results: LcBenchTestResult[];
}

function createZeroGrid(rows: number, cols: number): number[][] {
  return Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
}

function cloneGrid(g: number[][]): number[][] {
  return g.map((r) => r.slice());
}

export function sumGrid(g: number[][]): number {
  let s = 0;
  for (let r = 0; r < g.length; r++) {
    for (let c = 0; c < g[r].length; c++) {
      s += g[r][c];
    }
  }
  return s;
}

function countActiveCellsInRows(g: number[][], rowStart: number, rowEndExclusive: number): number {
  let cnt = 0;
  for (let r = rowStart; r < rowEndExclusive; r++) {
    for (let c = 0; c < g[r].length; c++) {
      if (g[r][c] > 0) cnt++;
    }
  }
  return cnt;
}

function cloneMotor(src: LuctContenedor): LuctContenedor {
  return {
    ...src,
    m: src.m.map((row) => row.slice()),
    c9_reloj: src.c9_reloj.slice(),
    cfg: { ...src.cfg },
  };
}

export function computeLcTelemetry(state: LcResonatorBenchState): LcTelemetrySnapshot {
  const massL = sumGrid(state.L);
  const massMotorInternal = luctContenedorMasaInterna(state.motor);
  const massMotorOutF6 = state.motor.out_f6_c5;
  const massMotor = luctContenedorMasaTotal(state.motor);
  const massC = sumGrid(state.C);
  const totalAccountedMass = state.poolIn + massL + massMotor + massC + state.poolOut;
  const conservationDelta = totalAccountedMass - state.totalSeededMass;

  const lActiveCells = countActiveCellsInRows(state.L, 0, LC_L_ROWS);
  const lOpenCells = LC_L_CELLS - lActiveCells;

  const cCoreActiveCells = countActiveCellsInRows(state.C, 0, 3);
  const cRow4ActiveCells = countActiveCellsInRows(state.C, 3, 4);
  const cActiveCells = cCoreActiveCells + cRow4ActiveCells;
  const cRow4OpenCells = LC_ROW4_OPEN_CELLS - cRow4ActiveCells;
  const deltaVCells = LC_C_CELLS - cActiveCells;
  const deltaVMass = LC_C_CELLS * LC_UNIT_PER_CELL - massC;

  let cFlankLeftMass = 0;
  let cFlankRightMass = 0;
  let cAxisMass = 0;
  for (let r = 0; r < LC_C_ROWS; r++) {
    cFlankLeftMass += state.C[r][0] + state.C[r][1];
    cAxisMass += state.C[r][2];
    cFlankRightMass += state.C[r][3] + state.C[r][4];
  }

  const stations: LcStationReadout[] = [
    {
      id: 'E1',
      label: 'Estación 1 (F1–F3)',
      syncNode: 'F3',
      rowIndices: [0, 1, 2],
      mass:
        luctContenedorSumaFila(state.motor, 0) +
        luctContenedorSumaFila(state.motor, 1) +
        luctContenedorSumaFila(state.motor, 2),
      syncNodeMass: luctContenedorSumaFila(state.motor, 2),
    },
    {
      id: 'E2',
      label: 'Estación 2 (F4–F6)',
      syncNode: 'F6',
      rowIndices: [3, 4, 5],
      mass:
        luctContenedorSumaFila(state.motor, 3) +
        luctContenedorSumaFila(state.motor, 4) +
        luctContenedorSumaFila(state.motor, 5),
      syncNodeMass: luctContenedorSumaFila(state.motor, 5),
    },
    {
      id: 'E3',
      label: 'Estación 3 (F7–F9)',
      syncNode: 'F9',
      rowIndices: [6, 7, 8],
      mass:
        luctContenedorSumaFila(state.motor, 6) +
        luctContenedorSumaFila(state.motor, 7) +
        luctContenedorSumaFila(state.motor, 8),
      syncNodeMass: luctContenedorSumaFila(state.motor, 8),
    },
    {
      id: 'E4',
      label: 'Estación 4 (F10–F12)',
      syncNode: 'F12',
      rowIndices: [9, 10, 11],
      mass:
        luctContenedorSumaFila(state.motor, 9) +
        luctContenedorSumaFila(state.motor, 10) +
        luctContenedorSumaFila(state.motor, 11),
      syncNodeMass: luctContenedorSumaFila(state.motor, 11),
    },
  ];

  const poloNorteMass = stations[0].mass + stations[1].mass;
  const poloSurMass = stations[2].mass + stations[3].mass;

  const mirrorPairs: LcMirrorPairReadout[] = [];
  for (let i = 0; i < 6; i++) {
    const southIdx = 11 - i;
    const northMass = luctContenedorSumaFila(state.motor, i);
    const southMass = luctContenedorSumaFila(state.motor, southIdx);
    const pairSum = northMass + southMass;
    mirrorPairs.push({
      northRow1Based: i + 1,
      southRow1Based: southIdx + 1,
      northMass,
      southMass,
      pairSum,
      complementMod99: pairSum % 99,
    });
  }

  let c3GateMass = 0;
  let c6GateMass = 0;
  let c5AxisMass = 0;
  for (let r = 0; r < LUCT_FILAS; r++) {
    c3GateMass += state.motor.m[r][2];
    c5AxisMass += state.motor.m[r][4];
    c6GateMass += state.motor.m[r][5];
  }

  const alaIzqMotorMass = luctContenedorSumaAlaIzq(state.motor);
  const alaDerMotorMass = luctContenedorSumaAlaDer(state.motor);
  const f6Mass = luctContenedorSumaFila(state.motor, 5);
  const f7Mass = luctContenedorSumaFila(state.motor, 6);
  const celda0Mass = state.motor.m[5][4] + state.motor.m[6][4];
  const adn20Mask = luctContenedorCruz20b(state.motor);

  // Presión en aduana: occA (escala unitaria de L=15 + F5/F6) vs occB (escala unitaria de C=20 + ductos C3/C6)
  // En régimen normal (Campo 15 + C<=20), occA + occB permanece <= 63 y permeable (gate = 1).
  // En sobrepresión, supera 63 (y/o lhs < rhs => gate = 0), cerrando {C3, C6}.
  const f5Mass = luctContenedorSumaFila(state.motor, 4);
  const occARaw =
    Math.floor(massL / LC_UNIT_PER_CELL) + Math.floor((f5Mass + f6Mass) / 3);
  const occBRaw =
    Math.floor(massC / LC_UNIT_PER_CELL) +
    Math.floor((c3GateMass + c6GateMass + massMotorOutF6) / 3);
  const occA = Math.min(LUCT_VALVE_CEILING, occARaw);
  const occB = Math.min(LUCT_VALVE_CEILING, occBRaw);
  const occSum = occARaw + occBRaw;

  const boundaryEval = evaluateBoundaryCrossGate(occA, occB);
  const aduanaTicket = luctAduanaEvaluar(Math.min(4032, massMotor + massC), Math.max(occARaw, occBRaw));

  const overCeiling =
    occSum > LUCT_VALVE_CEILING ||
    boundaryEval.gate === 0 ||
    aduanaTicket.estado === 'ADUANA_ENLACE_SATURADO';
  const reflectionActive = state.reflectionTicksLeft > 0;
  const valveOpenC3C6 = !overCeiling && !reflectionActive;

  // Régimen geométrico puro (sin umbrales subjetivos)
  let regime: LcResonatorRegime;
  let suctionActive: boolean;
  let steerDirection: LcLateralDirection;
  let legSpeedUnits: number;
  let reasonText: string;

  if (overCeiling || reflectionActive) {
    regime = 'TECHO_SATURADO_INVERSION';
    suctionActive = false;
    steerDirection = state.activeHemisphere === 'IZQ' ? 'IZQUIERDA' : 'DERECHA';
    legSpeedUnits = reflectionActive ? 0 : 1;
    reasonText = `occA+occB=${occSum} (>63) o frontera saturada: válvula {C3,C6}=0, reflexión ${state.reflectionTicksLeft} ticks e inversión a hemisferio ${state.activeHemisphere}.`;
  } else if (cRow4OpenCells === 0 && cActiveCells === LC_C_CELLS) {
    regime = 'CIERRE_EXACTO_EQUILIBRIO';
    suctionActive = false;
    steerDirection = 'CENTRO';
    legSpeedUnits = 0;
    reasonText = `C (4×5=${LC_C_CELLS}) cerrada al 100% desde el exterior: ΔV = 0 en Celda 0 → patas en reposo (0) por equilibrio físico.`;
  } else {
    regime = 'FILA_4_ABIERTA';
    suctionActive = true;
    // Dirección geométrica: compensar el flanco con más vacantes en C (o más carga inductiva en L)
    const row4LeftOpen = (state.C[3][0] === 0 ? 1 : 0) + (state.C[3][1] === 0 ? 1 : 0);
    const row4RightOpen = (state.C[3][3] === 0 ? 1 : 0) + (state.C[3][4] === 0 ? 1 : 0);
    if (row4LeftOpen > row4RightOpen || (row4LeftOpen === row4RightOpen && cFlankLeftMass < cFlankRightMass)) {
      steerDirection = 'IZQUIERDA';
    } else if (row4RightOpen > row4LeftOpen || (row4LeftOpen === row4RightOpen && cFlankRightMass < cFlankLeftMass)) {
      steerDirection = 'DERECHA';
    } else {
      steerDirection = state.activeHemisphere === 'IZQ' ? 'IZQUIERDA' : 'DERECHA';
    }
    legSpeedUnits = cRow4OpenCells; // Proporcional entero directo a celdas abiertas (1..5)
    reasonText = `4.ª fila abierta (${cRow4OpenCells}/5 vacantes, ΔV=${deltaVCells} celdas): succión F6 activa hacia C vía {C3,C6}→C5.`;
  }

  return {
    tick: state.tick,
    regime,
    massPoolIn: state.poolIn,
    massL,
    massMotor,
    massMotorInternal,
    massMotorOutF6,
    massC,
    massPoolOut: state.poolOut,
    totalAccountedMass: totalAccountedMass,
    totalSeededMass: state.totalSeededMass,
    conservationDelta,
    lActiveCells,
    lOpenCells,
    cActiveCells,
    cCoreActiveCells,
    cRow4ActiveCells,
    cRow4OpenCells,
    deltaVCells,
    deltaVMass,
    cFlankLeftMass,
    cFlankRightMass,
    cAxisMass,
    stations,
    poloNorteMass,
    poloSurMass,
    mirrorPairs,
    alaIzqMotorMass,
    alaDerMotorMass,
    c3GateMass,
    c6GateMass,
    c5AxisMass,
    f6Mass,
    f7Mass,
    celda0Mass,
    breatherCode: state.breatherCode,
    adn20Mask,
    occA,
    occB,
    occSum,
    boundaryEval,
    aduanaTicket,
    valveOpenC3C6,
    reflectionTicksLeft: state.reflectionTicksLeft,
    activeHemisphere: state.activeHemisphere,
    suctionActive,
    steerDirection,
    legSpeedUnits,
    reasonText,
  };
}

/**
 * Crea el banco de pruebas LC conservativo.
 * Semilla por defecto: 300 unidades en poolIn (permite sostener L=90, Motor<=90 y C=120 con Δ=0).
 */
export function createLcResonatorBenchState(options?: {
  seedPoolIn?: number;
  initialLoadL?: 'CAMPO_15' | 'FLANCO_IZQ' | 'FLANCO_DER' | 'VACIO';
  wearEnabled?: boolean;
  wearCadenceTicks?: number;
}): LcResonatorBenchState {
  const seedPoolIn = options?.seedPoolIn ?? 300;
  const initialLoadL = options?.initialLoadL ?? 'CAMPO_15';
  const motor = luctContenedorInit(
    luctConfigDefault('LUCT_START_COMPLETO_N6', 'LUCT_F7_PEDAL_ACTIVO')
  );
  const L = createZeroGrid(LC_L_ROWS, LC_L_COLS);
  const C = createZeroGrid(LC_C_ROWS, LC_C_COLS);

  const state: LcResonatorBenchState = {
    tick: 0,
    poolIn: seedPoolIn,
    poolOut: 0,
    totalSeededMass: seedPoolIn,
    L,
    motor,
    C,
    activeHemisphere: 'IZQ',
    reflectionTicksLeft: 0,
    wearEnabled: options?.wearEnabled ?? true,
    wearCadenceTicks: options?.wearCadenceTicks ?? 4,
    ticksSinceLastWear: 0,
    breatherCode: 54,
    lastTelemetry: null as unknown as LcTelemetrySnapshot,
    history: [],
  };

  if (initialLoadL === 'CAMPO_15') {
    injectPatternIntoL(state, 'CAMPO_15');
  } else if (initialLoadL === 'FLANCO_IZQ') {
    injectPatternIntoL(state, 'FLANCO_IZQ');
  } else if (initialLoadL === 'FLANCO_DER') {
    injectPatternIntoL(state, 'FLANCO_DER');
  }

  state.lastTelemetry = computeLcTelemetry(state);
  return state;
}

export function cloneLcResonatorBenchState(src: LcResonatorBenchState): LcResonatorBenchState {
  const copy: LcResonatorBenchState = {
    ...src,
    L: cloneGrid(src.L),
    motor: cloneMotor(src.motor),
    C: cloneGrid(src.C),
    history: src.history.slice(),
    lastTelemetry: src.lastTelemetry,
  };
  copy.lastTelemetry = computeLcTelemetry(copy);
  return copy;
}

/**
 * Inyecta carga en L (3×5) mediante SWAP conservativo desde poolIn (Δ = 0).
 */
export function injectPatternIntoL(
  state: LcResonatorBenchState,
  pattern: 'CAMPO_15' | 'FLANCO_IZQ' | 'FLANCO_DER' | 'SOBREPRESION_63'
): void {
  if (pattern === 'CAMPO_15') {
    for (let r = 0; r < LC_L_ROWS; r++) {
      for (let c = 0; c < LC_L_COLS; c++) {
        const need = Math.max(0, LC_UNIT_PER_CELL - state.L[r][c]);
        const q = Math.min(need, state.poolIn);
        state.L[r][c] += q;
        state.poolIn -= q;
      }
    }
  } else if (pattern === 'FLANCO_IZQ') {
    for (let r = 0; r < LC_L_ROWS; r++) {
      for (const c of [0, 1]) {
        const need = Math.max(0, LC_UNIT_PER_CELL - state.L[r][c]);
        const q = Math.min(need, state.poolIn);
        state.L[r][c] += q;
        state.poolIn -= q;
      }
    }
  } else if (pattern === 'FLANCO_DER') {
    for (let r = 0; r < LC_L_ROWS; r++) {
      for (const c of [3, 4]) {
        const need = Math.max(0, LC_UNIT_PER_CELL - state.L[r][c]);
        const q = Math.min(need, state.poolIn);
        state.L[r][c] += q;
        state.poolIn -= q;
      }
    }
  } else if (pattern === 'SOBREPRESION_63') {
    // Carga densa para forzar occA + occB > 63 respetando Δ = 0
    for (let r = 0; r < LC_L_ROWS; r++) {
      for (let c = 0; c < LC_L_COLS; c++) {
        const target = 14;
        const need = Math.max(0, target - state.L[r][c]);
        const q = Math.min(need, state.poolIn);
        state.L[r][c] += q;
        state.poolIn -= q;
      }
    }
    const motorBoost = Math.min(90, state.poolIn);
    if (motorBoost > 0) {
      luctContenedorInyectarC5(state.motor, 5, motorBoost);
      state.poolIn -= motorBoost;
    }
  }
  state.lastTelemetry = computeLcTelemetry(state);
}

/**
 * Alterna o recarga manualmente una celda de L (3×5) mediante SWAP conservativo con poolIn.
 */
export function toggleCellInL(state: LcResonatorBenchState, row: number, col: number): void {
  if (row < 0 || row >= LC_L_ROWS || col < 0 || col >= LC_L_COLS) return;
  if (state.L[row][col] > 0) {
    const q = state.L[row][col];
    state.L[row][col] = 0;
    state.poolIn += q;
  } else {
    const q = Math.min(LC_UNIT_PER_CELL, state.poolIn);
    state.L[row][col] += q;
    state.poolIn -= q;
  }
  state.lastTelemetry = computeLcTelemetry(state);
}

/**
 * Completa o vacía la 4.ª fila abierta de C (5 celdas) desde el exterior mediante SWAP conservativo.
 * Simula encontrar comida/sombra que cierra las 5 celdas faltantes (C = 20/20 → ΔV = 0).
 */
export function applyExternalClosureRow4(state: LcResonatorBenchState, mode: 'CERRAR_FILA_4' | 'VACIAR_FILA_4'): void {
  if (mode === 'CERRAR_FILA_4') {
    for (let r = 0; r < LC_C_ROWS; r++) {
      for (let c = 0; c < LC_C_COLS; c++) {
        if (state.C[r][c] < LC_UNIT_PER_CELL) {
          const need = LC_UNIT_PER_CELL - state.C[r][c];
          const fromOut = Math.min(need, state.poolOut);
          state.C[r][c] += fromOut;
          state.poolOut -= fromOut;
          let rem = need - fromOut;
          if (rem > 0) {
            const fromIn = Math.min(rem, state.poolIn);
            state.C[r][c] += fromIn;
            state.poolIn -= fromIn;
            rem -= fromIn;
          }
          for (let lr = 0; lr < LC_L_ROWS && rem > 0; lr++) {
            for (let lc = 0; lc < LC_L_COLS && rem > 0; lc++) {
              if (state.L[lr][lc] > 0) {
                const take = Math.min(rem, state.L[lr][lc]);
                state.L[lr][lc] -= take;
                state.C[r][c] += take;
                rem -= take;
              }
            }
          }
          if (rem > 0 && state.motor.out_f6_c5 > 0) {
            const take = Math.min(rem, state.motor.out_f6_c5);
            state.motor.out_f6_c5 -= take;
            state.C[r][c] += take;
            rem -= take;
          }
          for (let mr = 0; mr < LUCT_FILAS && rem > 0; mr++) {
            for (let mc = 0; mc < LUCT_COLS && rem > 0; mc++) {
              if (state.motor.m[mr][mc] > 0) {
                const take = Math.min(rem, state.motor.m[mr][mc]);
                state.motor.m[mr][mc] -= take;
                state.C[r][c] += take;
                rem -= take;
              }
            }
          }
        }
      }
    }
    state.breatherCode = 55; // Celda 0 en equilibrio neutro
  } else {
    for (let c = 0; c < LC_C_COLS; c++) {
      const q = state.C[3][c];
      if (q > 0) {
        state.C[3][c] = 0;
        state.poolIn += q;
      }
    }
    state.breatherCode = 54;
  }
  state.lastTelemetry = computeLcTelemetry(state);
}

/**
 * Control Negativo CN1: rompe intencionalmente la conservación (solo para pruebas de auditoría CN1).
 */
export function injectNonConservativeBreakCN1(state: LcResonatorBenchState, illicitDelta: number): void {
  state.C[3][2] += Math.floor(illicitDelta);
  state.lastTelemetry = computeLcTelemetry(state);
}

/**
 * Transfiere carga desde motor.out_f6_c5 y estaciones/alas del motor hacia C (filas 0..2, 3×5=15)
 * en sentido inverso, manteniendo la 4.ª fila (5 celdas) abierta hasta que llegue cierre externo.
 */
function swapMotorToCapacitiveC(state: LcResonatorBenchState, preferHemisphere: 'IZQ' | 'DER'): number {
  let transferred = 0;
  const coreOrder: Array<[number, number]> = [];
  const colOrder =
    preferHemisphere === 'IZQ' ? [0, 1, 2, 3, 4] : [4, 3, 2, 1, 0];
  for (let r = 2; r >= 0; r--) {
    for (const c of colOrder) {
      coreOrder.push([r, c]);
    }
  }

  let availOut = state.motor.out_f6_c5;
  for (const [r, c] of coreOrder) {
    if (availOut <= 0) break;
    const space = Math.max(0, LC_UNIT_PER_CELL - state.C[r][c]);
    if (space <= 0) continue;
    const q = Math.min(space, availOut, LC_UNIT_PER_CELL);
    state.motor.out_f6_c5 -= q;
    state.C[r][c] += q;
    availOut -= q;
    transferred += q;
  }

  if (state.motor.out_f6_c5 > 0) {
    const rec = state.motor.out_f6_c5;
    state.motor.out_f6_c5 = 0;
    state.poolIn += rec;
  }

  // Descarga compensatoria desde las 4 estaciones y alas C3/C6 del motor hacia núcleo 3x5 de C
  const motorCols =
    preferHemisphere === 'IZQ' ? [1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1];
  const syncRows = [5, 11, 2, 8, 4, 6, 3, 7, 1, 9, 0, 10];
  for (const [cr, cc] of coreOrder) {
    let space = Math.max(0, LC_UNIT_PER_CELL - state.C[cr][cc]);
    if (space <= 0) continue;
    for (const mr of syncRows) {
      if (space <= 0) break;
      for (const mc of motorCols) {
        if (space <= 0) break;
        const avail = state.motor.m[mr][mc];
        if (avail <= 0) continue;
        // Mantener un fondo resonante mínimo en el motor si aún tiene carga moderada
        const take = Math.min(space, avail);
        state.motor.m[mr][mc] -= take;
        state.C[cr][cc] += take;
        space -= take;
        transferred += take;
      }
    }
  }

  return transferred;
}

/**
 * Avanza 1 tick discreto del resonador tanque LC conservativo:
 * L (3 × 5) >> Motor (12 × 9) >> C (4 × 5) con regla de saturación y desgaste cíclico.
 */
export function stepLcResonatorBench(state: LcResonatorBenchState): LcResonatorBenchState {
  const preTel = computeLcTelemetry(state);

  // 0. Desgaste natural en C cuando está en equilibrio o con fila 4 ocupada si wearEnabled
  if (state.wearEnabled) {
    state.ticksSinceLastWear++;
    if (state.ticksSinceLastWear >= state.wearCadenceTicks) {
      state.ticksSinceLastWear = 0;
      for (let c = LC_C_COLS - 1; c >= 0; c--) {
        if (state.C[3][c] > 0) {
          const q = state.C[3][c];
          state.C[3][c] = 0;
          state.poolIn += q;
          break;
        }
      }
    }
  }

  // 1. Verificar techo > 63 / reflexión de 2 ticks antes de bombear
  const prevBoundary = preTel.boundaryEval;
  const ceilingExceeded =
    preTel.occSum > LUCT_VALVE_CEILING ||
    prevBoundary.gate === 0 ||
    preTel.aduanaTicket.estado === 'ADUANA_ENLACE_SATURADO';

  if (ceilingExceeded && state.reflectionTicksLeft === 0) {
    state.reflectionTicksLeft = LC_REFLECTION_TICKS;
    state.activeHemisphere = state.activeHemisphere === 'IZQ' ? 'DER' : 'IZQ';
    state.breatherCode = 55;
    for (const mc of [2, 4, 5]) {
      if (state.motor.m[5][mc] > 18) {
        const ret = state.motor.m[5][mc] - 18;
        state.motor.m[5][mc] -= ret;
        state.poolIn += ret;
      }
    }
    if (state.motor.out_f6_c5 > 0) {
      state.poolIn += state.motor.out_f6_c5;
      state.motor.out_f6_c5 = 0;
    }
  } else if (state.reflectionTicksLeft > 0) {
    state.reflectionTicksLeft--;
    state.breatherCode = state.reflectionTicksLeft === 0 ? 56 : 55;
    for (let r = 0; r < LC_L_ROWS; r++) {
      for (let c = 0; c < LC_L_COLS; c++) {
        if (state.L[r][c] > LC_UNIT_PER_CELL) {
          const diff = state.L[r][c] - LC_UNIT_PER_CELL;
          state.L[r][c] -= diff;
          state.poolIn += diff;
        }
      }
    }
  } else {
    const inEquilibrium = preTel.cRow4OpenCells === 0 && preTel.cActiveCells === LC_C_CELLS;

    if (!inEquilibrium) {
      // Transferir desde L hacia C5 del motor manteniendo la banda resonante del motor (~72 max interno)
      let injectedToMotor = 0;
      const motorInt = luctContenedorMasaInterna(state.motor);
      const injectBudget = motorInt < 72 ? 18 : 6;
      for (let r = 0; r < LC_L_ROWS && injectedToMotor < injectBudget; r++) {
        for (let c = 0; c < LC_L_COLS && injectedToMotor < injectBudget; c++) {
          if (state.L[r][c] > 0) {
            const q = Math.min(state.L[r][c], injectBudget - injectedToMotor, 6);
            state.L[r][c] -= q;
            const targetMotorRow = r === 0 ? 4 : r === 1 ? 5 : 6;
            luctContenedorInyectarC5(state.motor, targetMotorRow, q);
            injectedToMotor += q;
          }
        }
      }

      // Si L quedó vacío y fila 4 sigue abierta, la succión inductiva recarga L desde poolIn
      if (sumGrid(state.L) === 0 && state.poolIn >= LC_UNIT_PER_CELL) {
        for (let r = 0; r < LC_L_ROWS; r++) {
          for (let c = 0; c < LC_L_COLS; c++) {
            const q = Math.min(LC_UNIT_PER_CELL, state.poolIn);
            if (q > 0) {
              state.L[r][c] += q;
              state.poolIn -= q;
            }
          }
        }
      }

      const beforeOut = state.motor.out_f6_c5;
      luctContenedorStep(state.motor);
      const afterOut = state.motor.out_f6_c5;

      const movedToC = swapMotorToCapacitiveC(state, state.activeHemisphere);

      // Si las 3 filas núcleo de C (15 celdas) ya equilibraron a L y el motor acumula >72,
      // retorna el excedente hacia poolIn/L para sostener la oscilación LC sin atascarse
      const motorAfter = luctContenedorMasaInterna(state.motor);
      if (motorAfter > 72) {
        let exc = motorAfter - 72;
        for (let mr = LUCT_FILAS - 1; mr >= 0 && exc > 0; mr--) {
          for (let mc = 0; mc < LUCT_COLS && exc > 0; mc++) {
            if (state.motor.m[mr][mc] > 0) {
              const q = Math.min(exc, state.motor.m[mr][mc]);
              state.motor.m[mr][mc] -= q;
              state.poolIn += q;
              exc -= q;
            }
          }
        }
      }

      if (afterOut > beforeOut || movedToC > 0) {
        state.breatherCode = 56;
      } else if (state.motor.m[5][4] + state.motor.m[6][4] > 0) {
        state.breatherCode = 55;
      } else {
        state.breatherCode = 54;
      }

      const cLeftCore =
        state.C[0][0] + state.C[0][1] + state.C[1][0] + state.C[1][1] + state.C[2][0] + state.C[2][1];
      const cRightCore =
        state.C[0][3] + state.C[0][4] + state.C[1][3] + state.C[1][4] + state.C[2][3] + state.C[2][4];
      if (cLeftCore > cRightCore + 6) {
        state.activeHemisphere = 'DER';
      } else if (cRightCore > cLeftCore + 6) {
        state.activeHemisphere = 'IZQ';
      }
    } else {
      state.breatherCode = 55;
    }
  }

  state.tick += 1;
  const postTel = computeLcTelemetry(state);
  state.lastTelemetry = postTel;
  state.history.push({
    tick: state.tick,
    regime: postTel.regime,
    steerDirection: postTel.steerDirection,
    cRow4OpenCells: postTel.cRow4OpenCells,
    occSum: postTel.occSum,
    valveOpenC3C6: postTel.valveOpenC3C6,
    reflectionTicksLeft: postTel.reflectionTicksLeft,
    conservationDelta: postTel.conservationDelta,
    note: postTel.reasonText,
  });
  if (state.history.length > 60) {
    state.history.shift();
  }
  return state;
}

/**
 * Suite de auditoría determinista del Resonador Tanque LC (7 pruebas).
 */
export function runLcResonatorBenchAuditSuite(): LcBenchAuditReport {
  const results: LcBenchTestResult[] = [];

  // T1: Geometría 3x5 (15) vs 4x5 (20) => 4.ª fila abierta = 5 celdas
  const s1 = createLcResonatorBenchState({ initialLoadL: 'CAMPO_15', wearEnabled: false });
  const t1Pass =
    s1.lastTelemetry.lActiveCells === 15 &&
    s1.lastTelemetry.cRow4OpenCells === 5 &&
    s1.lastTelemetry.deltaVCells === 20 &&
    s1.lastTelemetry.conservationDelta === 0;
  results.push({
    id: 'LC_T1_GEOMETRIA_3X5_VS_4X5',
    titulo: 'Geometría L (3×5=15) vs C (4×5=20) y 4.ª fila abierta (5)',
    medido: `L=${s1.lastTelemetry.lActiveCells}/15, C_fila4_abierta=${s1.lastTelemetry.cRow4OpenCells}/5, Δ=${s1.lastTelemetry.conservationDelta}`,
    esperado: 'L=15/15, fila4_abierta=5/5, Δ=0',
    pass: t1Pass,
  });

  // T2: Succión con fila 4 abierta (desequilibrio puro sin cierre externo)
  const s2 = createLcResonatorBenchState({ initialLoadL: 'CAMPO_15', wearEnabled: false });
  for (let i = 0; i < 16; i++) {
    stepLcResonatorBench(s2);
  }
  const t2Pass =
    s2.lastTelemetry.cCoreActiveCells >= 12 &&
    s2.lastTelemetry.cRow4OpenCells === 5 &&
    s2.lastTelemetry.regime === 'FILA_4_ABIERTA' &&
    s2.lastTelemetry.suctionActive &&
    s2.lastTelemetry.legSpeedUnits === 5 &&
    s2.lastTelemetry.conservationDelta === 0;
  results.push({
    id: 'LC_T2_SUCCION_FILA4_ABIERTA',
    titulo: 'Succión F6 y locomoción sostenida mientras fila 4 queda abierta',
    medido: `C_núcleo=${s2.lastTelemetry.cCoreActiveCells}/15, fila4_abierta=${s2.lastTelemetry.cRow4OpenCells}/5, vel=${s2.lastTelemetry.legSpeedUnits}, Δ=${s2.lastTelemetry.conservationDelta}`,
    esperado: 'C_núcleo>=12/15, fila4_abierta=5/5, succión=true, Δ=0',
    pass: t2Pass,
  });

  // T3: Cierre exacto externo (C=20/20 -> ΔV=0 en Celda 0 -> vel=0)
  const s3 = cloneLcResonatorBenchState(s2);
  applyExternalClosureRow4(s3, 'CERRAR_FILA_4');
  stepLcResonatorBench(s3);
  const t3Pass =
    s3.lastTelemetry.cActiveCells === 20 &&
    s3.lastTelemetry.cRow4OpenCells === 0 &&
    s3.lastTelemetry.deltaVCells === 0 &&
    s3.lastTelemetry.regime === 'CIERRE_EXACTO_EQUILIBRIO' &&
    s3.lastTelemetry.legSpeedUnits === 0 &&
    s3.lastTelemetry.conservationDelta === 0;
  results.push({
    id: 'LC_T3_CIERRE_EXACTO_DV0',
    titulo: 'Cierre exacto (C=20/20 → ΔV=0 en Celda 0 → reposo físico)',
    medido: `C=${s3.lastTelemetry.cActiveCells}/20, ΔV=${s3.lastTelemetry.deltaVCells}, vel=${s3.lastTelemetry.legSpeedUnits}, Δ=${s3.lastTelemetry.conservationDelta}`,
    esperado: 'C=20/20, ΔV=0, vel=0, Δ=0',
    pass: t3Pass,
  });

  // T4: Techo superado (occA + occB > 63): cierre {C3, C6}, reflexión 2 ticks e inversión de hemisferio
  const s4 = createLcResonatorBenchState({ initialLoadL: 'CAMPO_15', wearEnabled: false });
  const hemiBefore = s4.activeHemisphere;
  injectPatternIntoL(s4, 'SOBREPRESION_63');
  const overDetectedBeforeStep = s4.lastTelemetry.occSum > LUCT_VALVE_CEILING;
  stepLcResonatorBench(s4);
  const tick1Closed =
    s4.lastTelemetry.regime === 'TECHO_SATURADO_INVERSION' &&
    !s4.lastTelemetry.valveOpenC3C6 &&
    s4.lastTelemetry.reflectionTicksLeft === 2 &&
    s4.activeHemisphere !== hemiBefore;
  stepLcResonatorBench(s4);
  const tick2Countdown = s4.lastTelemetry.reflectionTicksLeft === 1;
  stepLcResonatorBench(s4);
  const tick3Released = s4.lastTelemetry.reflectionTicksLeft === 0 && s4.lastTelemetry.conservationDelta === 0;
  results.push({
    id: 'LC_T4_TECHO_63_REFLEXION_2TICKS',
    titulo: 'Techo >63: cierre {C3,C6}, reflexión 2 ticks e inversión',
    medido: `occ=${overDetectedBeforeStep ? '>63' : 'ok'}, tick1_ref=${tick1Closed ? 2 : 0}, tick2_ref=${tick2Countdown ? 1 : -1}, tick3_ref=${s4.lastTelemetry.reflectionTicksLeft}, Δ=${s4.lastTelemetry.conservationDelta}`,
    esperado: 'occ>63, reflexión 2→1→0 e inversión de hemisferio, Δ=0',
    pass: overDetectedBeforeStep && tick1Closed && tick2Countdown && tick3Released,
  });

  // T5: Compensación lateral asimétrica (flanco izquierdo vs derecho vía C3/C6 -> C5)
  const s5 = createLcResonatorBenchState({ initialLoadL: 'VACIO', wearEnabled: false });
  // Llenar núcleo 0..2 excepto fila 3 izquierda abierta y derecha cerrada
  applyExternalClosureRow4(s5, 'CERRAR_FILA_4');
  // Vaciar solo columna 0 de fila 4 (izquierda) de modo conservativo
  s5.poolIn += s5.C[3][0];
  s5.C[3][0] = 0;
  s5.lastTelemetry = computeLcTelemetry(s5);
  const steerLeft = s5.lastTelemetry.steerDirection === 'IZQUIERDA';
  // Ahora restaurar izq y vaciar col 4 (derecha)
  const qRestore = Math.min(LC_UNIT_PER_CELL, s5.poolIn);
  s5.C[3][0] = qRestore;
  s5.poolIn -= qRestore;
  s5.poolIn += s5.C[3][4];
  s5.C[3][4] = 0;
  s5.lastTelemetry = computeLcTelemetry(s5);
  const steerRight = s5.lastTelemetry.steerDirection === 'DERECHA' && s5.lastTelemetry.conservationDelta === 0;
  results.push({
    id: 'LC_T5_COMPENSACION_LATERAL_C3_C6_C5',
    titulo: 'Compensación lateral por vacante en fila 4 (IZQ ↔ DER)',
    medido: `vac_izq→${steerLeft ? 'IZQUIERDA' : 'FAIL'}, vac_der→${steerRight ? 'DERECHA' : 'FAIL'}, Δ=${s5.lastTelemetry.conservationDelta}`,
    esperado: 'vac_izq→IZQUIERDA, vac_der→DERECHA, Δ=0',
    pass: steerLeft && steerRight,
  });

  // T6: Desgaste cíclico conservativo (reposo -> desgaste -> reapertura automática de fila 4)
  const s6 = createLcResonatorBenchState({
    initialLoadL: 'CAMPO_15',
    wearEnabled: true,
    wearCadenceTicks: 2,
  });
  applyExternalClosureRow4(s6, 'CERRAR_FILA_4');
  const startsEquilibrium = s6.lastTelemetry.regime === 'CIERRE_EXACTO_EQUILIBRIO';
  stepLcResonatorBench(s6);
  stepLcResonatorBench(s6); // En el tick 2 el desgaste libera 1 celda de la 4.ª fila
  const reopenedByWear =
    s6.lastTelemetry.cRow4OpenCells >= 1 &&
    s6.lastTelemetry.regime === 'FILA_4_ABIERTA' &&
    s6.lastTelemetry.conservationDelta === 0;
  results.push({
    id: 'LC_T6_DESGASTE_CICLICO_CONSERVATIVO',
    titulo: 'Desgaste capacitivo cíclico reabre fila 4 con Δ = 0',
    medido: `inicio=${startsEquilibrium ? 'EQUILIBRIO' : 'FAIL'}, tras_2t_abiertas=${s6.lastTelemetry.cRow4OpenCells}/5, Δ=${s6.lastTelemetry.conservationDelta}`,
    esperado: 'EQUILIBRIO → FILA_4_ABIERTA (>=1/5), Δ=0',
    pass: startsEquilibrium && reopenedByWear,
  });

  // T7: Control negativo CN1 — ruptura intencional de conservación debe ser detectada
  const s7 = createLcResonatorBenchState({ initialLoadL: 'CAMPO_15', wearEnabled: false });
  injectNonConservativeBreakCN1(s7, 11);
  const t7Pass = s7.lastTelemetry.conservationDelta === 11;
  results.push({
    id: 'LC_T7_CN1_RUPTURA_CONSERVACION',
    titulo: 'Control Negativo CN1: detección inmediata de Δ ≠ 0',
    medido: `Δ=${s7.lastTelemetry.conservationDelta}`,
    esperado: 'Δ=11 (detectado fuera de invariante)',
    pass: t7Pass,
  });

  const passed = results.filter((r) => r.pass).length;
  return {
    allPass: passed === results.length,
    passed,
    total: results.length,
    results,
  };
}
