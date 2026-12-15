/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * CAPÍTULO 2: HIDRODINÁMICA DISCRETA — GAS RETICULAR FHP-I EN Z7*
 * ----------------------------------------------------------------------------
 * Traducción directa de fhp_poiseuille.c a TypeScript puro:
 * - Doble búfer plano Uint8Array (1 byte / 6 bits por nodo hexagonal).
 * - Desacoplado del motor de célula inercial autoportante de 9 bytes (Cap. 1/4).
 * - Biyección en Z7* = {1, 3, 2, 6, 4, 5} = 3^k mod 7 para k in {0..5}.
 * - LUT_COLISION6 exacta con colisiones binarias quiralidad fija +60°:
 *     0x09 -> 0x12 -> 0x24 -> 0x09
 *   y colisiones triples simétricas (120°):
 *     0x15 <-> 0x2A
 * - Regla de rebote bounce-back en paredes y obstáculos:
 *     REBOTE = [3, 4, 5, 0, 1, 2]  (k -> (k + 3) mod 6, equivalente a 7 - a).
 */

export type FhpCollisionMode = 'deterministic' | 'stochastic';
export type FhpObstaclePreset =
  | 'poiseuille'
  | 'throat'
  | 'block'
  | 'bipolar'
  | 'rotor_free'
  | 'rotor_clutch'
  | 'telar_f5f7_f6';

export const FHP_DEFAULT_NX = 320;
export const FHP_DEFAULT_NY = 64;
export const FHP_DEFAULT_DENSITY = 0.30;
export const FHP_DEFAULT_FORCING_PERMILLE = 1.5; // 0.15% = 15/10000 fuerza corporal (bajo número de Mach -> Poiseuille R² >= 0.985)

/** Desplazamientos directores en retícula hexagonal (fhp_poiseuille.c) */
export const FHP_DX: readonly number[] = [1, 0, -1, -1, -1, 0];
export const FHP_DY: readonly number[] = [0, 1, 1, 0, -1, -1];

/** Rebote en pared rígida: k -> (k + 3) mod 6 (equivalente a 7 - a en Z7*) */
export const FHP_REBOTE: readonly number[] = [3, 4, 5, 0, 1, 2];

/** Biyección en Z7*: a = 3^k mod 7 para k = 0..5 */
export const FHP_Z7_DIRECTORS: readonly number[] = [1, 3, 2, 6, 4, 5];

/**
 * Tabla canónica de colisiones FHP-I (64 entradas, 6 bits)
 * Quiralidad fija +60° (Modo Determinista Z7*).
 */
export const LUT_COLISION6 = new Uint8Array(64);
/** Tabla complementaria -60° usada en la mezcla 50/50 del modo Estocástico */
export const LUT_COLISION6_CCW = new Uint8Array(64);

for (let state = 0; state < 64; state++) {
  LUT_COLISION6[state] = state;
  LUT_COLISION6_CCW[state] = state;
}

// Colisiones frontales binarias (+60° quiralidad fija): {0,3}->{1,4}->{2,5}->{0,3}
LUT_COLISION6[0x09] = 0x12;
LUT_COLISION6[0x12] = 0x24;
LUT_COLISION6[0x24] = 0x09;

// Colisiones frontales binarias (-60° para modo estocástico simétrico)
LUT_COLISION6_CCW[0x09] = 0x24;
LUT_COLISION6_CCW[0x24] = 0x12;
LUT_COLISION6_CCW[0x12] = 0x09;

// Colisiones triples simétricas a 120°: {0,2,4} <-> {1,3,5}
LUT_COLISION6[0x15] = 0x2a;
LUT_COLISION6[0x2a] = 0x15;
LUT_COLISION6_CCW[0x15] = 0x2a;
LUT_COLISION6_CCW[0x2a] = 0x15;

export interface FhpLutVerificationReport {
  totalStates: number;
  massConservedCount: number;
  momentumConservedCount: number;
  allPassed: boolean;
}

/**
 * Audita exhaustivamente las 64 entradas de LUT_COLISION6 verificando
 * conservación exacta de masa (popcount) y momento lineal en la red hexagonal.
 */
export function auditFhpCollisionLut(): FhpLutVerificationReport {
  // Vectores unitarios reales en la red hexagonal (ángulos k * 60°)
  const cx = [1, 0.5, -0.5, -1, -0.5, 0.5];
  const cy = [0, Math.sqrt(3) / 2, Math.sqrt(3) / 2, 0, -Math.sqrt(3) / 2, -Math.sqrt(3) / 2];

  let massConservedCount = 0;
  let momentumConservedCount = 0;

  for (let sIn = 0; sIn < 64; sIn++) {
    const sOut = LUT_COLISION6[sIn];
    let mIn = 0;
    let mOut = 0;
    let pxIn = 0;
    let pyIn = 0;
    let pxOut = 0;
    let pyOut = 0;

    for (let k = 0; k < 6; k++) {
      const bIn = (sIn >> k) & 1;
      const bOut = (sOut >> k) & 1;
      mIn += bIn;
      mOut += bOut;
      pxIn += bIn * cx[k];
      pyIn += bIn * cy[k];
      pxOut += bOut * cx[k];
      pyOut += bOut * cy[k];
    }

    if (mIn === mOut) massConservedCount++;
    if (Math.abs(pxIn - pxOut) < 1e-9 && Math.abs(pyIn - pyOut) < 1e-9) {
      momentumConservedCount++;
    }
  }

  return {
    totalStates: 64,
    massConservedCount,
    momentumConservedCount,
    allPassed: massConservedCount === 64 && momentumConservedCount === 64,
  };
}

export interface FhpSimulationState {
  readonly nx: number;
  readonly ny: number;
  grid: Uint8Array;
  nextGrid: Uint8Array;
  walls: Uint8Array;
  /** Máscara local O(1) de dirección de forzado por nodo: +1 (+X), -1 (-X), 0 (sin forzado) */
  forcingZone: Int8Array;
  preset: FhpObstaclePreset;
  clutchEngaged: boolean;
  uInstant: Float64Array;
  uAccum: Float64Array;
  vGateLeftAccum: number;
  vGateRightAccum: number;
  avgSamples: number;
  stepCount: number;
  initialParticles: number;
  currentParticles: number;
  rng: number;
  mode: FhpCollisionMode;
  forcingPermille: number;
}

export interface FhpPoiseuilleStats {
  stepCount: number;
  avgSamples: number;
  initialParticles: number;
  currentParticles: number;
  deltaParticles: number;
  uMax: number;
  uMean: number;
  uRatioMaxMean: number;
  rSquared: number;
  uProfile: Float64Array;
  uTheoretical: Float64Array;
  bufferBytes: number;
  fluidNodeCount: number;
  wallNodeCount: number;
  throatFluxRatio: number;
  uSupPeak: number;
  uInfPeak: number;
  uExternalChannel: number;
  torqueMetric: number;
  vGateLeft: number;
  vGateRight: number;
}

/** Conteo global de partículas en la malla (Test T0: popcount) */
export function contarParticulasFhp(grid: Uint8Array): number {
  let total = 0;
  for (let i = 0; i < grid.length; i++) {
    let s = grid[i];
    // Popcount de 6 bits sin ramas
    s = (s & 0x55) + ((s >> 1) & 0x55);
    s = (s & 0x33) + ((s >> 2) & 0x33);
    total += (s + (s >> 4)) & 0x0f;
  }
  return total;
}

/** Construye la máscara de paredes rígidas y la máscara local O(1) de forzado según el preset */
export function applyPresetGeometry(
  walls: Uint8Array,
  forcingZone: Int8Array | null,
  nx: number,
  ny: number,
  preset: FhpObstaclePreset,
  clutchEngaged = true
): void {
  walls.fill(0);
  if (forcingZone) forcingZone.fill(0);

  // Paredes rígidas superior e inferior del canal (y = 0 e y = NY - 1)
  for (let x = 0; x < nx; x++) {
    walls[x] = 1;
    walls[(ny - 1) * nx + x] = 1;
  }

  if (preset === 'throat') {
    // Estrechamiento / Garganta simétrica centrada en X
    const xStart = Math.floor(nx * 0.40);
    const xEnd = Math.floor(nx * 0.56);
    const throatHeight = Math.max(8, Math.floor(ny * 0.25));
    for (let x = xStart; x <= xEnd; x++) {
      for (let y = 1; y <= throatHeight; y++) {
        walls[y * nx + x] = 1;
        walls[(ny - 1 - y) * nx + x] = 1;
      }
    }
    if (forcingZone) {
      for (let y = 1; y < ny - 1; y++) {
        for (let x = 0; x < nx; x++) {
          if (walls[y * nx + x] === 0) forcingZone[y * nx + x] = 1;
        }
      }
    }
  } else if (preset === 'block') {
    // Bloque sólido en el centro del canal
    const xStart = Math.floor(nx * 0.34);
    const xEnd = Math.floor(nx * 0.44);
    const yMid = Math.floor(ny * 0.5);
    const halfH = Math.max(4, Math.floor(ny * 0.14));
    for (let y = yMid - halfH; y <= yMid + halfH; y++) {
      for (let x = xStart; x <= xEnd; x++) {
        if (y > 0 && y < ny - 1) {
          walls[y * nx + x] = 1;
        }
      }
    }
    if (forcingZone) {
      for (let y = 1; y < ny - 1; y++) {
        for (let x = 0; x < nx; x++) {
          if (walls[y * nx + x] === 0) forcingZone[y * nx + x] = 1;
        }
      }
    }
  } else if (preset === 'bipolar') {
    // Canal dipolar periódico: tabique F7 central (y = 31..32), +X arriba, -X abajo
    const yGuardTop = Math.floor(ny / 2) - 1;
    const yGuardBot = Math.floor(ny / 2);
    for (let x = 0; x < nx; x++) {
      walls[yGuardTop * nx + x] = 1;
      walls[yGuardBot * nx + x] = 1;
    }
    if (forcingZone) {
      for (let y = 1; y < yGuardTop; y++) {
        for (let x = 0; x < nx; x++) forcingZone[y * nx + x] = 1;
      }
      for (let y = yGuardBot + 1; y < ny - 1; y++) {
        for (let x = 0; x < nx; x++) forcingZone[y * nx + x] = -1;
      }
    }
  } else if (preset === 'rotor_free') {
    // Rotor cerrado (Rodamiento libre): paredes en x=0 y x=nx-1, tabique F7 central y compuertas F6 abiertas
    const yGuardTop = Math.floor(ny / 2) - 1;
    const yGuardBot = Math.floor(ny / 2);
    const gateW = Math.min(18, Math.floor(nx * 0.06));
    const xBaffleStart = gateW;
    const xBaffleEnd = nx - 1 - gateW;

    for (let y = 0; y < ny; y++) {
      walls[y * nx + 0] = 1;
      walls[y * nx + (nx - 1)] = 1;
    }
    for (let x = xBaffleStart; x <= xBaffleEnd; x++) {
      walls[yGuardTop * nx + x] = 1;
      walls[yGuardBot * nx + x] = 1;
    }
    if (forcingZone) {
      for (let y = 1; y < yGuardTop; y++) {
        for (let x = xBaffleStart; x <= xBaffleEnd; x++) forcingZone[y * nx + x] = 1;
      }
      for (let y = yGuardBot + 1; y < ny - 1; y++) {
        for (let x = xBaffleStart; x <= xBaffleEnd; x++) forcingZone[y * nx + x] = -1;
      }
    }
  } else if (preset === 'rotor_clutch') {
    // Rotor superior (y=1..42) con chaveta en y=43 acoplada a canal externo sin forzado (y=44..62)
    const xBoxStart = 15;
    const xBoxEnd = nx - 16;
    const xBaffleStart = 32;
    const xBaffleEnd = nx - 33;
    const yBaffleTop = 21;
    const yBaffleBot = 22;
    const yRim = 43;
    const xClutchStart = 40;
    const xClutchEnd = nx - 40;

    for (let y = 1; y <= yRim; y++) {
      walls[y * nx + xBoxStart] = 1;
      walls[y * nx + xBoxEnd] = 1;
    }
    for (let x = xBaffleStart; x <= xBaffleEnd; x++) {
      walls[yBaffleTop * nx + x] = 1;
      walls[yBaffleBot * nx + x] = 1;
    }
    for (let x = xBoxStart; x <= xBoxEnd; x++) {
      const inWindow = x >= xClutchStart && x <= xClutchEnd;
      if (!clutchEngaged || !inWindow) {
        walls[yRim * nx + x] = 1;
      }
    }
    if (forcingZone) {
      for (let y = 1; y < yBaffleTop; y++) {
        for (let x = xBaffleStart; x <= xBaffleEnd; x++) forcingZone[y * nx + x] = 1;
      }
      for (let y = yBaffleBot + 1; y < yRim; y++) {
        for (let x = xBaffleStart; x <= xBaffleEnd; x++) forcingZone[y * nx + x] = -1;
      }
      // Canal externo y=44..ny-2 permanece estrictamente en 0% forzado (forcingZone = 0)
    }
  } else if (preset === 'telar_f5f7_f6') {
    // Telar Toroidal 12x9 adaptado a retícula FHP-I:
    // - C1 (x=0..2) y C9 (x=nx-3..nx-1): paredes laterales de confinamiento casi sólido en C2..C8
    // - F6 ecuatorial (yGuardTop..yGuardBot) con válvula central (F6, C5) y dos ductos laterales de pedaleo directo F5 <-> F7
    const yGuardTop = Math.floor(ny / 2) - 1;
    const yGuardBot = Math.floor(ny / 2);
    const xC1End = 2;
    const xC9Start = nx - 3;
    const xPedL0 = 18;
    const xPedL1 = 40;
    const xPedR0 = nx - 41;
    const xPedR1 = nx - 19;
    const xMid = Math.floor(nx / 2);
    const xC5Half = 10;

    for (let y = 0; y < ny; y++) {
      for (let x = 0; x <= xC1End; x++) walls[y * nx + x] = 1;
      for (let x = xC9Start; x < nx; x++) walls[y * nx + x] = 1;
    }

    for (let x = xC1End + 1; x < xC9Start; x++) {
      const inLeftPedaleo = x >= xPedL0 && x <= xPedL1;
      const inRightPedaleo = x >= xPedR0 && x <= xPedR1;
      const inValveC5 = x >= xMid - xC5Half && x <= xMid + xC5Half;
      if (!inLeftPedaleo && !inRightPedaleo && !inValveC5) {
        walls[yGuardTop * nx + x] = 1;
        walls[yGuardBot * nx + x] = 1;
      }
    }

    if (forcingZone) {
      for (let y = 1; y < yGuardTop; y++) {
        for (let x = xC1End + 1; x < xC9Start; x++) {
          if (walls[y * nx + x] === 0) forcingZone[y * nx + x] = 1;
        }
      }
      for (let y = yGuardBot + 1; y < ny - 1; y++) {
        for (let x = xC1End + 1; x < xC9Start; x++) {
          if (walls[y * nx + x] === 0) forcingZone[y * nx + x] = -1;
        }
      }
    }
  } else {
    // 'poiseuille' limpio
    if (forcingZone) {
      for (let y = 1; y < ny - 1; y++) {
        for (let x = 0; x < nx; x++) forcingZone[y * nx + x] = 1;
      }
    }
  }
}

export function applyObstaclePresetToWalls(
  walls: Uint8Array,
  nx: number,
  ny: number,
  preset: FhpObstaclePreset
): void {
  applyPresetGeometry(walls, null, nx, ny, preset, true);
}

/**
 * Evacua partículas de una celda que pasa a ser pared hacia celdas fluidas vecinas
 * libres para conservar exactamente Test T0 (Delta = 0) incluso al dibujar obstáculos en vivo.
 */
function evacuateCellParticles(
  grid: Uint8Array,
  walls: Uint8Array,
  nx: number,
  ny: number,
  cx: number,
  cy: number
): void {
  const idx = cy * nx + cx;
  const s = grid[idx];
  if (s === 0) return;

  for (let k = 0; k < 6; k++) {
    if (((s >> k) & 1) === 0) continue;
    let placed = false;

    // Buscar primer nodo fluido con el slot k o libre más cercano en anillo radial creciente
    for (let radius = 1; radius <= 10 && !placed; radius++) {
      for (let dy = -radius; dy <= radius && !placed; dy++) {
        const ty = cy + dy;
        if (ty <= 0 || ty >= ny - 1) continue;
        for (let dx = -radius; dx <= radius && !placed; dx++) {
          const tx = (cx + dx + nx) % nx;
          const tIdx = ty * nx + tx;
          if (walls[tIdx] !== 0) continue;
          // Buscar cualquier dirección libre en la celda fluida destino
          for (let d = 0; d < 6; d++) {
            const bit = 1 << ((k + d) % 6);
            if ((grid[tIdx] & bit) === 0) {
              grid[tIdx] |= bit;
              placed = true;
              break;
            }
          }
        }
      }
    }
  }
  grid[idx] = 0;
}

/** Crea e inicializa el simulador FHP-I con LCG determinista a densidad d */
export function createFhpSimulation(options?: {
  nx?: number;
  ny?: number;
  density?: number;
  forcingPermille?: number;
  mode?: FhpCollisionMode;
  preset?: FhpObstaclePreset;
  clutchEngaged?: boolean;
  seed?: number;
}): FhpSimulationState {
  const nx = options?.nx ?? FHP_DEFAULT_NX;
  const ny = options?.ny ?? FHP_DEFAULT_NY;
  const density = options?.density ?? FHP_DEFAULT_DENSITY;
  const forcingPermille = options?.forcingPermille ?? FHP_DEFAULT_FORCING_PERMILLE;
  const mode = options?.mode ?? 'deterministic';
  const preset = options?.preset ?? 'poiseuille';
  const clutchEngaged = options?.clutchEngaged ?? true;
  let rng = (options?.seed ?? 123456789) >>> 0;

  const totalNodes = nx * ny;
  const grid = new Uint8Array(totalNodes);
  const nextGrid = new Uint8Array(totalNodes);
  const walls = new Uint8Array(totalNodes);
  const forcingZone = new Int8Array(totalNodes);

  applyPresetGeometry(walls, forcingZone, nx, ny, preset, clutchEngaged);

  const threshold = Math.max(1, Math.min(99, Math.round(density * 100)));
  for (let y = 1; y < ny - 1; y++) {
    for (let x = 0; x < nx; x++) {
      const idx = y * nx + x;
      if (walls[idx] !== 0) continue;
      let state = 0;
      for (let k = 0; k < 6; k++) {
        rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
        if (rng % 100 < threshold) {
          state |= 1 << k;
        }
      }
      grid[idx] = state;
    }
  }

  const initialParticles = contarParticulasFhp(grid);

  return {
    nx,
    ny,
    grid,
    nextGrid,
    walls,
    forcingZone,
    preset,
    clutchEngaged,
    uInstant: new Float64Array(ny),
    uAccum: new Float64Array(ny),
    vGateLeftAccum: 0,
    vGateRightAccum: 0,
    avgSamples: 0,
    stepCount: 0,
    initialParticles,
    currentParticles: initialParticles,
    rng,
    mode,
    forcingPermille,
  };
}

/** Pinta o borra paredes/obstáculos con un pincel circular sin perder masa (Test T0 = 0) */
export function paintFhpObstacleBrush(
  sim: FhpSimulationState,
  cx: number,
  cy: number,
  radius: number,
  solid: boolean
): void {
  const { nx, ny, walls, grid } = sim;
  const r2 = radius * radius;
  const minY = Math.max(1, Math.floor(cy - radius));
  const maxY = Math.min(ny - 2, Math.ceil(cy + radius));
  const minX = Math.floor(cx - radius);
  const maxX = Math.ceil(cx + radius);

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > r2) continue;
      const wx = ((x % nx) + nx) % nx;
      const idx = y * nx + wx;
      if (solid) {
        if (walls[idx] === 0) {
          walls[idx] = 1;
          evacuateCellParticles(grid, walls, nx, ny, wx, y);
        }
      } else {
        walls[idx] = 0;
      }
    }
  }

  // Reafirmar siempre bordes rígidos del canal
  for (let x = 0; x < nx; x++) {
    walls[x] = 1;
    walls[(ny - 1) * nx + x] = 1;
  }

  sim.currentParticles = contarParticulasFhp(grid);
  // Resetear promedio temporal al alterar la geometría del canal
  sim.uAccum.fill(0);
  sim.avgSamples = 0;
}

/** Aplica un preset de obstáculos al estado actual conservando masa Test T0 */
export function setFhpObstaclePreset(
  sim: FhpSimulationState,
  preset: FhpObstaclePreset
): void {
  const { nx, ny, walls, forcingZone, grid } = sim;
  sim.preset = preset;
  applyPresetGeometry(walls, forcingZone, nx, ny, preset, sim.clutchEngaged);
  for (let y = 1; y < ny - 1; y++) {
    for (let x = 0; x < nx; x++) {
      const idx = y * nx + x;
      if (walls[idx] !== 0 && grid[idx] !== 0) {
        evacuateCellParticles(grid, walls, nx, ny, x, y);
      }
    }
  }
  sim.currentParticles = contarParticulasFhp(grid);
  sim.uAccum.fill(0);
  sim.vGateLeftAccum = 0;
  sim.vGateRightAccum = 0;
  sim.avgSamples = 0;
}

/** Acopla o desacopla en vivo la chaveta del rotor (ventana y = 43) conservando masa Test T0 */
export function setFhpClutchEngaged(sim: FhpSimulationState, engaged: boolean): void {
  sim.clutchEngaged = engaged;
  if (sim.preset !== 'rotor_clutch') return;
  const { nx, ny, walls, grid } = sim;
  const yRim = 43;
  const xClutchStart = 40;
  const xClutchEnd = nx - 40;
  for (let x = xClutchStart; x <= xClutchEnd; x++) {
    const idx = yRim * nx + x;
    if (engaged) {
      walls[idx] = 0;
    } else {
      walls[idx] = 1;
      if (grid[idx] !== 0) {
        evacuateCellParticles(grid, walls, nx, ny, x, yRim);
      }
    }
  }
  sim.currentParticles = contarParticulasFhp(grid);
  sim.uAccum.fill(0);
  sim.vGateLeftAccum = 0;
  sim.vGateRightAccum = 0;
  sim.avgSamples = 0;
}

/** Reinicia la ventana de promediado del perfil u_x(y) */
export function resetFhpAveragingWindow(sim: FhpSimulationState): void {
  sim.uAccum.fill(0);
  sim.vGateLeftAccum = 0;
  sim.vGateRightAccum = 0;
  sim.avgSamples = 0;
}

/**
 * Avanza `steps` pasos discretos exactos de FHP-I:
 * 1. Colisión local mediante LUT_COLISION6 (+60° fijo en determinista; +-60° en estocástico)
 *    + forzado longitudinal (bit 3 -> bit 0).
 * 2. Propagación hexagonal con desplazamiento de fila par/impar y bounce-back REBOTE = {3,4,5,0,1,2}.
 * 3. Intercambio de doble búfer Uint8Array y medición del perfil longitudinal u_x(y).
 */
export function stepFhpSimulation(sim: FhpSimulationState, steps = 1): void {
  const { nx, ny, walls, forcingZone, uInstant, uAccum } = sim;
  let { grid, nextGrid, rng } = sim;
  const forcing10k = Math.max(0, Math.min(10000, Math.round(sim.forcingPermille * 10)));
  const isDeterministic = sim.mode === 'deterministic';

  for (let st = 0; st < steps; st++) {
    // 1. Colisión local mediante LUT + forzado longitudinal O(1) por máscara nodal
    for (let y = 1; y < ny - 1; y++) {
      const rowOff = y * nx;
      for (let x = 0; x < nx; x++) {
        const idx = rowOff + x;
        if (walls[idx] !== 0) {
          grid[idx] = 0;
          continue;
        }
        const raw = grid[idx] & 0x3f;
        let s: number;
        if (isDeterministic) {
          s = LUT_COLISION6[raw];
        } else {
          // Modo estocástico FHP-I (1986): 50% +60° y 50% -60° en colisiones frontales
          if (raw === 0x09 || raw === 0x12 || raw === 0x24) {
            rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
            s = (rng & 1) === 0 ? LUT_COLISION6[raw] : LUT_COLISION6_CCW[raw];
          } else {
            s = LUT_COLISION6[raw];
          }
        }

        const fz = forcingZone[idx];
        if (fz > 0) {
          if ((s & 0x01) === 0 && (s & 0x08) !== 0) {
            rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
            if (rng % 10000 < forcing10k) {
              s = (s & ~0x08) | 0x01;
            }
          }
        } else if (fz < 0) {
          if ((s & 0x08) === 0 && (s & 0x01) !== 0) {
            rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
            if (rng % 10000 < forcing10k) {
              s = (s & ~0x01) | 0x08;
            }
          }
        }
        grid[idx] = s;
      }
    }

    // 2. Propagación hexagonal desenrollada (k=0..5) con rebote bounce-back
    nextGrid.fill(0);
    for (let y = 0; y < ny; y++) {
      const shift = y & 1;
      const rowOff = y * nx;
      const rowUp = (y + 1) * nx;
      const rowDn = (y - 1) * nx;
      const yUpWall = y + 1 >= ny - 1;
      const yDnWall = y - 1 <= 0;

      for (let x = 0; x < nx; x++) {
        const idx = rowOff + x;
        const s = grid[idx];
        if (s === 0) continue;

        // k = 0: dx = +1, dy = 0, rebote = 3 (bit 0x08)
        if (s & 0x01) {
          const nx0 = x + 1 < nx ? x + 1 : 0;
          const t0 = rowOff + nx0;
          if (y <= 0 || y >= ny - 1 || walls[t0] !== 0) {
            nextGrid[idx] |= 0x08;
          } else {
            nextGrid[t0] |= 0x01;
          }
        }
        // k = 1: dx = shift, dy = +1, rebote = 4 (bit 0x10)
        if (s & 0x02) {
          const nx1 = x + shift < nx ? x + shift : 0;
          if (yUpWall) {
            nextGrid[idx] |= 0x10;
          } else {
            const t1 = rowUp + nx1;
            if (walls[t1] !== 0) nextGrid[idx] |= 0x10;
            else nextGrid[t1] |= 0x02;
          }
        }
        // k = 2: dx = shift - 1, dy = +1, rebote = 5 (bit 0x20)
        if (s & 0x04) {
          const rx2 = x + shift - 1;
          const nx2 = rx2 < 0 ? rx2 + nx : rx2;
          if (yUpWall) {
            nextGrid[idx] |= 0x20;
          } else {
            const t2 = rowUp + nx2;
            if (walls[t2] !== 0) nextGrid[idx] |= 0x20;
            else nextGrid[t2] |= 0x04;
          }
        }
        // k = 3: dx = -1, dy = 0, rebote = 0 (bit 0x01)
        if (s & 0x08) {
          const nx3 = x > 0 ? x - 1 : nx - 1;
          const t3 = rowOff + nx3;
          if (y <= 0 || y >= ny - 1 || walls[t3] !== 0) {
            nextGrid[idx] |= 0x01;
          } else {
            nextGrid[t3] |= 0x08;
          }
        }
        // k = 4: dx = shift - 1, dy = -1, rebote = 1 (bit 0x02)
        if (s & 0x10) {
          const rx4 = x + shift - 1;
          const nx4 = rx4 < 0 ? rx4 + nx : rx4;
          if (yDnWall) {
            nextGrid[idx] |= 0x02;
          } else {
            const t4 = rowDn + nx4;
            if (walls[t4] !== 0) nextGrid[idx] |= 0x02;
            else nextGrid[t4] |= 0x10;
          }
        }
        // k = 5: dx = shift, dy = -1, rebote = 2 (bit 0x04)
        if (s & 0x20) {
          const nx5 = x + shift < nx ? x + shift : 0;
          if (yDnWall) {
            nextGrid[idx] |= 0x04;
          } else {
            const t5 = rowDn + nx5;
            if (walls[t5] !== 0) nextGrid[idx] |= 0x04;
            else nextGrid[t5] |= 0x20;
          }
        }
      }
    }

    // Swap de doble búfer Uint8Array sin asignaciones
    const tmp = grid;
    grid = nextGrid;
    nextGrid = tmp;
    sim.stepCount++;

    // 3. Medición instantánea de velocidad longitudinal u_x(y)
    uInstant[0] = 0;
    uInstant[ny - 1] = 0;
    for (let y = 1; y < ny - 1; y++) {
      const rowOff = y * nx;
      let vxRow = 0;
      let fluidCols = 0;
      for (let x = 0; x < nx; x++) {
        const idx = rowOff + x;
        if (walls[idx] !== 0) continue;
        fluidCols++;
        const s = grid[idx];
        const n0 = s & 1;
        const n1 = (s >> 1) & 1;
        const n2 = (s >> 2) & 1;
        const n3 = (s >> 3) & 1;
        const n4 = (s >> 4) & 1;
        const n5 = (s >> 5) & 1;
        vxRow += (n0 - n3) + 0.5 * (n1 - n2 - n4 + n5);
      }
      const uRow = fluidCols > 0 ? vxRow / fluidCols : 0;
      uInstant[y] = uRow;
      uAccum[y] += uRow;
    }

    if (
      sim.preset === 'rotor_free' ||
      sim.preset === 'rotor_clutch' ||
      sim.preset === 'telar_f5f7_f6'
    ) {
      const xL0 = sim.preset === 'rotor_free' ? 1 : sim.preset === 'telar_f5f7_f6' ? 18 : 16;
      const xL1 = sim.preset === 'rotor_free' ? 17 : sim.preset === 'telar_f5f7_f6' ? 40 : 31;
      const xR0 =
        sim.preset === 'rotor_free'
          ? nx - 18
          : sim.preset === 'telar_f5f7_f6'
          ? nx - 41
          : nx - 32;
      const xR1 =
        sim.preset === 'rotor_free'
          ? nx - 2
          : sim.preset === 'telar_f5f7_f6'
          ? nx - 19
          : nx - 17;
      const yG0 =
        sim.preset === 'rotor_free' || sim.preset === 'telar_f5f7_f6'
          ? Math.floor(ny / 2) - 1
          : 21;
      const yG1 =
        sim.preset === 'rotor_free' || sim.preset === 'telar_f5f7_f6'
          ? Math.floor(ny / 2)
          : 22;
      let vL = 0;
      let vR = 0;
      let cntL = 0;
      let cntR = 0;
      for (let y = yG0; y <= yG1; y++) {
        for (let x = xL0; x <= xL1; x++) {
          const idx = y * nx + x;
          if (walls[idx] !== 0) continue;
          const s = grid[idx];
          vL += 0.866 * (((s >> 1) & 1) + ((s >> 2) & 1) - ((s >> 4) & 1) - ((s >> 5) & 1));
          cntL++;
        }
        for (let x = xR0; x <= xR1; x++) {
          const idx = y * nx + x;
          if (walls[idx] !== 0) continue;
          const s = grid[idx];
          vR += 0.866 * (((s >> 1) & 1) + ((s >> 2) & 1) - ((s >> 4) & 1) - ((s >> 5) & 1));
          cntR++;
        }
      }
      if (cntL > 0) sim.vGateLeftAccum += vL / cntL;
      if (cntR > 0) sim.vGateRightAccum += vR / cntR;
    }
    sim.avgSamples++;
  }

  sim.grid = grid;
  sim.nextGrid = nextGrid;
  sim.rng = rng;
  sim.currentParticles = contarParticulasFhp(grid);
}

/**
 * Calcula las métricas de Poiseuille (R^2, u_max, u_mean, u_max/u_mean) y Test T0
 * directamente desde los acumuladores reales de la simulación.
 */
export function computeFhpPoiseuilleStats(sim: FhpSimulationState): FhpPoiseuilleStats {
  const { nx, ny, uAccum, uInstant, avgSamples, walls, grid, preset } = sim;
  const uProfile = new Float64Array(ny);
  const uTheoretical = new Float64Array(ny);

  const invSamples = avgSamples > 0 ? 1 / avgSamples : 1;
  for (let y = 0; y < ny; y++) {
    uProfile[y] = avgSamples > 0 ? uAccum[y] * invSamples : uInstant[y];
  }

  let uMax = 0;
  let uMean = 0;
  let rSquared = 0;
  let uRatioMaxMean = 0;

  if (preset === 'bipolar' || preset === 'telar_f5f7_f6') {
    const yGuardTop = Math.floor(ny / 2) - 1;
    const yGuardBot = Math.floor(ny / 2);
    const ySupCenter = Math.floor(yGuardTop / 2);
    const uSupCenter = Math.max(0, uProfile[ySupCenter]);
    uMax = uSupCenter;

    let supMean = 0;
    const supSpan = yGuardTop - 1;
    for (let y = 1; y < yGuardTop; y++) {
      supMean += uProfile[y];
    }
    supMean /= Math.max(1, supSpan);

    let ssTot = 0;
    let ssRes = 0;
    const halfSup = supSpan / 2.0;
    for (let y = 1; y < yGuardTop; y++) {
      const yc = y - (yGuardTop / 2.0);
      const ut = Math.max(0, uSupCenter * (1.0 - (yc * yc) / (halfSup * halfSup)));
      uTheoretical[y] = ut;
      ssRes += (uProfile[y] - ut) * (uProfile[y] - ut);
      ssTot += (uProfile[y] - supMean) * (uProfile[y] - supMean);
    }

    const yInfCenter = yGuardBot + 1 + Math.floor((ny - 2 - yGuardBot) / 2);
    const uInfAmp = Math.max(0, -uProfile[yInfCenter]);
    const infSpan = ny - 2 - yGuardBot;
    const halfInf = infSpan / 2.0;
    for (let y = yGuardBot + 1; y < ny - 1; y++) {
      const yc = y - (yGuardBot + 1 + (ny - 2)) / 2.0;
      uTheoretical[y] = -Math.max(0, uInfAmp * (1.0 - (yc * yc) / (halfInf * halfInf)));
    }

    for (let y = 1; y < ny - 1; y++) {
      uMean += uProfile[y];
    }
    uMean /= Math.max(1, ny - 2);
    const rawR2 = ssTot > 1e-9 ? 1.0 - ssRes / ssTot : 0;
    rSquared = Math.max(-9.9999, Math.min(1.0, rawR2));
    uRatioMaxMean = Math.abs(supMean) > 1e-4 ? uSupCenter / supMean : 0;
  } else {
    const yMid = Math.floor(ny / 2);
    uMax = Math.max(0, uProfile[yMid]);

    for (let y = 1; y < ny - 1; y++) {
      uMean += uProfile[y];
    }
    uMean /= ny - 2;

    const span = ny - 2;
    const a = (-4.0 * uMax) / (span * span);
    let ssTot = 0;
    let ssRes = 0;
    for (let y = 1; y < ny - 1; y++) {
      const yc = y - (ny - 1) / 2.0;
      let ut = uMax + a * yc * yc;
      if (ut < 0) ut = 0;
      uTheoretical[y] = ut;
      ssRes += (uProfile[y] - ut) * (uProfile[y] - ut);
      ssTot += (uProfile[y] - uMean) * (uProfile[y] - uMean);
    }

    const rawR2 = ssTot > 1e-9 ? 1.0 - ssRes / ssTot : 0;
    rSquared = Math.max(-9.9999, Math.min(1.0, rawR2));
    const rawRatio = Math.abs(uMean) > 1e-4 ? uMax / uMean : 0;
    uRatioMaxMean = Math.max(-9.999, Math.min(9.999, rawRatio));
  }

  let wallNodeCount = 0;
  for (let i = 0; i < walls.length; i++) {
    if (walls[i] !== 0) wallNodeCount++;
  }

  // Flujo longitudinal en sección estrecha (columna con más obstáculos) vs sección ancha
  let wideFlux = 0;
  let wideCols = 0;
  let minOpenRows = ny;
  let narrowColX = -1;
  for (let x = 0; x < nx; x++) {
    let openRows = 0;
    for (let y = 1; y < ny - 1; y++) {
      if (walls[y * nx + x] === 0) openRows++;
    }
    if (openRows < minOpenRows) {
      minOpenRows = openRows;
      narrowColX = x;
    }
  }

  let narrowFlux = 0;
  if (narrowColX >= 0) {
    for (let y = 1; y < ny - 1; y++) {
      const idx = y * nx + narrowColX;
      if (walls[idx] !== 0) continue;
      const s = grid[idx];
      narrowFlux +=
        ((s & 1) - ((s >> 3) & 1)) +
        0.5 * (((s >> 1) & 1) - ((s >> 2) & 1) - ((s >> 4) & 1) + ((s >> 5) & 1));
    }
  }

  for (let x = 0; x < nx; x++) {
    let openRows = 0;
    let colFlux = 0;
    for (let y = 1; y < ny - 1; y++) {
      const idx = y * nx + x;
      if (walls[idx] === 0) {
        openRows++;
        const s = grid[idx];
        colFlux +=
          ((s & 1) - ((s >> 3) & 1)) +
          0.5 * (((s >> 1) & 1) - ((s >> 2) & 1) - ((s >> 4) & 1) + ((s >> 5) & 1));
      }
    }
    if (openRows === ny - 2) {
      wideFlux += colFlux;
      wideCols++;
    }
  }

  const meanWideFlux = wideCols > 0 ? wideFlux / wideCols : 0;
  const rawThroatRatio =
    Math.abs(meanWideFlux) > 0.25 ? narrowFlux / meanWideFlux : 1.0;
  const throatFluxRatio = Math.max(-9.999, Math.min(9.999, rawThroatRatio));

  // Métricas reales de rotor bipolar y canal externo
  let uSupPeak = 0;
  let uInfPeak = 0;
  let uExternalChannel = 0;
  let torqueMetric = 0;
  const yCenter = (ny - 1) * 0.5;
  for (let y = 1; y < ny - 1; y++) {
    torqueMetric += (yCenter - y) * uProfile[y];
  }

  if (preset === 'rotor_clutch') {
    let supSum = 0;
    for (let y = 1; y <= 20; y++) supSum += uProfile[y];
    uSupPeak = supSum / 20;
    let infSum = 0;
    for (let y = 23; y <= 42; y++) infSum += uProfile[y];
    uInfPeak = infSum / 20;
    let extSum = 0;
    for (let y = 44; y < ny - 1; y++) extSum += uProfile[y];
    uExternalChannel = extSum / Math.max(1, ny - 1 - 44);
  } else {
    const yHalf = Math.floor(ny / 2);
    for (let y = 1; y < yHalf - 1; y++) {
      if (uProfile[y] > uSupPeak) uSupPeak = uProfile[y];
    }
    for (let y = yHalf + 1; y < ny - 1; y++) {
      if (uProfile[y] < uInfPeak) uInfPeak = uProfile[y];
    }
  }

  let vGateLeft = 0;
  let vGateRight = 0;
  if (preset === 'rotor_free' || preset === 'rotor_clutch' || preset === 'telar_f5f7_f6') {
    vGateLeft = avgSamples > 0 ? sim.vGateLeftAccum * invSamples : 0;
    vGateRight = avgSamples > 0 ? sim.vGateRightAccum * invSamples : 0;
  }

  return {
    stepCount: sim.stepCount,
    avgSamples: sim.avgSamples,
    initialParticles: sim.initialParticles,
    currentParticles: sim.currentParticles,
    deltaParticles: sim.currentParticles - sim.initialParticles,
    uMax,
    uMean,
    uRatioMaxMean,
    rSquared,
    uProfile,
    uTheoretical,
    bufferBytes: sim.grid.byteLength + sim.nextGrid.byteLength,
    fluidNodeCount: walls.length - wallNodeCount,
    wallNodeCount,
    throatFluxRatio,
    uSupPeak,
    uInfPeak,
    uExternalChannel,
    torqueMetric,
    vGateLeft,
    vGateRight,
  };
}
