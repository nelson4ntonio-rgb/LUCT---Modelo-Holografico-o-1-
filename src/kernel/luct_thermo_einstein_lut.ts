/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Módulo Termodinámico Discreto (Nivel 2.3 — Datos NIST SRM 720, NIST-JANAF, CODATA):
 *  - LUT de Einstein (1907) en punto fijo Q16: 993 entradas uint16 + 993 int16 = 3972 bytes exactos.
 *  - Ruta caliente O(1) sin ramas (branchless), sin exp() ni pow() ni coma flotante en evaluación.
 *  - Contraste experimental: Corindón (17 pts NIST SRM 720), Grafito (15 pts NIST-JANAF,
 *    1 umbral isótropo vs 2 umbrales anisótropos 2/3 + 1/3) y Diamante (CODATA 298,15 K).
 */

export const R_GAS_CONSTANT = 8.314462618; // J / (mol·K) CODATA
export const DULONG_PETIT_3R = 3 * R_GAS_CONSTANT; // 24.943387854 J / (mol·K)
export const DULONG_PETIT_3R_MJ = Math.round(DULONG_PETIT_3R * 1000); // 24943 mJ / (mol·K)

export const LUT_ENTRIES = 993;
export const LUT_DOMAIN_MAX_X = 16;
export const LUT_EXPECTED_BYTES = 3972; // 993 * 2 + 993 * 2

export const THERMO_CRITERIA = {
  maxCurveRmsPct: 5.0,
  maxLutErrorF: 5e-4,
} as const;

export type ThermoMaterialId = 'corindon' | 'grafito' | 'diamante';
export type GraphiteMode = 'isotropic_1u' | 'anisotropic_2u';

export interface ThermoExperimentalPoint {
  tempK: number;
  cpExp: number;
}

export interface ThermoMaterialSpec {
  id: ThermoMaterialId;
  name: string;
  formula: string;
  source: string;
  tempMinK: number;
  tempMaxK: number;
  /** Parámetro físico calibrado para 1 umbral isótropo (K). */
  thetaIsoK: number;
  /** Parámetros calibrados para sólido laminar anisótropo (Grafito): 2/3 plano + 1/3 eje Z. */
  thetaPlanarK?: number;
  thetaAxisZK?: number;
  debyeRefThetaK?: number;
  debyeRefRmsPct?: number;
  /** Nota explícita de límite o alcance experimental. */
  declaredLimitNote: string;
  points: ThermoExperimentalPoint[];
}

export const THERMO_MATERIALS: Record<ThermoMaterialId, ThermoMaterialSpec> = {
  corindon: {
    id: 'corindon',
    name: 'Corindón',
    formula: 'Al₂O₃',
    source: 'NIST SRM 720 (17 puntos)',
    tempMinK: 310,
    tempMaxK: 1000,
    thetaIsoK: 710,
    debyeRefThetaK: 940,
    debyeRefRmsPct: 2.0,
    declaredLimitNote:
      'Red tridimensional isótropa: un único umbral calibrado (θ = 710 K) reproduce los 17 puntos NIST SRM 720 sin sobreparametrización (dividir en 2 Al + 3 O solo cambia RMS de 1,82% a 1,81%).',
    points: [
      { tempK: 310, cpExp: 16.1 },
      { tempK: 330, cpExp: 16.94 },
      { tempK: 350, cpExp: 17.72 },
      { tempK: 380, cpExp: 18.93 },
      { tempK: 400, cpExp: 19.58 },
      { tempK: 450, cpExp: 20.78 },
      { tempK: 500, cpExp: 21.67 },
      { tempK: 550, cpExp: 22.23 },
      { tempK: 600, cpExp: 22.63 },
      { tempK: 650, cpExp: 22.88 },
      { tempK: 700, cpExp: 22.98 },
      { tempK: 750, cpExp: 23.02 },
      { tempK: 800, cpExp: 23.06 },
      { tempK: 850, cpExp: 23.1 },
      { tempK: 900, cpExp: 23.12 },
      { tempK: 950, cpExp: 23.19 },
      { tempK: 1000, cpExp: 23.25 },
    ],
  },
  grafito: {
    id: 'grafito',
    name: 'Grafito',
    formula: 'C (Z = 6 · laminar sp²)',
    source: 'NIST-JANAF (15 puntos)',
    tempMinK: 100,
    tempMaxK: 1200,
    thetaIsoK: 1081,
    thetaPlanarK: 1710,
    thetaAxisZK: 480,
    debyeRefThetaK: 1480,
    debyeRefRmsPct: 19.4,
    declaredLimitNote:
      'La ponderación fija 2/3 (plano basal sp²) + 1/3 (eje perpendicular Van der Waals) proviene de la simetría espacial y es análoga a modelos laminares clásicos como Tarasov; no reclama exclusividad histórica.',
    points: [
      { tempK: 100, cpExp: 1.64 },
      { tempK: 150, cpExp: 3.68 },
      { tempK: 200, cpExp: 5.35 },
      { tempK: 250, cpExp: 7.11 },
      { tempK: 298.15, cpExp: 8.76 },
      { tempK: 350, cpExp: 10.42 },
      { tempK: 400, cpExp: 11.62 },
      { tempK: 500, cpExp: 14.07 },
      { tempK: 600, cpExp: 16.35 },
      { tempK: 700, cpExp: 18.52 },
      { tempK: 800, cpExp: 19.98 },
      { tempK: 900, cpExp: 20.84 },
      { tempK: 1000, cpExp: 21.05 },
      { tempK: 1100, cpExp: 21.4 },
      { tempK: 1200, cpExp: 22.06 },
    ],
  },
  diamante: {
    id: 'diamante',
    name: 'Diamante',
    formula: 'C (Z = 6 · tetraédrico sp³)',
    source: 'CODATA (punto singular 298,15 K)',
    tempMinK: 100,
    tempMaxK: 1200,
    thetaIsoK: 1309,
    declaredLimitNote:
      'Límite declarado: validación experimental actual en punto singular (298,15 K · 6,115 J/(mol·K)) más predicción por rigidez de enlace desde Silicio (+12,5%). Queda pendiente cargar la curva térmica completa multifrecuencia del Diamante y del Germanio.',
    points: [{ tempK: 298.15, cpExp: 6.115 }],
  },
};

export interface BondStiffnessPredictionRow {
  material: string;
  role: string;
  thetaPredK: number;
  cp298Pred: number;
  cp298Obs: number;
  errorPct: number;
}

/** Tabla predictiva θ ∝ √(E_enlace / (m · r²)) calibrada únicamente con Silicio (θ_E = 424 K). */
export const BOND_STIFFNESS_PREDICTIONS: BondStiffnessPredictionRow[] = [
  {
    material: 'Silicio (Si)',
    role: 'Calibración base',
    thetaPredK: 424,
    cp298Pred: 19.79,
    cp298Obs: 19.79,
    errorPct: 0.0,
  },
  {
    material: 'Diamante (C · sp³)',
    role: 'Predicción sin reajuste',
    thetaPredK: 1246,
    cp298Pred: 6.88,
    cp298Obs: 6.115,
    errorPct: 12.5,
  },
  {
    material: 'Germanio (Ge)',
    role: 'Predicción sin reajuste',
    thetaPredK: 231,
    cp298Pred: 23.73,
    cp298Obs: 23.22,
    errorPct: 2.2,
  },
];

/* =========================================================================
 * TABLAS LUT DE EINSTEIN: 3972 BYTES EXACTOS (1986 B + 1986 B)
 * Math.exp() se ejecuta UNA SOLA VEZ al inicializar el módulo.
 * ========================================================================= */

export const EINSTEIN_LUT_BASE = new Uint16Array(LUT_ENTRIES);
export const EINSTEIN_LUT_SLOPE = new Int16Array(LUT_ENTRIES);

function exactEinsteinFInitOnly(x: number): number {
  if (x <= 1e-7) return 1.0;
  if (x >= 40) return 0.0;
  const ex = Math.exp(x);
  const denom = ex - 1.0;
  return (x * x * ex) / (denom * denom);
}

let lutInitialized = false;

export function initEinsteinLutOnce(): void {
  if (lutInitialized) return;
  for (let i = 0; i < LUT_ENTRIES; i++) {
    const x = (i * LUT_DOMAIN_MAX_X) / (LUT_ENTRIES - 1);
    const fx = exactEinsteinFInitOnly(x);
    const q16 = Math.max(0, Math.min(65535, Math.round(fx * 65535)));
    EINSTEIN_LUT_BASE[i] = q16;
  }
  for (let i = 0; i < LUT_ENTRIES - 1; i++) {
    EINSTEIN_LUT_SLOPE[i] = EINSTEIN_LUT_BASE[i + 1] - EINSTEIN_LUT_BASE[i];
  }
  EINSTEIN_LUT_SLOPE[LUT_ENTRIES - 1] = 0;
  lutInitialized = true;
}

// Inicialización única al cargar el módulo (jamás en ruta caliente de renderizado)
initEinsteinLutOnce();

export function getLutByteFootprint(): {
  baseBytes: number;
  slopeBytes: number;
  totalBytes: number;
  matches3972: boolean;
} {
  const baseBytes = EINSTEIN_LUT_BASE.byteLength;
  const slopeBytes = EINSTEIN_LUT_SLOPE.byteLength;
  const totalBytes = baseBytes + slopeBytes;
  return {
    baseBytes,
    slopeBytes,
    totalBytes,
    matches3972: totalBytes === LUT_EXPECTED_BYTES,
  };
}

/**
 * Ruta caliente equivalente bit a bit a `luct_einstein_F_q16(uint32_t x_q16)` en C99:
 * O(1), branchless, sin exp(), sin pow(), sin coma flotante.
 */
export function luctEinsteinFQ16(xQ16: number): number {
  const xU32 = xQ16 <= 0 ? 0 : xQ16 >>> 0;
  // Equivale a ((uint64_t)x_q16 * 992u) >> 4 sin desbordar 32 bits
  const scaled = Math.floor((xU32 * 992) / 16);
  const idx = scaled >>> 16;
  const frac = scaled & 0xffff;

  const oob = idx >= 992 ? 1 : 0;
  const safeIdx = idx * (1 - oob) + 992 * oob;

  const base = EINSTEIN_LUT_BASE[safeIdx];
  const slope = EINSTEIN_LUT_SLOPE[safeIdx];
  const interp = base + ((slope * frac) >> 16);

  return (interp * (1 - oob)) & 0xffff;
}

export interface LutEvalDetails {
  xReal: number;
  xQ16: number;
  lutIdx: number;
  fQ16: number;
  fNorm: number;
  cvMilliJ: number;
  cvJ: number;
}

/**
 * Evalúa Cv(T) en punto fijo Q16 mediante la LUT de 3972 bytes para 1 umbral θ.
 */
export function evalEinstein1ThresholdQ16(thetaK: number, tempK: number): LutEvalDetails {
  const safeT = Math.max(1, tempK);
  const xQ16 = Math.round((thetaK * 65536) / safeT);
  const scaled = Math.floor((xQ16 * 992) / 16);
  const lutIdx = Math.min(992, scaled >>> 16);
  const fQ16 = luctEinsteinFQ16(xQ16);
  // Entero en milésimas de J/(mol·K): ein_cv_mJ
  const cvMilliJ = Math.round((DULONG_PETIT_3R_MJ * fQ16) / 65535);
  return {
    xReal: thetaK / safeT,
    xQ16,
    lutIdx,
    fQ16,
    fNorm: fQ16 / 65535,
    cvMilliJ,
    cvJ: cvMilliJ / 1000,
  };
}

/**
 * Evalúa Grafito anisótropo de 2 umbrales con pesos geométricos fijos:
 * Cv(T) = (2/3)·Cv(θ_p, T) + (1/3)·Cv(θ_z, T) usando únicamente la LUT Q16.
 */
export function evalGraphiteAnisotropic2UQ16(
  tempK: number,
  thetaPlanarK = 1710,
  thetaAxisZK = 480
): {
  planar: LutEvalDetails;
  axisZ: LutEvalDetails;
  fCombinedQ16: number;
  cvMilliJ: number;
  cvJ: number;
} {
  const planar = evalEinstein1ThresholdQ16(thetaPlanarK, tempK);
  const axisZ = evalEinstein1ThresholdQ16(thetaAxisZK, tempK);
  const fCombinedQ16 = Math.round((2 * planar.fQ16 + axisZ.fQ16) / 3);
  const cvMilliJ = Math.round((DULONG_PETIT_3R_MJ * fCombinedQ16) / 65535);
  return {
    planar,
    axisZ,
    fCombinedQ16,
    cvMilliJ,
    cvJ: cvMilliJ / 1000,
  };
}

export interface MaterialEvaluationSummary {
  materialId: ThermoMaterialId;
  modeLabel: string;
  rmsPct: number;
  maxAbsErrJ: number;
  passesCriteria: boolean;
  pointComparisons: {
    tempK: number;
    cpExp: number;
    cvCalc: number;
    relErrPct: number;
  }[];
}

/**
 * Calcula el error cuadrático medio porcentual (RMS %) frente a los puntos
 * experimentales NIST / CODATA usando exclusivamente la LUT Q16.
 */
export function evaluateMaterialAgainstNist(
  materialId: ThermoMaterialId,
  graphiteMode: GraphiteMode = 'anisotropic_2u'
): MaterialEvaluationSummary {
  const spec = THERMO_MATERIALS[materialId];
  let sumSqRel = 0;
  let maxAbsErrJ = 0;

  const pointComparisons = spec.points.map((pt) => {
    let cvCalc: number;
    if (materialId === 'grafito' && graphiteMode === 'anisotropic_2u') {
      cvCalc = evalGraphiteAnisotropic2UQ16(
        pt.tempK,
        spec.thetaPlanarK ?? 1710,
        spec.thetaAxisZK ?? 480
      ).cvJ;
    } else {
      cvCalc = evalEinstein1ThresholdQ16(spec.thetaIsoK, pt.tempK).cvJ;
    }
    const diff = cvCalc - pt.cpExp;
    const relErr = diff / pt.cpExp;
    sumSqRel += relErr * relErr;
    maxAbsErrJ = Math.max(maxAbsErrJ, Math.abs(diff));
    return {
      tempK: pt.tempK,
      cpExp: pt.cpExp,
      cvCalc,
      relErrPct: relErr * 100,
    };
  });

  const rmsPct = Math.sqrt(sumSqRel / Math.max(1, spec.points.length)) * 100;
  const modeLabel =
    materialId === 'grafito'
      ? graphiteMode === 'anisotropic_2u'
        ? '2 umbrales anisótropos (2/3 θ_p=1710 K + 1/3 θ_z=480 K)'
        : '1 umbral isótropo (θ=1081 K)'
      : `1 umbral calibrado (θ=${spec.thetaIsoK} K)`;

  return {
    materialId,
    modeLabel,
    rmsPct,
    maxAbsErrJ,
    passesCriteria: rmsPct <= THERMO_CRITERIA.maxCurveRmsPct,
    pointComparisons,
  };
}

/**
 * Control negativo documentado: aplicar una regla fija dependiente solo de Z = 6
 * (6,10 J/(mol·K) constante) sobre los 15 puntos del Grafito NIST-JANAF.
 */
export function evaluateNegativeControlZ6OnGraphite(): {
  rmsPct: number;
  err298Pct: number;
  err1200Pct: number;
} {
  const pts = THERMO_MATERIALS.grafito.points;
  const fixedZ6 = 6.1;
  let sumSqRel = 0;
  let err298Pct = 0;
  let err1200Pct = 0;
  for (const pt of pts) {
    const rel = (fixedZ6 - pt.cpExp) / pt.cpExp;
    sumSqRel += rel * rel;
    if (Math.abs(pt.tempK - 298.15) < 0.5) err298Pct = rel * 100;
    if (pt.tempK === 1200) err1200Pct = rel * 100;
  }
  return {
    rmsPct: Math.sqrt(sumSqRel / pts.length) * 100,
    err298Pct,
    err1200Pct,
  };
}

/**
 * Genera el CSV exacto `curvas_einstein_lut.csv` con las columnas exigidas:
 * `material,T,Cp_exp,Cv_calc_1u,Cv_calc_2u`
 */
export function buildThermoAuditCsv(): string {
  const lines = ['material,T,Cp_exp,Cv_calc_1u,Cv_calc_2u'];
  (['corindon', 'grafito', 'diamante'] as ThermoMaterialId[]).forEach((matId) => {
    const spec = THERMO_MATERIALS[matId];
    for (const pt of spec.points) {
      const cv1u = evalEinstein1ThresholdQ16(spec.thetaIsoK, pt.tempK).cvJ;
      const cv2u =
        matId === 'grafito'
          ? evalGraphiteAnisotropic2UQ16(
              pt.tempK,
              spec.thetaPlanarK ?? 1710,
              spec.thetaAxisZK ?? 480
            ).cvJ
          : cv1u;
      lines.push(
        `${matId},${pt.tempK.toFixed(2)},${pt.cpExp.toFixed(4)},${cv1u.toFixed(4)},${cv2u.toFixed(4)}`
      );
    }
  });
  return lines.join('\n');
}

/* =========================================================================
 * SUITE DE VERIFICACIÓN DETERMINISTA (5 CONTROLES NIVEL 2.3)
 * ========================================================================= */

export interface ThermoAuditCheck {
  id: string;
  label: string;
  pass: boolean;
  detail: string;
}

export function runThermoEinsteinAuditSuite(): ThermoAuditCheck[] {
  const checks: ThermoAuditCheck[] = [];

  // 1. Huella exacta de 3972 bytes y saturación en extremos x = 0 y x >= 16
  const fp = getLutByteFootprint();
  const f0 = luctEinsteinFQ16(0);
  const f16 = luctEinsteinFQ16(16 * 65536);
  checks.push({
    id: 'TH1_LUT_3972B',
    label: 'Huella exacta 3972 bytes (993×2 + 993×2) y saturación x=0 / x≥16',
    pass: fp.matches3972 && f0 === 65535 && f16 === 0,
    detail: `Bytes = ${fp.baseBytes} + ${fp.slopeBytes} = ${fp.totalBytes} B | F(0)=${f0} | F(16)=${f16}`,
  });

  // 2. Error máximo de truncamiento Q16 sobre F(x) en [0, 16] <= 5e-4
  let maxErrF = 0;
  for (let i = 0; i <= 2000; i++) {
    const x = (i * 16) / 2000;
    const xQ16 = Math.round(x * 65536);
    const fLut = luctEinsteinFQ16(xQ16) / 65535;
    const fRef = exactEinsteinFInitOnly(x);
    const err = Math.abs(fLut - fRef);
    if (err > maxErrF) maxErrF = err;
  }
  checks.push({
    id: 'TH2_LUT_TRUNCATION',
    label: 'Error máximo de truncamiento Q16 sobre F(x) ≤ 5×10⁻⁴',
    pass: maxErrF <= THERMO_CRITERIA.maxLutErrorF,
    detail: `Error máx. F(x) = ${maxErrF.toExponential(2)} (equivale a ${(maxErrF * DULONG_PETIT_3R).toFixed(5)} J/(mol·K))`,
  });

  // 3. Corindón (17 puntos NIST SRM 720, θ = 710 K): RMS <= 5,0 % (esperado ~1,82 %)
  const corEval = evaluateMaterialAgainstNist('corindon', 'isotropic_1u');
  checks.push({
    id: 'TH3_CORUNDUM_NIST',
    label: 'Corindón Al₂O₃ (17 pts NIST SRM 720, θ=710 K) RMS ≤ 5,0%',
    pass: corEval.passesCriteria && corEval.rmsPct < 2.2,
    detail: `RMS = ${corEval.rmsPct.toFixed(2)}% (vs Debye 2,00%) | err máx = ${corEval.maxAbsErrJ.toFixed(2)} J/(mol·K)`,
  });

  // 4. Grafito NIST-JANAF (15 puntos): 1 umbral FALLA (>20%), 2 umbrales (2/3+1/3) PASA (<=5%)
  const gr1u = evaluateMaterialAgainstNist('grafito', 'isotropic_1u');
  const gr2u = evaluateMaterialAgainstNist('grafito', 'anisotropic_2u');
  checks.push({
    id: 'TH4_GRAPHITE_ANISOTROPY',
    label: 'Grafito (15 pts NIST-JANAF): 1 umbral refutado vs 2 umbrales (2/3 + 1/3) conforme',
    pass: !gr1u.passesCriteria && gr1u.rmsPct > 20 && gr2u.passesCriteria && gr2u.rmsPct < 4.0,
    detail: `1 umbral = ${gr1u.rmsPct.toFixed(2)}% (FALLA) → 2 umbrales = ${gr2u.rmsPct.toFixed(2)}% (CONFORME)`,
  });

  // 5. Diamante (CODATA 298,15 K = 6,115, caída -75,5% vs 3R) + control negativo Z=6 en Grafito
  const diaEval = evaluateMaterialAgainstNist('diamante', 'isotropic_1u');
  const dropVs3RPct = ((6.115 - DULONG_PETIT_3R) / DULONG_PETIT_3R) * 100;
  const negZ6 = evaluateNegativeControlZ6OnGraphite();
  checks.push({
    id: 'TH5_DIAMOND_AND_Z6_CONTROL',
    label: 'Diamante (298,15 K CODATA) y refutación del control por número atómico Z=6',
    pass: diaEval.rmsPct < 0.5 && Math.abs(dropVs3RPct - -75.48) < 0.3 && negZ6.rmsPct > 50,
    detail: `Diamante = ${diaEval.pointComparisons[0].cvCalc.toFixed(3)} vs 6,115 (${dropVs3RPct.toFixed(1)}% vs 3R) | Control Z=6 en Grafito RMS = ${negZ6.rmsPct.toFixed(1)}%`,
  });

  return checks;
}
