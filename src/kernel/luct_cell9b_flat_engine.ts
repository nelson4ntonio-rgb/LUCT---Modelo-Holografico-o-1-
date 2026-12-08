/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * MOTOR PLANO LUCT DE CÉLULA ELEMENTAL DE 9 BYTES (CAPÍTULOS 1 Y 4)
 * ----------------------------------------------------------------------------
 * - 100% compatible con Vite/TypeScript y Vercel (cero módulos Node, cero WebGL).
 * - Almacenamiento contiguo único: Uint8Array de exactamente 9 bytes por vóxel.
 * - Modo Cap. 4 (resolución <= 255): layout luct_cell_t (9 campos de 1 byte):
 *     [0] pos_x     [1] pos_y     [2] pos_z
 *     [3] t_mod7    [4] m_div8    [5] s_root9
 *     [6] id_clase  [7] densidad  [8] enlace_c0
 * - Modo Cap. 1 (resolución > 255): layout Celula9B de 9 bytes vía DataView
 *   sobre el mismo Uint8Array plano (coordenadas 16 bits + 3 bytes de estado):
 *     [0..1] int16 x   [2..3] int16 y   [4..5] int16 z
 *     [6] material     [7] densidad     [8] fase
 * - Negativo N10: m_div8 opera estrictamente como registro de fase modular
 *   (>> 3 y & 0x07), nunca como masa física conservada.
 */

export const LUCT_CELL_BYTES = 9;
export const LUCT_L1_NODE_CELLS = 7;
export const LUCT_L1_NODE_BYTES = 64; // 7 * 9 = 63 B útiles + 1 B guarda/peaje Celda 0
export const LUCT_CLASSIC_VOXEL_BYTES = 64;
export const LUCT_BYTES_PER_MIB = 1048576; // 1024 * 1024
export const LUCT_FILTRO_CONFINAMIENTO = 0x7f;

// Offsets de campo en luct_cell_t (Capítulo 4, 9 bytes sin padding)
export const LUCT_OFF_POS_X = 0;
export const LUCT_OFF_POS_Y = 1;
export const LUCT_OFF_POS_Z = 2;
export const LUCT_OFF_T_MOD7 = 3;
export const LUCT_OFF_M_DIV8 = 4;
export const LUCT_OFF_S_ROOT9 = 5;
export const LUCT_OFF_ID_CLASE = 6;
export const LUCT_OFF_DENSIDAD = 7;
export const LUCT_OFF_ENLACE_C0 = 8;

// Offsets de campo en Celula9B (Capítulo 1, 9 bytes con coordenadas Int16 vía DataView)
export const LUCT16_OFF_X = 0; // int16 (2 bytes)
export const LUCT16_OFF_Y = 2; // int16 (2 bytes)
export const LUCT16_OFF_Z = 4; // int16 (2 bytes)
export const LUCT16_OFF_MATERIAL = 6; // uint8 (contiene fase octal m_div8 y firma)
export const LUCT16_OFF_DENSIDAD = 7; // uint8
export const LUCT16_OFF_FASE = 8; // uint8 (t_mod7)

export type LuctCellLayoutMode = 'cap4_u8' | 'cap1_i16';

export interface LuctFlatVoxelBuffer {
  readonly mode: LuctCellLayoutMode;
  readonly width: number;
  readonly height: number;
  readonly voxelCount: number;
  readonly byteLength: number;
  readonly data: Uint8Array;
  readonly view: DataView | null;
}

export interface LuctFlatMemoryStats {
  voxelCount: number;
  flatBytes: number;
  classicBytes: number;
  flatMB: number;
  classicMB: number;
  reductionPct: number;
  layoutMode: LuctCellLayoutMode;
}

/**
 * Crea un búfer plano contiguo único de exactamente voxelCount * 9 bytes.
 * Si width > 255 o height > 255, habilita DataView de 16 bits sobre el mismo
 * Uint8Array sin crear arreglos auxiliares fuera de los 9 B/vóxel.
 */
export function createLuctFlatVoxelBuffer(
  voxelCount: number,
  width: number,
  height: number
): LuctFlatVoxelBuffer {
  const safeCount = voxelCount > 0 ? voxelCount | 0 : 0;
  const byteLength = safeCount * LUCT_CELL_BYTES;
  const data = new Uint8Array(byteLength);
  const use16BitCoords = width > 255 || height > 255;
  const mode: LuctCellLayoutMode = use16BitCoords ? 'cap1_i16' : 'cap4_u8';
  const view = use16BitCoords
    ? new DataView(data.buffer, data.byteOffset, data.byteLength)
    : null;

  return {
    mode,
    width: width | 0,
    height: height | 0,
    voxelCount: safeCount,
    byteLength,
    data,
    view,
  };
}

/**
 * Escribe una célula inicial en el búfer plano de 9 bytes usando solo enteros.
 */
export function writeLuctCellInt(
  buf: LuctFlatVoxelBuffer,
  cellIndex: number,
  x: number,
  y: number,
  zQuant: number,
  tMod7: number,
  mDiv8: number,
  sRoot9: number,
  idClase: number,
  densidad: number,
  enlaceC0: number
): void {
  const base = (cellIndex * LUCT_CELL_BYTES) | 0;
  if (buf.view !== null) {
    buf.view.setInt16(base + LUCT16_OFF_X, x | 0, true);
    buf.view.setInt16(base + LUCT16_OFF_Y, y | 0, true);
    buf.view.setInt16(base + LUCT16_OFF_Z, zQuant | 0, true);
    buf.data[base + LUCT16_OFF_MATERIAL] =
      ((mDiv8 & 0x1f) << 3) | (idClase & 0x07);
    buf.data[base + LUCT16_OFF_DENSIDAD] = densidad & 0xff;
    buf.data[base + LUCT16_OFF_FASE] = tMod7 & 0x07;
  } else {
    const d = buf.data;
    d[base + LUCT_OFF_POS_X] = x & 0xff;
    d[base + LUCT_OFF_POS_Y] = y & 0xff;
    d[base + LUCT_OFF_POS_Z] = zQuant & 0xff;
    d[base + LUCT_OFF_T_MOD7] = tMod7 & 0x07;
    d[base + LUCT_OFF_M_DIV8] = mDiv8 & 0xff;
    d[base + LUCT_OFF_S_ROOT9] = sRoot9 & 0xff;
    d[base + LUCT_OFF_ID_CLASE] = idClase & 0xff;
    d[base + LUCT_OFF_DENSIDAD] = densidad & 0xff;
    d[base + LUCT_OFF_ENLACE_C0] = enlaceC0 & 0xff;
  }
}

/**
 * Lee la coordenada Z entera cuantizada directamente desde los 9 B/vóxel.
 */
export function readLuctCellZInt(
  buf: LuctFlatVoxelBuffer,
  cellIndex: number
): number {
  const base = (cellIndex * LUCT_CELL_BYTES) | 0;
  if (buf.view !== null) {
    return buf.view.getInt16(base + LUCT16_OFF_Z, true);
  }
  return buf.data[base + LUCT_OFF_POS_Z];
}

/**
 * Actualiza el estado de una célula luct_cell_t (9 bytes, Cap. 4) SIN ramas:
 * - División octal estricta por desplazamiento: >> 3 y & 0x07 en m_div8.
 * - Avance modular mod 7 por máscara de bits sin operador % ni if/else.
 * - Cero coma flotante en el bucle caliente.
 * - Negativo N10: m_div8 se actualiza como registro de fase modular (no masa).
 */
export function luctStepBranchless(
  flatBuffer: Uint8Array,
  cellIndex: number,
  mascaraFase: number
): void {
  const base = (cellIndex * LUCT_CELL_BYTES) | 0;
  const mask = mascaraFase & 0xff;

  // 1. Avance modular mod 7 mediante máscara sin signo (0 %, 0 if/else)
  const f = (flatBuffer[base + LUCT_OFF_T_MOD7] + 1) & 0xff;
  const ge7 = (6 - f) >>> 31; // 1 cuando f >= 7, 0 cuando f <= 6
  const maskReset = -ge7 | 0; // 0xFFFFFFFF si f >= 7, 0 si f <= 6
  const nextTMod7 = f & ~maskReset;

  // 2. Lectura octal por desplazamiento en registro de fase m_div8 (Negativo N10)
  const mPrev = flatBuffer[base + LUCT_OFF_M_DIV8];
  const mOctalCociente = (mPrev >> 3) & 0x1f;
  const mOctalResiduo = mPrev & 0x07;

  // 3. Transición bit a bit de estado (id_clase) sin saltos condicionales
  const estado = flatBuffer[base + LUCT_OFF_ID_CLASE];
  const colision = estado & mask;
  const hayChoqueBit = (colision | -colision) >>> 31; // 1 si colision != 0, 0 si 0
  const nuevoEstado = (estado ^ mask) & LUCT_FILTRO_CONFINAMIENTO;

  // 4. Re-empaquetado de registro de fase octal m_div8 y avance s_root9 (1..9 sin %)
  const nextResiduoOctal = (mOctalResiduo + (hayChoqueBit & 1)) & 0x07;
  const carryOctal = (mOctalResiduo + (hayChoqueBit & 1)) >> 3;
  const nextCocienteOctal = (mOctalCociente + carryOctal + (maskReset & 1)) & 0x1f;
  const nextMDiv8 = ((nextCocienteOctal << 3) | nextResiduoOctal) & 0xff;

  const r9 = (flatBuffer[base + LUCT_OFF_S_ROOT9] + 1) & 0xff;
  const ge10 = (9 - r9) >>> 31;
  const maskReset9 = -ge10 | 0;
  const nextRoot9 = (r9 & ~maskReset9) | (1 & maskReset9);

  // 5. Actualización in-situ de densidad y acoplamiento enlace_c0 (cero float)
  const nextDensidad = (flatBuffer[base + LUCT_OFF_DENSIDAD] + (hayChoqueBit & 1)) & 0xff;
  const nextEnlace =
    (flatBuffer[base + LUCT_OFF_ENLACE_C0] ^
      ((nextResiduoOctal << 3) | nextTMod7)) &
    0xff;

  flatBuffer[base + LUCT_OFF_T_MOD7] = nextTMod7;
  flatBuffer[base + LUCT_OFF_M_DIV8] = nextMDiv8;
  flatBuffer[base + LUCT_OFF_S_ROOT9] = nextRoot9;
  flatBuffer[base + LUCT_OFF_ID_CLASE] = nuevoEstado;
  flatBuffer[base + LUCT_OFF_DENSIDAD] = nextDensidad;
  flatBuffer[base + LUCT_OFF_ENLACE_C0] = nextEnlace;
}

/**
 * Variante de actualización sin ramas para el empaquetamiento Celula9B de 9 bytes
 * (Capítulo 1: coordenadas Int16 vía DataView + 3 bytes de estado para > 255px).
 */
export function luctStepBranchless16(
  view: DataView,
  flatBuffer: Uint8Array,
  cellIndex: number,
  mascaraFase: number
): void {
  const base = (cellIndex * LUCT_CELL_BYTES) | 0;
  const mask = mascaraFase & 0xff;

  // 1. Avance modular mod 7 por máscara sin % ni if/else
  const f = (flatBuffer[base + LUCT16_OFF_FASE] + 1) & 0xff;
  const ge7 = (6 - f) >>> 31;
  const maskReset = -ge7 | 0;
  const nextFase = f & ~maskReset;

  // 2. División octal por desplazamiento (>> 3 y & 0x07) en byte material/fase
  const matPrev = flatBuffer[base + LUCT16_OFF_MATERIAL];
  const mOctalQ = (matPrev >> 3) & 0x1f;
  const sigBits = matPrev & 0x07;
  const colision = matPrev & mask;
  const hayChoqueBit = (colision | -colision) >>> 31;
  const nextQ = (mOctalQ + (hayChoqueBit & 1) + (maskReset & 1)) & 0x1f;
  const nuevoMaterial = ((nextQ << 3) | ((sigBits ^ mask) & 0x07)) & 0xff;

  // 3. Densidad y lectura/escritura entera Int16 sin floats ni ramas
  const nextDens = (flatBuffer[base + LUCT16_OFF_DENSIDAD] + (hayChoqueBit & 1)) & 0xff;
  const zCur = view.getInt16(base + LUCT16_OFF_Z, true);
  view.setInt16(base + LUCT16_OFF_Z, zCur | 0, true);

  flatBuffer[base + LUCT16_OFF_MATERIAL] = nuevoMaterial;
  flatBuffer[base + LUCT16_OFF_DENSIDAD] = nextDens;
  flatBuffer[base + LUCT16_OFF_FASE] = nextFase;
}

/**
 * Ejecuta el bucle caliente branchless sobre todo el búfer plano de 9 B/vóxel
 * usando aritmética entera y de bits pura (cero coma flotante).
 */
export function luctStepBufferBranchless(
  buf: LuctFlatVoxelBuffer,
  mascaraFase: number
): void {
  const n = buf.voxelCount | 0;
  const data = buf.data;
  const view = buf.view;
  const mask = mascaraFase & 0xff;

  if (view !== null) {
    for (let i = 0; i < n; i = (i + 1) | 0) {
      luctStepBranchless16(view, data, i, mask);
    }
  } else {
    for (let i = 0; i < n; i = (i + 1) | 0) {
      luctStepBranchless(data, i, mask);
    }
  }
}

/**
 * Suavizado discreto 3x3 sobre los 9 bytes por vóxel usando aritmética entera pura
 * (sin Float32Array intermedios). Utiliza temporalmente enlace_c0 para doble búfer
 * en cap4_u8 y densidad en cap1_i16 antes del paso branchless final.
 */
export function luctSmoothDepthInteger3x3(
  buf: LuctFlatVoxelBuffer,
  vertexIndexGrid: Int32Array,
  width: number,
  height: number,
  matrixWeights: readonly number[],
  passes: number,
  customFlags?: Uint8Array
): void {
  const nPasses = passes | 0;
  if (nPasses <= 0 || buf.voxelCount <= 0) return;

  const data = buf.data;
  const view = buf.view;
  const w = width | 0;
  const h = height | 0;

  // Empaquetar pesos enteros positivos de la matriz 3x3
  const w0 = (matrixWeights[0] | 0) & 0xff;
  const w1 = (matrixWeights[1] | 0) & 0xff;
  const w2 = (matrixWeights[2] | 0) & 0xff;
  const w3 = (matrixWeights[3] | 0) & 0xff;
  const w4 = (matrixWeights[4] | 0) & 0xff;
  const w5 = (matrixWeights[5] | 0) & 0xff;
  const w6 = (matrixWeights[6] | 0) & 0xff;
  const w7 = (matrixWeights[7] | 0) & 0xff;
  const w8 = (matrixWeights[8] | 0) & 0xff;
  const wKernel = [w0, w1, w2, w3, w4, w5, w6, w7, w8];

  for (let pass = 0; pass < nPasses; pass = (pass + 1) | 0) {
    for (let y = 1; y < h - 1; y = (y + 1) | 0) {
      const rowOff = (y * w) | 0;
      for (let x = 1; x < w - 1; x = (x + 1) | 0) {
        const idx = (rowOff + x) | 0;
        const ptr = vertexIndexGrid[idx] | 0;
        if (ptr < 0) continue;

        const base = (ptr * LUCT_CELL_BYTES) | 0;
        const centerZ =
          view !== null
            ? (view.getInt16(base + LUCT16_OFF_Z, true) >> 7) & 0xff
            : data[base + LUCT_OFF_POS_Z];

        if (customFlags !== undefined && customFlags[(idx << 2) + 3] === 1) {
          if (view !== null) {
            data[base + LUCT16_OFF_DENSIDAD] = centerZ;
          } else {
            data[base + LUCT_OFF_ENLACE_C0] = centerZ;
          }
          continue;
        }

        let weightedSum = 0;
        let weightTotal = 0;

        for (let ky = -1; ky <= 1; ky = (ky + 1) | 0) {
          const nRow = ((y + ky) * w) | 0;
          const mRow = ((ky + 1) * 3) | 0;
          for (let kx = -1; kx <= 1; kx = (kx + 1) | 0) {
            const nGridIdx = (nRow + x + kx) | 0;
            const nPtr = vertexIndexGrid[nGridIdx] | 0;
            if (nPtr < 0) continue;

            const nBase = (nPtr * LUCT_CELL_BYTES) | 0;
            const nz =
              view !== null
                ? (view.getInt16(nBase + LUCT16_OFF_Z, true) >> 7) & 0xff
                : data[nBase + LUCT_OFF_POS_Z];
            const diff = (nz - centerZ) | 0;
            const absDiff = diff < 0 ? -diff : diff;
            // Peso bilateral entero en escala 0..16 sin punto flotante
            const bilShift = absDiff >> 4;
            const bilFactor = bilShift >= 4 ? 1 : (16 >> bilShift);
            const wf = (wKernel[(mRow + kx + 1) | 0] * bilFactor) | 0;

            weightedSum = (weightedSum + nz * wf) | 0;
            weightTotal = (weightTotal + wf) | 0;
          }
        }

        const outZ =
          weightTotal > 0 ? ((weightedSum / weightTotal) | 0) & 0xff : centerZ;
        if (view !== null) {
          data[base + LUCT16_OFF_DENSIDAD] = outZ;
        } else {
          data[base + LUCT_OFF_ENLACE_C0] = outZ;
        }
      }
    }

    // Confirmar profundidad suavizada de vuelta al campo pos_z / z dentro de los 9 bytes
    const count = buf.voxelCount | 0;
    if (view !== null) {
      for (let i = 0; i < count; i = (i + 1) | 0) {
        const b = (i * LUCT_CELL_BYTES) | 0;
        const gx = view.getInt16(b + LUCT16_OFF_X, true) | 0;
        const gy = view.getInt16(b + LUCT16_OFF_Y, true) | 0;
        if (gx > 0 && gx < w - 1 && gy > 0 && gy < h - 1) {
          view.setInt16(b + LUCT16_OFF_Z, (data[b + LUCT16_OFF_DENSIDAD] << 7) | 0, true);
        }
      }
    } else {
      for (let i = 0; i < count; i = (i + 1) | 0) {
        const b = (i * LUCT_CELL_BYTES) | 0;
        const gx = data[b + LUCT_OFF_POS_X];
        const gy = data[b + LUCT_OFF_POS_Y];
        if (gx > 0 && gx < w - 1 && gy > 0 && gy < h - 1) {
          data[b + LUCT_OFF_POS_Z] = data[b + LUCT_OFF_ENLACE_C0];
        }
      }
    }
  }
}

/**
 * Calcula la huella exacta de memoria del búfer plano (numVoxeles * 9 / 1048576 MB)
 * frente al equivalente clásico de 64 bytes/vóxel (VoxelClasico64B del Cap. 4).
 */
export function computeLuctFlatMemoryStats(
  voxelCount: number,
  layoutMode: LuctCellLayoutMode = 'cap4_u8'
): LuctFlatMemoryStats {
  const safeCount = Math.max(0, voxelCount | 0);
  const flatBytes = safeCount * LUCT_CELL_BYTES;
  const classicBytes = safeCount * LUCT_CLASSIC_VOXEL_BYTES;
  const flatMB = flatBytes / LUCT_BYTES_PER_MIB;
  const classicMB = classicBytes / LUCT_BYTES_PER_MIB;
  const reductionPct =
    classicBytes > 0 ? ((classicBytes - flatBytes) / classicBytes) * 100 : 0;

  return {
    voxelCount: safeCount,
    flatBytes,
    classicBytes,
    flatMB,
    classicMB,
    reductionPct,
    layoutMode,
  };
}
