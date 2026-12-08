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
export type FhpObstaclePreset = 'poiseuille' | 'throat' | 'block';

export const FHP_DEFAULT_NX = 128;
export const FHP_DEFAULT_NY = 64;
export const FHP_DEFAULT_DENSITY = 0.30;
export const FHP_DEFAULT_FORCING_PERMILLE = 2; // 2‰ = 0.2% fuerza corporal (bajo número de Mach -> Poiseuille R² ~ 0.98–0.996)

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
  uInstant: Float64Array;
  uAccum: Float64Array;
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

/** Construye la máscara de paredes rígidas según el preset geométrico */
export function applyObstaclePresetToWalls(
  walls: Uint8Array,
  nx: number,
  ny: number,
  preset: FhpObstaclePreset
): void {
  walls.fill(0);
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
  }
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
  seed?: number;
}): FhpSimulationState {
  const nx = options?.nx ?? FHP_DEFAULT_NX;
  const ny = options?.ny ?? FHP_DEFAULT_NY;
  const density = options?.density ?? FHP_DEFAULT_DENSITY;
  const forcingPermille = options?.forcingPermille ?? FHP_DEFAULT_FORCING_PERMILLE;
  const mode = options?.mode ?? 'deterministic';
  const preset = options?.preset ?? 'poiseuille';
  let rng = (options?.seed ?? 123456789) >>> 0;

  const totalNodes = nx * ny;
  const grid = new Uint8Array(totalNodes);
  const nextGrid = new Uint8Array(totalNodes);
  const walls = new Uint8Array(totalNodes);

  applyObstaclePresetToWalls(walls, nx, ny, preset);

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
    uInstant: new Float64Array(ny),
    uAccum: new Float64Array(ny),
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
  const { nx, ny, walls, grid } = sim;
  applyObstaclePresetToWalls(walls, nx, ny, preset);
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
  sim.avgSamples = 0;
}

/** Reinicia la ventana de promediado del perfil u_x(y) */
export function resetFhpAveragingWindow(sim: FhpSimulationState): void {
  sim.uAccum.fill(0);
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
  const { nx, ny, walls, uInstant, uAccum } = sim;
  let { grid, nextGrid, rng } = sim;
  const forcing = Math.max(0, Math.min(1000, sim.forcingPermille | 0));
  const isDeterministic = sim.mode === 'deterministic';

  for (let st = 0; st < steps; st++) {
    // 1. Colisión local mediante LUT + forzado longitudinal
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

        if ((s & 0x01) === 0 && (s & 0x08) !== 0) {
          rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
          if (rng % 1000 < forcing) {
            s = (s & ~0x08) | 0x01;
          }
        }
        grid[idx] = s;
      }
    }

    // 2. Propagación hexagonal con rebote bounce-back en paredes y obstáculos
    nextGrid.fill(0);
    for (let y = 0; y < ny; y++) {
      const shift = y & 1;
      const rowOff = y * nx;
      for (let x = 0; x < nx; x++) {
        const idx = rowOff + x;
        const s = grid[idx];
        if (s === 0) continue;

        for (let k = 0; k < 6; k++) {
          if (((s >> k) & 1) !== 0) {
            const dx = k === 1 || k === 2 || k === 4 || k === 5 ? FHP_DX[k] + shift : FHP_DX[k];
            let nxPos = x + dx;
            if (nxPos < 0) nxPos += nx;
            else if (nxPos >= nx) nxPos -= nx;
            const nyPos = y + FHP_DY[k];

            if (nyPos <= 0 || nyPos >= ny - 1 || walls[nyPos * nx + nxPos] !== 0) {
              nextGrid[idx] |= 1 << FHP_REBOTE[k];
            } else {
              nextGrid[nyPos * nx + nxPos] |= 1 << k;
            }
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
  const { nx, ny, uAccum, uInstant, avgSamples, walls, grid } = sim;
  const uProfile = new Float64Array(ny);
  const uTheoretical = new Float64Array(ny);

  const invSamples = avgSamples > 0 ? 1 / avgSamples : 1;
  for (let y = 0; y < ny; y++) {
    uProfile[y] = avgSamples > 0 ? uAccum[y] * invSamples : uInstant[y];
  }

  const yMid = Math.floor(ny / 2);
  const uMax = Math.max(0, uProfile[yMid]);

  let uMean = 0;
  for (let y = 1; y < ny - 1; y++) {
    uMean += uProfile[y];
  }
  uMean /= ny - 2;

  const span = ny - 2;
  const a = -4.0 * uMax / (span * span);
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
  const rSquared = Math.max(-9.9999, Math.min(1.0, rawR2));
  const rawRatio = Math.abs(uMean) > 1e-4 ? uMax / uMean : 0;
  const uRatioMaxMean = Math.max(-9.999, Math.min(9.999, rawRatio));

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

  return {
    stepCount: sim.stepCount,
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
  };
}
