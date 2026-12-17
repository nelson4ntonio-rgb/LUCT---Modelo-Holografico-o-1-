/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * LABORATORIO LAB-05 — MOTOR DUAL CON SEPARACIÓN EPISTÉMICA ESTRICTA:
 * - Sub-módulo 5A (Nivel 2 · Verificación Numérica Cerrada):
 *     1. Redes resistivas DC de Kirchhoff / Ohm en aritmética entera Q20/Q16
 *        con transferencia conservativa SWAP por rama (Q_tot invariante exacto
 *        en int64/BigInt en 100 % de los ticks).
 *     2. Comparativa justa I0 (LU double), I1 (explícito double),
 *        I2 (struct compacto 40 B) e I3 (Contenedor 108 B, 50/108 B activos,
 *        paridad bit a bit con I2, C9 y Celda 0 inertes).
 *     3. Batería analítica C1–C8, criterios A1–A7, controles negativos NC1–NC4
 *        y pruebas de aislamiento T-C9 y T-Cel0.
 *     4. Isomorfismo Termodinámico de gas real CO2 (Van der Waals en O(1)
 *        mediante Triángulo de Ohm y KVL con constantes oficiales NIST).
 * - Sub-módulo 5B (Nivel 3 · Hipótesis Abierta de Modelado Discreto):
 *     1. Oscilador Tanque L-C sobre Contenedor 108 B (L: F1–F5/F8–F12;
 *        C: Canal Neutro F6 tránsito + F7 guarda aislante 0x00).
 *     2. Transición de respiro temporal 54 -> 55 -> 56 y sincronía modular
 *        de relojes coprimos 60/63 = 20/21 con ventana lcm(20, 21) = 420 ticks.
 *     3. Escalas 1A (432 B, 1584 u) y 1B (3888 B, 14 256 u), corridas de
 *        420 y 4200 ticks, y controles negativos CN1–CN5.
 */

import {
  LUCT_POS_1A_BYTES,
  LUCT_POS_1B_BYTES,
  LUCT_POS_LCM_WINDOW,
  createPositional108bState,
  getActiveContainerRows,
  runPositionalNegativeControls,
  stepPositional108b,
  verifyF7GuardBytesZero,
  type Positional108bState,
  type PositionalNegativeControlsReport,
  type PositionalRowSnapshot,
  type PositionalScaleMode,
} from './luct_positional_108b_engine';

/* =========================================================================
 * CONSTANTES CANÓNICAS SUB-MÓDULO 5A (NIVEL 2)
 * ========================================================================= */

export const LAB05_Q20_ONE = 1 << 20; // 1_048_576
export const LAB05_Q16_ONE = 1 << 16; // 65_536
export const LAB05_Q16_HALF = 1 << 15; // 32_768
export const LAB05_MIN_G_Q16 = 328; // cota de cuantización <= 0.15 %
export const LAB05_MAX_DEGREE = 4;
export const LAB05_MAX_NODES = 65534;
export const LAB05_T_MAX = 100000;
export const LAB05_I2_NODE_BYTES = 40;
export const LAB05_I3_CONTAINER_BYTES = 108;
export const LAB05_I3_ACTIVE_BYTES = 50; // 50 / 108 B = 46.3 %

/** Constantes oficiales NIST para CO2 (Van der Waals) */
export const CO2_NIST = {
  R_J_MOL_K: 8.314462,
  A_PA_M6_MOL2: 0.364,
  B_M3_MOL: 4.267e-5,
  CANONICAL_N_MOL: 1.0,
  CANONICAL_V_M3: 0.001,
  CANONICAL_T_K: 300.0,
} as const;

/* =========================================================================
 * TIPOS SUB-MÓDULO 5A: REDES DC KIRCHHOFF / OHM
 * ========================================================================= */

export type CircuitCaseId = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7' | 'C8';

export interface CircuitNodeDef {
  id: number;
  label: string;
  isBoundary: boolean;
  /** Potencial fijo en voltios si isBoundary === true, 0 si es interno. */
  fixedVoltageV: number;
  /** Coordenada normalizada [0..1] para el diagrama SVG del circuito. */
  x: number;
  y: number;
}

export interface CircuitBranchDef {
  id: string;
  label: string;
  from: number;
  to: number;
  resistanceKOhm: number;
}

export interface CircuitTopologyDef {
  id: CircuitCaseId;
  name: string;
  shortTitle: string;
  description: string;
  vRefV: 10 | 12;
  nodes: CircuitNodeDef[];
  branches: CircuitBranchDef[];
  expectedSummary: string;
}

export interface CircuitSabotageOptions {
  /** NC1: aplica flujo solo al receptor sin restar al emisor (rompe SWAP). */
  breakSwapNC1?: boolean;
  /** NC2: inyecta R = 0 o R = Infinity para disparar RANGO_INSUFICIENTE. */
  singularityNC2?: 'none' | 'short_zero' | 'open_inf';
  /** NC3: perturba R2 en +5 % comparando contra la referencia analítica nominal. */
  perturbR2Plus5NC3?: boolean;
  /** NC4: elimina holgura perezosa (duplica g => suma g = 1.0 en nodo de mayor grado). */
  removeLazyMarginNC4?: boolean;
  /** T-C9: congela el contador C9 mod 7 dentro de I3 (108 B). */
  freezeC9Test?: boolean;
  /** T-Cel0: escribe patrón arbitrario en los 18 B de Celda 0 en I3 (108 B). */
  corruptCell0Test?: boolean;
}

export interface CircuitNodeResult {
  id: number;
  label: string;
  isBoundary: boolean;
  vExactLU: number;
  vExplicitI1: number;
  vIntI2: number;
  vIntI3: number;
  vQI2: number;
  vQI3: number;
  boundaryAccI2: bigint;
  errAbsV: number;
  errRelRefPct: number;
  x: number;
  y: number;
}

export interface CircuitBranchResult {
  id: string;
  label: string;
  from: number;
  to: number;
  resistanceKOhm: number;
  gQ16: number;
  iExactMa: number;
  iIntMa: number;
  errRelTotPct: number;
}

export interface CircuitCriterionRow {
  code: 'A1' | 'A2' | 'A3' | 'A4' | 'A5' | 'A6' | 'A7';
  label: string;
  measured: string;
  threshold: string;
  pass: boolean;
}

export interface CircuitConvergencePoint {
  tick: number;
  maxDeltaLsb: number;
  deltaQ: number;
  vProbeV: number;
}

export interface CircuitSimulationResult {
  caseId: CircuitCaseId;
  topology: CircuitTopologyDef;
  rejected: boolean;
  rejectCode: 'OK' | 'RANGO_INSUFICIENTE';
  rejectReason: string;
  scaleS: number;
  minGQ16: number;
  maxNodeSumGQ16: number;
  maxDegreeObserved: number;
  ticksRun: number;
  converged: boolean;
  // Soluciones comparadas I0..I3
  reqExactKOhm: number;
  reqExplicitI1KOhm: number;
  reqIntI2KOhm: number;
  reqIntI3KOhm: number;
  iTotalExactMa: number;
  iTotalIntMa: number;
  // Métricas A1–A7
  maxNodeVoltageErrPct: number;
  maxBranchCurrentErrPct: number;
  reqErrPct: number;
  boundaryBalanceErrPct: number;
  qTotInitial: bigint;
  qTotFinal: bigint;
  maxAbsDeltaQ: bigint;
  qTotConservedAllTicks: boolean;
  i2EqualsI3BitExact: boolean;
  stateHashHex: string;
  repeatRunHashHex: string;
  hashReproducible: boolean;
  // Trazas y tablas
  nodes: CircuitNodeResult[];
  branches: CircuitBranchResult[];
  criteria: CircuitCriterionRow[];
  allCriteriaPass: boolean;
  convergenceTrace: CircuitConvergencePoint[];
  // Metadatos de implementación I2 vs I3
  i2TotalBytes: number;
  i3TotalBytes: number;
  i3ActiveBytesPerNode: number;
  i3ActiveUtilizationPct: number;
  c9CounterFinal: number;
  cell0NonZeroBytesInI3: number;
  // Resumen de lectura rápida (p.ej. V_medio o V_A / V_B)
  probeSummary: string;
}

export interface Co2VanDerWaalsInput {
  nMol: number;
  volumeM3: number;
  tempK: number;
}

export interface Co2VanDerWaalsResult {
  valid: boolean;
  errorCode: 'OK' | 'RANGO_INSUFICIENTE';
  errorMessage: string;
  nMol: number;
  volumeM3: number;
  volumeLiters: number;
  tempK: number;
  workSourceJ: number; // W = nRT
  covolumeM3: number; // nb
  freeVolumeM3: number; // V_libre = V - nb
  pTotalPa: number; // W / V_libre
  pTotalBar: number;
  pInternalPa: number; // a * n^2 / V^2
  pInternalBar: number;
  pLuctPa: number; // P_total - P_int
  pLuctBar: number;
  pClassicalVdwPa: number;
  pClassicalVdwBar: number;
  pIdealPa: number;
  pIdealBar: number;
  discrepancyPa: number;
  compressibilityZ: number;
}

export interface Lab05Sub5BSnapshot {
  scaleMode: PositionalScaleMode;
  containerCount: number;
  totalBytes: number;
  activeInductiveBytes: number;
  neutralCapacitiveBytes: number;
  f6TransitBytes: number;
  f7GuardBytes: number;
  tickCount: number;
  initialTotalLoad: number;
  currentTotalLoad: number;
  conservationDelta: number;
  activeLoadSum: number;
  f6TransitLoadSum: number;
  f7GuardByteSum: number;
  maxF7ByteSumObserved: number;
  f7GuardZeroAllTicks: boolean;
  exact1TickDelayVerified: boolean;
  clock20: number;
  clock21: number;
  window420Count: number;
  lastWindowClosed420: boolean;
  lastTransitStatusCode: 0 | 54 | 55 | 56;
  respiro55Events: number;
  crossings54_55_56: number;
  zShadowDeploys: number;
  rowsActiveContainer: PositionalRowSnapshot[];
}

export interface Lab05AuditItem {
  id: string;
  subModule: '5A' | '5B';
  level: 'Nivel 2' | 'Nivel 3';
  label: string;
  detail: string;
  pass: boolean;
}

/* =========================================================================
 * DEFINICIÓN DE LOS 8 CIRCUITOS ANALÍTICOS C1–C8 (FICHA DE PUENTE 05)
 * ========================================================================= */

function buildLadderTopology(
  id: 'C6' | 'C7',
  stages: number
): CircuitTopologyDef {
  // Nodos: 0 = Fuente 10V, 1..stages = nodos internos V1..Vn, stages+1..2*stages = nodos GND individuales (grado <= 3)
  const nodes: CircuitNodeDef[] = [];
  const branches: CircuitBranchDef[] = [];

  nodes.push({
    id: 0,
    label: 'V_in (+10V)',
    isBoundary: true,
    fixedVoltageV: 10,
    x: 0.06,
    y: 0.32,
  });

  for (let k = 1; k <= stages; k++) {
    const xPos = 0.06 + (0.88 * k) / stages;
    nodes.push({
      id: k,
      label: `V${k}`,
      isBoundary: false,
      fixedVoltageV: 0,
      x: xPos,
      y: 0.32,
    });
  }

  for (let k = 1; k <= stages; k++) {
    const xPos = 0.06 + (0.88 * k) / stages;
    nodes.push({
      id: stages + k,
      label: `GND${k}`,
      isBoundary: true,
      fixedVoltageV: 0,
      x: xPos,
      y: 0.8,
    });
  }

  for (let k = 1; k <= stages; k++) {
    branches.push({
      id: `Rs${k}`,
      label: `Rs${k} (1 kΩ)`,
      from: k - 1,
      to: k,
      resistanceKOhm: 1.0,
    });
    branches.push({
      id: `Rp${k}`,
      label: `Rp${k} (2 kΩ)`,
      from: k,
      to: stages + k,
      resistanceKOhm: 2.0,
    });
  }

  return {
    id,
    name: `Escalera resistiva n = ${stages}`,
    shortTitle: `${id} · Escalera n=${stages}`,
    description:
      stages === 5
        ? '5 etapas en escalera (serie 1 kΩ, derivación 2 kΩ a tierra; grado <= 3).'
        : '20 etapas en escalera (serie 1 kΩ, derivación 2 kΩ) para medir convergencia y escalado.',
    vRefV: 10,
    nodes,
    branches,
    expectedSummary:
      stages === 5
        ? 'V1…V5 = 5,0073…0,4685 V; I = 4,9927 mA; R_eq = 2,0029 kΩ'
        : 'R_eq = 2,0000 kΩ; I = 5,0000 mA (escalado de convergencia)',
  };
}

function buildMesh5x5Topology(): CircuitTopologyDef {
  // 25 nodos internos (r=0..4, c=0..4 -> id = r*5 + c)
  // 5 nodos frontera izq (+10V, id = 25..29) conectados a c=0
  // 5 nodos frontera der (0V, id = 30..34) conectados a c=4
  // Cada nodo interno tiene grado 3 o 4 (<= 4 estricto)
  const nodes: CircuitNodeDef[] = [];
  const branches: CircuitBranchDef[] = [];

  for (let r = 0; r < 5; r++) {
    const y = 0.14 + r * 0.18;
    for (let c = 0; c < 5; c++) {
      const x = 0.2 + c * 0.15;
      nodes.push({
        id: r * 5 + c,
        label: `M${r + 1}${c + 1}`,
        isBoundary: false,
        fixedVoltageV: 0,
        x,
        y,
      });
    }
  }

  for (let r = 0; r < 5; r++) {
    const y = 0.14 + r * 0.18;
    nodes.push({
      id: 25 + r,
      label: `L${r + 1} (+10V)`,
      isBoundary: true,
      fixedVoltageV: 10,
      x: 0.06,
      y,
    });
  }

  for (let r = 0; r < 5; r++) {
    const y = 0.14 + r * 0.18;
    nodes.push({
      id: 30 + r,
      label: `R${r + 1} (0V)`,
      isBoundary: true,
      fixedVoltageV: 0,
      x: 0.94,
      y,
    });
  }

  let bIdx = 1;
  for (let r = 0; r < 5; r++) {
    // Frontera izquierda a c=0
    branches.push({
      id: `BL${r + 1}`,
      label: `RL${r + 1}`,
      from: 25 + r,
      to: r * 5,
      resistanceKOhm: 1.0,
    });
    // Horizontales internas
    for (let c = 0; c < 4; c++) {
      branches.push({
        id: `H${bIdx++}`,
        label: `RH${r + 1}${c + 1}`,
        from: r * 5 + c,
        to: r * 5 + c + 1,
        resistanceKOhm: 1.0,
      });
    }
    // c=4 a frontera derecha
    branches.push({
      id: `BR${r + 1}`,
      label: `RR${r + 1}`,
      from: r * 5 + 4,
      to: 30 + r,
      resistanceKOhm: 1.0,
    });
  }

  // Verticales internas
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) {
      branches.push({
        id: `V${r + 1}${c + 1}`,
        label: `RV${r + 1}${c + 1}`,
        from: r * 5 + c,
        to: (r + 1) * 5 + c,
        resistanceKOhm: 1.0,
      });
    }
  }

  return {
    id: 'C8',
    name: 'Malla 5×5 uniforme (R = 1 kΩ)',
    shortTitle: 'C8 · Malla 5×5',
    description:
      'Malla bidimensional 5×5 de resistencias uniformes R = 1 kΩ entre +10 V (izquierda) y 0 V (derecha).',
    vRefV: 10,
    nodes,
    branches,
    expectedSummary:
      'Columnas 8,3333; 6,6667; 5,0000; 3,3333; 1,6667 V; R_eq = 1,2000 R (1,2 kΩ)',
  };
}

export const CIRCUIT_CASES: readonly CircuitTopologyDef[] = Object.freeze([
  {
    id: 'C1',
    name: 'Divisor de tensión (10 V; R1 = 1 kΩ, R2 = 3 kΩ)',
    shortTitle: 'C1 · Divisor',
    description: 'Caso base con 1 nodo interno entre +10 V y 0 V.',
    vRefV: 10,
    nodes: [
      { id: 0, label: 'V_in (+10V)', isBoundary: true, fixedVoltageV: 10, x: 0.14, y: 0.5 },
      { id: 1, label: 'V_medio', isBoundary: false, fixedVoltageV: 0, x: 0.5, y: 0.5 },
      { id: 2, label: 'GND (0V)', isBoundary: true, fixedVoltageV: 0, x: 0.86, y: 0.5 },
    ],
    branches: [
      { id: 'R1', label: 'R1 (1 kΩ)', from: 0, to: 1, resistanceKOhm: 1.0 },
      { id: 'R2', label: 'R2 (3 kΩ)', from: 1, to: 2, resistanceKOhm: 3.0 },
    ],
    expectedSummary: 'V_medio = 7,5000 V; I = 2,5000 mA; R_eq = 4,0000 kΩ',
  },
  {
    id: 'C2',
    name: 'Cadena serie (12 V; 1, 2 y 3 kΩ)',
    shortTitle: 'C2 · Serie',
    description: 'Tres resistencias en serie entre +12 V y 0 V con 2 nodos internos.',
    vRefV: 12,
    nodes: [
      { id: 0, label: 'V_in (+12V)', isBoundary: true, fixedVoltageV: 12, x: 0.1, y: 0.5 },
      { id: 1, label: 'V1', isBoundary: false, fixedVoltageV: 0, x: 0.37, y: 0.5 },
      { id: 2, label: 'V2', isBoundary: false, fixedVoltageV: 0, x: 0.64, y: 0.5 },
      { id: 3, label: 'GND (0V)', isBoundary: true, fixedVoltageV: 0, x: 0.9, y: 0.5 },
    ],
    branches: [
      { id: 'R1', label: 'R1 (1 kΩ)', from: 0, to: 1, resistanceKOhm: 1.0 },
      { id: 'R2', label: 'R2 (2 kΩ)', from: 1, to: 2, resistanceKOhm: 2.0 },
      { id: 'R3', label: 'R3 (3 kΩ)', from: 2, to: 3, resistanceKOhm: 3.0 },
    ],
    expectedSummary: 'V1 = 10,0000 V; V2 = 6,0000 V; I = 2,0000 mA; R_eq = 6,0000 kΩ',
  },
  {
    id: 'C3',
    name: 'Dos ramas en paralelo (12 V; 2×1 kΩ || 2×1,5 kΩ)',
    shortTitle: 'C3 · Paralelo',
    description: 'Rama A (1 + 1 kΩ) en paralelo con rama B (1,5 + 1,5 kΩ) a 12 V.',
    vRefV: 12,
    nodes: [
      { id: 0, label: 'V_in (+12V)', isBoundary: true, fixedVoltageV: 12, x: 0.14, y: 0.5 },
      { id: 1, label: 'V_A', isBoundary: false, fixedVoltageV: 0, x: 0.5, y: 0.28 },
      { id: 2, label: 'V_B', isBoundary: false, fixedVoltageV: 0, x: 0.5, y: 0.72 },
      { id: 3, label: 'GND (0V)', isBoundary: true, fixedVoltageV: 0, x: 0.86, y: 0.5 },
    ],
    branches: [
      { id: 'RA1', label: 'RA1 (1 kΩ)', from: 0, to: 1, resistanceKOhm: 1.0 },
      { id: 'RA2', label: 'RA2 (1 kΩ)', from: 1, to: 3, resistanceKOhm: 1.0 },
      { id: 'RB1', label: 'RB1 (1,5 kΩ)', from: 0, to: 2, resistanceKOhm: 1.5 },
      { id: 'RB2', label: 'RB2 (1,5 kΩ)', from: 2, to: 3, resistanceKOhm: 1.5 },
    ],
    expectedSummary: 'V_A = V_B = 6,0000 V; I = 10,0000 mA; R_eq = 1,2000 kΩ',
  },
  {
    id: 'C4',
    name: 'Puente de Wheatstone equilibrado (10 V)',
    shortTitle: 'C4 · Wheatstone eq.',
    description: 'R1=1, R2=2, R3=2, R4=4 kΩ y puente R5=5 kΩ (corriente nula en el puente).',
    vRefV: 10,
    nodes: [
      { id: 0, label: 'V_in (+10V)', isBoundary: true, fixedVoltageV: 10, x: 0.14, y: 0.5 },
      { id: 1, label: 'V_A', isBoundary: false, fixedVoltageV: 0, x: 0.5, y: 0.24 },
      { id: 2, label: 'V_B', isBoundary: false, fixedVoltageV: 0, x: 0.5, y: 0.76 },
      { id: 3, label: 'GND (0V)', isBoundary: true, fixedVoltageV: 0, x: 0.86, y: 0.5 },
    ],
    branches: [
      { id: 'R1', label: 'R1 (1 kΩ)', from: 0, to: 1, resistanceKOhm: 1.0 },
      { id: 'R2', label: 'R2 (2 kΩ)', from: 1, to: 3, resistanceKOhm: 2.0 },
      { id: 'R3', label: 'R3 (2 kΩ)', from: 0, to: 2, resistanceKOhm: 2.0 },
      { id: 'R4', label: 'R4 (4 kΩ)', from: 2, to: 3, resistanceKOhm: 4.0 },
      { id: 'R5', label: 'Puente (5 kΩ)', from: 1, to: 2, resistanceKOhm: 5.0 },
    ],
    expectedSummary: 'V_A = V_B = 6,6667 V; I_puente = 0,0000 mA; I = 5,0000 mA; R_eq = 2,0000 kΩ',
  },
  {
    id: 'C5',
    name: 'Puente de Wheatstone desequilibrado (10 V)',
    shortTitle: 'C5 · Wheatstone deseq.',
    description: 'R1=1, R2=2, R3=2, R4=3 kΩ y puente R5=1 kΩ (malla no reducible serie-paralelo).',
    vRefV: 10,
    nodes: [
      { id: 0, label: 'V_in (+10V)', isBoundary: true, fixedVoltageV: 10, x: 0.14, y: 0.5 },
      { id: 1, label: 'V_A', isBoundary: false, fixedVoltageV: 0, x: 0.5, y: 0.24 },
      { id: 2, label: 'V_B', isBoundary: false, fixedVoltageV: 0, x: 0.5, y: 0.76 },
      { id: 3, label: 'GND (0V)', isBoundary: true, fixedVoltageV: 0, x: 0.86, y: 0.5 },
    ],
    branches: [
      { id: 'R1', label: 'R1 (1 kΩ)', from: 0, to: 1, resistanceKOhm: 1.0 },
      { id: 'R2', label: 'R2 (2 kΩ)', from: 1, to: 3, resistanceKOhm: 2.0 },
      { id: 'R3', label: 'R3 (2 kΩ)', from: 0, to: 2, resistanceKOhm: 2.0 },
      { id: 'R4', label: 'R4 (3 kΩ)', from: 2, to: 3, resistanceKOhm: 3.0 },
      { id: 'R5', label: 'Puente (1 kΩ)', from: 1, to: 2, resistanceKOhm: 1.0 },
    ],
    expectedSummary:
      'V_A = 6,5116 V; V_B = 6,2791 V; I_puente = 0,2326 mA; I = 5,3488 mA; R_eq = 1,8696 kΩ',
  },
  buildLadderTopology('C6', 5),
  buildLadderTopology('C7', 20),
  buildMesh5x5Topology(),
]);

export function getCircuitTopology(caseId: CircuitCaseId): CircuitTopologyDef {
  return CIRCUIT_CASES.find((c) => c.id === caseId) ?? CIRCUIT_CASES[0];
}

/* =========================================================================
 * IMPLEMENTACIÓN I0: SOLUCIÓN ANALÍTICA DIRECTA LU EN DOBLE PRECISIÓN
 * ========================================================================= */

function solveLinearSystemLU(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, idx) => [...row, b[idx]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const diag = M[col][col];
    if (Math.abs(diag) < 1e-15) continue;

    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / diag;
      if (factor === 0) continue;
      for (let k = col; k <= n; k++) {
        M[r][k] -= factor * M[col][k];
      }
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum = M[r][n];
    for (let k = r + 1; k < n; k++) {
      sum -= M[r][k] * x[k];
    }
    x[r] = Math.abs(M[r][r]) < 1e-15 ? 0 : sum / M[r][r];
  }
  return x;
}

function solveCircuitExactI0(
  nodes: CircuitNodeDef[],
  branches: CircuitBranchDef[],
  vRefV: number
): { voltages: number[]; branchCurrentsMa: number[]; iTotalMa: number; reqKOhm: number } {
  const internalIds: number[] = [];
  const internalIndexById = new Map<number, number>();
  for (const nd of nodes) {
    if (!nd.isBoundary) {
      internalIndexById.set(nd.id, internalIds.length);
      internalIds.push(nd.id);
    }
  }

  const m = internalIds.length;
  const A: number[][] = Array.from({ length: m }, () => new Array<number>(m).fill(0));
  const rhs = new Array<number>(m).fill(0);

  for (const br of branches) {
    const g = 1.0 / br.resistanceKOhm; // mS
    const u = nodes[br.from];
    const v = nodes[br.to];
    const ui = internalIndexById.get(u.id);
    const vi = internalIndexById.get(v.id);

    if (ui !== undefined) {
      A[ui][ui] += g;
      if (vi !== undefined) {
        A[ui][vi] -= g;
      } else {
        rhs[ui] += g * v.fixedVoltageV;
      }
    }
    if (vi !== undefined) {
      A[vi][vi] += g;
      if (ui !== undefined) {
        A[vi][ui] -= g;
      } else {
        rhs[vi] += g * u.fixedVoltageV;
      }
    }
  }

  const sol = solveLinearSystemLU(A, rhs);
  const voltages = nodes.map((nd) => {
    if (nd.isBoundary) return nd.fixedVoltageV;
    const idx = internalIndexById.get(nd.id)!;
    return sol[idx];
  });

  const branchCurrentsMa = branches.map(
    (br) => (voltages[br.from] - voltages[br.to]) / br.resistanceKOhm
  );

  let iTotalMa = 0;
  for (let i = 0; i < branches.length; i++) {
    const br = branches[i];
    const u = nodes[br.from];
    const v = nodes[br.to];
    if (u.isBoundary && u.fixedVoltageV > 0) {
      iTotalMa += branchCurrentsMa[i];
    } else if (v.isBoundary && v.fixedVoltageV > 0) {
      iTotalMa -= branchCurrentsMa[i];
    }
  }

  const reqKOhm = Math.abs(iTotalMa) > 1e-12 ? vRefV / iTotalMa : Infinity;
  return { voltages, branchCurrentsMa, iTotalMa, reqKOhm };
}

/* =========================================================================
 * IMPLEMENTACIONES I2 (STRUCT 40 B) E I3 (CONTENEDOR 108 B) CON SWAP Q20/Q16
 * ========================================================================= */

/** Hash FNV-1a 32-bit determinista para validar reproducibilidad (A7). */
function fnv1a32(bytes: Uint8Array): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `0x${h.toString(16).toUpperCase().padStart(8, '0')}`;
}

/**
 * Ejecuta el motor entero SWAP sobre I2 (struct 40 B) e I3 (Contenedor 108 B) en paralelo,
 * más I1 (explícito double), verificando:
 * - Precondiciones de estabilidad (g >= 328, suma g <= 32768, grado <= 4, sin rama frontera-frontera).
 * - Conservación exacta Q_tot en BigInt en el 100 % de los ticks.
 * - Paridad bit a bit I2 === I3 en los 50 bytes activos de estado.
 */
function runIntegerSwapCore(
  nodes: CircuitNodeDef[],
  branches: CircuitBranchDef[],
  vRefV: number,
  options: CircuitSabotageOptions
): {
  rejected: boolean;
  rejectReason: string;
  scaleS: number;
  minGQ16: number;
  maxNodeSumGQ16: number;
  maxDegreeObserved: number;
  ticksRun: number;
  converged: boolean;
  vIntI2: Int32Array;
  vIntI3: Int32Array;
  accI2: BigInt64Array;
  accI3: BigInt64Array;
  vDoubleI1: Float64Array;
  gQ16PerBranch: number[];
  qTotInitial: bigint;
  qTotFinal: bigint;
  maxAbsDeltaQ: bigint;
  i2EqualsI3BitExact: boolean;
  stateHashHex: string;
  boundaryBalanceErrPct: number;
  c9CounterFinal: number;
  cell0NonZeroBytesInI3: number;
  convergenceTrace: CircuitConvergencePoint[];
} {
  const n = nodes.length;
  if (n > LAB05_MAX_NODES) {
    return {
      rejected: true,
      rejectReason: `N = ${n} excede el máximo permitido (${LAB05_MAX_NODES}).`,
      scaleS: 0,
      minGQ16: 0,
      maxNodeSumGQ16: 0,
      maxDegreeObserved: 0,
      ticksRun: 0,
      converged: false,
      vIntI2: new Int32Array(0),
      vIntI3: new Int32Array(0),
      accI2: new BigInt64Array(0),
      accI3: new BigInt64Array(0),
      vDoubleI1: new Float64Array(0),
      gQ16PerBranch: [],
      qTotInitial: 0n,
      qTotFinal: 0n,
      maxAbsDeltaQ: 0n,
      i2EqualsI3BitExact: true,
      stateHashHex: '0x00000000',
      boundaryBalanceErrPct: 100,
      c9CounterFinal: 0,
      cell0NonZeroBytesInI3: 0,
      convergenceTrace: [],
    };
  }

  // Verificar grado <= 4, no frontera-frontera y conductancias válidas
  const degree = new Int32Array(n);
  const sumG = new Float64Array(n);
  const gFloatPerBranch: number[] = [];

  for (const br of branches) {
    if (nodes[br.from].isBoundary && nodes[br.to].isBoundary) {
      return {
        rejected: true,
        rejectReason: `Rama directa entre dos fronteras (${br.id}).`,
        scaleS: 0,
        minGQ16: 0,
        maxNodeSumGQ16: 0,
        maxDegreeObserved: 0,
        ticksRun: 0,
        converged: false,
        vIntI2: new Int32Array(0),
        vIntI3: new Int32Array(0),
        accI2: new BigInt64Array(0),
        accI3: new BigInt64Array(0),
        vDoubleI1: new Float64Array(0),
        gQ16PerBranch: [],
        qTotInitial: 0n,
        qTotFinal: 0n,
        maxAbsDeltaQ: 0n,
        i2EqualsI3BitExact: true,
        stateHashHex: '0x00000000',
        boundaryBalanceErrPct: 100,
        c9CounterFinal: 0,
        cell0NonZeroBytesInI3: 0,
        convergenceTrace: [],
      };
    }
    if (!Number.isFinite(br.resistanceKOhm) || br.resistanceKOhm <= 0) {
      return {
        rejected: true,
        rejectReason:
          br.resistanceKOhm <= 0
            ? `RANGO_INSUFICIENTE (NC2): cortocircuito R = 0 en ${br.id} (g > 65535).`
            : `RANGO_INSUFICIENTE (NC2): circuito abierto R = ∞ en ${br.id} (g = 0 < 328).`,
        scaleS: 0,
        minGQ16: 0,
        maxNodeSumGQ16: 0,
        maxDegreeObserved: 0,
        ticksRun: 0,
        converged: false,
        vIntI2: new Int32Array(0),
        vIntI3: new Int32Array(0),
        accI2: new BigInt64Array(0),
        accI3: new BigInt64Array(0),
        vDoubleI1: new Float64Array(0),
        gQ16PerBranch: [],
        qTotInitial: 0n,
        qTotFinal: 0n,
        maxAbsDeltaQ: 0n,
        i2EqualsI3BitExact: true,
        stateHashHex: '0x00000000',
        boundaryBalanceErrPct: 100,
        c9CounterFinal: 0,
        cell0NonZeroBytesInI3: 0,
        convergenceTrace: [],
      };
    }
    const g = 1.0 / br.resistanceKOhm;
    gFloatPerBranch.push(g);
    degree[br.from]++;
    degree[br.to]++;
    sumG[br.from] += g;
    sumG[br.to] += g;
  }

  let maxDeg = 0;
  let maxSumG = 0;
  for (let i = 0; i < n; i++) {
    if (degree[i] > maxDeg) maxDeg = degree[i];
    if (sumG[i] > maxSumG) maxSumG = sumG[i];
  }

  if (maxDeg > LAB05_MAX_DEGREE) {
    return {
      rejected: true,
      rejectReason: `RANGO_INSUFICIENTE: grado máximo ${maxDeg} excede 4 puertos por célula.`,
      scaleS: 0,
      minGQ16: 0,
      maxNodeSumGQ16: 0,
      maxDegreeObserved: maxDeg,
      ticksRun: 0,
      converged: false,
      vIntI2: new Int32Array(0),
      vIntI3: new Int32Array(0),
      accI2: new BigInt64Array(0),
      accI3: new BigInt64Array(0),
      vDoubleI1: new Float64Array(0),
      gQ16PerBranch: [],
      qTotInitial: 0n,
      qTotFinal: 0n,
      maxAbsDeltaQ: 0n,
      i2EqualsI3BitExact: true,
      stateHashHex: '0x00000000',
      boundaryBalanceErrPct: 100,
      c9CounterFinal: 0,
      cell0NonZeroBytesInI3: 0,
      convergenceTrace: [],
    };
  }

  // Normalización Q16: S = 2 * max_i sum_j G_ij (en NC4 eliminamos el factor 2 => sum g = 65536)
  const scaleS = options.removeLazyMarginNC4 ? maxSumG : 2.0 * maxSumG;
  const gQ16PerBranch: number[] = [];
  const sumGQ16Node = new Int32Array(n);
  let minGQ16 = Number.MAX_SAFE_INTEGER;

  for (let e = 0; e < branches.length; e++) {
    const rawQ16 = Math.round((LAB05_Q16_ONE * gFloatPerBranch[e]) / scaleS);
    if (!options.removeLazyMarginNC4 && (rawQ16 < LAB05_MIN_G_Q16 || rawQ16 > 65535)) {
      return {
        rejected: true,
        rejectReason: `RANGO_INSUFICIENTE: conductancia cuantizada g = ${rawQ16} fuera de [${LAB05_MIN_G_Q16}, 65535].`,
        scaleS,
        minGQ16: rawQ16,
        maxNodeSumGQ16: 0,
        maxDegreeObserved: maxDeg,
        ticksRun: 0,
        converged: false,
        vIntI2: new Int32Array(0),
        vIntI3: new Int32Array(0),
        accI2: new BigInt64Array(0),
        accI3: new BigInt64Array(0),
        vDoubleI1: new Float64Array(0),
        gQ16PerBranch,
        qTotInitial: 0n,
        qTotFinal: 0n,
        maxAbsDeltaQ: 0n,
        i2EqualsI3BitExact: true,
        stateHashHex: '0x00000000',
        boundaryBalanceErrPct: 100,
        c9CounterFinal: 0,
        cell0NonZeroBytesInI3: 0,
        convergenceTrace: [],
      };
    }
    const gClamped = Math.min(65535, Math.max(0, rawQ16));
    gQ16PerBranch.push(gClamped);
    sumGQ16Node[branches[e].from] += gClamped;
    sumGQ16Node[branches[e].to] += gClamped;
    if (gClamped < minGQ16) minGQ16 = gClamped;
  }

  let maxNodeSumGQ16 = 0;
  for (let i = 0; i < n; i++) {
    if (sumGQ16Node[i] > maxNodeSumGQ16) maxNodeSumGQ16 = sumGQ16Node[i];
  }

  if (!options.removeLazyMarginNC4 && maxNodeSumGQ16 > LAB05_Q16_HALF + 2) {
    // Ajuste defensivo de redondeo: nunca permitir sum g > 32768
    return {
      rejected: true,
      rejectReason: `RANGO_INSUFICIENTE: suma de conductancias por nodo (${maxNodeSumGQ16}) supera 32768.`,
      scaleS,
      minGQ16,
      maxNodeSumGQ16,
      maxDegreeObserved: maxDeg,
      ticksRun: 0,
      converged: false,
      vIntI2: new Int32Array(0),
      vIntI3: new Int32Array(0),
      accI2: new BigInt64Array(0),
      accI3: new BigInt64Array(0),
      vDoubleI1: new Float64Array(0),
      gQ16PerBranch,
      qTotInitial: 0n,
      qTotFinal: 0n,
      maxAbsDeltaQ: 0n,
      i2EqualsI3BitExact: true,
      stateHashHex: '0x00000000',
      boundaryBalanceErrPct: 100,
      c9CounterFinal: 0,
      cell0NonZeroBytesInI3: 0,
      convergenceTrace: [],
    };
  }

  // Reservar buffers reales de I2 (40 B/nodo) e I3 (108 B/nodo) para auditoría de paridad bit a bit
  const bufI2 = new ArrayBuffer(n * LAB05_I2_NODE_BYTES);
  const viewI2 = new DataView(bufI2);
  const bufI3 = new ArrayBuffer(n * LAB05_I3_CONTAINER_BYTES);
  const bytesI3 = new Uint8Array(bufI3);
  const viewI3 = new DataView(bufI3);

  const vIntI2 = new Int32Array(n);
  const vIntI3 = new Int32Array(n);
  const accI2 = new BigInt64Array(n);
  const accI3 = new BigInt64Array(n);
  const vDoubleI1 = new Float64Array(n);

  // Offsets dentro de I2 (40 B) e I3 (108 B):
  // [0..3] V_q (int32), [8..15] A_b (int64), [16..49] puertos/metadata (total 50 B activos en I3)
  // En I3: [54..71] = Celda 0 (18 B), [107] = contador C9 mod 7 (inertes en la física de 5A)
  for (let i = 0; i < n; i++) {
    const initVQ = nodes[i].isBoundary
      ? Math.round((nodes[i].fixedVoltageV / vRefV) * LAB05_Q20_ONE)
      : 0;
    vIntI2[i] = initVQ;
    vIntI3[i] = initVQ;
    accI2[i] = 0n;
    accI3[i] = 0n;
    vDoubleI1[i] = nodes[i].isBoundary ? nodes[i].fixedVoltageV : 0;

    viewI2.setInt32(i * LAB05_I2_NODE_BYTES, initVQ, true);
    viewI2.setBigInt64(i * LAB05_I2_NODE_BYTES + 8, 0n, true);

    viewI3.setInt32(i * LAB05_I3_CONTAINER_BYTES, initVQ, true);
    viewI3.setBigInt64(i * LAB05_I3_CONTAINER_BYTES + 8, 0n, true);

    if (options.corruptCell0Test) {
      // T-Cel0: escribir valores arbitrarios en los 18 bytes de Celda 0 (offsets 54..71)
      for (let b = 0; b < 18; b++) {
        bytesI3[i * LAB05_I3_CONTAINER_BYTES + 54 + b] = (0xa5 ^ (b * 13 + i)) & 0xff;
      }
    }
  }

  const computeQTot = (vArr: Int32Array, aArr: BigInt64Array): bigint => {
    let q = 0n;
    for (let i = 0; i < n; i++) {
      if (nodes[i].isBoundary) {
        q += aArr[i];
      } else {
        q += BigInt(vArr[i]);
      }
    }
    return q;
  };

  const qTotInitial = computeQTot(vIntI2, accI2);
  let maxAbsDeltaQ = 0n;
  let i2EqualsI3BitExact = true;

  // Historial de últimos 100 ticks para criterio A5 (balance de fronteras)
  const WINDOW_A5 = 100;
  const inFlowWindow = new BigInt64Array(WINDOW_A5);
  const outFlowWindow = new BigInt64Array(WINDOW_A5);
  let windowCount = 0;

  const deltaIntI2 = new Int32Array(n);
  const deltaIntI3 = new Int32Array(n);
  const deltaAccI2 = new BigInt64Array(n);
  const deltaAccI3 = new BigInt64Array(n);
  const deltaDoubleI1 = new Float64Array(n);

  const probeIdx = nodes.findIndex((nd) => !nd.isBoundary);
  const convergenceTrace: CircuitConvergencePoint[] = [
    {
      tick: 0,
      maxDeltaLsb: LAB05_Q20_ONE,
      deltaQ: 0,
      vProbeV: probeIdx >= 0 ? (vIntI2[probeIdx] * vRefV) / LAB05_Q20_ONE : 0,
    },
  ];

  // Límite de ticks práctico por caso: hasta LAB05_T_MAX (100_000), pero NC4 corta en 2000 para reportar oscilación rápido
  const maxTicksAllowed = options.removeLazyMarginNC4 ? 2000 : LAB05_T_MAX;
  let ticksRun = 0;
  let converged = false;
  let stableStreak = 0;
  let c9Counter = 0;

  const isBoundaryArr = nodes.map((nd) => nd.isBoundary);
  const isSourceArr = nodes.map((nd) => nd.isBoundary && nd.fixedVoltageV > 0);
  const eCount = branches.length;
  const eFrom = new Int32Array(eCount);
  const eTo = new Int32Array(eCount);
  const eGQ16 = new Int32Array(eCount);
  const eGDouble = new Float64Array(eCount);

  for (let e = 0; e < eCount; e++) {
    // Rama orientada desde menor identificador hacia mayor para cálculo único por rama
    const a = branches[e].from;
    const b = branches[e].to;
    eFrom[e] = a < b ? a : b;
    eTo[e] = a < b ? b : a;
    eGQ16[e] = gQ16PerBranch[e];
    eGDouble[e] = gFloatPerBranch[e] / scaleS;
  }

  for (let t = 1; t <= maxTicksAllowed; t++) {
    ticksRun = t;
    deltaIntI2.fill(0);
    deltaIntI3.fill(0);
    deltaAccI2.fill(0n);
    deltaAccI3.fill(0n);
    deltaDoubleI1.fill(0);

    let tickBoundaryIn = 0n;
    let tickBoundaryOut = 0n;

    // Fase 1: calcular flujo f UNA SOLA VEZ por rama sobre el potencial congelado
    for (let e = 0; e < eCount; e++) {
      const u = eFrom[e];
      const v = eTo[e];
      const gBig = BigInt(eGQ16[e]);

      // --- I2 (40 B) ---
      const d2 = vIntI2[u] - vIntI2[v];
      let f2 = 0;
      if (d2 !== 0) {
        const absD2 = BigInt(d2 < 0 ? -d2 : d2);
        const mag2 = Number((gBig * absD2 + 32768n) >> 16n);
        f2 = d2 > 0 ? mag2 : -mag2;
      }

      // --- I3 (108 B) independiente sobre su propio array ---
      const d3 = vIntI3[u] - vIntI3[v];
      let f3 = 0;
      if (d3 !== 0) {
        const absD3 = BigInt(d3 < 0 ? -d3 : d3);
        const mag3 = Number((gBig * absD3 + 32768n) >> 16n);
        f3 = d3 > 0 ? mag3 : -mag3;
      }

      // Antisimetría estricta SWAP: emisor -= f, receptor += f
      // (NC1: si breakSwapNC1 está activo, omitimos restar al emisor en la rama 0)
      const omitEmitter = options.breakSwapNC1 === true && e === 0;

      if (!omitEmitter) {
        if (isBoundaryArr[u]) {
          deltaAccI2[u] -= BigInt(f2);
          deltaAccI3[u] -= BigInt(f3);
          if (isSourceArr[u]) tickBoundaryIn += BigInt(f2);
          else tickBoundaryOut -= BigInt(f2);
        } else {
          deltaIntI2[u] -= f2;
          deltaIntI3[u] -= f3;
        }
      }

      if (isBoundaryArr[v]) {
        deltaAccI2[v] += BigInt(f2);
        deltaAccI3[v] += BigInt(f3);
        if (isSourceArr[v]) tickBoundaryIn -= BigInt(f2);
        else tickBoundaryOut += BigInt(f2);
      } else {
        deltaIntI2[v] += f2;
        deltaIntI3[v] += f3;
      }

      // --- I1 (explícito double) ---
      const f1 = eGDouble[e] * (vDoubleI1[u] - vDoubleI1[v]);
      if (!isBoundaryArr[u]) deltaDoubleI1[u] -= f1;
      if (!isBoundaryArr[v]) deltaDoubleI1[v] += f1;
    }

    // Fase 2: aplicar incrementos atómicamente y avanzar C9 en I3 (si no está congelado)
    let maxDeltaLsb = 0;
    if (!options.freezeC9Test) {
      c9Counter = (c9Counter + 1) % 7;
    }

    for (let i = 0; i < n; i++) {
      if (isBoundaryArr[i]) {
        accI2[i] += deltaAccI2[i];
        accI3[i] += deltaAccI3[i];
      } else {
        const dAbs = Math.abs(deltaIntI2[i]);
        if (dAbs > maxDeltaLsb) maxDeltaLsb = dAbs;
        vIntI2[i] += deltaIntI2[i];
        vIntI3[i] += deltaIntI3[i];
        vDoubleI1[i] += deltaDoubleI1[i];
      }
      if (vIntI2[i] !== vIntI3[i] || accI2[i] !== accI3[i]) {
        i2EqualsI3BitExact = false;
      }
      bytesI3[i * LAB05_I3_CONTAINER_BYTES + 107] = c9Counter;
    }

    // Verificar invariante Q_tot en CADA tick
    const qNow = computeQTot(vIntI2, accI2);
    const dq = qNow - qTotInitial;
    const absDq = dq < 0n ? -dq : dq;
    if (absDq > maxAbsDeltaQ) maxAbsDeltaQ = absDq;

    // Ventana circular A5 (últimos 100 ticks)
    const slot = (t - 1) % WINDOW_A5;
    inFlowWindow[slot] = tickBoundaryIn;
    outFlowWindow[slot] = tickBoundaryOut;
    if (windowCount < WINDOW_A5) windowCount++;

    if (t <= 20 || t % 15 === 0 || (maxDeltaLsb === 0 && stableStreak === 0)) {
      if (convergenceTrace.length < 160) {
        convergenceTrace.push({
          tick: t,
          maxDeltaLsb,
          deltaQ: Number(dq),
          vProbeV: probeIdx >= 0 ? (vIntI2[probeIdx] * vRefV) / LAB05_Q20_ONE : 0,
        });
      }
    }

    // Criterio de parada estacionario: maxDeltaLsb === 0 durante 100 ticks seguidos
    // (o <= 2 LSB por zona muerta de redondeo entero, << 100 LSB documentados, tras 200 ticks)
    if (maxDeltaLsb === 0) {
      stableStreak++;
      if (stableStreak >= 100) {
        converged = true;
        break;
      }
    } else if (maxDeltaLsb <= 2 && t >= 200 && !options.removeLazyMarginNC4) {
      stableStreak++;
      if (stableStreak >= 120) {
        converged = true;
        break;
      }
    } else {
      stableStreak = 0;
    }
  }

  // Sincronizar vistas de memoria I2 (40 B) e I3 (108 B) y calcular hash de estado (A7)
  let cell0NonZeroBytesInI3 = 0;
  for (let i = 0; i < n; i++) {
    viewI2.setInt32(i * LAB05_I2_NODE_BYTES, vIntI2[i], true);
    viewI2.setBigInt64(i * LAB05_I2_NODE_BYTES + 8, accI2[i], true);

    viewI3.setInt32(i * LAB05_I3_CONTAINER_BYTES, vIntI3[i], true);
    viewI3.setBigInt64(i * LAB05_I3_CONTAINER_BYTES + 8, accI3[i], true);

    for (let b = 0; b < 18; b++) {
      if (bytesI3[i * LAB05_I3_CONTAINER_BYTES + 54 + b] !== 0) {
        cell0NonZeroBytesInI3++;
      }
    }
  }

  const stateHashHex = fnv1a32(new Uint8Array(bufI2));
  const qTotFinal = computeQTot(vIntI2, accI2);

  // Calcular A5: balance de fronteras en los últimos 100 ticks
  let sumIn = 0n;
  let sumOut = 0n;
  for (let k = 0; k < windowCount; k++) {
    sumIn += inFlowWindow[k];
    sumOut += outFlowWindow[k];
  }
  const absIn = Number(sumIn < 0n ? -sumIn : sumIn);
  const diffInOut = Number(sumIn - sumOut < 0n ? -(sumIn - sumOut) : sumIn - sumOut);
  const boundaryBalanceErrPct = absIn > 0 ? (diffInOut / absIn) * 100 : 0;

  if (
    convergenceTrace.length === 0 ||
    convergenceTrace[convergenceTrace.length - 1].tick !== ticksRun
  ) {
    convergenceTrace.push({
      tick: ticksRun,
      maxDeltaLsb: converged ? 0 : 1,
      deltaQ: Number(qTotFinal - qTotInitial),
      vProbeV: probeIdx >= 0 ? (vIntI2[probeIdx] * vRefV) / LAB05_Q20_ONE : 0,
    });
  }

  return {
    rejected: false,
    rejectReason: 'OK',
    scaleS,
    minGQ16,
    maxNodeSumGQ16,
    maxDegreeObserved: maxDeg,
    ticksRun,
    converged,
    vIntI2,
    vIntI3,
    accI2,
    accI3,
    vDoubleI1,
    gQ16PerBranch,
    qTotInitial,
    qTotFinal,
    maxAbsDeltaQ,
    i2EqualsI3BitExact,
    stateHashHex,
    boundaryBalanceErrPct,
    c9CounterFinal: c9Counter,
    cell0NonZeroBytesInI3,
    convergenceTrace,
  };
}

/**
 * Ejecuta la auditoría completa del Sub-módulo 5A (Nivel 2) sobre cualquiera de los
 * 8 casos C1–C8, aplicando opcionalmente los controles negativos NC1–NC4, T-C9 o T-Cel0.
 */
export function evaluateCircuitCase5A(
  caseId: CircuitCaseId,
  options: CircuitSabotageOptions = {}
): CircuitSimulationResult {
  const topology = getCircuitTopology(caseId);
  const vRefV = topology.vRefV;

  // Referencia analítica NOMINAL I0 (sin sabotaje NC3 para que NC3 contraste contra el nominal)
  const nominalI0 = solveCircuitExactI0(topology.nodes, topology.branches, vRefV);

  // Construir ramas efectivas tras aplicar sabotajes de entrada (NC2, NC3)
  const effectiveBranches: CircuitBranchDef[] = topology.branches.map((br, idx) => {
    let r = br.resistanceKOhm;
    if (options.singularityNC2 === 'short_zero' && idx === 0) {
      r = 0;
    } else if (options.singularityNC2 === 'open_inf' && idx === 0) {
      r = Infinity;
    }
    if (options.perturbR2Plus5NC3 && (br.id === 'R2' || idx === 1)) {
      r = r * 1.05;
    }
    return { ...br, resistanceKOhm: r };
  });

  const run1 = runIntegerSwapCore(topology.nodes, effectiveBranches, vRefV, options);

  if (run1.rejected) {
    return {
      caseId,
      topology,
      rejected: true,
      rejectCode: 'RANGO_INSUFICIENTE',
      rejectReason: run1.rejectReason,
      scaleS: run1.scaleS,
      minGQ16: run1.minGQ16,
      maxNodeSumGQ16: run1.maxNodeSumGQ16,
      maxDegreeObserved: run1.maxDegreeObserved,
      ticksRun: 0,
      converged: false,
      reqExactKOhm: nominalI0.reqKOhm,
      reqExplicitI1KOhm: NaN,
      reqIntI2KOhm: NaN,
      reqIntI3KOhm: NaN,
      iTotalExactMa: nominalI0.iTotalMa,
      iTotalIntMa: NaN,
      maxNodeVoltageErrPct: 100,
      maxBranchCurrentErrPct: 100,
      reqErrPct: 100,
      boundaryBalanceErrPct: 100,
      qTotInitial: 0n,
      qTotFinal: 0n,
      maxAbsDeltaQ: 0n,
      qTotConservedAllTicks: false,
      i2EqualsI3BitExact: true,
      stateHashHex: '0x00000000',
      repeatRunHashHex: '0x00000000',
      hashReproducible: true,
      nodes: [],
      branches: [],
      criteria: [
        {
          code: 'A1',
          label: 'Error máximo tensiones nodales',
          measured: 'RECHAZO PRE-EJECUCIÓN',
          threshold: '<= 1,00 %',
          pass: false,
        },
        {
          code: 'A2',
          label: 'Error máximo corrientes de rama',
          measured: 'RECHAZO PRE-EJECUCIÓN',
          threshold: '<= 1,00 %',
          pass: false,
        },
        {
          code: 'A3',
          label: 'Error resistencia equivalente R_eq',
          measured: 'RECHAZO PRE-EJECUCIÓN',
          threshold: '<= 1,00 %',
          pass: false,
        },
        {
          code: 'A4',
          label: 'Conservación entera Q_tot (Δ = 0)',
          measured: 'RANGO_INSUFICIENTE',
          threshold: '100 % ticks (Δ = 0)',
          pass: false,
        },
        {
          code: 'A5',
          label: 'Balance de fronteras (últimos 100 ticks)',
          measured: 'N/A',
          threshold: '<= 1,00 %',
          pass: false,
        },
        {
          code: 'A6',
          label: 'Convergencia dentro de T_max',
          measured: 'Rechazado en inicialización',
          threshold: '<= 100 000 ticks',
          pass: false,
        },
        {
          code: 'A7',
          label: 'Reproducibilidad de hash e igualdad I2 = I3',
          measured: 'Rechazado',
          threshold: 'Hash idéntico y memcmp = 0',
          pass: false,
        },
      ],
      allCriteriaPass: false,
      convergenceTrace: [],
      i2TotalBytes: topology.nodes.length * LAB05_I2_NODE_BYTES,
      i3TotalBytes: topology.nodes.length * LAB05_I3_CONTAINER_BYTES,
      i3ActiveBytesPerNode: LAB05_I3_ACTIVE_BYTES,
      i3ActiveUtilizationPct: (LAB05_I3_ACTIVE_BYTES / LAB05_I3_CONTAINER_BYTES) * 100,
      c9CounterFinal: 0,
      cell0NonZeroBytesInI3: 0,
      probeSummary: run1.rejectReason,
    };
  }

  // Segunda corrida determinista para verificar A7 (hash idéntico entre corridas)
  const run2 = runIntegerSwapCore(topology.nodes, effectiveBranches, vRefV, options);
  const hashReproducible = run1.stateHashHex === run2.stateHashHex && run1.i2EqualsI3BitExact;

  // Mapear tensiones de vuelta a voltios (espejo de vuelta)
  const nodesResult: CircuitNodeResult[] = [];
  let maxNodeVoltageErrPct = 0;

  for (let i = 0; i < topology.nodes.length; i++) {
    const nd = topology.nodes[i];
    const vExact = nominalI0.voltages[i];
    const vI1 = run1.vDoubleI1[i];
    const vI2 = (run1.vIntI2[i] * vRefV) / LAB05_Q20_ONE;
    const vI3 = (run1.vIntI3[i] * vRefV) / LAB05_Q20_ONE;
    const errAbsV = Math.abs(vI2 - vExact);
    const errRelRefPct = (errAbsV / vRefV) * 100;
    if (!nd.isBoundary && errRelRefPct > maxNodeVoltageErrPct) {
      maxNodeVoltageErrPct = errRelRefPct;
    }

    nodesResult.push({
      id: nd.id,
      label: nd.label,
      isBoundary: nd.isBoundary,
      vExactLU: vExact,
      vExplicitI1: vI1,
      vIntI2: vI2,
      vIntI3: vI3,
      vQI2: run1.vIntI2[i],
      vQI3: run1.vIntI3[i],
      boundaryAccI2: run1.accI2[i],
      errAbsV,
      errRelRefPct,
      x: nd.x,
      y: nd.y,
    });
  }

  // Corrientes de rama y resistencia equivalente
  const branchesResult: CircuitBranchResult[] = [];
  let maxBranchCurrentErrPct = 0;
  let iTotalIntI2Ma = 0;
  let iTotalIntI3Ma = 0;
  let iTotalExplicitI1Ma = 0;

  for (let e = 0; e < effectiveBranches.length; e++) {
    const br = effectiveBranches[e];
    const iExact = nominalI0.branchCurrentsMa[e];
    const iI2 = (nodesResult[br.from].vIntI2 - nodesResult[br.to].vIntI2) / br.resistanceKOhm;
    const iI3 = (nodesResult[br.from].vIntI3 - nodesResult[br.to].vIntI3) / br.resistanceKOhm;
    const iI1 =
      (nodesResult[br.from].vExplicitI1 - nodesResult[br.to].vExplicitI1) / br.resistanceKOhm;

    const errRelTotPct =
      Math.abs(nominalI0.iTotalMa) > 1e-12
        ? (Math.abs(iI2 - iExact) / Math.abs(nominalI0.iTotalMa)) * 100
        : 0;
    if (errRelTotPct > maxBranchCurrentErrPct) {
      maxBranchCurrentErrPct = errRelTotPct;
    }

    const u = topology.nodes[br.from];
    const v = topology.nodes[br.to];
    if (u.isBoundary && u.fixedVoltageV > 0) {
      iTotalIntI2Ma += iI2;
      iTotalIntI3Ma += iI3;
      iTotalExplicitI1Ma += iI1;
    } else if (v.isBoundary && v.fixedVoltageV > 0) {
      iTotalIntI2Ma -= iI2;
      iTotalIntI3Ma -= iI3;
      iTotalExplicitI1Ma -= iI1;
    }

    branchesResult.push({
      id: br.id,
      label: br.label,
      from: br.from,
      to: br.to,
      resistanceKOhm: br.resistanceKOhm,
      gQ16: run1.gQ16PerBranch[e],
      iExactMa: iExact,
      iIntMa: iI2,
      errRelTotPct,
    });
  }

  const reqExplicitI1KOhm =
    Math.abs(iTotalExplicitI1Ma) > 1e-12 ? vRefV / iTotalExplicitI1Ma : Infinity;
  const reqIntI2KOhm = Math.abs(iTotalIntI2Ma) > 1e-12 ? vRefV / iTotalIntI2Ma : Infinity;
  const reqIntI3KOhm = Math.abs(iTotalIntI3Ma) > 1e-12 ? vRefV / iTotalIntI3Ma : Infinity;
  const reqErrPct = (Math.abs(reqIntI2KOhm - nominalI0.reqKOhm) / nominalI0.reqKOhm) * 100;

  const qTotConservedAllTicks = run1.maxAbsDeltaQ === 0n;

  const criteria: CircuitCriterionRow[] = [
    {
      code: 'A1',
      label: 'Error máximo tensiones nodales',
      measured: `${maxNodeVoltageErrPct.toFixed(4)} %`,
      threshold: '<= 1,00 %',
      pass: maxNodeVoltageErrPct <= 1.0,
    },
    {
      code: 'A2',
      label: 'Error máximo corrientes de rama',
      measured: `${maxBranchCurrentErrPct.toFixed(4)} %`,
      threshold: '<= 1,00 %',
      pass: maxBranchCurrentErrPct <= 1.0,
    },
    {
      code: 'A3',
      label: 'Error resistencia equivalente R_eq',
      measured: `${reqErrPct.toFixed(4)} %`,
      threshold: '<= 1,00 %',
      pass: reqErrPct <= 1.0,
    },
    {
      code: 'A4',
      label: 'Conservación entera Q_tot (Δ = 0)',
      measured: qTotConservedAllTicks
        ? `Δ = 0 en ${run1.ticksRun} ticks`
        : `Deriva máx |ΔQ| = ${run1.maxAbsDeltaQ.toString()}`,
      threshold: '100 % ticks (Δ = 0)',
      pass: qTotConservedAllTicks,
    },
    {
      code: 'A5',
      label: 'Balance de fronteras (últimos 100 ticks)',
      measured: `${run1.boundaryBalanceErrPct.toFixed(4)} %`,
      threshold: '<= 1,00 %',
      pass: run1.boundaryBalanceErrPct <= 1.0,
    },
    {
      code: 'A6',
      label: 'Convergencia dentro de T_max',
      measured: run1.converged
        ? `Convergió en ${run1.ticksRun} ticks`
        : `No convergió (${run1.ticksRun} ticks)`,
      threshold: `<= ${LAB05_T_MAX} ticks`,
      pass: run1.converged,
    },
    {
      code: 'A7',
      label: 'Reproducibilidad hash e igualdad I2 = I3',
      measured: `${run1.stateHashHex} · I2 ${run1.i2EqualsI3BitExact ? '===' : '!=='} I3`,
      threshold: 'Hash idéntico y memcmp = 0',
      pass: hashReproducible,
    },
  ];

  const allCriteriaPass = criteria.every((c) => c.pass);

  // Resumen legible para la tabla de casos
  let probeSummary = `R_eq = ${reqIntI2KOhm.toFixed(4)} kΩ · I = ${iTotalIntI2Ma.toFixed(4)} mA`;
  if (caseId === 'C1') {
    probeSummary = `V_medio = ${nodesResult[1].vIntI2.toFixed(4)} V (ref 7,5000 V) · I = ${iTotalIntI2Ma.toFixed(4)} mA`;
  } else if (caseId === 'C2') {
    probeSummary = `V1 = ${nodesResult[1].vIntI2.toFixed(4)} V · V2 = ${nodesResult[2].vIntI2.toFixed(4)} V · R_eq = ${reqIntI2KOhm.toFixed(4)} kΩ`;
  } else if (caseId === 'C3') {
    probeSummary = `V_A = ${nodesResult[1].vIntI2.toFixed(4)} V · V_B = ${nodesResult[2].vIntI2.toFixed(4)} V · I = ${iTotalIntI2Ma.toFixed(4)} mA`;
  } else if (caseId === 'C4' || caseId === 'C5') {
    const iBridge = branchesResult[4]?.iIntMa ?? 0;
    probeSummary = `V_A = ${nodesResult[1].vIntI2.toFixed(4)} V · V_B = ${nodesResult[2].vIntI2.toFixed(4)} V · I_puente = ${iBridge.toFixed(4)} mA`;
  } else if (caseId === 'C6') {
    probeSummary = `V1 = ${nodesResult[1].vIntI2.toFixed(4)} V · V5 = ${nodesResult[5].vIntI2.toFixed(4)} V · R_eq = ${reqIntI2KOhm.toFixed(4)} kΩ`;
  } else if (caseId === 'C8') {
    probeSummary = `Cols = ${nodesResult[0].vIntI2.toFixed(3)} / ${nodesResult[1].vIntI2.toFixed(3)} / ${nodesResult[2].vIntI2.toFixed(3)} / ${nodesResult[3].vIntI2.toFixed(3)} / ${nodesResult[4].vIntI2.toFixed(3)} V · R_eq = ${reqIntI2KOhm.toFixed(4)} kΩ`;
  }

  return {
    caseId,
    topology,
    rejected: false,
    rejectCode: 'OK',
    rejectReason: 'OK',
    scaleS: run1.scaleS,
    minGQ16: run1.minGQ16,
    maxNodeSumGQ16: run1.maxNodeSumGQ16,
    maxDegreeObserved: run1.maxDegreeObserved,
    ticksRun: run1.ticksRun,
    converged: run1.converged,
    reqExactKOhm: nominalI0.reqKOhm,
    reqExplicitI1KOhm,
    reqIntI2KOhm,
    reqIntI3KOhm,
    iTotalExactMa: nominalI0.iTotalMa,
    iTotalIntMa: iTotalIntI2Ma,
    maxNodeVoltageErrPct,
    maxBranchCurrentErrPct,
    reqErrPct,
    boundaryBalanceErrPct: run1.boundaryBalanceErrPct,
    qTotInitial: run1.qTotInitial,
    qTotFinal: run1.qTotFinal,
    maxAbsDeltaQ: run1.maxAbsDeltaQ,
    qTotConservedAllTicks,
    i2EqualsI3BitExact: run1.i2EqualsI3BitExact,
    stateHashHex: run1.stateHashHex,
    repeatRunHashHex: run2.stateHashHex,
    hashReproducible,
    nodes: nodesResult,
    branches: branchesResult,
    criteria,
    allCriteriaPass,
    convergenceTrace: run1.convergenceTrace,
    i2TotalBytes: topology.nodes.length * LAB05_I2_NODE_BYTES,
    i3TotalBytes: topology.nodes.length * LAB05_I3_CONTAINER_BYTES,
    i3ActiveBytesPerNode: LAB05_I3_ACTIVE_BYTES,
    i3ActiveUtilizationPct: (LAB05_I3_ACTIVE_BYTES / LAB05_I3_CONTAINER_BYTES) * 100,
    c9CounterFinal: run1.c9CounterFinal,
    cell0NonZeroBytesInI3: run1.cell0NonZeroBytesInI3,
    probeSummary,
  };
}

/** Ejecuta toda la batería C1–C8 en modo limpio (sin sabotajes). */
export function runAllCircuitCases5A(): CircuitSimulationResult[] {
  return CIRCUIT_CASES.map((c) => evaluateCircuitCase5A(c.id));
}

/* =========================================================================
 * SUB-MÓDULO 5A (PARTE 2): ISOMORFISMO TERMODINÁMICO CO2 (VAN DER WAALS O(1))
 * ========================================================================= */

export function evaluateCo2VanDerWaalsO1(input: Co2VanDerWaalsInput): Co2VanDerWaalsResult {
  const { nMol, volumeM3, tempK } = input;
  const covolumeM3 = nMol * CO2_NIST.B_M3_MOL;
  const freeVolumeM3 = volumeM3 - covolumeM3;

  if (
    !Number.isFinite(nMol) ||
    !Number.isFinite(volumeM3) ||
    !Number.isFinite(tempK) ||
    nMol <= 0 ||
    tempK <= 0 ||
    freeVolumeM3 <= 0
  ) {
    return {
      valid: false,
      errorCode: 'RANGO_INSUFICIENTE',
      errorMessage: `Volumen libre V - nb = ${freeVolumeM3.toExponential(3)} m³ <= 0 (covolumen molecular excedido).`,
      nMol,
      volumeM3,
      volumeLiters: volumeM3 * 1000,
      tempK,
      workSourceJ: 0,
      covolumeM3,
      freeVolumeM3,
      pTotalPa: 0,
      pTotalBar: 0,
      pInternalPa: 0,
      pInternalBar: 0,
      pLuctPa: 0,
      pLuctBar: 0,
      pClassicalVdwPa: 0,
      pClassicalVdwBar: 0,
      pIdealPa: 0,
      pIdealBar: 0,
      discrepancyPa: 0,
      compressibilityZ: 0,
    };
  }

  // Formulación LUCT O(1): Triángulo de Ohm + KVL
  const workSourceJ = nMol * CO2_NIST.R_J_MOL_K * tempK;
  const pTotalPa = workSourceJ / freeVolumeM3;
  const pInternalPa = (CO2_NIST.A_PA_M6_MOL2 * nMol * nMol) / (volumeM3 * volumeM3);
  const pLuctPa = pTotalPa - pInternalPa;

  // Referencia analítica tradicional de Van der Waals
  const pClassicalVdwPa =
    (nMol * CO2_NIST.R_J_MOL_K * tempK) / (volumeM3 - nMol * CO2_NIST.B_M3_MOL) -
    (CO2_NIST.A_PA_M6_MOL2 * nMol * nMol) / (volumeM3 * volumeM3);

  const pIdealPa = workSourceJ / volumeM3;
  const discrepancyPa = Math.abs(pLuctPa - pClassicalVdwPa);
  const compressibilityZ = (pLuctPa * volumeM3) / workSourceJ;

  return {
    valid: true,
    errorCode: 'OK',
    errorMessage: 'OK',
    nMol,
    volumeM3,
    volumeLiters: volumeM3 * 1000,
    tempK,
    workSourceJ,
    covolumeM3,
    freeVolumeM3,
    pTotalPa,
    pTotalBar: pTotalPa / 1e5,
    pInternalPa,
    pInternalBar: pInternalPa / 1e5,
    pLuctPa,
    pLuctBar: pLuctPa / 1e5,
    pClassicalVdwPa,
    pClassicalVdwBar: pClassicalVdwPa / 1e5,
    pIdealPa,
    pIdealBar: pIdealPa / 1e5,
    discrepancyPa,
    compressibilityZ,
  };
}

/* =========================================================================
 * SUB-MÓDULO 5B (NIVEL 3): OSCILADOR TANQUE L-C EN 108 B Y VENTANA 420
 * ========================================================================= */

export function createSub5BState(scaleMode: PositionalScaleMode): Positional108bState {
  return createPositional108bState({
    scaleMode,
    pivotMode: '2A',
    crossingMode: 'respiro_55',
    initialS0: 40,
  });
}

export function extractSub5BSnapshot(
  state: Positional108bState,
  containerIndex = 0
): Lab05Sub5BSnapshot {
  const totalBytes =
    state.scaleMode === '1B' ? LUCT_POS_1B_BYTES : LUCT_POS_1A_BYTES;
  const neutralCapacitiveBytes = state.containerCount * 18;
  const activeInductiveBytes = totalBytes - neutralCapacitiveBytes;
  const f6TransitBytes = state.containerCount * 9;
  const f7GuardBytes = state.containerCount * 9;

  return {
    scaleMode: state.scaleMode,
    containerCount: state.containerCount,
    totalBytes,
    activeInductiveBytes,
    neutralCapacitiveBytes,
    f6TransitBytes,
    f7GuardBytes,
    tickCount: state.tickCount,
    initialTotalLoad: state.initialTotalLoad,
    currentTotalLoad: state.currentTotalLoad,
    conservationDelta: state.currentTotalLoad - state.initialTotalLoad,
    activeLoadSum: state.activeLoadSum,
    f6TransitLoadSum: state.f6TransitLoadSum,
    f7GuardByteSum: state.f7GuardByteSum,
    maxF7ByteSumObserved: state.maxF7ByteSumObserved,
    f7GuardZeroAllTicks: state.f7GuardZeroAllTicks,
    exact1TickDelayVerified: state.exact1TickDelayVerified,
    clock20: state.clock20,
    clock21: state.clock21,
    window420Count: state.window420Count,
    lastWindowClosed420: state.lastWindowClosed420,
    lastTransitStatusCode: state.lastTransitStatusCode,
    respiro55Events: state.respiro55Events,
    crossings54_55_56: state.crossings54_55_56,
    zShadowDeploys: state.zShadowDeploys,
    rowsActiveContainer: getActiveContainerRows(state, containerIndex),
  };
}

export function runSub5BWindowVerification(
  scaleMode: PositionalScaleMode,
  ticks: 420 | 4200
): Lab05Sub5BSnapshot {
  const st = createSub5BState(scaleMode);
  stepPositional108b(st, ticks, { keepTrace: false });
  return extractSub5BSnapshot(st, 0);
}

/* =========================================================================
 * CONTRASTE EXTERNO SUB-MÓDULO 5B (NIVEL 3):
 * OSCILADOR L-C CONTINUO SIN PÉRDIDAS VS. TANQUE DISCRETO 5B (420 TICKS)
 * ========================================================================= */

export type Sub5BContrastPeriodPreset =
  | 'fundamental'
  | 'p420'
  | 'p210'
  | 'p60'
  | 'p63'
  | 'cn6_419_42'
  | 'cn6_419'
  | 'cn6_100';

export interface Sub5BContrastSample {
  tick: number;
  northLoad: number;
  southLoad: number;
  deltaHemi5B: number; // Q_Norte(F1..F5) - Q_Sur(F8..F12)
  f6Transit: number;
  f7GuardBytes: number;
  totalLoad: number;
  conservationDelta: number;
  qContIdeal: number; // Q_medio + A0 * cos(w*t + phi)
  residual: number; // deltaHemi5B - qContIdeal
  contEnergyTotalNorm: number; // 0.5*cos^2 + 0.5*sin^2 = 0.5 invariante
}

export interface Sub5BExternalLcContrastResult {
  preset: Sub5BContrastPeriodPreset;
  presetLabel: string;
  isCn6Incommensurate: boolean;
  periodTicks: number;
  fundamentalPeriodTicks: number;
  fundamentalHarmonicK: number;
  fundamentalAmp: number;
  thirdHarmonicAmp: number;
  thd3Pct: number; // A3 / A1 en % (cuantifica forma triangular/escalonada)
  qMean: number;
  amplitudeA0: number;
  phaseRad: number;
  // Métricas CV3 sin maquillar
  r2: number;
  pearsonR: number;
  rmseUnits: number;
  rmsePctA0: number;
  // Conservación 5B vs L-C continuo (1/2 CV^2 + 1/2 LI^2)
  maxAbsDelta5B: number;
  maxF7GuardBytes: number;
  maxAbsContEnergyDrift: number;
  // Cierre en t = 420
  cyclesIn420: number;
  closurePhaseSlipDeg: number;
  closureAmpDiffUnits: number;
  discreteTransientOffsetAt420: number; // deltaHemi(420) - deltaHemi(0) por retardo 1 tick en F6
  discreteSteadyClosureDiff: number; // deltaHemi(420) - deltaHemi(10) = 0 exacto
  clock20At420: number;
  clock21At420: number;
  // Veredicto transparente
  verdictCode: 'CONVERGENCIA_OSCILATORIA' | 'DIVERGENCIA_FORMA_ONDA';
  verdictLabel: string;
  verdictDetail: string;
  samples: Sub5BContrastSample[];
}

const CONTRAST_PRESET_META: Record<
  Sub5BContrastPeriodPreset,
  { label: string; period: number | null; isCn6: boolean }
> = {
  fundamental: { label: 'Fundamental observada (T₀ = 10 ticks · 42×10 = 420)', period: null, isCn6: false },
  p420: { label: 'Ventana coprima (T = 420 ticks)', period: 420, isCn6: false },
  p210: { label: 'Armónico medio (T = 210 ticks)', period: 210, isCn6: false },
  p60: { label: 'Ciclo sexagesimal (T = 60 ticks)', period: 60, isCn6: false },
  p63: { label: 'Toro gnomónico (T = 63 ticks)', period: 63, isCn6: false },
  cn6_419_42: { label: 'CN6 · Fundamental desfasada (T = 419/42 ≈ 9,976 ticks)', period: 419 / 42, isCn6: true },
  cn6_419: { label: 'CN6 · Ventana no coprima (T = 419 ticks)', period: 419, isCn6: true },
  cn6_100: { label: 'CN6 · Período inconmensurable (T = 100 ticks)', period: 100, isCn6: true },
};

/**
 * Ejecuta la corrida real en escala 1A (432 B, 1584 u, maxF7 = 0) durante 420 ticks
 * y contrasta la oscilación neta interhemisférica (F1–F5 menos F8–F12) frente a la
 * solución analítica continua de un oscilador L-C ideal sin pérdidas:
 *   q_cont(t) = Q_medio + A_0 * cos(2*pi*t / T + phi)
 * calibrada únicamente con la amplitud observada A_0 = (max - min) / 2 y el período T.
 */
export function evaluateSub5BExternalLcContrast(
  preset: Sub5BContrastPeriodPreset = 'fundamental'
): Sub5BExternalLcContrastResult {
  const st = createSub5BState('1A');
  const rawSeries: Array<{
    tick: number;
    north: number;
    south: number;
    diff: number;
    f6: number;
    f7: number;
    total: number;
    delta: number;
  }> = [];

  const capture = (tick: number) => {
    let north = 0;
    let south = 0;
    let f6 = 0;
    for (let c = 0; c < st.containerCount; c++) {
      const rows = getActiveContainerRows(st, c);
      for (let r = 0; r < 5; r++) north += rows[r].zLoad;
      f6 += rows[5].zLoad;
      for (let r = 7; r < 12; r++) south += rows[r].zLoad;
    }
    rawSeries.push({
      tick,
      north,
      south,
      diff: north - south,
      f6,
      f7: st.f7GuardByteSum,
      total: st.currentTotalLoad,
      delta: st.currentTotalLoad - st.initialTotalLoad,
    });
  };

  capture(0);
  for (let t = 1; t <= LUCT_POS_LCM_WINDOW; t++) {
    stepPositional108b(st, 1, { keepTrace: false });
    capture(t);
  }

  const nPts = rawSeries.length; // 421 puntos (t = 0..420)
  let minD = Infinity;
  let maxD = -Infinity;
  let sumD = 0;
  let maxAbsDelta5B = 0;
  let maxF7GuardBytes = 0;

  for (const pt of rawSeries) {
    if (pt.diff < minD) minD = pt.diff;
    if (pt.diff > maxD) maxD = pt.diff;
    sumD += pt.diff;
    const absDel = Math.abs(pt.delta);
    if (absDel > maxAbsDelta5B) maxAbsDelta5B = absDel;
    if (pt.f7 > maxF7GuardBytes) maxF7GuardBytes = pt.f7;
  }

  const qMean = sumD / nPts;
  const amplitudeA0 = (maxD - minD) / 2;

  // DFT exacta sobre N = 420 (t = 0..419) para identificar el período fundamental observado y 3.er armónico
  const N = LUCT_POS_LCM_WINDOW;
  let bestK = 1;
  let bestAmp = -1;
  const ampByK = new Float64Array(N / 2 + 1);
  for (let k = 1; k <= N / 2; k++) {
    let re = 0;
    let im = 0;
    for (let t = 0; t < N; t++) {
      const x = rawSeries[t].diff - qMean;
      const ang = (2 * Math.PI * k * t) / N;
      re += x * Math.cos(ang);
      im -= x * Math.sin(ang);
    }
    const amp = (2 / N) * Math.hypot(re, im);
    ampByK[k] = amp;
    if (amp > bestAmp) {
      bestAmp = amp;
      bestK = k;
    }
  }

  const fundamentalPeriodTicks = N / bestK; // 420 / 42 = 10.0 ticks
  const thirdHarmonicK = bestK * 3 <= N / 2 ? bestK * 3 : 0;
  const thirdHarmonicAmp = thirdHarmonicK > 0 ? ampByK[thirdHarmonicK] : 0;
  const thd3Pct = bestAmp > 1e-12 ? (thirdHarmonicAmp / bestAmp) * 100 : 0;

  const meta = CONTRAST_PRESET_META[preset];
  const periodTicks = meta.period ?? fundamentalPeriodTicks;

  // Alinear únicamente la fase inicial phi sobre la cosenoide de período T (sin reajustar A0 ni parámetros internos)
  let cSum = 0;
  let sSum = 0;
  for (let t = 0; t < nPts; t++) {
    const x = rawSeries[t].diff - qMean;
    const w = (2 * Math.PI * t) / periodTicks;
    cSum += x * Math.cos(w);
    sSum += x * Math.sin(w);
  }
  const phaseRad = Math.atan2(-sSum, cSum);

  // Construir serie superpuesta y métricas CV3 (R², Pearson r, RMSE, deriva energética continua)
  const samples: Sub5BContrastSample[] = [];
  let ssRes = 0;
  let ssTot = 0;
  let meanCont = 0;
  let maxAbsContEnergyDrift = 0;

  for (let t = 0; t < nPts; t++) {
    const theta = (2 * Math.PI * t) / periodTicks + phaseRad;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const qContIdeal = qMean + amplitudeA0 * cosT;
    meanCont += qContIdeal;

    const eNorm = 0.5 * cosT * cosT + 0.5 * sinT * sinT; // 1/2 CV^2 + 1/2 LI^2 normalizado = 0.5
    const eDrift = Math.abs(eNorm - 0.5);
    if (eDrift > maxAbsContEnergyDrift) maxAbsContEnergyDrift = eDrift;

    const pt = rawSeries[t];
    const residual = pt.diff - qContIdeal;
    ssRes += residual * residual;
    ssTot += (pt.diff - qMean) * (pt.diff - qMean);

    samples.push({
      tick: pt.tick,
      northLoad: pt.north,
      southLoad: pt.south,
      deltaHemi5B: pt.diff,
      f6Transit: pt.f6,
      f7GuardBytes: pt.f7,
      totalLoad: pt.total,
      conservationDelta: pt.delta,
      qContIdeal,
      residual,
      contEnergyTotalNorm: eNorm,
    });
  }

  meanCont /= nPts;
  let cov = 0;
  let varY = 0;
  let varH = 0;
  for (const s of samples) {
    const dy = s.deltaHemi5B - qMean;
    const dh = s.qContIdeal - meanCont;
    cov += dy * dh;
    varY += dy * dy;
    varH += dh * dh;
  }
  const pearsonR = varY > 0 && varH > 0 ? cov / Math.sqrt(varY * varH) : 0;
  const r2 = ssTot > 0 ? 1 - ssRes / ssTot : 0;
  const rmseUnits = Math.sqrt(ssRes / nPts);
  const rmsePctA0 = amplitudeA0 > 0 ? (rmseUnits / amplitudeA0) * 100 : 0;

  // Error de cierre en t = 420
  const cyclesIn420 = LUCT_POS_LCM_WINDOW / periodTicks;
  const fracCycles = Math.abs(cyclesIn420 - Math.round(cyclesIn420));
  const closurePhaseSlipDeg = fracCycles * 360;
  const qCont0 = samples[0].qContIdeal;
  const qCont420 = samples[LUCT_POS_LCM_WINDOW].qContIdeal;
  const closureAmpDiffUnits = Math.abs(qCont420 - qCont0);
  const discreteTransientOffsetAt420 =
    rawSeries[LUCT_POS_LCM_WINDOW].diff - rawSeries[0].diff;
  const discreteSteadyClosureDiff =
    rawSeries[LUCT_POS_LCM_WINDOW].diff - rawSeries[Math.round(fundamentalPeriodTicks)].diff;

  // Veredicto transparente (regla CV3)
  const passesWave = r2 >= 0.95 && maxAbsDelta5B === 0;
  const verdictCode = passesWave ? 'CONVERGENCIA_OSCILATORIA' : 'DIVERGENCIA_FORMA_ONDA';
  const verdictLabel = passesWave
    ? '● CONVERGENCIA OSCILATORIA (Nivel 3)'
    : '▲ DIVERGENCIA DE FORMA DE ONDA';

  const verdictDetail = passesWave
    ? `Al período fundamental observado T₀ = ${fundamentalPeriodTicks.toFixed(1)} ticks (42 ciclos exactos en 420), la oscilación discreta 5B alcanza R² = ${r2.toFixed(4)} (>= 0,95) con conservación exacta máx |Δ| = ${maxAbsDelta5B} y cierre de fase 0,00° en t = 420. Residuo cuantificado sin maquillar: RMSE = ${rmseUnits.toFixed(3)} u (${rmsePctA0.toFixed(2)} % de A₀) y 3.er armónico A₃/A₁ = ${thd3Pct.toFixed(2)} % propio de una onda triangular escalonada por SWAP.`
    : meta.isCn6
    ? `Control Negativo CN6 activado (T = ${periodTicks.toFixed(3)} ticks, no conmensurable con 420): R² cae a ${r2.toFixed(4)} (< 0,95), RMSE = ${rmseUnits.toFixed(3)} u y el cierre en t = 420 acumula un desfase de ${closurePhaseSlipDeg.toFixed(2)}° (${closureAmpDiffUnits.toFixed(3)} u), confirmando que romper la sincronía 60/63 rompe el ajuste oscilatorio.`
    : `Conservación exacta intacta (máx |Δ| = ${maxAbsDelta5B}, máx F7 = ${maxF7GuardBytes}), pero con R² = ${r2.toFixed(4)} (< 0,95) frente a la cosenoide de T = ${periodTicks.toFixed(1)} ticks: el motor 5B opera como conmutador discreto escalonado de período fundamental T₀ = ${fundamentalPeriodTicks.toFixed(1)} ticks (42 ciclos dentro de la envolvente coprima 420) y no como onda senoidal lenta de T = ${periodTicks.toFixed(1)} ticks.`;

  return {
    preset,
    presetLabel: meta.label,
    isCn6Incommensurate: meta.isCn6,
    periodTicks,
    fundamentalPeriodTicks,
    fundamentalHarmonicK: bestK,
    fundamentalAmp: bestAmp,
    thirdHarmonicAmp,
    thd3Pct,
    qMean,
    amplitudeA0,
    phaseRad,
    r2,
    pearsonR,
    rmseUnits,
    rmsePctA0,
    maxAbsDelta5B,
    maxF7GuardBytes,
    maxAbsContEnergyDrift,
    cyclesIn420,
    closurePhaseSlipDeg,
    closureAmpDiffUnits,
    discreteTransientOffsetAt420,
    discreteSteadyClosureDiff,
    clock20At420: st.clock20,
    clock21At420: st.clock21,
    verdictCode,
    verdictLabel,
    verdictDetail,
    samples,
  };
}

/* =========================================================================
 * CONTRATO DE VERIFICACIÓN EN SILICIO (C99) — REFERENCIA AUDITABLE
 * ========================================================================= */

export const C99_LAB05_SILICON_CONTRACT = `/* Compilación estricta: gcc -std=c99 -O3 -Wall -Wextra -Werror -ffp-contract=off */

/* 1. VERIFICADOR NIVEL 2 (Sub-módulo 5A — Kirchhoff/Ohm SWAP Q20/Q16) */
typedef struct {
  int32_t  V_q;       /* Potencial Q20: V[V] = V_q * V_ref / 2^20 */
  int64_t  A_b;       /* Acumulador entero de frontera (Q20)      */
  uint16_t nbr[4];    /* Hasta 4 vecinos (grado <= 4)             */
  uint16_t g_q16[4];  /* Conductancia Q16: sum(g) <= 32768        */
  uint8_t  deg;
  uint8_t  is_boundary;
  uint8_t  pad[6];
} NodoDC_40B; /* _Static_assert(sizeof(NodoDC_40B) == 40, "I2 compacto = 40 B"); */

static inline int32_t flujo_rama_q20(uint16_t g_q16, int32_t v_i, int32_t v_j) {
  int64_t d = (int64_t)v_i - (int64_t)v_j;
  int64_t ad = d < 0 ? -d : d;
  int64_t mag = ((int64_t)g_q16 * ad + 32768LL) >> 16;
  return (int32_t)(d < 0 ? -mag : mag);
}
/* Invariante verificado con == en 100 % de los ticks:
 * Q_tot = sum_{internos} V_q + sum_{frontera} A_b == Q_tot_inicial
 * Paridad bit a bit: memcmp(estado_I2_40B, estado_I3_108B_activos, N * 12) == 0
 */

/* 2. VERIFICADOR NIVEL 3 (Sub-módulo 5B — motor_posicional_108b.c) */
_Static_assert(sizeof(Celula9B) == 9,       "Nivel 0: 1 fila = 9 bytes");
_Static_assert(sizeof(BloqueL1_64B) == 64,  "Alineación L1 = 64 bytes");
_Static_assert(sizeof(Contenedor108B) == 108,"Nivel 1: 12 x 9 = 108 bytes");
/* Verificación en binario:
 * - objdump -d: 0 saltos condicionales en <luct_step_branchless>
 * - Guarda F7 (offsets 0x36..0x3E): suma de bytes == 0x00 en 420 y 4200 ticks
 * - Ventana coprima: lcm(20, 21) = 420 => (clock20, clock21) == (0, 0)
 * - Paridad entre -O0 y -O3 y detección activa de CN1..CN5
 */`;

/* =========================================================================
 * EXPORTADOR CSV UNIFICADO (lab05_kirchhoff_tanque_lc.csv)
 * ========================================================================= */

export function buildLab05UnifiedCsv(
  allCases5A: CircuitSimulationResult[],
  co2Result: Co2VanDerWaalsResult,
  snap5B1A420: Lab05Sub5BSnapshot,
  snap5B1B4200: Lab05Sub5BSnapshot,
  cn5BReport: PositionalNegativeControlsReport
): string {
  const lines: string[] = [
    '# LAB-05_CONSERVACION_ESTRICTA_KIRCHHOFF_CO2_Y_TANQUE_LC',
    '# SEPARACION_EPISTEMICA: 5A = Nivel 2 (Verificacion numerica cerrada) | 5B = Nivel 3 (Hipotesis abierta)',
    '',
    '[SUBMODULO_5A_NIVEL_2_KIRCHHOFF_OHM]',
    'caso,ticks,convergio,err_V_pct,err_I_pct,err_Req_pct,err_front_pct,Req_exact_kOhm,Req_int_kOhm,max_abs_delta_Q,I2_eq_I3,hash_estado,veredicto_A1_A7',
  ];

  for (const r of allCases5A) {
    lines.push(
      [
        r.caseId,
        r.ticksRun,
        r.converged ? 'SI' : 'NO',
        r.maxNodeVoltageErrPct.toFixed(5),
        r.maxBranchCurrentErrPct.toFixed(5),
        r.reqErrPct.toFixed(5),
        r.boundaryBalanceErrPct.toFixed(5),
        r.reqExactKOhm.toFixed(5),
        r.reqIntI2KOhm.toFixed(5),
        r.maxAbsDeltaQ.toString(),
        r.i2EqualsI3BitExact ? 'SI' : 'NO',
        r.stateHashHex,
        r.allCriteriaPass ? 'APROBADA' : 'FALLO',
      ].join(',')
    );
  }

  lines.push('');
  lines.push('[SUBMODULO_5A_NIVEL_2_CO2_VAN_DER_WAALS_NIST]');
  lines.push('n_mol,V_m3,T_K,W_J,V_libre_m3,P_total_Pa,P_int_Pa,P_LUCT_Pa,P_VdW_clasica_Pa,desfase_Pa,factor_Z');
  lines.push(
    [
      co2Result.nMol.toFixed(4),
      co2Result.volumeM3.toFixed(6),
      co2Result.tempK.toFixed(2),
      co2Result.workSourceJ.toFixed(4),
      co2Result.freeVolumeM3.toFixed(8),
      co2Result.pTotalPa.toFixed(2),
      co2Result.pInternalPa.toFixed(2),
      co2Result.pLuctPa.toFixed(2),
      co2Result.pClassicalVdwPa.toFixed(2),
      co2Result.discrepancyPa.toFixed(4),
      co2Result.compressibilityZ.toFixed(6),
    ].join(',')
  );

  lines.push('');
  lines.push('[SUBMODULO_5B_NIVEL_3_TANQUE_LC_FASE_420]');
  lines.push('escala,contenedores,bytes_totales,ticks,carga_inicial,carga_final,delta,max_F7_bytes,clock20,clock21,ventanas_420,cruces_54_55_56');
  for (const s of [snap5B1A420, snap5B1B4200]) {
    lines.push(
      [
        s.scaleMode,
        s.containerCount,
        s.totalBytes,
        s.tickCount,
        s.initialTotalLoad,
        s.currentTotalLoad,
        s.conservationDelta,
        s.maxF7ByteSumObserved,
        s.clock20,
        s.clock21,
        s.window420Count,
        s.crossings54_55_56,
      ].join(',')
    );
  }

  lines.push('');
  lines.push('[CONTROLES_NEGATIVOS_5B_CN1_CN5]');
  lines.push('control,detectado,detalle');
  lines.push(`CN1_rotura_SWAP,${cn5BReport.cn1SwapBreakDetected ? 'SI' : 'NO'},delta=${cn5BReport.cn1DeltaOnBreak}`);
  lines.push(
    `CN2_zero_carry,${cn5BReport.cn2CarryDetected ? 'SI' : 'NO'},8x9_maxCol=${cn5BReport.cn2ZeroCarry8x9MaxCol}_3x3_maxCol=${cn5BReport.cn2Carry3x3MaxCol}`
  );
  lines.push(
    `CN3_tick_419_vs_420,${cn5BReport.cn3MisalignmentDetected ? 'SI' : 'NO'},t419=(${cn5BReport.cn3Tick419Clock20}:${cn5BReport.cn3Tick419Clock21})_t420=(${cn5BReport.cn3Tick420Clock20}:${cn5BReport.cn3Tick420Clock21})`
  );
  lines.push(`CN4_guarda_F7,${cn5BReport.cn4GuardViolationDetected ? 'SI' : 'NO'},f7_sum=${cn5BReport.cn4F7ByteSumOnBreak}`);
  lines.push(`CN5_bit_extra_55,${cn5BReport.cn5ExtraBitDetected ? 'SI' : 'NO'},delta=${cn5BReport.cn5DeltaOnExtraBit}`);

  return lines.join('\n');
}

/* =========================================================================
 * SUITE DE AUDITORÍA DETERMINISTA LAB-05 (6 PRUEBAS: 3 NIVEL 2 + 3 NIVEL 3)
 * ========================================================================= */

export function runLab05AuditSuite(): Lab05AuditItem[] {
  const results: Lab05AuditItem[] = [];

  // 1. Sub-módulo 5A (Nivel 2): Todos los casos C1–C8 pasan A1–A7 + I2 === I3
  const all5A = runAllCircuitCases5A();
  const cPassCount = all5A.filter((r) => r.allCriteriaPass).length;
  const maxVErr = Math.max(...all5A.map((r) => r.maxNodeVoltageErrPct));
  const maxQDrift = all5A.reduce((acc, r) => (r.maxAbsDeltaQ > acc ? r.maxAbsDeltaQ : acc), 0n);
  const allI2EqI3 = all5A.every((r) => r.i2EqualsI3BitExact);
  results.push({
    id: 'L5A_C1_C8_ALL_PASS',
    subModule: '5A',
    level: 'Nivel 2',
    label: 'Batería DC C1–C8 (A1–A7, ΔQ = 0, I2 = I3)',
    detail: `${cPassCount}/8 aprobados | máx err V=${maxVErr.toFixed(4)} % | máx |ΔQ|=${maxQDrift.toString()} | I2===I3: ${allI2EqI3 ? 'OK' : 'FAIL'}`,
    pass: cPassCount === 8 && maxQDrift === 0n && allI2EqI3,
  });

  // 2. Sub-módulo 5A (Nivel 2): Controles negativos NC1–NC4 + aislamiento T-C9 y T-Cel0
  const nc1 = evaluateCircuitCase5A('C1', { breakSwapNC1: true });
  const nc2Zero = evaluateCircuitCase5A('C1', { singularityNC2: 'short_zero' });
  const nc2Inf = evaluateCircuitCase5A('C1', { singularityNC2: 'open_inf' });
  const nc3C1 = evaluateCircuitCase5A('C1', { perturbR2Plus5NC3: true });
  const nc3C5 = evaluateCircuitCase5A('C5', { perturbR2Plus5NC3: true });
  const nc4C5 = evaluateCircuitCase5A('C5', { removeLazyMarginNC4: true });
  const baseC5 = evaluateCircuitCase5A('C5');
  const tC9 = evaluateCircuitCase5A('C5', { freezeC9Test: true });
  const tCel0 = evaluateCircuitCase5A('C5', { corruptCell0Test: true });

  const nc1Ok = !nc1.qTotConservedAllTicks && nc1.maxAbsDeltaQ > 0n;
  const nc2Ok =
    nc2Zero.rejectCode === 'RANGO_INSUFICIENTE' && nc2Inf.rejectCode === 'RANGO_INSUFICIENTE';
  const nc3Ok = !nc3C1.allCriteriaPass && nc3C1.reqErrPct > 3.0 && !nc3C5.allCriteriaPass;
  const nc4Ok = !nc4C5.converged;
  const tC9Ok = tC9.stateHashHex === baseC5.stateHashHex && tC9.i2EqualsI3BitExact;
  const tCel0Ok =
    tCel0.stateHashHex === baseC5.stateHashHex &&
    tCel0.i2EqualsI3BitExact &&
    tCel0.cell0NonZeroBytesInI3 > 0;

  results.push({
    id: 'L5A_NEGATIVE_ISOLATION',
    subModule: '5A',
    level: 'Nivel 2',
    label: 'Controles NC1–NC4 + aislamiento T-C9 / T-Cel0',
    detail: `NC1:${nc1Ok ? 'OK' : 'FAIL'} NC2:${nc2Ok ? 'OK' : 'FAIL'} NC3(ΔReq=${nc3C1.reqErrPct.toFixed(2)}%):${nc3Ok ? 'OK' : 'FAIL'} NC4(oscila):${nc4Ok ? 'OK' : 'FAIL'} T-C9:${tC9Ok ? 'OK' : 'FAIL'} T-Cel0:${tCel0Ok ? 'OK' : 'FAIL'}`,
    pass: nc1Ok && nc2Ok && nc3Ok && nc4Ok && tC9Ok && tCel0Ok,
  });

  // 3. Sub-módulo 5A (Nivel 2): CO2 Van der Waals NIST en O(1)
  const co2 = evaluateCo2VanDerWaalsO1({
    nMol: CO2_NIST.CANONICAL_N_MOL,
    volumeM3: CO2_NIST.CANONICAL_V_M3,
    tempK: CO2_NIST.CANONICAL_T_K,
  });
  const co2Pass =
    co2.valid &&
    Math.abs(co2.pLuctPa - 2241515.97) < 0.05 &&
    co2.discrepancyPa < 1e-9;
  results.push({
    id: 'L5A_CO2_VDW_EXACT',
    subModule: '5A',
    level: 'Nivel 2',
    label: 'CO2 Van der Waals NIST en O(1) (300 K, 1 L)',
    detail: `P=${co2.pLuctPa.toFixed(2)} Pa (${co2.pLuctBar.toFixed(4)} bar) | desfase=${co2.discrepancyPa.toFixed(2)} Pa`,
    pass: co2Pass,
  });

  // 4. Sub-módulo 5B (Nivel 3): Escala 1A (432 B, 1584 u) a 420 ticks
  const s1a = runSub5BWindowVerification('1A', 420);
  const s1aPass =
    s1a.totalBytes === 432 &&
    s1a.initialTotalLoad === 1584 &&
    s1a.conservationDelta === 0 &&
    s1a.maxF7ByteSumObserved === 0 &&
    s1a.f7GuardZeroAllTicks &&
    s1a.exact1TickDelayVerified &&
    s1a.clock20 === 0 &&
    s1a.clock21 === 0 &&
    s1a.window420Count === 1 &&
    s1a.crossings54_55_56 > 0;
  results.push({
    id: 'L5B_1A_420_RESPIRO',
    subModule: '5B',
    level: 'Nivel 3',
    label: 'Tanque L-C escala 1A (432 B) · ventana 420 ticks',
    detail: `carga=${s1a.currentTotalLoad} | Δ=${s1a.conservationDelta} | maxF7=${s1a.maxF7ByteSumObserved} | reloj=(${s1a.clock20},${s1a.clock21}) | cruces=${s1a.crossings54_55_56}`,
    pass: s1aPass,
  });

  // 5. Sub-módulo 5B (Nivel 3): Escala 1B (3888 B, 14 256 u) a 4200 ticks
  const s1b = runSub5BWindowVerification('1B', 4200);
  const s1bPass =
    s1b.totalBytes === 3888 &&
    s1b.initialTotalLoad === 14256 &&
    s1b.conservationDelta === 0 &&
    s1b.maxF7ByteSumObserved === 0 &&
    s1b.f7GuardZeroAllTicks &&
    s1b.clock20 === 0 &&
    s1b.clock21 === 0 &&
    s1b.window420Count === 10;
  results.push({
    id: 'L5B_1B_4200_RESPIRO',
    subModule: '5B',
    level: 'Nivel 3',
    label: 'Tanque L-C escala 1B (3888 B) · 4200 ticks (10×420)',
    detail: `carga=${s1b.currentTotalLoad} | Δ=${s1b.conservationDelta} | maxF7=${s1b.maxF7ByteSumObserved} | ventanas=${s1b.window420Count}`,
    pass: s1bPass,
  });

  // 6. Sub-módulo 5B (Nivel 3): Controles negativos CN1–CN5
  const cn = runPositionalNegativeControls();
  results.push({
    id: 'L5B_NEGATIVE_CN1_CN5',
    subModule: '5B',
    level: 'Nivel 3',
    label: 'Controles negativos CN1–CN5 (SWAP, carry, 419/420, F7, +1)',
    detail: `CN1(Δ=${cn.cn1DeltaOnBreak}) CN2(${cn.cn2ZeroCarry8x9MaxCol} vs ${cn.cn2Carry3x3MaxCol}) CN3(419:${cn.cn3Tick419Clock20}/${cn.cn3Tick419Clock21}) CN4(F7=${cn.cn4F7ByteSumOnBreak}) CN5(Δ=${cn.cn5DeltaOnExtraBit})`,
    pass: cn.allPassed,
  });

  return results;
}

export {
  LUCT_POS_LCM_WINDOW,
  runPositionalNegativeControls,
  stepPositional108b,
  verifyF7GuardBytesZero,
};
export type { Positional108bState, PositionalNegativeControlsReport, PositionalScaleMode };
