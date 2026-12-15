/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ESPEJO 1:1 EN TYPESCRIPT DEL NÚCLEO ÚNICO C99 (luct-c99/luct_automata.c)
 * - Reproduce exactamente luct_config_default, luct_contenedor_init,
 *   luct_contenedor_inyectar_c5, luct_contenedor_step, luct_contenedor_cruz_20b,
 *   luct_red_init, luct_red_conectar, luct_red_inyectar, luct_red_step y
 *   luct_red_masa_total sin alterar reglas ni constantes.
 */

export const LUCT_FILAS = 12;
export const LUCT_COLS = 9;
export const LUCT_CONTENEDOR_BYTES = 108;
export const LUCT_MAX_CARGA_CELDA = 63;
export const LUCT_UMBRAL_POLO = 36;
export const LUCT_TECHO_F6 = 54;
export const LUCT_NUCLEO_F6 = 27;
export const LUCT_UMBRAL_REPOSO = 60;
export const LUCT_PASO_RETORNO = 6;
export const LUCT_MAX_NODOS = 64;
export const LUCT_MAX_ENLACES = 128;

export type LuctStartMode = 'LUCT_START_ELASTICO_N1' | 'LUCT_START_COMPLETO_N6';
export type LuctF7Mode = 'LUCT_F7_PEDAL_ACTIVO' | 'LUCT_F7_GUARDA_00';
export type LuctPuerto =
  | 'LUCT_PUERTO_F6_C5_OUT'
  | 'LUCT_PUERTO_C3'
  | 'LUCT_PUERTO_C6'
  | 'LUCT_PUERTO_C5_IN';

export interface LuctConfig {
  start_mode: LuctStartMode;
  f7_mode: LuctF7Mode;
  umbral_polo: number;
  techo_f6: number;
  nucleo_f6: number;
  umbral_reposo: number;
}

export interface LuctContenedor {
  m: number[][]; // 12 x 9 enteros exactos >= 0
  c9_reloj: number[]; // 12 relojes mod 7
  mascara_filas: number;
  nivel: number; // 1..6
  masa_inyectada: number;
  out_f6_c5: number;
  flujo_c3_acum: number;
  flujo_c6_acum: number;
  total_disparos_f6: number;
  eventos_modo_a: number;
  eventos_modo_b: number;
  cfg: LuctConfig;
}

export interface LuctEnlace {
  origen: number;
  p_origen: LuctPuerto;
  destino: number;
  p_destino: LuctPuerto;
}

export interface LuctRed {
  nodos: LuctContenedor[];
  num_nodos: number;
  enlaces: LuctEnlace[];
  num_enlaces: number;
  masa_total_inyectada: number;
  tick: number;
}

const MASCARA_NIVEL: readonly number[] = [
  0x000,
  0x0420, // N1: F6 (bit 5) + F11 (bit 10)
  0x0470, // N2: + F5 (4), F7 (6)
  0x0c71, // N3: + F1 (0), F12 (11)
  0x0e73, // N4: + F2 (1), F10 (9)
  0x0f77, // N5: + F3 (2), F9 (8)
  0x0fff, // N6: 12 filas activas (bits 0..11)
];

function actualizarMascaraNivel(a: LuctContenedor): void {
  a.mascara_filas = MASCARA_NIVEL[a.nivel] ?? 0x0fff;
  if (a.cfg.f7_mode === 'LUCT_F7_GUARDA_00') {
    a.mascara_filas &= ~(1 << 6);
    if (a.nivel >= 2) {
      a.mascara_filas |= 1 << 7;
    }
  }
}

export function luctConfigDefault(
  start_mode: LuctStartMode,
  f7_mode: LuctF7Mode
): LuctConfig {
  return {
    start_mode,
    f7_mode,
    umbral_polo: LUCT_UMBRAL_POLO,
    techo_f6: LUCT_TECHO_F6,
    nucleo_f6: LUCT_NUCLEO_F6,
    umbral_reposo: LUCT_UMBRAL_REPOSO,
  };
}

export function luctContenedorInit(cfgInput: LuctConfig): LuctContenedor {
  const cfg: LuctConfig = {
    ...cfgInput,
    nucleo_f6: cfgInput.nucleo_f6 > cfgInput.techo_f6 ? cfgInput.techo_f6 : cfgInput.nucleo_f6,
  };
  const m = Array.from({ length: LUCT_FILAS }, () => new Array<number>(LUCT_COLS).fill(0));
  const c9_reloj = new Array<number>(LUCT_FILAS).fill(0);
  const a: LuctContenedor = {
    m,
    c9_reloj,
    mascara_filas: 0,
    nivel: cfg.start_mode === 'LUCT_START_COMPLETO_N6' ? 6 : 1,
    masa_inyectada: 0,
    out_f6_c5: 0,
    flujo_c3_acum: 0,
    flujo_c6_acum: 0,
    total_disparos_f6: 0,
    eventos_modo_a: 0,
    eventos_modo_b: 0,
    cfg,
  };
  actualizarMascaraNivel(a);
  return a;
}

export function luctContenedorSumaFila(a: LuctContenedor, f: number): number {
  if (f < 0 || f >= LUCT_FILAS) return 0;
  let s = 0;
  for (let c = 0; c < LUCT_COLS; c++) s += a.m[f][c];
  return s;
}

export function luctContenedorMasaInterna(a: LuctContenedor): number {
  let s = 0;
  for (let f = 0; f < LUCT_FILAS; f++) s += luctContenedorSumaFila(a, f);
  return s;
}

export function luctContenedorMasaTotal(a: LuctContenedor): number {
  return luctContenedorMasaInterna(a) + a.out_f6_c5;
}

export function luctContenedorCruz20b(a: LuctContenedor): number {
  let mask = 0;
  let bit = 0;
  for (let f = 0; f < LUCT_FILAS; f++) {
    if (a.m[f][4] > 0) mask |= 1 << bit;
    bit++;
  }
  for (let c = 0; c < LUCT_COLS; c++) {
    if (c === 4) continue;
    if (a.m[5][c] > 0) mask |= 1 << bit;
    bit++;
  }
  return mask >>> 0;
}

export function luctContenedorSumaAlaIzq(a: LuctContenedor): number {
  let s = 0;
  for (let f = 0; f < LUCT_FILAS; f++) {
    s += a.m[f][1] + a.m[f][2] + a.m[f][3];
  }
  return s;
}

export function luctContenedorSumaAlaDer(a: LuctContenedor): number {
  let s = 0;
  for (let f = 0; f < LUCT_FILAS; f++) {
    s += a.m[f][5] + a.m[f][6] + a.m[f][7];
  }
  return s;
}

export function luctContenedorInyectarC5(
  a: LuctContenedor,
  fila: number,
  q: number
): void {
  if (fila < 0 || fila >= LUCT_FILAS || q <= 0) return;
  const fDest = a.cfg.f7_mode === 'LUCT_F7_GUARDA_00' && fila === 6 ? 7 : fila;
  const amount = Math.floor(q);
  a.m[fDest][4] += amount;
  a.masa_inyectada += amount;
}

function filaPermitida(a: LuctContenedor, f: number): boolean {
  if (f === 5) return false;
  if (a.cfg.f7_mode === 'LUCT_F7_GUARDA_00' && f === 6) return false;
  return ((a.mascara_filas >> f) & 1) !== 0;
}

function swapEnMatriz(
  m: number[][],
  fr: number,
  fc: number,
  tr: number,
  tc: number,
  q: number
): void {
  const avail = m[fr][fc];
  const transf = avail >= q ? q : avail;
  m[fr][fc] -= transf;
  m[tr][tc] += transf;
}

function drenarPoloAF6(a: LuctContenedor, filaPolo: number): void {
  const ordenCols = [4, 3, 6, 1, 7];
  const s = luctContenedorSumaFila(a, filaPolo);
  if (s <= a.cfg.umbral_polo) return;
  let rem = s - a.cfg.umbral_polo;
  for (let k = 0; k < 5 && rem > 0; k++) {
    const c = ordenCols[k];
    const q = a.m[filaPolo][c] < rem ? a.m[filaPolo][c] : rem;
    swapEnMatriz(a.m, filaPolo, c, 5, c, q);
    rem -= q;
  }
}

export function luctContenedorStep(a: LuctContenedor): void {
  const loopRows = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11];
  const activeCols = [1, 3, 4, 6, 7];

  // 1. Crecimiento elástico por saturación (N1 -> N6)
  const sF6 = luctContenedorSumaFila(a, 5);
  const sF11 = luctContenedorSumaFila(a, 10);
  if ((sF6 >= a.cfg.techo_f6 || sF11 >= a.cfg.techo_f6) && a.nivel < 6) {
    const pares: readonly [number, number][] = [
      [4, 6],
      [0, 11],
      [1, 9],
      [2, 8],
      [3, 7],
    ];
    const idx = a.nivel - 1;
    const fa = pares[idx][0];
    const fb =
      a.cfg.f7_mode === 'LUCT_F7_GUARDA_00' && pares[idx][1] === 6 ? 7 : pares[idx][1];
    const exc = a.m[5][4] > a.cfg.nucleo_f6 ? a.m[5][4] - a.cfg.nucleo_f6 : 0;
    if (exc > 0) {
      const mitad = Math.floor(exc / 2);
      swapEnMatriz(a.m, 5, 4, fa, 4, mitad);
      swapEnMatriz(a.m, 5, 4, fb, 4, exc - mitad);
    } else if (sF11 >= a.cfg.techo_f6 && sF11 > a.cfg.nucleo_f6) {
      const excF11 = sF11 - a.cfg.nucleo_f6;
      let mitadA = Math.floor(excF11 / 2);
      let mitadB = excF11 - mitadA;
      const f11Cols = [4, 3, 6, 1, 7];
      for (let k = 0; k < 5 && (mitadA > 0 || mitadB > 0); k++) {
        const col = f11Cols[k];
        if (mitadA > 0 && a.m[10][col] > 0) {
          const qa = a.m[10][col] < mitadA ? a.m[10][col] : mitadA;
          swapEnMatriz(a.m, 10, col, fa, 4, qa);
          mitadA -= qa;
        }
        if (mitadB > 0 && a.m[10][col] > 0) {
          const qb = a.m[10][col] < mitadB ? a.m[10][col] : mitadB;
          swapEnMatriz(a.m, 10, col, fb, 4, qb);
          mitadB -= qb;
        }
      }
    }
    a.nivel++;
    actualizarMascaraNivel(a);
  }

  // 2. Transporte vertical toroidal entre filas activas
  const actList: number[] = [];
  for (let i = 0; i < 11; i++) {
    const r = loopRows[i];
    if (filaPermitida(a, r)) actList.push(r);
  }
  const actN = actList.length;
  if (actN > 1) {
    const sendBuf = Array.from({ length: LUCT_FILAS }, () => new Array<number>(LUCT_COLS).fill(0));
    for (let i = 0; i < actN; i++) {
      const cur = actList[i];
      for (let k = 0; k < 5; k++) {
        const c = activeCols[k];
        sendBuf[cur][c] = Math.floor(a.m[cur][c] / 2);
      }
    }
    for (let i = 0; i < actN; i++) {
      const cur = actList[i];
      const nxt = actList[(i + 1) % actN];
      for (let k = 0; k < 5; k++) {
        const c = activeCols[k];
        swapEnMatriz(a.m, cur, c, nxt, c, sendBuf[cur][c]);
      }
    }
  }

  // 3. Válvula C5 reparte simétricamente hacia ductos C3 (col 2) y C6 (col 5)
  for (let i = 0; i < actN; i++) {
    const f = actList[i];
    const x = a.m[f][4];
    if (x >= 2) {
      const qDuct = Math.floor(x / 8) + (x < 8 ? 1 : 0);
      swapEnMatriz(a.m, f, 4, f, 2, qDuct);
      swapEnMatriz(a.m, f, 4, f, 5, qDuct);
      a.flujo_c3_acum += qDuct;
      a.flujo_c6_acum += qDuct;
    }
  }

  // 4. Ductos C3 y C6 drenan hacia {C2,C4} y {C7,C8} en espejo exacto
  for (let f = 0; f < LUCT_FILAS; f++) {
    if (a.m[f][2] > 0) {
      const q = a.m[f][2];
      const qExt = Math.floor(q / 2);
      swapEnMatriz(a.m, f, 2, f, 1, qExt);
      swapEnMatriz(a.m, f, 2, f, 3, q - qExt);
    }
    if (a.m[f][5] > 0) {
      const q = a.m[f][5];
      const qExt = Math.floor(q / 2);
      swapEnMatriz(a.m, f, 5, f, 7, qExt);
      swapEnMatriz(a.m, f, 5, f, 6, q - qExt);
    }
  }

  // 5. Pedaleo en polo Z-: F5<->F7 (modo pedal) o F5<->F8 vía puente F6
  if (a.nivel >= 2) {
    if (a.cfg.f7_mode === 'LUCT_F7_PEDAL_ACTIVO') {
      for (let k = 0; k < 5; k++) {
        const c = activeCols[k];
        const tmp = a.m[4][c];
        a.m[4][c] = a.m[6][c];
        a.m[6][c] = tmp;
      }
      drenarPoloAF6(a, 4);
      drenarPoloAF6(a, 6);
    } else {
      drenarPoloAF6(a, 4);
      drenarPoloAF6(a, 7);
    }
  }

  // 6. Disparo de salida única (F6, C5) al alcanzar techo_f6
  const f6Sum = luctContenedorSumaFila(a, 5);
  if (f6Sum >= a.cfg.techo_f6 && f6Sum > a.cfg.nucleo_f6) {
    const disparo = f6Sum - a.cfg.nucleo_f6;
    let rem = disparo;
    const dC5 = a.m[5][4] < rem ? a.m[5][4] : rem;
    a.m[5][4] -= dC5;
    rem -= dC5;
    const f6OutCols = [3, 6, 1, 7];
    for (let k = 0; k < 4 && rem > 0; k++) {
      const c = f6OutCols[k];
      const dc = a.m[5][c] < rem ? a.m[5][c] : rem;
      a.m[5][c] -= dc;
      rem -= dc;
    }
    const emitido = disparo - rem;
    a.out_f6_c5 += emitido;
    if (emitido > 0) a.total_disparos_f6++;
  }

  // 7. Válvula adaptativa 1-bit: Modo A vs Modo B
  if (a.nivel >= 2) {
    const f4Actual = luctContenedorSumaFila(a, 3);
    const f5Actual = luctContenedorSumaFila(a, 4);
    if (f4Actual + f5Actual > a.cfg.umbral_reposo) {
      a.eventos_modo_a++;
    } else {
      const espacioF5 = f5Actual < a.cfg.umbral_polo ? a.cfg.umbral_polo - f5Actual : 0;
      const f6Rem = luctContenedorSumaFila(a, 5);
      const cand = f6Rem < espacioF5 ? f6Rem : espacioF5;
      const paso = cand < LUCT_PASO_RETORNO ? cand : LUCT_PASO_RETORNO;
      if (paso > 0) {
        let rem = paso;
        const rC5 = a.m[5][4] < rem ? a.m[5][4] : rem;
        swapEnMatriz(a.m, 5, 4, 4, 4, rC5);
        rem -= rC5;
        const retCols = [3, 6, 1, 7];
        for (let k = 0; k < 4 && rem > 0; k++) {
          const c = retCols[k];
          const rc = a.m[5][c] < rem ? a.m[5][c] : rem;
          swapEnMatriz(a.m, 5, c, 4, c, rc);
          rem -= rc;
        }
        a.eventos_modo_b++;
      }
    }
  }

  // 8. Reloj C9 mod 7 desacoplado de carga física
  for (let f = 0; f < LUCT_FILAS; f++) {
    const r = a.c9_reloj[f] + 1;
    a.c9_reloj[f] = r >= 7 ? 0 : r;
  }
}

export function luctRedInit(numNodos: number, cfg: LuctConfig): LuctRed | null {
  if (numNodos <= 0 || numNodos > LUCT_MAX_NODOS) return null;
  const nodos: LuctContenedor[] = [];
  for (let i = 0; i < numNodos; i++) {
    nodos.push(luctContenedorInit(cfg));
  }
  return {
    nodos,
    num_nodos: numNodos,
    enlaces: [],
    num_enlaces: 0,
    masa_total_inyectada: 0,
    tick: 0,
  };
}

export function luctRedConectar(
  red: LuctRed,
  orig: number,
  po: LuctPuerto,
  dest: number,
  pd: LuctPuerto
): boolean {
  if (orig < 0 || orig >= red.num_nodos || dest < 0 || dest >= red.num_nodos || orig === dest) {
    return false;
  }
  if (po === 'LUCT_PUERTO_C5_IN' || pd === 'LUCT_PUERTO_F6_C5_OUT') return false;
  if (red.num_enlaces >= LUCT_MAX_ENLACES) return false;
  for (let i = 0; i < red.num_enlaces; i++) {
    const cur = red.enlaces[i];
    if (cur.origen === orig && cur.p_origen === po && cur.destino === dest && cur.p_destino === pd) {
      return false;
    }
  }
  red.enlaces.push({ origen: orig, p_origen: po, destino: dest, p_destino: pd });
  red.num_enlaces++;
  return true;
}

export function luctRedInyectar(
  red: LuctRed,
  nodo: number,
  fila: number,
  q: number
): void {
  if (nodo < 0 || nodo >= red.num_nodos || fila < 0 || fila >= LUCT_FILAS || q <= 0) return;
  const amount = Math.floor(q);
  luctContenedorInyectarC5(red.nodos[nodo], fila, amount);
  red.masa_total_inyectada += amount;
}

export function luctRedStep(red: LuctRed): void {
  for (let i = 0; i < red.num_nodos; i++) {
    luctContenedorStep(red.nodos[i]);
  }

  const fanoutF6 = new Array<number>(red.num_nodos).fill(0);
  const poolF6 = new Array<number>(red.num_nodos).fill(0);
  const usadosF6 = new Array<number>(red.num_nodos).fill(0);

  for (let k = 0; k < red.num_enlaces; k++) {
    const e = red.enlaces[k];
    if (e.p_origen === 'LUCT_PUERTO_F6_C5_OUT' && e.origen < red.num_nodos) {
      fanoutF6[e.origen]++;
    }
  }
  for (let i = 0; i < red.num_nodos; i++) {
    poolF6[i] = red.nodos[i].out_f6_c5;
  }

  for (let k = 0; k < red.num_enlaces; k++) {
    const e = red.enlaces[k];
    const src = red.nodos[e.origen];
    const dst = red.nodos[e.destino];

    const destCol = e.p_destino === 'LUCT_PUERTO_C3' ? 2 : e.p_destino === 'LUCT_PUERTO_C6' ? 5 : 4;
    const destRow =
      e.p_destino === 'LUCT_PUERTO_C5_IN' ||
      e.p_destino === 'LUCT_PUERTO_F6_C5_OUT' ||
      dst.nivel < 3
        ? 5
        : 0;

    if (e.p_origen === 'LUCT_PUERTO_F6_C5_OUT' && poolF6[e.origen] > 0) {
      const fCnt = fanoutF6[e.origen];
      const idx = ++usadosF6[e.origen];
      let q = Math.floor(poolF6[e.origen] / fCnt);
      if (idx === fCnt) {
        q += poolF6[e.origen] % fCnt;
      }
      if (q > 0 && src.out_f6_c5 >= q) {
        src.out_f6_c5 -= q;
        dst.m[destRow][destCol] += q;
      }
    } else if (e.p_origen === 'LUCT_PUERTO_C3') {
      const srcRow = src.m[5][1] > 1 ? 5 : 10;
      if (src.m[srcRow][1] > 1) {
        const q = Math.floor(src.m[srcRow][1] / 2);
        swapEnMatriz(src.m, srcRow, 1, dst.m === src.m ? srcRow : destRow, destCol, q);
      }
    } else if (e.p_origen === 'LUCT_PUERTO_C6') {
      const srcRow = src.m[5][7] > 1 ? 5 : 10;
      if (src.m[srcRow][7] > 1) {
        const q = Math.floor(src.m[srcRow][7] / 2);
        swapEnMatriz(src.m, srcRow, 7, dst.m === src.m ? srcRow : destRow, destCol, q);
      }
    }
  }

  red.tick++;
}

export function luctRedMasaTotal(red: LuctRed): number {
  let s = 0;
  for (let i = 0; i < red.num_nodos; i++) {
    s += luctContenedorMasaTotal(red.nodos[i]);
  }
  return s;
}

export const LUCT_MAX_FLUJO_ADUANA = 4032;

export type LuctEstadoAduana =
  | 'ADUANA_RANGO_INSUFICIENTE'
  | 'ADUANA_REPOSO_CIERRE_C9'
  | 'ADUANA_ENLACE_PERMEABLE'
  | 'ADUANA_ENLACE_SATURADO'
  | 'ADUANA_ACTIVO_CONTRACCION'
  | 'ADUANA_ACTIVO_REDISTRIB';

export interface LuctTicketAduana {
  estado: LuctEstadoAduana;
  col: number;
  q_oct: number;
  r_oct: number;
  t_mod7: number;
  mod504: number;
}

export function luctAduanaEvaluar(n: number, occ_frontera: number): LuctTicketAduana {
  if (n < 0 || n > LUCT_MAX_FLUJO_ADUANA) {
    return {
      estado: 'ADUANA_RANGO_INSUFICIENTE',
      col: 0,
      q_oct: 0,
      r_oct: 0,
      t_mod7: 0,
      mod504: 0,
    };
  }
  const u = Math.floor(n);
  const col = u % 9;
  const q_oct = u >> 3;
  const r_oct = u & 0x07;
  const t_mod7 = u % 7;
  const mod504 = u % 504;

  let estado: LuctEstadoAduana;
  if (col === 0 && t_mod7 === 0) {
    estado = 'ADUANA_REPOSO_CIERRE_C9';
  } else if (col === 3 || col === 6) {
    estado =
      occ_frontera <= LUCT_MAX_CARGA_CELDA
        ? 'ADUANA_ENLACE_PERMEABLE'
        : 'ADUANA_ENLACE_SATURADO';
  } else if ((q_oct & 0x07) === 5) {
    estado = 'ADUANA_ACTIVO_CONTRACCION';
  } else {
    estado = 'ADUANA_ACTIVO_REDISTRIB';
  }

  return { estado, col, q_oct, r_oct, t_mod7, mod504 };
}

