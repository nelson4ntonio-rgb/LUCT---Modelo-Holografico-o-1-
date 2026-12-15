/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * FASE 1 — ANATOMÍA DEL ESCARABAJO (InsectoContenedor)
 * Modelo de datos plano (sin malloc en ejecución, paridad directa con C99)
 * y motor de validación estructural para grillas replegables 9 B / 18 B .. 108 B.
 */

import {
  TELAR_CENTER_COL,
  TELAR_COLS,
  TELAR_DUCT_L_COL,
  TELAR_DUCT_R_COL,
  TELAR_ROWS,
  TELAR_ROW_F11,
  TELAR_ROW_F6,
} from './luct_telar_toroidal_108b_engine';

export type ZonaAnatomica =
  | 'CABEZA_VISTA'
  | 'CABEZA_OLFATO'
  | 'TORAX_CEREBRO'
  | 'ELITRO_Z'
  | 'ABDOMEN_ESTOMAGO'
  | 'PATA_IZQ'
  | 'PATA_DER';

export type PuertoGrilla = 'C5_IN' | 'F6_C5_OUT' | 'DUCTO_C3' | 'DUCTO_C6';

export interface EnlaceCompuerta {
  id: string;
  origenId: string;
  puertoOrigen: PuertoGrilla;
  destinoId: string;
  puertoDestino: PuertoGrilla;
}

export interface GrillaOrgano {
  id: string;
  nombre: string;
  zona: ZonaAnatomica;
  esCelulaUnitaria: boolean; // true = 9 B (patas); false = contenedor 18..108 B
  nivelInicial: 1 | 2 | 3 | 4 | 5 | 6; // N1=18 B .. N6=108 B
  crecimientoAutoF11: boolean;
  replegada: boolean;
  posCanvas: { x: number; y: number }; // Coordenada porcentual (0..100) sobre la silueta
  celdas: Uint8Array; // Reserva plana fija de 108 B (o 9 B en célula unitaria)
  mascaraFilasActivas: number; // Bitmask 12 bits controlada por F11 mod 9
}

export interface InsectoContenedor {
  nombre: string;
  grillas: GrillaOrgano[];
  enlaces: EnlaceCompuerta[];
  bytesActivosTotales: number;
}

export interface AnatomiaValidationItem {
  id:
    | 'T_ANATOMIA_SUMA_BYTES'
    | 'T_REPLEGADO_SIN_PERDIDA'
    | 'T_ENLACES_VALIDOS_C5'
    | 'T_SIMETRIA_PATAS_C3_C6'
    | 'T_SERIALIZACION_LISTA';
  title: string;
  measured: string;
  expected: string;
  pass: boolean;
}

export interface AnatomiaValidationReport {
  tests: AnatomiaValidationItem[];
  allPassed: boolean;
  bytesActivosTotales: number;
  bytesMaxTotales: number;
}

export const ESCARABAJO_STORAGE_KEY = 'luct_escarabajo_insecto_v1';

/**
 * Máscara de filas activas (bits 0..11 = F1..F12) controlada por F11 (mod 9):
 * Cada nivel añade 2 filas (2 × 9 B = 18 B), manteniendo exacto:
 * activeRows * 9 === nivelInicial * 18.
 * - N1 (18 B): F6 (Cruz ADN) + F11 (Control mod 9) -> 0x0420 (2 filas)
 * - N2 (36 B): + F5, F7 (Pedaleo Z-)             -> 0x0470 (4 filas)
 * - N3 (54 B): + F1, F12 (Bucle toroidal Z+)     -> 0x0C71 (6 filas)
 * - N4 (72 B): + F2, F10                         -> 0x0E73 (8 filas)
 * - N5 (90 B): + F3, F9                          -> 0x0F77 (10 filas)
 * - N6 (108 B): + F4, F8 (Grilla completa 12x9)  -> 0x0FFF (12 filas)
 */
export const ESCARABAJO_ROW_MASKS_BY_LEVEL: readonly number[] = [
  0x0000,
  0x0420,
  0x0470,
  0x0c71,
  0x0e73,
  0x0f77,
  0x0fff,
];

export const ZONA_ANATOMICA_META: Record<
  ZonaAnatomica,
  {
    etiqueta: string;
    capaFuncional: string;
    descripcion: string;
    nivelMaximo: 1 | 3 | 6;
    crecimientoF11Obligatorio: boolean;
    opcional: boolean;
  }
> = {
  CABEZA_VISTA: {
    etiqueta: 'Cabeza · Vista',
    capaFuncional: 'Vista',
    descripcion: 'Captura visual cruda (1 bit = 1 celda) hacia Cruz ADN (C5, F6).',
    nivelMaximo: 6,
    crecimientoF11Obligatorio: false,
    opcional: false,
  },
  CABEZA_OLFATO: {
    etiqueta: 'Cabeza · Olfato',
    capaFuncional: 'Olfato',
    descripcion: 'Antena sensorial para células sueltas con vacío central (gases).',
    nivelMaximo: 6,
    crecimientoF11Obligatorio: true,
    opcional: true,
  },
  TORAX_CEREBRO: {
    etiqueta: 'Tórax · Núcleo',
    capaFuncional: 'Integrador',
    descripcion: 'Integración por cuadrantes, Cruz ADN 20 B y reparto C3/C6.',
    nivelMaximo: 6,
    crecimientoF11Obligatorio: true,
    opcional: false,
  },
  ELITRO_Z: {
    etiqueta: 'Élitros · Vuelo Z',
    capaFuncional: 'Escape Z',
    descripcion: 'Válvula de escape en eje Z al saturarse las salidas X, Y.',
    nivelMaximo: 3,
    crecimientoF11Obligatorio: false,
    opcional: true,
  },
  ABDOMEN_ESTOMAGO: {
    etiqueta: 'Abdomen · Estómago',
    capaFuncional: 'Estómago',
    descripcion: 'Energía basal, desgaste pasivo y compuerta homeostática (gate).',
    nivelMaximo: 6,
    crecimientoF11Obligatorio: true,
    opcional: false,
  },
  PATA_IZQ: {
    etiqueta: 'Flanco Izquierdo · Pata',
    capaFuncional: 'Motor',
    descripcion: 'Tracción y giro izquierdo conectado al ducto C3 del tórax.',
    nivelMaximo: 1,
    crecimientoF11Obligatorio: false,
    opcional: false,
  },
  PATA_DER: {
    etiqueta: 'Flanco Derecho · Pata',
    capaFuncional: 'Motor',
    descripcion: 'Tracción y giro derecho conectado al ducto C6 del tórax.',
    nivelMaximo: 1,
    crecimientoF11Obligatorio: false,
    opcional: false,
  },
};

export function computeGrillaActiveBytes(g: Pick<GrillaOrgano, 'esCelulaUnitaria' | 'nivelInicial'>): number {
  return g.esCelulaUnitaria ? 9 : g.nivelInicial * 18;
}

export function computeGrillaMaxBytes(
  g: Pick<GrillaOrgano, 'esCelulaUnitaria' | 'zona'>
): number {
  if (g.esCelulaUnitaria) return 9;
  const maxLvl = ZONA_ANATOMICA_META[g.zona].nivelMaximo;
  return maxLvl * 18;
}

export function computeInsectoActiveBytesTotal(grillas: readonly GrillaOrgano[]): number {
  let sum = 0;
  for (let i = 0; i < grillas.length; i++) {
    sum += computeGrillaActiveBytes(grillas[i]);
  }
  return sum;
}

export function computeInsectoMaxBytesTotal(grillas: readonly GrillaOrgano[]): number {
  let sum = 0;
  for (let i = 0; i < grillas.length; i++) {
    sum += computeGrillaMaxBytes(grillas[i]);
  }
  return sum;
}

function seedOrganGridBuffer(
  esCelulaUnitaria: boolean,
  zona: ZonaAnatomica,
  nivelInicial: 1 | 2 | 3 | 4 | 5 | 6
): Uint8Array {
  if (esCelulaUnitaria) {
    const buf = new Uint8Array(9);
    // Célula unitaria 9 B: carga base en eje C5 (índice 4) y bits de ducto
    buf[TELAR_DUCT_L_COL] = zona === 'PATA_IZQ' ? 1 : 0;
    buf[TELAR_CENTER_COL] = 1;
    buf[TELAR_DUCT_R_COL] = zona === 'PATA_DER' ? 1 : 0;
    return buf;
  }

  const buf = new Uint8Array(108);
  const mask = ESCARABAJO_ROW_MASKS_BY_LEVEL[nivelInicial];
  // Sembrar estructura base en la Cruz ADN (C5 ∪ F6 = 20 B) y filas activas
  for (let r = 0; r < TELAR_ROWS; r++) {
    const rowActive = ((mask >> r) & 1) === 1;
    if (r === TELAR_ROW_F6) {
      // Brazo horizontal F6 de la Cruz ADN (C1..C9)
      for (let c = 0; c < TELAR_COLS; c++) {
        buf[r * TELAR_COLS + c] = c === TELAR_CENTER_COL ? 6 : c === 0 || c === 8 ? 1 : 2;
      }
    } else if (rowActive) {
      // Eje C5 y rastro de control F11
      buf[r * TELAR_COLS + TELAR_CENTER_COL] = r === TELAR_ROW_F11 ? 9 : 3;
      if (zona === 'TORAX_CEREBRO') {
        buf[r * TELAR_COLS + TELAR_DUCT_L_COL] = 1;
        buf[r * TELAR_COLS + TELAR_DUCT_R_COL] = 1;
      }
    }
  }
  return buf;
}

export function createGrillaOrgano(params: {
  id: string;
  nombre: string;
  zona: ZonaAnatomica;
  esCelulaUnitaria: boolean;
  nivelInicial: 1 | 2 | 3 | 4 | 5 | 6;
  crecimientoAutoF11: boolean;
  replegada?: boolean;
  posCanvas: { x: number; y: number };
}): GrillaOrgano {
  const maxLvl = ZONA_ANATOMICA_META[params.zona].nivelMaximo;
  const clampedNivel = Math.max(1, Math.min(maxLvl, params.nivelInicial)) as
    | 1
    | 2
    | 3
    | 4
    | 5
    | 6;

  return {
    id: params.id,
    nombre: params.nombre,
    zona: params.zona,
    esCelulaUnitaria: params.esCelulaUnitaria,
    nivelInicial: params.esCelulaUnitaria ? 1 : clampedNivel,
    crecimientoAutoF11: params.esCelulaUnitaria ? false : params.crecimientoAutoF11,
    replegada: params.replegada ?? true,
    posCanvas: { ...params.posCanvas },
    celdas: seedOrganGridBuffer(params.esCelulaUnitaria, params.zona, clampedNivel),
    mascaraFilasActivas: params.esCelulaUnitaria
      ? 0x0001
      : ESCARABAJO_ROW_MASKS_BY_LEVEL[clampedNivel],
  };
}

function makeEnlaceId(
  origenId: string,
  puertoOrigen: PuertoGrilla,
  destinoId: string,
  puertoDestino: PuertoGrilla
): string {
  return `${origenId}:${puertoOrigen}->${destinoId}:${puertoDestino}`;
}

export function sanitizeEnlaces(
  grillas: readonly GrillaOrgano[],
  enlaces: readonly EnlaceCompuerta[]
): EnlaceCompuerta[] {
  const validIds = new Set(grillas.map((g) => g.id));
  const seen = new Set<string>();
  const out: EnlaceCompuerta[] = [];

  for (const e of enlaces) {
    if (!validIds.has(e.origenId) || !validIds.has(e.destinoId)) continue;
    if (e.origenId === e.destinoId) continue;
    const isValidOut =
      e.puertoOrigen === 'F6_C5_OUT' ||
      e.puertoOrigen === 'DUCTO_C3' ||
      e.puertoOrigen === 'DUCTO_C6';
    const isValidIn = e.puertoDestino === 'C5_IN';
    if (!isValidOut || !isValidIn) continue;

    const dedupKey = makeEnlaceId(e.origenId, e.puertoOrigen, e.destinoId, e.puertoDestino);
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    out.push({ ...e, id: dedupKey });
  }
  return out;
}

export function createDefaultInsectoContenedor(): InsectoContenedor {
  const grillas: GrillaOrgano[] = [
    createGrillaOrgano({
      id: 'ojo_izq',
      nombre: 'Ojo Izquierdo',
      zona: 'CABEZA_VISTA',
      esCelulaUnitaria: false,
      nivelInicial: 1,
      crecimientoAutoF11: false,
      replegada: true,
      posCanvas: { x: 34, y: 17 },
    }),
    createGrillaOrgano({
      id: 'ojo_der',
      nombre: 'Ojo Derecho',
      zona: 'CABEZA_VISTA',
      esCelulaUnitaria: false,
      nivelInicial: 1,
      crecimientoAutoF11: false,
      replegada: true,
      posCanvas: { x: 66, y: 17 },
    }),
    createGrillaOrgano({
      id: 'cerebro',
      nombre: 'Tórax / Cerebro',
      zona: 'TORAX_CEREBRO',
      esCelulaUnitaria: false,
      nivelInicial: 6,
      crecimientoAutoF11: true,
      replegada: true,
      posCanvas: { x: 50, y: 45 },
    }),
    createGrillaOrgano({
      id: 'estomago',
      nombre: 'Abdomen / Estómago',
      zona: 'ABDOMEN_ESTOMAGO',
      esCelulaUnitaria: false,
      nivelInicial: 1,
      crecimientoAutoF11: true,
      replegada: true,
      posCanvas: { x: 50, y: 81 },
    }),
    createGrillaOrgano({
      id: 'pata_i1',
      nombre: 'Pata I1',
      zona: 'PATA_IZQ',
      esCelulaUnitaria: true,
      nivelInicial: 1,
      crecimientoAutoF11: false,
      replegada: true,
      posCanvas: { x: 15, y: 34 },
    }),
    createGrillaOrgano({
      id: 'pata_i2',
      nombre: 'Pata I2',
      zona: 'PATA_IZQ',
      esCelulaUnitaria: true,
      nivelInicial: 1,
      crecimientoAutoF11: false,
      replegada: true,
      posCanvas: { x: 13, y: 50 },
    }),
    createGrillaOrgano({
      id: 'pata_i3',
      nombre: 'Pata I3',
      zona: 'PATA_IZQ',
      esCelulaUnitaria: true,
      nivelInicial: 1,
      crecimientoAutoF11: false,
      replegada: true,
      posCanvas: { x: 15, y: 66 },
    }),
    createGrillaOrgano({
      id: 'pata_d1',
      nombre: 'Pata D1',
      zona: 'PATA_DER',
      esCelulaUnitaria: true,
      nivelInicial: 1,
      crecimientoAutoF11: false,
      replegada: true,
      posCanvas: { x: 85, y: 34 },
    }),
    createGrillaOrgano({
      id: 'pata_d2',
      nombre: 'Pata D2',
      zona: 'PATA_DER',
      esCelulaUnitaria: true,
      nivelInicial: 1,
      crecimientoAutoF11: false,
      replegada: true,
      posCanvas: { x: 87, y: 50 },
    }),
    createGrillaOrgano({
      id: 'pata_d3',
      nombre: 'Pata D3',
      zona: 'PATA_DER',
      esCelulaUnitaria: true,
      nivelInicial: 1,
      crecimientoAutoF11: false,
      replegada: true,
      posCanvas: { x: 85, y: 66 },
    }),
  ];

  const rawEnlaces: EnlaceCompuerta[] = [
    {
      id: '',
      origenId: 'ojo_izq',
      puertoOrigen: 'F6_C5_OUT',
      destinoId: 'cerebro',
      puertoDestino: 'C5_IN',
    },
    {
      id: '',
      origenId: 'ojo_der',
      puertoOrigen: 'F6_C5_OUT',
      destinoId: 'cerebro',
      puertoDestino: 'C5_IN',
    },
    {
      id: '',
      origenId: 'estomago',
      puertoOrigen: 'F6_C5_OUT',
      destinoId: 'cerebro',
      puertoDestino: 'C5_IN',
    },
    {
      id: '',
      origenId: 'cerebro',
      puertoOrigen: 'F6_C5_OUT',
      destinoId: 'estomago',
      puertoDestino: 'C5_IN',
    },
    {
      id: '',
      origenId: 'cerebro',
      puertoOrigen: 'DUCTO_C3',
      destinoId: 'pata_i1',
      puertoDestino: 'C5_IN',
    },
    {
      id: '',
      origenId: 'cerebro',
      puertoOrigen: 'DUCTO_C3',
      destinoId: 'pata_i2',
      puertoDestino: 'C5_IN',
    },
    {
      id: '',
      origenId: 'cerebro',
      puertoOrigen: 'DUCTO_C3',
      destinoId: 'pata_i3',
      puertoDestino: 'C5_IN',
    },
    {
      id: '',
      origenId: 'cerebro',
      puertoOrigen: 'DUCTO_C6',
      destinoId: 'pata_d1',
      puertoDestino: 'C5_IN',
    },
    {
      id: '',
      origenId: 'cerebro',
      puertoOrigen: 'DUCTO_C6',
      destinoId: 'pata_d2',
      puertoDestino: 'C5_IN',
    },
    {
      id: '',
      origenId: 'cerebro',
      puertoOrigen: 'DUCTO_C6',
      destinoId: 'pata_d3',
      puertoDestino: 'C5_IN',
    },
  ];

  return {
    nombre: 'Escarabajo LUCT · Anatomía Base',
    grillas,
    enlaces: sanitizeEnlaces(grillas, rawEnlaces),
    bytesActivosTotales: computeInsectoActiveBytesTotal(grillas),
  };
}

export function withRecalculatedTotals(
  insecto: InsectoContenedor,
  grillas: GrillaOrgano[],
  enlaces: EnlaceCompuerta[]
): InsectoContenedor {
  const cleanEnlaces = sanitizeEnlaces(grillas, enlaces);
  return {
    ...insecto,
    grillas,
    enlaces: cleanEnlaces,
    bytesActivosTotales: computeInsectoActiveBytesTotal(grillas),
  };
}

export function toggleOjosMode(
  insecto: InsectoContenedor,
  mode: 'dual' | 'central'
): InsectoContenedor {
  const hasCentral = insecto.grillas.some((g) => g.id === 'vista_central');
  if (mode === 'central' && hasCentral) return insecto;
  if (mode === 'dual' && !hasCentral) return insecto;

  const withoutEyes = insecto.grillas.filter(
    (g) => g.zona !== 'CABEZA_VISTA'
  );
  const newEyes: GrillaOrgano[] =
    mode === 'central'
      ? [
          createGrillaOrgano({
            id: 'vista_central',
            nombre: 'Vista Central',
            zona: 'CABEZA_VISTA',
            esCelulaUnitaria: false,
            nivelInicial: 1,
            crecimientoAutoF11: false,
            replegada: true,
            posCanvas: { x: 50, y: 18 },
          }),
        ]
      : [
          createGrillaOrgano({
            id: 'ojo_izq',
            nombre: 'Ojo Izquierdo',
            zona: 'CABEZA_VISTA',
            esCelulaUnitaria: false,
            nivelInicial: 1,
            crecimientoAutoF11: false,
            replegada: true,
            posCanvas: { x: 34, y: 17 },
          }),
          createGrillaOrgano({
            id: 'ojo_der',
            nombre: 'Ojo Derecho',
            zona: 'CABEZA_VISTA',
            esCelulaUnitaria: false,
            nivelInicial: 1,
            crecimientoAutoF11: false,
            replegada: true,
            posCanvas: { x: 66, y: 17 },
          }),
        ];

  const nextGrillas = [...newEyes, ...withoutEyes];
  const newEyeLinks: EnlaceCompuerta[] = newEyes.map((eye) => ({
    id: '',
    origenId: eye.id,
    puertoOrigen: 'F6_C5_OUT',
    destinoId: 'cerebro',
    puertoDestino: 'C5_IN',
  }));

  return withRecalculatedTotals(insecto, nextGrillas, [
    ...insecto.enlaces,
    ...newEyeLinks,
  ]);
}

export function toggleAntenaOlfato(insecto: InsectoContenedor): InsectoContenedor {
  const exists = insecto.grillas.some((g) => g.id === 'antena_olfato');
  if (exists) {
    const nextGrillas = insecto.grillas.filter((g) => g.id !== 'antena_olfato');
    return withRecalculatedTotals(insecto, nextGrillas, insecto.enlaces);
  }

  const antena = createGrillaOrgano({
    id: 'antena_olfato',
    nombre: 'Antena / Olfato',
    zona: 'CABEZA_OLFATO',
    esCelulaUnitaria: false,
    nivelInicial: 1,
    crecimientoAutoF11: true,
    replegada: true,
    posCanvas: { x: 50, y: 7 },
  });
  const nextGrillas = [antena, ...insecto.grillas];
  const nextEnlaces: EnlaceCompuerta[] = [
    ...insecto.enlaces,
    {
      id: '',
      origenId: 'antena_olfato',
      puertoOrigen: 'F6_C5_OUT',
      destinoId: 'cerebro',
      puertoDestino: 'C5_IN',
    },
  ];
  return withRecalculatedTotals(insecto, nextGrillas, nextEnlaces);
}

export function toggleElitrosZ(insecto: InsectoContenedor): InsectoContenedor {
  const exists = insecto.grillas.some((g) => g.zona === 'ELITRO_Z');
  if (exists) {
    const nextGrillas = insecto.grillas.filter((g) => g.zona !== 'ELITRO_Z');
    return withRecalculatedTotals(insecto, nextGrillas, insecto.enlaces);
  }

  const elitroIzq = createGrillaOrgano({
    id: 'elitro_izq',
    nombre: 'Élitro Izq (Z)',
    zona: 'ELITRO_Z',
    esCelulaUnitaria: false,
    nivelInicial: 1,
    crecimientoAutoF11: false,
    replegada: true,
    posCanvas: { x: 31, y: 63 },
  });
  const elitroDer = createGrillaOrgano({
    id: 'elitro_der',
    nombre: 'Élitro Der (Z)',
    zona: 'ELITRO_Z',
    esCelulaUnitaria: false,
    nivelInicial: 1,
    crecimientoAutoF11: false,
    replegada: true,
    posCanvas: { x: 69, y: 63 },
  });

  const nextGrillas = [...insecto.grillas, elitroIzq, elitroDer];
  const nextEnlaces: EnlaceCompuerta[] = [
    ...insecto.enlaces,
    {
      id: '',
      origenId: 'cerebro',
      puertoOrigen: 'F6_C5_OUT',
      destinoId: 'elitro_izq',
      puertoDestino: 'C5_IN',
    },
    {
      id: '',
      origenId: 'cerebro',
      puertoOrigen: 'F6_C5_OUT',
      destinoId: 'elitro_der',
      puertoDestino: 'C5_IN',
    },
  ];
  return withRecalculatedTotals(insecto, nextGrillas, nextEnlaces);
}

export function setGrillaLevel(
  insecto: InsectoContenedor,
  grillaId: string,
  nivel: 1 | 2 | 3 | 4 | 5 | 6
): InsectoContenedor {
  const nextGrillas = insecto.grillas.map((g) => {
    if (g.id !== grillaId || g.esCelulaUnitaria) return g;
    const maxLvl = ZONA_ANATOMICA_META[g.zona].nivelMaximo;
    const clamped = Math.max(1, Math.min(maxLvl, nivel)) as 1 | 2 | 3 | 4 | 5 | 6;
    return {
      ...g,
      nivelInicial: clamped,
      mascaraFilasActivas: ESCARABAJO_ROW_MASKS_BY_LEVEL[clamped],
      celdas: seedOrganGridBuffer(false, g.zona, clamped),
    };
  });
  return withRecalculatedTotals(insecto, nextGrillas, insecto.enlaces);
}

export function toggleLegCellSize(
  insecto: InsectoContenedor,
  grillaId: string
): InsectoContenedor {
  const nextGrillas = insecto.grillas.map((g) => {
    if (g.id !== grillaId) return g;
    if (g.zona !== 'PATA_IZQ' && g.zona !== 'PATA_DER') return g;
    const nextUnit = !g.esCelulaUnitaria;
    return {
      ...g,
      esCelulaUnitaria: nextUnit,
      nivelInicial: 1 as const,
      mascaraFilasActivas: nextUnit ? 0x0001 : ESCARABAJO_ROW_MASKS_BY_LEVEL[1],
      celdas: seedOrganGridBuffer(nextUnit, g.zona, 1),
    };
  });
  return withRecalculatedTotals(insecto, nextGrillas, insecto.enlaces);
}

export function toggleGrillaAutoF11(
  insecto: InsectoContenedor,
  grillaId: string
): InsectoContenedor {
  const nextGrillas = insecto.grillas.map((g) =>
    g.id === grillaId && !g.esCelulaUnitaria
      ? { ...g, crecimientoAutoF11: !g.crecimientoAutoF11 }
      : g
  );
  return { ...insecto, grillas: nextGrillas };
}

export function renameGrillaOrgano(
  insecto: InsectoContenedor,
  grillaId: string,
  nombre: string
): InsectoContenedor {
  const clean = nombre.slice(0, 36);
  const nextGrillas = insecto.grillas.map((g) =>
    g.id === grillaId ? { ...g, nombre: clean } : g
  );
  return { ...insecto, grillas: nextGrillas };
}

export function toggleGrillaFold(
  insecto: InsectoContenedor,
  grillaId: string
): InsectoContenedor {
  const nextGrillas = insecto.grillas.map((g) =>
    g.id === grillaId ? { ...g, replegada: !g.replegada } : g
  );
  return { ...insecto, grillas: nextGrillas };
}

export function setAllGrillasFolded(
  insecto: InsectoContenedor,
  replegada: boolean
): InsectoContenedor {
  const nextGrillas = insecto.grillas.map((g) => ({ ...g, replegada }));
  return { ...insecto, grillas: nextGrillas };
}

export function addEnlaceCompuerta(
  insecto: InsectoContenedor,
  origenId: string,
  puertoOrigen: PuertoGrilla,
  destinoId: string,
  puertoDestino: PuertoGrilla = 'C5_IN'
): { insecto: InsectoContenedor; error?: string } {
  if (origenId === destinoId) {
    return { insecto, error: 'El origen y destino no pueden ser la misma grilla.' };
  }
  if (puertoOrigen === 'C5_IN') {
    return { insecto, error: 'El puerto de origen debe ser salida ((F6,C5), C3 o C6).' };
  }
  if (puertoDestino !== 'C5_IN') {
    return { insecto, error: 'El puerto de destino debe ser una entrada C5_IN.' };
  }
  const id = makeEnlaceId(origenId, puertoOrigen, destinoId, puertoDestino);
  if (insecto.enlaces.some((e) => e.id === id)) {
    return { insecto, error: 'Este enlace ya existe en la anatomía.' };
  }
  const nextEnlaces: EnlaceCompuerta[] = [
    ...insecto.enlaces,
    { id, origenId, puertoOrigen, destinoId, puertoDestino },
  ];
  return {
    insecto: withRecalculatedTotals(insecto, insecto.grillas, nextEnlaces),
  };
}

export function removeEnlaceCompuerta(
  insecto: InsectoContenedor,
  enlaceId: string
): InsectoContenedor {
  const nextEnlaces = insecto.enlaces.filter((e) => e.id !== enlaceId);
  return withRecalculatedTotals(insecto, insecto.grillas, nextEnlaces);
}

export function serializeInsectoContenedorJson(insecto: InsectoContenedor): string {
  const payload = {
    version: 'luct_escarabajo_fase1_v1',
    nombre: insecto.nombre,
    bytesActivosTotales: computeInsectoActiveBytesTotal(insecto.grillas),
    bytesMaxTotales: computeInsectoMaxBytesTotal(insecto.grillas),
    grillas: insecto.grillas.map((g) => ({
      ...g,
      celdas: Array.from(g.celdas),
    })),
    enlaces: insecto.enlaces,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseInsectoContenedorJson(raw: string): InsectoContenedor | null {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.grillas) || !Array.isArray(parsed.enlaces)) {
      return null;
    }
    const grillas: GrillaOrgano[] = parsed.grillas.map((g: any) => {
      const esUnit = Boolean(g.esCelulaUnitaria);
      const len = esUnit ? 9 : 108;
      const arr = new Uint8Array(len);
      if (Array.isArray(g.celdas)) {
        for (let i = 0; i < Math.min(len, g.celdas.length); i++) {
          arr[i] = Number(g.celdas[i]) & 0xff;
        }
      }
      const lvl = Math.max(1, Math.min(6, Number(g.nivelInicial) || 1)) as
        | 1
        | 2
        | 3
        | 4
        | 5
        | 6;
      return {
        id: String(g.id),
        nombre: String(g.nombre || g.id),
        zona: g.zona as ZonaAnatomica,
        esCelulaUnitaria: esUnit,
        nivelInicial: esUnit ? 1 : lvl,
        crecimientoAutoF11: Boolean(g.crecimientoAutoF11),
        replegada: g.replegada !== false,
        posCanvas: {
          x: Number(g.posCanvas?.x ?? 50),
          y: Number(g.posCanvas?.y ?? 50),
        },
        celdas: arr,
        mascaraFilasActivas: esUnit
          ? 0x0001
          : ESCARABAJO_ROW_MASKS_BY_LEVEL[lvl],
      };
    });
    const enlaces = sanitizeEnlaces(grillas, parsed.enlaces);
    return {
      nombre: String(parsed.nombre || 'Escarabajo LUCT'),
      grillas,
      enlaces,
      bytesActivosTotales: computeInsectoActiveBytesTotal(grillas),
    };
  } catch {
    return null;
  }
}

export function runEscabajoAnatomiaValidation(
  insecto: InsectoContenedor
): AnatomiaValidationReport {
  // 1. T_ANATOMIA_SUMA_BYTES
  let sumaRecomputada = 0;
  for (const g of insecto.grillas) {
    sumaRecomputada += g.esCelulaUnitaria ? 9 : g.nivelInicial * 18;
  }
  const passSuma =
    sumaRecomputada === insecto.bytesActivosTotales &&
    sumaRecomputada > 0;

  // 2. T_REPLEGADO_SIN_PERDIDA
  const primera = insecto.grillas[0];
  let passReplegado = false;
  if (primera) {
    const toggled = toggleGrillaFold(insecto, primera.id);
    const restored = toggleGrillaFold(toggled, primera.id);
    const gRestored = restored.grillas.find((x) => x.id === primera.id);
    passReplegado =
      Boolean(gRestored) &&
      gRestored!.replegada === primera.replegada &&
      gRestored!.nivelInicial === primera.nivelInicial &&
      restored.enlaces.length === insecto.enlaces.length &&
      restored.bytesActivosTotales === insecto.bytesActivosTotales;
  }

  // 3. T_ENLACES_VALIDOS_C5
  const ids = new Set(insecto.grillas.map((g) => g.id));
  let invalidLinks = 0;
  for (const e of insecto.enlaces) {
    const validSrc = ids.has(e.origenId);
    const validDst = ids.has(e.destinoId);
    const validOut =
      e.puertoOrigen === 'F6_C5_OUT' ||
      e.puertoOrigen === 'DUCTO_C3' ||
      e.puertoOrigen === 'DUCTO_C6';
    const validIn = e.puertoDestino === 'C5_IN';
    if (!validSrc || !validDst || !validOut || !validIn || e.origenId === e.destinoId) {
      invalidLinks++;
    }
  }
  // Verificar además eliminación sin huérfanos sobre antena opcional
  const conAntena = toggleAntenaOlfato(
    insecto.grillas.some((g) => g.id === 'antena_olfato') ? insecto : toggleAntenaOlfato(insecto)
  );
  const sinOrfandad = conAntena.enlaces.every(
    (e) =>
      conAntena.grillas.some((g) => g.id === e.origenId) &&
      conAntena.grillas.some((g) => g.id === e.destinoId)
  );
  const passEnlaces = invalidLinks === 0 && sinOrfandad && insecto.enlaces.length > 0;

  // 4. T_SIMETRIA_PATAS_C3_C6
  const patasIzq = ['pata_i1', 'pata_i2', 'pata_i3'];
  const patasDer = ['pata_d1', 'pata_d2', 'pata_d3'];
  const c3Ok = patasIzq.filter((pId) =>
    insecto.enlaces.some(
      (e) =>
        e.origenId === 'cerebro' &&
        e.puertoOrigen === 'DUCTO_C3' &&
        e.destinoId === pId &&
        e.puertoDestino === 'C5_IN'
    )
  ).length;
  const c6Ok = patasDer.filter((pId) =>
    insecto.enlaces.some(
      (e) =>
        e.origenId === 'cerebro' &&
        e.puertoOrigen === 'DUCTO_C6' &&
        e.destinoId === pId &&
        e.puertoDestino === 'C5_IN'
    )
  ).length;
  const passSimetria = c3Ok === 3 && c6Ok === 3;

  // 5. T_SERIALIZACION_LISTA
  const jsonText = serializeInsectoContenedorJson(insecto);
  const hydrated = parseInsectoContenedorJson(jsonText);
  const passSerial =
    hydrated !== null &&
    hydrated.grillas.length === insecto.grillas.length &&
    hydrated.enlaces.length === insecto.enlaces.length &&
    hydrated.bytesActivosTotales === insecto.bytesActivosTotales;

  const bytesMaxTotales = computeInsectoMaxBytesTotal(insecto.grillas);

  const tests: AnatomiaValidationItem[] = [
    {
      id: 'T_ANATOMIA_SUMA_BYTES',
      title: 'Suma exacta de bytes activos',
      measured: `${sumaRecomputada} B (${insecto.grillas.length} grillas)`,
      expected: `Σ(nivel×18 o 9 B) == ${insecto.bytesActivosTotales} B`,
      pass: passSuma,
    },
    {
      id: 'T_REPLEGADO_SIN_PERDIDA',
      title: 'Replegado ↔ Desplegado sin pérdida',
      measured: passReplegado ? 'Estado, nivel y enlaces preservados' : 'Desajuste detectado',
      expected: 'Nivel, enlaces y masa idénticos',
      pass: passReplegado,
    },
    {
      id: 'T_ENLACES_VALIDOS_C5',
      title: 'Compuertas válidas sin huérfanos',
      measured: `${insecto.enlaces.length} enlaces · ${invalidLinks} inválidos`,
      expected: '(F6,C5)/C3/C6 → C5 sin huérfanos',
      pass: passEnlaces,
    },
    {
      id: 'T_SIMETRIA_PATAS_C3_C6',
      title: 'Simetría 3 patas C3 / 3 patas C6',
      measured: `Izq(C3)=${c3Ok}/3 · Der(C6)=${c6Ok}/3`,
      expected: '3 izq en C3 y 3 der en C6',
      pass: passSimetria,
    },
    {
      id: 'T_SERIALIZACION_LISTA',
      title: 'Serialización JSON Fase 2',
      measured: `${jsonText.length} chars · hidratación=${passSerial ? 'OK' : 'ERR'}`,
      expected: 'JSON válido listo para Fase 2',
      pass: passSerial,
    },
  ];

  return {
    tests,
    allPassed: tests.every((t) => t.pass),
    bytesActivosTotales: sumaRecomputada,
    bytesMaxTotales,
  };
}
