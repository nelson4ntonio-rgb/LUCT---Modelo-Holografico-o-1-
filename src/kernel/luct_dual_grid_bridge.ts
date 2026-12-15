/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * COMPLEMENTO CV3 — CAPA DE ENTRADA DUAL 5×3 (GRILLA INDUCTIVA L + CAPACITIVA C)
 * Y FICHA DE PUENTE DE 5 CAMPOS CONGELADA
 *
 * Opera estrictamente por encima de luct_ports / luct-c99 sin modificar
 * luct_automata.h ni luct_automata.c.
 */

export const DUAL_FILAS = 3;
export const DUAL_COLS = 5;
export const DUAL_CELDAS_BASE = DUAL_FILAS * DUAL_COLS; // 15
export const DUAL_PAR_BASE = DUAL_CELDAS_BASE * 2; // 30

export const FICHA_PUENTE_STORAGE_KEY = 'luct_ficha_puente_cv3_v1';

export type EscalaMultiplo15 = 1 | 2 | 3 | 6;
export type ReglaEmparejamiento =
  | 'XOR_POLARIDAD_INVERSA'
  | 'LECTURA_SOMBRA_RGB_BN'
  | 'BINARIO_DIRECTO';
export type RegimenReposo = 'PORTADORA_4_5' | 'REPOSO_CERO';
export type PesoPorBitCal = 6 | 9;
export type ModoF7Puente = 'PEDAL_ACTIVO' | 'GUARDA_00';

export interface FichaPuenteCV3 {
  escalaMultiplo15: EscalaMultiplo15;
  paridadAlternada: boolean;
  reglaEmparejamiento: ReglaEmparejamiento;
  regimenReposo: RegimenReposo;
  pesoPorBit: PesoPorBitCal;
  modoArranque: 'LUCT_START_COMPLETO_N6';
  filaInyeccion: 5;
  f7Mode: ModoF7Puente;
  subTicksPorPaso: 4;
  toleranciaHamming: 0 | 1 | 2;
  ventanaCadencia: number;
  congelada: boolean;
  fechaCongeladoIso: string | null;
}

export interface DualGridChannelEval {
  filas: number;
  cols: number;
  celdasPorPolo: number;
  bitsL: number;
  bitsC: number;
  bitsActivos: number;
  saldoPolaridad: number;
  cargaInyectable: number;
  portadoraReposo: 0 | 4 | 5;
  mascaraDelta: number[];
}

export interface RgbPixelInput {
  r: number;
  g: number;
  b: number;
}

export interface SombraEvalResult {
  grillaL: number[];
  luminanciaMedia: number;
  cromaDescartadaTotal: number;
}

export function createDefaultFichaPuenteCV3(): FichaPuenteCV3 {
  return {
    escalaMultiplo15: 1,
    paridadAlternada: true,
    reglaEmparejamiento: 'XOR_POLARIDAD_INVERSA',
    regimenReposo: 'PORTADORA_4_5',
    pesoPorBit: 6,
    modoArranque: 'LUCT_START_COMPLETO_N6',
    filaInyeccion: 5,
    f7Mode: 'PEDAL_ACTIVO',
    subTicksPorPaso: 4,
    toleranciaHamming: 0,
    ventanaCadencia: 8,
    congelada: true,
    fechaCongeladoIso: null,
  };
}

export function loadFichaPuenteCV3(): FichaPuenteCV3 {
  if (typeof window === 'undefined') return createDefaultFichaPuenteCV3();
  try {
    const raw = window.localStorage.getItem(FICHA_PUENTE_STORAGE_KEY);
    if (!raw) return createDefaultFichaPuenteCV3();
    const parsed = JSON.parse(raw) as Partial<FichaPuenteCV3>;
    const def = createDefaultFichaPuenteCV3();
    const escala =
      parsed.escalaMultiplo15 === 1 ||
      parsed.escalaMultiplo15 === 2 ||
      parsed.escalaMultiplo15 === 3 ||
      parsed.escalaMultiplo15 === 6
        ? parsed.escalaMultiplo15
        : def.escalaMultiplo15;
    const regla =
      parsed.reglaEmparejamiento === 'XOR_POLARIDAD_INVERSA' ||
      parsed.reglaEmparejamiento === 'LECTURA_SOMBRA_RGB_BN' ||
      parsed.reglaEmparejamiento === 'BINARIO_DIRECTO'
        ? parsed.reglaEmparejamiento
        : def.reglaEmparejamiento;
    const reposo =
      parsed.regimenReposo === 'PORTADORA_4_5' || parsed.regimenReposo === 'REPOSO_CERO'
        ? parsed.regimenReposo
        : def.regimenReposo;
    const peso: PesoPorBitCal = parsed.pesoPorBit === 9 ? 9 : 6;
    const f7Mode: ModoF7Puente =
      parsed.f7Mode === 'GUARDA_00' ? 'GUARDA_00' : 'PEDAL_ACTIVO';
    const tol =
      parsed.toleranciaHamming === 1 || parsed.toleranciaHamming === 2
        ? parsed.toleranciaHamming
        : 0;
    const ventana =
      typeof parsed.ventanaCadencia === 'number' &&
      parsed.ventanaCadencia >= 4 &&
      parsed.ventanaCadencia <= 32
        ? Math.floor(parsed.ventanaCadencia)
        : def.ventanaCadencia;

    return {
      escalaMultiplo15: escala,
      paridadAlternada:
        typeof parsed.paridadAlternada === 'boolean'
          ? parsed.paridadAlternada
          : def.paridadAlternada,
      reglaEmparejamiento: regla,
      regimenReposo: reposo,
      pesoPorBit: peso,
      modoArranque: 'LUCT_START_COMPLETO_N6',
      filaInyeccion: 5,
      f7Mode,
      subTicksPorPaso: 4,
      toleranciaHamming: tol,
      ventanaCadencia: ventana,
      congelada: typeof parsed.congelada === 'boolean' ? parsed.congelada : true,
      fechaCongeladoIso:
        typeof parsed.fechaCongeladoIso === 'string' ? parsed.fechaCongeladoIso : null,
    };
  } catch {
    return createDefaultFichaPuenteCV3();
  }
}

export function saveFichaPuenteCV3(cfg: FichaPuenteCV3): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FICHA_PUENTE_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Sin bloqueo si storage está restringido
  }
}

export function getEscalaMeta(escala: EscalaMultiplo15): {
  etiqueta: string;
  celdasPorPolo: number;
  celdasPar: number;
  equivalencia108B: string;
} {
  switch (escala) {
    case 2:
      return {
        etiqueta: 'Par Mínimo 2 × 15 (30 por polo)',
        celdasPorPolo: 30,
        celdasPar: 60,
        equivalencia108B: '2 bloques elementales (Campo 15 × 2)',
      };
    case 3:
      return {
        etiqueta: 'Hemisferio Activo 3 × 15 (45 por polo)',
        celdasPorPolo: 45,
        celdasPar: 90,
        equivalencia108B: '1 hemisferio activo (5 × 9 = 45 B)',
      };
    case 6:
      return {
        etiqueta: 'Contenedor Activo 6 × 15 (90 por polo)',
        celdasPorPolo: 90,
        celdasPar: 180,
        equivalencia108B: '10 filas activas × 9 cols = 90 B (+18 B Celda 0)',
      };
    case 1:
    default:
      return {
        etiqueta: 'Unidad Base 5 × 3 (15 por polo)',
        celdasPorPolo: 15,
        celdasPar: 30,
        equivalencia108B: '1 bloque elemental (Campo 15) · Par L⊕C = 30 celdas',
      };
  }
}

/**
 * Lectura Sombra |RGB - B/N|:
 * Extrae luminancia B/N = round((R + G + B) / 3) descartando el residual cromático
 * |R - B/N| + |G - B/N| + |B - B/N| sin almacenar color en la grilla L.
 */
export function evaluarLecturaSombraRgbBn(
  pixeles: readonly RgbPixelInput[],
  umbralLuminancia = 112
): SombraEvalResult {
  const grillaL: number[] = new Array(pixeles.length).fill(0);
  let sumLum = 0;
  let cromaTotal = 0;

  for (let i = 0; i < pixeles.length; i++) {
    const p = pixeles[i];
    const bn = Math.round((p.r + p.g + p.b) / 3);
    const croma =
      Math.abs(p.r - bn) + Math.abs(p.g - bn) + Math.abs(p.b - bn);
    sumLum += bn;
    cromaTotal += croma;
    grillaL[i] = bn >= umbralLuminancia ? 1 : 0;
  }

  return {
    grillaL,
    luminanciaMedia: pixeles.length > 0 ? Math.round(sumLum / pixeles.length) : 0,
    cromaDescartadaTotal: cromaTotal,
  };
}

/**
 * Evalúa una pareja dual Inductiva (L) + Capacitiva (C) sobre la grilla 5×3 (o múltiplo de 15).
 */
export function evaluarGrillaDual(
  grillaL: readonly number[],
  grillaC: readonly number[],
  cfg: FichaPuenteCV3,
  pasoIdx: number
): DualGridChannelEval {
  const celdasPorPolo = DUAL_CELDAS_BASE * cfg.escalaMultiplo15;
  const filas = DUAL_FILAS * cfg.escalaMultiplo15;
  const cols = DUAL_COLS;
  const mascaraDelta: number[] = new Array(celdasPorPolo).fill(0);

  let bitsL = 0;
  let bitsC = 0;
  let bitsActivos = 0;
  let saldoPolaridad = 0;

  for (let u = 0; u < filas; u++) {
    for (let v = 0; v < cols; v++) {
      const idx = u * cols + v;
      const bL = (grillaL[idx] ?? 0) !== 0 ? 1 : 0;
      const bC = (grillaC[idx] ?? 0) !== 0 ? 1 : 0;

      const delta =
        cfg.reglaEmparejamiento === 'BINARIO_DIRECTO' ? bL : bL ^ bC;
      const signo =
        cfg.paridadAlternada && ((u + v) & 1) !== 0 ? -1 : 1;

      bitsL += bL;
      bitsC += bC;
      mascaraDelta[idx] = delta;
      bitsActivos += delta;
      saldoPolaridad += (bL - bC) * signo;
    }
  }

  const cargaInyectable = bitsActivos * cfg.pesoPorBit;
  const portadoraReposo: 0 | 4 | 5 =
    cfg.regimenReposo === 'PORTADORA_4_5' && bitsActivos === 0
      ? (pasoIdx & 1) === 0
        ? 4
        : 5
      : 0;

  return {
    filas,
    cols,
    celdasPorPolo,
    bitsL,
    bitsC,
    bitsActivos,
    saldoPolaridad,
    cargaInyectable,
    portadoraReposo,
    mascaraDelta,
  };
}

/**
 * Construye una grilla L 5×3 determinista con exactamente N bits activos (0..15).
 */
export function buildGrid5x3WithBits(activeBits: number): number[] {
  const count = Math.max(0, Math.min(DUAL_CELDAS_BASE, Math.floor(activeBits)));
  const arr = new Array(DUAL_CELDAS_BASE).fill(0);
  for (let i = 0; i < count; i++) {
    arr[i] = 1;
  }
  return arr;
}

export function buildFichaPuenteFields(cfg: FichaPuenteCV3): Array<{
  campo: string;
  valor: string;
}> {
  const esc = getEscalaMeta(cfg.escalaMultiplo15);
  const maxPolo = esc.celdasPorPolo * cfg.pesoPorBit;
  const maxPar = esc.celdasPar * cfg.pesoPorBit;
  const bitsUmbral = Math.ceil(54 / cfg.pesoPorBit);
  const maxSalida = Math.max(0, maxPolo - 27);

  return [
    {
      campo: '1. Geometría externa de entrada (L y C)',
      valor: `${esc.etiqueta} · ${esc.celdasPar} celdas en par (L⊕C) · ${esc.equivalencia108B}`,
    },
    {
      campo: '2. Regla de emparejamiento y filtrado',
      valor: `Paridad ${cfg.paridadAlternada ? '(u + v) mod 2 inversa' : 'plana'} · Filtro ${cfg.reglaEmparejamiento} · Reposo ${cfg.regimenReposo === 'PORTADORA_4_5' ? 'Portadora 4 ↔ 5' : 'Cero (0)'}`,
    },
    {
      campo: '3. Mapeo adimensional (pesoPorBit)',
      valor: `pesoPorBit = ${cfg.pesoPorBit} · Umbral 54 en ${bitsUmbral} bits (${bitsUmbral}×${cfg.pesoPorBit}=${bitsUmbral * cfg.pesoPorBit}) · Máx polo=${maxPolo} · Par=${maxPar} · Salida máx=${maxSalida}`,
    },
    {
      campo: '4. Regla de contenedor e invariante (Δ = 0)',
      valor: `Opción A: Inyección en (F6, C5) bajo ${cfg.modoArranque} · F7=${cfg.f7Mode} · ${cfg.subTicksPorPaso} sub-ticks/paso · luct_automata.c intacto (Δ = 0)`,
    },
    {
      campo: '5. Regla de lectura, acierto y refutación',
      valor: `Puertos out_f6_c5, C3−C6, ADN20 (dH ≤ ${cfg.toleranciaHamming}) y cadencia F6 (ventana ${cfg.ventanaCadencia}) · Refutación si Δ ≠ 0 o falla CN1..CN4`,
    },
  ];
}

export function exportFichaPuenteJson(cfg: FichaPuenteCV3): string {
  return JSON.stringify(
    {
      especificacion: 'Ficha de Puente CV3 (5 Campos Congelados)',
      configuracion: cfg,
      campos: buildFichaPuenteFields(cfg),
    },
    null,
    2
  );
}

export function exportFichaPuenteC99Header(cfg: FichaPuenteCV3): string {
  const esc = getEscalaMeta(cfg.escalaMultiplo15);
  return [
    '/* Ficha de Puente CV3 Congelada — Exportación para luct_ports.h / luct-c99 */',
    '#ifndef LUCT_FICHA_PUENTE_CV3_H',
    '#define LUCT_FICHA_PUENTE_CV3_H',
    '',
    `#define PUENTE_ESCALA_MULT_15      ${cfg.escalaMultiplo15}u`,
    `#define PUENTE_CELDAS_POR_POLO     ${esc.celdasPorPolo}u`,
    `#define PUENTE_CELDAS_PAR_LC       ${esc.celdasPar}u`,
    `#define PUENTE_PARIDAD_ALTERNADA   ${cfg.paridadAlternada ? '1u' : '0u'}`,
    `#define PUENTE_PESO_POR_BIT        ${cfg.pesoPorBit}u`,
    `#define PUENTE_START_MODE          LUCT_START_COMPLETO_N6`,
    `#define PUENTE_F7_MODE             ${cfg.f7Mode === 'GUARDA_00' ? 'LUCT_F7_GUARDA_00' : 'LUCT_F7_PEDAL_ACTIVO'}`,
    `#define PUENTE_FILA_INYECCION      5u /* (F6, C5) */`,
    `#define PUENTE_SUBTICKS_PASO       ${cfg.subTicksPorPaso}u`,
    `#define PUENTE_TOL_HAMMING         ${cfg.toleranciaHamming}u`,
    `#define PUENTE_VENTANA_CADENCIA    ${cfg.ventanaCadencia}u`,
    '',
    '#endif /* LUCT_FICHA_PUENTE_CV3_H */',
    '',
  ].join('\n');
}
