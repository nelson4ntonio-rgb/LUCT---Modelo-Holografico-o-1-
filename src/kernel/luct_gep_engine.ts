/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * GRILLA ESPEJO PROGRAMABLE (GEP)
 * Capa de programación plana (X, Y), moldeable y visual sobre el núcleo
 * intacto luct-c99 (luct_c99_red_mirror.ts / luct_automata.c).
 *
 * Regla de oro: GEP no contiene lógica de flujo propia; únicamente traduce
 * cajas, celdas IN/OUT y cables hacia la API pública de LuctRed.
 */

import {
  LUCT_FILAS,
  LUCT_MAX_ENLACES,
  LUCT_MAX_NODOS,
  LuctPuerto,
  LuctRed,
  luctConfigDefault,
  luctContenedorCruz20b,
  luctContenedorInit,
  luctContenedorMasaTotal,
  luctContenedorSumaAlaDer,
  luctContenedorSumaAlaIzq,
  luctRedConectar,
  luctRedInit,
  luctRedInyectar,
  luctRedMasaTotal,
  luctRedStep,
} from './luct_c99_red_mirror';

export type TipoCeldaGEP =
  | 'VACIO'
  | 'IN'
  | 'OUT_F6'
  | 'OUT_C3'
  | 'OUT_C6'
  | 'OUT_ADN20';

export interface CajaGEP {
  id: string;
  nodoIndex: number; // 0..63 en LuctRed
  filaInicio: number;
  colInicio: number;
  alto: number;
  ancho: number;
  modoInicio: 'N1_ELASTICO' | 'N6_COMPLETO';
  modoF7: 'PEDAL_ACTIVO' | 'GUARDA_00';
  pesoPorBit: number; // Por defecto 9 (1 lógico = 9 en motor)
}

export interface CableGEP {
  desdeCajaId: string;
  puertoOrigen: 'F6_C5_OUT' | 'C3' | 'C6';
  haciaCajaId: string;
  puertoDestino: 'C5_IN' | 'C3' | 'C6';
}

export interface CeldaGEP {
  tipo: TipoCeldaGEP;
  cajaId: string | null;
  valorEntrada: number;
  valorSalida: number;
}

export interface GrillaEspejoGEP {
  nombre: string;
  filasTotales: number;
  colsTotales: number;
  subTicksPorPaso: number; // Por defecto 4
  cajas: CajaGEP[];
  cables: CableGEP[];
  celdas: CeldaGEP[][];
}

export interface GepNodoSnapshot {
  cajaId: string;
  nodoIndex: number;
  nivel: number;
  masaInterna: number;
  outF6C5: number;
  alaIzqC2C3C4: number;
  alaDerC6C7C8: number;
  flujoC3Acum: number;
  flujoC6Acum: number;
  totalDisparosF6: number;
  cruz20Bits: number;
  cruz20Hex: string;
  f7Masa: number;
}

export interface GepPasoResumen {
  pasoNumero: number;
  subTicksEjecutados: number;
  masaTotalInyectada: number;
  masaTotalMotor: number;
  deltaMasa: number;
  inyeccionesPaso: number;
  nodos: GepNodoSnapshot[];
}

export type GepPresetId =
  | 'escarabajo_3_cajas'
  | 'pulso_umbral_54'
  | 'anillo_4_cajas'
  | 'lienzo_libre_16';

export interface GepAuditItem {
  id:
    | 'T_GEP_SIN_TOCAR_MOTOR'
    | 'T_GEP_CONSERVACION_DELTA0'
    | 'T_GEP_ESCALADO_PULSO'
    | 'T_GEP_ESCARABAJO_3_CAJAS'
    | 'T_GEP_EXPORT_JSON_C99';
  titulo: string;
  medido: string;
  esperado: string;
  pass: boolean;
}

export interface GepAuditReport {
  items: GepAuditItem[];
  allPassed: boolean;
}

function toLuctPuerto(p: CableGEP['puertoOrigen'] | CableGEP['puertoDestino']): LuctPuerto {
  switch (p) {
    case 'F6_C5_OUT':
      return 'LUCT_PUERTO_F6_C5_OUT';
    case 'C3':
      return 'LUCT_PUERTO_C3';
    case 'C6':
      return 'LUCT_PUERTO_C6';
    case 'C5_IN':
      return 'LUCT_PUERTO_C5_IN';
  }
}

export function crearGEP(
  filas: number,
  cols: number,
  nombre = 'Mi primera GEP',
  subTicksPorPaso = 4
): GrillaEspejoGEP {
  const fClamped = Math.max(4, Math.min(32, Math.floor(filas)));
  const cClamped = Math.max(4, Math.min(32, Math.floor(cols)));
  const celdas: CeldaGEP[][] = Array.from({ length: fClamped }, () =>
    Array.from({ length: cClamped }, () => ({
      tipo: 'VACIO' as TipoCeldaGEP,
      cajaId: null,
      valorEntrada: 0,
      valorSalida: 0,
    }))
  );
  return {
    nombre,
    filasTotales: fClamped,
    colsTotales: cClamped,
    subTicksPorPaso: Math.max(1, Math.min(32, Math.floor(subTicksPorPaso))),
    cajas: [],
    cables: [],
    celdas,
  };
}

export function clonarGEP(gep: GrillaEspejoGEP): GrillaEspejoGEP {
  return {
    nombre: gep.nombre,
    filasTotales: gep.filasTotales,
    colsTotales: gep.colsTotales,
    subTicksPorPaso: gep.subTicksPorPaso,
    cajas: gep.cajas.map((c) => ({ ...c })),
    cables: gep.cables.map((cb) => ({ ...cb })),
    celdas: gep.celdas.map((row) => row.map((cell) => ({ ...cell }))),
  };
}

export function agregarCajaGEP(gep: GrillaEspejoGEP, cajaInput: CajaGEP): string | null {
  if (gep.cajas.length >= LUCT_MAX_NODOS) {
    return `Máximo ${LUCT_MAX_NODOS} cajas (límite LUCT_MAX_NODOS).`;
  }
  const idClean = cajaInput.id.trim();
  if (!idClean) return 'El identificador de la caja no puede estar vacío.';
  if (gep.cajas.some((c) => c.id === idClean)) {
    return `Ya existe una caja con id "${idClean}".`;
  }
  const f0 = Math.max(0, Math.floor(cajaInput.filaInicio));
  const c0 = Math.max(0, Math.floor(cajaInput.colInicio));
  const alto = Math.max(1, Math.floor(cajaInput.alto));
  const ancho = Math.max(1, Math.floor(cajaInput.ancho));
  if (f0 + alto > gep.filasTotales || c0 + ancho > gep.colsTotales) {
    return 'La caja excede las dimensiones de la Grilla Espejo.';
  }
  for (let f = f0; f < f0 + alto; f++) {
    for (let c = c0; c < c0 + ancho; c++) {
      if (gep.celdas[f][c].cajaId !== null) {
        return `La celda (${f}, ${c}) ya pertenece a la caja "${gep.celdas[f][c].cajaId}".`;
      }
    }
  }
  const nueva: CajaGEP = {
    ...cajaInput,
    id: idClean,
    nodoIndex: gep.cajas.length,
    filaInicio: f0,
    colInicio: c0,
    alto,
    ancho,
    pesoPorBit: Math.max(1, Math.min(63, Math.floor(cajaInput.pesoPorBit || 9))),
  };
  gep.cajas.push(nueva);
  for (let f = f0; f < f0 + alto; f++) {
    for (let c = c0; c < c0 + ancho; c++) {
      gep.celdas[f][c].cajaId = idClean;
    }
  }
  return null;
}

export function eliminarCajaGEP(gep: GrillaEspejoGEP, cajaId: string): void {
  gep.cajas = gep.cajas.filter((c) => c.id !== cajaId);
  gep.cajas.forEach((c, idx) => {
    c.nodoIndex = idx;
  });
  gep.cables = gep.cables.filter(
    (cb) => cb.desdeCajaId !== cajaId && cb.haciaCajaId !== cajaId
  );
  for (let f = 0; f < gep.filasTotales; f++) {
    for (let c = 0; c < gep.colsTotales; c++) {
      if (gep.celdas[f][c].cajaId === cajaId) {
        gep.celdas[f][c].cajaId = null;
        gep.celdas[f][c].tipo = 'VACIO';
        gep.celdas[f][c].valorEntrada = 0;
        gep.celdas[f][c].valorSalida = 0;
      }
    }
  }
}

export function pintarCeldaGEP(
  gep: GrillaEspejoGEP,
  f: number,
  c: number,
  tipo: TipoCeldaGEP,
  valorEntrada?: number
): void {
  if (f < 0 || f >= gep.filasTotales || c < 0 || c >= gep.colsTotales) return;
  const celda = gep.celdas[f][c];
  celda.tipo = tipo;
  if (tipo !== 'IN') {
    celda.valorEntrada = 0;
  } else if (valorEntrada !== undefined) {
    celda.valorEntrada = Math.max(0, Math.floor(valorEntrada));
  }
  if (tipo === 'VACIO') {
    celda.valorSalida = 0;
  }
}

export function conectarCableGEP(gep: GrillaEspejoGEP, cable: CableGEP): string | null {
  if (gep.cables.length >= LUCT_MAX_ENLACES) {
    return `Máximo ${LUCT_MAX_ENLACES} cables (LUCT_MAX_ENLACES).`;
  }
  if (cable.desdeCajaId === cable.haciaCajaId) {
    return 'No se permiten auto-bucles en la misma caja (regla luct_red_conectar).';
  }
  const orig = gep.cajas.find((c) => c.id === cable.desdeCajaId);
  const dest = gep.cajas.find((c) => c.id === cable.haciaCajaId);
  if (!orig || !dest) return 'Caja origen o destino no encontrada.';
  const dup = gep.cables.some(
    (cb) =>
      cb.desdeCajaId === cable.desdeCajaId &&
      cb.puertoOrigen === cable.puertoOrigen &&
      cb.haciaCajaId === cable.haciaCajaId &&
      cb.puertoDestino === cable.puertoDestino
  );
  if (dup) return 'Ese cable ya existe.';
  gep.cables.push({ ...cable });
  return null;
}

export function eliminarCableGEP(gep: GrillaEspejoGEP, index: number): void {
  if (index >= 0 && index < gep.cables.length) {
    gep.cables.splice(index, 1);
  }
}

export function construirRedDesdeGEP(gep: GrillaEspejoGEP): LuctRed | null {
  const numNodos = gep.cajas.length;
  if (numNodos === 0) return null;
  const baseCfg = luctConfigDefault('LUCT_START_ELASTICO_N1', 'LUCT_F7_PEDAL_ACTIVO');
  const red = luctRedInit(numNodos, baseCfg);
  if (!red) return null;

  const idToIdx = new Map<string, number>();
  gep.cajas.forEach((caja, idx) => {
    caja.nodoIndex = idx;
    idToIdx.set(caja.id, idx);
    const cfg = luctConfigDefault(
      caja.modoInicio === 'N6_COMPLETO' ? 'LUCT_START_COMPLETO_N6' : 'LUCT_START_ELASTICO_N1',
      caja.modoF7 === 'GUARDA_00' ? 'LUCT_F7_GUARDA_00' : 'LUCT_F7_PEDAL_ACTIVO'
    );
    red.nodos[idx] = luctContenedorInit(cfg);
  });

  for (const cable of gep.cables) {
    const oIdx = idToIdx.get(cable.desdeCajaId);
    const dIdx = idToIdx.get(cable.haciaCajaId);
    if (oIdx === undefined || dIdx === undefined) continue;
    luctRedConectar(
      red,
      oIdx,
      toLuctPuerto(cable.puertoOrigen),
      dIdx,
      toLuctPuerto(cable.puertoDestino)
    );
  }

  return red;
}

export function calcularFilaSeguraMotor(caja: CajaGEP, _filaRelativa: number): number {
  // Fila ecuatorial F6 (índice 5) es la compuerta de entrada C5 canónica en LuctContenedor;
  // nunca escribe en F7 (índice 6) ni en columna C9 (índice 8).
  void caja;
  return 5;
}

export function capturarResumenGEP(
  gep: GrillaEspejoGEP,
  red: LuctRed,
  pasoNumero: number,
  inyeccionesPaso: number
): GepPasoResumen {
  const masaTotalMotor = luctRedMasaTotal(red);
  const nodos: GepNodoSnapshot[] = gep.cajas.map((caja) => {
    const n = red.nodos[caja.nodoIndex];
    const cruz20 = luctContenedorCruz20b(n);
    const masaTotal = luctContenedorMasaTotal(n);
    let f7Masa = 0;
    for (let col = 0; col < 9; col++) f7Masa += n.m[6][col];
    return {
      cajaId: caja.id,
      nodoIndex: caja.nodoIndex,
      nivel: n.nivel,
      masaInterna: masaTotal - n.out_f6_c5,
      outF6C5: n.out_f6_c5,
      alaIzqC2C3C4: luctContenedorSumaAlaIzq(n),
      alaDerC6C7C8: luctContenedorSumaAlaDer(n),
      flujoC3Acum: n.flujo_c3_acum,
      flujoC6Acum: n.flujo_c6_acum,
      totalDisparosF6: n.total_disparos_f6,
      cruz20Bits: cruz20,
      cruz20Hex: `0x${cruz20.toString(16).toUpperCase().padStart(5, '0')}`,
      f7Masa,
    };
  });

  return {
    pasoNumero,
    subTicksEjecutados: red.tick,
    masaTotalInyectada: red.masa_total_inyectada,
    masaTotalMotor,
    deltaMasa: masaTotalMotor - red.masa_total_inyectada,
    inyeccionesPaso,
    nodos,
  };
}

export function ejecutarPasoGEP(
  gep: GrillaEspejoGEP,
  red: LuctRed,
  pasoNumero: number
): GepPasoResumen {
  // 1. Limpiar lecturas anteriores en las casillas OUT
  for (let f = 0; f < gep.filasTotales; f++) {
    for (let c = 0; c < gep.colsTotales; c++) {
      gep.celdas[f][c].valorSalida = 0;
    }
  }

  // 2. Empujar entradas IN al motor aplicando Regla 1 (fila segura) y Regla 2 (escala * pesoPorBit)
  let inyeccionesPaso = 0;
  for (const caja of gep.cajas) {
    for (let f = caja.filaInicio; f < caja.filaInicio + caja.alto; f++) {
      for (let c = caja.colInicio; c < caja.colInicio + caja.ancho; c++) {
        const celda = gep.celdas[f][c];
        if (celda.tipo === 'IN' && celda.valorEntrada > 0) {
          const filaSegura = calcularFilaSeguraMotor(caja, f - caja.filaInicio);
          const q = Math.floor(celda.valorEntrada) * Math.floor(caja.pesoPorBit);
          luctRedInyectar(red, caja.nodoIndex, filaSegura, q);
          inyeccionesPaso += q;
        }
      }
    }
  }

  // 3. Regla 3: correr subTicksPorPaso ciclos reales de LuctRed
  const subTicks = Math.max(1, gep.subTicksPorPaso);
  for (let t = 0; t < subTicks; t++) {
    luctRedStep(red);
  }

  // 4. Reflejar salidas reales del motor en las celdas OUT_* de cada caja
  for (const caja of gep.cajas) {
    const nodo = red.nodos[caja.nodoIndex];
    if (!nodo) continue;
    const outF6 = nodo.out_f6_c5;
    const outC3 = luctContenedorSumaAlaIzq(nodo);
    const outC6 = luctContenedorSumaAlaDer(nodo);
    const cruz20 = luctContenedorCruz20b(nodo);

    for (let f = caja.filaInicio; f < caja.filaInicio + caja.alto; f++) {
      for (let c = caja.colInicio; c < caja.colInicio + caja.ancho; c++) {
        const celda = gep.celdas[f][c];
        if (celda.tipo === 'OUT_F6') celda.valorSalida = outF6;
        else if (celda.tipo === 'OUT_C3') celda.valorSalida = outC3;
        else if (celda.tipo === 'OUT_C6') celda.valorSalida = outC6;
        else if (celda.tipo === 'OUT_ADN20') celda.valorSalida = cruz20;
      }
    }
  }

  return capturarResumenGEP(gep, red, pasoNumero, inyeccionesPaso);
}

export function crearPresetGEP(preset: GepPresetId): GrillaEspejoGEP {
  if (preset === 'escarabajo_3_cajas') {
    const gep = crearGEP(12, 12, 'Escarabajo 3 Cajas (Ojos → Cerebro)', 4);
    agregarCajaGEP(gep, {
      id: 'ojo_izq',
      nodoIndex: 0,
      filaInicio: 0,
      colInicio: 0,
      alto: 4,
      ancho: 5,
      modoInicio: 'N6_COMPLETO',
      modoF7: 'PEDAL_ACTIVO',
      pesoPorBit: 9,
    });
    agregarCajaGEP(gep, {
      id: 'ojo_der',
      nodoIndex: 1,
      filaInicio: 0,
      colInicio: 7,
      alto: 4,
      ancho: 5,
      modoInicio: 'N6_COMPLETO',
      modoF7: 'PEDAL_ACTIVO',
      pesoPorBit: 9,
    });
    agregarCajaGEP(gep, {
      id: 'cerebro',
      nodoIndex: 2,
      filaInicio: 5,
      colInicio: 2,
      alto: 6,
      ancho: 8,
      modoInicio: 'N1_ELASTICO',
      modoF7: 'GUARDA_00',
      pesoPorBit: 9,
    });

    // Ojo izquierdo entra al puerto lateral C3 del cerebro; Ojo derecho al puerto lateral C6
    conectarCableGEP(gep, {
      desdeCajaId: 'ojo_izq',
      puertoOrigen: 'F6_C5_OUT',
      haciaCajaId: 'cerebro',
      puertoDestino: 'C3',
    });
    conectarCableGEP(gep, {
      desdeCajaId: 'ojo_der',
      puertoOrigen: 'F6_C5_OUT',
      haciaCajaId: 'cerebro',
      puertoDestino: 'C6',
    });

    // 6 celdas IN en ojo_izq (encendidas = 6 x 9 = 54) y 6 en ojo_der (apagadas al inicio para ver giro C3)
    const inCoordsIzq: [number, number][] = [
      [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2],
    ];
    for (const [r, c] of inCoordsIzq) pintarCeldaGEP(gep, r, c, 'IN', 1);
    pintarCeldaGEP(gep, 3, 2, 'OUT_F6');

    const inCoordsDer: [number, number][] = [
      [1, 8], [1, 9], [1, 10], [2, 8], [2, 9], [2, 10],
    ];
    for (const [r, c] of inCoordsDer) pintarCeldaGEP(gep, r, c, 'IN', 0);
    pintarCeldaGEP(gep, 3, 9, 'OUT_F6');

    pintarCeldaGEP(gep, 8, 3, 'OUT_C3');
    pintarCeldaGEP(gep, 8, 5, 'OUT_F6');
    pintarCeldaGEP(gep, 8, 8, 'OUT_C6');
    pintarCeldaGEP(gep, 10, 5, 'OUT_ADN20');
    return gep;
  }

  if (preset === 'pulso_umbral_54') {
    const gep = crearGEP(12, 12, 'Pulso Umbral 54 (6 bits × 9)', 4);
    agregarCajaGEP(gep, {
      id: 'sensor_unico',
      nodoIndex: 0,
      filaInicio: 2,
      colInicio: 2,
      alto: 8,
      ancho: 8,
      modoInicio: 'N6_COMPLETO',
      modoF7: 'GUARDA_00',
      pesoPorBit: 9,
    });
    const inCoords: [number, number][] = [
      [3, 3], [3, 4], [3, 5], [4, 3], [4, 4], [4, 5],
    ];
    for (const [r, c] of inCoords) pintarCeldaGEP(gep, r, c, 'IN', 1);
    pintarCeldaGEP(gep, 7, 4, 'OUT_C3');
    pintarCeldaGEP(gep, 7, 5, 'OUT_F6');
    pintarCeldaGEP(gep, 7, 6, 'OUT_C6');
    pintarCeldaGEP(gep, 8, 5, 'OUT_ADN20');
    return gep;
  }

  if (preset === 'anillo_4_cajas') {
    const gep = crearGEP(16, 16, 'Anillo 4 Cajas (Red4Q · Δ = 0)', 4);
    agregarCajaGEP(gep, {
      id: 'nodo_n0',
      nodoIndex: 0,
      filaInicio: 1,
      colInicio: 1,
      alto: 6,
      ancho: 6,
      modoInicio: 'N6_COMPLETO',
      modoF7: 'PEDAL_ACTIVO',
      pesoPorBit: 9,
    });
    agregarCajaGEP(gep, {
      id: 'nodo_n1',
      nodoIndex: 1,
      filaInicio: 1,
      colInicio: 9,
      alto: 6,
      ancho: 6,
      modoInicio: 'N6_COMPLETO',
      modoF7: 'PEDAL_ACTIVO',
      pesoPorBit: 9,
    });
    agregarCajaGEP(gep, {
      id: 'nodo_n2',
      nodoIndex: 2,
      filaInicio: 9,
      colInicio: 9,
      alto: 6,
      ancho: 6,
      modoInicio: 'N6_COMPLETO',
      modoF7: 'PEDAL_ACTIVO',
      pesoPorBit: 9,
    });
    agregarCajaGEP(gep, {
      id: 'nodo_n3',
      nodoIndex: 3,
      filaInicio: 9,
      colInicio: 1,
      alto: 6,
      ancho: 6,
      modoInicio: 'N6_COMPLETO',
      modoF7: 'PEDAL_ACTIVO',
      pesoPorBit: 9,
    });

    conectarCableGEP(gep, {
      desdeCajaId: 'nodo_n0',
      puertoOrigen: 'F6_C5_OUT',
      haciaCajaId: 'nodo_n1',
      puertoDestino: 'C5_IN',
    });
    conectarCableGEP(gep, {
      desdeCajaId: 'nodo_n1',
      puertoOrigen: 'F6_C5_OUT',
      haciaCajaId: 'nodo_n2',
      puertoDestino: 'C5_IN',
    });
    conectarCableGEP(gep, {
      desdeCajaId: 'nodo_n2',
      puertoOrigen: 'F6_C5_OUT',
      haciaCajaId: 'nodo_n3',
      puertoDestino: 'C5_IN',
    });
    conectarCableGEP(gep, {
      desdeCajaId: 'nodo_n3',
      puertoOrigen: 'F6_C5_OUT',
      haciaCajaId: 'nodo_n0',
      puertoDestino: 'C5_IN',
    });

    for (let r = 2; r <= 3; r++) {
      for (let c = 2; c <= 4; c++) pintarCeldaGEP(gep, r, c, 'IN', 1);
    }
    pintarCeldaGEP(gep, 5, 3, 'OUT_F6');
    pintarCeldaGEP(gep, 5, 11, 'OUT_F6');
    pintarCeldaGEP(gep, 13, 11, 'OUT_F6');
    pintarCeldaGEP(gep, 13, 3, 'OUT_F6');
    pintarCeldaGEP(gep, 13, 4, 'OUT_ADN20');
    return gep;
  }

  return crearGEP(16, 16, 'Lienzo Espejo Libre 16×16', 4);
}

export function exportarGepJson(gep: GrillaEspejoGEP): string {
  return JSON.stringify(gep, null, 2);
}

export function importarGepJson(raw: string): { gep: GrillaEspejoGEP | null; error: string | null } {
  try {
    const parsed = JSON.parse(raw) as GrillaEspejoGEP;
    if (
      !parsed ||
      typeof parsed.filasTotales !== 'number' ||
      typeof parsed.colsTotales !== 'number' ||
      !Array.isArray(parsed.cajas) ||
      !Array.isArray(parsed.cables) ||
      !Array.isArray(parsed.celdas)
    ) {
      return { gep: null, error: 'Estructura JSON de GEP inválida.' };
    }
    const rebuilt = crearGEP(
      parsed.filasTotales,
      parsed.colsTotales,
      parsed.nombre || 'GEP Importada',
      parsed.subTicksPorPaso || 4
    );
    for (const caja of parsed.cajas) {
      const err = agregarCajaGEP(rebuilt, caja);
      if (err) return { gep: null, error: err };
    }
    for (const cable of parsed.cables) {
      const err = conectarCableGEP(rebuilt, cable);
      if (err) return { gep: null, error: err };
    }
    for (let f = 0; f < rebuilt.filasTotales; f++) {
      for (let c = 0; c < rebuilt.colsTotales; c++) {
        const srcCell = parsed.celdas[f]?.[c];
        if (srcCell && srcCell.tipo) {
          pintarCeldaGEP(rebuilt, f, c, srcCell.tipo, srcCell.valorEntrada);
        }
      }
    }
    return { gep: rebuilt, error: null };
  } catch (err) {
    return { gep: null, error: err instanceof Error ? err.message : 'JSON ilegible.' };
  }
}

export function exportarGepAC99(gep: GrillaEspejoGEP): string {
  const numNodos = Math.max(1, gep.cajas.length);
  const idToIdx = new Map<string, number>();
  gep.cajas.forEach((c, i) => idToIdx.set(c.id, i));

  const lines: string[] = [
    '/*',
    ` * Programa generado desde Grilla Espejo Programable (GEP): ${gep.nombre}`,
    ' * Compilar junto a luct-c99/luct_automata.c sin modificar el motor:',
    ' *   gcc -std=c99 -O3 -Wall -Wextra -Werror mi_programa_gep.c luct_automata.c -o mi_programa_gep',
    ' */',
    '#include "luct_automata.h"',
    '#include <stdio.h>',
    '',
    'static uint64_t gep_suma_ala_izq(const LuctContenedor *a) {',
    '    uint64_t s = 0u;',
    '    for (uint32_t f = 0u; f < LUCT_FILAS; f++) {',
    '        s += a->m[f][1] + a->m[f][2] + a->m[f][3];',
    '    }',
    '    return s;',
    '}',
    '',
    'static uint64_t gep_suma_ala_der(const LuctContenedor *a) {',
    '    uint64_t s = 0u;',
    '    for (uint32_t f = 0u; f < LUCT_FILAS; f++) {',
    '        s += a->m[f][5] + a->m[f][6] + a->m[f][7];',
    '    }',
    '    return s;',
    '}',
    '',
    'int main(void) {',
    '    LuctRed red;',
    '    LuctConfig cfg_base = luct_config_default(LUCT_START_ELASTICO_N1, LUCT_F7_PEDAL_ACTIVO);',
    `    if (!luct_red_init(&red, ${numNodos}u, cfg_base)) return 1;`,
    '',
  ];

  gep.cajas.forEach((caja, idx) => {
    const startEnum =
      caja.modoInicio === 'N6_COMPLETO' ? 'LUCT_START_COMPLETO_N6' : 'LUCT_START_ELASTICO_N1';
    const f7Enum =
      caja.modoF7 === 'GUARDA_00' ? 'LUCT_F7_GUARDA_00' : 'LUCT_F7_PEDAL_ACTIVO';
    lines.push(
      `    /* Caja "${caja.id}" (${caja.alto}x${caja.ancho} en [${caja.filaInicio},${caja.colInicio}]) -> Nodo ${idx} */`
    );
    lines.push(
      `    luct_contenedor_init(&red.nodos[${idx}], luct_config_default(${startEnum}, ${f7Enum}));`
    );
  });

  if (gep.cables.length > 0) {
    lines.push('');
    lines.push('    /* Cables GEP -> LuctRed */');
    for (const cable of gep.cables) {
      const oIdx = idToIdx.get(cable.desdeCajaId);
      const dIdx = idToIdx.get(cable.haciaCajaId);
      if (oIdx === undefined || dIdx === undefined) continue;
      lines.push(
        `    luct_red_conectar(&red, ${oIdx}u, ${toLuctPuerto(cable.puertoOrigen)}, ${dIdx}u, ${toLuctPuerto(cable.puertoDestino)});`
      );
    }
  }

  lines.push('');
  lines.push('    /* Traducción de entradas IN (escala × pesoPorBit, C9 y F7 protegidas) */');
  let hadInjections = false;
  for (const caja of gep.cajas) {
    for (let f = caja.filaInicio; f < caja.filaInicio + caja.alto; f++) {
      for (let c = caja.colInicio; c < caja.colInicio + caja.ancho; c++) {
        const celda = gep.celdas[f][c];
        if (celda.tipo === 'IN' && celda.valorEntrada > 0) {
          const filaSegura = calcularFilaSeguraMotor(caja, f - caja.filaInicio);
          const q = Math.floor(celda.valorEntrada) * Math.floor(caja.pesoPorBit);
          lines.push(
            `    luct_red_inyectar(&red, ${caja.nodoIndex}u, ${filaSegura}u, ${q}ULL); /* (${f},${c}) */`
          );
          hadInjections = true;
        }
      }
    }
  }
  if (!hadInjections) {
    lines.push('    /* Sin celdas IN activas en el estado exportado */');
  }

  lines.push('');
  lines.push(`    for (uint32_t t = 0u; t < ${gep.subTicksPorPaso}u; t++) {`);
  lines.push('        luct_red_step(&red);');
  lines.push('    }');
  lines.push('');
  lines.push('    uint64_t masa_total = luct_red_masa_total(&red);');
  lines.push(
    '    printf("GEP C99 :: inyectada=%llu total=%llu delta=%llu\\n", (unsigned long long)red.masa_total_inyectada, (unsigned long long)masa_total, (unsigned long long)(masa_total - red.masa_total_inyectada));'
  );
  gep.cajas.forEach((caja, idx) => {
    lines.push(
      `    printf("  Nodo ${idx} (${caja.id}): OUT_F6=%llu OUT_C3=%llu OUT_C6=%llu ADN20=0x%05X\\n", (unsigned long long)red.nodos[${idx}].out_f6_c5, (unsigned long long)gep_suma_ala_izq(&red.nodos[${idx}]), (unsigned long long)gep_suma_ala_der(&red.nodos[${idx}]), (unsigned int)luct_contenedor_cruz_20b(&red.nodos[${idx}]));`
    );
  });
  lines.push('    luct_red_free(&red);');
  lines.push('    return (masa_total == red.masa_total_inyectada) ? 0 : 1;');
  lines.push('}');
  lines.push('');

  return lines.join('\n');
}

export function runGepAuditSuite(): GepAuditReport {
  // 1. T_GEP_SIN_TOCAR_MOTOR: Verifica que los nodos vienen de luctRedInit y F7 queda en 0 con GUARDA_00
  const g1 = crearPresetGEP('pulso_umbral_54');
  const r1 = construirRedDesdeGEP(g1);
  let t1Pass = false;
  if (r1) {
    const res1 = ejecutarPasoGEP(g1, r1, 1);
    t1Pass =
      res1.nodos.length === 1 &&
      res1.nodos[0].f7Masa === 0 &&
      res1.subTicksEjecutados === g1.subTicksPorPaso;
  }

  // 2. T_GEP_CONSERVACION_DELTA0: 420 pasos completos con inyecciones sobre múltiples cajas
  const g2 = crearPresetGEP('anillo_4_cajas');
  const r2 = construirRedDesdeGEP(g2);
  let maxDelta = 0;
  let masa420 = 0;
  if (r2) {
    for (let p = 1; p <= 420; p++) {
      const res = ejecutarPasoGEP(g2, r2, p);
      if (Math.abs(res.deltaMasa) > maxDelta) maxDelta = Math.abs(res.deltaMasa);
      masa420 = res.masaTotalMotor;
    }
  }
  const t2Pass = r2 !== null && maxDelta === 0 && masa420 > 0;

  // 3. T_GEP_ESCALADO_PULSO: 6 celdas IN con pesoPorBit=9 -> 54 -> OUT_F6 > 0 en <= 4 sub-ticks
  const g3 = crearPresetGEP('pulso_umbral_54');
  const r3 = construirRedDesdeGEP(g3);
  let outPulso = 0;
  let subTicksPulso = 0;
  if (r3) {
    const res3 = ejecutarPasoGEP(g3, r3, 1);
    outPulso = res3.nodos[0]?.outF6C5 ?? 0;
    subTicksPulso = res3.subTicksEjecutados;
  }
  const t3Pass = outPulso > 0 && subTicksPulso <= 4;

  // 4. T_GEP_ESCARABAJO_3_CAJAS: Solo ojo izq -> OUT_C3 > OUT_C6; ambos -> OUT_F6 > 0
  const g4Izq = crearPresetGEP('escarabajo_3_cajas');
  const r4Izq = construirRedDesdeGEP(g4Izq);
  let izqC3 = 0;
  let izqC6 = 0;
  if (r4Izq) {
    const resIzq = ejecutarPasoGEP(g4Izq, r4Izq, 1);
    izqC3 = resIzq.nodos[2]?.alaIzqC2C3C4 ?? 0;
    izqC6 = resIzq.nodos[2]?.alaDerC6C7C8 ?? 0;
  }

  const g4Ambos = crearPresetGEP('escarabajo_3_cajas');
  // Encender también las 6 celdas IN de ojo_der
  for (let f = 0; f < 4; f++) {
    for (let c = 7; c < 12; c++) {
      if (g4Ambos.celdas[f][c].tipo === 'IN') {
        g4Ambos.celdas[f][c].valorEntrada = 1;
      }
    }
  }
  const r4Ambos = construirRedDesdeGEP(g4Ambos);
  let ambosF6 = 0;
  if (r4Ambos) {
    const resAmbos = ejecutarPasoGEP(g4Ambos, r4Ambos, 1);
    ambosF6 = resAmbos.nodos[2]?.outF6C5 ?? 0;
  }
  const t4Pass = izqC3 > izqC6 && izqC6 === 0 && ambosF6 > 0;

  // 5. T_GEP_EXPORT_JSON_C99: round-trip JSON + bloque C99 válido
  const json = exportarGepJson(g4Ambos);
  const { gep: rehyd, error } = importarGepJson(json);
  const c99 = rehyd ? exportarGepAC99(rehyd) : '';
  const t5Pass =
    error === null &&
    rehyd !== null &&
    rehyd.cajas.length === g4Ambos.cajas.length &&
    rehyd.cables.length === g4Ambos.cables.length &&
    c99.includes('luct_red_init') &&
    c99.includes('luct_red_conectar') &&
    c99.includes('luct_red_inyectar') &&
    c99.includes('luct_red_step');

  const items: GepAuditItem[] = [
    {
      id: 'T_GEP_SIN_TOCAR_MOTOR',
      titulo: 'Traductor puro vía API LuctRed',
      medido: t1Pass ? `F7=${0} · subTicks=${g1.subTicksPorPaso}` : 'Error API',
      esperado: 'F7=0 en GUARDA_00, solo llamadas LuctRed',
      pass: t1Pass,
    },
    {
      id: 'T_GEP_CONSERVACION_DELTA0',
      titulo: 'Conservación 420 pasos (Anillo)',
      medido: `420 pasos · masa=${masa420} · Δ=${maxDelta}`,
      esperado: 'Δ = 0 tras 420 pasos',
      pass: t2Pass,
    },
    {
      id: 'T_GEP_ESCALADO_PULSO',
      titulo: 'Escalado 6 IN × 9 → Techo 54',
      medido: `54 iny. → OUT_F6=${outPulso} en ${subTicksPulso} sub-ticks`,
      esperado: 'OUT_F6 > 0 en <= 4 sub-ticks',
      pass: t3Pass,
    },
    {
      id: 'T_GEP_ESCARABAJO_3_CAJAS',
      titulo: 'Escarabajo 3 cajas (Asimetría + Choque)',
      medido: `1 ojo: C3=${izqC3}/C6=${izqC6} · 2 ojos: OUT_F6=${ambosF6}`,
      esperado: 'C3 > C6 (1 ojo) y OUT_F6 > 0 (2 ojos)',
      pass: t4Pass,
    },
    {
      id: 'T_GEP_EXPORT_JSON_C99',
      titulo: 'Ida/vuelta JSON y código C99',
      medido: rehyd ? `${rehyd.cajas.length} cajas, ${rehyd.cables.length} cables, C99 OK` : 'Error',
      esperado: 'JSON intacto + luct_red_* en C99',
      pass: t5Pass,
    },
  ];

  return {
    items,
    allPassed: items.every((it) => it.pass),
  };
}
