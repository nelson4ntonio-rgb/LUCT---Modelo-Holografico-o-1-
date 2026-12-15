/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * FASE 2 — TABLERO ESPACIAL PASIVO (64×64) Y PROYECCIÓN VISUAL 1:1 (Vista → Cerebro)
 *
 * REGLA ESTRICTA DE CEGUERA (T_CEGUERA_DICCIONARIO):
 * Este módulo implementa al escarabajo por completo sin importar ni referenciar
 * ningún diccionario externo ni etiquetas humanas de formas.
 *
 * - Tablero pasivo de 64 × 64 = 4,096 celdas (0 = vacío, 1 = sólido, 2 = olor).
 * - Proyección 1:1 sin interpolación ni A*: copia celda por celda el rectángulo frontal
 *   (filasActivas × 9 columnas), ignorando tipo === 2 (partículas de olor).
 * - Transferencia conservativa SWAP (Δ = 0) desde salidas (F6, C5) de ojos hacia C5
 *   de cerebro, repartiendo por ductos C3 (izq) y C6 (der) hacia la Cruz ADN 20 B.
 * - Motor Basal Temporal (andamio Fase 2): avanza si (F6, C5) < umbral; gira 90°
 *   hacia el ducto con menor carga (C3 vs C6) cuando (F6, C5) satura.
 */

import {
  InsectoContenedor,
  createDefaultInsectoContenedor,
} from './luct_escarabajo_anatomia';
import {
  TELAR_BYTES,
  TELAR_CENTER_COL,
  TELAR_COLS,
  TELAR_ROWS,
  TELAR_ROW_F6,
} from './luct_telar_toroidal_108b_engine';

export const TABLERO_DIM = 64;
export const TABLERO_CELLS = TABLERO_DIM * TABLERO_DIM; // 4,096
export const VISTA_ANCHO_COLS = 9; // w = -4..+4
export const UMBRAL_SATURACION_F6C5 = 2;

export type CeldaTablero = 0 | 1 | 2;
export type RumboCardinal = 0 | 1 | 2 | 3; // 0=Norte, 1=Este, 2=Sur, 3=Oeste
export type FormaPlantilla = 'muro_recto' | 'esquina_l' | 'objeto_2x2';

export interface RegistroCiegoBitacora {
  tick: number;
  idBinario20b: number;
  idHex: string;
  idBinarioStr: string;
  fluxC3: number;
  fluxC6: number;
  f6c5: number;
  deltaMass: number;
  ojoIzqBits: number;
  ojoDerBits: number;
  ojosConectados: boolean;
  accion: 'OBSERVA' | 'AVANZA' | 'GIRA_IZQ_C3' | 'GIRA_DER_C6' | 'CHOQUE';
}

export interface EscarabajoSimState {
  tablero: Uint8Array; // 4,096 celdas planas
  tick: number;
  x: number;
  y: number;
  rumbo: RumboCardinal;
  ojosConectadosACerebro: boolean;
  modoCentral: boolean;
  nivelOjoIzq: 1 | 2 | 3 | 4 | 5 | 6;
  nivelOjoDer: 1 | 2 | 3 | 4 | 5 | 6;
  nivelCerebro: 1 | 2 | 3 | 4 | 5 | 6;
  ojoIzqGrid: Uint8Array; // 108 B (12×9)
  ojoDerGrid: Uint8Array; // 108 B (12×9)
  vistaCentralGrid: Uint8Array; // 108 B (12×9)
  cerebroGrid: Uint8Array; // 108 B (12×9)
  ojoIzqBits: number;
  ojoDerBits: number;
  cerebroMassIn: number;
  cerebroMassTotal: number;
  deltaMass: number;
  fluxC3: number;
  fluxC6: number;
  f6c5: number;
  cruzId20b: number;
  cruzIdHex: string;
  cruzIdBin: string;
  colisiones: number;
  ultimoChoque: boolean;
  ultimaAccion: 'INICIO' | 'OBSERVA' | 'AVANZA' | 'GIRA_IZQ_C3' | 'GIRA_DER_C6' | 'CHOQUE';
  bitacora: RegistroCiegoBitacora[];
}

export function getRumboDelta(rumbo: RumboCardinal): {
  fx: number;
  fy: number;
  rx: number;
  ry: number;
  etiqueta: string;
  flecha: string;
} {
  switch (rumbo) {
    case 0: // Norte
      return { fx: 0, fy: -1, rx: 1, ry: 0, etiqueta: 'Norte', flecha: '▲' };
    case 1: // Este
      return { fx: 1, fy: 0, rx: 0, ry: 1, etiqueta: 'Este', flecha: '►' };
    case 2: // Sur
      return { fx: 0, fy: 1, rx: -1, ry: 0, etiqueta: 'Sur', flecha: '▼' };
    case 3: // Oeste
      return { fx: -1, fy: 0, rx: 0, ry: -1, etiqueta: 'Oeste', flecha: '◄' };
  }
}

/**
 * Copia ciega de una celda del tablero pasivo (fuera de límites = 1 sólido).
 */
export function leerTablero(tablero: Uint8Array, px: number, py: number): CeldaTablero {
  if (px < 0 || px >= TABLERO_DIM || py < 0 || py >= TABLERO_DIM) {
    return 1;
  }
  const v = tablero[py * TABLERO_DIM + px];
  return v === 1 ? 1 : v === 2 ? 2 : 0;
}

export function escribirTablero(
  tablero: Uint8Array,
  px: number,
  py: number,
  valor: CeldaTablero
): void {
  if (px < 0 || px >= TABLERO_DIM || py < 0 || py >= TABLERO_DIM) return;
  tablero[py * TABLERO_DIM + px] = valor;
}

/**
 * Calcula las coordenadas globales (px, py) en el tablero 64×64 para una celda
 * relativa del campo visual: profundidad d >= 1 y desplazamiento lateral w in [-4..+4].
 */
export function projectRelativeToBoard(
  x: number,
  y: number,
  rumbo: RumboCardinal,
  d: number,
  w: number
): { px: number; py: number } {
  const { fx, fy, rx, ry } = getRumboDelta(rumbo);
  return {
    px: x + d * fx + w * rx,
    py: y + d * fy + w * ry,
  };
}

/**
 * Estampa una de las 3 formas de prueba (o materia sólida) sobre el tablero pasivo,
 * alineada respecto a un punto de anclaje o directamente frente al escarabajo.
 */
export function stampFormaInBoard(
  tablero: Uint8Array,
  forma: FormaPlantilla,
  cx: number,
  cy: number,
  rumbo: RumboCardinal = 0
): void {
  const { fx, fy, rx, ry } = getRumboDelta(rumbo);
  if (forma === 'muro_recto') {
    // Barra sólida continua de 9 × 1 perpendicular al rumbo
    for (let w = -4; w <= 4; w++) {
      escribirTablero(tablero, cx + w * rx, cy + w * ry, 1);
    }
    return;
  }

  if (forma === 'esquina_l') {
    // Brazo frontal de 5 celdas (w = -4..0) + brazo lateral de 5 celdas hacia adelante (d = 0..4 en w = -4)
    for (let w = -4; w <= 0; w++) {
      escribirTablero(tablero, cx + w * rx, cy + w * ry, 1);
    }
    for (let k = 0; k < 5; k++) {
      escribirTablero(tablero, cx - 4 * rx + k * fx, cy - 4 * ry + k * fy, 1);
    }
    return;
  }

  // objeto_2x2: bloque compacto aislado de 2 × 2 celdas
  for (let df = 0; df < 2; df++) {
    for (let dw = 0; dw < 2; dw++) {
      escribirTablero(tablero, cx + dw * rx + df * fx, cy + dw * ry + df * fy, 1);
    }
  }
}

export function formatCruzId20b(mask: number): { hex: string; bin: string } {
  const masked = mask & 0xfffff;
  const hex = `0x${masked.toString(16).toUpperCase().padStart(5, '0')}`;
  const rawBin = masked.toString(2).padStart(20, '0');
  // Agrupar 12 bits de C5 + 8 bits exteriores de F6 para inspección clara
  const bin = `${rawBin.slice(0, 8)}·${rawBin.slice(8, 12)}·${rawBin.slice(12, 16)}·${rawBin.slice(16, 20)}`;
  return { hex, bin };
}

/**
 * Extrae el entero de 20 bits (0x00000 .. 0xFFFFF) leyendo ÚNICAMENTE
 * los 20 bytes de la Cruz ADN (C5 ∪ F6) de cerebro:
 * - Bits 0..11: F1..F12 en C5 (col 4)
 * - Bits 12..19: C1..C4 y C6..C9 en F6 (row 5)
 */
export function extractCruzAdn20bId(cerebroGrid: Uint8Array): number {
  let mask = 0;
  for (let r = 0; r < TELAR_ROWS; r++) {
    if (cerebroGrid[r * TELAR_COLS + TELAR_CENTER_COL] > 0) {
      mask |= 1 << r;
    }
  }
  const f6OuterCols = [0, 1, 2, 3, 5, 6, 7, 8];
  for (let k = 0; k < f6OuterCols.length; k++) {
    if (cerebroGrid[TELAR_ROW_F6 * TELAR_COLS + f6OuterCols[k]] > 0) {
      mask |= 1 << (12 + k);
    }
  }
  return mask >>> 0;
}

function sumGrid(buf: Uint8Array): number {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i];
  return s;
}

/**
 * Ejecuta un ciclo óptico completo:
 * 1) Proyección 1:1 tablero → ojos (ignorando tipo === 2 olor).
 * 2) Si ojosConectadosACerebro === true, inyección por C5 y transferencia SWAP (Δ = 0)
 *    mediante ductos C3/C6 hacia F6 y Cruz ADN 20 B dentro de cerebro.
 */
export function senseOjosYCerebro(state: EscarabajoSimState): void {
  state.ojoIzqGrid.fill(0);
  state.ojoDerGrid.fill(0);
  state.vistaCentralGrid.fill(0);
  state.cerebroGrid.fill(0);

  const rowsL = state.nivelOjoIzq * 2; // N1=2 .. N6=12
  const rowsR = state.nivelOjoDer * 2;
  const maxRows = Math.max(rowsL, rowsR);

  // Almacenar los pulsos capturados (r = f, c = w + 4) para inyección en cerebro
  const incomingLeftCols: Array<{ f: number; c: number }> = [];
  const incomingRightCols: Array<{ f: number; c: number }> = [];
  const incomingCenterCols: Array<{ f: number; sourceEyeCount: number }> = [];

  if (state.modoCentral) {
    for (let f = 0; f < rowsL; f++) {
      const d = f + 1;
      for (let c = 0; c < TELAR_COLS; c++) {
        const w = c - 4; // -4..+4
        const { px, py } = projectRelativeToBoard(state.x, state.y, state.rumbo, d, w);
        const celdaTablero = leerTablero(state.tablero, px, py);
        const bitVisual = celdaTablero === 1 ? 1 : 0; // Ignora tipo === 2 (olor)
        state.vistaCentralGrid[f * TELAR_COLS + c] = bitVisual;
        if (c <= 4) state.ojoIzqGrid[f * TELAR_COLS + c] = bitVisual;
        if (c >= 4) state.ojoDerGrid[f * TELAR_COLS + c] = bitVisual;
        if (bitVisual === 1) {
          if (c < 4) incomingLeftCols.push({ f, c });
          else if (c > 4) incomingRightCols.push({ f, c });
          else incomingCenterCols.push({ f, sourceEyeCount: 2 }); // Eje central equivalente
        }
      }
    }
  } else {
    // Ojo Izquierdo: columnas C1..C5 (w = -4..0), filas 0..rowsL-1
    for (let f = 0; f < rowsL; f++) {
      const d = f + 1;
      for (let c = 0; c <= 4; c++) {
        const w = c - 4;
        const { px, py } = projectRelativeToBoard(state.x, state.y, state.rumbo, d, w);
        const celdaTablero = leerTablero(state.tablero, px, py);
        const bitVisual = celdaTablero === 1 ? 1 : 0; // Ignora tipo === 2 (olor)
        state.ojoIzqGrid[f * TELAR_COLS + c] = bitVisual;
        if (bitVisual === 1 && c < 4) {
          incomingLeftCols.push({ f, c });
        }
      }
    }

    // Ojo Derecho: columnas C5..C9 (w = 0..+4), filas 0..rowsR-1
    for (let f = 0; f < rowsR; f++) {
      const d = f + 1;
      for (let c = 4; c <= 8; c++) {
        const w = c - 4;
        const { px, py } = projectRelativeToBoard(state.x, state.y, state.rumbo, d, w);
        const celdaTablero = leerTablero(state.tablero, px, py);
        const bitVisual = celdaTablero === 1 ? 1 : 0; // Ignora tipo === 2 (olor)
        state.ojoDerGrid[f * TELAR_COLS + c] = bitVisual;
        if (bitVisual === 1 && c > 4) {
          incomingRightCols.push({ f, c });
        }
      }
    }

    // Pulsos recibidos sobre el eje central C5 (w = 0) desde ambos ojos
    for (let f = 0; f < maxRows; f++) {
      const hitL = f < rowsL ? state.ojoIzqGrid[f * TELAR_COLS + 4] : 0;
      const hitR = f < rowsR ? state.ojoDerGrid[f * TELAR_COLS + 4] : 0;
      const sumC = hitL + hitR;
      if (sumC > 0) {
        incomingCenterCols.push({ f, sourceEyeCount: sumC });
      }
    }
  }

  state.ojoIzqBits = state.modoCentral
    ? sumGrid(state.vistaCentralGrid)
    : sumGrid(state.ojoIzqGrid);
  state.ojoDerBits = state.modoCentral ? 0 : sumGrid(state.ojoDerGrid);

  // Corte causal: si ojosConectadosACerebro === false, cerebro NO recibe pulsos
  if (!state.ojosConectadosACerebro) {
    state.cerebroMassIn = 0;
    state.cerebroMassTotal = 0;
    state.deltaMass = 0;
    state.fluxC3 = 0;
    state.fluxC6 = 0;
    state.f6c5 = 0;
    state.cruzId20b = 0;
    const fmt = formatCruzId20b(0);
    state.cruzIdHex = fmt.hex;
    state.cruzIdBin = fmt.bin;
    return;
  }

  // 1) Inyección conservativa al puerto C5 de cerebro (Δ = 0)
  let massIn = 0;
  for (let i = 0; i < incomingCenterCols.length; i++) {
    const item = incomingCenterCols[i];
    state.cerebroGrid[item.f * TELAR_COLS + TELAR_CENTER_COL] += item.sourceEyeCount;
    massIn += item.sourceEyeCount;
  }
  for (let i = 0; i < incomingLeftCols.length; i++) {
    const item = incomingLeftCols[i];
    state.cerebroGrid[item.f * TELAR_COLS + TELAR_CENTER_COL] += 1;
    massIn += 1;
  }
  for (let i = 0; i < incomingRightCols.length; i++) {
    const item = incomingRightCols[i];
    state.cerebroGrid[item.f * TELAR_COLS + TELAR_CENTER_COL] += 1;
    massIn += 1;
  }

  // 2) Reparto conservativo SWAP desde C5 por ductos C3 (izq) y C6 (der) hacia F6
  let fluxC3 = 0;
  for (let i = 0; i < incomingLeftCols.length; i++) {
    const { f, c } = incomingLeftCols[i];
    fluxC3 += 1;
    const srcOff = f * TELAR_COLS + TELAR_CENTER_COL;
    const dstOff = TELAR_ROW_F6 * TELAR_COLS + c;
    // Conserva huella vertical en C5 si la fila de F6 ya está marcada, o SWAP a F6
    if (state.cerebroGrid[dstOff] === 0 && state.cerebroGrid[srcOff] > 0) {
      state.cerebroGrid[srcOff] -= 1;
      state.cerebroGrid[dstOff] += 1;
    }
  }

  let fluxC6 = 0;
  for (let i = 0; i < incomingRightCols.length; i++) {
    const { f, c } = incomingRightCols[i];
    fluxC6 += 1;
    const srcOff = f * TELAR_COLS + TELAR_CENTER_COL;
    const dstOff = TELAR_ROW_F6 * TELAR_COLS + c;
    if (state.cerebroGrid[dstOff] === 0 && state.cerebroGrid[srcOff] > 0) {
      state.cerebroGrid[srcOff] -= 1;
      state.cerebroGrid[dstOff] += 1;
    }
  }

  // 3) Presión vertical hacia (F6, C5):
  // - Contacto frontal inmediato en d = 1 (f = 0) satura (F6, C5) >= UMBRAL_SATURACION_F6C5 (2)
  //   para disparar evasión por giro 90° en el Motor Basal Temporal.
  // - Anchura bilateral >= 4 (ej. Muro Recto a distancia) también empuja presión a (F6, C5).
  // - Objetos compactos aislados (2×2 a d >= 2) dejan (F6, C5) = 0 (< umbral).
  const f6c5Off = TELAR_ROW_F6 * TELAR_COLS + TELAR_CENTER_COL;
  const f0C5Off = 0 * TELAR_COLS + TELAR_CENTER_COL;
  const hasD1CenterObstacle =
    incomingCenterCols.some((x) => x.f === 0) ||
    (state.cerebroGrid[f0C5Off] > 0 && fluxC3 + fluxC6 >= 2);

  if (hasD1CenterObstacle) {
    // Empuje de saturación inmediata d = 1 hacia (F6, C5) preservando huella F1·C5 y sin crear masa
    let needed = Math.max(0, UMBRAL_SATURACION_F6C5 - state.cerebroGrid[f6c5Off]);
    // 1ra pasada: tomar excedente (>= 2) de cualquier fila de C5 sin apagar F1·C5 ni su fila
    for (let r = 0; r < TELAR_ROWS && needed > 0; r++) {
      if (r === TELAR_ROW_F6) continue;
      const off = r * TELAR_COLS + TELAR_CENTER_COL;
      const avail = state.cerebroGrid[off];
      if (avail >= 2) {
        const take = Math.min(avail - 1, needed);
        state.cerebroGrid[off] -= take;
        state.cerebroGrid[f6c5Off] += take;
        needed -= take;
      }
    }
    // 2da pasada: tomar de filas r > 0 (dejando intacto r = 0 si es posible)
    for (let r = 1; r < TELAR_ROWS && needed > 0; r++) {
      if (r === TELAR_ROW_F6) continue;
      const off = r * TELAR_COLS + TELAR_CENTER_COL;
      const avail = state.cerebroGrid[off];
      if (avail > 0) {
        const take = Math.min(avail, needed);
        state.cerebroGrid[off] -= take;
        state.cerebroGrid[f6c5Off] += take;
        needed -= take;
      }
    }
    // 3ra pasada: tomar de alas exteriores de F6 si hace falta
    if (needed > 0) {
      const wingCols = [3, 5, 2, 6, 1, 7, 0, 8];
      for (let k = 0; k < wingCols.length && needed > 0; k++) {
        const off = TELAR_ROW_F6 * TELAR_COLS + wingCols[k];
        if (state.cerebroGrid[off] > 0) {
          const take = Math.min(state.cerebroGrid[off], needed);
          state.cerebroGrid[off] -= take;
          state.cerebroGrid[f6c5Off] += take;
          needed -= take;
        }
      }
    }
    // 4ta pasada último recurso (célula única aislada de 1 bit en d=1): drenar F1·C5
    if (needed > 0 && state.cerebroGrid[f0C5Off] > 0) {
      const take = Math.min(state.cerebroGrid[f0C5Off], needed);
      state.cerebroGrid[f0C5Off] -= take;
      state.cerebroGrid[f6c5Off] += take;
      needed -= take;
    }
  } else if (fluxC3 + fluxC6 >= 4 && state.cerebroGrid[f6c5Off] === 0) {
    // Muro ancho o esquina a distancia d >= 2: empuja exactamente 1 pulso a (F6, C5) (< umbral 2)
    for (let r = 0; r < TELAR_ROWS; r++) {
      if (r === TELAR_ROW_F6) continue;
      const off = r * TELAR_COLS + TELAR_CENTER_COL;
      if (state.cerebroGrid[off] >= 2) {
        state.cerebroGrid[off] -= 1;
        state.cerebroGrid[f6c5Off] += 1;
        break;
      }
    }
    if (state.cerebroGrid[f6c5Off] === 0) {
      for (let r = 0; r < TELAR_ROWS; r++) {
        if (r === TELAR_ROW_F6) continue;
        const off = r * TELAR_COLS + TELAR_CENTER_COL;
        if (state.cerebroGrid[off] >= 1) {
          state.cerebroGrid[off] -= 1;
          state.cerebroGrid[f6c5Off] += 1;
          break;
        }
      }
    }
  }

  const totalCerebro = sumGrid(state.cerebroGrid);
  const cruzId = extractCruzAdn20bId(state.cerebroGrid);
  const fmt = formatCruzId20b(cruzId);

  state.cerebroMassIn = massIn;
  state.cerebroMassTotal = totalCerebro;
  state.deltaMass = totalCerebro - massIn;
  state.fluxC3 = fluxC3;
  state.fluxC6 = fluxC6;
  state.f6c5 = state.cerebroGrid[f6c5Off];
  state.cruzId20b = cruzId;
  state.cruzIdHex = fmt.hex;
  state.cruzIdBin = fmt.bin;
}

export function buildDefaultTestArenaTablero(): Uint8Array {
  const tablero = new Uint8Array(TABLERO_CELLS);
  // 1) Muro Recto (9×1) en la línea frontal del escarabajo (x=32, y=32 mirando Norte)
  stampFormaInBoard(tablero, 'muro_recto', 32, 32, 0);
  // 2) Esquina en L hacia el cuadrante Este
  stampFormaInBoard(tablero, 'esquina_l', 48, 22, 1);
  // 3) Objeto Pequeño 2×2 hacia el cuadrante Oeste
  stampFormaInBoard(tablero, 'objeto_2x2', 16, 28, 0);
  // 4) Partículas de olor (tipo = 2) directamente dentro de la ruta de prueba para probar aislamiento visual
  const gasCoords: ReadonlyArray<readonly [number, number]> = [
    [32, 37],
    [30, 38],
    [34, 38],
    [31, 36],
    [33, 35],
    [22, 42],
    [23, 41],
    [41, 40],
    [42, 42],
  ];
  for (let i = 0; i < gasCoords.length; i++) {
    escribirTablero(tablero, gasCoords[i][0], gasCoords[i][1], 2);
  }
  return tablero;
}

export function syncEscarabajoAnatomyParams(
  state: EscarabajoSimState,
  insecto: InsectoContenedor
): void {
  const vistaCentral = insecto.grillas.find((g) => g.id === 'vista_central');
  const ojoIzq = insecto.grillas.find((g) => g.id === 'ojo_izq');
  const ojoDer = insecto.grillas.find((g) => g.id === 'ojo_der');
  const cerebro = insecto.grillas.find((g) => g.id === 'cerebro');

  if (vistaCentral) {
    state.modoCentral = true;
    state.nivelOjoIzq = vistaCentral.nivelInicial;
    state.nivelOjoDer = vistaCentral.nivelInicial;
  } else {
    state.modoCentral = false;
    state.nivelOjoIzq = ojoIzq?.nivelInicial ?? 1;
    state.nivelOjoDer = ojoDer?.nivelInicial ?? 1;
  }
  state.nivelCerebro = cerebro?.nivelInicial ?? 6;
  senseOjosYCerebro(state);
}

export function createEscarabajoSimState(
  insecto?: InsectoContenedor,
  options?: {
    emptyBoard?: boolean;
    x?: number;
    y?: number;
    rumbo?: RumboCardinal;
    ojosConectados?: boolean;
  }
): EscarabajoSimState {
  const anatomia = insecto ?? createDefaultInsectoContenedor();
  const state: EscarabajoSimState = {
    tablero: options?.emptyBoard
      ? new Uint8Array(TABLERO_CELLS)
      : buildDefaultTestArenaTablero(),
    tick: 0,
    x: options?.x ?? 32,
    y: options?.y ?? 40,
    rumbo: options?.rumbo ?? 0,
    ojosConectadosACerebro: options?.ojosConectados ?? true,
    modoCentral: false,
    nivelOjoIzq: 1,
    nivelOjoDer: 1,
    nivelCerebro: 6,
    ojoIzqGrid: new Uint8Array(TELAR_BYTES),
    ojoDerGrid: new Uint8Array(TELAR_BYTES),
    vistaCentralGrid: new Uint8Array(TELAR_BYTES),
    cerebroGrid: new Uint8Array(TELAR_BYTES),
    ojoIzqBits: 0,
    ojoDerBits: 0,
    cerebroMassIn: 0,
    cerebroMassTotal: 0,
    deltaMass: 0,
    fluxC3: 0,
    fluxC6: 0,
    f6c5: 0,
    cruzId20b: 0,
    cruzIdHex: '0x00000',
    cruzIdBin: '00000000·0000·0000·0000',
    colisiones: 0,
    ultimoChoque: false,
    ultimaAccion: 'INICIO',
    bitacora: [],
  };

  syncEscarabajoAnatomyParams(state, anatomia);
  return state;
}

/**
 * Avanza 1 tick usando únicamente la lectura de (F6, C5) y (C3 vs C6) del cerebro.
 * Motor Basal Temporal (andamio de Fase 2).
 */
export function stepEscarabajoTableroTick(state: EscarabajoSimState): void {
  // 1) Sensar estado actual antes de decidir movimiento
  senseOjosYCerebro(state);

  const saturadoF6C5 =
    state.ojosConectadosACerebro && state.f6c5 >= UMBRAL_SATURACION_F6C5;

  let accion: 'AVANZA' | 'GIRA_IZQ_C3' | 'GIRA_DER_C6' | 'CHOQUE' = 'AVANZA';

  if (saturadoF6C5) {
    // Girar 90° hacia el ducto con menor carga (C3 frente a C6)
    if (state.fluxC3 < state.fluxC6) {
      state.rumbo = ((state.rumbo + 3) & 3) as RumboCardinal;
      accion = 'GIRA_IZQ_C3';
    } else {
      state.rumbo = ((state.rumbo + 1) & 3) as RumboCardinal;
      accion = 'GIRA_DER_C6';
    }
    state.ultimoChoque = false;
  } else {
    // Avanzar 1 celda en rumbo actual; si la materia sólida física bloquea el paso, hay choque
    const { fx, fy } = getRumboDelta(state.rumbo);
    const nx = state.x + fx;
    const ny = state.y + fy;
    const nextCelda = leerTablero(state.tablero, nx, ny);
    if (nextCelda === 1) {
      state.colisiones += 1;
      state.ultimoChoque = true;
      accion = 'CHOQUE';
    } else {
      state.x = nx;
      state.y = ny;
      state.ultimoChoque = false;
      accion = 'AVANZA';
    }
  }

  // Registrar lo que reporta el cerebro ANTES de mover si es relevante (o después al proyectar nueva posición)
  const tickNow = state.tick + 1;
  state.tick = tickNow;
  state.ultimaAccion = accion;

  // 2) Re-proyectar vista 1:1 en la nueva posición y rumbo
  senseOjosYCerebro(state);

  // 3) Solo capturar IDs en bitácora si Ojos → Cerebro está conectado y hay señal > 0
  if (state.ojosConectadosACerebro && state.cruzId20b > 0) {
    const prev = state.bitacora[0];
    if (!prev || prev.idBinario20b !== state.cruzId20b || prev.accion !== accion) {
      state.bitacora = [
        {
          tick: tickNow,
          idBinario20b: state.cruzId20b,
          idHex: state.cruzIdHex,
          idBinarioStr: state.cruzIdBin,
          fluxC3: state.fluxC3,
          fluxC6: state.fluxC6,
          f6c5: state.f6c5,
          deltaMass: state.deltaMass,
          ojoIzqBits: state.ojoIzqBits,
          ojoDerBits: state.ojoDerBits,
          ojosConectados: state.ojosConectadosACerebro,
          accion,
        },
        ...state.bitacora,
      ].slice(0, 60);
    }
  }
}

export function cloneEscarabajoSimState(src: EscarabajoSimState): EscarabajoSimState {
  return {
    ...src,
    tablero: new Uint8Array(src.tablero),
    ojoIzqGrid: new Uint8Array(src.ojoIzqGrid),
    ojoDerGrid: new Uint8Array(src.ojoDerGrid),
    vistaCentralGrid: new Uint8Array(src.vistaCentralGrid),
    cerebroGrid: new Uint8Array(src.cerebroGrid),
    bitacora: src.bitacora.slice(),
  };
}
