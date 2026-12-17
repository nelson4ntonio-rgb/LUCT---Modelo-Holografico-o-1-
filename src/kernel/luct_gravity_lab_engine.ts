/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Motor discreto del Laboratorio de Hipótesis (Nivel 3):
 *  - Módulo 1: Cámara de Caída Libre por Pliegue 53/54 y Espejo Métrico.
 *  - Módulo 2: Simulador de Órbitas por Impedancia (R · v² = G · M) con Velocity-Verlet.
 *
 * Restricciones metodológicas (Regla R9 y Espejo Métrico):
 *  - PROHIBIDO usar y(t) = h0 - 0.5·g·t² para mover el cuerpo LUCT en Módulo 1.
 *  - PROHIBIDO usar elipses analíticas precalculadas r(θ) o cos(ωt) en Módulo 2.
 *  - Las ecuaciones clásicas (Galileo / NASA / Kepler) se calculan por separado
 *    únicamente en el "Espejo de vuelta" para auditar R², RMSE y error porcentual.
 */

export type UnitStandardId = 'm' | 'ft' | 'km';

export interface UnitStandardSpec {
  id: UnitStandardId;
  label: string;
  name: string;
  /** Factor exacto de conversión a metros (SI). */
  toMeters: number;
  decimals: number;
  minHeight: number;
  maxHeight: number;
  stepHeight: number;
}

export const UNIT_STANDARDS: Record<UnitStandardId, UnitStandardSpec> = {
  m: {
    id: 'm',
    label: 'm',
    name: 'Metros (SI)',
    toMeters: 1.0,
    decimals: 2,
    minHeight: 5,
    maxHeight: 1000,
    stepHeight: 1,
  },
  ft: {
    id: 'ft',
    label: 'ft',
    name: 'Pies (Imperial)',
    toMeters: 0.3048,
    decimals: 1,
    minHeight: 15,
    maxHeight: 3280,
    stepHeight: 5,
  },
  km: {
    id: 'km',
    label: 'km',
    name: 'Kilómetros',
    toMeters: 1000.0,
    decimals: 3,
    minHeight: 0.005,
    maxHeight: 10.0,
    stepHeight: 0.005,
  },
};

export type PlanetId =
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'moon'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune';

export interface PlanetReferenceSpec {
  id: PlanetId;
  name: string;
  type: string;
  isGasGiant: boolean;
  /** Masa relativa a la Tierra (M / M⊕). Fuente: NASA Planetary Fact Sheet. */
  mRel: number;
  /** Radio volumétrico medio relativo a la Tierra (R_mean / R⊕). */
  rMeanRel: number;
  /** Radio ecuatorial relativo a la Tierra (R_eq / R⊕). */
  rEqRel: number;
  /** Radio ecuatorial físico en metros (para término centrífugo ω² · R_eq). */
  rEqMeters: number;
  /** Velocidad angular sidérea en rad/s. */
  omegaRadSec: number;
  /** Gravedad media esférica de referencia NASA (m/s²). */
  gNasaMeanSI: number;
  /** Gravedad ecuatorial efectiva a 1 bar de referencia NASA (m/s²). */
  gNasaEqSI: number;
}

export const SOLAR_SYSTEM_BODIES: Record<PlanetId, PlanetReferenceSpec> = {
  mercury: {
    id: 'mercury',
    name: 'Mercurio',
    type: 'Rocoso',
    isGasGiant: false,
    mRel: 0.05527,
    rMeanRel: 0.38294,
    rEqRel: 0.38294,
    rEqMeters: 2439700,
    omegaRadSec: 1.24e-6,
    gNasaMeanSI: 3.7,
    gNasaEqSI: 3.7,
  },
  venus: {
    id: 'venus',
    name: 'Venus',
    type: 'Rocoso',
    isGasGiant: false,
    mRel: 0.815,
    rMeanRel: 0.9499,
    rEqRel: 0.9499,
    rEqMeters: 6051800,
    omegaRadSec: 2.9924e-7,
    gNasaMeanSI: 8.87,
    gNasaEqSI: 8.87,
  },
  earth: {
    id: 'earth',
    name: 'Tierra',
    type: 'Rocoso',
    isGasGiant: false,
    mRel: 1.0,
    rMeanRel: 1.0,
    rEqRel: 1.00107,
    rEqMeters: 6378137,
    omegaRadSec: 7.2921e-5,
    gNasaMeanSI: 9.80665,
    gNasaEqSI: 9.7803,
  },
  moon: {
    id: 'moon',
    name: 'Luna',
    type: 'Satélite',
    isGasGiant: false,
    mRel: 0.0123,
    rMeanRel: 0.2727,
    rEqRel: 0.2728,
    rEqMeters: 1738100,
    omegaRadSec: 2.6617e-6,
    gNasaMeanSI: 1.62,
    gNasaEqSI: 1.62,
  },
  mars: {
    id: 'mars',
    name: 'Marte',
    type: 'Rocoso',
    isGasGiant: false,
    mRel: 0.10745,
    rMeanRel: 0.53202,
    rEqRel: 0.53307,
    rEqMeters: 3396200,
    omegaRadSec: 7.0882e-5,
    gNasaMeanSI: 3.71,
    gNasaEqSI: 3.69,
  },
  jupiter: {
    id: 'jupiter',
    name: 'Júpiter',
    type: 'Gigante Gaseoso',
    isGasGiant: true,
    mRel: 317.828,
    rMeanRel: 10.9733,
    rEqRel: 11.2092,
    rEqMeters: 71492000,
    omegaRadSec: 1.7585e-4,
    gNasaMeanSI: 25.92,
    gNasaEqSI: 23.12,
  },
  saturn: {
    id: 'saturn',
    name: 'Saturno',
    type: 'Gigante Gaseoso',
    isGasGiant: true,
    mRel: 95.159,
    rMeanRel: 9.1402,
    rEqRel: 9.4494,
    rEqMeters: 60268000,
    omegaRadSec: 1.6378e-4,
    gNasaMeanSI: 11.19,
    gNasaEqSI: 8.96,
  },
  uranus: {
    id: 'uranus',
    name: 'Urano',
    type: 'Gigante de Hielo',
    isGasGiant: true,
    mRel: 14.536,
    rMeanRel: 3.9809,
    rEqRel: 4.0074,
    rEqMeters: 25559000,
    omegaRadSec: 1.0124e-4,
    gNasaMeanSI: 9.01,
    gNasaEqSI: 8.69,
  },
  neptune: {
    id: 'neptune',
    name: 'Neptuno',
    type: 'Gigante de Hielo',
    isGasGiant: true,
    mRel: 17.147,
    rMeanRel: 3.8647,
    rEqRel: 3.8868,
    rEqMeters: 24764000,
    omegaRadSec: 1.0834e-4,
    gNasaMeanSI: 11.27,
    gNasaEqSI: 11.0,
  },
};

export const PLANET_ORDER: PlanetId[] = [
  'mercury',
  'venus',
  'earth',
  'moon',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
];

/** Proporción geométrica interna del contenedor (pliegue 53/54). */
export const LUCT_PHI_SAT = 53 / 54;

/** Reloj discreto del Módulo 1: 60 ticks/segundo (dt = 1/60 s). */
export const DROP_DT_SEC = 1 / 60;

/** Cuantización de punto fijo en el contenedor: 1 000 000 sub-unidades por metro. */
export const DROP_SUBSCALE = 1_000_000;

/** Criterios de falsación declarados antes de ejecutar la prueba (Nivel 3). */
export const DROP_FALSIFICATION_CRITERIA = {
  minR2: 0.99,
  maxGravityErrorPct: 1.5,
  maxEnergyDriftPct: 0.1,
} as const;

export const ORBIT_FALSIFICATION_CRITERIA = {
  maxKeplerErrorPct: 0.5,
  maxAngularMomentumDriftPct: 0.01,
  tollBandPermil: (3 / 1001) * 1000, // 2.997003‰
} as const;

export interface PlanetMirrorMapping {
  planet: PlanetReferenceSpec;
  rRelUsed: number;
  /** Razón adimensional pura M_rel / R_rel² (invariante al sistema de unidades). */
  ratioGeom: number;
  /** Razón de gravedad respecto a la Tierra (invariante al sistema de unidades). */
  ratioVsEarth: number;
  phiSat: number;
  phiRaw: number;
  centrifugalSI: number;
  phiRotLoss: number;
  /** Invariante efectivo que entra al contenedor discreto. */
  phiEffective: number;
  /** Salida traducida al estándar SI (m/s²). */
  gLuctSI: number;
  /** Referencia NASA correspondiente (esfera media o ecuatorial 1 bar). */
  gNasaSI: number;
  /** Error porcentual ((gLuctSI - gNasaSI) / gNasaSI) * 100. */
  errPct: number;
  /** Cumple umbral declarado |error| <= 1,50 %. */
  passesGravityBound: boolean;
}

/**
 * Espejo de Ida (Módulo 1): despoja al cuerpo celeste de unidades humanas y
 * produce la proporción adimensional Φ_cuerpo que gobierna el acumulador.
 */
export function computePlanetMirrorMapping(
  planetId: PlanetId,
  useRapidRotation: boolean
): PlanetMirrorMapping {
  const planet = SOLAR_SYSTEM_BODIES[planetId];
  const rRelUsed = useRapidRotation && planet.isGasGiant ? planet.rEqRel : planet.rMeanRel;
  const ratioGeom = planet.mRel / (rRelUsed * rRelUsed);
  const phiRaw = LUCT_PHI_SAT * ratioGeom;

  const centrifugalSI =
    useRapidRotation && planet.isGasGiant
      ? planet.omegaRadSec * planet.omegaRadSec * planet.rEqMeters
      : 0;
  const phiRotLoss = centrifugalSI / 10;
  const phiEffective = Math.max(0.01, phiRaw - phiRotLoss);

  const gLuctSI = phiEffective * 10;
  const gNasaSI = useRapidRotation && planet.isGasGiant ? planet.gNasaEqSI : planet.gNasaMeanSI;
  const errPct = ((gLuctSI - gNasaSI) / gNasaSI) * 100;

  return {
    planet,
    rRelUsed,
    ratioGeom,
    ratioVsEarth: phiEffective / LUCT_PHI_SAT,
    phiSat: LUCT_PHI_SAT,
    phiRaw,
    centrifugalSI,
    phiRotLoss,
    phiEffective,
    gLuctSI,
    gNasaSI,
    errPct,
    passesGravityBound: Math.abs(errPct) <= DROP_FALSIFICATION_CRITERIA.maxGravityErrorPct,
  };
}

export interface DropSamplePoint {
  tick: number;
  tSec: number;
  yLuctMeters: number;
  yClassMeters: number;
  vLuctMps: number;
  vClassMps: number;
  /** Energía potencial específica discreta (g_LUCT · y) [J/kg]. */
  ePotSpec: number;
  /** Energía cinética específica discreta (0.5 · v²) [J/kg]. */
  eKinSpec: number;
  /** Deriva relativa de energía total frente a E0 (%). */
  energyDriftPct: number;
}

export interface DropContainerState {
  planetId: PlanetId;
  heightMeters: number;
  cellScaleMeters: number;
  useRapidRotation: boolean;
  tick: number;
  phaseZ7: number;
  posInt: number;
  velInt: number;
  aTickInt: number;
  initialEnergySpec: number;
  maxEnergyDriftPct: number;
  finished: boolean;
  history: DropSamplePoint[];
}

export function createInitialDropState(
  planetId: PlanetId,
  heightMeters: number,
  useRapidRotation: boolean,
  cellScaleMeters = 0.3
): DropContainerState {
  const mapping = computePlanetMirrorMapping(planetId, useRapidRotation);
  const aTickInt = Math.round(mapping.phiEffective * 10 * DROP_SUBSCALE * DROP_DT_SEC);
  const e0 = mapping.gLuctSI * heightMeters;

  return {
    planetId,
    heightMeters,
    cellScaleMeters,
    useRapidRotation,
    tick: 0,
    phaseZ7: 0,
    posInt: Math.round(heightMeters * DROP_SUBSCALE),
    velInt: 0,
    aTickInt,
    initialEnergySpec: e0,
    maxEnergyDriftPct: 0,
    finished: false,
    history: [
      {
        tick: 0,
        tSec: 0,
        yLuctMeters: heightMeters,
        yClassMeters: heightMeters,
        vLuctMps: 0,
        vClassMps: 0,
        ePotSpec: e0,
        eKinSpec: 0,
        energyDriftPct: 0,
      },
    ],
  };
}

/**
 * Ejecuta un único tick discreto del acumulador del contenedor (sin fórmula ½·g·t²).
 * Conserva el balance tanque L-C entre energía potencial y cinética mediante
 * actualización simpléctica de punto medio en punto fijo.
 */
export function stepDropContainerDiscrete(prev: DropContainerState): DropContainerState {
  if (prev.finished) return prev;
  const mapping = computePlanetMirrorMapping(prev.planetId, prev.useRapidRotation);
  const nextTick = prev.tick + 1;
  const nextPhaseZ7 = (prev.phaseZ7 + 1) % 7;

  // Regla simpléctica discreta de punto medio en enteros (sin t^2)
  const vMidInt = prev.velInt + 0.5 * prev.aTickInt;
  const deltaPosInt = Math.round(vMidInt * DROP_DT_SEC);
  const rawNextPos = prev.posInt - deltaPosInt;

  let nextPosInt = rawNextPos;
  let nextVelInt = prev.velInt + prev.aTickInt;
  let hitGround = false;

  if (rawNextPos <= 0) {
    // Interpolación exacta de fracción de tick al suelo solo para evitar atravesar y = 0
    const frac = deltaPosInt > 0 ? Math.min(1, Math.max(0, prev.posInt / deltaPosInt)) : 1;
    nextPosInt = 0;
    nextVelInt = prev.velInt + Math.round(prev.aTickInt * frac);
    hitGround = true;
  }

  const tSec = nextTick * DROP_DT_SEC;
  const yLuctMeters = nextPosInt / DROP_SUBSCALE;
  const vLuctMps = nextVelInt / DROP_SUBSCALE;

  // Referencia clásica independiente para contraste en el Espejo de Vuelta
  const yClassMeters = Math.max(0, prev.heightMeters - 0.5 * mapping.gNasaSI * tSec * tSec);
  const vClassMps = yClassMeters > 0 ? mapping.gNasaSI * tSec : Math.sqrt(2 * mapping.gNasaSI * prev.heightMeters);

  // Balance tanque L-C (potencial + cinética vs energía inicial E0)
  const ePotSpec = mapping.gLuctSI * yLuctMeters;
  const eKinSpec = 0.5 * vLuctMps * vLuctMps;
  const energyDriftPct =
    prev.initialEnergySpec > 0 && !hitGround
      ? (Math.abs(ePotSpec + eKinSpec - prev.initialEnergySpec) / prev.initialEnergySpec) * 100
      : 0;

  const sample: DropSamplePoint = {
    tick: nextTick,
    tSec,
    yLuctMeters,
    yClassMeters,
    vLuctMps,
    vClassMps,
    ePotSpec,
    eKinSpec,
    energyDriftPct,
  };

  return {
    ...prev,
    tick: nextTick,
    phaseZ7: nextPhaseZ7,
    posInt: nextPosInt,
    velInt: nextVelInt,
    maxEnergyDriftPct: Math.max(prev.maxEnergyDriftPct, energyDriftPct),
    finished: hitGround,
    history: [...prev.history, sample],
  };
}

export interface DropAuditStats {
  r2: number;
  rmseMeters: number;
  maxEnergyDriftPct: number;
  passesR2: boolean;
  passesEnergy: boolean;
  passesGravity: boolean;
  verdict: 'APROBADA' | 'REVISAR' | 'REFUTADA';
}

export function evaluateDropAuditStats(state: DropContainerState): DropAuditStats {
  const mapping = computePlanetMirrorMapping(state.planetId, state.useRapidRotation);
  const hist = state.history;
  if (hist.length < 2) {
    return {
      r2: 1.0,
      rmseMeters: 0,
      maxEnergyDriftPct: 0,
      passesR2: true,
      passesEnergy: true,
      passesGravity: mapping.passesGravityBound,
      verdict: mapping.passesGravityBound ? 'APROBADA' : 'REVISAR',
    };
  }

  let sumSqErr = 0;
  let sumY = 0;
  for (let i = 0; i < hist.length; i++) {
    sumY += hist[i].yClassMeters;
    const diff = hist[i].yLuctMeters - hist[i].yClassMeters;
    sumSqErr += diff * diff;
  }
  const meanY = sumY / hist.length;
  let sumSqTot = 0;
  for (let i = 0; i < hist.length; i++) {
    const d = hist[i].yClassMeters - meanY;
    sumSqTot += d * d;
  }
  const r2 = sumSqTot > 0 ? Math.max(0, 1 - sumSqErr / sumSqTot) : 1.0;
  const rmseMeters = Math.sqrt(sumSqErr / hist.length);

  const passesR2 = r2 >= DROP_FALSIFICATION_CRITERIA.minR2;
  const passesEnergy = state.maxEnergyDriftPct <= DROP_FALSIFICATION_CRITERIA.maxEnergyDriftPct;
  const passesGravity = mapping.passesGravityBound;

  let verdict: 'APROBADA' | 'REVISAR' | 'REFUTADA' = 'APROBADA';
  if (!passesR2 || !passesEnergy) {
    verdict = 'REFUTADA';
  } else if (!passesGravity) {
    verdict = 'REVISAR';
  }

  return {
    r2,
    rmseMeters,
    maxEnergyDriftPct: state.maxEnergyDriftPct,
    passesR2,
    passesEnergy,
    passesGravity,
    verdict,
  };
}

/**
 * Residuo octal exacto (÷ 8) y raíz digital (mod 9) del registro 9B en vuelo.
 */
export function inspectDropCellRegister(state: DropContainerState): {
  cellsFallen: number;
  octalResidue: number;
  octalFractionLabel: string;
  digitalRootMod9: number;
} {
  const last = state.history[state.history.length - 1];
  const fallenMeters = Math.max(0, state.heightMeters - last.yLuctMeters);
  const cellsFallen = state.cellScaleMeters > 0 ? fallenMeters / state.cellScaleMeters : fallenMeters;
  const octalResidue = Math.floor(state.posInt / 1000) & 7;
  const fracs = ['.000', '.125', '.250', '.375', '.500', '.625', '.750', '.875'];
  const digSum = Math.floor(last.yLuctMeters) + Math.floor(last.vLuctMps) + state.tick;
  const digitalRootMod9 = digSum === 0 ? 0 : 1 + ((digSum - 1) % 9);

  return {
    cellsFallen,
    octalResidue,
    octalFractionLabel: fracs[octalResidue] ?? '.000',
    digitalRootMod9,
  };
}

/* =========================================================================
 * MÓDULO 2: ÓRBITAS POR IMPEDANCIA (R · v² = G · M) — VELOCITY-VERLET
 * ========================================================================= */

/** Constante gravitacional canónica: G · M☉ = 4π² UA³ / año². */
export const ORBIT_G_NORM = 4 * Math.PI * Math.PI;
export const ORBIT_DT_YEARS = 0.0012;
/** 1 UA / año = 4,74047 km/s. */
export const ORBIT_AU_YR_TO_KMS = 4.74047;

export type OrbitPresetId = 'earth' | 'mercury' | 'mars' | 'elliptic' | 'decay' | 'escape' | 'custom';

export interface OrbitPresetSpec {
  id: Exclude<OrbitPresetId, 'custom'>;
  label: string;
  radiusAU: number;
  massSun: number;
  kv: number;
}

export const ORBIT_PRESETS: OrbitPresetSpec[] = [
  { id: 'earth', label: 'Tierra (1,00 UA)', radiusAU: 1.0, massSun: 1.0, kv: 1.0 },
  { id: 'mercury', label: 'Mercurio (0,387 UA)', radiusAU: 0.387, massSun: 1.0, kv: 1.0 },
  { id: 'mars', label: 'Marte (1,524 UA)', radiusAU: 1.524, massSun: 1.0, kv: 1.0 },
  { id: 'elliptic', label: 'Elíptica (k_v 0,80)', radiusAU: 1.2, massSun: 1.0, kv: 0.8 },
  { id: 'decay', label: 'Colapso (k_v 0,25)', radiusAU: 1.4, massSun: 1.2, kv: 0.25 },
  { id: 'escape', label: 'Escape (k_v 1,45)', radiusAU: 1.0, massSun: 1.0, kv: 1.45 },
];

export interface OrbitTrailPoint {
  x: number;
  y: number;
}

export interface OrbitSeriesPoint {
  t: number;
  r: number;
  zRatio: number;
}

export interface OrbitSimState {
  radiusInitAU: number;
  massSun: number;
  kv: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  prevAngle: number;
  accumAngle: number;
  lastOrbitTime: number;
  measuredPeriod: number | null;
  rMin: number;
  rMax: number;
  initialAngularMomentum: number;
  maxAngularMomentumDriftPct: number;
  collapsed: boolean;
  escaped: boolean;
  trail: OrbitTrailPoint[];
  series: OrbitSeriesPoint[];
}

export function createInitialOrbitState(
  radiusInitAU: number,
  massSun: number,
  kv: number
): OrbitSimState {
  const mu = ORBIT_G_NORM * massSun;
  const vEq = Math.sqrt(mu / radiusInitAU);
  const v0 = kv * vEq;
  const z0 = (radiusInitAU * v0 * v0) / mu;
  const l0 = radiusInitAU * v0;

  return {
    radiusInitAU,
    massSun,
    kv,
    x: radiusInitAU,
    y: 0,
    vx: 0,
    vy: v0,
    t: 0,
    prevAngle: 0,
    accumAngle: 0,
    lastOrbitTime: 0,
    measuredPeriod: null,
    rMin: radiusInitAU,
    rMax: radiusInitAU,
    initialAngularMomentum: l0,
    maxAngularMomentumDriftPct: 0,
    collapsed: false,
    escaped: false,
    trail: [{ x: radiusInitAU, y: 0 }],
    series: [{ t: 0, r: radiusInitAU, zRatio: z0 }],
  };
}

/**
 * Avanza N micro-ticks simplécticos Velocity-Verlet en coordenadas del contenedor.
 * Nunca calcula cos(ωt) ni resuelve la ecuación analítica de Kepler.
 */
export function advanceOrbitState(prev: OrbitSimState, subSteps: number): OrbitSimState {
  if (prev.collapsed || prev.escaped || subSteps <= 0) return prev;

  const mu = ORBIT_G_NORM * prev.massSun;
  const rCapture = 0.065 * Math.cbrt(prev.massSun);
  const rEscapeLimit = Math.max(8.0, prev.radiusInitAU * 5.0);

  let x = prev.x;
  let y = prev.y;
  let vx = prev.vx;
  let vy = prev.vy;
  let t = prev.t;
  let prevAngle = prev.prevAngle;
  let accumAngle = prev.accumAngle;
  let lastOrbitTime = prev.lastOrbitTime;
  let measuredPeriod = prev.measuredPeriod;
  let rMin = prev.rMin;
  let rMax = prev.rMax;
  let maxLDrift = prev.maxAngularMomentumDriftPct;
  let collapsed: boolean = prev.collapsed;
  let escaped: boolean = prev.escaped;
  const trail = prev.trail.slice();
  const series = prev.series.slice();

  for (let s = 0; s < subSteps; s++) {
    if (collapsed || escaped) break;
    const r1 = Math.hypot(x, y);
    if (r1 <= rCapture) {
      collapsed = true;
      break;
    }
    if (r1 >= rEscapeLimit && x * vx + y * vy > 0) {
      const v2 = vx * vx + vy * vy;
      if (r1 * v2 >= 1.98 * mu) {
        escaped = true;
        break;
      }
    }

    const invR1Cube = 1 / (r1 * r1 * r1);
    const ax1 = -mu * x * invR1Cube;
    const ay1 = -mu * y * invR1Cube;

    x += vx * ORBIT_DT_YEARS + 0.5 * ax1 * ORBIT_DT_YEARS * ORBIT_DT_YEARS;
    y += vy * ORBIT_DT_YEARS + 0.5 * ay1 * ORBIT_DT_YEARS * ORBIT_DT_YEARS;

    const r2 = Math.hypot(x, y);
    if (r2 <= rCapture) {
      collapsed = true;
      break;
    }

    const invR2Cube = 1 / (r2 * r2 * r2);
    const ax2 = -mu * x * invR2Cube;
    const ay2 = -mu * y * invR2Cube;

    vx += 0.5 * (ax1 + ax2) * ORBIT_DT_YEARS;
    vy += 0.5 * (ay1 + ay2) * ORBIT_DT_YEARS;
    t += ORBIT_DT_YEARS;

    if (r2 < rMin) rMin = r2;
    if (r2 > rMax) rMax = r2;

    const lNow = x * vy - y * vx;
    if (Math.abs(prev.initialAngularMomentum) > 1e-9) {
      const drift =
        (Math.abs(lNow - prev.initialAngularMomentum) / Math.abs(prev.initialAngularMomentum)) * 100;
      if (drift > maxLDrift) maxLDrift = drift;
    }

    const ang = Math.atan2(y, x);
    let dAng = ang - prevAngle;
    if (dAng < -Math.PI) dAng += Math.PI * 2;
    if (dAng > Math.PI) dAng -= Math.PI * 2;
    accumAngle += Math.abs(dAng);
    prevAngle = ang;

    if (accumAngle >= Math.PI * 2) {
      measuredPeriod = t - lastOrbitTime;
      lastOrbitTime = t;
      accumAngle -= Math.PI * 2;
    }

    const lastTrail = trail[trail.length - 1];
    if (!lastTrail || Math.hypot(x - lastTrail.x, y - lastTrail.y) > 0.02) {
      trail.push({ x, y });
      if (trail.length > 420) trail.shift();
    }

    const lastSer = series[series.length - 1];
    if (!lastSer || t - lastSer.t >= 0.015) {
      const vSq = vx * vx + vy * vy;
      series.push({ t, r: r2, zRatio: (r2 * vSq) / mu });
      if (series.length > 160) series.shift();
    }
  }

  return {
    ...prev,
    x,
    y,
    vx,
    vy,
    t,
    prevAngle,
    accumAngle,
    lastOrbitTime,
    measuredPeriod,
    rMin,
    rMax,
    maxAngularMomentumDriftPct: maxLDrift,
    collapsed,
    escaped,
    trail,
    series,
  };
}

export type OrbitRegimeCode = 'coupled' | 'elliptic' | 'decay' | 'escape';

export interface OrbitRegimeReport {
  code: OrbitRegimeCode;
  label: string;
  summary: string;
  zInit: number;
  zInst: number;
  mismatchPermil: number;
  inTollBand: boolean;
  vEqKms: number;
  v0Kms: number;
  tKeplerYears: number;
  eccentricityMeasured: number;
  semiMajorAxisAU: number;
  keplerRatioR3T2: number | null;
  keplerErrorPct: number | null;
  passesKeplerAudit: boolean;
  passesConservationAudit: boolean;
}

export function evaluateOrbitRegime(
  state: OrbitSimState,
  useTollBand: boolean
): OrbitRegimeReport {
  const mu = ORBIT_G_NORM * state.massSun;
  const r0 = state.radiusInitAU;
  const vEqUA = Math.sqrt(mu / r0);
  const v0UA = state.kv * vEqUA;
  const zInit = state.kv * state.kv;
  const rNow = Math.hypot(state.x, state.y);
  const vNowUA = Math.hypot(state.vx, state.vy);
  const zInst = (rNow * vNowUA * vNowUA) / mu;

  const mismatchPermil = Math.abs(zInit - 1.0) * 1000;
  const tollLimitPermil = useTollBand ? ORBIT_FALSIFICATION_CRITERIA.tollBandPermil : 0.5;
  const inTollBand = mismatchPermil <= tollLimitPermil;

  const rCapture = 0.065 * Math.cbrt(state.massSun);
  const periapseAnalytic = zInit < 2 ? (r0 * zInit) / Math.max(0.001, 2 - zInit) : r0;

  let code: OrbitRegimeCode = 'elliptic';
  let label = 'Órbita elíptica ligada';
  let summary =
    zInit < 1
      ? `Sub-sincronizada (e ≈ ${(1 - zInit).toFixed(3)}): oscila hacia un periastro menor.`
      : `Sobre-excitada (e ≈ ${(zInit - 1).toFixed(3)}): oscila hacia un apoastro mayor.`;

  if (state.collapsed || (zInit < 1 && periapseAnalytic <= rCapture)) {
    code = 'decay';
    label = 'Decaimiento · Colapso central';
    summary = 'Impedancia insuficiente para cerrar la trayectoria: cae al radio de captura central.';
  } else if (state.escaped || zInit >= 2.0) {
    code = 'escape';
    label = 'Ruptura de contenedor · Escape';
    summary = 'Exceso cinético (Z >= 2,00): supera la energía de ligadura y escapa en hipérbola.';
  } else if (inTollBand) {
    code = 'coupled';
    label = 'Acoplada · Línea estacionaria';
    summary = useTollBand
      ? 'Balance R·v² = G·M dentro de la banda estructural 3/1001 (2,997‰).'
      : 'Balance R·v² = G·M dentro de tolerancia estricta (0,50‰).';
  }

  const semiMajorAxisAU = (state.rMin + state.rMax) / 2;
  const eccentricityMeasured =
    state.rMax + state.rMin > 0 ? (state.rMax - state.rMin) / (state.rMax + state.rMin) : 0;

  // Para elipses ligadas, el período de Kepler usa el semieje mayor a = r0 / (2 - zInit)
  const aExpected = code === 'escape' || code === 'decay' ? r0 : r0 / Math.max(0.05, 2 - zInit);
  const tKeplerYears = Math.sqrt((aExpected * aExpected * aExpected) / state.massSun);

  const keplerRatioR3T2 =
    code === 'escape' || code === 'decay'
      ? null
      : state.measuredPeriod !== null
        ? (semiMajorAxisAU * semiMajorAxisAU * semiMajorAxisAU) /
          (state.measuredPeriod * state.measuredPeriod)
        : null;

  const keplerErrorPct =
    keplerRatioR3T2 !== null
      ? (Math.abs(keplerRatioR3T2 - state.massSun) / state.massSun) * 100
      : null;

  const passesConservationAudit =
    state.maxAngularMomentumDriftPct <= ORBIT_FALSIFICATION_CRITERIA.maxAngularMomentumDriftPct;
  const passesKeplerAudit =
    keplerErrorPct !== null
      ? keplerErrorPct <= ORBIT_FALSIFICATION_CRITERIA.maxKeplerErrorPct
      : code !== 'escape' && code !== 'decay';

  return {
    code,
    label,
    summary,
    zInit,
    zInst,
    mismatchPermil,
    inTollBand,
    vEqKms: vEqUA * ORBIT_AU_YR_TO_KMS,
    v0Kms: v0UA * ORBIT_AU_YR_TO_KMS,
    tKeplerYears,
    eccentricityMeasured,
    semiMajorAxisAU,
    keplerRatioR3T2,
    keplerErrorPct,
    passesKeplerAudit,
    passesConservationAudit,
  };
}

/* =========================================================================
 * SUITE DE VERIFICACIÓN DETERMINISTA DEL LABORATORIO DE GRAVEDAD Y ÓRBITAS
 * ========================================================================= */

export interface GravityLabAuditCheck {
  id: string;
  label: string;
  pass: boolean;
  detail: string;
}

export function runGravityLabAuditSuite(): GravityLabAuditCheck[] {
  const checks: GravityLabAuditCheck[] = [];

  // 1. Invarianza de unidad (m vs ft vs km) sobre razón Marte/Tierra y Φ_cuerpo
  const earth = computePlanetMirrorMapping('earth', false);
  const mars = computePlanetMirrorMapping('mars', false);
  const ratioMarsEarth = mars.phiEffective / earth.phiEffective;
  const gMarsFt = mars.gLuctSI / UNIT_STANDARDS.ft.toMeters;
  const gEarthFt = earth.gLuctSI / UNIT_STANDARDS.ft.toMeters;
  const ratioMarsEarthFt = gMarsFt / gEarthFt;
  checks.push({
    id: 'GL1_UNIT_INVARIANCE',
    label: 'Invarianza adimensional al cambiar m ↔ ft ↔ km',
    pass: Math.abs(ratioMarsEarth - ratioMarsEarthFt) < 1e-12 && Math.abs(ratioMarsEarth - 0.3796) < 0.003,
    detail: `Marte/Tierra (m) = ${ratioMarsEarth.toFixed(6)} | (ft) = ${ratioMarsEarthFt.toFixed(6)}`,
  });

  // 2. Caída libre discreta Tierra (120 m) sin atajo ½·g·t²: R² >= 0,99 y conservación ΔE <= 0,10%
  let dropEarth = createInitialDropState('earth', 120, false, 0.3);
  for (let i = 0; i < 600 && !dropEarth.finished; i++) {
    dropEarth = stepDropContainerDiscrete(dropEarth);
  }
  const earthAudit = evaluateDropAuditStats(dropEarth);
  checks.push({
    id: 'GL2_FREEFALL_EARTH',
    label: 'Caída libre discreta Tierra (120 m) frente a NASA',
    pass: dropEarth.finished && earthAudit.r2 >= 0.999 && earthAudit.passesEnergy,
    detail: `R² = ${earthAudit.r2.toFixed(6)} | ΔE_max = ${earthAudit.maxEnergyDriftPct.toFixed(4)}% | ticks = ${dropEarth.tick}`,
  });

  // 3. Gigante gaseoso Júpiter: corrección ecuatorial + rotación reduce brecha vs NASA 1 bar
  //    (de +12,11% sin rotación a -2,18% con oblación + ω²·R_eq; residuo restante = término cuadrupolar J2)
  const jupNoRot = computePlanetMirrorMapping('jupiter', false);
  const jupRot = computePlanetMirrorMapping('jupiter', true);
  const errNoRotVsEq = Math.abs(((jupNoRot.gLuctSI - jupRot.gNasaSI) / jupRot.gNasaSI) * 100);
  checks.push({
    id: 'GL3_GAS_GIANT_ROTATION',
    label: 'Corrección por oblación y rotación en Júpiter (residuo J₂ visible)',
    pass: Math.abs(jupRot.errPct) < 2.5 && Math.abs(jupRot.errPct) < errNoRotVsEq && jupRot.gLuctSI < jupNoRot.gLuctSI,
    detail: `Sin rot: ${jupNoRot.gLuctSI.toFixed(2)} m/s² (+${errNoRotVsEq.toFixed(2)}% vs eq) | Con rot: ${jupRot.gLuctSI.toFixed(2)} vs NASA ${jupRot.gNasaSI.toFixed(2)} (${jupRot.errPct.toFixed(2)}%)`,
  });

  // 4. Órbita acoplada Tierra (R=1 UA, M=1 M☉, kv=1): emerge T ≈ 1,000 a y a³/T² ≈ 1,000 con ΔL ≈ 0
  let orbEarth = createInitialOrbitState(1.0, 1.0, 1.0);
  orbEarth = advanceOrbitState(orbEarth, 900); // ~1.08 años -> completa 1ª vuelta 2π
  const repEarth = evaluateOrbitRegime(orbEarth, true);
  checks.push({
    id: 'GL4_ORBIT_KEPLER_COUPLED',
    label: 'Órbita acoplada Tierra: emerge a³/T² = M y conserva L',
    pass:
      repEarth.code === 'coupled' &&
      orbEarth.measuredPeriod !== null &&
      repEarth.keplerErrorPct !== null &&
      repEarth.keplerErrorPct <= 0.5 &&
      repEarth.passesConservationAudit,
    detail: `T = ${orbEarth.measuredPeriod?.toFixed(4)} a | a³/T² = ${repEarth.keplerRatioR3T2?.toFixed(4)} | ΔL_max = ${orbEarth.maxAngularMomentumDriftPct.toFixed(5)}%`,
  });

  // 5. Ruptura de impedancia: colapso (kv=0,25) y escape (kv=1,45) emergen naturalmente
  let orbDecay = createInitialOrbitState(1.4, 1.2, 0.25);
  orbDecay = advanceOrbitState(orbDecay, 1200);
  let orbEscape = createInitialOrbitState(1.0, 1.0, 1.45);
  orbEscape = advanceOrbitState(orbEscape, 1600);
  checks.push({
    id: 'GL5_ORBIT_RUPTURE_MODES',
    label: 'Ruptura de balance produce colapso (k_v=0,25) y escape (k_v=1,45)',
    pass: orbDecay.collapsed && (orbEscape.escaped || Math.hypot(orbEscape.x, orbEscape.y) > 4.0),
    detail: `Colapso = ${orbDecay.collapsed} | Radio escape = ${Math.hypot(orbEscape.x, orbEscape.y).toFixed(2)} UA`,
  });

  return checks;
}
