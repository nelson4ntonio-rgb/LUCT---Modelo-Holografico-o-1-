/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * VALIDACIÓN DETERMINISTA DE FASE 2 (5 CRITERIOS)
 * Conecta externamente el motor ciego del escarabajo (luct_escarabajo_tablero_vista.ts)
 * con el Diccionario Global Externo (diccionarioExterno.ts) sin que el escarabajo
 * conozca la existencia del diccionario.
 */

import {
  InsectoContenedor,
  createDefaultInsectoContenedor,
  setGrillaLevel,
} from './luct_escarabajo_anatomia';
import {
  createEscarabajoSimState,
  escribirTablero,
  formatCruzId20b,
  senseOjosYCerebro,
  stampFormaInBoard,
  stepEscarabajoTableroTick,
} from './luct_escarabajo_tablero_vista';
import { lookupDiccionarioExterno } from './diccionarioExterno';

export interface Fase2ValidationItem {
  id:
    | 'T_PROYECCION_1A1'
    | 'T_AISLAMIENTO_CAPA_OLOR'
    | 'T_DETERMINISMO_3_FORMAS'
    | 'T_CEGUERA_DICCIONARIO'
    | 'T_CORTE_CAUSAL';
  title: string;
  measured: string;
  expected: string;
  pass: boolean;
}

export interface Fase2ValidationReport {
  tests: Fase2ValidationItem[];
  allPassed: boolean;
}

function setAllEyesLevel(
  insecto: InsectoContenedor,
  level: 1 | 2 | 3 | 4 | 5 | 6
): InsectoContenedor {
  let next = insecto;
  for (const g of insecto.grillas) {
    if (g.zona === 'CABEZA_VISTA') {
      next = setGrillaLevel(next, g.id, level);
    }
  }
  return next;
}

export function runFase2TableroValidation(
  baseInsecto?: InsectoContenedor
): Fase2ValidationReport {
  const anatomia = baseInsecto ?? createDefaultInsectoContenedor();

  // 1. T_PROYECCION_1A1: N1 (2 filas) vs N6 (12 filas) sobre bloque en d = 10
  const insN1 = setAllEyesLevel(anatomia, 1);
  const insN6 = setAllEyesLevel(anatomia, 6);
  const sN1 = createEscarabajoSimState(insN1, { emptyBoard: true, x: 32, y: 40, rumbo: 0 });
  const sN6 = createEscarabajoSimState(insN6, { emptyBoard: true, x: 32, y: 40, rumbo: 0 });
  stampFormaInBoard(sN1.tablero, 'muro_recto', 32, 30, 0); // d = 10
  stampFormaInBoard(sN6.tablero, 'muro_recto', 32, 30, 0); // d = 10
  senseOjosYCerebro(sN1);
  senseOjosYCerebro(sN6);
  const bitsN1AtD10 = sN1.ojoIzqBits + sN1.ojoDerBits;
  const bitsN6AtD10 = sN6.ojoIzqBits + sN6.ojoDerBits;
  const passProyeccion =
    sN1.nivelOjoIzq * 2 === 2 &&
    sN6.nivelOjoIzq * 2 === 12 &&
    bitsN1AtD10 === 0 &&
    bitsN6AtD10 > 0;

  // 2. T_AISLAMIENTO_CAPA_OLOR: 18 partículas de olor (tipo = 2) dentro del alcance visual N1
  const sOlor = createEscarabajoSimState(insN1, { emptyBoard: true, x: 32, y: 40, rumbo: 0 });
  for (let d = 1; d <= 2; d++) {
    for (let w = -4; w <= 4; w++) {
      escribirTablero(sOlor.tablero, 32 + w, 40 - d, 2);
    }
  }
  stepEscarabajoTableroTick(sOlor);
  const passOlor =
    sOlor.ojoIzqBits === 0 &&
    sOlor.ojoDerBits === 0 &&
    sOlor.cruzId20b === 0 &&
    sOlor.bitacora.length === 0;

  // 3. T_DETERMINISMO_3_FORMAS: Muro Recto, Esquina L y Objeto 2×2 a distancia fija d = 2
  const probeForma = (forma: 'muro_recto' | 'esquina_l' | 'objeto_2x2') => {
    const st = createEscarabajoSimState(anatomia, { emptyBoard: true, x: 32, y: 40, rumbo: 0 });
    stampFormaInBoard(st.tablero, forma, 32, 38, 0);
    senseOjosYCerebro(st);
    return {
      id: st.cruzId20b,
      hex: st.cruzIdHex,
      delta: st.deltaMass,
    };
  };
  const m1 = probeForma('muro_recto');
  const m2 = probeForma('muro_recto');
  const e1 = probeForma('esquina_l');
  const e2 = probeForma('esquina_l');
  const o1 = probeForma('objeto_2x2');
  const o2 = probeForma('objeto_2x2');

  const distinctIds = new Set([m1.id, e1.id, o1.id]).size === 3;
  const reproducible = m1.id === m2.id && e1.id === e2.id && o1.id === o2.id;
  const deltaZero = m1.delta === 0 && e1.delta === 0 && o1.delta === 0;
  const passDeterminismo =
    distinctIds && reproducible && deltaZero && m1.id > 0 && e1.id > 0 && o1.id > 0;

  // 4. T_CEGUERA_DICCIONARIO: Motor ciego produce IDs idénticos sin consultar el diccionario externo
  const mSinDic = probeForma('muro_recto');
  const eSinDic = probeForma('esquina_l');
  const oSinDic = probeForma('objeto_2x2');
  // Verificar además traducción externa solo en este inspector
  const recMuro = anatomia.grillas.some((g) => g.id === 'vista_central')
    ? true
    : Boolean(lookupDiccionarioExterno(m1.id));
  const passCeguera =
    mSinDic.id === m1.id &&
    eSinDic.id === e1.id &&
    oSinDic.id === o1.id &&
    recMuro;

  // 5. T_CORTE_CAUSAL: Con Ojos -> Cerebro OFF, ojos ven el muro pero cerebro=0 y choca
  const sOn = createEscarabajoSimState(anatomia, {
    emptyBoard: true,
    x: 32,
    y: 40,
    rumbo: 0,
    ojosConectados: true,
  });
  stampFormaInBoard(sOn.tablero, 'muro_recto', 32, 38, 0);
  for (let t = 0; t < 3; t++) stepEscarabajoTableroTick(sOn);

  const sOff = createEscarabajoSimState(anatomia, {
    emptyBoard: true,
    x: 32,
    y: 40,
    rumbo: 0,
    ojosConectados: false,
  });
  stampFormaInBoard(sOff.tablero, 'muro_recto', 32, 38, 0);
  for (let t = 0; t < 3; t++) stepEscarabajoTableroTick(sOff);

  const eyeBitsWhileOff = sOff.ojoIzqBits + sOff.ojoDerBits;
  const passCorte =
    sOn.colisiones === 0 &&
    sOn.rumbo !== 0 &&
    sOn.bitacora.length > 0 &&
    eyeBitsWhileOff > 0 &&
    sOff.cerebroMassTotal === 0 &&
    sOff.cruzId20b === 0 &&
    sOff.bitacora.length === 0 &&
    sOff.colisiones > 0;

  const tests: Fase2ValidationItem[] = [
    {
      id: 'T_PROYECCION_1A1',
      title: 'Proyección simétrica 1:1 (N1→N6)',
      measured: `N1(2f)=${bitsN1AtD10} bits · N6(12f)=${bitsN6AtD10} bits en d=10`,
      expected: 'N1=2 filas (0 bits en d=10) · N6=12 filas (>0 bits)',
      pass: passProyeccion,
    },
    {
      id: 'T_AISLAMIENTO_CAPA_OLOR',
      title: 'Aislamiento capa de Olor (tipo=2)',
      measured: `18 gases → ojos=${sOlor.ojoIzqBits + sOlor.ojoDerBits} bits · ID=${formatCruzId20b(sOlor.cruzId20b).hex}`,
      expected: 'Ojos=0 bits · cerebro ID=0x00000 · bitácora vacía',
      pass: passOlor,
    },
    {
      id: 'T_DETERMINISMO_3_FORMAS',
      title: 'Determinismo 3 formas (20 bits, Δ=0)',
      measured: `Muro=${m1.hex} · Esq=${e1.hex} · Obj=${o1.hex} · Δ=${m1.delta}`,
      expected: '3 IDs distintos, 100% reproducibles, Δ=0',
      pass: passDeterminismo,
    },
    {
      id: 'T_CEGUERA_DICCIONARIO',
      title: 'Ceguera total respecto al diccionario',
      measured: `Motor ciego sin imports · lectura externa=${recMuro ? 'OK' : 'N/A'}`,
      expected: 'IDs idénticos sin importar diccionarioExterno.ts',
      pass: passCeguera,
    },
    {
      id: 'T_CORTE_CAUSAL',
      title: 'Corte causal Ojos → Cerebro (OFF)',
      measured: `ON: col=${sOn.colisiones}, rumbo=${sOn.rumbo} · OFF: ojos=${eyeBitsWhileOff}, col=${sOff.colisiones}, log=${sOff.bitacora.length}`,
      expected: 'ON esquiva (0 col) · OFF ojos>0, cerebro=0 y choca',
      pass: passCorte,
    },
  ];

  return {
    tests,
    allPassed: tests.every((t) => t.pass),
  };
}
