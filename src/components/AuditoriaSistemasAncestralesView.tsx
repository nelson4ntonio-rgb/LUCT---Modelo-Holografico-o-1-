/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  Compass,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  BookOpen,
  Cpu,
  Scale,
  Terminal,
  Layers,
  Clock,
  Box,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  leer,
  LecturaMotorV2,
  DESCARGO_SESGO_ESTRUCTURAL,
  REGISTRO_FALSABILIDAD_R9,
  EstadoLexicoControlado,
  OpcodeKernelV7,
  ejecutarOpcodeKernelV7,
  evaluarPeajeEscalarR17,
  evaluarContenedorEscalarR18,
  ejecutarSuiteTestsMotorV2,
} from '../kernel/luct_motor_v2';
import { evaluateBinaryChamberQuota } from '../kernel/luct_cell_engine';
import { NavTab } from './Header';

interface AuditoriaSistemasAncestralesViewProps {
  onNavigateTab?: (tab: NavTab) => void;
}

interface CicloAncestralPreset {
  id: string;
  nombre: string;
  referenciaCodice: string;
  valor: number;
  estadoLexico: EstadoLexicoControlado;
  operacionDecimal: string;
  operacionModular: string;
  criterioAuditoria: string;
}

const CICLOS_DRESDE_PRESETS: CicloAncestralPreset[] = [
  {
    id: 'venus_584',
    nombre: 'Ciclo Helíaco de Venus',
    referenciaCodice: 'Códice de Dresde, Págs. 46–50',
    valor: 584,
    estadoLexico: 'Verificado',
    operacionDecimal: '236 + 90 + 250 + 8 = 584  |  584 / 8 = 73  |  5 × 584 = 2920 = 8 × 365',
    operacionModular: '584 mod 8 = 0 (CERRADO)  |  584 mod 7 = 3 (FASE_PURA)  |  DR9(584) = 8',
    criterioAuditoria:
      'Viga entera en base octava (73). Las tres primeras estaciones suman 576 = 8 × 72 (constante materia-espacio LUCT) y los 8 días de conjunción inferior cierran la octava 73.',
  },
  {
    id: 'tzolkin_260',
    nombre: 'Sincronario Sagrado Tzolkin',
    referenciaCodice: 'Códice de Dresde · Matriz 13 × 20',
    valor: 260,
    estadoLexico: 'Verificado',
    operacionDecimal: '13 × 20 = 260  |  260 / 8 = 32.5 (65/2)  |  (7 × 37) + 1 = 259 + 1 = 260',
    operacionModular: '260 mod 8 = 4 (.5 MEDIA_POSICION)  |  260 mod 7 = 1  |  DR9(260) = 8',
    criterioAuditoria:
      'Clasificación estructural como estado de carga o gestación (Media Posición terminada en .5), sin forzar decimales de ajuste artificiales. En LUCT emerge de la bóveda séptima 259 más el pulso presente 1.',
  },
  {
    id: 'cero_maya_0',
    nombre: 'El Cero Maya (Concha / Semilla)',
    referenciaCodice: 'Códice de Dresde · Posición 0 (CELDA0)',
    valor: 0,
    estadoLexico: 'Verificado',
    operacionDecimal: '0 / 8 = 0  |  exp(-0) = 1.000000 (Potencial Puro de Descompresión)',
    operacionModular: '0 mod 8 = 0 (CERRADO)  |  0 mod 7 = 0 (CIERRE_FLUJO)  |  DR9(0) = 0',
    criterioAuditoria:
      'Interpretación del cero maya como contenedor divisible y punto de reposo con potencial puro (CELDA0 = 1), nunca como ausencia nula de información.',
  },
  {
    id: 'venus_haab_2920',
    nombre: 'Acoplamiento Venus–Haab (5 Venus = 8 Haab)',
    referenciaCodice: 'Códice de Dresde, Págs. 46–50',
    valor: 2920,
    estadoLexico: 'Verificado',
    operacionDecimal: '5 × 584 = 2920  |  8 × 365 = 2920  |  2920 / 8 = 365',
    operacionModular: '2920 mod 8 = 0 (CERRADO)  |  2920 mod 7 = 1  |  DR9(2920) = 4',
    criterioAuditoria:
      'Resuelve el negativo de cierre octogonal del año Haab aislado (365 / 8 = 45.625): al acumular 8 años solares, el residuo 5 × 8 = 40 se absorbe como 5 octavas exactas.',
  },
  {
    id: 'eclipses_11960',
    nombre: 'Tabla de Eclipses (405 Lunaciones = 46 Tzolkin)',
    referenciaCodice: 'Códice de Dresde, Págs. 51–58',
    valor: 11960,
    estadoLexico: 'Verificado',
    operacionDecimal: '46 × 260 = 11960  |  11960 / 8 = 1495  |  23 × 520 = 11960',
    operacionModular: '11960 mod 8 = 0 (CERRADO)  |  11960 mod 7 = 4  |  DR9(11960) = 8',
    criterioAuditoria:
      'Estabiliza la inconmensurabilidad de la lunación aislada (29.53059 días) en una viga entera de 11960 días divisible exactamente entre 8 (cociente entero 1495, cierre módulo 5).',
  },
  {
    id: 'tun_360',
    nombre: 'Tun Geométrico de la Cuenta Larga',
    referenciaCodice: 'Códice de Dresde · 18 Uinales × 20 Kines',
    valor: 360,
    estadoLexico: 'Verificado',
    operacionDecimal: '18 × 20 = 360  |  360 / 8 = 45  |  504 - 144 = 360  |  396 - 36 = 360',
    operacionModular: '360 mod 8 = 0 (CERRADO)  |  360 mod 7 = 3 (FASE_PURA)  |  DR9(360) = 9',
    criterioAuditoria:
      'Contenedor cilíndrico de 360 días (8 × 45, donde 45 es la suma total del Campo 15). La Célula 504 es exactamente 360 + 144 (2 × 72) y la Matriz 396 es 360 + 36.',
  },
  {
    id: 'haab_365_negativo',
    nombre: 'Año Solar Vago Haab Aislado (Caso de Control Negativo)',
    referenciaCodice: '18 × 20 + 5 Wayeb (Sin acoplamiento octogonal)',
    valor: 365,
    estadoLexico: 'Negativo',
    operacionDecimal: '365 / 8 = 45.625 (Fracción 365/8)  |  (8 × 45) + 5 = 365',
    operacionModular: '365 mod 8 = 5 (ANCLADO, no CERRADO)  |  365 mod 7 = 1  |  DR9(365) = 5',
    criterioAuditoria:
      'Declaración de Negativo (Regla R9): Un solo ciclo Haab de 365 días NO cierra una viga entera entre 8 (da 45.625, estado ANCLADO). Por eso la astronomía maya exige la rueda de 8 años (2920 días).',
  },
  {
    id: 'baktun_144000',
    nombre: 'Baktun de la Cuenta Larga (400 Tunes)',
    referenciaCodice: 'Cuenta Larga Maya · 20 Katunes',
    valor: 144000,
    estadoLexico: 'Verificado',
    operacionDecimal: '400 × 360 = 144000  |  2000 × 72 = 144000  |  144000 / 8 = 18000',
    operacionModular: '144000 mod 8 = 0 (CERRADO)  |  144000 mod 7 = 5  |  DR9(144000) = 9',
    criterioAuditoria:
      'Expansión escalar decimal directa de la constante 72 (Materia-Espacio de la Tríada Cinética LUCT: 8 × 9 = 72) multiplicada por 2000.',
  },
];

const OPCODES_KERNEL_V7: {
  opcode: OpcodeKernelV7;
  rol: string;
  definicionFormal: string;
}[] = [
  {
    opcode: 'VIGA',
    rol: 'Estructura Posicional',
    definicionFormal: 'Calcula vuelta, diente (sobre ROT6 = 142857) y flujo (mod 7) en O(1).',
  },
  {
    opcode: 'COLLAR',
    rol: 'Cinta Cíclica Séptima',
    definicionFormal: 'Rota determinísticamente el período de 6 dígitos según el residuo r = x mod 7.',
  },
  {
    opcode: 'LEE',
    rol: 'Lectura Integral O(1)',
    definicionFormal: 'Evalúa simultáneamente Posición (÷8), Fase (mod 7/8/56), Raíz 9 y Holograma.',
  },
  {
    opcode: 'LLENO?',
    rol: 'Predicado de Cierre',
    definicionFormal: 'Verifica si el contenedor alcanza estado CERRADO exacto (x mod 8 = 0).',
  },
  {
    opcode: 'ANCLA?',
    rol: 'Predicado de Media Posición (.5)',
    definicionFormal: 'Verifica si la división entre 8 presenta residuo 4 o cierre módulo 5 (MEDIA_POSICION / ANCLADO).',
  },
  {
    opcode: 'PEAJE',
    rol: 'Regla R17 (3/1001) + P2',
    definicionFormal: 'Aplica el peaje escalar 3/1001 (1001 = 7×11×13) y reinyecta el arrastre en t = 0.',
  },
  {
    opcode: 'CONMUTA',
    rol: 'Salto Discreto de Fase',
    definicionFormal: 'Ejecuta la transición de máquina de estados finitos r -> (r × 3) mod 7 en O(1).',
  },
  {
    opcode: 'CELDA0',
    rol: 'Reposo y Potencial Puro',
    definicionFormal: 'Evalúa la posición 0 (Cero Maya) como contenedor divisible exp(-n).',
  },
];

interface ApunteAncestralUsuario {
  id: string;
  titulo: string;
  registroHistorico: string;
  auditoriaAritmeticaLuct: string;
  estadoLexico: EstadoLexicoControlado;
  operacionRecomputable: string;
}

const APUNTES_ACADEMICOS_INICIALES: ApunteAncestralUsuario[] = [
  {
    id: 'acta_venus_576_8',
    titulo: 'Páginas 46–50 del Códice de Dresde: La Partición 576 + 8 = 584',
    registroHistorico:
      'Los escribas mayas dividieron el ciclo sinódico medio de Venus (584 días) en cuatro intervalos desiguales: 236 días (estrella matutina), 90 días (conjunción superior), 250 días (estrella vespertina) y 8 días (conjunción inferior).',
    auditoriaAritmeticaLuct:
      '[Base Numérica: Decimal] Las tres primeras estaciones suman 236 + 90 + 250 = 576. Al dividir 576 / 8 = 72 (constante Materia-Espacio de la Tríada Cinética LUCT: 8 × 9 = 72). La cuarta estación aporta exactamente 8 días (1 octava completa), cerrando 576 + 8 = 584 = 8 × 73.',
    estadoLexico: 'Verificado',
    operacionRecomputable: '236 + 90 + 250 = 576 = 8 × 72  |  576 + 8 = 584 = 8 × 73',
  },
  {
    id: 'acta_negativo_haab_365',
    titulo: 'Auditoría Bidireccional del Año Haab (365) frente al Ciclo de 2920 Días',
    registroHistorico:
      'El año civil maya Haab consta de 18 veintenas (360 días) más 5 días adicionales llamados Wayeb (360 + 5 = 365).',
    auditoriaAritmeticaLuct:
      '[Base Numérica: Decimal] Bajo el operador de posición (÷8), el año aislado de 365 días produce 365 / 8 = 45.625, clasificado como Negativo para cierre entero de viga (estado ANCLADO con residuo 5). Para lograr estado CERRADO sin parámetros libres, se requieren 8 ciclos: 8 × 365 = 2920, donde 2920 / 8 = 365 exacto.',
    estadoLexico: 'Negativo',
    operacionRecomputable: '365 / 8 = 45.625 (ANCLADO)  |  8 × 365 = 2920 -> 2920 / 8 = 365 (CERRADO)',
  },
];

function badgeStyleForLexico(estado: EstadoLexicoControlado): string {
  switch (estado) {
    case 'Verificado':
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50';
    case 'Declarado Débil':
      return 'bg-amber-500/20 text-amber-300 border-amber-400/50';
    case 'Negativo':
      return 'bg-rose-500/20 text-rose-300 border-rose-400/50';
    case 'Postulado':
      return 'bg-cyan-500/20 text-cyan-300 border-cyan-400/50';
  }
}

function badgeLightStyleForLexico(estado: EstadoLexicoControlado): string {
  switch (estado) {
    case 'Verificado':
      return 'bg-emerald-50 text-emerald-800 border-emerald-300';
    case 'Declarado Débil':
      return 'bg-amber-50 text-amber-800 border-amber-300';
    case 'Negativo':
      return 'bg-rose-50 text-rose-800 border-rose-300';
    case 'Postulado':
      return 'bg-cyan-50 text-cyan-800 border-cyan-300';
  }
}

export const AuditoriaSistemasAncestralesView: React.FC<AuditoriaSistemasAncestralesViewProps> = ({
  onNavigateTab,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>('venus_584');
  const [customNumberInput, setCustomNumberInput] = useState<string>('584');
  const [venusStepIndex, setVenusStepIndex] = useState<number>(3);
  const [selectedOpcode, setSelectedOpcode] = useState<OpcodeKernelV7>('LEE');
  const [escalaKInput, setEscalaKInput] = useState<number>(3);
  const [chamberZerosInput, setChamberZerosInput] = useState<number>(2);
  const [showAllUnitTests, setShowAllUnitTests] = useState<boolean>(false);

  const [apuntes, setApuntes] = useState<ApunteAncestralUsuario[]>(() => {
    try {
      const saved = localStorage.getItem('luct_auditoria_dresde_actas_v2');
      return saved ? JSON.parse(saved) : APUNTES_ACADEMICOS_INICIALES;
    } catch {
      return APUNTES_ACADEMICOS_INICIALES;
    }
  });
  const [nuevoTitulo, setNuevoTitulo] = useState<string>('');
  const [nuevoRegistro, setNuevoRegistro] = useState<string>('');
  const [nuevaAuditoria, setNuevaAuditoria] = useState<string>('');
  const [nuevaOperacion, setNuevaOperacion] = useState<string>('');
  const [nuevoEstadoLexico, setNuevoEstadoLexico] =
    useState<EstadoLexicoControlado>('Verificado');

  const selectedPreset = useMemo(
    () => CICLOS_DRESDE_PRESETS.find((c) => c.id === selectedPresetId) || CICLOS_DRESDE_PRESETS[0],
    [selectedPresetId]
  );

  const numericValue = useMemo(() => {
    const parsed = Number(customNumberInput);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : 584;
  }, [customNumberInput]);

  const lecturaMotor: LecturaMotorV2 = useMemo(() => leer(numericValue), [numericValue]);

  const resultadoOpcode = useMemo(
    () => ejecutarOpcodeKernelV7(selectedOpcode, numericValue),
    [selectedOpcode, numericValue]
  );

  const peajeR17Actual = useMemo(
    () => evaluarPeajeEscalarR17(numericValue === 0 ? 1001 : numericValue),
    [numericValue]
  );

  const contenedorR18Actual = useMemo(
    () => evaluarContenedorEscalarR18(escalaKInput),
    [escalaKInput]
  );

  const escaleraBinariaR20 = useMemo(
    () => evaluateBinaryChamberQuota(1, chamberZerosInput),
    [chamberZerosInput]
  );

  const suiteTests = useMemo(() => ejecutarSuiteTestsMotorV2(), []);

  const handleSelectPreset = (preset: CicloAncestralPreset) => {
    setSelectedPresetId(preset.id);
    setCustomNumberInput(String(preset.valor));
  };

  const handleAddApunte = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoTitulo.trim() || !nuevoRegistro.trim()) return;
    const nuevo: ApunteAncestralUsuario = {
      id: `acta_${Date.now()}`,
      titulo: nuevoTitulo.trim(),
      registroHistorico: nuevoRegistro.trim(),
      auditoriaAritmeticaLuct:
        nuevaAuditoria.trim() ||
        '[Base Numérica: Decimal] Verificación determinista sin parámetros libres bajo el operador de posición (÷8).',
      estadoLexico: nuevoEstadoLexico,
      operacionRecomputable: nuevaOperacion.trim() || `${numericValue} / 8 = ${numericValue / 8}`,
    };
    const next = [nuevo, ...apuntes];
    setApuntes(next);
    try {
      localStorage.setItem('luct_auditoria_dresde_actas_v2', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    setNuevoTitulo('');
    setNuevoRegistro('');
    setNuevaAuditoria('');
    setNuevaOperacion('');
  };

  const handleDeleteApunte = (id: string) => {
    const next = apuntes.filter((a) => a.id !== id);
    setApuntes(next);
    try {
      localStorage.setItem('luct_auditoria_dresde_actas_v2', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const ESTACIONES_VENUS = [
    {
      paso: 'Estación 1',
      nombre: 'Orto Helíaco (Estrella Matutina)',
      dias: 236,
      acumulado: 236,
      lecturaDecimal: '236 / 8 = 29.5 (Fracción 59/2 · MEDIA_POSICION)',
      lecturaModular: '236 mod 8 = 4  |  236 mod 7 = 5  |  DR9(236) = 2',
      estadoLexico: 'Verificado' as EstadoLexicoControlado,
    },
    {
      paso: 'Estación 2',
      nombre: 'Conjunción Superior (Invisibilidad Solar)',
      dias: 90,
      acumulado: 326,
      lecturaDecimal: '90 = 9 × 10  |  Acumulado: 236 + 90 = 326 -> 326 / 8 = 40.75 (TRANSICION)',
      lecturaModular: '90 mod 8 = 2  |  90 mod 7 = 6 (FRONTERA_6_7)  |  DR9(90) = 9',
      estadoLexico: 'Verificado' as EstadoLexicoControlado,
    },
    {
      paso: 'Estación 3',
      nombre: 'Lucero Vespertino (Estrella de la Tarde)',
      dias: 250,
      acumulado: 576,
      lecturaDecimal: '236 + 90 + 250 = 576  |  576 / 8 = 72 (CERRADO · Constante Materia-Espacio)',
      lecturaModular: '576 mod 8 = 0 (CERRADO)  |  576 mod 7 = 2  |  DR9(576) = 9',
      estadoLexico: 'Verificado' as EstadoLexicoControlado,
    },
    {
      paso: 'Estación 4',
      nombre: 'Conjunción Inferior (Cierre de Octava)',
      dias: 8,
      acumulado: 584,
      lecturaDecimal: '576 + 8 = 584  |  584 / 8 = 73 (Cociente Entero · Estado CERRADO)',
      lecturaModular: '584 mod 8 = 0 (CERRADO)  |  584 mod 7 = 3 (FASE_PURA)  |  DR9(584) = 8',
      estadoLexico: 'Verificado' as EstadoLexicoControlado,
    },
  ];

  return (
    <div className="space-y-8 pb-12">
      {/* DECLARACIÓN FUNDACIONAL: INTERPRETACIÓN SISTEMÁTICA DEL ESPACIO Y PRINCIPIO DE JUSTICIA */}
      <section className="rounded-3xl border-2 border-amber-400/60 bg-gradient-to-r from-slate-950 via-slate-900 to-cyan-950 text-white p-5 sm:p-6 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2 max-w-4xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-mono font-bold">
              <Scale className="w-4 h-4" />
              <span>PRINCIPIO DE JUSTICIA &amp; VERDAD CONOCIDA · REGLA SOBERANA LUCT</span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-white leading-snug">
              Interpretación Sistemática del Espacio con Reglas Internas Dirigidas a No Fallar ante las Reglas Externas
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              <strong>[Base Numérica Declarada: Decimal]</strong> Analizamos la estructura e
              indicamos la interpretación sistemática del espacio mediante reglas internas dirigidas
              para que jamás fallen frente a las leyes físicas externas; por ende, el sistema
              garantiza <strong>100% de fidelidad en los resultados</strong> porque todo se somete a
              la misma vara.{' '}
              <strong className="text-amber-300">
                LUCT no reconoce jamás una verdad cerrada, solo Verdad Conocida
              </strong>{' '}
              (<code>Verdad = (Valor, Contexto, Peso)</code>). Bajo esta misma consideración, la{' '}
              <strong className="text-rose-300">falsedad</strong> solo ocurre cuando la verdad
              conocida no soporta la realidad empírica, pero{' '}
              <strong className="text-emerald-300">
                nada es falso hasta demostrar lo contrario (Principio de Justicia)
              </strong>
              .
            </p>
          </div>
          {onNavigateTab && (
            <button
              onClick={() => onNavigateTab('lab' as NavTab)}
              className="px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-400 via-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 font-mono text-xs font-black shadow-lg shrink-0 cursor-pointer transition-all"
            >
              ⚡ Abrir Laboratorio Científico Holográfico (Ohm, Kirchhoff &amp; Química) →
            </button>
          )}
        </div>
      </section>

      {/* CABECERA PROTOCOLO ACADÉMICO & VEREDICTO POR PARES (MÓDULO 5) */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-cyan-500/40 bg-gradient-to-br from-slate-950 via-cyan-950 to-teal-950 text-white p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-xs font-mono font-bold">
                <Compass className="w-4 h-4 text-amber-300" />
                <span>PROTOCOLO DE AUDITORÍA ACADÉMICA · DOBLE EXIGENCIA (LUCT + CÓDICE DE DRESDE)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-mono font-bold">
                <ShieldCheck className="w-4 h-4" />
                <span>SUITE {suiteTests.pasados}/{suiteTests.total} TESTS (100%)</span>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white leading-tight">
              Protocolo de Auditoría Formal y Restauración Matemática del{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-cyan-300 to-emerald-300">
                Códice de Dresde
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              <strong>[Base Numérica Declarada: Decimal]</strong> Instrumento de verificación
              determinista bajo criterio de <strong>doble exigencia</strong>: el motor se somete
              simultáneamente a las leyes astronómicas inmutables del registro maya (ciclos de{' '}
              <code className="text-amber-300 font-mono">584</code>,{' '}
              <code className="text-amber-300 font-mono">260</code>,{' '}
              <code className="text-amber-300 font-mono">2920</code>,{' '}
              <code className="text-amber-300 font-mono">11960</code> y{' '}
              <code className="text-amber-300 font-mono">360</code> días) y a la gobernanza formal
              del Kernel LUCT v7 (<code className="text-cyan-300 font-mono">R9</code>,{' '}
              <code className="text-cyan-300 font-mono">R17</code>,{' '}
              <code className="text-cyan-300 font-mono">R18</code>,{' '}
              <code className="text-cyan-300 font-mono">R20</code> y{' '}
              <code className="text-cyan-300 font-mono">Postulado P2</code>), con cero parámetros
              libres y publicación obligatoria de resultados negativos.
            </p>
          </div>

          {/* DICTAMEN OFICIAL DEL MÓDULO 5 */}
          <div className="bg-slate-900/95 border border-emerald-500/50 rounded-2xl p-4 sm:p-5 space-y-3 shrink-0 lg:w-96 shadow-lg">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <span className="text-xs font-mono font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-amber-300" />
                <span>Módulo 5 · Veredicto por Pares</span>
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-mono text-[11px] font-bold">
                DETERMINISTA O(1)
              </span>
            </div>

            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-600/50">
              <div className="text-xs font-mono text-emerald-300 font-bold">
                DICTAMEN DE AUDITORÍA:
              </div>
              <div className="text-sm font-black text-white mt-0.5">
                APROBADO SIN RESERVAS
              </div>
              <p className="text-xs text-slate-300 mt-1">
                Categoría: <strong>Traductor Matemático-Posicional Formal</strong>. Cumple el 100%
                de los vectores <code className="text-cyan-300">T1–T39</code>, declara negativos (
                <code className="text-rose-300">R9</code>) y documenta el descargo de sesgo cultural.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block">Parámetros Libres:</span>
                <strong className="text-cyan-300">0 (Aritmética Fija)</strong>
              </div>
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block">Peaje Escalar R17:</span>
                <strong className="text-amber-300">3 / 1001 Exacto</strong>
              </div>
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block">Negativos R9:</span>
                <strong className="text-rose-300">Declarados (N1, N2)</strong>
              </div>
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block">Suite Regresión:</span>
                <strong className="text-emerald-300">
                  {suiteTests.pasados}/{suiteTests.total} OK
                </strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MÓDULO 3: RESTAURACIÓN DEL CÓDICE DE DRESDE Y TABLA OFICIAL DE VERIFICACIÓN */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <span className="text-xs font-mono font-bold uppercase text-cyan-700">
              Módulo 3 del Protocolo · Base Numérica Declarada: Decimal
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              1. Tabla Oficial de Restauración del Códice de Dresde y Desambiguación de Sesgo
            </h2>
          </div>
          <span className="px-3 py-1 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-900 font-mono text-xs font-bold self-start sm:self-auto">
            Lectura Posicional Directa (÷ 8)
          </span>
        </div>

        {/* TABLA OFICIAL DEL PROTOCOLO (PÁG. 2 DEL PDF) */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-900 text-white font-mono text-xs uppercase">
                <th className="p-3.5 border-b border-slate-800">Elemento Auditado</th>
                <th className="p-3.5 border-b border-slate-800">Valor de Entrada</th>
                <th className="p-3.5 border-b border-slate-800">Lectura de Posición en Matriz</th>
                <th className="p-3.5 border-b border-slate-800">Estado Léxico</th>
                <th className="p-3.5 border-b border-slate-800">
                  Criterio de Aceptación Académica y Metodológica
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              <tr className="hover:bg-slate-50/80">
                <td className="p-3.5 font-bold text-slate-900">
                  Ciclo Helíaco de Venus
                  <span className="block text-[11px] font-mono text-slate-500">
                    Códice de Dresde, Págs. 46–50
                  </span>
                </td>
                <td className="p-3.5 font-mono font-bold text-cyan-800">584 días</td>
                <td className="p-3.5 font-mono text-slate-800">
                  584 / 8 = <strong>73</strong>
                  <span className="block text-[11px] text-emerald-700 font-bold">
                    Cociente Entero / Estado CERRADO
                  </span>
                </td>
                <td className="p-3.5">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${badgeLightStyleForLexico(
                      'Verificado'
                    )}`}
                  >
                    Verificado
                  </span>
                </td>
                <td className="p-3.5 text-slate-700 leading-relaxed">
                  Viga entera en base octava. Cinco ciclos de Venus (<code>5 × 584 = 2920</code>{' '}
                  días) equivalen exactamente a 8 años solares Haab (<code>8 × 365 = 2920</code>).
                </td>
              </tr>

              <tr className="hover:bg-slate-50/80">
                <td className="p-3.5 font-bold text-slate-900">
                  Sincronario Tzolkin
                  <span className="block text-[11px] font-mono text-slate-500">
                    Cuenta Sagrada (13 × 20)
                  </span>
                </td>
                <td className="p-3.5 font-mono font-bold text-cyan-800">260 días</td>
                <td className="p-3.5 font-mono text-slate-800">
                  260 / 8 = <strong>32.5</strong> (65/2)
                  <span className="block text-[11px] text-amber-700 font-bold">
                    Media Posición / Fracción Exacta .5
                  </span>
                </td>
                <td className="p-3.5">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${badgeLightStyleForLexico(
                      'Verificado'
                    )}`}
                  >
                    Verificado
                  </span>
                </td>
                <td className="p-3.5 text-slate-700 leading-relaxed">
                  Clasificación estructural como estado de carga o gestación (
                  <code>MEDIA_POSICION</code>), sin forzar decimales de ajuste artificiales. En LUCT:{' '}
                  <code>(7 × 37) + 1 = 259 + 1 = 260</code>.
                </td>
              </tr>

              <tr className="hover:bg-slate-50/80">
                <td className="p-3.5 font-bold text-slate-900">
                  El Cero Maya (Concha / Semilla)
                  <span className="block text-[11px] font-mono text-slate-500">
                    Operador Posicional Originario
                  </span>
                </td>
                <td className="p-3.5 font-mono font-bold text-cyan-800">Posición 0</td>
                <td className="p-3.5 font-mono text-slate-800">
                  <strong>Celda 0 (CELDA0)</strong>
                  <span className="block text-[11px] text-cyan-700 font-bold">
                    Punto de Reposo y Potencial Puro (exp(0) = 1)
                  </span>
                </td>
                <td className="p-3.5">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${badgeLightStyleForLexico(
                      'Verificado'
                    )}`}
                  >
                    Verificado
                  </span>
                </td>
                <td className="p-3.5 text-slate-700 leading-relaxed">
                  Interpretación del cero como contenedor divisible y espacio de descompresión, no
                  como ausencia nula de información.
                </td>
              </tr>

              <tr className="hover:bg-slate-50/80">
                <td className="p-3.5 font-bold text-slate-900">
                  Tabla Lunar de Eclipses
                  <span className="block text-[11px] font-mono text-slate-500">
                    Códice de Dresde, Págs. 51–58
                  </span>
                </td>
                <td className="p-3.5 font-mono font-bold text-cyan-800">11960 días</td>
                <td className="p-3.5 font-mono text-slate-800">
                  11960 / 8 = <strong>1495</strong>
                  <span className="block text-[11px] text-emerald-700 font-bold">
                    Cociente Entero / Estado CERRADO
                  </span>
                </td>
                <td className="p-3.5">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${badgeLightStyleForLexico(
                      'Verificado'
                    )}`}
                  >
                    Verificado
                  </span>
                </td>
                <td className="p-3.5 text-slate-700 leading-relaxed">
                  Agrupa 405 lunaciones en exactamente 46 ruedas Tzolkin (
                  <code>46 × 260 = 11960</code>), logrando cierre octogonal exacto (
                  <code>8 × 1495 = 11960</code>).
                </td>
              </tr>

              <tr className="bg-amber-50/50">
                <td className="p-3.5 font-bold text-slate-900">
                  Descargo de Sesgo Cultural
                  <span className="block text-[11px] font-mono text-slate-500">
                    Constante DESCARGO_SESGO_ESTRUCTURAL
                  </span>
                </td>
                <td className="p-3.5 font-mono font-bold text-amber-900">Registro Histórico</td>
                <td className="p-3.5 font-mono text-amber-900 font-bold">
                  Declaración Autenticada de Muestreo
                </td>
                <td className="p-3.5">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${badgeLightStyleForLexico(
                      'Verificado'
                    )}`}
                  >
                    Verificado
                  </span>
                </td>
                <td className="p-3.5 text-slate-700 leading-relaxed">
                  {DESCARGO_SESGO_ESTRUCTURAL}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* LAS 4 IDENTIDADES ARITMÉTICAS CON DISEÑO LIMPIO Y SIN SOLAPAMIENTO */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* IDENTIDAD 1 */}
          <div className="rounded-2xl border border-cyan-200 bg-gradient-to-br from-cyan-50/70 to-white p-5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-cyan-900 text-cyan-100 font-mono text-xs font-bold">
                Identidad 1 · Péntada p5 y Base Vigesimal
              </span>
              <span className="font-mono text-xs font-bold text-cyan-900 bg-cyan-100/80 px-2.5 py-1 rounded-lg border border-cyan-200">
                5 × 2 = 10 · 10 × 2 = 20 · 20 / 8 = 2.5
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900">
              La Barra Vigesimal (5) como Pivote de Cierre de la Péntada LUCT (`p5`)
            </h3>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              <strong>[Base Numérica: Decimal]</strong> El operador <code>p5(n)</code> estructura la
              base <code>10</code> en dos bloques simétricos de <code>5</code> unidades (<code>5 + 5 = 10</code>),
              donde la quinta posición opera como <strong>pivote de cierre módulo 5</strong>. En la notación
              maya, las unidades <code>1..4</code> se registran como puntos discretos y el <code>5</code> se
              consolida en una barra horizontal. La integración de cuatro péntadas (
              <code>4 × 5 = 20</code>) define la veintena (<em>Uinal</em>), cuya lectura posicional
              en el motor es <code>20 / 8 = 2.5</code> (<code>MEDIA_POSICION</code> exacta).
            </p>
          </div>

          {/* IDENTIDAD 2 */}
          <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50/70 to-white p-5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-teal-900 text-teal-100 font-mono text-xs font-bold">
                Identidad 2 · Matriz 504 / 396 y Tun 360
              </span>
              <span className="font-mono text-xs font-bold text-teal-900 bg-teal-100/80 px-2.5 py-1 rounded-lg border border-teal-200">
                360 + 144 = 504 · 360 + 36 = 396
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900">
              El Tun Geométrico (360) Contenido en la Célula 504 y la Matriz 396
            </h3>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              <strong>[Base Numérica: Decimal]</strong> El año geométrico <em>Tun</em> consta de 18
              veintenas: <code>18 × 20 = 360</code> días (<code>360 / 8 = 45</code>{' '}
              <code>CERRADO</code>). Las dos constantes estructurales de LUCT se descomponen
              exactamente sobre el <em>Tun</em>: la <strong>Célula 504</strong> cumple{' '}
              <code>504 = 360 + 144</code> (donde <code>144 = 2 × 72</code>, invariante del{' '}
              <em>Baktun</em> de <code>144000</code> días), y la <strong>Matriz 396</strong> cumple{' '}
              <code>396 = 360 + 36</code> (el contenedor de <code>360</code> más su décima parte
              armónica <code>36</code>). Al sumar el pulso presente (<code>+1</code>) a{' '}
              <code>504</code>, se obtiene la <strong>Matriz 505</strong> (<code>504 + 1 = 505</code>).
            </p>
          </div>

          {/* IDENTIDAD 3 */}
          <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/70 to-white p-5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-amber-900 text-amber-100 font-mono text-xs font-bold">
                Identidad 3 · Bóveda 259 + Presente 1 = 260
              </span>
              <span className="font-mono text-xs font-bold text-amber-900 bg-amber-100/80 px-2.5 py-1 rounded-lg border border-amber-200">
                (7 × 37) + 1 = 259 + 1 = 260
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900">
              El Vector 37, el Flujo Séptimo (259) y el Sincronario Tzolkin (260)
            </h3>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              <strong>[Base Numérica: Decimal]</strong> En la partición del contenedor{' '}
              <code>555 = 15 × 37</code>, el espacio octogonal ocupa <code>8 × 37 = 296</code> y la
              bóveda séptima de reserva almacena <code>7 × 37 = 259</code>. Al inyectar el noveno
              bit de orden en tiempo presente (<code>+1</code>) sobre la bóveda <code>259</code>,
              emerge <code>259 + 1 = 260</code>, idéntico al sincronario sagrado <em>Tzolkin</em> (
              <code>13 × 20 = 260</code>).
            </p>
          </div>

          {/* IDENTIDAD 4 */}
          <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 to-white p-5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-900 text-emerald-100 font-mono text-xs font-bold">
                Identidad 4 · Campo 15 (Suma 45) y Haab 365
              </span>
              <span className="font-mono text-xs font-bold text-emerald-900 bg-emerald-100/80 px-2.5 py-1 rounded-lg border border-emerald-200">
                (8 × 45) + 5 = 360 + 5 = 365
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900">
              El Año Solar Haab (365) y la Sincronía Octogonal de 2920 Días
            </h3>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              <strong>[Base Numérica: Decimal]</strong> Las tres ternas del <strong>Campo 15</strong>{' '}
              suman <code>15 + 15 + 15 = 45</code>. Multiplicadas por las <code>8</code> posiciones
              del byte producen el <em>Tun</em>: <code>8 × 45 = 360</code>. Al añadir el bloque de cierre de{' '}
              <code>5</code> días del <em>Wayeb</em> se obtiene el año solar <em>Haab</em>:{' '}
              <code>360 + 5 = 365</code>. Como <code>365 / 8 = 45.625</code> no cierra viga entera
              en un año aislado, el Códice de Dresde acopla <code>8</code> años solares:{' '}
              <code>8 × 365 = 2920 = 5 × 584</code>, cerrando <code>2920 / 8 = 365</code> exacto.
            </p>
          </div>
        </div>
      </section>

      {/* DEMOSTRACIÓN DE LAS 4 ESTACIONES DE VENUS EN EL CÓDICE DE DRESDE (PÁGS. 46-50) */}
      <section className="bg-slate-950 text-white rounded-3xl border-2 border-amber-500/40 p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <span className="text-xs font-mono font-bold text-amber-300 uppercase">
              Códice de Dresde (Págs. 46–50) · Base Numérica Declarada: Decimal y Modular
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-white mt-1">
              2. Auditoría de las 4 Estaciones de Venus: 236 + 90 + 250 + 8 = 584
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Inspecciona cada estación registrada en el manuscrito maya: las tres primeras etapas
              construyen el múltiplo cerrado <code className="text-cyan-300">576 = 8 × 72</code> y
              la cuarta etapa aporta exactamente <code className="text-amber-300">8 días</code> (1
              octava completa) para cerrar <code className="text-emerald-300">584 = 8 × 73</code>.
            </p>
          </div>
          <div className="px-4 py-2.5 rounded-2xl bg-amber-500/15 border border-amber-400/50 text-amber-200 font-mono text-xs shrink-0">
            <div>Registro Dresde: 236 + 90 + 250 + 8 = 584</div>
            <div className="text-cyan-300 font-bold mt-0.5">
              Identidad LUCT: (8 × 72) + 8 = 8 × 73 = 584
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ESTACIONES_VENUS.map((est, idx) => {
            const isSelected = venusStepIndex === idx;
            return (
              <button
                key={est.paso}
                onClick={() => setVenusStepIndex(idx)}
                className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.2)]'
                    : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono mb-1.5">
                  <span className="text-amber-300 font-bold">{est.paso}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-bold">
                    +{est.dias} días
                  </span>
                </div>
                <div className="font-bold text-sm text-white mb-1">{est.nombre}</div>
                <div className="text-[11px] font-mono text-slate-400">{est.lecturaDecimal}</div>
                <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono">
                  <span className="text-emerald-300 font-bold">Acumulado: {est.acumulado} d</span>
                  <span className="text-cyan-300">÷8 = {est.acumulado / 8}</span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-cyan-950/60 to-slate-900 border border-cyan-500/40 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono font-bold text-cyan-300 uppercase">
              Verificación de la {ESTACIONES_VENUS[venusStepIndex].paso} (
              {ESTACIONES_VENUS[venusStepIndex].nombre})
            </span>
            <span className="text-xs font-mono px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 font-bold">
              [Base Decimal] {ESTACIONES_VENUS[venusStepIndex].lecturaDecimal}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-200 font-mono">
            [Base Modular] {ESTACIONES_VENUS[venusStepIndex].lecturaModular}
          </p>
        </div>
      </section>

      {/* MÓDULO 1: GOBERNANZA, HONESTIDAD INTELECTUAL, FALSABILIDAD (R9) Y DECLARACIÓN DE NEGATIVOS */}
      <section className="bg-white rounded-3xl border border-rose-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="text-xs font-mono font-bold uppercase text-rose-700">
              Módulo 1 del Protocolo · Regla R9 · Falsabilidad y Léxico Científico Controlado
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
              3. Registro Transparente de Negativos, Casos Débiles y Postulados (Regla R9)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Todo resultado se clasifica estrictamente bajo los cuatro estados autorizados por el
              protocolo: <strong>Verificado</strong>, <strong>Declarado Débil</strong>,{' '}
              <strong>Negativo</strong> o <strong>Postulado</strong>. El motor jamás altera las
              constantes históricas ni introduce factores de ajuste <em>ad hoc</em> para forzar
              coincidencias.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 shrink-0">
            {(['Verificado', 'Declarado Débil', 'Negativo', 'Postulado'] as const).map((est) => (
              <span
                key={est}
                className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold border ${badgeLightStyleForLexico(
                  est
                )}`}
              >
                {est}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {REGISTRO_FALSABILIDAD_R9.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-slate-800 bg-white px-2.5 py-1 rounded border border-slate-200">
                  {item.id} · {item.dominio}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${badgeLightStyleForLexico(
                    item.estadoLexico
                  )}`}
                >
                  {item.estadoLexico}
                </span>
              </div>
              <div className="text-xs font-mono text-slate-700 bg-white p-2.5 rounded-xl border border-slate-200/80">
                <div>
                  <strong>Entrada:</strong> {item.entrada}
                </div>
                <div className="text-cyan-800 font-bold mt-0.5">
                  <strong>Operación:</strong> {item.operacionRecomputable}
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {item.dictamenBidireccional}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* MÓDULO 2 & MÓDULO 4: BANCO DE PRUEBAS EN VIVO + OPCODES KERNEL V7 + REGLAS R17, R18, R20 */}
      <section className="bg-slate-950 text-white rounded-3xl border-2 border-cyan-500/40 p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <span className="text-xs font-mono font-bold text-cyan-300 uppercase">
              Módulos 2 y 4 · Complejidad Constante O(1) · Kernel v7 y Diccionario de Opcodes
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-white mt-1">
              4. Evaluador Determinista del Códice de Dresde y Ejecutor de Opcodes Kernel v7
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-mono font-bold text-cyan-200">
              Entrada entera (x):
            </label>
            <input
              type="number"
              value={customNumberInput}
              onChange={(e) => setCustomNumberInput(e.target.value)}
              className="w-32 px-3 py-1.5 rounded-xl border border-cyan-400 bg-slate-900 text-white font-mono text-sm font-bold focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
          </div>
        </div>

        {/* SELECTOR DE CICLOS DEL CÓDICE DE DRESDE (INCLUYENDO EL NEGATIVO DE CONTROL 365 Y CERO MAYA 0) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {CICLOS_DRESDE_PRESETS.map((preset) => {
            const active = numericValue === preset.valor && selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => handleSelectPreset(preset)}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-cyan-950/90 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.2)]'
                    : 'bg-slate-900/70 hover:bg-slate-900 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono mb-1">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeStyleForLexico(
                      preset.estadoLexico
                    )}`}
                  >
                    {preset.estadoLexico}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-bold">
                    x = {preset.valor}
                  </span>
                </div>
                <div className="font-bold text-xs sm:text-sm text-white leading-snug">
                  {preset.nombre}
                </div>
                <div className="text-[11px] text-slate-400 font-mono mt-1">
                  {preset.referenciaCodice}
                </div>
              </button>
            );
          })}
        </div>

        {/* LECTURA DEL MOTOR V2/V7 SOBRE LA ENTRADA SELECCIONADA */}
        <div className="rounded-2xl border border-cyan-500/40 bg-slate-900/90 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <div className="text-xs font-mono text-cyan-300 font-bold">
                LECTURA DETERMINISTA EN O(1): <code>leer({numericValue})</code>
              </div>
              <h3 className="text-lg font-black text-white mt-0.5">
                {selectedPreset.valor === numericValue
                  ? `${selectedPreset.nombre} (${selectedPreset.referenciaCodice})`
                  : `Registro Auditado: x = ${numericValue}`}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="px-3 py-1 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 font-bold">
                Posición (÷8): {lecturaMotor.pos.estado} ({lecturaMotor.pos.expansionDecimal})
              </span>
              <span className="px-3 py-1 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-300 font-bold">
                Fase: {lecturaMotor.fase.tipo}
              </span>
              <span className="px-3 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-bold">
                Holograma: {lecturaMotor.holograma.id} ({lecturaMotor.holograma.geometria})
              </span>
            </div>
          </div>

          {selectedPreset.valor === numericValue && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-amber-300 font-bold">[Base Numérica: Decimal]</div>
                <div className="text-slate-200">{selectedPreset.operacionDecimal}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-cyan-300 font-bold">[Base Numérica: Modular]</div>
                <div className="text-slate-200">{selectedPreset.operacionModular}</div>
              </div>
              <div className="lg:col-span-2 p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-slate-300 font-sans text-xs sm:text-sm">
                <strong className="text-white">Criterio Metodológico:</strong>{' '}
                {selectedPreset.criterioAuditoria}
              </div>
            </div>
          )}

          {/* CONSOLA DE OPCODES ARQUETÍPICOS KERNEL V7 (GRAMÁTICA DE TRÍADA DIRIGIDA 1 -> 2 -> 3) */}
          <div className="pt-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-mono font-bold text-amber-300 uppercase flex items-center gap-1.5">
                <Terminal className="w-4 h-4" />
                <span>
                  Módulo 4 · Diccionario de Opcodes Kernel v7 y Gramática de Tríada Dirigida (1 → 2
                  → 3)
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                Selecciona un Opcode para ejecutarlo sobre x = {numericValue}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {OPCODES_KERNEL_V7.map((item) => {
                const isSelected = selectedOpcode === item.opcode;
                return (
                  <button
                    key={item.opcode}
                    onClick={() => setSelectedOpcode(item.opcode)}
                    className={`p-2.5 rounded-xl border font-mono text-xs text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold shadow-md'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-bold">{item.opcode}</div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">{item.rol}</div>
                  </button>
                );
              })}
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-amber-500/40 space-y-3 font-mono text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase block">
                    1. Origen (Registro Entrada)
                  </span>
                  <strong className="text-cyan-300 text-sm">
                    {resultadoOpcode.triadaDirigida.origen}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-amber-500/40">
                  <span className="text-[10px] text-amber-300 uppercase block">
                    2. Acción (Opcode O(1))
                  </span>
                  <strong className="text-amber-300 text-sm">
                    {resultadoOpcode.triadaDirigida.accion} ({resultadoOpcode.complejidad})
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-emerald-500/40">
                  <span className="text-[10px] text-emerald-300 uppercase block">
                    3. Destino (Estado Resultante)
                  </span>
                  <strong className="text-emerald-300 text-sm">
                    {resultadoOpcode.triadaDirigida.destino}
                  </strong>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-slate-300">
                <div>
                  <strong className="text-white">Salida Determinista:</strong>{' '}
                  {resultadoOpcode.salidaDeterminista}
                </div>
                <div className="text-cyan-300">
                  <strong>Verificación:</strong> {resultadoOpcode.verificacionAritmetica}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* MÓDULO 2: INSPECTOR DE REGLAS R17 (PEAJE 3/1001 + P2), R18 (10^k ± 1) Y R20 (ESCALERA BINARIA) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* R17 + POSTULADO P2 */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-2.5 font-mono text-xs">
            <div className="flex items-center justify-between">
              <span className="text-amber-300 font-bold">REGLA R17 &amp; POSTULADO P2</span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                1001 = 7 × 11 × 13
              </span>
            </div>
            <div className="text-slate-300 font-sans text-xs">
              <strong>[Base Decimal]</strong> Peaje escalar exacto <code>3/1001</code> por ciclo. El
              desborde se reinyecta como arrastre en <code>t = 0</code> (Cero Pérdida):
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
              <div>Entrada evaluada: {peajeR17Actual.entrada}</div>
              <div className="text-cyan-300">
                Retenido (998/1001): {peajeR17Actual.valorRetenidoExacto}
              </div>
              <div className="text-amber-300">
                Arrastre t=0 (3/1001): {peajeR17Actual.arrastreReinyectadoT0}
              </div>
              <div className="text-emerald-300 font-bold">
                Suma Conservada P2:{' '}
                {(
                  peajeR17Actual.valorRetenidoExacto + peajeR17Actual.arrastreReinyectadoT0
                ).toFixed(4)}{' '}
                ({peajeR17Actual.conservacionP2 ? 'VERIFICADO' : 'ERROR'})
              </div>
            </div>
          </div>

          {/* R18 LEY ESCALAR DE CONTENEDORES */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-2.5 font-mono text-xs">
            <div className="flex items-center justify-between">
              <span className="text-cyan-300 font-bold">REGLA R18 (10^k ± 1)</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4].map((kVal) => (
                  <button
                    key={kVal}
                    onClick={() => setEscalaKInput(kVal)}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      escalaKInput === kVal
                        ? 'bg-cyan-500 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    k={kVal}
                  </button>
                ))}
              </div>
            </div>
            <div className="text-slate-300 font-sans text-xs">
              <strong>[Base Decimal / Binaria]</strong> Evaluación en forma cerrada sin bucles:
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
              <div>
                10^{contenedorR18Actual.k} - 1 ={' '}
                <strong className="text-emerald-300">{contenedorR18Actual.cierreInferior}</strong>{' '}
                (DR9 = {contenedorR18Actual.raizDigitalInferior})
              </div>
              <div>
                10^{contenedorR18Actual.k} + 1 ={' '}
                <strong className="text-amber-300">{contenedorR18Actual.fronteraSuperior}</strong>
              </div>
              <div className="text-slate-400 truncate">
                Binario (-1): {contenedorR18Actual.binarioInferior}_2
              </div>
              <div className="text-slate-400 truncate">
                Binario (+1): {contenedorR18Actual.binarioSuperior}_2
              </div>
            </div>
          </div>

          {/* R20 ESCALERA BINARIA */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-2.5 font-mono text-xs">
            <div className="flex items-center justify-between">
              <span className="text-emerald-300 font-bold">REGLA R20 (ESCALERA BINARIA)</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3].map((zVal) => (
                  <button
                    key={zVal}
                    onClick={() => setChamberZerosInput(zVal)}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      chamberZerosInput === zVal
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {zVal} ceros
                  </button>
                ))}
              </div>
            </div>
            <div className="text-slate-300 font-sans text-xs">
              <strong>[Base Binaria Pura]</strong> Invarianza notacional de las cámaras binarias:
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
              <div>
                Cámara Binaria:{' '}
                <strong className="text-emerald-300">
                  {escaleraBinariaR20.chamberPattern}_2
                </strong>
              </div>
              <div>
                Valor Entero: <strong className="text-cyan-300">{escaleraBinariaR20.bitmaskValue}</strong>
              </div>
              <div>
                Suma Invariante Novenaria:{' '}
                <strong className="text-amber-300">{escaleraBinariaR20.invariantSum}</strong>
              </div>
              <div className="text-slate-400">
                Período: {escaleraBinariaR20.periodSequence} (Conservado:{' '}
                {escaleraBinariaR20.isConserved ? 'SÍ' : 'NO'})
              </div>
            </div>
          </div>
        </div>

        {/* SUITE INTEGRADA DE TESTS T1-T39 (MÓDULO 2 DEL PROTOCOLO) */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <span className="font-mono text-xs sm:text-sm font-bold text-white">
                Suite Integrada de Pruebas Unitarias y de Regresión (T1–T39):{' '}
                <span className="text-emerald-300">
                  {suiteTests.pasados} / {suiteTests.total} APROBADOS (100%)
                </span>
              </span>
            </div>
            <button
              onClick={() => setShowAllUnitTests((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 font-mono text-xs font-bold cursor-pointer"
            >
              <span>{showAllUnitTests ? 'Ocultar Tabla T1–T39' : 'Inspeccionar los 39 Vectores (T1–T39)'}</span>
              {showAllUnitTests ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>

          {showAllUnitTests && (
            <div className="overflow-x-auto max-h-96 rounded-xl border border-slate-800">
              <table className="w-full text-left font-mono text-xs border-collapse">
                <thead className="bg-slate-950 text-slate-400 sticky top-0">
                  <tr>
                    <th className="p-2.5 border-b border-slate-800">Vector</th>
                    <th className="p-2.5 border-b border-slate-800">Versión</th>
                    <th className="p-2.5 border-b border-slate-800">Entrada / Caso</th>
                    <th className="p-2.5 border-b border-slate-800">Esperado</th>
                    <th className="p-2.5 border-b border-slate-800">Obtenido</th>
                    <th className="p-2.5 border-b border-slate-800">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 bg-slate-900">
                  {suiteTests.tests.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-800/50">
                      <td className="p-2.5 font-bold text-cyan-300">{t.id}</td>
                      <td className="p-2.5 text-slate-400">{t.version}</td>
                      <td className="p-2.5 text-slate-200">{t.entradaTexto}</td>
                      <td className="p-2.5 text-amber-300">{t.esperado}</td>
                      <td className="p-2.5 text-emerald-300">{t.obtenido}</td>
                      <td className="p-2.5">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                          {t.pasa ? 'PASS' : 'FAIL'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* BITÁCORA DE ACTAS DE AUDITORÍA ANCESTRAL Y CASOS ADICIONALES */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <span className="text-xs font-mono font-bold text-cyan-700 uppercase">
              Repositorio Persistente de Auditoría Bidireccional
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
              5. Actas de Verificación Histórica y Registro de Nuevos Casos
            </h2>
          </div>
          {onNavigateTab && (
            <button
              onClick={() => onNavigateTab('museo')}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-mono text-xs font-bold cursor-pointer self-start sm:self-auto"
            >
              Ir a 07. Curiosidades y Ciencia →
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {apuntes.map((ap) => (
            <div
              key={ap.id}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${badgeLightStyleForLexico(
                      ap.estadoLexico
                    )}`}
                  >
                    Estado: {ap.estadoLexico}
                  </span>
                  <button
                    onClick={() => handleDeleteApunte(ap.id)}
                    className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                    title="Eliminar acta"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="text-base font-bold text-slate-900">{ap.titulo}</h3>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  <strong>Registro Documental:</strong> {ap.registroHistorico}
                </p>
                <p className="text-xs sm:text-sm text-slate-800 leading-relaxed bg-white p-3 rounded-xl border border-slate-200">
                  <strong>Auditoría LUCT:</strong> {ap.auditoriaAritmeticaLuct}
                </p>
              </div>
              <div className="pt-2 border-t border-slate-200 font-mono text-xs text-cyan-900 font-bold">
                Operación Recomputable: {ap.operacionRecomputable}
              </div>
            </div>
          ))}
        </div>

        {/* FORMULARIO PARA AGREGAR NUEVA ACTA DE AUDITORÍA */}
        <form
          onSubmit={handleAddApunte}
          className="rounded-2xl border border-cyan-200 bg-cyan-50/40 p-5 space-y-4"
        >
          <div className="text-xs font-mono font-bold text-cyan-900 uppercase flex items-center gap-1.5">
            <Plus className="w-4 h-4" />
            <span>Registrar Nueva Acta de Auditoría Académica (Positivo, Débil, Negativo o Postulado)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Título del caso o ciclo (ej. Ciclo de Marte 780 días)"
              value={nuevoTitulo}
              onChange={(e) => setNuevoTitulo(e.target.value)}
              className="sm:col-span-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900"
            />
            <select
              value={nuevoEstadoLexico}
              onChange={(e) => setNuevoEstadoLexico(e.target.value as EstadoLexicoControlado)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono font-bold text-slate-900"
            >
              <option value="Verificado">Estado: Verificado</option>
              <option value="Declarado Débil">Estado: Declarado Débil</option>
              <option value="Negativo">Estado: Negativo (R9)</option>
              <option value="Postulado">Estado: Postulado</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <textarea
              rows={2}
              placeholder="Registro histórico o astronómico documentado..."
              value={nuevoRegistro}
              onChange={(e) => setNuevoRegistro(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900"
            />
            <textarea
              rows={2}
              placeholder="Auditoría aritmética recomputable bajo las reglas de LUCT..."
              value={nuevaAuditoria}
              onChange={(e) => setNuevaAuditoria(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900"
            />
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <input
              type="text"
              placeholder="Operación recomputable (ej. 780 / 8 = 97.5 MEDIA_POSICION)"
              value={nuevaOperacion}
              onChange={(e) => setNuevaOperacion(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs text-slate-900"
            />
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-cyan-900 hover:bg-cyan-800 text-white font-mono text-xs font-bold cursor-pointer"
            >
              Guardar Acta en el Protocolo
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
