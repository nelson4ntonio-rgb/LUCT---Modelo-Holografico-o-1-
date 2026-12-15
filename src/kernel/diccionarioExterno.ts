/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * DICCIONARIO GLOBAL EXTERNO (SOLO LECTURA HUMANA — INSPECTOR FASE 2)
 *
 * REGLA ESTRICTA DE SEPARACIÓN (T_CEGUERA_DICCIONARIO):
 * Este archivo es completamente independiente del motor del escarabajo.
 * Ni ojo_izq, ni ojo_der, ni cerebro pueden importar ni consultar este archivo.
 * El mapa { idBinario20b -> etiquetaHumana } fue calibrado externamente
 * registrando la firma de 20 bits de la Cruz ADN (C5 ∪ F6) producida frente
 * a cada una de las 3 formas de prueba (d = 1..3, niveles N1..N6).
 */

import {
  ADN20_SELLO_AGUA,
  ADN20_SELLO_COMIDA,
  ObjetoCruzadoKind,
  computeSealAdn20Projection,
  hammingDistanceAdn20,
} from './luct_ports_engine';

export type CategoriaFormaHumana =
  | 'Muro Recto'
  | 'Esquina'
  | 'Objeto Pequeño'
  | 'Personalizado';

export interface EntradaDiccionarioExterno {
  idBinario20b: number;
  etiqueta: string;
  categoria: CategoriaFormaHumana;
  distanciaRef: string;
  calibradoPorUsuario?: boolean;
}

const ENTRADAS_CALIBRADAS: readonly EntradaDiccionarioExterno[] = [
  // 1. Muro Recto (barra sólida 9 × 1)
  {
    idBinario20b: 0xff022,
    etiqueta: 'Muro Recto (d=2)',
    categoria: 'Muro Recto',
    distanciaRef: 'd=2 · simétrico C3=C6',
  },
  {
    idBinario20b: 0xff024,
    etiqueta: 'Muro Recto (d=3)',
    categoria: 'Muro Recto',
    distanciaRef: 'd=3 · simétrico C3=C6',
  },
  {
    idBinario20b: 0xf7021,
    etiqueta: 'Muro Recto (d=1 · saturación)',
    categoria: 'Muro Recto',
    distanciaRef: 'd=1 · (F6,C5) saturado',
  },

  // 2. Esquina en L (brazo frontal 5 + brazo lateral 5)
  {
    idBinario20b: 0x0f021,
    etiqueta: 'Esquina en L (N1 · d=1)',
    categoria: 'Esquina',
    distanciaRef: 'd=1 · asimetría C3>C6',
  },
  {
    idBinario20b: 0x0f022,
    etiqueta: 'Esquina en L (N1 · d=2)',
    categoria: 'Esquina',
    distanciaRef: 'd=2 · asimetría C3>C6',
  },
  {
    idBinario20b: 0x0f02d,
    etiqueta: 'Esquina en L (N2 · d=1)',
    categoria: 'Esquina',
    distanciaRef: 'd=1 · asimetría C3>C6',
  },
  {
    idBinario20b: 0x0f02e,
    etiqueta: 'Esquina en L (N2 · d=2)',
    categoria: 'Esquina',
    distanciaRef: 'd=2 · asimetría C3>C6',
  },
  {
    idBinario20b: 0x0f02c,
    etiqueta: 'Esquina en L (N2 · d=3)',
    categoria: 'Esquina',
    distanciaRef: 'd=3 · asimetría C3>C6',
  },
  {
    idBinario20b: 0x0f03d,
    etiqueta: 'Esquina en L (N3..N6 · d=1)',
    categoria: 'Esquina',
    distanciaRef: 'd=1 · asimetría C3>C6',
  },
  {
    idBinario20b: 0x0f03e,
    etiqueta: 'Esquina en L (N3..N6 · d=2)',
    categoria: 'Esquina',
    distanciaRef: 'd=2 · asimetría C3>C6',
  },
  {
    idBinario20b: 0x0f03c,
    etiqueta: 'Esquina en L (N3 · d=3)',
    categoria: 'Esquina',
    distanciaRef: 'd=3 · asimetría C3>C6',
  },
  {
    idBinario20b: 0x0f07c,
    etiqueta: 'Esquina en L (N4..N6 · d=3)',
    categoria: 'Esquina',
    distanciaRef: 'd=3 · asimetría C3>C6',
  },

  // 3. Objeto Pequeño (bloque compacto 2 × 2)
  {
    idBinario20b: 0x10002,
    etiqueta: 'Objeto Pequeño 2×2 (N1 · d=2)',
    categoria: 'Objeto Pequeño',
    distanciaRef: 'd=2 · eje C5 sin alas C2/C8',
  },
  {
    idBinario20b: 0x10006,
    etiqueta: 'Objeto Pequeño 2×2 (N2..N6 · d=2)',
    categoria: 'Objeto Pequeño',
    distanciaRef: 'd=2 · eje C5 sin alas C2/C8',
  },
  {
    idBinario20b: 0x1000c,
    etiqueta: 'Objeto Pequeño 2×2 (N2..N6 · d=3)',
    categoria: 'Objeto Pequeño',
    distanciaRef: 'd=3 · eje C5 sin alas C2/C8',
  },
  {
    idBinario20b: 0x10023,
    etiqueta: 'Objeto Pequeño 2×2 (d=1)',
    categoria: 'Objeto Pequeño',
    distanciaRef: 'd=1 · contacto central',
  },
];

export const DICCIONARIO_EXTERNO_BASE: Readonly<
  Record<number, EntradaDiccionarioExterno>
> = Object.freeze(
  ENTRADAS_CALIBRADAS.reduce<Record<number, EntradaDiccionarioExterno>>(
    (acc, item) => {
      acc[item.idBinario20b] = item;
      return acc;
    },
    {}
  )
);

export function crearCopiaDiccionarioEditable(): Record<
  number,
  EntradaDiccionarioExterno
> {
  return { ...DICCIONARIO_EXTERNO_BASE };
}

export function lookupDiccionarioExterno(
  idBinario20b: number,
  diccionario: Readonly<Record<number, EntradaDiccionarioExterno>> = DICCIONARIO_EXTERNO_BASE
): EntradaDiccionarioExterno | null {
  return diccionario[idBinario20b & 0xfffff] ?? null;
}

export interface EntradaDiccionarioCruzado3D {
  claveCompuestaHex: string;
  adnVistaRef: number;
  adnNucleoRef: number;
  categoria: Exclude<ObjetoCruzadoKind, 'NINGUNO'>;
  etiqueta: string;
  reglaFoco: string;
}

const ADN20_VISTA_MURO_ALTO_REF = computeSealAdn20Projection([
  1, 1, 1, 1, 1,
  1, 1, 1, 1, 1,
  1, 1, 1, 1, 1,
]);

const ADN20_VISTA_BAJA_COMPACTA_REF = computeSealAdn20Projection([
  0, 0, 0, 0, 0,
  0, 1, 1, 1, 0,
  0, 1, 1, 1, 0,
]);

const ADN20_VISTA_BORDE_ANILLO_REF = computeSealAdn20Projection([
  0, 0, 0, 0, 0,
  0, 1, 0, 1, 0,
  0, 1, 1, 1, 0,
]);

export const DICCIONARIO_CRUZADO_3D_BASE: readonly EntradaDiccionarioCruzado3D[] =
  Object.freeze([
    {
      claveCompuestaHex: `V:${ADN20_VISTA_MURO_ALTO_REF.toString(16).toUpperCase().padStart(5, '0')}×N:00000`,
      adnVistaRef: ADN20_VISTA_MURO_ALTO_REF,
      adnNucleoRef: 0x00000,
      categoria: 'MURO',
      etiqueta: 'Obstáculo Sólido / Muro (Foco 3D)',
      reglaFoco: 'ADN_vista u=0,1 activo + ADN_nucleo == 0x00000 → esquiva C3/C6',
    },
    {
      claveCompuestaHex: 'V:00000×N:00000',
      adnVistaRef: 0x00000,
      adnNucleoRef: 0x00000,
      categoria: 'SOMBRA',
      etiqueta: 'Refugio de Sombra Habitable',
      reglaFoco: 'u=0,1 libre + suelo oscuro <= 110 + ADN_nucleo == 0x00000',
    },
    {
      claveCompuestaHex: `V:${ADN20_VISTA_BAJA_COMPACTA_REF.toString(16).toUpperCase().padStart(5, '0')}×N:${ADN20_SELLO_COMIDA.toString(16).toUpperCase().padStart(5, '0')}`,
      adnVistaRef: ADN20_VISTA_BAJA_COMPACTA_REF,
      adnNucleoRef: ADN20_SELLO_COMIDA,
      categoria: 'COMIDA_5X3',
      etiqueta: 'Comida 5×3 (Néctar Calórico SWAP)',
      reglaFoco: 'ADN_vista baja + ADN_nucleo sello sólido 5×3 → absorber 1 a 1',
    },
    {
      claveCompuestaHex: `V:${ADN20_VISTA_BORDE_ANILLO_REF.toString(16).toUpperCase().padStart(5, '0')}×N:${ADN20_SELLO_AGUA.toString(16).toUpperCase().padStart(5, '0')}`,
      adnVistaRef: ADN20_VISTA_BORDE_ANILLO_REF,
      adnNucleoRef: ADN20_SELLO_AGUA,
      categoria: 'AGUA_SELLO_5X3',
      etiqueta: 'Pocillo de Agua (Forma Sello Anillo)',
      reglaFoco: 'ADN_vista baja + ADN_nucleo sello anillo 5×3 → hidratar Agua=108',
    },
  ]);

export function lookupDiccionarioCruzado3D(
  adnVista: number,
  adnNucleo: number,
  enFoco3D: boolean,
  maxToleranciaBits = 2,
  opciones?: { floorShadowDarkness?: number; u0Activo?: boolean }
): {
  entrada: EntradaDiccionarioCruzado3D | null;
  categoria: ObjetoCruzadoKind;
  distNucleo: number;
  distVista: number;
} {
  const v = adnVista & 0xfffff;
  const n = adnNucleo & 0xfffff;

  if (!enFoco3D) {
    if (!opciones?.u0Activo && (opciones?.floorShadowDarkness ?? 0) >= 40 && n === 0) {
      const sombraEntry =
        DICCIONARIO_CRUZADO_3D_BASE.find((e) => e.categoria === 'SOMBRA') ?? null;
      return { entrada: sombraEntry, categoria: 'SOMBRA', distNucleo: 0, distVista: 0 };
    }
    return { entrada: null, categoria: 'NINGUNO', distNucleo: 20, distVista: 20 };
  }

  if (n === 0 || opciones?.u0Activo) {
    if (v !== 0) {
      const muroEntry =
        DICCIONARIO_CRUZADO_3D_BASE.find((e) => e.categoria === 'MURO') ?? null;
      return {
        entrada: muroEntry,
        categoria: 'MURO',
        distNucleo: n === 0 ? 0 : 20,
        distVista: muroEntry ? hammingDistanceAdn20(v, muroEntry.adnVistaRef) : 0,
      };
    }
    return { entrada: null, categoria: 'NINGUNO', distNucleo: 20, distVista: 20 };
  }

  let bestEntry: EntradaDiccionarioCruzado3D | null = null;
  let bestScore = Infinity;
  let bestDistN = 20;
  let bestDistV = 20;

  for (const entry of DICCIONARIO_CRUZADO_3D_BASE) {
    if (entry.categoria !== 'COMIDA_5X3' && entry.categoria !== 'AGUA_SELLO_5X3') {
      continue;
    }
    const dN = hammingDistanceAdn20(n, entry.adnNucleoRef);
    const dV = hammingDistanceAdn20(v, entry.adnVistaRef);
    if (dN <= maxToleranciaBits && dN * 10 + dV < bestScore) {
      bestScore = dN * 10 + dV;
      bestEntry = entry;
      bestDistN = dN;
      bestDistV = dV;
    }
  }

  if (bestEntry) {
    return {
      entrada: bestEntry,
      categoria: bestEntry.categoria,
      distNucleo: bestDistN,
      distVista: bestDistV,
    };
  }

  const muroEntry =
    DICCIONARIO_CRUZADO_3D_BASE.find((e) => e.categoria === 'MURO') ?? null;
  return {
    entrada: v !== 0 ? muroEntry : null,
    categoria: v !== 0 ? 'MURO' : 'NINGUNO',
    distNucleo: 20,
    distVista: muroEntry ? hammingDistanceAdn20(v, muroEntry.adnVistaRef) : 20,
  };
}

