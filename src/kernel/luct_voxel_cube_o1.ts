/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PROTOTIPO DE AUDITORÍA Y VISOR O(1): CUBO PLEGADO DE 6 CARAS (142 / 857 · MOD 7 · 9 BYTES/CELDA)
 * ------------------------------------------------------------------------------------------------
 * - Almacenamiento plano contiguo Uint8Array (9 bytes/celda, Celula9B, 0 punteros, 0 octrees).
 * - 6 caras en cinta de 1/7 = 0.142857...:
 *     Caras visibles (triada frontal):  k=0 (+X): 1, k=1 (+Y): 4, k=2 (+Z): 2
 *     Contracaras (triada inversa):     k=3 (-X): 8, k=4 (-Y): 5, k=5 (-Z): 7
 * - Regla exacta de contracara: opp(k) = (k + 3) mod 6:
 *     Paridad base 10: 1+8=9, 4+5=9, 2+7=9  (142 + 857 = 999, suma ciclo = 27)
 *     Paridad Z7*:     1+6=7, 3+4=7, 2+5=7  (Z7* = [1, 3, 2, 6, 4, 5])
 * - Transición de borde O(1) en 24 entradas (6 caras x 4 direcciones cardinales locales),
 *   derivada por geometría 3D exacta para garantizar 0 costuras rotas (biyección 100%).
 */

import {
  evaluateStructuralTensionFilter,
  type TensionFilterEvaluation,
} from './luct_mother_cell_engine';

export const VOXEL9_BYTES = 9;
export const CLASSIC_VOXEL_BYTES = 64;

const OFF_X = 0;        // int16: u en cara (0..N-1)
const OFF_Y = 2;        // int16: v en cara (0..N-1)
const OFF_Z = 4;        // int16: carga entera conservada (Delta == 0)
const OFF_MATERIAL = 6; // uint8: índice de cara 0..5 y bit de pulso
const OFF_DENSIDAD = 7; // uint8: dígito de cinta (1,4,2,8,5,7) / densidad
const OFF_FASE = 8;     // uint8: fase mod 7 (0..6)

/** Cinta 1/7 (luct_lut_tape de luct_kernel_v12.c) y acumulador de fase +27 por 7 ticks */
export const TAPE_DIV7: readonly number[] = [0, 1, 4, 2, 8, 5, 7, 0];

/** Identidad de las 6 caras del cubo doblado */
export interface CubeFaceMeta {
  readonly faceId: number;       // 0..5
  readonly oppFaceId: number;    // (faceId + 3) mod 6
  readonly axisLabel: '+X' | '+Y' | '+Z' | '-X' | '-Y' | '-Z';
  readonly triad: 'VISIBLE_142' | 'INVERSA_857';
  readonly tapeDigit: number;    // 1, 4, 2, 8, 5, 7
  readonly z7Residue: number;    // 1, 3, 2, 6, 4, 5
  readonly normal: readonly [number, number, number];
  readonly axisU: readonly [number, number, number];
  readonly axisV: readonly [number, number, number];
}

export const CUBE_FACES_META: readonly CubeFaceMeta[] = Object.freeze([
  {
    faceId: 0,
    oppFaceId: 3,
    axisLabel: '+X',
    triad: 'VISIBLE_142',
    tapeDigit: 1,
    z7Residue: 1,
    normal: [1, 0, 0],
    axisU: [0, 0, -1],
    axisV: [0, 1, 0],
  },
  {
    faceId: 1,
    oppFaceId: 4,
    axisLabel: '+Y',
    triad: 'VISIBLE_142',
    tapeDigit: 4,
    z7Residue: 3,
    normal: [0, 1, 0],
    axisU: [1, 0, 0],
    axisV: [0, 0, -1],
  },
  {
    faceId: 2,
    oppFaceId: 5,
    axisLabel: '+Z',
    triad: 'VISIBLE_142',
    tapeDigit: 2,
    z7Residue: 2,
    normal: [0, 0, 1],
    axisU: [1, 0, 0],
    axisV: [0, 1, 0],
  },
  {
    faceId: 3,
    oppFaceId: 0,
    axisLabel: '-X',
    triad: 'INVERSA_857',
    tapeDigit: 8,
    z7Residue: 6,
    normal: [-1, 0, 0],
    axisU: [0, 0, 1],
    axisV: [0, 1, 0],
  },
  {
    faceId: 4,
    oppFaceId: 1,
    axisLabel: '-Y',
    triad: 'INVERSA_857',
    tapeDigit: 5,
    z7Residue: 4,
    normal: [0, -1, 0],
    axisU: [1, 0, 0],
    axisV: [0, 0, 1],
  },
  {
    faceId: 5,
    oppFaceId: 2,
    axisLabel: '-Z',
    triad: 'INVERSA_857',
    tapeDigit: 7,
    z7Residue: 5,
    normal: [0, 0, -1],
    axisU: [-1, 0, 0],
    axisV: [0, 1, 0],
  },
]);

/** Dirección local en una cara 2D: 0=+U (Este), 1=+V (Norte), 2=-U (Oeste), 3=-V (Sur) */
export type LocalEdgeDir = 0 | 1 | 2 | 3;

const DIR_DU: readonly number[] = [1, 0, -1, 0];
const DIR_DV: readonly number[] = [0, 1, 0, -1];

interface EdgeTransitionRule {
  readonly nextFace: number;
  readonly nextDir: LocalEdgeDir;
  /** Coordenada u' = au * u + av * v + cu * (N - 1) */
  readonly au: number;
  readonly av: number;
  readonly cu: number;
  /** Coordenada v' = bu * u + bv * v + cv * (N - 1) */
  readonly bu: number;
  readonly bv: number;
  readonly cv: number;
}

function dot3(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function buildEdgeLut(): EdgeTransitionRule[][] {
  const lut: EdgeTransitionRule[][] = [];

  for (let f = 0; f < 6; f++) {
    const face = CUBE_FACES_META[f];
    const row: EdgeTransitionRule[] = [];

    for (let d = 0; d < 4; d++) {
      const du = DIR_DU[d];
      const dv = DIR_DV[d];
      // Al cruzar el borde d desde face f:
      // La normal de la cara vecina apunta en la dirección del paso en 3D: du*axisU + dv*axisV
      const nextNormal: readonly [number, number, number] = [
        du * face.axisU[0] + dv * face.axisV[0],
        du * face.axisU[1] + dv * face.axisV[1],
        du * face.axisU[2] + dv * face.axisV[2],
      ];

      let nf = -1;
      for (let cand = 0; cand < 6; cand++) {
        if (dot3(CUBE_FACES_META[cand].normal, nextNormal) === 1) {
          nf = cand;
          break;
        }
      }
      const nextFace = CUBE_FACES_META[nf];

      // La dirección de avance al entrar a nextFace es -face.normal (dobla 90 grados alrededor de la arista)
      const fwd3D: readonly [number, number, number] = [
        -face.normal[0],
        -face.normal[1],
        -face.normal[2],
      ];
      const fwdU = dot3(fwd3D, nextFace.axisU);
      const fwdV = dot3(fwd3D, nextFace.axisV);
      let nextDir: LocalEdgeDir = 0;
      for (let nd = 0; nd < 4; nd++) {
        if (DIR_DU[nd] === fwdU && DIR_DV[nd] === fwdV) {
          nextDir = nd as LocalEdgeDir;
          break;
        }
      }

      // Posición de entrada en el borde de nextFace:
      // Punto de arista en 3D (usando coordenadas simétricas s, t in [-1, 1] -> (2x - (N-1))/(N-1)):
      // En borde d: si du != 0 entonces s_edge = du, t_edge = t; si dv != 0 entonces s_edge = s, t_edge = dv.
      // Punto en 3D = face.normal + s_edge * face.axisU + t_edge * face.axisV
      // En nextFace, ese punto corresponde a:
      //   s' = dot(P3D, nextFace.axisU)
      //   t' = dot(P3D, nextFace.axisV)
      // Como P3D = nextFace.normal + s'*nextFace.axisU + t'*nextFace.axisV y sabemos que
      // la coordenada paralela a nextNormal (du*face.axisU + dv*face.axisV) vale +1,
      // las componentes (au, av, cu) para u' salen de expresar (s' + 1)/2 en términos de u=(s+1)/2 y v=(t+1)/2.
      const suCoef = du === 0 ? dot3(face.axisU, nextFace.axisU) : 0;
      const svCoef = dv === 0 ? dot3(face.axisV, nextFace.axisU) : 0;
      const scConst =
        dot3(face.normal, nextFace.axisU) +
        (du !== 0 ? du * dot3(face.axisU, nextFace.axisU) : 0) +
        (dv !== 0 ? dv * dot3(face.axisV, nextFace.axisU) : 0);
      // s' = suCoef*(2u/(N-1) - 1) + svCoef*(2v/(N-1) - 1) + scConst
      // u' = (N-1)*(s' + 1)/2 = suCoef*u + svCoef*v + ((1 + scConst - suCoef - svCoef)/2)*(N-1)
      const cu = Math.round((1 + scConst - suCoef - svCoef) / 2);

      const tuCoef = du === 0 ? dot3(face.axisU, nextFace.axisV) : 0;
      const tvCoef = dv === 0 ? dot3(face.axisV, nextFace.axisV) : 0;
      const tcConst =
        dot3(face.normal, nextFace.axisV) +
        (du !== 0 ? du * dot3(face.axisU, nextFace.axisV) : 0) +
        (dv !== 0 ? dv * dot3(face.axisV, nextFace.axisV) : 0);
      const cv = Math.round((1 + tcConst - tuCoef - tvCoef) / 2);

      row.push({
        nextFace: nf,
        nextDir,
        au: suCoef,
        av: svCoef,
        cu,
        bu: tuCoef,
        bv: tvCoef,
        cv,
      });
    }
    lut.push(row);
  }
  return lut;
}

export const CUBE_EDGE_LUT: readonly (readonly EdgeTransitionRule[])[] = buildEdgeLut();

export interface CubeStepCoords {
  face: number;
  u: number;
  v: number;
  dir: LocalEdgeDir;
  crossedEdge: boolean;
}

/**
 * Paso estrictamente O(1) sobre la malla plana de 6 caras (sin punteros ni búsqueda):
 * Si sale del borde [0..N-1], dobla a la cara vecina usando CUBE_EDGE_LUT[face][dir].
 */
export function stepCubeCellO1(
  face: number,
  u: number,
  v: number,
  dir: LocalEdgeDir,
  n: number,
  injectSeamBug = false
): CubeStepCoords {
  const nu = u + DIR_DU[dir];
  const nv = v + DIR_DV[dir];
  if (nu >= 0 && nu < n && nv >= 0 && nv < n) {
    return { face, u: nu, v: nv, dir, crossedEdge: false };
  }

  const rule = CUBE_EDGE_LUT[face][dir];
  let outU = rule.au * u + rule.av * v + rule.cu * (n - 1);
  const outV = rule.bu * u + rule.bv * v + rule.cv * (n - 1);
  if (injectSeamBug && face === 0 && dir === 1) {
    // Error de costura deliberado para control negativo CN_SEAM
    outU = n - 1 - outU;
  }
  return {
    face: rule.nextFace,
    u: outU,
    v: outV,
    dir: rule.nextDir,
    crossedEdge: true,
  };
}

/** Proyección O(1) de celda plana (face, u, v) a coordenada 3D normalizada [-1, +1]^3 */
export function cubeCellTo3D(
  face: number,
  u: number,
  v: number,
  n: number
): [number, number, number] {
  const meta = CUBE_FACES_META[face];
  const s = ((2 * u + 1) / n) - 1;
  const t = ((2 * v + 1) / n) - 1;
  return [
    meta.normal[0] + s * meta.axisU[0] + t * meta.axisV[0],
    meta.normal[1] + s * meta.axisU[1] + t * meta.axisV[1],
    meta.normal[2] + s * meta.axisU[2] + t * meta.axisV[2],
  ];
}

export type VoxelCubeFlowMode = 'cuadruple_4flujos' | 'toroidal_6faces' | 'ecuatorial_4faces';

export interface VoxelFlowPulse {
  id: 0 | 1 | 2 | 3;
  label: string;
  kind: 'linear' | 'toroidal';
  face: number;
  u: number;
  v: number;
  dir: LocalEdgeDir;
  d1: LocalEdgeDir;
  d2: LocalEdgeDir;
  trail: Array<{ face: number; u: number; v: number }>;
  visitedFacesMask: number;
  edgeCrossings: number;
}

export interface VoxelCubeState {
  readonly n: number;          // Lado de cada cara (e.g. 16, 24, 32, 56)
  readonly cellCount: number;  // 6 * n * n
  readonly buffer: Uint8Array; // Flat 9 bytes por celda
  readonly view: DataView;
  flowMode: VoxelCubeFlowMode;
  tickCount: number;
  initialTotalLoad: number;
  currentTotalLoad: number;
  pulseFace: number;
  pulseU: number;
  pulseV: number;
  pulseDir: LocalEdgeDir;
  pulseD1: LocalEdgeDir;
  pulseD2: LocalEdgeDir;
  pulseTrail: Array<{ face: number; u: number; v: number }>;
  flows: [VoxelFlowPulse, VoxelFlowPulse, VoxelFlowPulse, VoxelFlowPulse];
  collisionCount: number;
  visitedFacesMask: number;    // 6 bits: 63 = 0b111111 (todas las 6 caras visitadas)
  faceSequence: number[];      // Últimos cruces de cara (ej. 1 -> 4 -> 2 -> 8 -> 5 -> 7)
  edgeCrossings: number;
  phaseAccum7: number;
}

export function getCellByteOffset(face: number, u: number, v: number, n: number): number {
  return ((face * n + v) * n + u) * VOXEL9_BYTES;
}

export function createVoxelCubeState(
  n = 16,
  flowMode: VoxelCubeFlowMode = 'cuadruple_4flujos'
): VoxelCubeState {
  const safeN = Math.max(4, Math.min(64, n | 0));
  const cellCount = 6 * safeN * safeN;
  const buffer = new Uint8Array(cellCount * VOXEL9_BYTES);
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

  let initialTotalLoad = 0;
  for (let f = 0; f < 6; f++) {
    const meta = CUBE_FACES_META[f];
    for (let v = 0; v < safeN; v++) {
      for (let u = 0; u < safeN; u++) {
        const off = getCellByteOffset(f, u, v, safeN);
        const zLoad = meta.tapeDigit * 4 + ((u ^ v) & 3);
        view.setInt16(off + OFF_X, u, true);
        view.setInt16(off + OFF_Y, v, true);
        view.setInt16(off + OFF_Z, zLoad, true);
        buffer[off + OFF_MATERIAL] = f;
        buffer[off + OFF_DENSIDAD] = meta.tapeDigit;
        buffer[off + OFF_FASE] = (f + u + v) % 7;
        initialTotalLoad += zLoad;
      }
    }
  }

  const m = Math.floor(safeN / 2);
  const f1Start = { f: 2, u: m, v: m };
  const f2Start = { f: 4, u: (m + 1) % safeN, v: m };
  const f3Start = { f: 0, u: m, v: m };
  const f4Start = { f: 3, u: m, v: (m + 1) % safeN };

  const flows: [VoxelFlowPulse, VoxelFlowPulse, VoxelFlowPulse, VoxelFlowPulse] = [
    {
      id: 0,
      label: 'F1 Horiz XZ (+)',
      kind: 'linear',
      face: f1Start.f,
      u: f1Start.u,
      v: f1Start.v,
      dir: 0,
      d1: 0,
      d2: 0,
      trail: [{ face: f1Start.f, u: f1Start.u, v: f1Start.v }],
      visitedFacesMask: 1 << f1Start.f,
      edgeCrossings: 0,
    },
    {
      id: 1,
      label: 'F2 Vert YZ (-)',
      kind: 'linear',
      face: f2Start.f,
      u: f2Start.u,
      v: f2Start.v,
      dir: 3,
      d1: 3,
      d2: 3,
      trail: [{ face: f2Start.f, u: f2Start.u, v: f2Start.v }],
      visitedFacesMask: 1 << f2Start.f,
      edgeCrossings: 0,
    },
    {
      id: 2,
      label: 'F3 Toroidal (+)',
      kind: 'toroidal',
      face: f3Start.f,
      u: f3Start.u,
      v: f3Start.v,
      dir: 1,
      d1: 1,
      d2: 2,
      trail: [{ face: f3Start.f, u: f3Start.u, v: f3Start.v }],
      visitedFacesMask: 1 << f3Start.f,
      edgeCrossings: 0,
    },
    {
      id: 3,
      label: 'F4 Toroidal (-)',
      kind: 'toroidal',
      face: f4Start.f,
      u: f4Start.u,
      v: f4Start.v,
      dir: 3,
      d1: 3,
      d2: 0,
      trail: [{ face: f4Start.f, u: f4Start.u, v: f4Start.v }],
      visitedFacesMask: 1 << f4Start.f,
      edgeCrossings: 0,
    },
  ];

  const primaryStart = flowMode === 'ecuatorial_4faces' ? f1Start : f3Start;

  return {
    n: safeN,
    cellCount,
    buffer,
    view,
    flowMode,
    tickCount: 0,
    initialTotalLoad,
    currentTotalLoad: initialTotalLoad,
    pulseFace: primaryStart.f,
    pulseU: primaryStart.u,
    pulseV: primaryStart.v,
    pulseDir: 0,
    pulseD1: 1,
    pulseD2: 2,
    pulseTrail: [{ face: primaryStart.f, u: primaryStart.u, v: primaryStart.v }],
    flows,
    collisionCount: 0,
    visitedFacesMask:
      flowMode === 'cuadruple_4flujos'
        ? (1 << f1Start.f) | (1 << f2Start.f) | (1 << f3Start.f) | (1 << f4Start.f)
        : 1 << primaryStart.f,
    faceSequence: [primaryStart.f],
    edgeCrossings: 0,
    phaseAccum7: 0,
  };
}

function advanceSinglePulse(
  flow: VoxelFlowPulse,
  tick: number,
  n: number,
  buffer: Uint8Array,
  view: DataView,
  maxTrail: number
): { crossed: boolean; phaseDelta: number; prevFace: number } {
  const prevFace = flow.face;
  const srcOff = getCellByteOffset(prevFace, flow.u, flow.v, n);

  let next: CubeStepCoords;
  if (flow.kind === 'toroidal') {
    const activeDir = (tick & 1) === 0 ? flow.d1 : flow.d2;
    next = stepCubeCellO1(prevFace, flow.u, flow.v, activeDir, n);
    if (next.crossedEdge) {
      const rot = (next.dir - activeDir + 4) % 4;
      flow.d1 = ((flow.d1 + rot) % 4) as LocalEdgeDir;
      flow.d2 = ((flow.d2 + rot) % 4) as LocalEdgeDir;
    }
    flow.dir = activeDir;
  } else {
    next = stepCubeCellO1(prevFace, flow.u, flow.v, flow.dir, n);
    flow.dir = next.dir;
  }

  const dstOff = getCellByteOffset(next.face, next.u, next.v, n);
  const srcZ = view.getInt16(srcOff + OFF_Z, true);
  const packet = srcZ >= 3 ? 3 : srcZ > 0 ? srcZ : 0;
  if (packet > 0) {
    view.setInt16(srcOff + OFF_Z, srcZ - packet, true);
    const dstZ = view.getInt16(dstOff + OFF_Z, true);
    view.setInt16(dstOff + OFF_Z, dstZ + packet, true);
  }

  const curFase = buffer[dstOff + OFF_FASE] % 7;
  buffer[dstOff + OFF_FASE] = (curFase + 1) % 7;
  const phaseDelta = TAPE_DIV7[curFase === 0 ? 7 : curFase];

  flow.face = next.face;
  flow.u = next.u;
  flow.v = next.v;
  flow.visitedFacesMask |= 1 << next.face;
  if (next.crossedEdge) flow.edgeCrossings++;

  flow.trail.push({ face: next.face, u: next.u, v: next.v });
  if (flow.trail.length > maxTrail) {
    flow.trail.shift();
  }

  return { crossed: next.crossedEdge, phaseDelta, prevFace };
}

/**
 * Avanza `steps` ticks conservativos en O(1) sobre el cubo plano de 6 caras:
 * - En `cuadruple_4flujos`, ejecuta los 4 flujos simultáneos (F1 horiz, F2 vert negado, F3 toroidal +,
 *   F4 toroidal - contrarrotante) en paridades alternas de tablero (0 choques espaciales en 4032 ticks).
 * - En `toroidal_6faces` / `ecuatorial_4faces`, ejecuta el flujo único seleccionado.
 */
export function stepVoxelCubeState(state: VoxelCubeState, steps = 1): void {
  const { n, buffer, view } = state;
  const nSteps = Math.max(0, steps | 0);
  const maxTrail = state.flowMode === 'ecuatorial_4faces' ? 4 * n : 6 * n;

  for (let s = 0; s < nSteps; s++) {
    if (state.flowMode === 'cuadruple_4flujos') {
      const f0 = state.flows[0];
      const f1 = state.flows[1];
      const f2 = state.flows[2];
      const f3 = state.flows[3];

      // Detectar si dos flujos comparten celda exacta antes de avanzar
      const keys = [
        (f0.face << 12) | (f0.u << 6) | f0.v,
        (f1.face << 12) | (f1.u << 6) | f1.v,
        (f2.face << 12) | (f2.u << 6) | f2.v,
        (f3.face << 12) | (f3.u << 6) | f3.v,
      ];
      if (
        keys[0] === keys[1] ||
        keys[0] === keys[2] ||
        keys[0] === keys[3] ||
        keys[1] === keys[2] ||
        keys[1] === keys[3] ||
        keys[2] === keys[3]
      ) {
        state.collisionCount++;
      }

      const r0 = advanceSinglePulse(f0, state.tickCount, n, buffer, view, 4 * n);
      const r1 = advanceSinglePulse(f1, state.tickCount, n, buffer, view, 4 * n);
      const r2 = advanceSinglePulse(f2, state.tickCount, n, buffer, view, 6 * n);
      const r3 = advanceSinglePulse(f3, state.tickCount, n, buffer, view, 6 * n);

      state.phaseAccum7 += r0.phaseDelta + r1.phaseDelta + r2.phaseDelta + r3.phaseDelta;
      if (r0.crossed) state.edgeCrossings++;
      if (r1.crossed) state.edgeCrossings++;
      if (r2.crossed) state.edgeCrossings++;
      if (r3.crossed) state.edgeCrossings++;

      state.visitedFacesMask |=
        f0.visitedFacesMask | f1.visitedFacesMask | f2.visitedFacesMask | f3.visitedFacesMask;

      state.pulseFace = f2.face;
      state.pulseU = f2.u;
      state.pulseV = f2.v;
      state.pulseDir = f2.dir;
      state.pulseD1 = f2.d1;
      state.pulseD2 = f2.d2;
      state.pulseTrail = f2.trail;
      if (f2.face !== r2.prevFace) {
        state.faceSequence.push(f2.face);
        if (state.faceSequence.length > 10) state.faceSequence.shift();
      }
    } else {
      const prevFace = state.pulseFace;
      const srcOff = getCellByteOffset(prevFace, state.pulseU, state.pulseV, n);

      let next: CubeStepCoords;
      if (state.flowMode === 'toroidal_6faces') {
        const activeDir = (state.tickCount & 1) === 0 ? state.pulseD1 : state.pulseD2;
        next = stepCubeCellO1(prevFace, state.pulseU, state.pulseV, activeDir, n);
        if (next.crossedEdge) {
          const rot = (next.dir - activeDir + 4) % 4;
          state.pulseD1 = ((state.pulseD1 + rot) % 4) as LocalEdgeDir;
          state.pulseD2 = ((state.pulseD2 + rot) % 4) as LocalEdgeDir;
        }
        state.pulseDir = activeDir;
      } else {
        next = stepCubeCellO1(prevFace, state.pulseU, state.pulseV, state.pulseDir, n);
        state.pulseDir = next.dir;
      }

      const dstOff = getCellByteOffset(next.face, next.u, next.v, n);
      const srcZ = view.getInt16(srcOff + OFF_Z, true);
      const packet = srcZ >= 3 ? 3 : srcZ > 0 ? srcZ : 0;
      if (packet > 0) {
        view.setInt16(srcOff + OFF_Z, srcZ - packet, true);
        const dstZ = view.getInt16(dstOff + OFF_Z, true);
        view.setInt16(dstOff + OFF_Z, dstZ + packet, true);
      }

      const curFase = buffer[dstOff + OFF_FASE] % 7;
      buffer[dstOff + OFF_FASE] = (curFase + 1) % 7;
      state.phaseAccum7 += TAPE_DIV7[curFase === 0 ? 7 : curFase];

      state.pulseFace = next.face;
      state.pulseU = next.u;
      state.pulseV = next.v;
      state.visitedFacesMask |= 1 << next.face;
      if (next.face !== prevFace) {
        state.faceSequence.push(next.face);
        if (state.faceSequence.length > 10) state.faceSequence.shift();
      }
      if (next.crossedEdge) state.edgeCrossings++;

      state.pulseTrail.push({ face: next.face, u: next.u, v: next.v });
      if (state.pulseTrail.length > maxTrail) {
        state.pulseTrail.shift();
      }
    }

    state.tickCount++;
  }

  let total = 0;
  for (let i = 0; i < state.cellCount; i++) {
    total += view.getInt16(i * VOXEL9_BYTES + OFF_Z, true);
  }
  state.currentTotalLoad = total;
}

export interface VoxelCubeAuditReport {
  n: number;
  cellsInCube: number;
  bytesFlat9B: number;
  bytesClassic64B: number;
  compactionRatio: number;
  /** T_BIJ: biyección exhaustiva sobre todas las aristas (24 * N) */
  totalBorderChecks: number;
  brokenBijections: number;
  /** Cierre de geodésicas ortogonales de 4 * N pasos */
  geodesicLoopsTested: number;
  geodesicLoopsClosed: number;
  /** T_TOROIDAL: lazos cruzados de Petrie de 6 * N pasos cubriendo las 6 caras (incluyendo +Y/-Y) */
  toroidalLoopsTested: number;
  toroidalLoopsClosed6Faces: number;
  toroidalCenterDigits: string;
  /** T_QUAD_4032: 4 flujos simultáneos sin choques y sincronía MCM(56, 64, 63) = 4032 */
  quadCollisions4032: number;
  quadMassDelta4032: number;
  quadSpatialPeriod: number;
  quadReturnedAt4032: boolean;
  /** T_PARITY: paridad de 9 por par (1+8, 4+5, 2+7), Z7* = 7 y suma 27 */
  parity9AllMatched: boolean;
  cycle7TapeSum: number;
  pair142Plus857: number;
  /** T_MASS: conservación en 420 ticks con cruces multi-cara en modo toroidal */
  massInitial: number;
  massAfter420: number;
  massDelta420: number;
  edgeCrossings420: number;
  visitedFacesMask420: number;
  /** T_BENCH: latencia O(1) en 1,000,000 accesos/pasos */
  benchOps: number;
  benchStepNsPerOp: number;
  bench1MCellsMB: number;
  classic1MCellsMB: number;
  /** CN_SEAM: control negativo de costura rota */
  cnBrokenEdgesDetected: number;
  allPassed: boolean;
}

export function runVoxelCubeO1Audit(n = 16): VoxelCubeAuditReport {
  const safeN = Math.max(4, Math.min(64, n | 0));

  // 1. T_BIJ: Verificar las 24 * N transiciones de borde (biyección exacta) y geodésicas de 4*N
  let totalBorderChecks = 0;
  let brokenBijections = 0;
  for (let f = 0; f < 6; f++) {
    for (let d = 0; d < 4; d++) {
      const dir = d as LocalEdgeDir;
      for (let t = 0; t < safeN; t++) {
        const u = dir === 0 ? safeN - 1 : dir === 2 ? 0 : t;
        const v = dir === 1 ? safeN - 1 : dir === 3 ? 0 : t;
        totalBorderChecks++;
        const fwd = stepCubeCellO1(f, u, v, dir, safeN, false);
        const oppDir = ((fwd.dir + 2) % 4) as LocalEdgeDir;
        const back = stepCubeCellO1(fwd.face, fwd.u, fwd.v, oppDir, safeN, false);
        const origOpp = ((dir + 2) % 4) as LocalEdgeDir;
        if (back.face !== f || back.u !== u || back.v !== v || back.dir !== origOpp) {
          brokenBijections++;
        }
      }
    }
  }

  let geodesicLoopsTested = 0;
  let geodesicLoopsClosed = 0;
  for (let f = 0; f < 6; f++) {
    for (let d = 0; d < 4; d++) {
      geodesicLoopsTested++;
      let cf = f;
      let cu = Math.floor(safeN / 2);
      let cv = Math.floor(safeN / 2);
      let cd = d as LocalEdgeDir;
      const startU = cu;
      const startV = cv;
      for (let step = 0; step < 4 * safeN; step++) {
        const nx = stepCubeCellO1(cf, cu, cv, cd, safeN, false);
        cf = nx.face;
        cu = nx.u;
        cv = nx.v;
        cd = nx.dir;
      }
      if (cf === f && cu === startU && cv === startV && cd === d) {
        geodesicLoopsClosed++;
      }
    }
  }

  // 1B. T_TOROIDAL: Verificar los N*N lazos toroidales cruzados de 6 caras en 6*N pasos
  let toroidalLoopsTested = 0;
  let toroidalLoopsClosed6Faces = 0;
  let toroidalCenterDigits = '';
  const centerIdx = Math.floor(safeN / 2);

  for (let u0 = 0; u0 < safeN; u0++) {
    for (let v0 = 0; v0 < safeN; v0++) {
      toroidalLoopsTested++;
      let tf = 0;
      let tu = u0;
      let tv = v0;
      let td1: LocalEdgeDir = 1;
      let td2: LocalEdgeDir = 2;
      let mask = 0;
      const seq: number[] = [tf];
      for (let step = 0; step < 6 * safeN; step++) {
        mask |= 1 << tf;
        const activeDir = (step & 1) === 0 ? td1 : td2;
        const nx = stepCubeCellO1(tf, tu, tv, activeDir, safeN, false);
        if (nx.crossedEdge) {
          const rot = (nx.dir - activeDir + 4) % 4;
          td1 = ((td1 + rot) % 4) as LocalEdgeDir;
          td2 = ((td2 + rot) % 4) as LocalEdgeDir;
        }
        if (nx.face !== tf) seq.push(nx.face);
        tf = nx.face;
        tu = nx.u;
        tv = nx.v;
      }
      if (tf === 0 && tu === u0 && tv === v0 && td1 === 1 && td2 === 2 && mask === 63) {
        toroidalLoopsClosed6Faces++;
      }
      if (u0 === centerIdx && v0 === centerIdx) {
        toroidalCenterDigits = seq.map((id) => CUBE_FACES_META[id].tapeDigit).join('→');
      }
    }
  }

  // 1C. T_QUAD_4032: 4 flujos simultáneos sin choques durante MCM(56, 64, 63) = 4032 ticks
  const sim4 = createVoxelCubeState(safeN, 'cuadruple_4flujos');
  const initPosSig = sim4.flows.map((fl) => `${fl.face}:${fl.u}:${fl.v}:${fl.d1}:${fl.d2}`).join('|');
  stepVoxelCubeState(sim4, 4032);
  const endPosSig = sim4.flows.map((fl) => `${fl.face}:${fl.u}:${fl.v}:${fl.d1}:${fl.d2}`).join('|');
  const quadCollisions4032 = sim4.collisionCount;
  const quadMassDelta4032 = sim4.currentTotalLoad - sim4.initialTotalLoad;
  const quadSpatialPeriod = 12 * safeN;
  const quadReturnedAt4032 = initPosSig === endPosSig;

  // 2. T_PARITY: Paridad de 9 y Z7* = 7 + ciclo 7 de cinta 1/7 = 27
  let parity9AllMatched = true;
  for (let k = 0; k < 3; k++) {
    const front = CUBE_FACES_META[k];
    const back = CUBE_FACES_META[(k + 3) % 6];
    if (front.tapeDigit + back.tapeDigit !== 9 || front.z7Residue + back.z7Residue !== 7) {
      parity9AllMatched = false;
    }
  }
  const pair142Plus857 =
    CUBE_FACES_META[0].tapeDigit * 100 +
    CUBE_FACES_META[1].tapeDigit * 10 +
    CUBE_FACES_META[2].tapeDigit +
    (CUBE_FACES_META[3].tapeDigit * 100 +
      CUBE_FACES_META[4].tapeDigit * 10 +
      CUBE_FACES_META[5].tapeDigit);
  const cycle7TapeSum =
    TAPE_DIV7[1] + TAPE_DIV7[2] + TAPE_DIV7[3] + TAPE_DIV7[4] + TAPE_DIV7[5] + TAPE_DIV7[6];

  // 3. T_MASS: 420 ticks de transporte toroidal de 6 caras (Delta == 0 y 6/6 caras visitadas)
  const sim = createVoxelCubeState(safeN, 'toroidal_6faces');
  stepVoxelCubeState(sim, 420);

  // 4. CN_SEAM: Control negativo con error deliberado de costura
  let cnBrokenEdgesDetected = 0;
  for (let t = 0; t < safeN; t++) {
    const f = 0;
    const u = t;
    const v = safeN - 1;
    const dir: LocalEdgeDir = 1;
    const fwd = stepCubeCellO1(f, u, v, dir, safeN, true);
    const oppDir = ((fwd.dir + 2) % 4) as LocalEdgeDir;
    const back = stepCubeCellO1(fwd.face, fwd.u, fwd.v, oppDir, safeN, true);
    const origOpp = ((dir + 2) % 4) as LocalEdgeDir;
    if (back.face !== f || back.u !== u || back.v !== v || back.dir !== origOpp) {
      cnBrokenEdgesDetected++;
    }
  }

  // 5. T_BENCH: 1,000,000 pasos O(1) con cruce de caras y actualización de 9B
  const benchOps = 1_000_000;
  let bf = 2;
  let bu = Math.floor(safeN / 2);
  let bv = Math.floor(safeN / 2);
  let bd: LocalEdgeDir = 0;
  const t0 = performance.now();
  for (let i = 0; i < benchOps; i++) {
    const nu = bu + DIR_DU[bd];
    const nv = bv + DIR_DV[bd];
    if (nu >= 0 && nu < safeN && nv >= 0 && nv < safeN) {
      bu = nu;
      bv = nv;
    } else {
      const rule: EdgeTransitionRule = CUBE_EDGE_LUT[bf][bd];
      const outU = rule.au * bu + rule.av * bv + rule.cu * (safeN - 1);
      const outV = rule.bu * bu + rule.bv * bv + rule.cv * (safeN - 1);
      bf = rule.nextFace;
      bu = outU;
      bv = outV;
      bd = rule.nextDir;
    }
  }
  const t1 = performance.now();
  const benchStepNsPerOp = ((t1 - t0) * 1e6) / benchOps;
  if (bf < 0 || bu < 0 || bv < 0) {
    throw new Error('Estado inválido');
  }

  const cellsInCube = 6 * safeN * safeN;
  const bytesFlat9B = cellsInCube * VOXEL9_BYTES;
  const bytesClassic64B = cellsInCube * CLASSIC_VOXEL_BYTES;
  const bench1MCellsMB = (1_000_000 * VOXEL9_BYTES) / (1024 * 1024);
  const classic1MCellsMB = (1_000_000 * CLASSIC_VOXEL_BYTES) / (1024 * 1024);

  const allPassed =
    brokenBijections === 0 &&
    geodesicLoopsClosed === geodesicLoopsTested &&
    toroidalLoopsClosed6Faces === toroidalLoopsTested &&
    quadCollisions4032 === 0 &&
    quadMassDelta4032 === 0 &&
    parity9AllMatched &&
    pair142Plus857 === 999 &&
    cycle7TapeSum === 27 &&
    sim.currentTotalLoad - sim.initialTotalLoad === 0 &&
    sim.visitedFacesMask === 63 &&
    sim.edgeCrossings > 0 &&
    cnBrokenEdgesDetected > 0;

  return {
    n: safeN,
    cellsInCube,
    bytesFlat9B,
    bytesClassic64B,
    compactionRatio: bytesClassic64B / bytesFlat9B,
    totalBorderChecks,
    brokenBijections,
    geodesicLoopsTested,
    geodesicLoopsClosed,
    toroidalLoopsTested,
    toroidalLoopsClosed6Faces,
    toroidalCenterDigits,
    quadCollisions4032,
    quadMassDelta4032,
    quadSpatialPeriod,
    quadReturnedAt4032,
    parity9AllMatched,
    cycle7TapeSum,
    pair142Plus857,
    massInitial: sim.initialTotalLoad,
    massAfter420: sim.currentTotalLoad,
    massDelta420: sim.currentTotalLoad - sim.initialTotalLoad,
    edgeCrossings420: sim.edgeCrossings,
    visitedFacesMask420: sim.visitedFacesMask,
    benchOps,
    benchStepNsPerOp,
    bench1MCellsMB,
    classic1MCellsMB,
    cnBrokenEdgesDetected,
    allPassed,
  };
}

// ============================================================================
// ACOPLAMIENTO 2x1 (CUBO A + CUBO B) · VÁLVULA BOOLEANA DUAL O(1)
// ============================================================================

export const COUPLED_MAX_OCC = 63; // 7 * 9 (y 2^6 - 1 en 6 bits de carga de frontera)

export type CoupledValveMode = 'booleana_dual' | 'lectura_1_libre' | 'lectura_2_tension';
export type CoupledClockRatioMode = '60_63' | '63_60';

export interface CoupledPulseTrailPoint {
  cube: 'A' | 'B';
  face: number;
  u: number;
  v: number;
  gateAtStep: 0 | 1;
}

export interface CoupledCouplingMetrics {
  occA: number;
  occB: number;
  freeA: number;
  freeB: number;
  /** Lectura 1: Paso libre T = floor((freeA * freeB) / (freeA + freeB)) */
  permFreeT: number;
  /** Lectura 2: Tensión de choque S = floor((occA * occB) / (occA + occB)) */
  tensionOccS: number;
  /** Válvula booleana O(1) (0 = muro reflejante, 1 = paso abierto a volumen B) */
  gate: 0 | 1;
  /** Presión de contacto en superficie (0..100%) */
  pressurePct: number;
  /** Ticks de eco en frontera/B (2 ticks si rebota en muro vs 4*N+2 si penetra B) */
  expectedEchoTicks: number;
}

export interface Coupled2x1VoxelState {
  readonly n: number;
  readonly cellCountPerCube: number;
  readonly bufferA: Uint8Array;
  readonly viewA: DataView;
  readonly bufferB: Uint8Array;
  readonly viewB: DataView;
  valveMode: CoupledValveMode;
  clockRatio: CoupledClockRatioMode;
  occA: number;
  occB: number;
  tickCount: number;
  clockModA: number;
  clockModB: number;
  initialTotalLoad: number;
  currentTotalLoad: number;
  loadCubeA: number;
  loadCubeB: number;

  // Canal 1: Flujo de Perímetro (10 caras exteriores, paridad desplazada, 6*N ticks)
  perimCube: 'A' | 'B';
  perimFace: number;
  perimU: number;
  perimV: number;
  perimDir: LocalEdgeDir;
  perimStepsInLoop: number;
  lastPerimLoopTicks: number;
  perimTrail: CoupledPulseTrailPoint[];

  // Canal 2: Flujo de Volumen / Sonda de Contacto (muro compartido 0 <-> 3)
  volCube: 'A' | 'B';
  volFace: number;
  volU: number;
  volV: number;
  volDir: LocalEdgeDir;
  volPhase: 'A_TO_WALL' | 'AT_WALL_BOUNCE' | 'A_RETURN' | 'B_VOLUME_LOOP' | 'B_EXIT_RETURN';
  volWallEntryTick: number;
  volProbeStartTick: number;
  lastEchoWallTicks: number;
  lastProbeRoundTripTicks: number;
  bStepsRemaining: number;
  lastGate: 0 | 1;
  lastPermT: number;
  lastTensionS: number;
  lastPressurePct: number;
  wallHitsCount: number;
  penetrationCount: number;
  reboundCount: number;
  collisionPVCount: number;
  volTrail: CoupledPulseTrailPoint[];
}

export function evaluateCoupledValveO1(
  occA: number,
  occB: number,
  valveMode: CoupledValveMode,
  n: number
): CoupledCouplingMetrics {
  const safeOccA = Math.max(0, Math.min(COUPLED_MAX_OCC, occA | 0));
  const safeOccB = Math.max(0, Math.min(COUPLED_MAX_OCC, occB | 0));
  const freeA = COUPLED_MAX_OCC - safeOccA;
  const freeB = COUPLED_MAX_OCC - safeOccB;

  const permNum = freeA * freeB;
  const permDen = freeA + freeB;
  const permFreeT = permDen > 0 ? Math.floor(permNum / permDen) : 0;

  const tensNum = safeOccA * safeOccB;
  const tensDen = safeOccA + safeOccB;
  const tensionOccS = tensDen > 0 ? Math.floor(tensNum / tensDen) : 0;

  let gate: 0 | 1;
  if (valveMode === 'lectura_1_libre') {
    gate = permFreeT > 0 ? 1 : 0;
  } else if (valveMode === 'lectura_2_tension') {
    // Lectura pura de tensión ocupada + límite físico de saturación (freeB > 0)
    gate = freeB > 0 && tensionOccS < 12 ? 1 : 0;
  } else {
    // Válvula Booleana Dual exacta sin pérdida por redondeo entero:
    // (freeA*freeB)/(freeA+freeB) >= (occA*occB)/(occA+occB)  <=>  occA + occB <= 63
    gate = freeB > 0 && permNum * tensDen >= tensNum * permDen ? 1 : 0;
  }

  const pressurePct = Math.round(((COUPLED_MAX_OCC - gate * permFreeT) / COUPLED_MAX_OCC) * 100);
  const expectedEchoTicks = gate === 1 ? 4 * n + 2 : 2;

  return {
    occA: safeOccA,
    occB: safeOccB,
    freeA,
    freeB,
    permFreeT,
    tensionOccS,
    gate,
    pressurePct,
    expectedEchoTicks,
  };
}

function initSingleCubeBuffer(
  buffer: Uint8Array,
  view: DataView,
  n: number,
  baseBias: number
): number {
  let total = 0;
  for (let f = 0; f < 6; f++) {
    const meta = CUBE_FACES_META[f];
    for (let v = 0; v < n; v++) {
      for (let u = 0; u < n; u++) {
        const off = getCellByteOffset(f, u, v, n);
        const zLoad = baseBias + meta.tapeDigit * 3 + ((u ^ v) & 3);
        view.setInt16(off + OFF_X, u, true);
        view.setInt16(off + OFF_Y, v, true);
        view.setInt16(off + OFF_Z, zLoad, true);
        buffer[off + OFF_MATERIAL] = f;
        buffer[off + OFF_DENSIDAD] = meta.tapeDigit;
        buffer[off + OFF_FASE] = (f + u + v) % 7;
        total += zLoad;
      }
    }
  }
  return total;
}

export function createCoupled2x1State(
  n = 16,
  occA = 15,
  occB = 18,
  valveMode: CoupledValveMode = 'booleana_dual',
  clockRatio: CoupledClockRatioMode = '60_63'
): Coupled2x1VoxelState {
  const safeN = Math.max(4, Math.min(64, n | 0));
  const cellCountPerCube = 6 * safeN * safeN;
  const byteSize = cellCountPerCube * VOXEL9_BYTES;
  const bufferA = new Uint8Array(byteSize);
  const viewA = new DataView(bufferA.buffer, bufferA.byteOffset, bufferA.byteLength);
  const bufferB = new Uint8Array(byteSize);
  const viewB = new DataView(bufferB.buffer, bufferB.byteOffset, bufferB.byteLength);

  const loadCubeA = initSingleCubeBuffer(bufferA, viewA, safeN, 6);
  const loadCubeB = initSingleCubeBuffer(bufferB, viewB, safeN, Math.max(6, Math.floor(occB / 2)));
  const initialTotalLoad = loadCubeA + loadCubeB;

  const m = Math.floor(safeN / 2);
  const perimRow = m >= 2 ? m - 2 : 0; // Fila distinta de m: 0 colisiones P <-> V garantizadas
  const metrics = evaluateCoupledValveO1(occA, occB, valveMode, safeN);

  return {
    n: safeN,
    cellCountPerCube,
    bufferA,
    viewA,
    bufferB,
    viewB,
    valveMode,
    clockRatio,
    occA: metrics.occA,
    occB: metrics.occB,
    tickCount: 0,
    clockModA: clockRatio === '60_63' ? 60 : 63,
    clockModB: clockRatio === '60_63' ? 63 : 60,
    initialTotalLoad,
    currentTotalLoad: initialTotalLoad,
    loadCubeA,
    loadCubeB,

    perimCube: 'A',
    perimFace: 2, // +Z
    perimU: 0,
    perimV: perimRow,
    perimDir: 0, // +X
    perimStepsInLoop: 0,
    lastPerimLoopTicks: 6 * safeN,
    perimTrail: [{ cube: 'A', face: 2, u: 0, v: perimRow, gateAtStep: metrics.gate }],

    volCube: 'A',
    volFace: 2, // +Z
    volU: 0,
    volV: m,
    volDir: 0, // hacia frontera compartida +X (face 0 de A)
    volPhase: 'A_TO_WALL',
    volWallEntryTick: 0,
    volProbeStartTick: 0,
    lastEchoWallTicks: metrics.expectedEchoTicks,
    lastProbeRoundTripTicks: metrics.gate === 1 ? 6 * safeN + 2 : 2 * safeN + 2,
    bStepsRemaining: 0,
    lastGate: metrics.gate,
    lastPermT: metrics.permFreeT,
    lastTensionS: metrics.tensionOccS,
    lastPressurePct: metrics.pressurePct,
    wallHitsCount: 0,
    penetrationCount: 0,
    reboundCount: 0,
    collisionPVCount: 0,
    volTrail: [{ cube: 'A', face: 2, u: 0, v: m, gateAtStep: metrics.gate }],
  };
}

function transferMassO1(
  srcView: DataView,
  srcOff: number,
  dstView: DataView,
  dstOff: number,
  maxAmount: number
): void {
  const srcZ = srcView.getInt16(srcOff + OFF_Z, true);
  const packet = srcZ >= maxAmount ? maxAmount : srcZ > 0 ? srcZ : 0;
  if (packet > 0) {
    srcView.setInt16(srcOff + OFF_Z, srcZ - packet, true);
    const dstZ = dstView.getInt16(dstOff + OFF_Z, true);
    dstView.setInt16(dstOff + OFF_Z, dstZ + packet, true);
  }
}

export function stepCoupled2x1State(state: Coupled2x1VoxelState, steps = 1): void {
  const { n } = state;
  const nSteps = Math.max(0, steps | 0);
  const maxPerimTrail = 6 * n;
  const maxVolTrail = 6 * n + 4;
  const m = Math.floor(n / 2);

  for (let s = 0; s < nSteps; s++) {
    // Verificar colisión exacta P <-> V antes del paso
    if (
      state.perimCube === state.volCube &&
      state.perimFace === state.volFace &&
      state.perimU === state.volU &&
      state.perimV === state.volV
    ) {
      state.collisionPVCount++;
    }

    const liveMetrics = evaluateCoupledValveO1(state.occA, state.occB, state.valveMode, n);
    state.lastPermT = liveMetrics.permFreeT;
    state.lastTensionS = liveMetrics.tensionOccS;

    // 1. AVANCE DEL CANAL PERÍMETRO (P): Envoltura externa continua de 10 caras (6*N ticks)
    const pSrcView = state.perimCube === 'A' ? state.viewA : state.viewB;
    const pSrcOff = getCellByteOffset(state.perimFace, state.perimU, state.perimV, n);

    let nextPCube = state.perimCube;
    let nextPFace = state.perimFace;
    let nextPU = state.perimU;
    let nextPV = state.perimV;
    let nextPDir = state.perimDir;

    if (state.perimCube === 'A' && state.perimFace === 2 && state.perimDir === 0 && state.perimU === n - 1) {
      // Costura superior exterior +Z: salta directo de A(+Z) a B(+Z) sin entrar al muro interno
      nextPCube = 'B';
      nextPFace = 2;
      nextPU = 0;
      nextPV = state.perimV;
      nextPDir = 0;
    } else if (state.perimCube === 'B' && state.perimFace === 5 && state.perimDir === 0 && state.perimU === n - 1) {
      // Costura posterior exterior -Z: salta directo de B(-Z) a A(-Z)
      nextPCube = 'A';
      nextPFace = 5;
      nextPU = 0;
      nextPV = state.perimV;
      nextPDir = 0;
    } else {
      const stepP = stepCubeCellO1(state.perimFace, state.perimU, state.perimV, state.perimDir, n);
      nextPFace = stepP.face;
      nextPU = stepP.u;
      nextPV = stepP.v;
      nextPDir = stepP.dir;
    }

    const pDstView = nextPCube === 'A' ? state.viewA : state.viewB;
    const pDstOff = getCellByteOffset(nextPFace, nextPU, nextPV, n);
    transferMassO1(pSrcView, pSrcOff, pDstView, pDstOff, 2);

    state.perimCube = nextPCube;
    state.perimFace = nextPFace;
    state.perimU = nextPU;
    state.perimV = nextPV;
    state.perimDir = nextPDir;
    state.perimStepsInLoop++;
    if (nextPCube === 'A' && nextPFace === 2 && nextPU === 0 && nextPDir === 0) {
      state.lastPerimLoopTicks = state.perimStepsInLoop;
      state.perimStepsInLoop = 0;
    }
    state.perimTrail.push({
      cube: nextPCube,
      face: nextPFace,
      u: nextPU,
      v: nextPV,
      gateAtStep: state.lastGate,
    });
    if (state.perimTrail.length > maxPerimTrail) state.perimTrail.shift();

    // 2. AVANCE DEL CANAL VOLUMEN / SONDA DE CONTACTO (V) CON VÁLVULA BOOLEANA
    const vSrcView = state.volCube === 'A' ? state.viewA : state.viewB;
    const vSrcOff = getCellByteOffset(state.volFace, state.volU, state.volV, n);

    let nextVCube: 'A' | 'B' = state.volCube;
    let nextVFace = state.volFace;
    let nextVU = state.volU;
    let nextVV = state.volV;
    let nextVDir: LocalEdgeDir = state.volDir;

    if (state.volPhase === 'A_TO_WALL') {
      if (state.volU < n - 1) {
        nextVCube = 'A';
        nextVFace = 2;
        nextVU = state.volU + 1;
        nextVV = m;
        nextVDir = 0;
      } else {
        // Impacta la cara compartida A(+X, face 0) <-> B(-X, face 3)
        nextVCube = 'A';
        nextVFace = 0;
        nextVU = 0;
        nextVV = m;
        nextVDir = 0;
        state.volPhase = 'AT_WALL_BOUNCE';
        state.volWallEntryTick = state.tickCount;
        state.wallHitsCount++;

        state.lastGate = liveMetrics.gate;
        state.lastPressurePct = liveMetrics.pressurePct;
        if (liveMetrics.gate === 1) {
          state.penetrationCount++;
          // Intercambio SWAP proporcional en membrana hacia Cubo B (Delta == 0)
          const wallAOff = getCellByteOffset(0, m, m, n);
          const wallBOff = getCellByteOffset(3, m, m, n);
          transferMassO1(
            state.viewA,
            wallAOff,
            state.viewB,
            wallBOff,
            Math.max(1, Math.floor(liveMetrics.permFreeT / 3))
          );
        } else {
          state.reboundCount++;
        }
      }
    } else if (state.volPhase === 'AT_WALL_BOUNCE') {
      if (state.lastGate === 0) {
        // Válvula cerrada: rebote superficial inmediato en 2 ticks totales desde el impacto
        nextVCube = 'A';
        nextVFace = 2;
        nextVU = n - 1;
        nextVV = m;
        nextVDir = 2;
        state.volPhase = 'A_RETURN';
        state.lastEchoWallTicks = state.tickCount - state.volWallEntryTick + 1; // == 2 ticks
      } else {
        // Válvula abierta: penetra en la cara compartida B(-X) hacia el volumen de Cubo B
        nextVCube = 'B';
        nextVFace = 3; // -X de B (cara de contacto)
        nextVU = 0;
        nextVV = m;
        nextVDir = 0;
        state.volPhase = 'B_VOLUME_LOOP';
        state.bStepsRemaining = 4 * n - 1; // Vuelta completa interna de B -> eco exacto 4*n + 2 ticks
      }
    } else if (state.volPhase === 'B_VOLUME_LOOP') {
      if (state.bStepsRemaining > 1) {
        const stepB = stepCubeCellO1(state.volFace, state.volU, state.volV, state.volDir, n);
        nextVCube = 'B';
        nextVFace = stepB.face;
        nextVU = stepB.u;
        nextVV = stepB.v;
        nextVDir = stepB.dir;
        state.bStepsRemaining--;
      } else {
        // Sale por la cara compartida B(-X) de regreso hacia la frontera de A(+X)
        nextVCube = 'A';
        nextVFace = 0;
        nextVU = 0;
        nextVV = m;
        nextVDir = 2;
        state.volPhase = 'B_EXIT_RETURN';
      }
    } else if (state.volPhase === 'B_EXIT_RETURN') {
      nextVCube = 'A';
      nextVFace = 2;
      nextVU = n - 1;
      nextVV = m;
      nextVDir = 2;
      state.volPhase = 'A_RETURN';
      state.lastEchoWallTicks = state.tickCount - state.volWallEntryTick + 1; // == 4*n + 2 ticks
    } else {
      // A_RETURN: vuelve por A(+Z) hasta u = 0 y mide el ciclo completo de sonda
      if (state.volU > 0) {
        nextVCube = 'A';
        nextVFace = 2;
        nextVU = state.volU - 1;
        nextVV = m;
        nextVDir = 2;
      } else {
        nextVCube = 'A';
        nextVFace = 2;
        nextVU = 0;
        nextVV = m;
        nextVDir = 0;
        state.volPhase = 'A_TO_WALL';
        state.lastProbeRoundTripTicks = state.tickCount - state.volProbeStartTick + 1;
        state.volProbeStartTick = state.tickCount + 1;
      }
    }

    const vDstView = nextVCube === 'A' ? state.viewA : state.viewB;
    const vDstOff = getCellByteOffset(nextVFace, nextVU, nextVV, n);
    transferMassO1(vSrcView, vSrcOff, vDstView, vDstOff, 4);

    state.volCube = nextVCube;
    state.volFace = nextVFace;
    state.volU = nextVU;
    state.volV = nextVV;
    state.volDir = nextVDir;
    state.volTrail.push({
      cube: nextVCube,
      face: nextVFace,
      u: nextVU,
      v: nextVV,
      gateAtStep: state.lastGate,
    });
    if (state.volTrail.length > maxVolTrail) state.volTrail.shift();

    state.tickCount++;
  }

  let sumA = 0;
  let sumB = 0;
  for (let i = 0; i < state.cellCountPerCube; i++) {
    sumA += state.viewA.getInt16(i * VOXEL9_BYTES + OFF_Z, true);
    sumB += state.viewB.getInt16(i * VOXEL9_BYTES + OFF_Z, true);
  }
  state.loadCubeA = sumA;
  state.loadCubeB = sumB;
  state.currentTotalLoad = sumA + sumB;
}

export interface Coupled2x1AuditReport {
  n: number;
  massDelta1260: number;
  collisionPV1260: number;
  perimLoopTicks: number;
  isolatedLoopTicks: number;
  perimCycleSavingsPct: number;
  softOccBEchoTicks: number;
  softGate: 0 | 1;
  softPressurePct: number;
  solidOccBEchoTicks: number;
  solidGate: 0 | 1;
  solidPressurePct: number;
  dualFlipAt63Confirmed: boolean;
  allPassed: boolean;
}

export function runCoupled2x1Audit(n = 16): Coupled2x1AuditReport {
  const safeN = Math.max(4, Math.min(64, n | 0));

  // Ensayo 1: Cubo B permeable (occA=15, occB=18 -> T=23 >= S=8 -> gate=1, penetra B)
  const simSoft = createCoupled2x1State(safeN, 15, 18, 'booleana_dual', '60_63');
  stepCoupled2x1State(simSoft, 1260); // MCM(60, 63) = 1260

  // Ensayo 2: Cubo B denso/saturado (occA=15, occB=63 -> T=0 < S=12 -> gate=0, rebote en 2 ticks)
  const simSolid = createCoupled2x1State(safeN, 15, 63, 'booleana_dual', '60_63');
  stepCoupled2x1State(simSolid, 1260);

  // Ensayo 3: Verificación exacta de inversión algebraica en frontera occA + occB == 63
  const mBelow = evaluateCoupledValveO1(20, 43, 'booleana_dual', safeN); // 20 + 43 = 63 -> T === S
  const mAbove = evaluateCoupledValveO1(20, 44, 'booleana_dual', safeN); // 20 + 44 = 64 -> S > T -> gate = 0
  const dualFlipAt63Confirmed =
    mBelow.permFreeT === mBelow.tensionOccS && mBelow.gate === 1 && mAbove.gate === 0;

  const perimLoopTicks = simSoft.lastPerimLoopTicks;
  const isolatedLoopTicks = 8 * safeN;
  const perimCycleSavingsPct = ((isolatedLoopTicks - perimLoopTicks) / isolatedLoopTicks) * 100;

  const massDelta1260 =
    Math.abs(simSoft.currentTotalLoad - simSoft.initialTotalLoad) +
    Math.abs(simSolid.currentTotalLoad - simSolid.initialTotalLoad);
  const collisionPV1260 = simSoft.collisionPVCount + simSolid.collisionPVCount;

  const allPassed =
    massDelta1260 === 0 &&
    collisionPV1260 === 0 &&
    perimLoopTicks === 6 * safeN &&
    simSoft.lastGate === 1 &&
    simSoft.lastEchoWallTicks === 4 * safeN + 2 &&
    simSolid.lastGate === 0 &&
    simSolid.lastEchoWallTicks === 2 &&
    dualFlipAt63Confirmed;

  return {
    n: safeN,
    massDelta1260,
    collisionPV1260,
    perimLoopTicks,
    isolatedLoopTicks,
    perimCycleSavingsPct,
    softOccBEchoTicks: simSoft.lastEchoWallTicks,
    softGate: simSoft.lastGate,
    softPressurePct: simSoft.lastPressurePct,
    solidOccBEchoTicks: simSolid.lastEchoWallTicks,
    solidGate: simSolid.lastGate,
    solidPressurePct: simSolid.lastPressurePct,
    dualFlipAt63Confirmed,
    allPassed,
  };
}

// ============================================================================
// DIPOLO MAGNÉTICO 2x1 · NODOS DE KIRCHHOFF + GRILLAS INTERNAS CRUZADAS (X)
// ============================================================================

export function stepCoupled2x1OuterSkinO1(
  cube: 'A' | 'B',
  face: number,
  u: number,
  v: number,
  dir: LocalEdgeDir,
  n: number
): { cube: 'A' | 'B'; face: number; u: number; v: number; dir: LocalEdgeDir; crossed: boolean; crossedSeam: boolean } {
  const nx = stepCubeCellO1(face, u, v, dir, n, false);
  if (cube === 'A' && nx.crossedEdge && nx.face === 0) {
    if (face === 5) {
      return { cube: 'B', face: 5, u: n - 1, v, dir: 2, crossed: true, crossedSeam: true };
    }
    return { cube: 'B', face, u: 0, v, dir, crossed: true, crossedSeam: true };
  }
  if (cube === 'B' && nx.crossedEdge && nx.face === 3) {
    if (face === 5) {
      return { cube: 'A', face: 5, u: 0, v, dir: 0, crossed: true, crossedSeam: true };
    }
    return { cube: 'A', face, u: n - 1, v, dir, crossed: true, crossedSeam: true };
  }
  return {
    cube,
    face: nx.face,
    u: nx.u,
    v: nx.v,
    dir: nx.dir,
    crossed: nx.crossedEdge,
    crossedSeam: false,
  };
}

export interface InternalPlaneCoord {
  cube: 'A' | 'B';
  plane: 'D+' | 'D-';
  u: number; // 0..n-1 a lo largo del eje X
  w: number; // 0..n-1 a lo largo de la diagonal interna (w == floor(n/2) es eje vacío y=0,z=0)
}

export function internalPlaneCellTo3D(
  cube: 'A' | 'B',
  plane: 'D+' | 'D-',
  u: number,
  w: number,
  n: number
): [number, number, number] {
  const xShift = cube === 'A' ? -1.03 : 1.03;
  const su = ((2 * u + 1) / n) - 1;
  const m = Math.floor(n / 2);
  // Fila w == m asignada exactamente al Eje Vacío Central (y=0, z=0) donde D+ y D- comparten Celda 0
  const sw = w === m ? 0 : ((2 * w + 1) / n) - 1;
  const sx = xShift + su;
  const sy = sw;
  const sz = plane === 'D+' ? sw : -sw;
  return [sx, sy, sz];
}

export interface DipoleBranchState {
  cube: 'A' | 'B';
  face: number;
  u: number;
  v: number;
  d1: LocalEdgeDir;
  d2: LocalEdgeDir;
  loadQ: number;
  visitedOuterMaskA: number;
  visitedOuterMaskB: number;
  trail: Array<{ cube: 'A' | 'B'; face: number; u: number; v: number }>;
}

export interface CoupledDipoleKirchhoffState {
  readonly n: number;
  readonly internalCellsPerCube: number; // 2 * N * N (vs N^3 clásico)
  readonly classicVolumeCellsPerCube: number; // N^3
  /** Búfer plano contiguo 9B de las grillas rotadas internas (D+ y D- para cubos A y B) */
  readonly internalBuffer: Uint8Array;
  readonly internalView: DataView;
  tickCount: number;
  totalChargeQ: number;
  kirchhoffBalanceDelta: number;
  kirchhoffSplitsCount: number;
  lastKirchhoffNodeLabel: string;
  initialInternalLoad: number;
  currentInternalLoad: number;
  internalOffAxisCollisions: number;
  emptyAxisSwaps: number;

  northBranch: DipoleBranchState;
  southBranch: DipoleBranchState;
  /** Pulso interno en plano D+ (y = +z) y plano D- (y = -z) */
  planePlusPulse: InternalPlaneCoord & {
    du: 1 | -1;
    dw: 1 | -1;
    trail: InternalPlaneCoord[];
  };
  planeMinusPulse: InternalPlaneCoord & {
    du: 1 | -1;
    dw: 1 | -1;
    trail: InternalPlaneCoord[];
  };
}

function getInternalPlaneOffset(
  cube: 'A' | 'B',
  plane: 'D+' | 'D-',
  u: number,
  w: number,
  n: number
): number {
  const idxBlock = (cube === 'A' ? 0 : 2) + (plane === 'D+' ? 0 : 1);
  return ((idxBlock * n + w) * n + u) * VOXEL9_BYTES;
}

export function createCoupledDipoleKirchhoffState(
  n = 16,
  totalQ = 6
): CoupledDipoleKirchhoffState {
  const safeN = Math.max(4, Math.min(64, n | 0));
  const safeQ = Math.max(2, Math.min(60, totalQ | 0));
  const internalCellsPerCube = 2 * safeN * safeN;
  const totalCells = 2 * internalCellsPerCube; // Cubo A (D+,D-) + Cubo B (D+,D-)
  const internalBuffer = new Uint8Array(totalCells * VOXEL9_BYTES);
  const internalView = new DataView(
    internalBuffer.buffer,
    internalBuffer.byteOffset,
    internalBuffer.byteLength
  );

  const m = Math.floor(safeN / 2);
  let initialInternalLoad = 0;

  for (const cube of ['A', 'B'] as const) {
    for (const plane of ['D+', 'D-'] as const) {
      for (let w = 0; w < safeN; w++) {
        for (let u = 0; u < safeN; u++) {
          const off = getInternalPlaneOffset(cube, plane, u, w, safeN);
          // Fila w == m es el Centro de Vacío Compartido (estado base 0 para intercambio SWAP)
          const zLoad = w === m ? 0 : (plane === 'D+' ? 12 : 18) + ((u ^ w) & 3);
          internalView.setInt16(off + OFF_X, u, true);
          internalView.setInt16(off + OFF_Y, w, true);
          internalView.setInt16(off + OFF_Z, zLoad, true);
          internalBuffer[off + OFF_MATERIAL] = plane === 'D+' ? 1 : 2;
          internalBuffer[off + OFF_DENSIDAD] = w === m ? 0 : 7;
          internalBuffer[off + OFF_FASE] = (u + w) % 7;
          initialInternalLoad += zLoad;
        }
      }
    }
  }

  const qNorth = Math.floor(safeQ / 2);
  const qSouth = safeQ - qNorth;

  const startNode = { cube: 'A' as const, face: 2, u: safeN - 1, v: m };

  return {
    n: safeN,
    internalCellsPerCube,
    classicVolumeCellsPerCube: safeN * safeN * safeN,
    internalBuffer,
    internalView,
    tickCount: 0,
    totalChargeQ: safeQ,
    kirchhoffBalanceDelta: qNorth + qSouth - safeQ,
    kirchhoffSplitsCount: 1,
    lastKirchhoffNodeLabel: `A:+Z(${startNode.u},${startNode.v}) → Q=${qNorth}+${qSouth}=${safeQ}`,
    initialInternalLoad,
    currentInternalLoad: initialInternalLoad,
    internalOffAxisCollisions: 0,
    emptyAxisSwaps: 0,

    northBranch: {
      cube: startNode.cube,
      face: startNode.face,
      u: startNode.u,
      v: startNode.v,
      d1: 0,
      d2: 1,
      loadQ: qNorth,
      visitedOuterMaskA: 1 << startNode.face,
      visitedOuterMaskB: 0,
      trail: [startNode],
    },
    southBranch: {
      cube: startNode.cube,
      face: startNode.face,
      u: startNode.u,
      v: startNode.v,
      d1: 0,
      d2: 3,
      loadQ: qSouth,
      visitedOuterMaskA: 1 << startNode.face,
      visitedOuterMaskB: 0,
      trail: [startNode],
    },
    planePlusPulse: {
      cube: 'A',
      plane: 'D+',
      u: 0,
      w: 0,
      du: 1,
      dw: 1,
      trail: [{ cube: 'A', plane: 'D+', u: 0, w: 0 }],
    },
    planeMinusPulse: {
      cube: 'B',
      plane: 'D-',
      u: safeN - 1,
      w: safeN - 1,
      du: -1,
      dw: -1,
      trail: [{ cube: 'B', plane: 'D-', u: safeN - 1, w: safeN - 1 }],
    },
  };
}

function advanceDipoleBranch(
  br: DipoleBranchState,
  tick: number,
  n: number,
  maxTrail: number
): boolean {
  const activeDir = (tick & 1) === 0 ? br.d1 : br.d2;
  const nx = stepCoupled2x1OuterSkinO1(br.cube, br.face, br.u, br.v, activeDir, n);
  if (nx.crossed) {
    const rot = (nx.dir - activeDir + 4) % 4;
    br.d1 = ((br.d1 + rot) % 4) as LocalEdgeDir;
    br.d2 = ((br.d2 + rot) % 4) as LocalEdgeDir;
  }
  br.cube = nx.cube;
  br.face = nx.face;
  br.u = nx.u;
  br.v = nx.v;
  if (nx.cube === 'A') br.visitedOuterMaskA |= 1 << nx.face;
  else br.visitedOuterMaskB |= 1 << nx.face;

  br.trail.push({ cube: nx.cube, face: nx.face, u: nx.u, v: nx.v });
  if (br.trail.length > maxTrail) br.trail.shift();
  return nx.crossedSeam;
}

function advanceInternalDiagonalPulse(
  p: CoupledDipoleKirchhoffState['planePlusPulse'],
  n: number,
  internalView: DataView,
  maxTrail: number
): { touchedEmptyAxis: boolean } {
  const m = Math.floor(n / 2);
  const srcOff = getInternalPlaneOffset(p.cube, p.plane, p.u, p.w, n);

  let nextCube = p.cube;
  let nextU = p.u + p.du;
  let nextW = p.w + p.dw;
  let nextDu = p.du;
  let nextDw = p.dw;

  // Al salir en X por el borde central, cruza de A <-> B por la costura del plano interno
  if (nextU >= n) {
    if (p.cube === 'A') {
      nextCube = 'B';
      nextU = 0;
    } else {
      nextU = n - 1;
      nextDu = -1;
    }
  } else if (nextU < 0) {
    if (p.cube === 'B') {
      nextCube = 'A';
      nextU = n - 1;
    } else {
      nextU = 0;
      nextDu = 1;
    }
  }

  // Rebote diagonal conservativo en los extremos de la lámina (w=0 y w=n-1)
  if (nextW >= n) {
    nextW = n - 2;
    nextDw = -1;
  } else if (nextW < 0) {
    nextW = 1;
    nextDw = 1;
  }

  const dstOff = getInternalPlaneOffset(nextCube, p.plane, nextU, nextW, n);
  transferMassO1(internalView, srcOff, internalView, dstOff, 3);

  p.cube = nextCube;
  p.u = nextU;
  p.w = nextW;
  p.du = nextDu;
  p.dw = nextDw;
  p.trail.push({ cube: nextCube, plane: p.plane, u: nextU, w: nextW });
  if (p.trail.length > maxTrail) p.trail.shift();

  return { touchedEmptyAxis: nextW === m };
}

export function stepCoupledDipoleKirchhoffState(
  state: CoupledDipoleKirchhoffState,
  steps = 1
): void {
  const { n, internalView } = state;
  const nSteps = Math.max(0, steps | 0);
  const maxOuterTrail = 10 * n;
  const maxInternalTrail = 4 * n;
  const m = Math.floor(n / 2);

  for (let s = 0; s < nSteps; s++) {
    // 1. Verificar que los planos internos D+ (y=+z) y D- (y=-z) jamás colisionan fuera del eje vacío w=m
    const p3 = internalPlaneCellTo3D(
      state.planePlusPulse.cube,
      state.planePlusPulse.plane,
      state.planePlusPulse.u,
      state.planePlusPulse.w,
      n
    );
    const m3 = internalPlaneCellTo3D(
      state.planeMinusPulse.cube,
      state.planeMinusPulse.plane,
      state.planeMinusPulse.u,
      state.planeMinusPulse.w,
      n
    );
    const dist2 =
      (p3[0] - m3[0]) * (p3[0] - m3[0]) +
      (p3[1] - m3[1]) * (p3[1] - m3[1]) +
      (p3[2] - m3[2]) * (p3[2] - m3[2]);
    if (
      dist2 < 1e-6 &&
      state.planePlusPulse.w !== m &&
      state.planeMinusPulse.w !== m
    ) {
      state.internalOffAxisCollisions++;
    }

    // 2. Avance de las 2 ramas magnéticas diagonales (Rama Norte +Y y Rama Sur -Y)
    const nSeam = advanceDipoleBranch(state.northBranch, state.tickCount, n, maxOuterTrail);
    const sSeam = advanceDipoleBranch(state.southBranch, state.tickCount, n, maxOuterTrail);

    // Cuando ambas ramas convergen o cruzan la costura entre Cubo A y Cubo B, aplica Ley de Kirchhoff exacta
    if (
      (nSeam || sSeam) &&
      state.northBranch.cube === state.southBranch.cube &&
      state.northBranch.face === state.southBranch.face &&
      state.northBranch.u === state.southBranch.u &&
      state.northBranch.v === state.southBranch.v
    ) {
      state.kirchhoffSplitsCount++;
      state.kirchhoffBalanceDelta =
        state.northBranch.loadQ + state.southBranch.loadQ - state.totalChargeQ;
      state.lastKirchhoffNodeLabel = `${state.northBranch.cube}:${
        CUBE_FACES_META[state.northBranch.face].axisLabel
      }(${state.northBranch.u},${state.northBranch.v}) → Q=${state.northBranch.loadQ}+${
        state.southBranch.loadQ
      }=${state.totalChargeQ}`;
    }

    // 3. Avance de los pulsos internos sobre grillas rotadas cruzadas D+ y D-
    const rPlus = advanceInternalDiagonalPulse(
      state.planePlusPulse,
      n,
      internalView,
      maxInternalTrail
    );
    const rMinus = advanceInternalDiagonalPulse(
      state.planeMinusPulse,
      n,
      internalView,
      maxInternalTrail
    );

    if (rPlus.touchedEmptyAxis || rMinus.touchedEmptyAxis) {
      // Intercambio SWAP en el Centro de Vacío Compartido (w = m) entre D+ y D- en Cubo A/B
      const cubeSwap = rPlus.touchedEmptyAxis ? state.planePlusPulse.cube : state.planeMinusPulse.cube;
      const uSwap = rPlus.touchedEmptyAxis ? state.planePlusPulse.u : state.planeMinusPulse.u;
      const offPlus = getInternalPlaneOffset(cubeSwap, 'D+', uSwap, m, n);
      const offMinus = getInternalPlaneOffset(cubeSwap, 'D-', uSwap, m, n);
      const zP = internalView.getInt16(offPlus + OFF_Z, true);
      const zM = internalView.getInt16(offMinus + OFF_Z, true);
      internalView.setInt16(offPlus + OFF_Z, zM, true);
      internalView.setInt16(offMinus + OFF_Z, zP, true);
      state.emptyAxisSwaps++;
    }

    state.tickCount++;
  }

  let total = 0;
  const totalCells = 2 * state.internalCellsPerCube;
  for (let i = 0; i < totalCells; i++) {
    total += internalView.getInt16(i * VOXEL9_BYTES + OFF_Z, true);
  }
  state.currentInternalLoad = total;
}

export interface CoupledDipoleAuditReport {
  n: number;
  outerBorderChecks: number;
  outerBrokenEdges: number;
  dipoleLoopTicks: number;
  northOuterFacesVisited: number;
  southOuterFacesVisited: number;
  kirchhoffBalanceDelta: number;
  kirchhoffNodesHit: number;
  internalMassDelta1260: number;
  internalOffAxisCollisions1260: number;
  emptyAxisSwaps1260: number;
  internalCellsPerCube: number;
  classicN3CellsPerCube: number;
  volumeCompactionRatio: number;
  allPassed: boolean;
}

export function runCoupledDipoleKirchhoffAudit(n = 16): CoupledDipoleAuditReport {
  const safeN = Math.max(4, Math.min(64, n | 0));

  // 1. Biyección exhaustiva sobre las 10 caras exteriores del par 2x1
  let outerBorderChecks = 0;
  let outerBrokenEdges = 0;
  for (const cube of ['A', 'B'] as const) {
    for (let f = 0; f < 6; f++) {
      if ((cube === 'A' && f === 0) || (cube === 'B' && f === 3)) continue;
      for (let d = 0; d < 4; d++) {
        const dir = d as LocalEdgeDir;
        for (let t = 0; t < safeN; t++) {
          const u = dir === 0 ? safeN - 1 : dir === 2 ? 0 : t;
          const v = dir === 1 ? safeN - 1 : dir === 3 ? 0 : t;
          outerBorderChecks++;
          const fwd = stepCoupled2x1OuterSkinO1(cube, f, u, v, dir, safeN);
          const opp = ((fwd.dir + 2) % 4) as LocalEdgeDir;
          const back = stepCoupled2x1OuterSkinO1(fwd.cube, fwd.face, fwd.u, fwd.v, opp, safeN);
          const origOpp = ((dir + 2) % 4) as LocalEdgeDir;
          if (
            back.cube !== cube ||
            back.face !== f ||
            back.u !== u ||
            back.v !== v ||
            back.dir !== origOpp
          ) {
            outerBrokenEdges++;
          }
        }
      }
    }
  }

  // 2. Ciclo completo de dipolo (20*N) + ciclo completo de sincronía (1260)
  const simLoop = createCoupledDipoleKirchhoffState(safeN, 6);
  const dipoleLoopTicks = 20 * safeN;
  stepCoupledDipoleKirchhoffState(simLoop, dipoleLoopTicks);

  const countBits = (mask: number) => [0, 1, 2, 3, 4, 5].reduce((a, b) => a + ((mask >> b) & 1), 0);
  const northOuterFacesVisited =
    countBits(simLoop.northBranch.visitedOuterMaskA) +
    countBits(simLoop.northBranch.visitedOuterMaskB);
  const southOuterFacesVisited =
    countBits(simLoop.southBranch.visitedOuterMaskA) +
    countBits(simLoop.southBranch.visitedOuterMaskB);
  const returnedExact20N =
    simLoop.northBranch.cube === 'A' &&
    simLoop.northBranch.face === 2 &&
    simLoop.northBranch.u === safeN - 1 &&
    simLoop.northBranch.v === Math.floor(safeN / 2) &&
    simLoop.southBranch.cube === 'A' &&
    simLoop.southBranch.face === 2 &&
    simLoop.southBranch.u === safeN - 1 &&
    simLoop.southBranch.v === Math.floor(safeN / 2);

  const sim1260 = createCoupledDipoleKirchhoffState(safeN, 6);
  stepCoupledDipoleKirchhoffState(sim1260, 1260);
  const internalMassDelta1260 = sim1260.currentInternalLoad - sim1260.initialInternalLoad;
  const internalCellsPerCube = sim1260.internalCellsPerCube;
  const classicN3CellsPerCube = sim1260.classicVolumeCellsPerCube;
  const volumeCompactionRatio = classicN3CellsPerCube / internalCellsPerCube;

  const allPassed =
    outerBrokenEdges === 0 &&
    returnedExact20N &&
    northOuterFacesVisited === 10 &&
    southOuterFacesVisited === 10 &&
    sim1260.kirchhoffBalanceDelta === 0 &&
    sim1260.kirchhoffSplitsCount > 1 &&
    internalMassDelta1260 === 0 &&
    sim1260.internalOffAxisCollisions === 0 &&
    sim1260.emptyAxisSwaps > 0;

  return {
    n: safeN,
    outerBorderChecks,
    outerBrokenEdges,
    dipoleLoopTicks,
    northOuterFacesVisited,
    southOuterFacesVisited,
    kirchhoffBalanceDelta: sim1260.kirchhoffBalanceDelta,
    kirchhoffNodesHit: sim1260.kirchhoffSplitsCount,
    internalMassDelta1260,
    internalOffAxisCollisions1260: sim1260.internalOffAxisCollisions,
    emptyAxisSwaps1260: sim1260.emptyAxisSwaps,
    internalCellsPerCube,
    classicN3CellsPerCube,
    volumeCompactionRatio,
    allPassed,
  };
}

// ============================================================================
// TOROIDE DIPOLAR: NÚCLEO PAR m³ + CAPA IMPAR (m+1)³ + CINTURÓN 6(m+1)
// ============================================================================

export type TorusCapSector = 'CORE' | 'CAP_PLUS' | 'CAP_MINUS' | 'BELT';

export interface TorusLobeStream {
  readonly id: 0 | 1 | 2;
  readonly axisName: 'X' | 'Y' | 'Z';
  loadQ: number;
  x: number;
  y: number;
  z: number;
  inSpine: boolean;
  trail: Array<{ x: number; y: number; z: number; inSpine: boolean; polarity: 1 | -1 }>;
}

export interface TorusDiagStream {
  readonly id: number;
  readonly diagIdx: 0 | 1 | 2 | 3;
  readonly lobeIdx: 0 | 1 | 2;
  readonly label: string;
  loadQ: number;
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  inSpine: boolean;
  trail: Array<{
    x: number;
    y: number;
    z: number;
    vx?: number;
    vy?: number;
    vz?: number;
    inSpine: boolean;
    swapPulsed?: boolean;
    polarity: 1 | -1;
    stageIdx: number;
  }>;
}

export interface TorusOddCapState {
  m: number; // Par: 2, 4, 6, 8
  oddSide: number; // m + 1
  outerSide: number; // m + 2
  coreCells: number; // m^3
  oddCapCells: number; // (m+1)^3 - m^3 = 3m^2 + 3m + 1
  beltCells: number; // 6*(m+1)
  reservoir343Cells: number; // 343 - m^3 dentro del límite 7^3
  spineSteps: number; // m + 1
  lobeOuterSteps: number; // 3 * (m + 1)
  torusPeriodTicks: number; // 4 * (m + 1)
  pendulumFullPeriodTicks: number; // 8 * (m + 1)
  totalChargeQ: number;
  pendulumEnabled: boolean;
  breathingMode: boolean;
  axisCount: 1 | 2 | 4 | 11;
  breathingStageIdx: number; // 0..5: 2(+) -> 4(+) -> 6(+) -> 6(-) -> 4(-) -> 2(-)
  stageTickCount: number;
  tickCount: number;
  polarity: 1 | -1;
  coreLoad: number;
  capPlusLoad: number;
  capMinusLoad: number;
  beltLoad: number;
  reservoirLoad343: number;
  initialTotalLoad: number;
  currentTotalLoad: number;
  pendulumSwingsCount: number;
  dipoleMomentAccum: number;
  lecturaBStepIdx: number; // 0..7 en recorrido lineal continuo n/8
  containerStepK: number; // 1..11 para isomorfismo 101 / 1001
  /** Matriz plana 8x8x8 = 512 celdas × 9 bytes (4.608 bytes totales), cubo quieto a 0° */
  readonly voxelBuffer8: Uint8Array;
  readonly voxelView8: DataView;
  initialVoxelLoad8: number;
  currentVoxelLoad8: number;
  vortexCycle67Tick: number; // 0..66 sobre secuencia cerrada de 68 estados (t=67 retorna exacto a (3,3,3))
  vortexMaxManhattanStep: number;
  vortexJumpsGt1Count: number;
  f6SwapsCount: number;
  vortexTensionNorm: number; // (8 - |mA - mB|) / 8; >= 0.63 activa Campo 15/8 en Desborde 6/7
  vortexWaistRadiusEighths: number; // 1 (Baja Tensión) o 3 (Campo 15/8: 1 + 2 soportes)
  vortexWaistFloatEighths: number; // 1 o 3 en octavos enteros
  vortexCampo15Active: boolean;
  vortexHourglassS: number; // posición normalizada [-1..+1] en el eje poloidal
  vortexMA: number; // capa fractal activa de A: 2, 4, 6 u 8
  vortexMB: number; // capa fractal dual de B: 8, 6, 4 o 2 (mA + mB = 10)
  vortexRotA: number; // siempre 0° (cubo quieto, cero rotación flotante)
  vortexRotB: number; // siempre 0° (cubo quieto, cero rotación flotante)
  vortexStation142857: number; // estación activa del rotor 1-4-2-8-5-7
  vortexFaceAxis: string; // cara asociada en CUBE_FACES_META (+X,+Y,+Z,-X,-Y,-Z)
  capa7PressureLoad: number; // presión entera acumulada en Espacio 7
  capa7PeakPressure: number; // presión máxima esperada
  capa7PhaseName: string;
  capa7QuadDirIdx: number; // índice 0..5 en ciclo 142857
  keplerInnerPeriodR2: number; // T = 3 en R = 2 -> 3²/2³ = 9/8 exacto
  keplerOuterPeriodR8: number; // T = 24 en R = 8 -> 24²/8³ = 9/8 exacto
  keplerRatioNum: number; // 9
  keplerRatioDen: number; // 8
  masterCycle1008Tick: number; // 0..1007 (2 × 504)
  masterCycle4032Tick: number; // 0..4031 (8 × 504 = mcm(56,63,64))
  transitStateCode: 0 | 54 | 55 | 56; // Respiro 54 → 55 (v=0 en F6) → 56
  celda0VelocityZero: boolean; // true durante 1 tick en estado 55 (F6)
  f7GuardBytesZero: boolean; // invariante F7 = 0x00 (Estátor {3,6,9} "El Silencio")
  statorDigits: readonly [3, 6, 9];
  rotorMirrorPair: string; // '1↔8' | '4↔5' | '2↔7'
  activeSwitchMode: 'FLUJO_ROTOR' | 'SOSTEN_3_7' | 'DESBORDE_6_7' | 'TRANSITO_F6_55';
  verticalStaffLevel: number; // 1..9 (5 líneas + 4 espacios = 9)
  respiro55Count: number;
  sosten37Hits: number;
  desborde67Hits: number;
  /** Empaquetado canónico 4 × 108 B = 432 B (12 filas × 9 columnas C1..C9 en Uint8Array) */
  readonly molecule432: Uint8Array;
  readonly transit432State: Uint8Array;
  readonly transit432Packet: Uint8Array;
  readonly transit432ColIdx: Uint8Array;
  readonly transit432SupToInf: Uint8Array;
  initialLoad432B: number;
  currentLoad432B: number;
  xyLoad432B: number;
  zLoad432B: number;
  f6TransitLoad432B: number;
  f7Guard432Zero: boolean;
  clockC9Mod7: number;
  molecule432SwapsCount: number;
  last432GateMode: 'C3_XY' | 'C6_Z_F6_55' | 'F6_56_SWAP' | 'C9_RELOJ';
  last432SwapFired: boolean;
  lobes: [TorusLobeStream, TorusLobeStream, TorusLobeStream];
  streams: TorusDiagStream[];
}

export interface LecturaBN8Step {
  readonly n: number; // 1..8
  readonly axis: 'X' | 'Y' | 'Z';
  readonly decDigits: string;
  readonly decLen: number; // 3, 2, 3, 1, 3, 2, 3, 0
  readonly role: string;
  readonly from: readonly [number, number, number];
  readonly to: readonly [number, number, number];
}

// 1 solo trazo continuo sin levantar el lápiz y sin repetir arista (8 aristas únicas, ciclo cerrado):
// n=1,3,5,7 (longitud 3) = eje X; n=2,6 (longitud 2) = eje Y; n=4 (longitud 1, centro 0.5) y n=8 (cierre 1) = eje Z
export const LECTURA_B_N8_STEPS: readonly LecturaBN8Step[] = [
  { n: 1, axis: 'X', decDigits: '125', decLen: 3, role: '1/8 · Entrada X', from: [-1, -1, -1], to: [1, -1, -1] },
  { n: 2, axis: 'Y', decDigits: '25', decLen: 2, role: '2/8 · Paso Y', from: [1, -1, -1], to: [1, 1, -1] },
  { n: 3, axis: 'X', decDigits: '375', decLen: 3, role: '3/8 · 3er espacio (muro 3)', from: [1, 1, -1], to: [-1, 1, -1] },
  { n: 4, axis: 'Z', decDigits: '5', decLen: 1, role: '4/8 = 0.5 · Cruce Z ("1" dec)', from: [-1, 1, -1], to: [-1, 1, 1] },
  { n: 5, axis: 'X', decDigits: '625', decLen: 3, role: '5/8 · Espejo X+', from: [-1, 1, 1], to: [1, 1, 1] },
  { n: 6, axis: 'Y', decDigits: '75', decLen: 2, role: '6/8 · Espejo Y+', from: [1, 1, 1], to: [1, -1, 1] },
  { n: 7, axis: 'X', decDigits: '875', decLen: 3, role: '7/8 · Límite 7/7', from: [1, -1, 1], to: [-1, -1, 1] },
  { n: 8, axis: 'Z', decDigits: '1', decLen: 0, role: '8/8 = 1 · Cierre y salto', from: [-1, -1, 1], to: [-1, -1, -1] },
];

export interface BinaryContainerIsomorphismRow {
  k: number;
  div101Period4: string;
  div101Left2: string;
  div101Right2: string;
  div101Sum: number; // siempre 18 para k=1..100
  div1001Period6: string;
  div1001Left3: string;
  div1001Right3: string;
  div1001Sum: number; // siempre 27 para k=1..1000
  div10001Sum: number; // siempre 36 para k=1..10000
  bin1001Left3: string; // 3 bits (000..111)
  bin1001Right3: string; // complemento bit a bit (111..000)
}

export function evalBinaryContainerIsomorphism(k: number): BinaryContainerIsomorphismRow {
  const safeK = Math.max(1, Math.min(100, Math.floor(k)));
  const sumDigits = (s: string) => s.split('').reduce((acc, ch) => acc + Number(ch), 0);

  const l2 = String(safeK - 1).padStart(2, '0');
  const r2 = String(100 - safeK).padStart(2, '0');
  const p4 = `${l2}${r2}`;

  const l3 = String(safeK - 1).padStart(3, '0');
  const r3 = String(1000 - safeK).padStart(3, '0');
  const p6 = `${l3}${r3}`;

  const l4 = String(safeK - 1).padStart(4, '0');
  const r4 = String(10000 - safeK).padStart(4, '0');
  const p8 = `${l4}${r4}`;

  const k8 = (safeK - 1) % 8;
  const binL = k8.toString(2).padStart(3, '0');
  const binR = (7 - k8).toString(2).padStart(3, '0');

  return {
    k: safeK,
    div101Period4: `0,${p4}`,
    div101Left2: l2,
    div101Right2: r2,
    div101Sum: sumDigits(p4),
    div1001Period6: `0,${p6}`,
    div1001Left3: l3,
    div1001Right3: r3,
    div1001Sum: sumDigits(p6),
    div10001Sum: sumDigits(p8),
    bin1001Left3: binL,
    bin1001Right3: binR,
  };
}

export const BREATHING_STAGES_343: ReadonlyArray<{ m: number; polarity: 1 | -1; label: string }> = [
  { m: 2, polarity: 1, label: '2³ (8) → muro 3³ (27) · Expande +' },
  { m: 4, polarity: 1, label: '4³ (64) → muro 5³ (125) · Expande +' },
  { m: 6, polarity: 1, label: '6³ (216) → límite 7³ (343) · Cristaliza' },
  { m: 6, polarity: -1, label: 'Rebote 7³ → 6³ (216) · Contrae -' },
  { m: 4, polarity: -1, label: '4³ (64) ← muro 5³ · Contrae -' },
  { m: 2, polarity: -1, label: '2³ (8) ← muro 3³ · Contrae -' },
];

export function classifyTorusWrapperCell(
  ix: number,
  iy: number,
  iz: number,
  m: number
): TorusCapSector {
  const inCore =
    ix >= 1 && ix <= m && iy >= 1 && iy <= m && iz >= 1 && iz <= m;
  if (inCore) return 'CORE';
  if (ix >= 1 && iy >= 1 && iz >= 1) return 'CAP_PLUS';
  if (ix <= m && iy <= m && iz <= m) return 'CAP_MINUS';
  return 'BELT';
}

const DIAG_AXES_SIGN: readonly [number, number, number][] = [
  [1, 1, 1],
  [-1, 1, 1],
  [1, -1, 1],
  [-1, -1, 1],
];

const INV_SQRT6 = 1 / Math.sqrt(6);
const LOBE_ORTHO_DIRS: readonly [number, number, number][] = [
  [2 * INV_SQRT6, -INV_SQRT6, -INV_SQRT6],
  [-INV_SQRT6, 2 * INV_SQRT6, -INV_SQRT6],
  [-INV_SQRT6, -INV_SQRT6, 2 * INV_SQRT6],
];

function buildOrthoDirsForDiag(diagIdx: 0 | 1 | 2 | 3): readonly [number, number, number][] {
  if (diagIdx === 0) return LOBE_ORTHO_DIRS;
  const ax = DIAG_AXES_SIGN[diagIdx];
  const len = Math.sqrt(3);
  const n: [number, number, number] = [ax[0] / len, ax[1] / len, ax[2] / len];
  const ref: [number, number, number] = [1, 0, 0];
  let u: [number, number, number] = [
    n[1] * ref[2] - n[2] * ref[1],
    n[2] * ref[0] - n[0] * ref[2],
    n[0] * ref[1] - n[1] * ref[0],
  ];
  const uLen = Math.hypot(u[0], u[1], u[2]) || 1;
  u = [u[0] / uLen, u[1] / uLen, u[2] / uLen];
  const v: [number, number, number] = [
    n[1] * u[2] - n[2] * u[1],
    n[2] * u[0] - n[0] * u[2],
    n[0] * u[1] - n[1] * u[0],
  ];
  const triCoeffs: ReadonlyArray<readonly [number, number]> = [
    [1, 0],
    [-0.5, 0.8660254037844386],
    [-0.5, -0.8660254037844386],
  ];
  return triCoeffs.map(([cu, cv]) => [
    cu * u[0] + cv * v[0],
    cu * u[1] + cv * v[1],
    cu * u[2] + cv * v[2],
  ] as [number, number, number]);
}

function evalDiagParabolic3D(
  diagIdx: 0 | 1 | 2 | 3,
  lobeId: 0 | 1 | 2,
  phaseInCycle: number,
  m: number,
  polarity: 1 | -1,
  breathingMode: boolean
): { x: number; y: number; z: number; inSpine: boolean } {
  const spineSteps = m + 1;
  const outerSteps = 3 * (m + 1);
  // En respiración automática 2->4->6->7, escala física respecto al techo límite 7^3
  const rOuter = breathingMode ? (m + 0.5) / 7 : (m + 0.5) / (m + 2);
  const p = polarity;
  const ax = DIAG_AXES_SIGN[diagIdx];

  if (phaseInCycle < spineSteps) {
    const t = spineSteps <= 1 ? 0 : phaseInCycle / spineSteps;
    const coord = p * rOuter * (1 - 2 * t);
    return { x: ax[0] * coord, y: ax[1] * coord, z: ax[2] * coord, inSpine: true };
  }

  const u = (phaseInCycle - spineSteps) / Math.max(1, outerSteps);
  const base = p * rOuter * (-1 + 2 * u);
  const arch = 4 * u * (1 - u) * 1.16 * rOuter;
  const dirs = buildOrthoDirsForDiag(diagIdx);
  const v = dirs[lobeId];
  const maxBound = breathingMode ? Math.min(0.98, (m + 1) / 7) : 0.96;
  const clamp = (val: number) => Math.max(-maxBound, Math.min(maxBound, val));

  return {
    x: clamp(ax[0] * base + arch * v[0]),
    y: clamp(ax[1] * base + arch * v[1]),
    z: clamp(ax[2] * base + arch * v[2]),
    inSpine: false,
  };
}

function evalLecturaBSingleStroke3D(
  phaseInCycle: number,
  torusPeriodTicks: number,
  m: number,
  polarity: 1 | -1,
  breathingMode: boolean
): { x: number; y: number; z: number; inSpine: boolean; stepIdx: number } {
  const rShell = breathingMode ? (m + 0.5) / 7 : (m + 0.5) / (m + 2);
  const progress = Math.max(0, Math.min(0.999999, phaseInCycle / Math.max(1, torusPeriodTicks)));
  const scaled = progress * 8;
  const stepIdx = Math.floor(scaled) % 8;
  const t = scaled - stepIdx;
  const edge = LECTURA_B_N8_STEPS[stepIdx];
  const p = polarity;

  return {
    x: p * rShell * (edge.from[0] + (edge.to[0] - edge.from[0]) * t),
    y: p * rShell * (edge.from[1] + (edge.to[1] - edge.from[1]) * t),
    z: p * rShell * (edge.from[2] + (edge.to[2] - edge.from[2]) * t),
    // En 4/8 (stepIdx 3) y 8/8 (stepIdx 7) realiza el cruce de eje Z
    inSpine: stepIdx === 3 || stepIdx === 7,
    stepIdx,
  };
}

// Vórtice discreto puro 2↔8 (cero irracionales, extremos R=2/T=3 y R=8/T=24 con T²/R³ = 9/8 exacto):
// Conmuta entre hemisferios cruzando por F6 (54 → 55 con v=0 durante 1 tick → 56) con guarda F7 = 0x00 ({3,6,9}).
export const COUNTER_STAGES_2_8: ReadonlyArray<{
  mA: number;
  mB: number;
  polA: 1 | -1;
  polB: 1 | -1;
  label: string;
}> = [
  { mA: 2, mB: 8, polA: 1, polB: -1, label: 'A: 2³ (T=3) · B: 8³ (T=24) · T²/R³ = 9/8' },
  { mA: 2, mB: 8, polA: 1, polB: -1, label: 'El Sostén 3/7 (MI→FA) · F6 estabiliza flujo' },
  { mA: 2, mB: 8, polA: 1, polB: -1, label: 'El Desborde 6/7 (54/63) · Campo 15/8 activo' },
  { mA: 2, mB: 8, polA: 1, polB: -1, label: 'Respiro F6 (Estado 55 · v=0) · Guarda F7 = 0x00' },
  { mA: 8, mB: 2, polA: -1, polB: 1, label: '55→56: A: 8³ (T=24) · B: 2³ (T=3) · T²/R³ = 9/8' },
  { mA: 8, mB: 2, polA: -1, polB: 1, label: 'El Sostén 3/7 (MI→FA) · Hemisferio invertido' },
  { mA: 8, mB: 2, polA: -1, polB: 1, label: 'El Desborde 6/7 (54/63) · Campo 15/8 activo' },
  { mA: 8, mB: 2, polA: -1, polB: 1, label: 'Respiro F6 (Estado 55 · v=0) · Reinyección 7→1' },
];

export const CLOSED_CRYSTAL_BINARIES: ReadonlyArray<{
  bits: string;
  dec: number;
  period: string;
}> = [
  { bits: '11', dec: 3, period: '01' },
  { bits: '111', dec: 7, period: '001' },
  { bits: '1111', dec: 15, period: '0001' },
  { bits: '11111', dec: 31, period: '00001' },
];

export const STATOR_369_DIGITS: readonly [3, 6, 9] = [3, 6, 9];
const STATIONS_142857: readonly number[] = [1, 4, 2, 8, 5, 7];
const FACES_142857: readonly string[] = ['+X', '+Y', '+Z', '-X', '-Y', '-Z'];
const MIRROR_PAIR_142857: readonly string[] = ['1↔8', '4↔5', '2↔7', '8↔1', '5↔4', '7↔2'];

export const VORTEX_8X8X8_CELLS = 512;
export const VORTEX_8X8X8_BYTES = VORTEX_8X8X8_CELLS * VOXEL9_BYTES; // 4.608 bytes
export const VORTEX_CYCLE_STEPS = 67; // 68 estados (0..67), cierre exacto en (3,3,3)

type VoxelPt3 = readonly [number, number, number];

// Celdas fijas del Estátor F7 = 0x00 (coordenadas en {0, 3, 6} nunca pisadas por A, B ni C)
export const F7_STATOR_GUARD_CELLS: readonly VoxelPt3[] = [
  [0, 3, 6],
  [3, 0, 6],
  [6, 3, 0],
];

export function getVortex8CellOffset(x: number, y: number, z: number): number {
  return (((z & 7) << 6) | ((y & 7) << 3) | (x & 7)) * VOXEL9_BYTES;
}

export function voxel8ToNorm3D(x: number, y: number, z: number): { x: number; y: number; z: number } {
  return {
    x: (x - 3.5) / 4,
    y: (y - 3.5) / 4,
    z: (z - 3.5) / 4,
  };
}

function appendManhattanSteps(
  path: Array<[number, number, number]>,
  dx: number,
  dy: number,
  dz: number,
  steps: number
): void {
  for (let i = 0; i < steps; i++) {
    const prev = path[path.length - 1];
    path.push([prev[0] + dx, prev[1] + dy, prev[2] + dz]);
  }
}

function buildVortexPathA68(): readonly VoxelPt3[] {
  const path: Array<[number, number, number]> = [[3, 3, 3]];
  // 0 -> 5: Anillo 2^3 ([3..4]^3) (3,3,3) -> (4,4,4) en 5 pasos unitarios
  appendManhattanSteps(path, 1, 0, 0, 1);
  appendManhattanSteps(path, 0, 1, 0, 1);
  appendManhattanSteps(path, -1, 0, 0, 1);
  appendManhattanSteps(path, 0, 0, 1, 1);
  appendManhattanSteps(path, 1, 0, 0, 1);
  // 5 -> 8: Puente 2^3 -> 4^3 por vértice ancla (4,4,4) -> (5,5,5)
  appendManhattanSteps(path, 1, 0, 0, 1);
  appendManhattanSteps(path, 0, 1, 0, 1);
  appendManhattanSteps(path, 0, 0, 1, 1);
  // 8 -> 23: Anillo 4^3 ([2..5]^3) (5,5,5) -> (2,2,2) en 15 pasos unitarios
  appendManhattanSteps(path, -1, 0, 0, 3);
  appendManhattanSteps(path, 0, -1, 0, 3);
  appendManhattanSteps(path, 1, 0, 0, 3);
  appendManhattanSteps(path, 0, 0, -1, 3);
  appendManhattanSteps(path, -1, 0, 0, 3);
  // 23 -> 26: Puente 4^3 -> 6^3 por vértice ancla (2,2,2) -> (1,1,1)
  appendManhattanSteps(path, -1, 0, 0, 1);
  appendManhattanSteps(path, 0, -1, 0, 1);
  appendManhattanSteps(path, 0, 0, -1, 1);
  // 26 -> 51: Anillo 6^3 ([1..6]^3) (1,1,1) -> (6,6,6) en 25 pasos unitarios
  appendManhattanSteps(path, 1, 0, 0, 5);
  appendManhattanSteps(path, 0, 1, 0, 5);
  appendManhattanSteps(path, -1, 0, 0, 5);
  appendManhattanSteps(path, 0, 0, 1, 5);
  appendManhattanSteps(path, 1, 0, 0, 5);
  // 51 -> 54: Salida a Espacio 7 (8^3) (6,6,6) -> (7,7,7) en 3 pasos unitarios
  appendManhattanSteps(path, 1, 0, 0, 1);
  appendManhattanSteps(path, 0, 1, 0, 1);
  appendManhattanSteps(path, 0, 0, 1, 1);
  // 54 -> 55: Pausa v = 0 en F6 (estado 55) + SWAP Int16 D+/D- en eje vacío central
  appendManhattanSteps(path, 0, 0, 0, 1);
  // 55 -> 67: Retorno escalonado por Espacio 7 (7,7,7)->(6,6,6)->(5,5,5)->(4,4,4)->(3,3,3) en 12 pasos
  for (let k = 0; k < 4; k++) {
    appendManhattanSteps(path, -1, 0, 0, 1);
    appendManhattanSteps(path, 0, -1, 0, 1);
    appendManhattanSteps(path, 0, 0, -1, 1);
  }
  return path;
}

function buildVortexPathC68(): readonly VoxelPt3[] {
  const path: Array<[number, number, number]> = [[1, 4, 4]];
  // Lectura A — 4 espiras poloidales alrededor del eje vacío X (garganta [3..4]² ↔ Espacio 7 [0..7]³)
  // Espira 1 (+Y, z=4, x=1..6): garganta -> pared y=7 -> retorno Espacio 7 -> cruce garganta (17 pasos)
  appendManhattanSteps(path, 1, 0, 0, 5); // (6,4,4) t=5
  appendManhattanSteps(path, 0, 1, 0, 3); // (6,7,4) t=8
  appendManhattanSteps(path, -1, 0, 0, 5); // (1,7,4) t=13
  appendManhattanSteps(path, 0, -1, 0, 4); // (1,3,4) t=17
  // Espira 2 (+Z, y=3, x=1..5): garganta -> pared z=7 -> retorno Espacio 7 -> cruce garganta (15 pasos)
  appendManhattanSteps(path, 1, 0, 0, 4); // (5,3,4) t=21
  appendManhattanSteps(path, 0, 0, 1, 3); // (5,3,7) t=24
  appendManhattanSteps(path, -1, 0, 0, 4); // (1,3,7) t=28
  appendManhattanSteps(path, 0, 0, -1, 4); // (1,3,3) t=32
  // Espira 3 (-Y, z=3, x=1..6): garganta -> pared y=0 -> retorno Espacio 7 -> cruce garganta (17 pasos)
  appendManhattanSteps(path, 1, 0, 0, 5); // (6,3,3) t=37
  appendManhattanSteps(path, 0, -1, 0, 3); // (6,0,3) t=40
  appendManhattanSteps(path, -1, 0, 0, 5); // (1,0,3) t=45
  appendManhattanSteps(path, 0, 1, 0, 4); // (1,4,3) t=49
  // Espira 4 (-Z, y=4, x=1..6): salida a Espacio 7 (z=0), pausa F6 (v=0 en t=54->55) y cierre 12 pasos
  appendManhattanSteps(path, 0, 0, -1, 3); // (1,4,0) t=52
  appendManhattanSteps(path, 1, 0, 0, 2); // (3,4,0) t=54
  appendManhattanSteps(path, 0, 0, 0, 1); // (3,4,0) t=55 (pausa F6 v=0)
  appendManhattanSteps(path, 1, 0, 0, 3); // (6,4,0) t=58
  appendManhattanSteps(path, 0, 0, 1, 3); // (6,4,3) t=61
  appendManhattanSteps(path, -1, 0, 0, 5); // (1,4,3) t=66
  appendManhattanSteps(path, 0, 0, 1, 1); // (1,4,4) t=67 cierre exacto
  return path;
}

export const VORTEX_PATH_A_68: readonly VoxelPt3[] = buildVortexPathA68();
export const VORTEX_PATH_B_68: readonly VoxelPt3[] = VORTEX_PATH_A_68.map(
  ([x, y, z]) => [7 - x, 7 - y, 7 - z] as const
);
export const VORTEX_PATH_C_68: readonly VoxelPt3[] = buildVortexPathC68();

function initVortex8Buffer(voxelBuffer8: Uint8Array, voxelView8: DataView): number {
  voxelBuffer8.fill(0);
  let totalLoad = 0;
  for (let z = 0; z < 8; z++) {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const isF7Guard = F7_STATOR_GUARD_CELLS.some(
          ([gx, gy, gz]) => gx === x && gy === y && gz === z
        );
        if (isF7Guard) continue; // F7 = 0x00 intacto en los 9 bytes
        const off = getVortex8CellOffset(x, y, z);
        const isDPlus = y === z;
        const isDMinus = y === 7 - z;
        const zLoad = isDPlus ? 12 : isDMinus ? 18 : 6 + ((x ^ y ^ z) & 3);
        voxelView8.setInt16(off + OFF_X, x, true);
        voxelView8.setInt16(off + OFF_Y, y, true);
        voxelView8.setInt16(off + OFF_Z, zLoad, true);
        voxelBuffer8[off + OFF_MATERIAL] = isDPlus ? 1 : isDMinus ? 2 : 3;
        voxelBuffer8[off + OFF_DENSIDAD] = 7;
        voxelBuffer8[off + OFF_FASE] = (x + y + z) % 7;
        totalLoad += zLoad;
      }
    }
  }
  return totalLoad;
}

function verifyF7GuardZero(voxelBuffer8: Uint8Array): boolean {
  for (const [gx, gy, gz] of F7_STATOR_GUARD_CELLS) {
    const off = getVortex8CellOffset(gx, gy, gz);
    for (let b = 0; b < VOXEL9_BYTES; b++) {
      if (voxelBuffer8[off + b] !== 0) return false;
    }
  }
  return true;
}

function sumVortex8Load(voxelView8: DataView): number {
  let total = 0;
  for (let i = 0; i < VORTEX_8X8X8_CELLS; i++) {
    total += voxelView8.getInt16(i * VOXEL9_BYTES + OFF_Z, true);
  }
  return total;
}

function transferVortex8VoxelLoad(
  voxelView8: DataView,
  fromPt: VoxelPt3,
  toPt: VoxelPt3,
  amount = 2
): void {
  if (fromPt[0] === toPt[0] && fromPt[1] === toPt[1] && fromPt[2] === toPt[2]) return;
  const srcOff = getVortex8CellOffset(fromPt[0], fromPt[1], fromPt[2]);
  const dstOff = getVortex8CellOffset(toPt[0], toPt[1], toPt[2]);
  const srcVal = voxelView8.getInt16(srcOff + OFF_Z, true);
  const dstVal = voxelView8.getInt16(dstOff + OFF_Z, true);
  const delta = Math.max(0, Math.min(amount, srcVal));
  if (delta === 0) return;
  voxelView8.setInt16(srcOff + OFF_Z, srcVal - delta, true);
  voxelView8.setInt16(dstOff + OFF_Z, dstVal + delta, true);
}

function swapCrossLaminasDPlusDMinus(voxelView8: DataView): void {
  // Intercambio SWAP exacto en el eje vacío central (w=3 y w=4) entre láminas cruzadas D+ (y=z) y D- (y=7-z)
  for (let u = 1; u <= 6; u++) {
    for (const w of [3, 4] as const) {
      const offPlus = getVortex8CellOffset(u, w, w);
      const offMinus = getVortex8CellOffset(u, w, 7 - w);
      const zP = voxelView8.getInt16(offPlus + OFF_Z, true);
      const zM = voxelView8.getInt16(offMinus + OFF_Z, true);
      voxelView8.setInt16(offPlus + OFF_Z, zM, true);
      voxelView8.setInt16(offMinus + OFF_Z, zP, true);
    }
  }
}

export const CANON108_ROWS = 12;
export const CANON108_COLS = 9;
export const CANON108_CONTAINER_BYTES = 108;
export const CANON432_QUADRANTS = 4;
export const CANON432_BYTES = 432;
export const CANON108_XY_ROWS: readonly number[] = [1, 2, 3, 8, 9, 10]; // F2..F4 + F9..F11 = 54 B (27|27 por C5)
export const CANON108_Z_ROWS: readonly number[] = [0, 4, 7, 11]; // F1, F5, F8, F12 = 36 B anclaje Z
export const CANON108_F6_ROW = 5;
export const CANON108_F7_ROW = 6;
export const CANON108_ACTIVE_COLS: readonly number[] = [0, 1, 3, 4, 6, 7]; // C1-C2, C4-C5, C7-C8
export const CANON108_COL_C3_GATE_XY = 2;
export const CANON108_COL_C6_GATE_Z = 5;
export const CANON108_COL_C9_CLOCK7 = 8;

function initCanonical432Buffer(buf432: Uint8Array): void {
  buf432.fill(0);
  for (let q = 0; q < CANON432_QUADRANTS; q++) {
    const qBase = q * CANON108_CONTAINER_BYTES;
    for (let r = 0; r < CANON108_ROWS; r++) {
      if (r === CANON108_F7_ROW) continue; // F7 = 0x00 en los 9 bytes
      const rOff = qBase + r * CANON108_COLS;
      buf432[rOff + CANON108_COL_C9_CLOCK7] = (q + r) % 7;
      if (r === CANON108_F6_ROW) continue; // F6 inicia vacío (z = 0)
      const valPerCol = r === 4 || r === 7 ? 9 : 6; // F5/F8 en Techo 54 (6*9=54); resto 36 (6*6=36) -> 396/contenedor
      for (const col of CANON108_ACTIVE_COLS) {
        buf432[rOff + col] = valPerCol;
      }
    }
  }
}

function measureCanonical432Buffer(buf432: Uint8Array): {
  totalLoad: number;
  xyLoad: number;
  zLoad: number;
  f6Load: number;
  f7ByteSum: number;
} {
  let xyLoad = 0;
  let zLoad = 0;
  let f6Load = 0;
  let f7ByteSum = 0;

  for (let q = 0; q < CANON432_QUADRANTS; q++) {
    const qBase = q * CANON108_CONTAINER_BYTES;
    for (let r = 0; r < CANON108_ROWS; r++) {
      const rOff = qBase + r * CANON108_COLS;
      if (r === CANON108_F7_ROW) {
        for (let c = 0; c < CANON108_COLS; c++) f7ByteSum += buf432[rOff + c];
        continue;
      }
      let rowSum = 0;
      for (const col of CANON108_ACTIVE_COLS) rowSum += buf432[rOff + col];
      if (r === CANON108_F6_ROW) {
        f6Load += rowSum;
      } else if (r === 0 || r === 4 || r === 7 || r === 11) {
        zLoad += rowSum;
      } else {
        xyLoad += rowSum;
      }
    }
  }

  return {
    totalLoad: xyLoad + zLoad + f6Load,
    xyLoad,
    zLoad,
    f6Load,
    f7ByteSum,
  };
}

export function measureCanonical432Quadrants(buf432: Uint8Array): [number, number, number, number] {
  const loads: [number, number, number, number] = [0, 0, 0, 0];
  for (let q = 0; q < CANON432_QUADRANTS; q++) {
    const qBase = q * CANON108_CONTAINER_BYTES;
    let sum = 0;
    for (let r = 0; r < CANON108_ROWS; r++) {
      if (r === CANON108_F7_ROW) continue;
      const rOff = qBase + r * CANON108_COLS;
      for (const col of CANON108_ACTIVE_COLS) sum += buf432[rOff + col];
    }
    loads[q] = sum;
  }
  return loads;
}

const CANON108_SUP_ROWS: readonly number[] = [0, 1, 2, 3]; // F1..F4 -> F5
const CANON108_INF_ROWS: readonly number[] = [8, 9, 10, 11]; // F9..F12 -> F8

function stepCanonical432Tick(
  state: TorusOddCapState,
  tick: number,
  forceF6Pause: boolean,
  allowAllTicksF6 = false
): void {
  const buf = state.molecule432;
  const tState = state.transit432State;
  const tPkt = state.transit432Packet;
  const tCol = state.transit432ColIdx;
  const tDir = state.transit432SupToInf;
  let swapReleasedThisTick = false;
  let enteredF6ThisTick = false;
  let movedXYThisTick = false;

  const qLoads = measureCanonical432Quadrants(buf);
  const maxQ = Math.max(qLoads[0], qLoads[1], qLoads[2], qLoads[3]);
  const minQ = Math.min(qLoads[0], qLoads[1], qLoads[2], qLoads[3]);
  const hasGradient = maxQ - minQ >= 2;

  // Paso A (55 -> 56): liberar paquete retenido 1 tick en F6 hacia hemisferio opuesto o vecino con menor presión (C3)
  for (let q = 0; q < CANON432_QUADRANTS; q++) {
    if (tState[q] === 55) {
      const pkt = tPkt[q];
      const col = tCol[q];
      const toInf = tDir[q] === 1;
      const qNext = (q + 1) % CANON432_QUADRANTS;
      const qPrev = (q + CANON432_QUADRANTS - 1) % CANON432_QUADRANTS;
      const minNbr = qLoads[qNext] <= qLoads[qPrev] ? qNext : qPrev;
      const gradToNbr = qLoads[q] - qLoads[minNbr];
      const dstQ = gradToNbr >= 2 ? minNbr : q;

      const f6Off = q * CANON108_CONTAINER_BYTES + CANON108_F6_ROW * CANON108_COLS;
      const dstBase = dstQ * CANON108_CONTAINER_BYTES;
      const recvOff = dstBase + (toInf ? 7 : 4) * CANON108_COLS; // F8 o F5
      const adjOff = dstBase + (toInf ? 8 : 3) * CANON108_COLS; // F9 o F4

      const f6Cur = buf[f6Off + col];
      const moved = Math.min(pkt, f6Cur);
      buf[f6Off + col] = f6Cur - moved;
      const roomPrimary = 250 - buf[recvOff + col];
      const toPrimary = Math.min(moved, roomPrimary);
      buf[recvOff + col] += toPrimary;
      const remainder = moved - toPrimary;
      if (remainder > 0) {
        buf[adjOff + col] += remainder;
      }
      buf[f6Off + CANON108_COL_C6_GATE_Z] = 0;
      buf[recvOff + CANON108_COL_C6_GATE_Z] = 0;
      if (dstQ !== q) {
        buf[recvOff + CANON108_COL_C3_GATE_XY] = 1;
      }
      buf[f6Off + CANON108_COL_C9_CLOCK7] = (buf[f6Off + CANON108_COL_C9_CLOCK7] + 1) % 7;

      tState[q] = 56;
      tPkt[q] = 0;
      state.molecule432SwapsCount++;
      swapReleasedThisTick = true;
    } else if (tState[q] === 56) {
      tState[q] = 0;
    }
  }

  // Paso B: giro de fase 142857 (6 columnas activas), reloj C9 mod 7, enlace bidireccional XY (C3) y F6 (C6) en los 4 cuadrantes
  const qAct = tick & 3;
  const ronda = tick >> 2;
  const qBase = qAct * CANON108_CONTAINER_BYTES;
  const colIdx = CANON108_ACTIVE_COLS[ronda % CANON108_ACTIVE_COLS.length];

  for (let r = 0; r < CANON108_ROWS; r++) {
    if (r === CANON108_F7_ROW || r === CANON108_F6_ROW) continue;
    const rOff = qBase + r * CANON108_COLS;
    buf[rOff + CANON108_COL_C9_CLOCK7] = (buf[rOff + CANON108_COL_C9_CLOCK7] + 1) % 7;
  }
  state.clockC9Mod7 = buf[qBase + CANON108_COL_C9_CLOCK7];

  // Transferencia planar bidireccional XY via compuerta C3 (F2 <-> F3 o F9 <-> F10)
  const basePairXY = (ronda & 1) === 0 ? 1 : 8;
  const forwardXY = ((ronda >> 1) & 1) === 0;
  let srcRowXY = forwardXY ? basePairXY : basePairXY + 1;
  let dstRowXY = forwardXY ? basePairXY + 1 : basePairXY;
  let srcOffXY = qBase + srcRowXY * CANON108_COLS;
  let dstOffXY = qBase + dstRowXY * CANON108_COLS;
  if (buf[srcOffXY + colIdx] < 2 && buf[dstOffXY + colIdx] >= 2) {
    const tmp = srcRowXY;
    srcRowXY = dstRowXY;
    dstRowXY = tmp;
    srcOffXY = qBase + srcRowXY * CANON108_COLS;
    dstOffXY = qBase + dstRowXY * CANON108_COLS;
  }
  const qXY = Math.min(2, buf[srcOffXY + colIdx], 250 - buf[dstOffXY + colIdx]);
  if (qXY > 0) {
    buf[srcOffXY + colIdx] -= qXY;
    buf[dstOffXY + colIdx] += qXY;
    buf[srcOffXY + CANON108_COL_C3_GATE_XY] = 1;
    buf[dstOffXY + CANON108_COL_C3_GATE_XY] = 1;
    movedXYThisTick = true;
  }

  // Nivelación interna hemisférica por C3 cuando existe gradiente entre cuadrantes (nunca toca F7=0x00)
  if (hasGradient) {
    for (const [hemRows, gateRow] of [
      [CANON108_SUP_ROWS, 4],
      [CANON108_INF_ROWS, 7],
    ] as const) {
      const gateOff = qBase + gateRow * CANON108_COLS;
      const hRow = hemRows[(ronda + Math.floor(ronda / 6)) % hemRows.length];
      const hOff = qBase + hRow * CANON108_COLS;
      if (buf[hOff + colIdx] > buf[gateOff + colIdx]) {
        const d = Math.min(3, Math.floor((buf[hOff + colIdx] - buf[gateOff + colIdx] + 1) / 2));
        buf[hOff + colIdx] -= d;
        buf[gateOff + colIdx] += d;
        buf[hOff + CANON108_COL_C3_GATE_XY] = 1;
      } else if (buf[gateOff + colIdx] > buf[hOff + colIdx] + 4) {
        const d = Math.min(2, buf[gateOff + colIdx] - buf[hOff + colIdx]);
        buf[gateOff + colIdx] -= d;
        buf[hOff + colIdx] += d;
        buf[hOff + CANON108_COL_C3_GATE_XY] = 1;
      }
    }
  }

  // Entrada a esclusa F6 (estado 55, retardo 1 tick v=0 antes de liberar a 56) rotando los 4 cuadrantes (tick % 3 === 1)
  if ((forceF6Pause || allowAllTicksF6 || tick % 3 === 1) && tState[qAct] === 0) {
    let toInf = ((Math.floor(tick / 12) + qAct) & 1) === 0;
    let emitRow = toInf ? 4 : 7; // F5 o F8
    const altRow = toInf ? 7 : 4;
    let emitOff = qBase + emitRow * CANON108_COLS;
    const altOff = qBase + altRow * CANON108_COLS;
    const minPkt = hasGradient ? 1 : 3;
    if (buf[emitOff + colIdx] < minPkt && buf[altOff + colIdx] >= minPkt) {
      toInf = !toInf;
      emitRow = altRow;
      emitOff = altOff;
    }
    const f6Off = qBase + CANON108_F6_ROW * CANON108_COLS;
    const qNextAct = (qAct + 1) % CANON432_QUADRANTS;
    const qPrevAct = (qAct + CANON432_QUADRANTS - 1) % CANON432_QUADRANTS;
    const localGrad = Math.max(0, qLoads[qAct] - Math.min(qLoads[qNextAct], qLoads[qPrevAct]));
    const pktCap = hasGradient ? (localGrad >= 16 ? 6 : localGrad >= 6 ? 3 : Math.max(1, Math.floor(localGrad / 2))) : 3;
    const qZ = Math.min(pktCap, buf[emitOff + colIdx], 250 - buf[f6Off + colIdx]);
    if (qZ > 0) {
      buf[emitOff + colIdx] -= qZ;
      buf[f6Off + colIdx] += qZ;
      buf[emitOff + CANON108_COL_C6_GATE_Z] = 1;
      buf[f6Off + CANON108_COL_C6_GATE_Z] = 1;
      tState[qAct] = 55;
      tPkt[qAct] = qZ;
      tCol[qAct] = colIdx;
      tDir[qAct] = toInf ? 1 : 0;
      enteredF6ThisTick = true;
    }
  }

  state.last432SwapFired = swapReleasedThisTick;
  state.last432GateMode = swapReleasedThisTick
    ? 'F6_56_SWAP'
    : enteredF6ThisTick
    ? 'C6_Z_F6_55'
    : movedXYThisTick
    ? 'C3_XY'
    : 'C9_RELOJ';

  const m432 = measureCanonical432Buffer(buf);
  state.currentLoad432B = m432.totalLoad;
  state.xyLoad432B = m432.xyLoad;
  state.zLoad432B = m432.zLoad;
  state.f6TransitLoad432B = m432.f6Load;
  state.f7Guard432Zero = m432.f7ByteSum === 0;
}

function evalDiscreteVortexState68(
  tickCount: number,
  totalQ: number
): {
  t67: number;
  ptA: VoxelPt3;
  ptB: VoxelPt3;
  ptC: VoxelPt3;
  mA: 2 | 4 | 6 | 8;
  mB: 2 | 4 | 6 | 8;
  polA: 1 | -1;
  polB: 1 | -1;
  stageIdx: number;
  inF6Pause55: boolean;
  justReleased56: boolean;
  transitStateCode: 0 | 54 | 55 | 56;
  activeSwitchMode: 'FLUJO_ROTOR' | 'SOSTEN_3_7' | 'DESBORDE_6_7' | 'TRANSITO_F6_55';
  tensionFilter: TensionFilterEvaluation;
  waistEighths: number;
  sNorm: number;
  pressureLoad: number;
  peakPressure: number;
  phaseName: string;
  quadIdx: number;
  station142857: number;
  faceAxis: string;
  rotorMirrorPair: string;
  verticalStaffLevel: number;
} {
  const t67 = ((tickCount % VORTEX_CYCLE_STEPS) + VORTEX_CYCLE_STEPS) % VORTEX_CYCLE_STEPS;
  const ptA = VORTEX_PATH_A_68[t67];
  const ptB = VORTEX_PATH_B_68[t67];
  const ptC = VORTEX_PATH_C_68[t67];

  let mA: 2 | 4 | 6 | 8 = 2;
  if (t67 <= 5) mA = 2;
  else if (t67 <= 23) mA = 4;
  else if (t67 <= 51) mA = 6;
  else if (t67 <= 58) mA = 8;
  else if (t67 <= 61) mA = 6;
  else if (t67 <= 64) mA = 4;
  else mA = 2;
  const mB = (10 - mA) as 2 | 4 | 6 | 8;

  const isReturnHalf = t67 >= 55;
  const polA: 1 | -1 = isReturnHalf ? -1 : 1;
  const polB: 1 | -1 = isReturnHalf ? 1 : -1;

  const inF6Pause55 = t67 === 55;
  const justReleased56 = tickCount > 0 && t67 === 56;
  const isSosten37 = t67 >= 26 && t67 <= 30;
  const isDesborde67 = t67 >= 52 && t67 <= 54;

  let transitStateCode: 0 | 54 | 55 | 56 = 0;
  let activeSwitchMode: 'FLUJO_ROTOR' | 'SOSTEN_3_7' | 'DESBORDE_6_7' | 'TRANSITO_F6_55' = 'FLUJO_ROTOR';
  if (inF6Pause55) {
    transitStateCode = 55;
    activeSwitchMode = 'TRANSITO_F6_55';
  } else if (isDesborde67) {
    transitStateCode = 54;
    activeSwitchMode = 'DESBORDE_6_7';
  } else if (justReleased56) {
    transitStateCode = 56;
  } else if (isSosten37) {
    activeSwitchMode = 'SOSTEN_3_7';
  }

  let stageIdx = 0;
  if (t67 <= 5) stageIdx = 0;
  else if (t67 <= 23) stageIdx = 1;
  else if (t67 <= 54) stageIdx = isDesborde67 ? 2 : isSosten37 ? 1 : 2;
  else if (t67 === 55) stageIdx = 3;
  else if (t67 <= 58) stageIdx = 4;
  else if (t67 <= 61) stageIdx = 5;
  else if (t67 <= 64) stageIdx = 6;
  else stageIdx = 7;

  const tensionNorm = isDesborde67 || inF6Pause55 ? 6 / 7 : isSosten37 ? 3 / 7 : 2 / 8;
  const tensionFilter = evaluateStructuralTensionFilter(tensionNorm);
  const waistEighths = tensionFilter.structuralSupportPointsPerSec;

  const idx6 = Math.floor((t67 * 6) / VORTEX_CYCLE_STEPS) % 6;
  const station142857 = STATIONS_142857[idx6];
  const faceAxis = FACES_142857[idx6];
  const rotorMirrorPair = MIRROR_PAIR_142857[idx6];

  const stepPulse = Math.max(1, Math.round(totalQ / 12));
  const peakPressure = 12 * stepPulse;
  const pressureLoad =
    t67 === 0
      ? 0
      : inF6Pause55 || isDesborde67
      ? peakPressure
      : isSosten37
      ? Math.round((peakPressure * 3) / 7)
      : Math.round((peakPressure * Math.min(t67, VORTEX_CYCLE_STEPS - t67)) / 54);

  const sNorm = (ptC[2] - 3.5) / 3.5;
  const verticalStaffLevel = Math.max(1, Math.min(9, Math.round(((sNorm + 1) / 2) * 8) + 1));

  const phaseName = inF6Pause55
    ? 'F6·Respiro 55 (v=0 · SWAP)'
    : isDesborde67
    ? `${station142857}·Desborde 6/7 (54 · 15/8)`
    : isSosten37
    ? `${station142857}·El Sostén (3/7 · 10/7)`
    : justReleased56
    ? `${station142857}·Liberación 56 (7→1)`
    : isReturnHalf
    ? `${station142857}·Retorno Esp.7 (${mA}³)`
    : `${station142857}·Escala ${mA}³ (${ptA[0]},${ptA[1]},${ptA[2]})`;

  return {
    t67,
    ptA,
    ptB,
    ptC,
    mA,
    mB,
    polA,
    polB,
    stageIdx,
    inF6Pause55,
    justReleased56,
    transitStateCode,
    activeSwitchMode,
    tensionFilter,
    waistEighths,
    sNorm,
    pressureLoad,
    peakPressure,
    phaseName,
    quadIdx: idx6,
    station142857,
    faceAxis,
    rotorMirrorPair,
    verticalStaffLevel,
  };
}

const FIXED_SHELL_VORTEX_CACHE = new Map<
  number,
  { pathA: readonly VoxelPt3[]; pathB: readonly VoxelPt3[] }
>();

function getFixedShellVortexPaths(m: number): {
  pathA: readonly VoxelPt3[];
  pathB: readonly VoxelPt3[];
} {
  const evenM = Math.max(2, Math.min(8, (m & ~1) || 4));
  const cached = FIXED_SHELL_VORTEX_CACHE.get(evenM);
  if (cached) return cached;
  const minC = (8 - evenM) / 2;
  const d = evenM - 1;
  const pathA: Array<[number, number, number]> = [[minC, minC, minC]];
  appendManhattanSteps(pathA, 1, 0, 0, d);
  appendManhattanSteps(pathA, 0, 1, 0, d);
  appendManhattanSteps(pathA, -1, 0, 0, d);
  appendManhattanSteps(pathA, 0, 0, 1, d);
  appendManhattanSteps(pathA, 1, 0, 0, d);
  appendManhattanSteps(pathA, 0, -1, 0, d);
  appendManhattanSteps(pathA, -1, 0, 0, d);
  appendManhattanSteps(pathA, 0, 0, -1, d);
  const pathB = pathA.map(([x, y, z]) => [7 - x, 7 - y, 7 - z] as const);
  const res = { pathA, pathB };
  FIXED_SHELL_VORTEX_CACHE.set(evenM, res);
  return res;
}

function buildStreamsList(
  axisCount: 1 | 2 | 4 | 11,
  m: number,
  polarity: 1 | -1,
  totalQ: number,
  breathingMode: boolean
): TorusDiagStream[] {
  const period = 4 * (m + 1);
  const spine = m + 1;
  const streams: TorusDiagStream[] = [];
  if (axisCount === 1) {
    if (breathingMode) {
      const p0 = VORTEX_PATH_A_68[0];
      const n0 = voxel8ToNorm3D(p0[0], p0[1], p0[2]);
      streams.push({
        id: 0,
        diagIdx: 0,
        lobeIdx: 0,
        label: 'Lectura B (1 Hilo 8³ Discreto)',
        loadQ: totalQ,
        x: n0.x,
        y: n0.y,
        z: n0.z,
        vx: p0[0],
        vy: p0[1],
        vz: p0[2],
        inSpine: false,
        trail: [
          {
            x: n0.x,
            y: n0.y,
            z: n0.z,
            vx: p0[0],
            vy: p0[1],
            vz: p0[2],
            inSpine: false,
            polarity: 1,
            stageIdx: 0,
          },
        ],
      });
      return streams;
    }
    // Lectura B fija: 1 solo trazo continuo sin levantar el lápiz ni repetir arista (8 estaciones n/8)
    const pt = evalLecturaBSingleStroke3D(0, period, m, polarity, breathingMode);
    streams.push({
      id: 0,
      diagIdx: 0,
      lobeIdx: 0,
      label: 'Lectura B (1 Hilo)',
      loadQ: totalQ,
      x: pt.x,
      y: pt.y,
      z: pt.z,
      inSpine: pt.inSpine,
      trail: [{ x: pt.x, y: pt.y, z: pt.z, inSpine: pt.inSpine, polarity, stageIdx: 0 }],
    });
    return streams;
  }

  if (axisCount === 11) {
    const qBase = Math.floor(totalQ / 3);
    const qRem = totalQ % 3;
    const qA = qBase + (qRem > 0 ? 1 : 0);
    const qB = qBase + (qRem > 1 ? 1 : 0);
    const qC = qBase;
    const v0 = evalDiscreteVortexState68(0, totalQ);
    const fixedShell = breathingMode ? null : getFixedShellVortexPaths(m);
    const ptA0 = fixedShell ? fixedShell.pathA[0] : v0.ptA;
    const ptB0 = fixedShell ? fixedShell.pathB[0] : v0.ptB;
    const ptC0 = v0.ptC;
    const nA = voxel8ToNorm3D(ptA0[0], ptA0[1], ptA0[2]);
    const nB = voxel8ToNorm3D(ptB0[0], ptB0[1], ptB0[2]);
    const nC = voxel8ToNorm3D(ptC0[0], ptC0[1], ptC0[2]);
    streams.push(
      {
        id: 0,
        diagIdx: 0,
        lobeIdx: 0,
        label: breathingMode ? 'Hilo A (2³→4³→6³→8³)' : `Hilo A (${m}³ fija)`,
        loadQ: qA,
        x: nA.x,
        y: nA.y,
        z: nA.z,
        vx: ptA0[0],
        vy: ptA0[1],
        vz: ptA0[2],
        inSpine: false,
        trail: [
          {
            x: nA.x,
            y: nA.y,
            z: nA.z,
            vx: ptA0[0],
            vy: ptA0[1],
            vz: ptA0[2],
            inSpine: false,
            polarity: breathingMode ? v0.polA : 1,
            stageIdx: 0,
          },
        ],
      },
      {
        id: 1,
        diagIdx: 1,
        lobeIdx: 1,
        label: breathingMode ? 'Hilo B (Espejo Dual 8³)' : `Hilo B (${m}³ espejo)`,
        loadQ: qB,
        x: nB.x,
        y: nB.y,
        z: nB.z,
        vx: ptB0[0],
        vy: ptB0[1],
        vz: ptB0[2],
        inSpine: false,
        trail: [
          {
            x: nB.x,
            y: nB.y,
            z: nB.z,
            vx: ptB0[0],
            vy: ptB0[1],
            vz: ptB0[2],
            inSpine: false,
            polarity: breathingMode ? v0.polB : -1,
            stageIdx: 0,
          },
        ],
      },
      {
        id: 2,
        diagIdx: 2,
        lobeIdx: 2,
        label: 'Flujo C (Toroide 4 Espiras)',
        loadQ: qC,
        x: nC.x,
        y: nC.y,
        z: nC.z,
        vx: ptC0[0],
        vy: ptC0[1],
        vz: ptC0[2],
        inSpine: false,
        trail: [
          {
            x: nC.x,
            y: nC.y,
            z: nC.z,
            vx: ptC0[0],
            vy: ptC0[1],
            vz: ptC0[2],
            inSpine: false,
            polarity: 1,
            stageIdx: 0,
          },
        ],
      }
    );
    return streams;
  }

  if (axisCount === 2) {
    const qBase = Math.floor(totalQ / 6);
    const qRem = totalQ % 6;
    let idx = 0;
    for (const d of [0, 1] as const) {
      for (let l = 0; l < 3; l++) {
        const lobeIdx = l as 0 | 1 | 2;
        const ph = (d * (period / 2) + (l * period) / 3) % period;
        const pt = evalDiagParabolic3D(d, lobeIdx, ph, m, polarity, breathingMode);
        streams.push({
          id: idx,
          diagIdx: d,
          lobeIdx,
          label: `D${d}·L${l + 1}`,
          loadQ: qBase + (idx < qRem ? 1 : 0),
          ...pt,
          trail: [{ ...pt, polarity, stageIdx: 0 }],
        });
        idx++;
      }
    }
    return streams;
  }

  // 4 Ejes (6 Pirámides): cada diagonal desfasada exactamente 1/4 de ciclo (= m+1 ticks) -> 0 choques en (0,0,0)
  const qBase = Math.floor(totalQ / 4);
  const qRem = totalQ % 4;
  for (let d = 0; d < 4; d++) {
    const diagIdx = d as 0 | 1 | 2 | 3;
    const ph = (d * spine) % period;
    const pt = evalDiagParabolic3D(diagIdx, 0, ph, m, polarity, breathingMode);
    streams.push({
      id: d,
      diagIdx,
      lobeIdx: 0,
      label: `Eje D${d + 1}`,
      loadQ: qBase + (d < qRem ? 1 : 0),
      ...pt,
      trail: [{ ...pt, polarity, stageIdx: 0 }],
    });
  }
  return streams;
}

export function createTorusOddCapState(
  m = 4,
  totalQ = 12,
  pendulumEnabled = true,
  axisCount: 1 | 2 | 4 | 11 = 11,
  breathingMode = true
): TorusOddCapState {
  const isCounter28 = axisCount === 11 && breathingMode;
  const startM = breathingMode
    ? isCounter28
      ? COUNTER_STAGES_2_8[0].mA
      : BREATHING_STAGES_343[0].m
    : Math.max(2, Math.min(8, (m & ~1) || 4));
  const startPol: 1 | -1 = breathingMode
    ? isCounter28
      ? COUNTER_STAGES_2_8[0].polA
      : BREATHING_STAGES_343[0].polarity
    : 1;
  const oddSide = isCounter28 ? 10 - startM : startM + 1;
  const outerSide = isCounter28 ? 8 : breathingMode ? 7 : startM + 2;
  const coreCells = startM * startM * startM;
  const oddCapCells = oddSide * oddSide * oddSide - coreCells;
  const beltCells = 6 * (startM + 1);
  const reservoirTotal = isCounter28 ? 512 : 343;
  const reservoir343Cells = Math.max(0, reservoirTotal - coreCells);
  const spineSteps = startM + 1;
  const lobeOuterSteps = 3 * (startM + 1);
  const torusPeriodTicks = isCounter28 ? 16 : 4 * (startM + 1);
  const pendulumFullPeriodTicks = 8 * (startM + 1);

  const safeQ = Math.max(4, Math.min(63, totalQ | 0));
  const qBase = Math.floor(safeQ / 3);
  const qRem = safeQ % 3;

  // Conservación exacta en el reservorio 7^3 = 343 celdas: cada celda aporta 4 unidades -> 343 * 4 = 1372 fijo
  const coreLoad = coreCells * 4;
  const reservoirLoad343 = reservoir343Cells * 4;
  const capPlusLoad = breathingMode ? 0 : oddCapCells * 3;
  const capMinusLoad = 0;
  const beltLoad = breathingMode ? 0 : beltCells * 2;
  const initialTotalLoad = breathingMode
    ? coreLoad + reservoirLoad343
    : coreLoad + capPlusLoad + capMinusLoad + beltLoad;

  const p0 = evalDiagParabolic3D(0, 0, 0, startM, startPol, breathingMode);
  const p1 = evalDiagParabolic3D(0, 1, torusPeriodTicks / 3, startM, startPol, breathingMode);
  const p2 = evalDiagParabolic3D(0, 2, (2 * torusPeriodTicks) / 3, startM, startPol, breathingMode);
  const voxelBuffer8 = new Uint8Array(VORTEX_8X8X8_BYTES);
  const voxelView8 = new DataView(voxelBuffer8.buffer, voxelBuffer8.byteOffset, voxelBuffer8.byteLength);
  const initialVoxelLoad8 = initVortex8Buffer(voxelBuffer8, voxelView8);
  const molecule432 = new Uint8Array(CANON432_BYTES);
  initCanonical432Buffer(molecule432);
  const m432Init = measureCanonical432Buffer(molecule432);
  const initVortex = evalDiscreteVortexState68(0, safeQ);
  const initReservoirLoad = isCounter28
    ? reservoirLoad343 - initVortex.pressureLoad
    : reservoirLoad343;
  const fixedShellMeta = !breathingMode && axisCount === 11;

  return {
    m: isCounter28 ? initVortex.mA : startM,
    oddSide: isCounter28 ? initVortex.mB : oddSide,
    outerSide,
    coreCells: isCounter28 ? initVortex.mA ** 3 : coreCells,
    oddCapCells,
    beltCells,
    reservoir343Cells: isCounter28 ? 512 - initVortex.mA ** 3 : reservoir343Cells,
    spineSteps,
    lobeOuterSteps,
    torusPeriodTicks: isCounter28 ? VORTEX_CYCLE_STEPS : torusPeriodTicks,
    pendulumFullPeriodTicks,
    totalChargeQ: safeQ,
    pendulumEnabled,
    breathingMode,
    axisCount,
    breathingStageIdx: 0,
    stageTickCount: 0,
    tickCount: 0,
    polarity: startPol,
    coreLoad,
    capPlusLoad,
    capMinusLoad,
    beltLoad,
    reservoirLoad343: initReservoirLoad,
    initialTotalLoad,
    currentTotalLoad: initialTotalLoad,
    pendulumSwingsCount: 0,
    dipoleMomentAccum: 0,
    lecturaBStepIdx: 0,
    containerStepK: 1,
    voxelBuffer8,
    voxelView8,
    initialVoxelLoad8,
    currentVoxelLoad8: initialVoxelLoad8,
    vortexCycle67Tick: 0,
    vortexMaxManhattanStep: 0,
    vortexJumpsGt1Count: 0,
    f6SwapsCount: 0,
    vortexTensionNorm: initVortex.tensionFilter.tensionValueNorm,
    vortexWaistRadiusEighths: initVortex.waistEighths,
    vortexWaistFloatEighths: initVortex.waistEighths,
    vortexCampo15Active: initVortex.tensionFilter.campo15QueenActivated,
    vortexHourglassS: initVortex.sNorm,
    vortexMA: fixedShellMeta ? startM : initVortex.mA,
    vortexMB: fixedShellMeta ? startM : initVortex.mB,
    vortexRotA: 0,
    vortexRotB: 0,
    vortexStation142857: initVortex.station142857,
    vortexFaceAxis: initVortex.faceAxis,
    capa7PressureLoad: fixedShellMeta ? 0 : initVortex.pressureLoad,
    capa7PeakPressure: initVortex.peakPressure,
    capa7PhaseName: fixedShellMeta ? `Capa fija ${startM}³ · (${outerSide})³` : initVortex.phaseName,
    capa7QuadDirIdx: initVortex.quadIdx,
    keplerInnerPeriodR2: 3,
    keplerOuterPeriodR8: 24,
    keplerRatioNum: 9,
    keplerRatioDen: 8,
    masterCycle1008Tick: 0,
    masterCycle4032Tick: 0,
    transitStateCode: initVortex.transitStateCode,
    celda0VelocityZero: initVortex.inF6Pause55,
    f7GuardBytesZero: verifyF7GuardZero(voxelBuffer8) && m432Init.f7ByteSum === 0,
    statorDigits: STATOR_369_DIGITS,
    rotorMirrorPair: initVortex.rotorMirrorPair,
    activeSwitchMode: initVortex.activeSwitchMode,
    verticalStaffLevel: initVortex.verticalStaffLevel,
    respiro55Count: 0,
    sosten37Hits: 0,
    desborde67Hits: 0,
    molecule432,
    transit432State: new Uint8Array(CANON432_QUADRANTS),
    transit432Packet: new Uint8Array(CANON432_QUADRANTS),
    transit432ColIdx: new Uint8Array(CANON432_QUADRANTS),
    transit432SupToInf: new Uint8Array(CANON432_QUADRANTS),
    initialLoad432B: m432Init.totalLoad,
    currentLoad432B: m432Init.totalLoad,
    xyLoad432B: m432Init.xyLoad,
    zLoad432B: m432Init.zLoad,
    f6TransitLoad432B: m432Init.f6Load,
    f7Guard432Zero: m432Init.f7ByteSum === 0,
    clockC9Mod7: molecule432[CANON108_COL_C9_CLOCK7],
    molecule432SwapsCount: 0,
    last432GateMode: 'C9_RELOJ',
    last432SwapFired: false,
    lobes: [
      {
        id: 0,
        axisName: 'X',
        loadQ: qBase + (qRem > 0 ? 1 : 0),
        ...p0,
        trail: [{ ...p0, polarity: startPol }],
      },
      {
        id: 1,
        axisName: 'Y',
        loadQ: qBase + (qRem > 1 ? 1 : 0),
        ...p1,
        trail: [{ ...p1, polarity: startPol }],
      },
      {
        id: 2,
        axisName: 'Z',
        loadQ: qBase,
        ...p2,
        trail: [{ ...p2, polarity: startPol }],
      },
    ],
    streams: buildStreamsList(axisCount, startM, startPol, safeQ, breathingMode),
  };
}

export function stepTorusOddCapState(state: TorusOddCapState, steps = 1): void {
  const safeSteps = Math.max(0, Math.min(4032, steps | 0));
  const maxTrail =
    state.axisCount === 11 || (state.axisCount === 1 && state.breathingMode)
      ? 68
      : Math.max(24, state.torusPeriodTicks + 6);

  for (let s = 0; s < safeSteps; s++) {
    const prevTick = state.tickCount;
    state.tickCount++;
    state.stageTickCount++;
    state.masterCycle1008Tick = state.tickCount % 1008;
    state.masterCycle4032Tick = state.tickCount % 4032;
    state.vortexCycle67Tick = state.tickCount % VORTEX_CYCLE_STEPS;

    if (state.breathingMode) {
      if (state.axisCount === 11 || state.axisCount === 1) {
        const prevV = evalDiscreteVortexState68(prevTick, state.totalChargeQ);
        const currV = evalDiscreteVortexState68(state.tickCount, state.totalChargeQ);
        const prevPol = state.polarity;

        state.breathingStageIdx = currV.stageIdx;
        state.stageTickCount = currV.t67;
        state.m = currV.mA;
        state.oddSide = currV.mB;
        state.outerSide = 8;
        state.vortexMA = currV.mA;
        state.vortexMB = currV.mB;
        state.vortexRotA = 0;
        state.vortexRotB = 0;
        state.coreCells = currV.mA * currV.mA * currV.mA;
        state.reservoir343Cells = 512 - state.coreCells;
        state.torusPeriodTicks = VORTEX_CYCLE_STEPS;
        state.polarity = currV.polA;
        if (currV.polA !== prevPol) state.pendulumSwingsCount++;

        if (currV.inF6Pause55) {
          // Pausa v = 0 en F6 (estado 55) + SWAP Int16 D+/D- en eje vacío central
          swapCrossLaminasDPlusDMinus(state.voxelView8);
          state.f6SwapsCount++;
        } else {
          transferVortex8VoxelLoad(state.voxelView8, prevV.ptA, currV.ptA, 2);
          if (state.axisCount === 11) {
            transferVortex8VoxelLoad(state.voxelView8, prevV.ptB, currV.ptB, 2);
            transferVortex8VoxelLoad(state.voxelView8, prevV.ptC, currV.ptC, 2);
          }
        }
        stepCanonical432Tick(state, state.tickCount, currV.inF6Pause55);
        state.currentVoxelLoad8 = sumVortex8Load(state.voxelView8);
        state.f7GuardBytesZero = verifyF7GuardZero(state.voxelBuffer8) && state.f7Guard432Zero;

        state.vortexTensionNorm = currV.tensionFilter.tensionValueNorm;
        state.vortexWaistRadiusEighths = currV.waistEighths;
        state.vortexWaistFloatEighths = currV.waistEighths;
        state.vortexCampo15Active = currV.tensionFilter.campo15QueenActivated;
        state.vortexHourglassS = currV.sNorm;
        state.vortexStation142857 = currV.station142857;
        state.vortexFaceAxis = currV.faceAxis;
        state.capa7PressureLoad = currV.pressureLoad;
        state.capa7PeakPressure = currV.peakPressure;
        state.capa7PhaseName = currV.phaseName;
        state.capa7QuadDirIdx = currV.quadIdx;
        state.transitStateCode = currV.transitStateCode;
        state.celda0VelocityZero = currV.inF6Pause55;
        state.rotorMirrorPair = currV.rotorMirrorPair;
        state.activeSwitchMode = currV.activeSwitchMode;
        state.verticalStaffLevel = currV.verticalStaffLevel;
        if (currV.transitStateCode === 55) state.respiro55Count++;
        if (currV.activeSwitchMode === 'SOSTEN_3_7') state.sosten37Hits++;
        if (currV.activeSwitchMode === 'DESBORDE_6_7') state.desborde67Hits++;

        state.coreLoad = state.coreCells * 4;
        state.reservoirLoad343 = state.reservoir343Cells * 4 - state.capa7PressureLoad;
        state.currentTotalLoad = state.coreLoad + state.reservoirLoad343 + state.capa7PressureLoad;
      } else {
        if (state.stageTickCount >= state.torusPeriodTicks) {
          state.stageTickCount = 0;
          const prevPol = state.polarity;
          state.breathingStageIdx = (state.breathingStageIdx + 1) % BREATHING_STAGES_343.length;
          const nextStage = BREATHING_STAGES_343[state.breathingStageIdx];
          state.m = nextStage.m;
          state.oddSide = nextStage.m + 1;
          state.coreCells = nextStage.m * nextStage.m * nextStage.m;
          state.oddCapCells = state.oddSide * state.oddSide * state.oddSide - state.coreCells;
          state.beltCells = 6 * (nextStage.m + 1);
          state.reservoir343Cells = 343 - state.coreCells;
          state.spineSteps = nextStage.m + 1;
          state.lobeOuterSteps = 3 * (nextStage.m + 1);
          state.torusPeriodTicks = 4 * (nextStage.m + 1);
          state.pendulumFullPeriodTicks = 8 * (nextStage.m + 1);
          state.polarity = nextStage.polarity;
          if (nextStage.polarity !== prevPol) state.pendulumSwingsCount++;
          state.coreLoad = state.coreCells * 4;
          state.reservoirLoad343 = state.reservoir343Cells * 4;
        }
        state.currentTotalLoad = state.coreLoad + state.reservoirLoad343;
      }
    } else {
      const phaseInCycle = state.tickCount % state.torusPeriodTicks;
      if (state.pendulumEnabled && phaseInCycle === 0) {
        state.polarity = state.polarity === 1 ? -1 : 1;
        const tmp = state.capPlusLoad;
        state.capPlusLoad = state.capMinusLoad;
        state.capMinusLoad = tmp;
        state.pendulumSwingsCount++;
      }
      state.currentTotalLoad =
        state.coreLoad + state.capPlusLoad + state.capMinusLoad + state.beltLoad;
    }

    state.dipoleMomentAccum += state.polarity * state.totalChargeQ;

    const phaseInStage = state.breathingMode
      ? state.stageTickCount % state.torusPeriodTicks
      : state.tickCount % state.torusPeriodTicks;

    for (const lobe of state.lobes) {
      const lobePhase =
        (phaseInStage + (lobe.id * state.torusPeriodTicks) / 3) %
        state.torusPeriodTicks;
      const nextPt = evalDiagParabolic3D(
        0,
        lobe.id,
        lobePhase,
        state.m,
        state.polarity,
        state.breathingMode
      );
      lobe.x = nextPt.x;
      lobe.y = nextPt.y;
      lobe.z = nextPt.z;
      lobe.inSpine = nextPt.inSpine;
      lobe.trail.push({ ...nextPt, polarity: state.polarity });
      if (lobe.trail.length > maxTrail) lobe.trail.shift();
    }

    state.containerStepK = (state.tickCount % 11) + 1;

    if (state.axisCount === 11 && state.streams.length >= 3) {
      const stA = state.streams[0];
      const stB = state.streams[1];
      const stC = state.streams[2];
      const currV = evalDiscreteVortexState68(state.tickCount, state.totalChargeQ);
      let pts: readonly [VoxelPt3, VoxelPt3, VoxelPt3];
      let pols: readonly [1 | -1, 1 | -1, 1 | -1];
      if (state.breathingMode) {
        pts = [currV.ptA, currV.ptB, currV.ptC];
        pols = [currV.polA, currV.polB, currV.polA];
        state.lecturaBStepIdx = Math.floor((currV.t67 * 8) / VORTEX_CYCLE_STEPS) % 8;
      } else {
        const fixedPaths = getFixedShellVortexPaths(state.m);
        const fixedLen = 8 * (state.m - 1);
        const prevFIdx = prevTick % fixedLen;
        const currFIdx = state.tickCount % fixedLen;
        const prevCIdx = prevTick % VORTEX_CYCLE_STEPS;
        const currCIdx = state.tickCount % VORTEX_CYCLE_STEPS;
        const prevA = fixedPaths.pathA[prevFIdx];
        const currA = fixedPaths.pathA[currFIdx];
        const prevB = fixedPaths.pathB[prevFIdx];
        const currB = fixedPaths.pathB[currFIdx];
        const prevC = VORTEX_PATH_C_68[prevCIdx];
        const currC = VORTEX_PATH_C_68[currCIdx];
        transferVortex8VoxelLoad(state.voxelView8, prevA, currA, 2);
        transferVortex8VoxelLoad(state.voxelView8, prevB, currB, 2);
        transferVortex8VoxelLoad(state.voxelView8, prevC, currC, 2);
        stepCanonical432Tick(state, state.tickCount, false);
        state.currentVoxelLoad8 = sumVortex8Load(state.voxelView8);
        state.f7GuardBytesZero = verifyF7GuardZero(state.voxelBuffer8) && state.f7Guard432Zero;
        state.vortexMA = state.m;
        state.vortexMB = state.m;
        state.capa7PhaseName = `Capa fija ${state.m}³ · (${state.outerSide})³`;
        state.lecturaBStepIdx = Math.floor((currFIdx * 8) / fixedLen) % 8;
        pts = [currA, currB, currC];
        pols = [state.polarity, state.polarity === 1 ? -1 : 1, state.polarity];
      }

      const streamsPair: [TorusDiagStream, TorusDiagStream, TorusDiagStream] = [stA, stB, stC];
      for (let i = 0; i < 3; i++) {
        const st = streamsPair[i];
        const pt = pts[i];
        const prevVx = st.vx ?? pt[0];
        const prevVy = st.vy ?? pt[1];
        const prevVz = st.vz ?? pt[2];
        const manStep =
          Math.abs(pt[0] - prevVx) + Math.abs(pt[1] - prevVy) + Math.abs(pt[2] - prevVz);
        if (manStep > state.vortexMaxManhattanStep) {
          state.vortexMaxManhattanStep = manStep;
        }
        if (manStep > 1) state.vortexJumpsGt1Count++;

        const norm = voxel8ToNorm3D(pt[0], pt[1], pt[2]);
        const inSp = state.breathingMode && currV.inF6Pause55;
        const swapPulsed = state.last432SwapFired || inSp;
        st.x = norm.x;
        st.y = norm.y;
        st.z = norm.z;
        st.vx = pt[0];
        st.vy = pt[1];
        st.vz = pt[2];
        st.inSpine = inSp;
        st.trail.push({
          x: norm.x,
          y: norm.y,
          z: norm.z,
          vx: pt[0],
          vy: pt[1],
          vz: pt[2],
          inSpine: inSp,
          swapPulsed,
          polarity: pols[i],
          stageIdx: state.breathingMode ? currV.stageIdx : 0,
        });
        if (st.trail.length > maxTrail) st.trail.shift();
      }
    } else if (state.axisCount === 1 && state.streams.length > 0) {
      const stOut = state.streams[0];
      if (state.breathingMode) {
        const currV = evalDiscreteVortexState68(state.tickCount, state.totalChargeQ);
        const pt = currV.ptA;
        const prevVx = stOut.vx ?? pt[0];
        const prevVy = stOut.vy ?? pt[1];
        const prevVz = stOut.vz ?? pt[2];
        const manStep =
          Math.abs(pt[0] - prevVx) + Math.abs(pt[1] - prevVy) + Math.abs(pt[2] - prevVz);
        if (manStep > state.vortexMaxManhattanStep) {
          state.vortexMaxManhattanStep = manStep;
        }
        if (manStep > 1) state.vortexJumpsGt1Count++;
        const norm = voxel8ToNorm3D(pt[0], pt[1], pt[2]);
        state.lecturaBStepIdx = Math.floor((currV.t67 * 8) / VORTEX_CYCLE_STEPS) % 8;
        stOut.x = norm.x;
        stOut.y = norm.y;
        stOut.z = norm.z;
        stOut.vx = pt[0];
        stOut.vy = pt[1];
        stOut.vz = pt[2];
        stOut.inSpine = currV.inF6Pause55;
        stOut.trail.push({
          x: norm.x,
          y: norm.y,
          z: norm.z,
          vx: pt[0],
          vy: pt[1],
          vz: pt[2],
          inSpine: currV.inF6Pause55,
          swapPulsed: state.last432SwapFired || currV.inF6Pause55,
          polarity: currV.polA,
          stageIdx: currV.stageIdx,
        });
        if (stOut.trail.length > maxTrail) stOut.trail.shift();
      } else {
        const nextOut = evalLecturaBSingleStroke3D(
          phaseInStage,
          state.torusPeriodTicks,
          state.m,
          state.polarity,
          state.breathingMode
        );
        state.lecturaBStepIdx = nextOut.stepIdx;
        stOut.x = nextOut.x;
        stOut.y = nextOut.y;
        stOut.z = nextOut.z;
        stOut.inSpine = nextOut.inSpine;
        stOut.trail.push({
          x: nextOut.x,
          y: nextOut.y,
          z: nextOut.z,
          inSpine: nextOut.inSpine,
          polarity: state.polarity,
          stageIdx: state.breathingStageIdx,
        });
        if (stOut.trail.length > maxTrail) stOut.trail.shift();
      }
    } else {
      for (const st of state.streams) {
        let ph = phaseInStage;
        if (state.axisCount === 2) {
          ph =
            (phaseInStage +
              st.diagIdx * (state.torusPeriodTicks / 2) +
              (st.lobeIdx * state.torusPeriodTicks) / 3) %
            state.torusPeriodTicks;
        } else {
          ph = (phaseInStage + st.diagIdx * state.spineSteps) % state.torusPeriodTicks;
        }
        const nextPt = evalDiagParabolic3D(
          st.diagIdx,
          st.lobeIdx,
          ph,
          state.m,
          state.polarity,
          state.breathingMode
        );
        st.x = nextPt.x;
        st.y = nextPt.y;
        st.z = nextPt.z;
        st.inSpine = nextPt.inSpine;
        st.trail.push({ ...nextPt, polarity: state.polarity, stageIdx: state.breathingStageIdx });
        if (st.trail.length > maxTrail) st.trail.shift();
      }
    }
  }
}

export interface TorusOddCapAuditReport {
  m: number;
  oddSide: number;
  outerSide: number;
  coreCells: number;
  oddCapCells: number;
  beltCells: number;
  totalWrapperCells: number;
  partitionOverlapErrors: number;
  spineSteps: number;
  lobeOuterSteps: number;
  torusPeriodTicks: number;
  pendulumFullPeriodTicks: number;
  massDeltaFullPeriod: number;
  centroidMomentSumFullPeriod: number;
  lobeLoadSumDelta: number;
  minInterLobeDistance: number;
  breathingCycle120TicksDelta: number;
  breathingReturnedToStart: boolean;
  min4DiagDistance: number;
  lecturaBUniqueEdges: number;
  lecturaBRepeatedEdges: number;
  container101Sum18Ok: boolean;
  container1001Sum27Ok: boolean;
  minVortexPairDistance: number;
  minVortexWallClearance: number;
  vortexCampo15SyncOk: boolean;
  capa7MaxPressureObserved: number;
  capa7ReturnZeroOk: boolean;
  kepler9Over8ExactOk: boolean;
  statorF7ZeroAll1008Ok: boolean;
  respiro545556ExactOk: boolean;
  switches37And67TriggeredOk: boolean;
  cycle1008ReturnDelta: number;
  cycle1008ReturnedExactOk: boolean;
  maxVortexManhattanStep: number;
  vortexJumpsGt1Count: number;
  voxelLoad8Delta: number;
  vortexClosedAt333Ok: boolean;
  vortexF6SwapsCount: number;
  molecule432Bytes: number;
  molecule432Delta: number;
  molecule432F7ZeroAll1008Ok: boolean;
  molecule432Partition108Ok: boolean;
  molecule432SwapsCount: number;
  pressureGradient432BEqTicks: number;
  pressureGradient432BFinalSpread: number;
  pressureGradient432BOk: boolean;
  allPassed: boolean;
}

export function runTorusOddCapAudit(m = 4, totalQ = 12): TorusOddCapAuditReport {
  const evenM = Math.max(2, Math.min(8, (m & ~1) || 4));
  let coreCells = 0;
  let capPlus = 0;
  let capMinus = 0;
  let beltCells = 0;
  let partitionOverlapErrors = 0;

  for (let ix = 0; ix <= evenM + 1; ix++) {
    for (let iy = 0; iy <= evenM + 1; iy++) {
      for (let iz = 0; iz <= evenM + 1; iz++) {
        const inCore =
          ix >= 1 && ix <= evenM && iy >= 1 && iy <= evenM && iz >= 1 && iz <= evenM;
        const inPlus = !inCore && ix >= 1 && iy >= 1 && iz >= 1;
        const inMinus = !inCore && ix <= evenM && iy <= evenM && iz <= evenM;
        const inBelt = !inCore && !inPlus && !inMinus;
        const hits = (inCore ? 1 : 0) + (inPlus ? 1 : 0) + (inMinus ? 1 : 0) + (inBelt ? 1 : 0);
        if (hits !== 1) partitionOverlapErrors++;
        const sec = classifyTorusWrapperCell(ix, iy, iz, evenM);
        if (sec === 'CORE') coreCells++;
        else if (sec === 'CAP_PLUS') capPlus++;
        else if (sec === 'CAP_MINUS') capMinus++;
        else beltCells++;
      }
    }
  }

  // 1. Auditoría estática de escalera fija (vaivén polar exacto)
  const sim = createTorusOddCapState(evenM, totalQ, true, 1, false);
  let minInterLobeDistance = Infinity;
  for (let t = 0; t < sim.pendulumFullPeriodTicks; t++) {
    stepTorusOddCapState(sim, 1);
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        const d = Math.hypot(
          sim.lobes[i].x - sim.lobes[j].x,
          sim.lobes[i].y - sim.lobes[j].y,
          sim.lobes[i].z - sim.lobes[j].z
        );
        if (d < minInterLobeDistance) minInterLobeDistance = d;
      }
    }
  }

  // 2. Auditoría Lectura B (1 solo trazo continuo de 8 aristas únicas sin repetir) + Isomorfismo 101/1001
  const edgeKeys = new Set<string>();
  let lecturaBRepeatedEdges = 0;
  for (let idx = 0; idx < LECTURA_B_N8_STEPS.length; idx++) {
    const e = LECTURA_B_N8_STEPS[idx];
    const a = e.from.join(',');
    const b = e.to.join(',');
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (edgeKeys.has(key)) lecturaBRepeatedEdges++;
    edgeKeys.add(key);
  }
  const lecturaBUniqueEdges = edgeKeys.size;
  let container101Sum18Ok = true;
  let container1001Sum27Ok = true;
  for (let k = 1; k <= 11; k++) {
    const row = evalBinaryContainerIsomorphism(k);
    if (row.div101Sum !== 18) container101Sum18Ok = false;
    if (row.div1001Sum !== 27) container1001Sum27Ok = false;
  }

  // 3. Auditoría dinámica: respiración automática 2->4->6 (muro 7^3) -> 6->4->2 = 120 ticks + 4 diagonales desfasadas
  const breathSim = createTorusOddCapState(2, totalQ, true, 4, true);
  let min4DiagDistance = Infinity;
  for (let t = 0; t < 120; t++) {
    stepTorusOddCapState(breathSim, 1);
    for (let i = 0; i < breathSim.streams.length; i++) {
      for (let j = i + 1; j < breathSim.streams.length; j++) {
        const a = breathSim.streams[i];
        const b = breathSim.streams[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        if (d < min4DiagDistance) min4DiagDistance = d;
      }
    }
  }

  // 4. Auditoría dinámica 100% discreta sobre matriz plana Uint8Array(512*9) + empaquetado 432B (108B -> 3D)
  const vortexSim = createTorusOddCapState(2, totalQ, true, 11, true);
  let minVortexPairDistance = Infinity;
  let minVortexWallClearance = Infinity;
  let vortexCampo15SyncOk = true;
  let capa7MaxPressureObserved = 0;
  let capa7MinPressureObserved = vortexSim.capa7PressureLoad;
  let statorF7ZeroAll1008Ok = vortexSim.f7GuardBytesZero;
  let molecule432F7ZeroAll1008Ok = vortexSim.f7Guard432Zero;
  let molecule432DeltaAllZero = true;
  let seen54 = false;
  let seen55 = false;
  let seen56 = false;
  let discreteLayersOnlyOk = true;
  let vortexClosedAt333Ok = false;

  for (let t = 1; t <= 1008; t++) {
    stepTorusOddCapState(vortexSim, 1);
    if (!vortexSim.f7GuardBytesZero) statorF7ZeroAll1008Ok = false;
    if (!vortexSim.f7Guard432Zero) molecule432F7ZeroAll1008Ok = false;
    if (vortexSim.currentLoad432B !== vortexSim.initialLoad432B) molecule432DeltaAllZero = false;
    if (vortexSim.transitStateCode === 54) seen54 = true;
    if (vortexSim.transitStateCode === 55 && vortexSim.celda0VelocityZero) seen55 = true;
    if (vortexSim.transitStateCode === 56) seen56 = true;
    if (![2, 4, 6, 8].includes(vortexSim.vortexMA) || vortexSim.vortexRotA !== 0 || vortexSim.vortexRotB !== 0) {
      discreteLayersOnlyOk = false;
    }

    if (t === VORTEX_CYCLE_STEPS) {
      const aEnd = vortexSim.streams[0];
      vortexClosedAt333Ok =
        aEnd.vx === 3 &&
        aEnd.vy === 3 &&
        aEnd.vz === 3 &&
        vortexSim.vortexMaxManhattanStep <= 1 &&
        vortexSim.vortexJumpsGt1Count === 0;
    }

    if (vortexSim.capa7PressureLoad > capa7MaxPressureObserved) {
      capa7MaxPressureObserved = vortexSim.capa7PressureLoad;
    }
    if (vortexSim.capa7PressureLoad < capa7MinPressureObserved) {
      capa7MinPressureObserved = vortexSim.capa7PressureLoad;
    }
    if (vortexSim.streams.length >= 3) {
      for (let i = 0; i < 3; i++) {
        for (let j = i + 1; j < 3; j++) {
          const a = vortexSim.streams[i];
          const b = vortexSim.streams[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
          if (d < minVortexPairDistance) minVortexPairDistance = d;
        }
      }
      const c = vortexSim.streams[2];
      const clearInBox = Math.min(
        1 - Math.abs(c.x),
        1 - Math.abs(c.y),
        1 - Math.abs(c.z)
      );
      if (clearInBox < minVortexWallClearance) minVortexWallClearance = clearInBox;

      const expectCampo15 =
        vortexSim.activeSwitchMode === 'DESBORDE_6_7' ||
        vortexSim.activeSwitchMode === 'TRANSITO_F6_55';
      if (expectCampo15 && (!vortexSim.vortexCampo15Active || vortexSim.vortexWaistRadiusEighths !== 3)) {
        vortexCampo15SyncOk = false;
      }
      if (!expectCampo15 && (vortexSim.vortexCampo15Active || vortexSim.vortexWaistRadiusEighths !== 1)) {
        vortexCampo15SyncOk = false;
      }
    }
  }

  const voxelLoad8Delta = vortexSim.currentVoxelLoad8 - vortexSim.initialVoxelLoad8;
  const molecule432Delta = vortexSim.currentLoad432B - vortexSim.initialLoad432B;
  const molecule432Partition108Ok =
    vortexSim.molecule432.byteLength === CANON432_BYTES &&
    CANON108_XY_ROWS.length * CANON108_COLS === 54 &&
    CANON108_Z_ROWS.length * CANON108_COLS === 36 &&
    molecule432DeltaAllZero &&
    vortexSim.molecule432SwapsCount > 0;
  const cycle1008ReturnDelta = vortexSim.currentTotalLoad - vortexSim.initialTotalLoad;
  const capa7ReturnZeroOk =
    capa7MinPressureObserved === 0 &&
    capa7MaxPressureObserved === vortexSim.capa7PeakPressure;
  const kepler9Over8ExactOk =
    discreteLayersOnlyOk &&
    (vortexSim.keplerInnerPeriodR2 ** 2) * 8 === 9 * (2 ** 3) &&
    (vortexSim.keplerOuterPeriodR8 ** 2) * 8 === 9 * (8 ** 3);
  const respiro545556ExactOk = seen54 && seen55 && seen56 && vortexSim.f6SwapsCount >= 1;
  const switches37And67TriggeredOk = vortexSim.sosten37Hits > 0 && vortexSim.desborde67Hits > 0;
  const cycle1008ReturnedExactOk =
    cycle1008ReturnDelta === 0 &&
    voxelLoad8Delta === 0 &&
    vortexSim.masterCycle1008Tick === 0 &&
    vortexSim.vortexRotA === 0 &&
    vortexSim.vortexRotB === 0;

  const lobeSum = sim.lobes[0].loadQ + sim.lobes[1].loadQ + sim.lobes[2].loadQ;
  const lobeLoadSumDelta = lobeSum - sim.totalChargeQ;
  const massDeltaFullPeriod = sim.currentTotalLoad - sim.initialTotalLoad;
  const centroidMomentSumFullPeriod = sim.dipoleMomentAccum;
  const breathingCycle120TicksDelta = breathSim.currentTotalLoad - breathSim.initialTotalLoad;
  const breathingReturnedToStart =
    breathSim.breathingStageIdx === 0 &&
    breathSim.m === 2 &&
    breathSim.polarity === 1;

  const pressureGradQuick = runPressureGradient432BAudit(1200);
  const pressureGradient432BEqTicks = pressureGradQuick.ticksToEquilibrium;
  const pressureGradient432BFinalSpread = pressureGradQuick.finalSpread;
  const pressureGradient432BOk = pressureGradQuick.allPassed;

  const expectedCore = evenM * evenM * evenM;
  const expectedOddCap = (evenM + 1) ** 3 - expectedCore;
  const expectedBelt = 6 * (evenM + 1);
  const expectedOuter = (evenM + 2) ** 3;

  const allPassed =
    partitionOverlapErrors === 0 &&
    coreCells === expectedCore &&
    capPlus === expectedOddCap &&
    capMinus === expectedOddCap &&
    beltCells === expectedBelt &&
    coreCells + capPlus + capMinus + beltCells === expectedOuter &&
    massDeltaFullPeriod === 0 &&
    centroidMomentSumFullPeriod === 0 &&
    lobeLoadSumDelta === 0 &&
    minInterLobeDistance > 0.25 &&
    breathingCycle120TicksDelta === 0 &&
    breathingReturnedToStart &&
    min4DiagDistance > 0.15 &&
    lecturaBUniqueEdges === 8 &&
    lecturaBRepeatedEdges === 0 &&
    container101Sum18Ok &&
    container1001Sum27Ok &&
    minVortexPairDistance > 0.08 &&
    minVortexWallClearance > 0.05 &&
    vortexCampo15SyncOk &&
    capa7ReturnZeroOk &&
    kepler9Over8ExactOk &&
    statorF7ZeroAll1008Ok &&
    respiro545556ExactOk &&
    switches37And67TriggeredOk &&
    cycle1008ReturnedExactOk &&
    vortexSim.vortexMaxManhattanStep <= 1 &&
    vortexSim.vortexJumpsGt1Count === 0 &&
    voxelLoad8Delta === 0 &&
    vortexClosedAt333Ok &&
    molecule432Delta === 0 &&
    molecule432F7ZeroAll1008Ok &&
    molecule432Partition108Ok &&
    pressureGradient432BOk &&
    sim.pendulumSwingsCount === 2;

  return {
    m: evenM,
    oddSide: evenM + 1,
    outerSide: evenM + 2,
    coreCells,
    oddCapCells: capPlus,
    beltCells,
    totalWrapperCells: expectedOuter,
    partitionOverlapErrors,
    spineSteps: sim.spineSteps,
    lobeOuterSteps: sim.lobeOuterSteps,
    torusPeriodTicks: sim.torusPeriodTicks,
    pendulumFullPeriodTicks: sim.pendulumFullPeriodTicks,
    massDeltaFullPeriod,
    centroidMomentSumFullPeriod,
    lobeLoadSumDelta,
    minInterLobeDistance,
    breathingCycle120TicksDelta,
    breathingReturnedToStart,
    min4DiagDistance,
    lecturaBUniqueEdges,
    lecturaBRepeatedEdges,
    container101Sum18Ok,
    container1001Sum27Ok,
    minVortexPairDistance,
    minVortexWallClearance,
    vortexCampo15SyncOk,
    capa7MaxPressureObserved,
    capa7ReturnZeroOk,
    kepler9Over8ExactOk,
    statorF7ZeroAll1008Ok,
    respiro545556ExactOk,
    switches37And67TriggeredOk,
    cycle1008ReturnDelta,
    cycle1008ReturnedExactOk,
    maxVortexManhattanStep: vortexSim.vortexMaxManhattanStep,
    vortexJumpsGt1Count: vortexSim.vortexJumpsGt1Count,
    voxelLoad8Delta,
    vortexClosedAt333Ok,
    vortexF6SwapsCount: vortexSim.f6SwapsCount,
    molecule432Bytes: vortexSim.molecule432.byteLength,
    molecule432Delta,
    molecule432F7ZeroAll1008Ok,
    molecule432Partition108Ok,
    molecule432SwapsCount: vortexSim.molecule432SwapsCount,
    pressureGradient432BEqTicks,
    pressureGradient432BFinalSpread,
    pressureGradient432BOk,
    allPassed,
  };
}

// =================================================================================================
// PRUEBAS FÍSICAS 3D INTEGRADAS EN VÓXELES ENTEROS (FCHC-3D Uint8Array) Y GRADIENTE DE PRESIÓN 432 B
// 1. Poiseuille 3D en vóxeis enteros (20,000 ticks, bounce-back 180°, Δ_masa=0, Δ_momento=0, R², u_max/u_mean)
// 2. Toroide Cerrado (F7 = 0x00) vs Chaveta Anclada 3D contra canal pasivo sin forzado propio
// 3. Gradiente de Presión 432 B (desbalance 792/396/198/198 -> equilibrio por SWAPs bidireccionales en F6)
// =================================================================================================

export const FCHC3D_CX = new Int8Array([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, -1, -1, -1, -1, -1, -1, 0, 0, 0, 0, 0, 0]);
export const FCHC3D_CY = new Int8Array([1, -1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, -1, 1, 0, 0, 0, 0, -1, -1, -1, -1, 0, 0]);
export const FCHC3D_CZ = new Int8Array([0, 0, 1, -1, 0, 0, 1, -1, 0, 0, 1, 1, 0, 0, -1, 1, 0, 0, -1, 1, 0, 0, -1, -1]);
export const FCHC3D_CW = new Int8Array([0, 0, 0, 0, 1, -1, 0, 0, 1, -1, 1, -1, 0, 0, 0, 0, -1, 1, 0, 0, -1, 1, -1, 1]);

interface FchcSplitBundle {
  ex0: Uint16Array;
  ex1: Uint16Array;
  ex2: Uint16Array;
  pkLo: Int32Array;
  pkHi: Int32Array;
  lut0: Uint16Array;
  lut1: Uint16Array;
}

interface Fchc3dTables {
  splits: ReadonlyArray<{ a: FchcSplitBundle; b: FchcSplitBundle }>;
  isotropyTxxxx: number;
  isotropyTxxyy: number;
  isotropyExact: boolean;
}

let cachedFchc3dTables: Fchc3dTables | null = null;

function buildFchc12Bundle(dirs12: readonly number[], seedBase: number): FchcSplitBundle {
  const buckets = new Map<string, number[]>();
  for (let s = 0; s < 4096; s++) {
    let m = 0;
    let px = 0;
    let py = 0;
    let pz = 0;
    let pw = 0;
    for (let b = 0; b < 12; b++) {
      if ((s >> b) & 1) {
        const d = dirs12[b];
        m++;
        px += FCHC3D_CX[d];
        py += FCHC3D_CY[d];
        pz += FCHC3D_CZ[d];
        pw += FCHC3D_CW[d];
      }
    }
    const key = `${m},${px},${py},${pz},${pw}`;
    let arr = buckets.get(key);
    if (!arr) {
      arr = [];
      buckets.set(key, arr);
    }
    arr.push(s);
  }

  const lut0 = new Uint16Array(4096);
  const lut1 = new Uint16Array(4096);
  for (let s = 0; s < 4096; s++) {
    lut0[s] = s;
    lut1[s] = s;
  }

  let r = seedBase | 0;
  const nxt = () => {
    r ^= r << 13;
    r ^= r >>> 17;
    r ^= r << 5;
    return r >>> 0;
  };
  for (const arr of buckets.values()) {
    if (arr.length <= 1) continue;
    const shuf = arr.slice();
    for (let i = shuf.length - 1; i > 0; i--) {
      const j = nxt() % (i + 1);
      const tmp = shuf[i];
      shuf[i] = shuf[j];
      shuf[j] = tmp;
    }
    for (let i = 0; i < shuf.length; i++) {
      const a = shuf[i];
      const b = shuf[(i + 1) % shuf.length];
      lut0[a] = b;
      lut1[b] = a;
    }
  }

  const ex0 = new Uint16Array(256);
  const ex1 = new Uint16Array(256);
  const ex2 = new Uint16Array(256);
  const pkLo = new Int32Array(64);
  const pkHi = new Int32Array(64);
  for (let val = 0; val < 256; val++) {
    let m0 = 0;
    let m1 = 0;
    let m2 = 0;
    for (let b = 0; b < 12; b++) {
      const d = dirs12[b];
      if (d < 8 && ((val >> d) & 1)) m0 |= 1 << b;
      else if (d >= 8 && d < 16 && ((val >> (d - 8)) & 1)) m1 |= 1 << b;
      else if (d >= 16 && ((val >> (d - 16)) & 1)) m2 |= 1 << b;
    }
    ex0[val] = m0;
    ex1[val] = m1;
    ex2[val] = m2;
  }
  for (let v = 0; v < 64; v++) {
    let lo = 0;
    let hi = 0;
    for (let b = 0; b < 6; b++) {
      if ((v >> b) & 1) lo |= 1 << dirs12[b];
      if ((v >> b) & 1) hi |= 1 << dirs12[b + 6];
    }
    pkLo[v] = lo;
    pkHi[v] = hi;
  }

  return { ex0, ex1, ex2, pkLo, pkHi, lut0, lut1 };
}

function getFchc3dTables(): Fchc3dTables {
  if (cachedFchc3dTables) return cachedFchc3dTables;
  let txxxx = 0;
  let txxyy = 0;
  for (let i = 0; i < 24; i++) {
    txxxx += FCHC3D_CX[i] ** 4;
    txxyy += (FCHC3D_CX[i] ** 2) * (FCHC3D_CY[i] ** 2);
  }
  const dirsA = [0, 1, 2, 3, 6, 7, 12, 13, 14, 15, 18, 19];
  const dirsB = [4, 5, 8, 9, 10, 11, 16, 17, 20, 21, 22, 23];
  const dirsC = [0, 1, 4, 5, 8, 9, 12, 13, 16, 17, 20, 21];
  const dirsD = [2, 3, 6, 7, 10, 11, 14, 15, 18, 19, 22, 23];
  const dirsE = [2, 3, 4, 5, 10, 11, 14, 15, 16, 17, 22, 23];
  const dirsF = [0, 1, 6, 7, 8, 9, 12, 13, 18, 19, 20, 21];
  cachedFchc3dTables = {
    splits: [
      { a: buildFchc12Bundle(dirsA, 1013), b: buildFchc12Bundle(dirsB, 2029) },
      { a: buildFchc12Bundle(dirsC, 3037), b: buildFchc12Bundle(dirsD, 4049) },
      { a: buildFchc12Bundle(dirsE, 5051), b: buildFchc12Bundle(dirsF, 6067) },
    ],
    isotropyTxxxx: txxxx,
    isotropyTxxyy: txxyy,
    isotropyExact: txxxx === 3 * txxyy,
  };
  return cachedFchc3dTables;
}

function countUint8BufferPopcount(buf: Uint8Array): number {
  let mass = 0;
  for (let i = 0; i < buf.length; i++) {
    let s = buf[i];
    s = (s & 0x55) + ((s >> 1) & 0x55);
    s = (s & 0x33) + ((s >> 2) & 0x33);
    mass += (s + (s >> 4)) & 0x0f;
  }
  return mass;
}

function cosTaylorPure(rad: number): number {
  const twoPi = 6.283185307179586;
  let x = rad % twoPi;
  if (x > 3.141592653589793) x -= twoPi;
  if (x < -3.141592653589793) x += twoPi;
  const x2 = x * x;
  let term = 1;
  let sum = 1;
  for (let k = 1; k <= 8; k++) {
    term *= -x2 / ((2 * k - 1) * (2 * k));
    sum += term;
  }
  return sum;
}

function coshExpPure(u: number): number {
  const eu = Math.exp(u);
  return 0.5 * (eu + 1 / eu);
}

function poiseuilleSquareDuctAnalytic(yn: number, zn: number): number {
  let sum = 0;
  for (let k = 0; k < 6; k++) {
    const n = 2 * k + 1;
    const sign = (k & 1) === 0 ? 1 : -1;
    const arg = (n * 3.141592653589793) / 2;
    sum += (sign / (n * n * n)) * (coshExpPure(arg * zn) / coshExpPure(arg)) * cosTaylorPure(arg * yn);
  }
  return Math.max(0, 1 - yn * yn - (32 / (3.141592653589793 ** 3)) * sum);
}

export interface Poiseuille3DVoxelReport {
  nx: number;
  ny: number;
  nz: number;
  fluidVoxels: number;
  bufferBytes: number;
  ticks: number;
  avgSamples: number;
  forcingPermille: number;
  initMass: number;
  endMass: number;
  deltaMass: number;
  collisionMassErrors: number;
  collisionMomentumErrors: number;
  isotropyExact: boolean;
  uMean: number;
  uMax: number;
  uRatioMaxMean: number;
  rSquaredCenterSlice1D: number;
  rSquaredCrossSection3D: number;
  midSliceProfile: number[];
  crossSectionYZ: number[][];
  elapsedMs: number;
  allPassed: boolean;
}

export function runPoiseuille3DVoxelAudit(
  nx = 12,
  ny = 18,
  nz = 18,
  ticks = 20000,
  forcingPermille = 1.5
): Poiseuille3DVoxelReport {
  const safeNx = Math.max(6, Math.min(32, nx | 0));
  const safeNy = Math.max(8, Math.min(28, ny | 0));
  const safeNz = Math.max(8, Math.min(28, nz | 0));
  const safeTicks = Math.max(1000, Math.min(30000, ticks | 0));
  const eqTick = Math.floor(safeTicks / 4);

  const tables = getFchc3dTables();
  let collisionMassErrors = 0;
  let collisionMomentumErrors = 0;
  for (const sp of tables.splits) {
    for (let test = 0; test < 512; test++) {
      const s = ((test * 2654435761) >>> 0) & 0xffffff;
      const g0 = s & 255;
      const g1 = (s >> 8) & 255;
      const g2 = (s >> 16) & 255;
      const m0 = ((test & 1) === 0 ? sp.a.lut0 : sp.a.lut1)[sp.a.ex0[g0] | sp.a.ex1[g1] | sp.a.ex2[g2]];
      const m1 = ((test & 2) === 0 ? sp.b.lut0 : sp.b.lut1)[sp.b.ex0[g0] | sp.b.ex1[g1] | sp.b.ex2[g2]];
      const s2 = sp.a.pkLo[m0 & 63] | sp.a.pkHi[m0 >> 6] | sp.b.pkLo[m1 & 63] | sp.b.pkHi[m1 >> 6];
      let dm = 0;
      let dpx = 0;
      let dpy = 0;
      let dpz = 0;
      let dpw = 0;
      for (let d = 0; d < 24; d++) {
        const diff = ((s2 >> d) & 1) - ((s >> d) & 1);
        if (diff !== 0) {
          dm += diff;
          dpx += diff * FCHC3D_CX[d];
          dpy += diff * FCHC3D_CY[d];
          dpz += diff * FCHC3D_CZ[d];
          dpw += diff * FCHC3D_CW[d];
        }
      }
      if (dm !== 0) collisionMassErrors++;
      if (dpx !== 0 || dpy !== 0 || dpz !== 0 || dpw !== 0) collisionMomentumErrors++;
    }
  }

  const nVoxels = safeNx * safeNy * safeNz;
  let grid = new Uint8Array(nVoxels * 3);
  let nextGrid = new Uint8Array(nVoxels * 3);
  const walls = new Uint8Array(nVoxels);
  let fluidVoxels = 0;
  for (let z = 0; z < safeNz; z++) {
    for (let y = 0; y < safeNy; y++) {
      const isW = y === 0 || y === safeNy - 1 || z === 0 || z === safeNz - 1 ? 1 : 0;
      for (let x = 0; x < safeNx; x++) {
        walls[(z * safeNy + y) * safeNx + x] = isW;
        if (!isW) fluidVoxels++;
      }
    }
  }

  let xs = 0x9e3779b9 | 0;
  for (let i = 0; i < nVoxels; i++) {
    if (walls[i]) continue;
    let m = 0;
    for (let d = 0; d < 24; d++) {
      xs ^= xs << 13;
      xs ^= xs >>> 17;
      xs ^= xs << 5;
      if ((xs >>> 0) % 100 < 30) m |= 1 << d;
    }
    const off = i * 3;
    grid[off] = m & 0xff;
    grid[off + 1] = (m >>> 8) & 0xff;
    grid[off + 2] = (m >>> 16) & 0xff;
  }

  const initMass = countUint8BufferPopcount(grid);
  const uAccum = new Float64Array(safeNy * safeNz);
  let avgSamples = 0;
  // forcingPermille (p.ej. 1.5 = 0.15%) por cada uno de los 6 pares antipodales longitudinales ±X
  const forcingTrialThreshold = Math.max(0, Math.min(10000, Math.round(forcingPermille * 10 * 6)));
  const t0 = performance.now();

  for (let t = 0; t < safeTicks; t++) {
    const sp = tables.splits[t % 3];
    const { ex0: a0, ex1: a1, ex2: a2, pkLo: p0Lo, pkHi: p0Hi, lut0: l00, lut1: l01 } = sp.a;
    const { ex0: b0x, ex1: b1x, ex2: b2x, pkLo: p1Lo, pkHi: p1Hi, lut0: l10, lut1: l11 } = sp.b;

    for (let z = 1; z < safeNz - 1; z++) {
      for (let y = 1; y < safeNy - 1; y++) {
        const row = (z * safeNy + y) * safeNx;
        for (let x = 0; x < safeNx; x++) {
          const off = (row + x) * 3;
          const g0 = grid[off];
          const g1 = grid[off + 1];
          const g2 = grid[off + 2];
          xs ^= xs << 13;
          xs ^= xs >>> 17;
          xs ^= xs << 5;
          const r = xs >>> 0;
          const m0 = ((r & 1) !== 0 ? l00 : l01)[a0[g0] | a1[g1] | a2[g2]];
          const m1 = ((r & 2) !== 0 ? l10 : l11)[b0x[g0] | b1x[g1] | b2x[g2]];
          let s = p0Lo[m0 & 63] | p0Hi[m0 >> 6] | p1Lo[m1 & 63] | p1Hi[m1 >> 6];

          if ((r >>> 2) % 10000 < forcingTrialThreshold) {
            const sub = (r >>> 18) % 6;
            const bM = 1 << (12 + sub);
            const bP = 1 << sub;
            if ((s & bM) !== 0 && (s & bP) === 0) {
              s = (s & ~bM) | bP;
            }
          }
          grid[off] = s & 0xff;
          grid[off + 1] = (s >>> 8) & 0xff;
          grid[off + 2] = (s >>> 16) & 0xff;
        }
      }
    }

    nextGrid.fill(0);
    for (let z = 1; z < safeNz - 1; z++) {
      for (let y = 1; y < safeNy - 1; y++) {
        const row = (z * safeNy + y) * safeNx;
        for (let x = 0; x < safeNx; x++) {
          const off = (row + x) * 3;
          let s = grid[off] | (grid[off + 1] << 8) | (grid[off + 2] << 16);
          if (t >= eqTick) {
            let ux = 0;
            let spBits = s & 0x3f;
            while (spBits) {
              spBits &= spBits - 1;
              ux++;
            }
            let smBits = (s >>> 12) & 0x3f;
            while (smBits) {
              smBits &= smBits - 1;
              ux--;
            }
            uAccum[z * safeNy + y] += ux;
          }
          while (s) {
            const bit = s & -s;
            const d = 31 - Math.clz32(bit);
            s ^= bit;
            const nxX = (x + FCHC3D_CX[d] + safeNx) % safeNx;
            const nyY = y + FCHC3D_CY[d];
            const nzZ = z + FCHC3D_CZ[d];
            const nIdx = (nzZ * safeNy + nyY) * safeNx + nxX;
            if (walls[nIdx]) {
              const opp = (d + 12) % 24;
              nextGrid[off + (opp >> 3)] |= 1 << (opp & 7);
            } else {
              const nOff = nIdx * 3;
              nextGrid[nOff + (d >> 3)] |= 1 << (d & 7);
            }
          }
        }
      }
    }
    if (t >= eqTick) avgSamples++;
    const tmp = grid;
    grid = nextGrid;
    nextGrid = tmp;
  }

  const elapsedMs = performance.now() - t0;
  const endMass = countUint8BufferPopcount(grid);

  const crossSectionYZ: number[][] = [];
  let sumU = 0;
  let cnt = 0;
  let uMax = 0;
  for (let y = 1; y < safeNy - 1; y++) {
    const row: number[] = [];
    for (let z = 1; z < safeNz - 1; z++) {
      const v = uAccum[z * safeNy + y] / (avgSamples * safeNx);
      row.push(v);
      sumU += v;
      cnt++;
      if (v > uMax) uMax = v;
    }
    crossSectionYZ.push(row);
  }
  const uMean = sumU / Math.max(1, cnt);
  const hy = (safeNy - 2) / 2;
  const hz = (safeNz - 2) / 2;
  const shapes = crossSectionYZ.flatMap((row, yi) => {
    const yn = (yi + 0.5 - hy) / hy;
    return row.map((val, zi) => ({
      val,
      theo: poiseuilleSquareDuctAnalytic(yn, (zi + 0.5 - hz) / hz),
    }));
  });
  const den3D = shapes.reduce((a, b) => a + b.theo * b.theo, 0) || 1;
  const amp3D = shapes.reduce((a, b) => a + b.val * b.theo, 0) / den3D;
  const tot3D = shapes.reduce((a, b) => a + (b.val - uMean) ** 2, 0) || 1;
  const res3D = shapes.reduce((a, b) => a + (b.val - amp3D * b.theo) ** 2, 0);
  const rSquaredCrossSection3D = 1 - res3D / tot3D;

  const midZ = Math.floor((safeNz - 2) / 2);
  const midZPrev = Math.max(0, midZ - 1);
  const midSliceProfile = crossSectionYZ.map((r) => (r[midZPrev] + r[midZ]) / 2);
  const sliceMean = midSliceProfile.reduce((a, b) => a + b, 0) / Math.max(1, midSliceProfile.length);
  const shapes1D = midSliceProfile.map((val, yi) => ({
    val,
    theo: 1 - ((yi + 0.5 - hy) / hy) ** 2,
  }));
  const den1D = shapes1D.reduce((a, b) => a + b.theo * b.theo, 0) || 1;
  const amp1D = shapes1D.reduce((a, b) => a + b.val * b.theo, 0) / den1D;
  const tot1D = shapes1D.reduce((a, b) => a + (b.val - sliceMean) ** 2, 0) || 1;
  const res1D = shapes1D.reduce((a, b) => a + (b.val - amp1D * b.theo) ** 2, 0);
  const rSquaredCenterSlice1D = 1 - res1D / tot1D;

  const uRatioMaxMean = uMean > 0 ? uMax / uMean : 0;
  const allPassed =
    endMass - initMass === 0 &&
    collisionMassErrors === 0 &&
    collisionMomentumErrors === 0 &&
    tables.isotropyExact &&
    rSquaredCrossSection3D >= 0.95 &&
    rSquaredCenterSlice1D >= 0.95 &&
    uRatioMaxMean > 1.7 &&
    uRatioMaxMean < 2.5;

  return {
    nx: safeNx,
    ny: safeNy,
    nz: safeNz,
    fluidVoxels,
    bufferBytes: grid.byteLength,
    ticks: safeTicks,
    avgSamples,
    forcingPermille,
    initMass,
    endMass,
    deltaMass: endMass - initMass,
    collisionMassErrors,
    collisionMomentumErrors,
    isotropyExact: tables.isotropyExact,
    uMean,
    uMax,
    uRatioMaxMean,
    rSquaredCenterSlice1D,
    rSquaredCrossSection3D,
    midSliceProfile,
    crossSectionYZ,
    elapsedMs,
    allPassed,
  };
}

export interface TorusClosedVsClutch3DRun {
  clutchOpen: boolean;
  initMass3D: number;
  endMass3D: number;
  deltaMass3D: number;
  uRotorLimb: number;
  uExternalChannel: number;
  gateCrossings: number;
  delta432B: number;
  f7Guard432Zero: boolean;
  swaps432: number;
}

export interface TorusClosedVsClutch3DReport {
  ticks: number;
  closed: TorusClosedVsClutch3DRun;
  open: TorusClosedVsClutch3DRun;
  inducedChannelGain: number;
  elapsedMs: number;
  allPassed: boolean;
}

function simTorusRotorVsPassiveChannel3D(
  clutchOpen: boolean,
  ticks: number,
  tables: Fchc3dTables
): TorusClosedVsClutch3DRun {
  const nx = 16;
  const ny = 16;
  const nz = 10;
  const nVoxels = nx * ny * nz;
  let grid = new Uint8Array(nVoxels * 3);
  let nextGrid = new Uint8Array(nVoxels * 3);
  const walls = new Uint8Array(nVoxels);
  const fz = new Int8Array(nVoxels);

  for (let z = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const idx = (z * ny + y) * nx + x;
        if (z === 0 || z === nz - 1 || y === 0 || y === ny - 1) {
          walls[idx] = 1;
          continue;
        }
        if (y === 9) {
          // Barrera F7 en y=9: sellada en modo cerrado, ventana chaveta abierta en x=2..13, z=2..7
          if (clutchOpen && x >= 2 && x <= 13 && z >= 2 && z <= 7) {
            walls[idx] = 0;
          } else {
            walls[idx] = 1;
          }
          continue;
        }
        if (y >= 6 && y <= 8) fz[idx] = 1;
        else if (y >= 1 && y <= 3) fz[idx] = -1;
      }
    }
  }

  let xs = 0x51a3f219 | 0;
  for (let i = 0; i < nVoxels; i++) {
    if (walls[i]) continue;
    let m = 0;
    for (let d = 0; d < 12; d++) {
      xs ^= xs << 13;
      xs ^= xs >>> 17;
      xs ^= xs << 5;
      if ((xs >>> 0) % 100 < 30) {
        m |= (1 << d) | (1 << (d + 12));
      }
    }
    const off = i * 3;
    grid[off] = m & 0xff;
    grid[off + 1] = (m >>> 8) & 0xff;
    grid[off + 2] = (m >>> 16) & 0xff;
  }

  const initMass3D = countUint8BufferPopcount(grid);
  const torusState = createTorusOddCapState(2, 12, true, 11, true);
  let f7AllZero = torusState.f7Guard432Zero;
  let maxDelta432 = 0;
  let rotorUxSum = 0;
  let extUxSum = 0;
  let rotorSamples = 0;
  let extSamples = 0;
  let gateCrossings = 0;
  const eqTick = Math.floor(ticks / 4);

  for (let t = 0; t < ticks; t++) {
    const sp = tables.splits[t % 3];
    const { ex0: a0, ex1: a1, ex2: a2, pkLo: p0Lo, pkHi: p0Hi, lut0: l00, lut1: l01 } = sp.a;
    const { ex0: b0x, ex1: b1x, ex2: b2x, pkLo: p1Lo, pkHi: p1Hi, lut0: l10, lut1: l11 } = sp.b;

    for (let z = 1; z < nz - 1; z++) {
      for (let y = 1; y < ny - 1; y++) {
        const row = (z * ny + y) * nx;
        for (let x = 0; x < nx; x++) {
          const idx = row + x;
          if (walls[idx]) continue;
          const off = idx * 3;
          const g0 = grid[off];
          const g1 = grid[off + 1];
          const g2 = grid[off + 2];
          xs ^= xs << 13;
          xs ^= xs >>> 17;
          xs ^= xs << 5;
          const r = xs >>> 0;
          const m0 = ((r & 1) !== 0 ? l00 : l01)[a0[g0] | a1[g1] | a2[g2]];
          const m1 = ((r & 2) !== 0 ? l10 : l11)[b0x[g0] | b1x[g1] | b2x[g2]];
          let s = p0Lo[m0 & 63] | p0Hi[m0 >> 6] | p1Lo[m1 & 63] | p1Hi[m1 >> 6];

          const f = fz[idx];
          if (f !== 0 && (r >>> 2) % 10000 < 1200) {
            const sub = (r >>> 18) % 6;
            const bM = 1 << (12 + sub);
            const bP = 1 << sub;
            if (f > 0 && (s & bM) !== 0 && (s & bP) === 0) s = (s & ~bM) | bP;
            else if (f < 0 && (s & bP) !== 0 && (s & bM) === 0) s = (s & ~bP) | bM;
          }
          grid[off] = s & 0xff;
          grid[off + 1] = (s >>> 8) & 0xff;
          grid[off + 2] = (s >>> 16) & 0xff;
        }
      }
    }

    nextGrid.fill(0);
    for (let z = 1; z < nz - 1; z++) {
      for (let y = 1; y < ny - 1; y++) {
        const row = (z * ny + y) * nx;
        for (let x = 0; x < nx; x++) {
          const idx = row + x;
          if (walls[idx]) continue;
          const off = idx * 3;
          let s = grid[off] | (grid[off + 1] << 8) | (grid[off + 2] << 16);
          if (t >= eqTick) {
            let ux = 0;
            let spBits = s & 0x3f;
            while (spBits) {
              spBits &= spBits - 1;
              ux++;
            }
            let smBits = (s >>> 12) & 0x3f;
            while (smBits) {
              smBits &= smBits - 1;
              ux--;
            }
            if (y >= 6 && y <= 8) {
              rotorUxSum += ux;
              rotorSamples++;
            } else if (y >= 10 && y <= 14) {
              extUxSum += ux;
              extSamples++;
            }
          }
          while (s) {
            const bit = s & -s;
            const d = 31 - Math.clz32(bit);
            s ^= bit;
            const nxX = (x + FCHC3D_CX[d] + nx) % nx;
            const nyY = y + FCHC3D_CY[d];
            const nzZ = z + FCHC3D_CZ[d];
            const nIdx = (nzZ * ny + nyY) * nx + nxX;
            if (walls[nIdx]) {
              const opp = (d + 12) % 24;
              nextGrid[off + (opp >> 3)] |= 1 << (opp & 7);
            } else {
              if ((y <= 8 && nyY >= 9) || (y >= 10 && nyY <= 9)) gateCrossings++;
              const nOff = nIdx * 3;
              nextGrid[nOff + (d >> 3)] |= 1 << (d & 7);
            }
          }
        }
      }
    }

    const tmp = grid;
    grid = nextGrid;
    nextGrid = tmp;

    stepTorusOddCapState(torusState, 1);
    if (!torusState.f7Guard432Zero) f7AllZero = false;
    const d432 = Math.abs(torusState.currentLoad432B - torusState.initialLoad432B);
    if (d432 > maxDelta432) maxDelta432 = d432;
  }

  const endMass3D = countUint8BufferPopcount(grid);
  return {
    clutchOpen,
    initMass3D,
    endMass3D,
    deltaMass3D: endMass3D - initMass3D,
    uRotorLimb: rotorUxSum / Math.max(1, rotorSamples),
    uExternalChannel: extUxSum / Math.max(1, extSamples),
    gateCrossings,
    delta432B: maxDelta432,
    f7Guard432Zero: f7AllZero,
    swaps432: torusState.molecule432SwapsCount,
  };
}

export function runTorusClosedVsClutch3DAudit(ticks = 4000): TorusClosedVsClutch3DReport {
  const safeTicks = Math.max(400, Math.min(10000, ticks | 0));
  const tables = getFchc3dTables();
  const t0 = performance.now();
  const closed = simTorusRotorVsPassiveChannel3D(false, safeTicks, tables);
  const open = simTorusRotorVsPassiveChannel3D(true, safeTicks, tables);
  const elapsedMs = performance.now() - t0;
  const inducedChannelGain = open.uExternalChannel - closed.uExternalChannel;
  const allPassed =
    closed.deltaMass3D === 0 &&
    open.deltaMass3D === 0 &&
    closed.delta432B === 0 &&
    open.delta432B === 0 &&
    closed.f7Guard432Zero &&
    open.f7Guard432Zero &&
    closed.gateCrossings === 0 &&
    open.gateCrossings > 0 &&
    Math.abs(closed.uExternalChannel) < 0.005 &&
    open.uExternalChannel > 0.015;

  return {
    ticks: safeTicks,
    closed,
    open,
    inducedChannelGain,
    elapsedMs,
    allPassed,
  };
}

export interface PressureGradient432BReport {
  initialLoads: [number, number, number, number];
  finalLoads: [number, number, number, number];
  initialTotal: number;
  finalTotal: number;
  initialSpread: number;
  finalSpread: number;
  ticksExecuted: number;
  ticksToEquilibrium: number;
  swapsExecuted: number;
  delta432Errors: number;
  f7ByteErrors: number;
  historySamples: Array<{ tick: number; loads: [number, number, number, number]; spread: number }>;
  allPassed: boolean;
}

function setCanonical432QuadrantTargetLoad(buf: Uint8Array, q: number, targetLoad: number): void {
  const qBase = q * CANON108_CONTAINER_BYTES;
  for (let r = 0; r < CANON108_ROWS; r++) {
    const rOff = qBase + r * CANON108_COLS;
    for (let c = 0; c < CANON108_COLS; c++) buf[rOff + c] = 0;
  }
  const baseVal = Math.floor(targetLoad / 60);
  let rem = targetLoad % 60;
  for (let r = 0; r < CANON108_ROWS; r++) {
    if (r === CANON108_F6_ROW || r === CANON108_F7_ROW) continue;
    const rOff = qBase + r * CANON108_COLS;
    buf[rOff + CANON108_COL_C9_CLOCK7] = (q + r) % 7;
    for (const col of CANON108_ACTIVE_COLS) {
      buf[rOff + col] = baseVal + (rem > 0 ? 1 : 0);
      if (rem > 0) rem--;
    }
  }
}

export function runPressureGradient432BAudit(maxTicks = 4000): PressureGradient432BReport {
  const safeMax = Math.max(100, Math.min(8000, maxTicks | 0));
  const st = createTorusOddCapState(2, 12, true, 11, true);
  const initialLoads: [number, number, number, number] = [792, 396, 198, 198];
  for (let q = 0; q < 4; q++) {
    setCanonical432QuadrantTargetLoad(st.molecule432, q, initialLoads[q]);
  }
  const initMeasure = measureCanonical432Buffer(st.molecule432);
  st.initialLoad432B = initMeasure.totalLoad;
  st.currentLoad432B = initMeasure.totalLoad;
  st.xyLoad432B = initMeasure.xyLoad;
  st.zLoad432B = initMeasure.zLoad;
  st.f6TransitLoad432B = initMeasure.f6Load;
  st.f7Guard432Zero = initMeasure.f7ByteSum === 0;

  let delta432Errors = 0;
  let f7ByteErrors = st.f7Guard432Zero ? 0 : 1;
  let ticksToEquilibrium = -1;
  let ticksExecuted = 0;
  const historySamples: Array<{ tick: number; loads: [number, number, number, number]; spread: number }> = [
    {
      tick: 0,
      loads: [...initialLoads] as [number, number, number, number],
      spread: Math.max(...initialLoads) - Math.min(...initialLoads),
    },
  ];

  for (let tick = 1; tick <= safeMax; tick++) {
    stepCanonical432Tick(st, tick, false, true);
    ticksExecuted = tick;
    if (st.currentLoad432B !== st.initialLoad432B) delta432Errors++;
    if (!st.f7Guard432Zero) f7ByteErrors++;
    const curLoads = measureCanonical432Quadrants(st.molecule432);
    const spread = Math.max(...curLoads) - Math.min(...curLoads);
    let pendingInterQ = false;
    for (let q = 0; q < CANON432_QUADRANTS; q++) {
      if (st.transit432State[q] === 55) {
        const qNext = (q + 1) % CANON432_QUADRANTS;
        const qPrev = (q + CANON432_QUADRANTS - 1) % CANON432_QUADRANTS;
        const minNbr = Math.min(curLoads[qNext], curLoads[qPrev]);
        if (curLoads[q] - minNbr >= 2) {
          pendingInterQ = true;
          break;
        }
      }
    }
    if (ticksToEquilibrium < 0 && spread <= 2 && !pendingInterQ) {
      ticksToEquilibrium = tick;
    }
    if (tick % 100 === 0 || tick === ticksToEquilibrium) {
      historySamples.push({ tick, loads: curLoads, spread });
    }
    if (ticksToEquilibrium > 0 && tick >= ticksToEquilibrium + 12) break;
  }

  const finalLoads = measureCanonical432Quadrants(st.molecule432);
  const initialSpread = Math.max(...initialLoads) - Math.min(...initialLoads);
  const finalSpread = Math.max(...finalLoads) - Math.min(...finalLoads);
  const allPassed =
    ticksToEquilibrium > 0 &&
    finalSpread <= 2 &&
    delta432Errors === 0 &&
    f7ByteErrors === 0 &&
    st.currentLoad432B === st.initialLoad432B;

  return {
    initialLoads,
    finalLoads,
    initialTotal: st.initialLoad432B,
    finalTotal: st.currentLoad432B,
    initialSpread,
    finalSpread,
    ticksExecuted,
    ticksToEquilibrium,
    swapsExecuted: st.molecule432SwapsCount,
    delta432Errors,
    f7ByteErrors,
    historySamples,
    allPassed,
  };
}
