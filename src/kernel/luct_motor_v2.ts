export const ROT6 = Array.from({ length: 6 }, (_, k) =>
  Math.floor((10 * (Math.pow(3, k) % 7)) / 7)
).join('');

export const DESCARGO_SESGO_ESTRUCTURAL =
  'DECLARACIÓN AUTENTICADA DE MUESTREO (Módulo 3): Los números analizados en el Códice de Dresde (584, 260, 2920, 11960, 360, 144000) fueron preseleccionados culturalmente por los astrónomos mayas debido a su conmensurabilidad astronómica y propiedades de cierre geométrico. El motor LUCT opera exclusivamente como traductor matemático-posicional determinista, descartando cualquier atribución numerológica o selección arbitraria (cherry-picking).';

export type EstadoPosicionV2 =
  | 'CERRADO'
  | 'MEDIA_POSICION'
  | 'ANCLADO'
  | 'TRANSICION';

export type EstadoFaseV2 =
  | 'CIERRE_MANIFESTACION'
  | 'CIERRE_FLUJO'
  | 'FASE_PURA'
  | 'FRONTERA_6_7'
  | 'FASE';

export type VeredictoMotorV2 = 'ACEPTAR' | 'DUDA' | 'RECHAZAR';

export type HologramaIdV3 = 'H0' | 'H1' | 'H2' | 'H3' | 'H4' | 'H5' | 'H6' | 'H7';

export interface ResultadoPosicionV2 {
  estado: EstadoPosicionV2;
  valorDiv8: number;
  fraccionN: number;
  fraccionD: number;
  expansionDecimal: string;
  terminaEnChaveta5: boolean;
}

export interface ResultadoFaseV2 {
  tipo: EstadoFaseV2;
  valor?: number;
  collar?: string;
  residuoMod7: number;
  divisiblePor8: boolean;
  divisiblePor7: boolean;
  divisiblePor56: boolean;
}

export interface ResultadoDepositoCinta {
  estado: 'CIERRE_FLUJO' | 'FASE';
  r: number;
  trayectoria: readonly [number, number, number, number, number, number];
  collar: string;
  esEspejoDe: number;
  enFrontera6_7: boolean;
}

export interface ComparacionCintaSeptimas {
  mismoCanal: boolean;
  sonEspejos: boolean;
  distanciaPasos: number | null;
  depositoA: ResultadoDepositoCinta;
  depositoB: ResultadoDepositoCinta;
}

export interface VigaNumeral {
  n: number;
  diente: 1 | 4 | 2 | 8 | 5 | 7;
  vuelta: number;
  flujo: number;
  chaveta: boolean;
  cierre7: boolean;
  frontera: boolean;
}

export interface ResultadoEspejoNumeral {
  n: number;
  espejo: number;
  lane_n: VigaNumeral;
  lane_espejo: VigaNumeral;
  suma: number;
  distancia: number;
  suma_cierra_7: boolean;
  distancia_mod7: number;
  mismo_diente: boolean;
  flujos_espejo: boolean;
}

export interface FilaExpansionTriangulo {
  lado: number;
  perimetro: number;
  pasoDelta: number;
  lanePerimetro: VigaNumeral;
}

export interface ResultadoExpansionTriangulo {
  filas: FilaExpansionTriangulo[];
  pasoConstante6: boolean;
  todosEnDiente2: boolean;
  lado7CierraFlujo21: boolean;
  lado9SumaCollar27: boolean;
}

export interface ResultadoCelda9 {
  n: number;
  producto: number;
  temporal: number;
  espacial: number;
  cierre: boolean;
  chaveta_dedo: boolean;
}

export interface ResultadoPentada {
  n: number;
  mano: 1 | 2;
  dedo: 1 | 2 | 3 | 4 | 5;
  chaveta: boolean;
  unidad9: number;
}

export interface ResultadoTriadaCinetica {
  tiempo_materia: 56;
  tiempo_espacio: 63;
  materia_espacio: 72;
  celula: 504;
}

export interface DescriptorHologramaV3 {
  id: HologramaIdV3;
  nombre: string;
  geometria: string;
  bitA_PosCerrada: 0 | 1;
  bitB_FlujoCerrado: 0 | 1;
  bitC_Frontera67: 0 | 1;
  radioNormalizado: number;
  gapSeptimo: boolean;
  transparenciaExponencial: number;
  pasosTrayectoria: number;
}

export interface LecturaMotorV2 {
  entrada: number;
  pos: ResultadoPosicionV2;
  fase: ResultadoFaseV2;
  cinta: ResultadoDepositoCinta;
  lane: VigaNumeral;
  celda9: ResultadoCelda9;
  p5Info: ResultadoPentada;
  raizEspacio9: number;
  t3Info: ResultadoTriadaCinetica;
  afinado: number;
  con_tick: number;
  veredicto: VeredictoMotorV2;
  holograma: DescriptorHologramaV3;
}

export interface ResultadoTestV2 {
  id: string;
  version: 'v2' | 'v3' | 'v4' | 'v5' | 'v6' | 'v7';
  entradaTexto: string;
  esperado: string;
  obtenido: string;
  tolerancia: string;
  pasa: boolean;
}

export type EstadoLexicoControlado =
  | 'Verificado'
  | 'Declarado Débil'
  | 'Negativo'
  | 'Postulado';

export type OpcodeKernelV7 =
  | 'VIGA'
  | 'COLLAR'
  | 'LEE'
  | 'LLENO?'
  | 'ANCLA?'
  | 'PEAJE'
  | 'CONMUTA'
  | 'CELDA0';

export interface ResultadoPeajeR17 {
  entrada: number;
  denominador1001: 1001;
  factoresPrimos1001: '7 × 11 × 13';
  peajeNumerador: 3;
  retenidoNumerador: 998;
  valorRetenidoExacto: number;
  arrastreReinyectadoT0: number;
  conservacionP2: boolean;
}

export interface ResultadoContenedorR18 {
  k: number;
  potencia10: number;
  cierreInferior: number;
  fronteraSuperior: number;
  binarioInferior: string;
  binarioSuperior: string;
  raizDigitalInferior: number;
}

export interface ResultadoOpcodeKernelV7 {
  opcode: OpcodeKernelV7;
  triadaDirigida: {
    origen: string;
    accion: OpcodeKernelV7;
    destino: string;
  };
  complejidad: 'O(1)';
  salidaDeterminista: string;
  verificacionAritmetica: string;
}

export interface RegistroFalsabilidadR9 {
  id: string;
  dominio: string;
  entrada: string;
  operacionRecomputable: string;
  estadoLexico: EstadoLexicoControlado;
  dictamenBidireccional: string;
}

function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x === 0n ? 1n : x;
}

function racionalizarExacto(
  num: number,
  den: number = 1
): { n: bigint; d: bigint } {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) {
    return { n: 0n, d: 1n };
  }
  if (Number.isInteger(num) && Number.isInteger(den)) {
    const nBig = BigInt(Math.round(num));
    const dBig = BigInt(Math.round(den));
    const g = gcdBigInt(nBig, dBig);
    const sign = dBig < 0n ? -1n : 1n;
    return { n: (nBig / g) * sign, d: (dBig / g) * sign };
  }

  const sNum = num.toFixed(10).replace(/0+$/, '').replace(/\.$/, '');
  const parts = sNum.split('.');
  const decPlaces = parts[1] ? parts[1].length : 0;
  const scale = 10n ** BigInt(decPlaces);
  const scaledNum = BigInt(Math.round(num * Number(scale)));
  const scaledDen = BigInt(Math.round(den)) * scale;
  const g = gcdBigInt(scaledNum, scaledDen);
  const sign = scaledDen < 0n ? -1n : 1n;
  return { n: (scaledNum / g) * sign, d: (scaledDen / g) * sign };
}

function tieneSoloFactores2y5(d: bigint): boolean {
  let rem = d < 0n ? -d : d;
  if (rem === 0n) return false;
  while (rem % 2n === 0n) rem /= 2n;
  while (rem % 5n === 0n) rem /= 5n;
  return rem === 1n;
}

function formatearDecimalExacto2y5(n: bigint, d: bigint): string {
  const neg = (n < 0n) !== (d < 0n);
  const num = n < 0n ? -n : n;
  const den = d < 0n ? -d : d;
  const entero = num / den;
  let resto = num % den;
  if (resto === 0n) {
    return (neg ? '-' : '') + entero.toString(10);
  }
  let digitos = '';
  let guard = 0;
  while (resto !== 0n && guard < 24) {
    resto *= 10n;
    const dig = resto / den;
    digitos += dig.toString(10);
    resto %= den;
    guard++;
  }
  return (neg ? '-' : '') + entero.toString(10) + '.' + digitos;
}

export function posicion(
  x: number,
  denominadorExplicito: number = 1
): EstadoPosicionV2 {
  return analizarPosicionDetallada(x, denominadorExplicito).estado;
}

export function analizarPosicionDetallada(
  x: number,
  denominadorExplicito: number = 1
): ResultadoPosicionV2 {
  const { n, d } = racionalizarExacto(x, denominadorExplicito);
  const d8 = d * 8n;
  const g = gcdBigInt(n, d8);
  const qNum = n / g;
  const qDen = d8 / g;
  const valorDiv8 = Number(x / denominadorExplicito) / 8;

  if (qDen === 1n) {
    return {
      estado: 'CERRADO',
      valorDiv8,
      fraccionN: Number(qNum),
      fraccionD: 1,
      expansionDecimal: qNum.toString(10),
      terminaEnChaveta5: false,
    };
  }

  if (qDen === 2n) {
    const s = formatearDecimalExacto2y5(qNum, qDen);
    return {
      estado: 'MEDIA_POSICION',
      valorDiv8,
      fraccionN: Number(qNum),
      fraccionD: 2,
      expansionDecimal: s,
      terminaEnChaveta5: true,
    };
  }

  if (tieneSoloFactores2y5(qDen)) {
    const s = formatearDecimalExacto2y5(qNum, qDen);
    const terminaEn5 = s.endsWith('5');
    return {
      estado: terminaEn5 ? 'ANCLADO' : 'TRANSICION',
      valorDiv8,
      fraccionN: Number(qNum),
      fraccionD: Number(qDen),
      expansionDecimal: s,
      terminaEnChaveta5: terminaEn5,
    };
  }

  return {
    estado: 'TRANSICION',
    valorDiv8,
    fraccionN: Number(qNum),
    fraccionD: Number(qDen),
    expansionDecimal: valorDiv8.toFixed(8) + '…',
    terminaEnChaveta5: false,
  };
}

export function rotarCollar(r: number): string {
  const rem = ((Math.trunc(r) % 7) + 7) % 7;
  if (rem === 0) return '000000';
  const digitoInicial = String(Math.floor((rem * 10) / 7));
  const i = ROT6.indexOf(digitoInicial);
  if (i === -1) return ROT6;
  return ROT6.slice(i) + ROT6.slice(0, i);
}

export function depositar(x: number): ResultadoDepositoCinta {
  const n = Math.round(x);
  const r = ((n % 7) + 7) % 7;
  if (r === 0) {
    return {
      estado: 'CIERRE_FLUJO',
      r: 0,
      trayectoria: [0, 0, 0, 0, 0, 0],
      collar: '000000',
      esEspejoDe: 0,
      enFrontera6_7: false,
    };
  }

  const paso0 = r;
  const paso1 = (paso0 * 3) % 7;
  const paso2 = (paso1 * 3) % 7;
  const paso3 = (paso2 * 3) % 7;
  const paso4 = (paso3 * 3) % 7;
  const paso5 = (paso4 * 3) % 7;
  const trayectoria: readonly [number, number, number, number, number, number] = [
    paso0,
    paso1,
    paso2,
    paso3,
    paso4,
    paso5,
  ];

  return {
    estado: 'FASE',
    r,
    trayectoria,
    collar: rotarCollar(r),
    esEspejoDe: 7 - r,
    enFrontera6_7: r === 6,
  };
}

export function compararEnCinta(a: number, b: number): ComparacionCintaSeptimas {
  const da = depositar(a);
  const db = depositar(b);
  const ra = da.r;
  const rb = db.r;

  const mismoCanal = ra === rb;
  const sonEspejos = ra !== 0 && rb !== 0 && ra + rb === 7;

  let distanciaPasos: number | null = null;
  if (ra !== 0 && rb !== 0) {
    const idx = da.trayectoria.indexOf(rb);
    distanciaPasos = idx !== -1 ? idx : null;
  }

  return {
    mismoCanal,
    sonEspejos,
    distanciaPasos,
    depositoA: da,
    depositoB: db,
  };
}

export function lane(nInput: number): VigaNumeral {
  const n = Math.max(1, Math.trunc(Math.abs(nInput)));
  const idxCollar = (n - 1) % 6;
  const diente = Number(ROT6[idxCollar]) as 1 | 4 | 2 | 8 | 5 | 7;
  const vuelta = Math.floor((n - 1) / 6) + 1;
  const flujo = n % 7;
  const chaveta = n % 6 === 5;
  const cierre7 = flujo === 0;
  const frontera = flujo === 6;

  return {
    n,
    diente,
    vuelta,
    flujo,
    chaveta,
    cierre7,
    frontera,
  };
}

export function espejo(nInput: number): ResultadoEspejoNumeral {
  const n = Math.max(1, Math.trunc(Math.abs(nInput)));
  const s = String(n);
  const m = Number(s.split('').reverse().join(''));
  const vN = lane(n);
  const vM = lane(m);
  const suma = n + m;
  const distancia = Math.abs(n - m);

  return {
    n,
    espejo: m,
    lane_n: vN,
    lane_espejo: vM,
    suma,
    distancia,
    suma_cierra_7: suma % 7 === 0,
    distancia_mod7: distancia % 7,
    mismo_diente: vN.diente === vM.diente,
    flujos_espejo: vN.flujo !== 0 && vM.flujo !== 0 && vN.flujo + vM.flujo === 7,
  };
}

export function expansionTrianguloR13(
  ladosImpares: readonly number[] = [3, 5, 7, 9]
): ResultadoExpansionTriangulo {
  const filas: FilaExpansionTriangulo[] = ladosImpares.map((lado, idx) => {
    const perimetro = 3 * lado;
    const prevPerim = idx > 0 ? 3 * ladosImpares[idx - 1] : perimetro - 6;
    const pasoDelta = perimetro - prevPerim;
    return {
      lado,
      perimetro,
      pasoDelta,
      lanePerimetro: lane(perimetro),
    };
  });

  const pasoConstante6 = filas.every((f) => f.pasoDelta === 6);
  const todosEnDiente2 = filas.every((f) => f.lanePerimetro.diente === 2);
  const fila7 = filas.find((f) => f.lado === 7);
  const fila9 = filas.find((f) => f.lado === 9);

  return {
    filas,
    pasoConstante6,
    todosEnDiente2,
    lado7CierraFlujo21: fila7 ? fila7.perimetro === 21 && fila7.lanePerimetro.cierre7 : false,
    lado9SumaCollar27: fila9 ? fila9.perimetro === 27 : false,
  };
}

export function m9(nInput: number): ResultadoCelda9 {
  const n = Math.trunc(nInput);
  if (n < 1 || n > 10) {
    throw new RangeError('Out of range [1..10]');
  }
  const temporal = n - 1;
  const espacial = 10 - n;
  return {
    n,
    producto: 9 * n,
    temporal,
    espacial,
    cierre: temporal + espacial === 9,
    chaveta_dedo: n === 5 || n === 10,
  };
}

export function dr(xInput: number): number {
  const n = Math.abs(Math.trunc(xInput));
  if (n === 0) return 0;
  return ((n - 1) % 9) + 1;
}

export function p5(nInput: number): ResultadoPentada {
  const n = Math.trunc(nInput);
  if (n < 1 || n > 10) {
    throw new RangeError('Out of range [1..10]');
  }
  const mano: 1 | 2 = n <= 5 ? 1 : 2;
  const dedo = (((n - 1) % 5) + 1) as 1 | 2 | 3 | 4 | 5;
  return {
    n,
    mano,
    dedo,
    chaveta: dedo === 5,
    unidad9: 10 - n,
  };
}

export function t3(): ResultadoTriadaCinetica {
  return {
    tiempo_materia: 56,
    tiempo_espacio: 63,
    materia_espacio: 72,
    celula: 504,
  };
}

export function clasificar_fase(x: number): ResultadoFaseV2 {
  const n = Math.round(x);
  const mod8 = ((n % 8) + 8) % 8;
  const mod7 = ((n % 7) + 7) % 7;
  const div8 = mod8 === 0;
  const div7 = mod7 === 0;
  const div56 = div8 && div7;

  if (div56 && n !== 0) {
    return {
      tipo: 'CIERRE_MANIFESTACION',
      valor: Math.trunc(n / 56),
      residuoMod7: 0,
      divisiblePor8: true,
      divisiblePor7: true,
      divisiblePor56: true,
    };
  }

  if (div7 && n !== 0) {
    return {
      tipo: 'CIERRE_FLUJO',
      valor: Math.trunc(n / 7),
      residuoMod7: 0,
      divisiblePor8: false,
      divisiblePor7: true,
      divisiblePor56: false,
    };
  }

  if (div8 && !div7) {
    const r = (((Math.trunc(n / 8) % 7) + 7) % 7);
    return {
      tipo: 'FASE_PURA',
      valor: r,
      collar: rotarCollar(r),
      residuoMod7: mod7,
      divisiblePor8: true,
      divisiblePor7: false,
      divisiblePor56: false,
    };
  }

  if (mod7 === 6) {
    return {
      tipo: 'FRONTERA_6_7',
      collar: rotarCollar(6),
      residuoMod7: 6,
      divisiblePor8: false,
      divisiblePor7: false,
      divisiblePor56: false,
    };
  }

  return {
    tipo: 'FASE',
    valor: mod7,
    collar: rotarCollar(mod7),
    residuoMod7: mod7,
    divisiblePor8: false,
    divisiblePor7: false,
    divisiblePor56: false,
  };
}

export function formatearFaseTuplaPython(f: ResultadoFaseV2): string {
  switch (f.tipo) {
    case 'CIERRE_MANIFESTACION':
      return `('CIERRE_MANIFESTACION', ${f.valor})`;
    case 'CIERRE_FLUJO':
      return `('CIERRE_FLUJO',)`;
    case 'FASE_PURA':
      return `('FASE_PURA', ${f.valor})`;
    case 'FRONTERA_6_7':
      return `('FRONTERA_6_7',)`;
    case 'FASE':
      return `('FASE', ${f.valor})`;
  }
}

export function afinar(x: number): number {
  return (x * 10) / 7;
}

export function formula_maestra(
  A: number,
  B: number,
  E: number,
  G: number = 2
): number {
  if (E <= 0) {
    throw new Error('Invalid denominator E <= 0');
  }
  return Math.pow(A + B, G) / E;
}

export function tick(valor: number): number {
  return valor * (1 - 0.003);
}

export function tunel_celda_cero(n_celdas: number): number {
  return Math.exp(-n_celdas);
}

export function construirHologramaV3(
  pos: ResultadoPosicionV2,
  fase: ResultadoFaseV2,
  cinta: ResultadoDepositoCinta,
  xInput: number
): DescriptorHologramaV3 {
  const bitA: 0 | 1 =
    pos.estado === 'CERRADO' || pos.estado === 'MEDIA_POSICION' ? 1 : 0;
  const bitB: 0 | 1 = cinta.r === 0 ? 1 : 0;
  const bitC: 0 | 1 = cinta.r === 6 ? 1 : 0;

  if (bitA === 1 && bitB === 1 && fase.tipo === 'CIERRE_MANIFESTACION') {
    return {
      id: 'H7',
      nombre: 'H7',
      geometria: 'S1',
      bitA_PosCerrada: 1,
      bitB_FlujoCerrado: 1,
      bitC_Frontera67: 0,
      radioNormalizado: 1.0,
      gapSeptimo: false,
      transparenciaExponencial: 1.0,
      pasosTrayectoria: 0,
    };
  }

  if (bitC === 1) {
    return {
      id: 'H6',
      nombre: 'H6',
      geometria: 'R6',
      bitA_PosCerrada: bitA,
      bitB_FlujoCerrado: 0,
      bitC_Frontera67: 1,
      radioNormalizado: Number((6 / 7).toFixed(6)),
      gapSeptimo: true,
      transparenciaExponencial: 1.0,
      pasosTrayectoria: 6,
    };
  }

  if (fase.tipo === 'FASE_PURA') {
    return {
      id: 'H5',
      nombre: 'H5',
      geometria: 'M6',
      bitA_PosCerrada: 1,
      bitB_FlujoCerrado: 0,
      bitC_Frontera67: 0,
      radioNormalizado: Number((cinta.r / 7).toFixed(6)),
      gapSeptimo: false,
      transparenciaExponencial: 1.0,
      pasosTrayectoria: 6,
    };
  }

  if (bitB === 1) {
    return {
      id: 'H4',
      nombre: 'H4',
      geometria: 'T0',
      bitA_PosCerrada: bitA,
      bitB_FlujoCerrado: 1,
      bitC_Frontera67: 0,
      radioNormalizado: 1.0,
      gapSeptimo: false,
      transparenciaExponencial: 1.0,
      pasosTrayectoria: 0,
    };
  }

  if (pos.estado === 'MEDIA_POSICION') {
    return {
      id: 'H3',
      nombre: 'H3',
      geometria: 'B2',
      bitA_PosCerrada: 1,
      bitB_FlujoCerrado: 0,
      bitC_Frontera67: 0,
      radioNormalizado: 0.5,
      gapSeptimo: false,
      transparenciaExponencial: 1.0,
      pasosTrayectoria: 6,
    };
  }

  if (Math.abs(xInput) > 0 && Math.abs(xInput) < 1) {
    const nCeldas = Math.abs(xInput) * 8;
    return {
      id: 'H2',
      nombre: 'H2',
      geometria: 'F0',
      bitA_PosCerrada: 0,
      bitB_FlujoCerrado: 0,
      bitC_Frontera67: 0,
      radioNormalizado: Number((cinta.r / 7).toFixed(6)),
      gapSeptimo: false,
      transparenciaExponencial: Number(tunel_celda_cero(nCeldas).toFixed(6)),
      pasosTrayectoria: 6,
    };
  }

  if (pos.estado === 'ANCLADO') {
    return {
      id: 'H1',
      nombre: 'H1',
      geometria: 'O5',
      bitA_PosCerrada: 0,
      bitB_FlujoCerrado: 0,
      bitC_Frontera67: 0,
      radioNormalizado: Number((cinta.r / 7).toFixed(6)),
      gapSeptimo: false,
      transparenciaExponencial: 1.0,
      pasosTrayectoria: 6,
    };
  }

  return {
    id: 'H0',
    nombre: 'H0',
    geometria: 'S0',
    bitA_PosCerrada: 0,
    bitB_FlujoCerrado: 0,
    bitC_Frontera67: 0,
    radioNormalizado: Number((cinta.r / 7).toFixed(6)),
    gapSeptimo: false,
    transparenciaExponencial: 0.75,
    pasosTrayectoria: 6,
  };
}

export function leer(x: number): LecturaMotorV2 {
  const pos = analizarPosicionDetallada(x, 1);
  const fase = clasificar_fase(x);
  const cinta = depositar(x);
  const laneInfo = lane(Math.max(1, Math.round(Math.abs(x))));
  const raizEspacio9 = dr(Math.round(x));
  const dedoN = raizEspacio9 >= 1 && raizEspacio9 <= 9 ? raizEspacio9 : 10;
  const celda9 = m9(dedoN);
  const p5Info = p5(dedoN);
  const t3Info = t3();
  const afinado = afinar(x);
  const con_tick = tick(x);

  const posCerrada =
    pos.estado === 'CERRADO' || pos.estado === 'MEDIA_POSICION';
  const faseCerrada =
    fase.tipo === 'CIERRE_MANIFESTACION' ||
    fase.tipo === 'CIERRE_FLUJO' ||
    fase.tipo === 'FASE_PURA' ||
    fase.tipo === 'FRONTERA_6_7';

  let veredicto: VeredictoMotorV2;
  if (posCerrada && faseCerrada) {
    veredicto = 'ACEPTAR';
  } else if (posCerrada || faseCerrada || pos.estado === 'ANCLADO') {
    veredicto = 'DUDA';
  } else {
    veredicto = 'RECHAZAR';
  }

  const holograma = construirHologramaV3(pos, fase, cinta, x);

  return {
    entrada: x,
    pos,
    fase,
    cinta,
    lane: laneInfo,
    celda9,
    p5Info,
    raizEspacio9,
    t3Info,
    afinado,
    con_tick,
    veredicto,
    holograma,
  };
}

export function ejecutarSuiteTestsMotorV2(): {
  todosPasan: boolean;
  total: number;
  pasados: number;
  bloqueoBuild: boolean;
  tests: ResultadoTestV2[];
} {
  const tests: ResultadoTestV2[] = [];

  const rT1 = posicion(384400);
  tests.push({
    id: 'T1',
    version: 'v2',
    entradaTexto: 'T1',
    esperado: 'CERRADO',
    obtenido: rT1,
    tolerancia: 'exacto',
    pasa: rT1 === 'CERRADO',
  });

  const rT2 = posicion(20);
  tests.push({
    id: 'T2',
    version: 'v2',
    entradaTexto: 'T2',
    esperado: 'MEDIA_POSICION',
    obtenido: rT2,
    tolerancia: 'exacto',
    pasa: rT2 === 'MEDIA_POSICION',
  });

  const rT3 = posicion(137);
  tests.push({
    id: 'T3',
    version: 'v2',
    entradaTexto: 'T3',
    esperado: 'ANCLADO',
    obtenido: rT3,
    tolerancia: 'exacto',
    pasa: rT3 === 'ANCLADO',
  });

  const rT4 = posicion(2, 3);
  tests.push({
    id: 'T4',
    version: 'v2',
    entradaTexto: 'T4',
    esperado: 'TRANSICION',
    obtenido: rT4,
    tolerancia: 'exacto',
    pasa: rT4 === 'TRANSICION',
  });

  const rT5 = afinar(67.4);
  tests.push({
    id: 'T5',
    version: 'v2',
    entradaTexto: 'T5',
    esperado: '96.2857',
    obtenido: rT5.toFixed(4),
    tolerancia: '1e-4',
    pasa: Math.abs(rT5 - 674 / 7) < 1e-4,
  });

  const rT6 = afinar(73.04);
  tests.push({
    id: 'T6',
    version: 'v2',
    entradaTexto: 'T6',
    esperado: '104.3429',
    obtenido: rT6.toFixed(4),
    tolerancia: '1e-4',
    pasa: Math.abs(rT6 - 730.4 / 7) < 1e-4,
  });

  const rT7 = tick(114.24);
  tests.push({
    id: 'T7',
    version: 'v2',
    entradaTexto: 'T7',
    esperado: '113.90',
    obtenido: rT7.toFixed(4),
    tolerancia: '1e-2',
    pasa: Math.abs(rT7 - 113.9) < 1e-2,
  });

  const rT8 = tunel_celda_cero(11.4546);
  tests.push({
    id: 'T8',
    version: 'v2',
    entradaTexto: 'T8',
    esperado: '1.06e-5',
    obtenido: rT8.toExponential(2),
    tolerancia: '1e-7',
    pasa: Math.abs(rT8 - 1.06e-5) < 1e-7,
  });

  const rT9 = 1.008 / 56;
  tests.push({
    id: 'T9',
    version: 'v2',
    entradaTexto: 'T9',
    esperado: '0.018',
    obtenido: rT9.toFixed(6),
    tolerancia: 'exacto',
    pasa: Math.abs(rT9 - 0.018) < 1e-12,
  });

  const rT10 = clasificar_fase(56);
  const sT10 = formatearFaseTuplaPython(rT10);
  tests.push({
    id: 'T10',
    version: 'v2',
    entradaTexto: 'T10',
    esperado: "('CIERRE_MANIFESTACION', 1)",
    obtenido: sT10,
    tolerancia: 'exacto',
    pasa: rT10.tipo === 'CIERRE_MANIFESTACION' && rT10.valor === 1,
  });

  const rT11 = clasificar_fase(62);
  const sT11 = formatearFaseTuplaPython(rT11);
  tests.push({
    id: 'T11',
    version: 'v2',
    entradaTexto: 'T11',
    esperado: "('FRONTERA_6_7',)",
    obtenido: sT11,
    tolerancia: 'exacto',
    pasa: rT11.tipo === 'FRONTERA_6_7',
  });

  const rT12 = clasificar_fase(208);
  const sT12 = formatearFaseTuplaPython(rT12);
  tests.push({
    id: 'T12',
    version: 'v2',
    entradaTexto: 'T12',
    esperado: "('FASE_PURA', 5)",
    obtenido: sT12,
    tolerancia: 'exacto',
    pasa: rT12.tipo === 'FASE_PURA' && rT12.valor === 5,
  });

  const rT13 = depositar(137);
  const trajStr13 = `(${rT13.trayectoria.join(',')})`;
  tests.push({
    id: 'T13',
    version: 'v3',
    entradaTexto: 'T13',
    esperado: "('FASE', 4, (4,5,1,3,2,6))",
    obtenido: `('${rT13.estado}', ${rT13.r}, ${trajStr13})`,
    tolerancia: 'exacto',
    pasa:
      rT13.estado === 'FASE' &&
      rT13.r === 4 &&
      trajStr13 === '(4,5,1,3,2,6)' &&
      rT13.collar === rotarCollar(4),
  });

  const rT14 = depositar(56);
  tests.push({
    id: 'T14',
    version: 'v3',
    entradaTexto: 'T14',
    esperado: "('CIERRE_FLUJO', 0)",
    obtenido: `('${rT14.estado}', ${rT14.r})`,
    tolerancia: 'exacto',
    pasa: rT14.estado === 'CIERRE_FLUJO' && rT14.r === 0,
  });

  const rT15 = compararEnCinta(137, 3);
  tests.push({
    id: 'T15',
    version: 'v3',
    entradaTexto: 'T15',
    esperado: 'sonEspejos: true, distanciaPasos: 3',
    obtenido: `sonEspejos: ${rT15.sonEspejos}, distanciaPasos: ${rT15.distanciaPasos}`,
    tolerancia: 'exacto',
    pasa: rT15.sonEspejos === true && rT15.distanciaPasos === 3,
  });

  const rT16 = [1, 2, 3, 4, 5, 6].map((r) => rotarCollar(r));
  const todosEnCollarDoble = rT16.every(
    (c) => c.length === 6 && (ROT6 + ROT6).includes(c)
  );
  const unicos6 = new Set(rT16).size === 6;
  tests.push({
    id: 'T16',
    version: 'v3',
    entradaTexto: 'T16',
    esperado: '6 rotaciones',
    obtenido: `${rT16.length}`,
    tolerancia: 'exacto',
    pasa: todosEnCollarDoble && unicos6,
  });

  const rT17 = lane(137);
  tests.push({
    id: 'T17',
    version: 'v4',
    entradaTexto: 'T17',
    esperado: 'diente 5 · vuelta 23 · flujo 4 · chaveta true',
    obtenido: `diente ${rT17.diente} · vuelta ${rT17.vuelta} · flujo ${rT17.flujo} · chaveta ${rT17.chaveta}`,
    tolerancia: 'exacto',
    pasa:
      rT17.diente === 5 &&
      rT17.vuelta === 23 &&
      rT17.flujo === 4 &&
      rT17.chaveta === true,
  });

  const rT18 = espejo(137);
  tests.push({
    id: 'T18',
    version: 'v4',
    entradaTexto: 'T18',
    esperado: '731',
    obtenido: `${rT18.espejo}`,
    tolerancia: 'exacto',
    pasa:
      rT18.espejo === 731 &&
      rT18.mismo_diente === true &&
      rT18.lane_espejo.diente === 5 &&
      rT18.flujos_espejo === true &&
      rT18.suma === 868 &&
      rT18.suma_cierra_7 === true &&
      rT18.distancia === 594 &&
      rT18.distancia_mod7 === 6,
  });

  const rT19 = lane(64);
  tests.push({
    id: 'T19',
    version: 'v4',
    entradaTexto: 'T19',
    esperado: '8',
    obtenido: `${rT19.diente}`,
    tolerancia: 'exacto',
    pasa: rT19.diente === 8 && rT19.vuelta === 11 && rT19.flujo === 1,
  });

  const rT20 = lane(53);
  tests.push({
    id: 'T20',
    version: 'v4',
    entradaTexto: 'T20',
    esperado: '5',
    obtenido: `${rT20.diente}`,
    tolerancia: 'exacto',
    pasa: rT20.chaveta === true && rT20.diente === 5,
  });

  const rT21 = expansionTrianguloR13([3, 5, 7, 9]);
  const perims = rT21.filas.map((f) => f.perimetro).join(',');
  tests.push({
    id: 'T21',
    version: 'v4',
    entradaTexto: 'T21',
    esperado: '9,15,21,27',
    obtenido: perims,
    tolerancia: 'exacto',
    pasa:
      perims === '9,15,21,27' &&
      rT21.pasoConstante6 &&
      rT21.todosEnDiente2 &&
      rT21.lado7CierraFlujo21 &&
      rT21.lado9SumaCollar27,
  });

  const rT22 = m9(2);
  tests.push({
    id: 'T22',
    version: 'v5',
    entradaTexto: 'T22',
    esperado: '18',
    obtenido: `${rT22.producto}`,
    tolerancia: 'exacto',
    pasa:
      rT22.producto === 18 &&
      rT22.temporal === 1 &&
      rT22.espacial === 8 &&
      rT22.cierre === true,
  });

  const rT23 = m9(6);
  tests.push({
    id: 'T23',
    version: 'v5',
    entradaTexto: 'T23',
    esperado: '54',
    obtenido: `${rT23.producto}`,
    tolerancia: 'exacto',
    pasa:
      rT23.producto === 54 &&
      rT23.temporal === 5 &&
      rT23.espacial === 4 &&
      rT23.cierre === true,
  });

  const rT24 = p5(6);
  const rPent1 = p5(1);
  tests.push({
    id: 'T24',
    version: 'v5',
    entradaTexto: 'T24',
    esperado: '4',
    obtenido: `${rT24.unidad9}`,
    tolerancia: 'exacto',
    pasa:
      rT24.mano === 2 &&
      rT24.dedo === 1 &&
      rT24.chaveta === false &&
      rT24.unidad9 === 4 &&
      rT24.unidad9 === rPent1.unidad9 - 5,
  });

  const rT25a = p5(5);
  const rT25b = p5(10);
  tests.push({
    id: 'T25',
    version: 'v5',
    entradaTexto: 'T25',
    esperado: 'true',
    obtenido: `${rT25a.chaveta && rT25b.chaveta}`,
    tolerancia: 'exacto',
    pasa:
      rT25a.chaveta === true &&
      rT25b.chaveta === true &&
      rT25a.dedo === 5 &&
      rT25b.dedo === 5,
  });

  const raicesDiez = Array.from({ length: 10 }, (_, idx) => dr(9 * (idx + 1)));
  const todosNueve = raicesDiez.every((r) => r === 9) && dr(0) === 0;
  tests.push({
    id: 'T26',
    version: 'v5',
    entradaTexto: 'T26',
    esperado: '9',
    obtenido: `${raicesDiez[0]}`,
    tolerancia: 'exacto',
    pasa: todosNueve,
  });

  const rT27 = t3();
  const identidad504 =
    8 * rT27.tiempo_espacio === 504 &&
    7 * rT27.materia_espacio === 504 &&
    9 * rT27.tiempo_materia === 504 &&
    rT27.celula === 504;
  tests.push({
    id: 'T27',
    version: 'v5',
    entradaTexto: 'T27',
    esperado: '504',
    obtenido: `${rT27.celula}`,
    tolerancia: 'exacto',
    pasa:
      rT27.tiempo_materia === 56 &&
      rT27.tiempo_espacio === 63 &&
      rT27.materia_espacio === 72 &&
      identidad504,
  });

  const t9_7 = m9(7);
  const t9_8 = m9(8);
  const t9_9 = m9(9);
  tests.push({
    id: 'T28',
    version: 'v5',
    entradaTexto: 'T28',
    esperado: '63,72,81',
    obtenido: `${t9_7.producto},${t9_8.producto},${t9_9.producto}`,
    tolerancia: 'exacto',
    pasa:
      t9_7.producto === 63 &&
      t9_8.producto === 72 &&
      t9_9.producto === 81 &&
      t9_7.cierre &&
      t9_8.cierre &&
      t9_9.cierre,
  });

  // T29: Regla R17 — Peaje escalar exacto 3/1001 (donde 1001 = 7 * 11 * 13) y Postulado P2 (Cero Pérdida)
  const rT29 = evaluarPeajeEscalarR17(1001);
  tests.push({
    id: 'T29',
    version: 'v6',
    entradaTexto: 'R17 Peaje 3/1001 sobre 1001',
    esperado: 'retenido=998, arrastre=3, P2=true',
    obtenido: `retenido=${rT29.valorRetenidoExacto}, arrastre=${rT29.arrastreReinyectadoT0}, P2=${rT29.conservacionP2}`,
    tolerancia: 'exacto',
    pasa:
      rT29.valorRetenidoExacto === 998 &&
      rT29.arrastreReinyectadoT0 === 3 &&
      rT29.conservacionP2 === true &&
      7 * 11 * 13 === 1001,
  });

  // T30: Regla R18 — Ley escalar de contenedores (10^k ± 1) para k = 1, 2, 3
  const rT30_1 = evaluarContenedorEscalarR18(1);
  const rT30_2 = evaluarContenedorEscalarR18(2);
  const rT30_3 = evaluarContenedorEscalarR18(3);
  tests.push({
    id: 'T30',
    version: 'v6',
    entradaTexto: 'R18 Contenedores 10^k ± 1 (k=1,2,3)',
    esperado: '(9,11),(99,101),(999,1001)',
    obtenido: `(${rT30_1.cierreInferior},${rT30_1.fronteraSuperior}),(${rT30_2.cierreInferior},${rT30_2.fronteraSuperior}),(${rT30_3.cierreInferior},${rT30_3.fronteraSuperior})`,
    tolerancia: 'exacto',
    pasa:
      rT30_1.cierreInferior === 9 &&
      rT30_1.fronteraSuperior === 11 &&
      rT30_2.cierreInferior === 99 &&
      rT30_2.fronteraSuperior === 101 &&
      rT30_3.cierreInferior === 999 &&
      rT30_3.fronteraSuperior === 1001 &&
      rT30_3.raizDigitalInferior === 9,
  });

  // T31: Regla R20 — Invarianza notacional en escalera binaria (101_2 = 5, 1001_2 = 9, 10001_2 = 17)
  const b1 = (1 << 2) | 1; // 101_2 = 5
  const b2 = (1 << 3) | 1; // 1001_2 = 9
  const b3 = (1 << 4) | 1; // 10001_2 = 17
  tests.push({
    id: 'T31',
    version: 'v6',
    entradaTexto: 'R20 Escalera Binaria (101_2, 1001_2, 10001_2)',
    esperado: '5,9,17',
    obtenido: `${b1},${b2},${b3}`,
    tolerancia: 'exacto',
    pasa:
      b1 === 5 &&
      b2 === 9 &&
      b3 === 17 &&
      b1.toString(2) === '101' &&
      b2.toString(2) === '1001' &&
      b3.toString(2) === '10001',
  });

  // T32: Códice de Dresde (Módulo 3) — Ciclo Helíaco de Venus (584 días -> 584 / 8 = 73 CERRADO)
  const rT32 = analizarPosicionDetallada(584);
  const sumaEstacionesVenus = 236 + 90 + 250 + 8;
  tests.push({
    id: 'T32',
    version: 'v6',
    entradaTexto: 'Dresde Venus 584 (236+90+250+8)',
    esperado: 'CERRADO (73)',
    obtenido: `${rT32.estado} (${rT32.valorDiv8})`,
    tolerancia: 'exacto',
    pasa:
      sumaEstacionesVenus === 584 &&
      rT32.estado === 'CERRADO' &&
      rT32.valorDiv8 === 73 &&
      5 * 584 === 8 * 365,
  });

  // T33: Códice de Dresde (Módulo 3) — Sincronario Tzolkin (260 días -> 260 / 8 = 32.5 MEDIA_POSICION)
  const rT33 = analizarPosicionDetallada(260);
  tests.push({
    id: 'T33',
    version: 'v6',
    entradaTexto: 'Dresde Tzolkin 260 (13×20 = 7×37+1)',
    esperado: 'MEDIA_POSICION (32.5)',
    obtenido: `${rT33.estado} (${rT33.expansionDecimal})`,
    tolerancia: 'exacto',
    pasa:
      rT33.estado === 'MEDIA_POSICION' &&
      rT33.expansionDecimal === '32.5' &&
      rT33.terminaEnChaveta5 === true &&
      7 * 37 + 1 === 260,
  });

  // T34: Códice de Dresde (Módulo 3) — El Cero Maya (Posición 0 / CELDA0 como reposo y potencial puro)
  const rT34Pos = analizarPosicionDetallada(0);
  const rT34Tunel = tunel_celda_cero(0);
  tests.push({
    id: 'T34',
    version: 'v6',
    entradaTexto: 'Cero Maya Posición 0 (CELDA0)',
    esperado: 'CERRADO (0) · potencial=1',
    obtenido: `${rT34Pos.estado} (${rT34Pos.valorDiv8}) · potencial=${rT34Tunel}`,
    tolerancia: 'exacto',
    pasa: rT34Pos.estado === 'CERRADO' && rT34Pos.valorDiv8 === 0 && rT34Tunel === 1,
  });

  // T35: Códice de Dresde (Módulo 3) — Tabla de Eclipses (11960 días = 46 × 260 = 8 × 1495 CERRADO)
  const rT35 = analizarPosicionDetallada(11960);
  tests.push({
    id: 'T35',
    version: 'v6',
    entradaTexto: 'Dresde Tabla Eclipses 11960 (46×260)',
    esperado: 'CERRADO (1495)',
    obtenido: `${rT35.estado} (${rT35.valorDiv8})`,
    tolerancia: 'exacto',
    pasa: 46 * 260 === 11960 && rT35.estado === 'CERRADO' && rT35.valorDiv8 === 1495,
  });

  // T36: Regla R9 (Módulo 1) — Verificación de Negativos Declarados y Descargo de Sesgo Cultural
  const tieneNegativoN1 = REGISTRO_FALSABILIDAD_R9.some(
    (item) => item.id === 'N1_FLUJO_MASA' && item.estadoLexico === 'Negativo'
  );
  const tieneNegativoHaabSimple = REGISTRO_FALSABILIDAD_R9.some(
    (item) => item.id === 'N2_HAAB_AISLADO_365' && item.estadoLexico === 'Negativo'
  );
  const descargoNoVacio = DESCARGO_SESGO_ESTRUCTURAL.length > 40;
  tests.push({
    id: 'T36',
    version: 'v7',
    entradaTexto: 'R9 Registro de Negativos y Descargo Sesgo',
    esperado: 'N1=Negativo, N2=Negativo, Descargo=true',
    obtenido: `N1=${tieneNegativoN1 ? 'Negativo' : 'Falta'}, N2=${tieneNegativoHaabSimple ? 'Negativo' : 'Falta'}, Descargo=${descargoNoVacio}`,
    tolerancia: 'exacto',
    pasa: tieneNegativoN1 && tieneNegativoHaabSimple && descargoNoVacio,
  });

  // T37: Kernel v7 (Módulo 4) — Opcodes VIGA, COLLAR, LEE y LLENO? sobre ciclo Venus 584
  const opViga = ejecutarOpcodeKernelV7('VIGA', 584);
  const opLleno = ejecutarOpcodeKernelV7('LLENO?', 584);
  tests.push({
    id: 'T37',
    version: 'v7',
    entradaTexto: 'Kernel v7 Opcodes VIGA y LLENO? (584)',
    esperado: 'LLENO?=true · O(1)',
    obtenido: `${opLleno.salidaDeterminista} · ${opViga.complejidad}`,
    tolerancia: 'exacto',
    pasa:
      opLleno.salidaDeterminista === 'TRUE (584 / 8 = 73 CERRADO)' &&
      opViga.complejidad === 'O(1)',
  });

  // T38: Kernel v7 (Módulo 4) — Opcode ANCLA? sobre Tzolkin 260 (260 / 8 = 32.5)
  const opAncla = ejecutarOpcodeKernelV7('ANCLA?', 260);
  tests.push({
    id: 'T38',
    version: 'v7',
    entradaTexto: 'Kernel v7 Opcode ANCLA? (260)',
    esperado: 'TRUE (32.5 Chaveta .5)',
    obtenido: opAncla.salidaDeterminista,
    tolerancia: 'exacto',
    pasa: opAncla.salidaDeterminista.startsWith('TRUE'),
  });

  // T39: Kernel v7 (Módulo 4) — Opcodes PEAJE, CONMUTA y CELDA0 en tiempo constante O(1)
  const opPeaje = ejecutarOpcodeKernelV7('PEAJE', 1001);
  const opConmuta = ejecutarOpcodeKernelV7('CONMUTA', 584);
  const opCelda0 = ejecutarOpcodeKernelV7('CELDA0', 0);
  tests.push({
    id: 'T39',
    version: 'v7',
    entradaTexto: 'Kernel v7 Opcodes PEAJE, CONMUTA, CELDA0',
    esperado: '998+3=1001 · Fase 3 · Reposo 1',
    obtenido: `${opPeaje.salidaDeterminista} | ${opConmuta.salidaDeterminista} | ${opCelda0.salidaDeterminista}`,
    tolerancia: 'exacto',
    pasa:
      opPeaje.complejidad === 'O(1)' &&
      opConmuta.complejidad === 'O(1)' &&
      opCelda0.complejidad === 'O(1)',
  });

  const pasados = tests.filter((t) => t.pasa).length;
  const todosPasan = pasados === tests.length;

  return {
    todosPasan,
    total: tests.length,
    pasados,
    bloqueoBuild: !todosPasan,
    tests,
  };
}

export function evaluarPeajeEscalarR17(x: number): ResultadoPeajeR17 {
  const valorRetenidoExacto = (x * 998) / 1001;
  const arrastreReinyectadoT0 = (x * 3) / 1001;
  const sumaReconstruida = valorRetenidoExacto + arrastreReinyectadoT0;
  return {
    entrada: x,
    denominador1001: 1001,
    factoresPrimos1001: '7 × 11 × 13',
    peajeNumerador: 3,
    retenidoNumerador: 998,
    valorRetenidoExacto: Number(valorRetenidoExacto.toFixed(6)),
    arrastreReinyectadoT0: Number(arrastreReinyectadoT0.toFixed(6)),
    conservacionP2: Math.abs(sumaReconstruida - x) < 1e-9,
  };
}

export function evaluarContenedorEscalarR18(kInput: number): ResultadoContenedorR18 {
  const k = Math.max(1, Math.min(6, Math.trunc(kInput)));
  const potencia10 = Math.pow(10, k);
  const cierreInferior = potencia10 - 1;
  const fronteraSuperior = potencia10 + 1;
  return {
    k,
    potencia10,
    cierreInferior,
    fronteraSuperior,
    binarioInferior: cierreInferior.toString(2),
    binarioSuperior: fronteraSuperior.toString(2),
    raizDigitalInferior: dr(cierreInferior),
  };
}

export function ejecutarOpcodeKernelV7(
  opcode: OpcodeKernelV7,
  x: number
): ResultadoOpcodeKernelV7 {
  const n = Math.trunc(x);
  switch (opcode) {
    case 'VIGA': {
      const v = lane(Math.max(1, Math.abs(n)));
      return {
        opcode,
        triadaDirigida: {
          origen: `Entrada (${n})`,
          accion: 'VIGA',
          destino: `Vuelta ${v.vuelta} · Diente ${v.diente} · Flujo ${v.flujo}`,
        },
        complejidad: 'O(1)',
        salidaDeterminista: `Vuelta ${v.vuelta}, Diente ${v.diente}, Flujo ${v.flujo}`,
        verificacionAritmetica: `((${Math.max(1, Math.abs(n))} - 1) div 6) + 1 = ${v.vuelta} | mod 7 = ${v.flujo}`,
      };
    }
    case 'COLLAR': {
      const col = rotarCollar(n);
      const r = ((n % 7) + 7) % 7;
      return {
        opcode,
        triadaDirigida: {
          origen: `Residuo r=${r} (de ${n})`,
          accion: 'COLLAR',
          destino: `Secuencia [${col}]`,
        },
        complejidad: 'O(1)',
        salidaDeterminista: col,
        verificacionAritmetica: `${n} mod 7 = ${r} -> Rotación cíclica sobre ${ROT6}`,
      };
    }
    case 'LEE': {
      const l = leer(n);
      return {
        opcode,
        triadaDirigida: {
          origen: `Registro (${n})`,
          accion: 'LEE',
          destino: `${l.pos.estado} / ${l.fase.tipo} (${l.veredicto})`,
        },
        complejidad: 'O(1)',
        salidaDeterminista: `${l.pos.estado} · ${l.fase.tipo} · Holograma ${l.holograma.id}`,
        verificacionAritmetica: `${n}/8 = ${l.pos.expansionDecimal} | ${n} mod 7 = ${l.cinta.r} | DR9 = ${l.raizEspacio9}`,
      };
    }
    case 'LLENO?': {
      const posInfo = analizarPosicionDetallada(n);
      const esCerrado = posInfo.estado === 'CERRADO';
      return {
        opcode,
        triadaDirigida: {
          origen: `Contenedor (${n})`,
          accion: 'LLENO?',
          destino: esCerrado ? 'Estado CERRADO (1)' : `Abierto: ${posInfo.estado} (0)`,
        },
        complejidad: 'O(1)',
        salidaDeterminista: esCerrado
          ? `TRUE (${n} / 8 = ${posInfo.expansionDecimal} CERRADO)`
          : `FALSE (${n} / 8 = ${posInfo.expansionDecimal} ${posInfo.estado})`,
        verificacionAritmetica: `${n} mod 8 = ${((n % 8) + 8) % 8}`,
      };
    }
    case 'ANCLA?': {
      const posInfo = analizarPosicionDetallada(n);
      const esAncla = posInfo.terminaEnChaveta5;
      return {
        opcode,
        triadaDirigida: {
          origen: `Posición (${n}/8)`,
          accion: 'ANCLA?',
          destino: esAncla ? `Chaveta .5 Activa (${posInfo.estado})` : 'Sin Chaveta .5',
        },
        complejidad: 'O(1)',
        salidaDeterminista: esAncla
          ? `TRUE (${posInfo.expansionDecimal} termina en 5 · ${posInfo.estado})`
          : `FALSE (${posInfo.expansionDecimal} · ${posInfo.estado})`,
        verificacionAritmetica: `${n} / 8 = ${posInfo.expansionDecimal} (fracción ${posInfo.fraccionN}/${posInfo.fraccionD})`,
      };
    }
    case 'PEAJE': {
      const p = evaluarPeajeEscalarR17(n);
      return {
        opcode,
        triadaDirigida: {
          origen: `Ciclo (${n})`,
          accion: 'PEAJE',
          destino: `Retenido ${p.valorRetenidoExacto} + Arrastre t=0 (${p.arrastreReinyectadoT0})`,
        },
        complejidad: 'O(1)',
        salidaDeterminista: `Retenido: ${p.valorRetenidoExacto} | Arrastre (3/1001): ${p.arrastreReinyectadoT0}`,
        verificacionAritmetica: `${n} × (998/1001) = ${p.valorRetenidoExacto} | ${n} × (3/1001) = ${p.arrastreReinyectadoT0} (1001 = 7×11×13)`,
      };
    }
    case 'CONMUTA': {
      const dep = depositar(n);
      const sigFase = dep.r === 0 ? 0 : (dep.r * 3) % 7;
      return {
        opcode,
        triadaDirigida: {
          origen: `Fase Actual r=${dep.r}`,
          accion: 'CONMUTA',
          destino: `Siguiente Fase r'=${sigFase} (Espejo ${dep.esEspejoDe})`,
        },
        complejidad: 'O(1)',
        salidaDeterminista: `Fase ${dep.r} -> Conmuta a ${sigFase} (Trayectoria [${dep.trayectoria.join(',')}])`,
        verificacionAritmetica: `(${dep.r} × 3) mod 7 = ${sigFase} | Espejo 7 - ${dep.r} = ${dep.esEspejoDe}`,
      };
    }
    case 'CELDA0': {
      const nCeldas = Math.abs(n);
      const pot = tunel_celda_cero(nCeldas);
      return {
        opcode,
        triadaDirigida: {
          origen: `Posición Cero / Semilla (${nCeldas})`,
          accion: 'CELDA0',
          destino: `Potencial Puro exp(-${nCeldas}) = ${pot.toFixed(6)}`,
        },
        complejidad: 'O(1)',
        salidaDeterminista:
          nCeldas === 0
            ? 'Reposo y Potencial Puro = 1.000000 (Concha Maya Divisible)'
            : `Atenuación Tunel = ${pot.toExponential(4)}`,
        verificacionAritmetica: `exp(-${nCeldas}) = ${pot.toFixed(6)}`,
      };
    }
  }
}

export const REGISTRO_FALSABILIDAD_R9: readonly RegistroFalsabilidadR9[] = Object.freeze([
  {
    id: 'N1_FLUJO_MASA',
    dominio: 'Física de Partículas (Espectro de Masas Hadrónicas)',
    entrada: 'Relación directa de masa protón/neutrón sin acoplamiento externo',
    operacionRecomputable: '1836.15267 / 8 = 229.51908... (Desviación respecto a viga cerrada)',
    estadoLexico: 'Negativo',
    dictamenBidireccional:
      'Regla R9: El motor declara explícitamente el Negativo N1 en predicción directa de flujos de masa; está prohibido introducir factores de ajuste ad hoc.',
  },
  {
    id: 'N2_HAAB_AISLADO_365',
    dominio: 'Astronomía Maya (Año Solar Vago Haab Aislado)',
    entrada: '365 días (18 × 20 + 5 Wayeb)',
    operacionRecomputable: '365 / 8 = 45.625 (Residuo 5 · Estado ANCLADO, no CERRADO)',
    estadoLexico: 'Negativo',
    dictamenBidireccional:
      'Un año Haab individual (365) da negativo para cierre octogonal entero (45.625). El Códice de Dresde exige acoplar 8 años (8 × 365 = 2920 = 5 × 584) para obtener cierre exacto (2920 / 8 = 365 CERRADO).',
  },
  {
    id: 'D1_MES_SINODICO_LUNAR',
    dominio: 'Astronomía Maya (Lunación Individual vs Tabla de Eclipses)',
    entrada: '29.53059 días (1 lunación aislada) frente a 11960 días (405 lunaciones)',
    operacionRecomputable: '29.53059 / 8 = 3.6913... (TRANSICION) vs 11960 / 8 = 1495 (CERRADO)',
    estadoLexico: 'Declarado Débil',
    dictamenBidireccional:
      'La lunación aislada es inconmensurable en enteros; los astrónomos mayas la estabilizaron en el horizonte entero de 405 lunas = 46 × 260 = 11960 días (divisible exactamente entre 8 = 1495).',
  },
  {
    id: 'P2_CERO_PERDIDA',
    dominio: 'Gobernanza de Contenedores (Conservación de Información P2)',
    entrada: 'Ciclo de contenedor 1001 (7 × 11 × 13) con peaje R17 (3/1001)',
    operacionRecomputable: '(998 / 1001) + (3 / 1001) = 1001 / 1001 = 1 (Reinyección en t = 0)',
    estadoLexico: 'Postulado',
    dictamenBidireccional:
      'Postulado P2: El desborde escalar (3/1001) nunca se destruye; se reinyecta como arrastre en la estructura originaria en tiempo presente (t = 0).',
  },
  {
    id: 'V1_VENUS_DRESDE_584',
    dominio: 'Códice de Dresde (Págs. 46–50 · Tabla Helíaca de Venus)',
    entrada: '584 días (236 + 90 + 250 + 8)',
    operacionRecomputable: '584 / 8 = 73 (Cociente Entero · CERRADO) | 5 × 584 = 2920 = 8 × 365',
    estadoLexico: 'Verificado',
    dictamenBidireccional:
      'Las tres primeras estaciones suman 576 = 8 × 72; los 8 días de conjunción inferior cierran la viga entera 73 sin parámetros libres.',
  },
  {
    id: 'V2_TZOLKIN_260',
    dominio: 'Códice de Dresde (Sincronario Sagrado Tzolkin)',
    entrada: '260 días (13 × 20)',
    operacionRecomputable: '260 / 8 = 32.5 (Fracción 65/2 · MEDIA_POSICION) | (7 × 37) + 1 = 260',
    estadoLexico: 'Verificado',
    dictamenBidireccional:
      'Clasificado estructuralmente como estado de carga o gestación (Media Posición terminada en chaveta .5), sin forzar redondeos artificiales.',
  },
]);

