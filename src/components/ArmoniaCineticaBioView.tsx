/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * MÓDULO DE APOYO BINAURAL Y ESTADO 0 (REPRODUCTOR PRINCIPAL ARRIBA + MENÚS COMPACTOS + EXPLICACIÓN CONTEXTUAL DESPLEGABLE ABAJO)
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Headphones,
  Volume2,
  Play,
  Square,
  Hand,
  Clock,
  CheckCircle2,
  RotateCcw,
  FastForward,
  Droplets,
  Heart,
  Code2,
  Download,
  BookOpen,
  EyeOff,
  Sparkles,
  GlassWater,
  Magnet,
  Waves,
  Activity,
  ArrowRight,
  Footprints,
  ChevronDown,
  ChevronUp,
  Sliders,
  Info,
} from 'lucide-react';
import { NavTab } from './Header';

interface ArmoniaCineticaBioViewProps {
  onNavigateTab?: (tab: NavTab) => void;
}

export type TissueTargetId =
  | 'MUSCULAR'
  | 'LINFATICO_AGUA'
  | 'OSEO'
  | 'NERVIOSO'
  | 'ANIMICO';

export type EarplugCouplingMode = 'SIN_TAPONES_AIRE' | 'CON_TAPONES_HUESO_BOBINA';

export type NaturalSoundLayerMode =
  | 'AGUA_RIO'
  | 'LLUVIA_CALMA'
  | 'CUENCO_TIBIO'
  | 'SOLO_TONO';

export interface VerifiedLabTissueSpec {
  id: TissueTargetId;
  codeId: number;
  shortName: string;
  elderlyTitle: string;
  elderlySubtitle: string;
  carrierLeftHz: number;
  carrierRightHz: number;
  deltaTargetHz: number;
  ratioLabel: string;
  inhaleSec: number;
  holdSec: number;
  exhaleSec: number;
  athleteBaseBpm: number;
  verifiedInLab: boolean;
  handInstructionSimple: string;
  waterPointsSimple?: { place: string; howTo: string }[];
  medicineHelpSimple: string;
}

export const VERIFIED_LAB_TISSUES: Record<TissueTargetId, VerifiedLabTissueSpec> = {
  MUSCULAR: {
    id: 'MUSCULAR',
    codeId: 101,
    shortName: 'Músculos y Circulación',
    elderlyTitle: '💪 Aflojar Músculos y Ayudar al Remedio',
    elderlySubtitle: 'Quita la dureza del cuerpo para que la sangre y tu medicamento circulen bien',
    carrierLeftHz: 160.0,
    carrierRightHz: 156.5,
    deltaTargetHz: 3.5,
    ratioLabel: '1 : 1 : 1.5',
    inhaleSec: 4.0,
    holdSec: 4.0,
    exhaleSec: 6.0,
    athleteBaseBpm: 48,
    verifiedInLab: true,
    handInstructionSimple:
      'Apoya tu mano abierta con cariño o haz un masaje muy suavecito donde sientas el músculo duro o cansado.',
    medicineHelpSimple:
      'Cuando el cuerpo está tenso, al remedio le cuesta llegar. Al soltar los músculos en calma, tu propio cuerpo recibe mejor el tratamiento.',
  },
  LINFATICO_AGUA: {
    id: 'LINFATICO_AGUA',
    codeId: 105,
    shortName: 'Deshinchar Piernas y Líquidos',
    elderlyTitle: '💧 Deshinchar Piernas, Pies o Manos (Líquidos)',
    elderlySubtitle: 'El sonido suave mueve el agua acumulada en el cuerpo sin agujas ni apretar fuerte',
    carrierLeftHz: 160.0,
    carrierRightHz: 156.5,
    deltaTargetHz: 3.5,
    ratioLabel: '1 : 1 : 1.5',
    inhaleSec: 4.0,
    holdSec: 4.0,
    exhaleSec: 6.0,
    athleteBaseBpm: 48,
    verifiedInLab: true,
    handInstructionSimple:
      'No aprietes fuerte la zona hinchada. Solo apoya las yemas de tus dedos muy suave como una caricia hacia arriba en estos 3 lugares:',
    waterPointsSimple: [
      {
        place: '1. Arriba del tobillo (por dentro de la pierna)',
        howTo: 'Pon 4 dedos arriba del huesito interno del tobillo y acaricia suave hacia la rodilla.',
      },
      {
        place: '2. En el centro de la planta del pie y base del dedo gordo',
        howTo: 'Apoya el pulgar suavemente en el centro de la planta del pie (conecta con riñones y plexo solar).',
      },
      {
        place: '3. Detrás de la rodilla (en el pliegue blando)',
        howTo: 'Apoya tu mano abierta detrás de la rodilla sin presionar, solo dando calorcito.',
      },
    ],
    medicineHelpSimple:
      'Al haber tomado agua antes de empezar, el sonido viaja por el líquido interno con pequeños descansos que ayudan a deshinchar sin dolor.',
  },
  OSEO: {
    id: 'OSEO',
    codeId: 102,
    shortName: 'Huesos y Rodillas',
    elderlyTitle: '🦴 Aliviar Huesos, Rodillas, Cadera o Espalda',
    elderlySubtitle: 'Sonido grave con micro-pulsos suaves para descansar las articulaciones',
    carrierLeftHz: 52.0,
    carrierRightHz: 50.0,
    deltaTargetHz: 2.0,
    ratioLabel: '1 : 2 : 1.5',
    inhaleSec: 4.0,
    holdSec: 8.0,
    exhaleSec: 6.0,
    athleteBaseBpm: 46,
    verifiedInLab: true,
    handInstructionSimple:
      'Envuelve tu rodilla, muñeca, hombro o cintura con tus dos manos dándole calorcito quieto, sin apretar.',
    medicineHelpSimple:
      'El pequeño descanso y reinicio del sonido estimula suavemente el hueso y el cartílago mientras respiras profundo.',
  },
  NERVIOSO: {
    id: 'NERVIOSO',
    codeId: 103,
    shortName: 'Calmar Nervios y Dolor',
    elderlyTitle: '⚡ Calmar los Nervios, Angustia o Dolor Fuerte',
    elderlySubtitle: 'Baja la intranquilidad del corazón y apaga la sensación de alarma en el cuerpo',
    carrierLeftHz: 216.0,
    carrierRightHz: 214.5,
    deltaTargetHz: 1.5,
    ratioLabel: '1 : 0.5 : 2',
    inhaleSec: 3.5,
    holdSec: 1.75,
    exhaleSec: 7.0,
    athleteBaseBpm: 44,
    verifiedInLab: true,
    handInstructionSimple:
      'Pon tu mano abierta sobre el centro de tu pecho o toca suavemente el costado de tu cuello mientras botas el aire largo.',
    medicineHelpSimple:
      'Al botar el aire despacio durante 7 segundos, baja la tensión nerviosa y tus remedios para la presión o el dolor trabajan en paz.',
  },
  ANIMICO: {
    id: 'ANIMICO',
    codeId: 104,
    shortName: 'Paz y Buen Dormir',
    elderlyTitle: '🌿 Paz en la Mente y Dormir Tranquilo (Estado 0)',
    elderlySubtitle: 'Despeja las preocupaciones y deja todo el cuerpo en descanso profundo',
    carrierLeftHz: 136.0,
    carrierRightHz: 130.0,
    deltaTargetHz: 6.0,
    ratioLabel: '1 : 1 : 1',
    inhaleSec: 5.0,
    holdSec: 5.0,
    exhaleSec: 5.0,
    athleteBaseBpm: 45,
    verifiedInLab: true,
    handInstructionSimple:
      'Cruza tus dos manos con suavidad sobre tu pecho o tu abdomen, sintiendo cómo sube y baja tranquilo al respirar.',
    medicineHelpSimple:
      'Lleva tu mente y tu cuerpo al descanso total para que durante el sueño tu organismo se recupere por completo.',
  },
};

export interface SimpleCardOption {
  id: string;
  icon: string;
  shortLabel: string;
  shortTag: string;
  title: string;
  description: string;
  tissue: TissueTargetId;
  useThreeSteps: boolean;
  defaultVol: number;
}

export const ELDERLY_FRIENDLY_CARDS: SimpleCardOption[] = [
  {
    id: 'remedio',
    icon: '💊',
    shortLabel: 'Remedios',
    shortTag: 'APOYO AL MEDICAMENTO',
    title: 'Apoyo al Remedio y Absorción en Calma',
    description:
      'Quita los nervios y la rigidez muscular para que tu medicamento circule y haga efecto sin estrés.',
    tissue: 'MUSCULAR',
    useThreeSteps: true,
    defaultVol: 12,
  },
  {
    id: 'liquidos',
    icon: '💧',
    shortLabel: 'Líquidos',
    shortTag: 'PIERNAS O PIES HINCHADOS',
    title: 'Retención de Líquidos o Hinchazón',
    description:
      'Ayuda a movilizar el agua retenida en piernas, tobillos o manos mediante pulsos suaves (6+1) y caricias ascendentes.',
    tissue: 'LINFATICO_AGUA',
    useThreeSteps: true,
    defaultVol: 12,
  },
  {
    id: 'musculos',
    icon: '💪',
    shortLabel: 'Músculos',
    shortTag: 'ESPALDA, CUELLO O PIERNAS',
    title: 'Dolor Muscular, Cansancio o Cuerpo Duro',
    description:
      'Afloja la espalda, el cuello o las piernas cansadas mejorando la micro-circulación sanguínea.',
    tissue: 'MUSCULAR',
    useThreeSteps: false,
    defaultVol: 14,
  },
  {
    id: 'huesos',
    icon: '🦴',
    shortLabel: 'Huesos',
    shortTag: 'RODILLAS, CADERA O MANOS',
    title: 'Molestia en Huesos, Rodillas o Articulaciones',
    description:
      'Portadora grave (52 Hz / 50 Hz) con micro-descansos de inercia que acompañan el reposo articular.',
    tissue: 'OSEO',
    useThreeSteps: false,
    defaultVol: 15,
  },
  {
    id: 'nervios',
    icon: '⚡',
    shortLabel: 'Nervios',
    shortTag: 'ANGUSTIA O TENSIÓN',
    title: 'Calmar Nervios, Estrés o Dolor Intenso',
    description:
      'Exhalación prolongada (7 s) y batido lento (1.5 Hz) para desacelerar el ritmo cardíaco rápidamente.',
    tissue: 'NERVIOSO',
    useThreeSteps: false,
    defaultVol: 12,
  },
  {
    id: 'dormir',
    icon: '🌿',
    shortLabel: 'Dormir',
    shortTag: 'BUEN DORMIR Y PAZ',
    title: 'Paz Mental y Dormir Tranquilo (Estado 0)',
    description:
      'Respiración simétrica (5s - 5s - 5s) para llevar la mente y el cuerpo a un sueño profundo y reparador.',
    tissue: 'ANIMICO',
    useThreeSteps: false,
    defaultVol: 12,
  },
];

export interface ReflexZoneMapItem {
  id: string;
  label: string;
  shortLabel: string;
  icon: string;
  cardId: string;
  tissue: TissueTargetId;
  footPoint: { cx: number; cy: number; title: string; howTo: string };
  earPoint: { cx: number; cy: number; title: string; howTo: string };
  bodyPoint: { cx: number; cy: number; title: string; howTo: string };
  pathwayExplanation: string;
}

export const INTERACTIVE_REFLEX_ZONES: ReflexZoneMapItem[] = [
  {
    id: 'zona_liquidos',
    label: '💧 Pies / Tobillos Hinchados (Líquidos)',
    shortLabel: 'Líquidos',
    icon: '💧',
    cardId: 'liquidos',
    tissue: 'LINFATICO_AGUA',
    footPoint: {
      cx: 100,
      cy: 118,
      title: 'Centro de la Planta del Pie (Punto Riñón / Agua)',
      howTo: 'Apoya el pulgar suave en el huequito del centro de la planta del pie sin hacer doler.',
    },
    earPoint: {
      cx: 102,
      cy: 68,
      title: 'Parte Alta de la Oreja (Cuenco Superior)',
      howTo: 'El casco cubre toda la oreja y estimula la rama nerviosa que relaja la presión de líquidos.',
    },
    bodyPoint: {
      cx: 118,
      cy: 192,
      title: '4 Dedos Arriba del Tobillo Interno',
      howTo: 'Acaricia muy suave desde el tobillo hacia la rodilla como subiendo el agua.',
    },
    pathwayExplanation:
      'Al combinar el sonido suave con el vaso de agua que tomaste y una caricia desde el tobillo hacia arriba, el líquido retenido vuelve a circular sin agujas ni dolor.',
  },
  {
    id: 'zona_remedio',
    label: '💊 Estómago y Apoyo al Remedio',
    shortLabel: 'Remedios',
    icon: '💊',
    cardId: 'remedio',
    tissue: 'MUSCULAR',
    footPoint: {
      cx: 102,
      cy: 96,
      title: 'Arco Medio de la Planta (Plexo Solar y Digestión)',
      howTo: 'Masajea en círculos suaves justo debajo de la almohadilla del pie.',
    },
    earPoint: {
      cx: 96,
      cy: 106,
      title: 'Concha Central de la Oreja (Nervio Vago)',
      howTo: 'La vibración del casco en el centro de la oreja le avisa al estómago y a las arterias que se relajen.',
    },
    bodyPoint: {
      cx: 100,
      cy: 98,
      title: 'Boca del Estómago / Abdomen Alto',
      howTo: 'Pon tu mano abierta dando calorcito sobre la guatita para que el remedio se absorba sin nervios.',
    },
    pathwayExplanation:
      'Cuando el nervio que baja del oído al abdomen entra en calma, los vasos sanguíneos se abren y tu medicamento llega mejor a donde debe actuar.',
  },
  {
    id: 'zona_rodillas_huesos',
    label: '🦴 Rodillas, Cadera y Espalda',
    shortLabel: 'Huesos',
    icon: '🦴',
    cardId: 'huesos',
    tissue: 'OSEO',
    footPoint: {
      cx: 74,
      cy: 155,
      title: 'Borde Externo y Talón del Pie (Columna y Rodilla)',
      howTo: 'Acaricia el borde externo del pie y el talón con la palma de la mano.',
    },
    earPoint: {
      cx: 118,
      cy: 95,
      title: 'Curva Interna de la Oreja (Eje de Columna y Rodillas)',
      howTo: 'Usa el modo "Con Tapones debajo del Casco" para que el micro-pulso viaje directo por el hueso.',
    },
    bodyPoint: {
      cx: 82,
      cy: 162,
      title: 'Rodillas, Cadera o Cintura',
      howTo: 'Envuelve tu rodilla o cintura con tus dos manos dándole calor quieto.',
    },
    pathwayExplanation:
      'El sonido grave de 52 Hz con pequeños descansos de inercia (6+1) transmite una micro-vibración reconfortante a través del tejido sólido y las articulaciones.',
  },
  {
    id: 'zona_nervios_cabeza',
    label: '⚡ Cabeza, Nervios y Presión',
    shortLabel: 'Nervios',
    icon: '⚡',
    cardId: 'nervios',
    tissue: 'NERVIOSO',
    footPoint: {
      cx: 118,
      cy: 42,
      title: 'Yema del Dedo Gordo del Pie (Calma Cerebral)',
      howTo: 'Aprieta muy suavecito la yema del dedo gordo del pie durante unos segundos.',
    },
    earPoint: {
      cx: 82,
      cy: 132,
      title: 'Trago y Lóbulo de la Oreja (Freno del Estrés)',
      howTo: 'Deja el volumen muy bajito (12%) y bota el aire largo durante 7 segundos.',
    },
    bodyPoint: {
      cx: 100,
      cy: 64,
      title: 'Costado del Cuello y Centro del Pecho',
      howTo: 'Apoya tu mano abierta en el pecho sintiendo cómo baja la velocidad del corazón.',
    },
    pathwayExplanation:
      'Al exhalar el doble de lento de lo que inhalas, activas el freno natural del corazón y apagas la sensación de angustia o alarma.',
  },
  {
    id: 'zona_corazon_dormir',
    label: '🌿 Pecho, Paz y Buen Dormir',
    shortLabel: 'Dormir',
    icon: '🌿',
    cardId: 'dormir',
    tissue: 'ANIMICO',
    footPoint: {
      cx: 95,
      cy: 75,
      title: 'Almohadilla Superior del Pie (Centro del Pecho)',
      howTo: 'Frota suavemente la almohadilla superior del pie antes de acostarte.',
    },
    earPoint: {
      cx: 98,
      cy: 118,
      title: 'Centro Profundo de la Oreja (Reposo Total)',
      howTo: 'Con poca luz y un aroma suave, escucha con los ojos cerrados.',
    },
    bodyPoint: {
      cx: 100,
      cy: 78,
      title: 'Centro del Pecho (Corazón y Pulmones en Estado 0)',
      howTo: 'Cruza tus dos manos sobre el pecho y respira parejo: 5 segundos tomar, 5 mantener, 5 botar.',
    },
    pathwayExplanation:
      'Sincroniza el ritmo de tus pulmones y tu corazón en simetría perfecta (5s - 5s - 5s) para entrar en un sueño profundo y reparador.',
  },
];

const SEVEN_STEP_ENVELOPE_WEIGHTS = [0.55, 0.72, 0.64, 0.92, 0.78, 1.0, 0.08];

const NATURAL_SOUND_DESCRIPTIONS: Record<
  NaturalSoundLayerMode,
  { icon: string; shortLabel: string; title: string; howItWorks: string }
> = {
  AGUA_RIO: {
    icon: '🌊',
    shortLabel: 'Río',
    title: 'Agua de Río Continua',
    howItWorks:
      'Filtra ruido rosa matemático en banda armónica con la portadora izquierda (2 × f_L). Ideal para acompañar drenaje de líquidos y relajar la rigidez muscular.',
  },
  LLUVIA_CALMA: {
    icon: '🌧️',
    shortLabel: 'Lluvia',
    title: 'Lluvia Suave Nocturna',
    howItWorks:
      'Centra el espectro en 440 Hz con baja resonancia (Q = 0.75) para enmascarar ruidos externos y facilitar el sueño profundo.',
  },
  CUENCO_TIBIO: {
    icon: '🔔',
    shortLabel: 'Cuenco',
    title: 'Cuenco Tibio Armónico (Quinta 3:2)',
    howItWorks:
      'Suma un oscilador sinusoidal puro a 1.5 × f_L que envuelve el batido binaural con sensación térmica cálida.',
  },
  SOLO_TONO: {
    icon: '🔇',
    shortLabel: 'Tono Puro',
    title: 'Solo Tono Binaural Base',
    howItWorks:
      'Desactiva el acompañamiento ambiental dejando únicamente las dos frecuencias portadoras puras (Izquierda / Derecha) y el ciclo 6+1.',
  },
};

export function validarParametrosLaboratorio(spec: VerifiedLabTissueSpec): boolean {
  if (spec.verifiedInLab !== true) return false;
  if (spec.carrierLeftHz <= 0 || spec.carrierRightHz <= 0) return false;
  const computedDelta = Number(Math.abs(spec.carrierLeftHz - spec.carrierRightHz).toFixed(2));
  return Math.abs(computedDelta - spec.deltaTargetHz) < 0.05;
}

export const ArmoniaCineticaBioView: React.FC<ArmoniaCineticaBioViewProps> = ({
  onNavigateTab,
}) => {
  // Controles de menús compactos y paneles desplegables (Cerrados por defecto para no tapar la vista principal)
  const [isCompactMenuExpanded, setIsCompactMenuExpanded] = useState<boolean>(true);
  const [openAccordion, setOpenAccordion] = useState<
    'EXPLICACION' | 'MAPA_REFLEJO' | 'PREPARACION' | 'AUDITORIA' | null
  >('EXPLICACION');

  const [selectedCardId, setSelectedCardId] = useState<string>('remedio');
  const [selectedTissueId, setSelectedTissueId] = useState<TissueTargetId>('MUSCULAR');
  const [isSequential45Min, setIsSequential45Min] = useState<boolean>(true);
  const [activeReflexZoneId, setActiveReflexZoneId] = useState<string>('zona_remedio');

  const [couplingMode, setCouplingMode] =
    useState<EarplugCouplingMode>('SIN_TAPONES_AIRE');
  const [naturalSoundMode, setNaturalSoundMode] =
    useState<NaturalSoundLayerMode>('AGUA_RIO');
  const [delayDirection, setDelayDirection] = useState<
    'RIGHT_CONTAINS_FIRST' | 'LEFT_CONTAINS_FIRST'
  >('RIGHT_CONTAINS_FIRST');

  // Estado de audio y temporizadores
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [volumePct, setVolumePct] = useState<number>(12);
  const [elapsedSessionSec, setElapsedSessionSec] = useState<number>(0);
  const [breathCycleElapsedSec, setBreathCycleElapsedSec] = useState<number>(0);

  // Referencias Web Audio API
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscLeftRef = useRef<OscillatorNode | null>(null);
  const oscRightRef = useRef<OscillatorNode | null>(null);
  const delayLeftRef = useRef<DelayNode | null>(null);
  const delayRightRef = useRef<DelayNode | null>(null);
  const membraneDamperFilterRef = useRef<BiquadFilterNode | null>(null);
  const pulseEnvelopeGainRef = useRef<GainNode | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);

  const waterNoiseSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const waterFilterRef = useRef<BiquadFilterNode | null>(null);
  const waterGainRef = useRef<GainNode | null>(null);
  const bowlOscRef = useRef<OscillatorNode | null>(null);
  const bowlGainRef = useRef<GainNode | null>(null);

  const currentPhase1to3 = useMemo(() => {
    if (!isSequential45Min) return 1;
    if (elapsedSessionSec < 900) return 1;
    if (elapsedSessionSec < 1800) return 2;
    return 3;
  }, [isSequential45Min, elapsedSessionSec]);

  const effectiveTissueId: TissueTargetId = useMemo(() => {
    if (!isSequential45Min) return selectedTissueId;
    if (currentPhase1to3 === 1) {
      return selectedCardId === 'liquidos' ? 'LINFATICO_AGUA' : 'MUSCULAR';
    }
    if (currentPhase1to3 === 2) return 'NERVIOSO';
    return 'ANIMICO';
  }, [isSequential45Min, selectedTissueId, currentPhase1to3, selectedCardId]);

  const activeSpec = VERIFIED_LAB_TISSUES[effectiveTissueId];
  const activeCard = useMemo(
    () =>
      ELDERLY_FRIENDLY_CARDS.find((c) => c.id === selectedCardId) ||
      ELDERLY_FRIENDLY_CARDS[0],
    [selectedCardId]
  );
  const isLabVerified = useMemo(() => validarParametrosLaboratorio(activeSpec), [activeSpec]);

  const activeReflexZone = useMemo(
    () =>
      INTERACTIVE_REFLEX_ZONES.find((z) => z.id === activeReflexZoneId) ||
      INTERACTIVE_REFLEX_ZONES[0],
    [activeReflexZoneId]
  );

  const quadratureDelaySec = useMemo(() => {
    return Number((1 / (4 * activeSpec.carrierRightHz)).toFixed(6));
  }, [activeSpec.carrierRightHz]);

  const totalBreathCycleSec =
    activeSpec.inhaleSec + activeSpec.holdSec + activeSpec.exhaleSec;

  const currentStep1to7 = useMemo(() => {
    const stepDurationSec = totalBreathCycleSec / 7;
    const t = breathCycleElapsedSec % totalBreathCycleSec;
    return Math.min(7, Math.floor(t / stepDurationSec) + 1);
  }, [breathCycleElapsedSec, totalBreathCycleSec]);

  const liveHeartBpm = useMemo(() => {
    const startBpm = 76;
    const targetBpm = activeSpec.athleteBaseBpm;
    const calmFactor = Math.min(1, elapsedSessionSec / 180);
    const breathMod = isPlaying ? Math.sin(breathCycleElapsedSec * 0.5) * 1.5 : 0;
    return Math.round(startBpm - (startBpm - targetBpm) * calmFactor + breathMod);
  }, [elapsedSessionSec, activeSpec.athleteBaseBpm, isPlaying, breathCycleElapsedSec]);

  const breathGuide = useMemo(() => {
    const t = breathCycleElapsedSec % totalBreathCycleSec;
    if (t < activeSpec.inhaleSec) {
      const progress = t / activeSpec.inhaleSec;
      const remaining = Math.ceil(activeSpec.inhaleSec - t);
      return {
        phaseName: 'INHALA',
        bigTitle: '1. TOMA AIRE SUAVE',
        subText: 'Inhala tranquilo por la nariz...',
        remainingSec: remaining,
        circleScale: 0.65 + progress * 0.35,
        glowColor: 'rgba(34,211,238,0.55)',
      };
    }
    if (t < activeSpec.inhaleSec + activeSpec.holdSec) {
      const tHold = t - activeSpec.inhaleSec;
      const remaining = Math.ceil(activeSpec.holdSec - tHold);
      return {
        phaseName: 'MANTÉN',
        bigTitle: '2. MANTÉN EL AIRE',
        subText: 'Quédate en calma unos segundos...',
        remainingSec: remaining,
        circleScale: 1.0,
        glowColor: 'rgba(251,191,36,0.55)',
      };
    }
    const tExhale = t - (activeSpec.inhaleSec + activeSpec.holdSec);
    const progress = tExhale / activeSpec.exhaleSec;
    const remaining = Math.ceil(activeSpec.exhaleSec - tExhale);
    return {
      phaseName: 'EXHALA',
      bigTitle: '3. BOTA EL AIRE DESPACIO',
      subText: 'Suelta el cansancio y relaja el cuerpo...',
      remainingSec: remaining,
      circleScale: 1.0 - progress * 0.35,
      glowColor: 'rgba(16,185,129,0.55)',
    };
  }, [breathCycleElapsedSec, totalBreathCycleSec, activeSpec]);

  const stopAudioEngine = () => {
    try {
      if (oscLeftRef.current) {
        oscLeftRef.current.stop();
        oscLeftRef.current.disconnect();
        oscLeftRef.current = null;
      }
      if (oscRightRef.current) {
        oscRightRef.current.stop();
        oscRightRef.current.disconnect();
        oscRightRef.current = null;
      }
      if (waterNoiseSourceRef.current) {
        waterNoiseSourceRef.current.stop();
        waterNoiseSourceRef.current.disconnect();
        waterNoiseSourceRef.current = null;
      }
      if (bowlOscRef.current) {
        bowlOscRef.current.stop();
        bowlOscRef.current.disconnect();
        bowlOscRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    } catch {
      // ignore stop errors
    }
    setIsPlaying(false);
  };

  const startAudioEngine = () => {
    if (!isLabVerified) return;
    stopAudioEngine();

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const masterGain = ctx.createGain();
      const maxGainCap = couplingMode === 'CON_TAPONES_HUESO_BOBINA' ? 0.52 : 0.32;
      const scaleMultiplier = couplingMode === 'CON_TAPONES_HUESO_BOBINA' ? 0.38 : 0.25;
      const safeGain = Math.max(0.005, Math.min(maxGainCap, (volumePct / 100) * scaleMultiplier));
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(safeGain, ctx.currentTime + 0.6);
      masterGain.connect(ctx.destination);
      masterGainRef.current = masterGain;

      const damperFilter = ctx.createBiquadFilter();
      damperFilter.type = 'lowpass';
      const cutoffHz =
        couplingMode === 'CON_TAPONES_HUESO_BOBINA'
          ? Math.max(90, activeSpec.carrierLeftHz + 18)
          : 1200;
      damperFilter.frequency.setValueAtTime(cutoffHz, ctx.currentTime);
      damperFilter.Q.setValueAtTime(
        couplingMode === 'CON_TAPONES_HUESO_BOBINA' ? 1.8 : 0.707,
        ctx.currentTime
      );
      damperFilter.connect(masterGain);
      membraneDamperFilterRef.current = damperFilter;

      const pulseEnvelope = ctx.createGain();
      pulseEnvelope.gain.setValueAtTime(0.8, ctx.currentTime);
      pulseEnvelope.connect(damperFilter);
      pulseEnvelopeGainRef.current = pulseEnvelope;

      const delayL = ctx.createDelay(0.1);
      const delayR = ctx.createDelay(0.1);
      const leftOffset =
        delayDirection === 'RIGHT_CONTAINS_FIRST' ? quadratureDelaySec : 0.0;
      const rightOffset =
        delayDirection === 'LEFT_CONTAINS_FIRST' ? quadratureDelaySec : 0.0;
      delayL.delayTime.setValueAtTime(leftOffset, ctx.currentTime);
      delayR.delayTime.setValueAtTime(rightOffset, ctx.currentTime);
      delayLeftRef.current = delayL;
      delayRightRef.current = delayR;

      const oscL = ctx.createOscillator();
      const panL = ctx.createStereoPanner();
      oscL.type = 'sine';
      oscL.frequency.setValueAtTime(activeSpec.carrierLeftHz, ctx.currentTime);
      panL.pan.setValueAtTime(-1.0, ctx.currentTime);
      oscL.connect(delayL);
      delayL.connect(panL);
      panL.connect(pulseEnvelope);

      const oscR = ctx.createOscillator();
      const panR = ctx.createStereoPanner();
      oscR.type = 'sine';
      oscR.frequency.setValueAtTime(activeSpec.carrierRightHz, ctx.currentTime);
      panR.pan.setValueAtTime(1.0, ctx.currentTime);
      oscR.connect(delayR);
      delayR.connect(panR);
      panR.connect(pulseEnvelope);

      const bufferSize = ctx.sampleRate * 4;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        b3 = 0,
        b4 = 0,
        b5 = 0,
        b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.035;
        b6 = white * 0.115926;
      }

      const waterNoise = ctx.createBufferSource();
      waterNoise.buffer = noiseBuffer;
      waterNoise.loop = true;

      const waterFilter = ctx.createBiquadFilter();
      waterFilter.type = 'bandpass';
      waterFilter.frequency.setValueAtTime(
        naturalSoundMode === 'AGUA_RIO'
          ? Math.max(240, activeSpec.carrierLeftHz * 2)
          : 440,
        ctx.currentTime
      );
      waterFilter.Q.setValueAtTime(
        naturalSoundMode === 'AGUA_RIO' ? 1.4 : 0.75,
        ctx.currentTime
      );

      const waterGain = ctx.createGain();
      const initialWaterGain =
        naturalSoundMode === 'AGUA_RIO'
          ? 0.28
          : naturalSoundMode === 'LLUVIA_CALMA'
          ? 0.22
          : 0.0001;
      waterGain.gain.setValueAtTime(initialWaterGain, ctx.currentTime);

      waterNoise.connect(waterFilter);
      waterFilter.connect(waterGain);
      waterGain.connect(pulseEnvelope);

      const bowlOsc = ctx.createOscillator();
      bowlOsc.type = 'sine';
      bowlOsc.frequency.setValueAtTime(activeSpec.carrierLeftHz * 1.5, ctx.currentTime);
      const bowlGain = ctx.createGain();
      bowlGain.gain.setValueAtTime(
        naturalSoundMode === 'CUENCO_TIBIO' ? 0.14 : 0.0001,
        ctx.currentTime
      );
      bowlOsc.connect(bowlGain);
      bowlGain.connect(pulseEnvelope);

      oscL.start();
      oscR.start();
      waterNoise.start();
      bowlOsc.start();

      oscLeftRef.current = oscL;
      oscRightRef.current = oscR;
      waterNoiseSourceRef.current = waterNoise;
      waterFilterRef.current = waterFilter;
      waterGainRef.current = waterGain;
      bowlOscRef.current = bowlOsc;
      bowlGainRef.current = bowlGain;
      setIsPlaying(true);
    } catch {
      setIsPlaying(true);
    }
  };

  useEffect(() => {
    if (!isPlaying || !audioCtxRef.current) return;
    const ctx = audioCtxRef.current;
    if (oscLeftRef.current) {
      oscLeftRef.current.frequency.setTargetAtTime(activeSpec.carrierLeftHz, ctx.currentTime, 0.25);
    }
    if (oscRightRef.current) {
      oscRightRef.current.frequency.setTargetAtTime(
        activeSpec.carrierRightHz,
        ctx.currentTime,
        0.25
      );
    }
    if (membraneDamperFilterRef.current) {
      const cutoffHz =
        couplingMode === 'CON_TAPONES_HUESO_BOBINA'
          ? Math.max(90, activeSpec.carrierLeftHz + 18)
          : 1200;
      membraneDamperFilterRef.current.frequency.setTargetAtTime(cutoffHz, ctx.currentTime, 0.15);
      membraneDamperFilterRef.current.Q.setTargetAtTime(
        couplingMode === 'CON_TAPONES_HUESO_BOBINA' ? 1.8 : 0.707,
        ctx.currentTime,
        0.15
      );
    }
    if (waterFilterRef.current && waterGainRef.current) {
      const targetFreq =
        naturalSoundMode === 'AGUA_RIO'
          ? Math.max(240, activeSpec.carrierLeftHz * 2)
          : 440;
      const targetQ = naturalSoundMode === 'AGUA_RIO' ? 1.4 : 0.75;
      const targetWaterGain =
        naturalSoundMode === 'AGUA_RIO'
          ? 0.28
          : naturalSoundMode === 'LLUVIA_CALMA'
          ? 0.22
          : 0.0001;
      waterFilterRef.current.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.2);
      waterFilterRef.current.Q.setTargetAtTime(targetQ, ctx.currentTime, 0.2);
      waterGainRef.current.gain.setTargetAtTime(targetWaterGain, ctx.currentTime, 0.2);
    }
    if (bowlOscRef.current && bowlGainRef.current) {
      bowlOscRef.current.frequency.setTargetAtTime(
        activeSpec.carrierLeftHz * 1.5,
        ctx.currentTime,
        0.25
      );
      bowlGainRef.current.gain.setTargetAtTime(
        naturalSoundMode === 'CUENCO_TIBIO' ? 0.14 : 0.0001,
        ctx.currentTime,
        0.2
      );
    }
    if (delayLeftRef.current && delayRightRef.current) {
      const leftOffset =
        delayDirection === 'RIGHT_CONTAINS_FIRST' ? quadratureDelaySec : 0.0;
      const rightOffset =
        delayDirection === 'LEFT_CONTAINS_FIRST' ? quadratureDelaySec : 0.0;
      delayLeftRef.current.delayTime.setTargetAtTime(leftOffset, ctx.currentTime, 0.05);
      delayRightRef.current.delayTime.setTargetAtTime(rightOffset, ctx.currentTime, 0.05);
    }
  }, [activeSpec, isPlaying, delayDirection, quadratureDelaySec, couplingMode, naturalSoundMode]);

  useEffect(() => {
    if (!isPlaying || !audioCtxRef.current || !pulseEnvelopeGainRef.current) return;
    const ctx = audioCtxRef.current;
    const weight = SEVEN_STEP_ENVELOPE_WEIGHTS[(currentStep1to7 - 1) % 7];
    const timeConstant = currentStep1to7 === 1 ? 0.04 : 0.18;
    pulseEnvelopeGainRef.current.gain.setTargetAtTime(weight, ctx.currentTime, timeConstant);
  }, [currentStep1to7, isPlaying]);

  useEffect(() => {
    if (!isPlaying || !audioCtxRef.current || !masterGainRef.current) return;
    const ctx = audioCtxRef.current;
    const maxGainCap = couplingMode === 'CON_TAPONES_HUESO_BOBINA' ? 0.52 : 0.32;
    const scaleMultiplier = couplingMode === 'CON_TAPONES_HUESO_BOBINA' ? 0.38 : 0.25;
    const safeGain = Math.max(0.005, Math.min(maxGainCap, (volumePct / 100) * scaleMultiplier));
    masterGainRef.current.gain.setTargetAtTime(safeGain, ctx.currentTime, 0.15);
  }, [volumePct, isPlaying, couplingMode]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setBreathCycleElapsedSec((prev) => prev + 0.1);
      setElapsedSessionSec((prev) => {
        const next = prev + 0.1;
        if (next >= 2700) {
          stopAudioEngine();
          return 2700;
        }
        return next;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [isPlaying]);

  useEffect(() => {
    return () => {
      stopAudioEngine();
    };
  }, []);

  const handleSelectCard = (card: SimpleCardOption) => {
    setSelectedCardId(card.id);
    setSelectedTissueId(card.tissue);
    setIsSequential45Min(card.useThreeSteps);
    setVolumePct(couplingMode === 'CON_TAPONES_HUESO_BOBINA' ? 38 : card.defaultVol);
    setBreathCycleElapsedSec(0);
    setElapsedSessionSec(0);
    const matchingZone = INTERACTIVE_REFLEX_ZONES.find((z) => z.cardId === card.id);
    if (matchingZone) {
      setActiveReflexZoneId(matchingZone.id);
    }
  };

  const handleSelectReflexZone = (zone: ReflexZoneMapItem) => {
    setActiveReflexZoneId(zone.id);
    const matchingCard = ELDERLY_FRIENDLY_CARDS.find((c) => c.id === zone.cardId);
    if (matchingCard) {
      setSelectedCardId(matchingCard.id);
      setSelectedTissueId(zone.tissue);
      setIsSequential45Min(matchingCard.useThreeSteps);
    } else {
      setSelectedTissueId(zone.tissue);
    }
  };

  const handleSelectCouplingMode = (mode: EarplugCouplingMode) => {
    setCouplingMode(mode);
    setVolumePct(mode === 'CON_TAPONES_HUESO_BOBINA' ? 38 : 12);
  };

  const handleJumpToStep = (stepNum: 1 | 2 | 3, fallbackTissue: TissueTargetId) => {
    if (isSequential45Min) {
      setElapsedSessionSec((stepNum - 1) * 900);
      setBreathCycleElapsedSec(0);
    } else {
      setSelectedTissueId(fallbackTissue);
      setBreathCycleElapsedSec(0);
    }
  };

  const handleAdvanceStepButton = () => {
    if (!isSequential45Min) {
      setIsSequential45Min(true);
    }
    if (currentPhase1to3 === 1) {
      setElapsedSessionSec(900);
    } else if (currentPhase1to3 === 2) {
      setElapsedSessionSec(1800);
    } else {
      setElapsedSessionSec(0);
    }
    setBreathCycleElapsedSec(0);
  };

  const formatMinSec = (totalSec: number) => {
    const s = Math.floor(totalSec);
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const firstStepTissue: TissueTargetId =
    selectedCardId === 'liquidos' ? 'LINFATICO_AGUA' : 'MUSCULAR';

  const threeStepsCompact = [
    {
      step: 1 as const,
      shortLabel: firstStepTissue === 'LINFATICO_AGUA' ? '1. Líquidos' : '1. Músculos',
      timeLabel: '0-15m',
      title:
        firstStepTissue === 'LINFATICO_AGUA'
          ? 'Paso 1: Mover Agua y Deshinchar'
          : 'Paso 1: Aflojar Músculos',
      tissue: firstStepTissue,
    },
    {
      step: 2 as const,
      shortLabel: '2. Nervios',
      timeLabel: '15-30m',
      title: 'Paso 2: Calmar Nervios y Dolor',
      tissue: 'NERVIOSO' as TissueTargetId,
    },
    {
      step: 3 as const,
      shortLabel: '3. Estado 0',
      timeLabel: '30-45m',
      title: 'Paso 3: Descanso Profundo',
      tissue: 'ANIMICO' as TissueTargetId,
    },
  ];

  const handleExportSessionLog = () => {
    const payload = {
      modulo: 'Armonía y Estado 0 de Reposo (Meditación Binaural Guiada)',
      fecha: new Date().toISOString(),
      tejido: activeSpec.shortName,
      condicionPreviaAcoplamiento: couplingMode,
      acompanamientoNatural: naturalSoundMode,
      frecuenciaIzquierdaHz: activeSpec.carrierLeftHz,
      frecuenciaDerechaHz: activeSpec.carrierRightHz,
      diferenciaHz: activeSpec.deltaTargetHz,
      desfaseInterauralSegundos: quadratureDelaySec,
      modoContencion: delayDirection,
      cicloInterno: '6 pasos activos + 1 paso de descanso (impulso suave por inercia)',
      volumenPct: volumePct,
      bpmEstimado: liveHeartBpm,
      segundosCompletados: Math.round(elapsedSessionSec),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `descanso_estado_0_${activeSpec.id.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleAccordion = (
    section: 'EXPLICACION' | 'MAPA_REFLEJO' | 'PREPARACION' | 'AUDITORIA'
  ) => {
    setOpenAccordion((prev) => (prev === section ? null : section));
  };

  const activeNaturalDesc = NATURAL_SOUND_DESCRIPTIONS[naturalSoundMode];

  return (
    <div className="space-y-4 pb-10 text-cyan-50">
      {/* ═══════════════════════════════════════════════════════════════════════════
          1° VISTA PRINCIPAL ARRIBA: BOTÓN INICIAR + BARRA COMPACTA DE ICONOS + VISOR DE RESPIRACIÓN Y CORAZÓN
         ═══════════════════════════════════════════════════════════════════════════ */}
      <section className="rounded-3xl bg-gradient-to-b from-slate-900 via-[#040d1a] to-slate-950 border-2 border-emerald-400/80 p-4 sm:p-5 space-y-4 shadow-[0_0_30px_rgba(16,185,129,0.2)]">
        {/* Cabecera Compacta con Estado en Vivo y Botón para Minimizar/Desplegar Opciones */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-400 text-slate-950 font-black text-xs uppercase flex items-center gap-1.5">
              <Headphones className="w-4 h-4" />
              <span>Apoyo Binaural · Estado 0</span>
            </span>
            <span className="text-sm sm:text-base font-black text-white">
              {activeCard.icon} {activeCard.title}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-slate-950 border border-cyan-500/40 text-cyan-300 font-mono text-xs font-bold">
              {activeSpec.carrierLeftHz} / {activeSpec.carrierRightHz} Hz (Δ {activeSpec.deltaTargetHz} Hz)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-rose-500/40 text-rose-300 font-mono text-xs font-bold">
              ❤️ {liveHeartBpm} BPM → {activeSpec.athleteBaseBpm}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-cyan-400/50 text-cyan-200 font-mono text-xs font-black">
              ⏱️ {formatMinSec(elapsedSessionSec)}
            </span>
            <button
              type="button"
              onClick={() => setIsCompactMenuExpanded(!isCompactMenuExpanded)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-mono text-xs font-bold flex items-center gap-1 cursor-pointer"
              title="Desplegar u ocultar la barra de botones de opciones"
            >
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isCompactMenuExpanded ? 'Ocultar Menús' : 'Opciones'}</span>
              {isCompactMenuExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* BARRA PRINCIPAL DE INICIAR + VOLUMEN RÁPIDO (SIEMPRE EN PRIMER PLANO) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-7 flex items-center gap-2">
            {!isPlaying ? (
              <button
                type="button"
                onClick={startAudioEngine}
                className="flex-1 py-4 px-5 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 font-black text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-[0_0_25px_rgba(16,185,129,0.55)] cursor-pointer transition-transform active:scale-98"
              >
                <Play className="w-6 h-6 fill-slate-950 shrink-0" />
                <span>INICIAR SONIDO Y RESPIRACIÓN</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopAudioEngine}
                className="flex-1 py-4 px-5 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-white font-black text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-[0_0_25px_rgba(244,63,94,0.5)] cursor-pointer"
              >
                <Square className="w-6 h-6 fill-white shrink-0" />
                <span>DETENER SONIDO (PAUSAR)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                stopAudioEngine();
                setElapsedSessionSec(0);
                setBreathCycleElapsedSec(0);
              }}
              className="px-3.5 py-4 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              title="Reiniciar contador a 00:00"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">Reiniciar</span>
            </button>
          </div>

          {/* Control compacto de Volumen en la misma fila de Inicio */}
          <div className="lg:col-span-5 rounded-2xl bg-slate-950/90 border border-slate-800 px-3.5 py-2.5 flex items-center gap-3">
            <Volume2 className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="flex-1">
              <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                <span className="text-amber-200">Volumen: {volumePct}%</span>
                <span className="text-slate-400">
                  {couplingMode === 'CON_TAPONES_HUESO_BOBINA'
                    ? '🧲 Tapones (38%)'
                    : '🎧 Aire (12%)'}
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={65}
                step={1}
                value={volumePct}
                onChange={(e) => setVolumePct(Number(e.target.value))}
                className="w-full h-2 accent-emerald-400 cursor-pointer"
                aria-label="Volumen del sonido"
              />
            </div>
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════════════════════════
            MENÚS COMPACTOS AGRUPADOS (SOLO ICONO + ETIQUETA CORTA, DESPLEGABLES)
           ═══════════════════════════════════════════════════════════════════════ */}
        {isCompactMenuExpanded && (
          <div className="rounded-2xl bg-slate-950/90 border border-cyan-500/30 p-3 space-y-2.5">
            {/* FILA 1: OBJETIVO (6 BOTONES PEQUEÑOS CON ICONO + ETIQUETA) */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono font-black text-emerald-300 uppercase mr-1">
                1. Objetivo:
              </span>
              {ELDERLY_FRIENDLY_CARDS.map((card) => {
                const isSelected = selectedCardId === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handleSelectCard(card)}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-emerald-400 text-slate-950 border-white font-black shadow-[0_0_12px_rgba(16,185,129,0.45)]'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                    }`}
                    title={card.title}
                  >
                    <span>{card.icon}</span>
                    <span>{card.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* FILA 2: MODO DE CASCO + SONIDO AMBIENTE + ETAPA 3 PASOS */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-2 pt-2 border-t border-slate-800/80">
              {/* Grupo Acoplamiento (Casco) */}
              <div className="xl:col-span-4 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-mono font-black text-amber-300 uppercase mr-0.5">
                  2. Casco:
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectCouplingMode('SIN_TAPONES_AIRE')}
                  className={`px-2.5 py-1 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer transition-all ${
                    couplingMode === 'SIN_TAPONES_AIRE'
                      ? 'bg-emerald-400 text-slate-950 border-white font-black'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                  title="Audífonos solos sin tapones (vía aérea suave a 12%)"
                >
                  <span>🎧</span>
                  <span>Sin Tapones (12%)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectCouplingMode('CON_TAPONES_HUESO_BOBINA')}
                  className={`px-2.5 py-1 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer transition-all ${
                    couplingMode === 'CON_TAPONES_HUESO_BOBINA'
                      ? 'bg-amber-400 text-slate-950 border-white font-black'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                  title="Tapones en el oído + casco encima (vía ósea y bobina a 38%)"
                >
                  <span>🧲</span>
                  <span>Con Tapones (38%)</span>
                </button>
              </div>

              {/* Grupo Sonido Natural */}
              <div className="xl:col-span-4 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-mono font-black text-sky-300 uppercase mr-0.5">
                  3. Fondo:
                </span>
                {(
                  [
                    { id: 'AGUA_RIO', icon: '🌊', label: 'Río' },
                    { id: 'LLUVIA_CALMA', icon: '🌧️', label: 'Lluvia' },
                    { id: 'CUENCO_TIBIO', icon: '🔔', label: 'Cuenco' },
                    { id: 'SOLO_TONO', icon: '🔇', label: 'Tono' },
                  ] as { id: NaturalSoundLayerMode; icon: string; label: string }[]
                ).map((item) => {
                  const active = naturalSoundMode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setNaturalSoundMode(item.id)}
                      className={`px-2.5 py-1 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer transition-all ${
                        active
                          ? 'bg-sky-400 text-slate-950 border-white font-black'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      <span>{item.icon}</span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Grupo Secuencia de 3 Pasos */}
              <div className="xl:col-span-4 flex flex-wrap items-center gap-1">
                <span className="text-[11px] font-mono font-black text-cyan-300 uppercase mr-0.5">
                  4. Fase:
                </span>
                {threeStepsCompact.map((st) => {
                  const isCurrent =
                    (isSequential45Min && currentPhase1to3 === st.step) ||
                    (!isSequential45Min && selectedTissueId === st.tissue);
                  return (
                    <button
                      key={st.step}
                      type="button"
                      onClick={() => handleJumpToStep(st.step, st.tissue)}
                      className={`px-2 py-1 rounded-xl border text-[11px] font-bold cursor-pointer transition-all ${
                        isCurrent
                          ? 'bg-cyan-400 text-slate-950 border-white font-black'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                      title={`${st.title} (${st.timeLabel})`}
                    >
                      {st.shortLabel}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={handleAdvanceStepButton}
                  className="px-2 py-1 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/60 text-amber-200 text-[11px] font-black flex items-center gap-0.5 cursor-pointer"
                  title="Saltar al siguiente paso de 15 minutos"
                >
                  <FastForward className="w-3 h-3" />
                  <span>Sig.</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════════
            VISOR CENTRAL DESPEJADO: ESFERA DE RESPIRACIÓN + PULMONES Y CORAZÓN EN VIVO
           ═══════════════════════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          {/* Esfera de Respiración Guiada (7 columnas) */}
          <div className="md:col-span-7 rounded-2xl bg-slate-950/90 border border-cyan-500/40 p-4 flex flex-col items-center justify-center text-center">
            <div className="relative w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-dashed border-cyan-500/30" />
              <div
                style={{
                  transform: `scale(${isPlaying ? breathGuide.circleScale : 0.85})`,
                  boxShadow: isPlaying
                    ? `0 0 40px ${breathGuide.glowColor}`
                    : '0 0 18px rgba(34,211,238,0.18)',
                }}
                className="w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-gradient-to-br from-cyan-500/30 via-teal-500/25 to-emerald-500/30 border-2 border-cyan-300 flex flex-col items-center justify-center p-3 transition-transform duration-300 ease-out"
              >
                <div className="text-sm sm:text-lg font-black text-white leading-tight">
                  {isPlaying ? breathGuide.bigTitle : 'PULSA INICIAR ARRIBA'}
                </div>

                {isPlaying ? (
                  <div className="text-3xl sm:text-4xl font-mono font-black text-amber-300 my-1">
                    {breathGuide.remainingSec} s
                  </div>
                ) : (
                  <div className="text-xs font-bold text-emerald-300 my-1.5">
                    Inhalar {activeSpec.inhaleSec}s · Mantener {activeSpec.holdSec}s · Exhalar{' '}
                    {activeSpec.exhaleSec}s
                  </div>
                )}

                <div className="text-[11px] sm:text-xs text-slate-100 leading-snug max-w-[165px]">
                  {isPlaying ? breathGuide.subText : 'Guía visual sincronizada con ambos oídos'}
                </div>
              </div>
            </div>

            {/* Indicador visual compacto de los 7 pasos (6 activos + 1 descanso) */}
            <div className="mt-3 flex items-center gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7].map((step) => {
                const isCurrent = isPlaying && currentStep1to7 === step;
                return (
                  <span
                    key={step}
                    className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold border ${
                      isCurrent
                        ? step === 7
                          ? 'bg-amber-400 text-slate-950 border-white font-black'
                          : 'bg-cyan-400 text-slate-950 border-white font-black'
                        : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}
                  >
                    {step === 7 ? '7·Reposo' : `P${step}`}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Monitor en Vivo de Pulmones y Corazón (5 columnas) */}
          <div className="md:col-span-5 rounded-2xl bg-slate-950/95 border border-rose-500/40 p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div className="flex items-center gap-1.5 text-rose-300 font-black text-xs uppercase">
                <Activity className="w-4 h-4 text-rose-400 animate-pulse" />
                <span>Pulmones y Corazón en Vivo</span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-200 font-mono text-[11px] font-black">
                ❤️ {liveHeartBpm} BPM
              </span>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center">
              <svg
                viewBox="0 0 220 150"
                className="w-full max-w-[185px] h-auto"
                aria-label="Monitor de Pulmones y Corazón en Estado 0"
              >
                <path
                  d="M110,12 L110,45 M110,45 L82,68 M110,45 L138,68"
                  stroke="#67e8f9"
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                />
                <g
                  style={{
                    transform: `scale(${isPlaying ? breathGuide.circleScale : 0.88})`,
                    transformOrigin: '110px 85px',
                    transition: 'transform 300ms ease-out',
                  }}
                >
                  <path
                    d="M96,42 C62,38 40,65 38,105 C36,128 58,136 86,130 C95,128 98,115 96,42 Z"
                    fill="rgba(34,211,238,0.22)"
                    stroke="#22d3ee"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M124,42 C158,38 180,65 182,105 C184,128 162,136 134,130 C125,128 122,115 124,42 Z"
                    fill="rgba(34,211,238,0.22)"
                    stroke="#22d3ee"
                    strokeWidth="2.5"
                  />
                </g>
                <g
                  style={{
                    transform: `scale(${isPlaying && currentStep1to7 !== 7 ? 1.08 : 0.96})`,
                    transformOrigin: '112px 96px',
                    transition: 'transform 220ms ease-in-out',
                  }}
                >
                  <circle cx="112" cy="96" r="24" fill="rgba(244,63,94,0.22)" />
                  <path
                    d="M112,114 C112,114 92,98 92,84 C92,76 99,70 106,72 C109,73 112,77 112,77 C112,77 115,73 118,72 C125,70 132,76 132,84 C132,98 112,114 112,114 Z"
                    fill="#f43f5e"
                    stroke="#fda4af"
                    strokeWidth="2"
                  />
                </g>
              </svg>

              <div className="text-center text-[11px] text-slate-300">
                Meta de reposo: <strong className="text-emerald-300">{activeSpec.athleteBaseBpm} BPM</strong> · Ciclo{' '}
                <strong className="text-cyan-300">{activeSpec.ratioLabel}</strong>
              </div>
            </div>

            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('pepe')}
                className="w-full py-2 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/60 text-rose-200 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <span>🫀 Ver Fisiología 3D</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════════
          2° ABAJO: SECCIONES DESPLEGABLES AGRUPADAS (QUÉ HACE Y CÓMO USARLO SEGÚN LAS OPCIONES ELEGIDAS)
         ═══════════════════════════════════════════════════════════════════════════ */}
      <div className="space-y-3">
        {/* DESPLEGABLE 1 (ABIERTO POR DEFECTO ABAJO): EXPLICACIÓN DE QUÉ HACE Y CÓMO USARLO SEGÚN TUS OPCIONES */}
        <section className="rounded-2xl bg-slate-900/95 border border-emerald-500/50 overflow-hidden shadow-lg">
          <button
            type="button"
            onClick={() => toggleAccordion('EXPLICACION')}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-slate-800/60 cursor-pointer transition"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Info className="w-5 h-5 text-emerald-400 shrink-0" />
              <span className="text-sm sm:text-base font-black text-white">
                ¿Qué hacen las opciones que elegiste y cómo usarlas paso a paso?
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-bold">
                {activeCard.icon} {activeCard.shortLabel} +{' '}
                {couplingMode === 'CON_TAPONES_HUESO_BOBINA' ? '🧲 Con Tapones' : '🎧 Sin Tapones'} +{' '}
                {activeNaturalDesc.icon} {activeNaturalDesc.shortLabel}
              </span>
            </div>
            {openAccordion === 'EXPLICACION' ? (
              <ChevronUp className="w-5 h-5 text-emerald-300 shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-emerald-300 shrink-0" />
            )}
          </button>

          {openAccordion === 'EXPLICACION' && (
            <div className="p-4 sm:p-5 border-t border-slate-800 grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs sm:text-sm">
              {/* Tarjeta 1: Qué hace el Objetivo elegido */}
              <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-2">
                <div className="text-emerald-300 font-black uppercase flex items-center gap-1.5">
                  <span>{activeCard.icon}</span>
                  <span>1. Qué hace «{activeCard.shortLabel}»</span>
                </div>
                <p className="text-slate-200 leading-relaxed">{activeCard.description}</p>
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-cyan-200">
                  <strong>Frecuencia activa:</strong> Oído Izquierdo {activeSpec.carrierLeftHz} Hz ·
                  Oído Derecho {activeSpec.carrierRightHz} Hz (Diferencia binaural:{' '}
                  {activeSpec.deltaTargetHz} Hz).
                </div>
                <p className="text-xs text-emerald-200/90 leading-relaxed">
                  💊 <strong>Apoyo:</strong> {activeSpec.medicineHelpSimple}
                </p>
              </div>

              {/* Tarjeta 2: Cómo usar los Audífonos y el Fondo elegido */}
              <div className="p-4 rounded-xl bg-slate-950 border border-amber-500/40 space-y-2">
                <div className="text-amber-300 font-black uppercase flex items-center gap-1.5">
                  <Headphones className="w-4 h-4" />
                  <span>
                    2. Cómo actúa el Casco (
                    {couplingMode === 'CON_TAPONES_HUESO_BOBINA'
                      ? 'Con Tapones 38%'
                      : 'Sin Tapones 12%'}
                    )
                  </span>
                </div>
                {couplingMode === 'CON_TAPONES_HUESO_BOBINA' ? (
                  <p className="text-slate-200 leading-relaxed">
                    <strong>Modo Con Tapones + Casco (38%):</strong> Te colocas tapones suaves en los
                    oídos y encima los audífonos de casco. El sistema activa un filtro pasa-bajos (
                    {Math.max(90, activeSpec.carrierLeftHz + 18)} Hz) que elimina el brillo agudo y
                    concentra el pulso electromagnético y mecánico en el hueso y tejido sólido.
                  </p>
                ) : (
                  <p className="text-slate-200 leading-relaxed">
                    <strong>Modo Sin Tapones (12%):</strong> Usas solo los audífonos de casco a
                    volumen muy bajito (como un susurro). El sonido entra por vía aérea sin tensar el
                    tímpano, ideal para calmar nervios y conciliar el sueño.
                  </p>
                )}
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-sky-200">
                  <strong>
                    {activeNaturalDesc.icon} Fondo «{activeNaturalDesc.title}»:
                  </strong>{' '}
                  {activeNaturalDesc.howItWorks}
                </div>
              </div>

              {/* Tarjeta 3: Cómo colocar tus manos y respirar */}
              <div className="p-4 rounded-xl bg-slate-950 border border-cyan-500/40 space-y-2">
                <div className="text-cyan-300 font-black uppercase flex items-center gap-1.5">
                  <Hand className="w-4 h-4" />
                  <span>3. Cómo colocar tus manos ahora</span>
                </div>
                <p className="text-slate-200 leading-relaxed">{activeSpec.handInstructionSimple}</p>

                {effectiveTissueId === 'LINFATICO_AGUA' &&
                  VERIFIED_LAB_TISSUES.LINFATICO_AGUA.waterPointsSimple && (
                    <div className="space-y-1.5 pt-1">
                      {VERIFIED_LAB_TISSUES.LINFATICO_AGUA.waterPointsSimple.map((pt, idx) => (
                        <div
                          key={idx}
                          className="p-2 rounded-lg bg-sky-950/60 border border-sky-500/30 text-xs"
                        >
                          <div className="font-bold text-sky-300">{pt.place}</div>
                          <div className="text-slate-200">{pt.howTo}</div>
                        </div>
                      ))}
                    </div>
                  )}

                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-amber-200">
                  <strong>Ritmo respiratorio ({activeSpec.ratioLabel}):</strong> Toma aire{' '}
                  {activeSpec.inhaleSec}s, mantén {activeSpec.holdSec}s y bota suave durante{' '}
                  {activeSpec.exhaleSec}s.
                </div>
              </div>
            </div>
          )}
        </section>

        {/* DESPLEGABLE 2: MAPA INTERACTIVO DE PUNTOS REFLEJOS (PIE, OREJA Y CUERPO) */}
        <section className="rounded-2xl bg-slate-900/95 border border-teal-500/40 overflow-hidden shadow-lg">
          <button
            type="button"
            onClick={() => toggleAccordion('MAPA_REFLEJO')}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-slate-800/60 cursor-pointer transition"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Footprints className="w-5 h-5 text-teal-400 shrink-0" />
              <span className="text-sm sm:text-base font-black text-white">
                Mapa Visual de 3 Puntos Reflejos (Planta del Pie · Oreja · Cuerpo)
              </span>
              <span className="px-2 py-0.5 rounded-full bg-teal-500/20 border border-teal-400/40 text-teal-200 text-xs font-bold">
                {activeReflexZone.icon} {activeReflexZone.shortLabel}
              </span>
            </div>
            {openAccordion === 'MAPA_REFLEJO' ? (
              <ChevronUp className="w-5 h-5 text-teal-300 shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-teal-300 shrink-0" />
            )}
          </button>

          {openAccordion === 'MAPA_REFLEJO' && (
            <div className="p-4 sm:p-5 border-t border-slate-800 space-y-4">
              {/* Selector compacto de zona */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-mono font-bold text-teal-300 mr-1">
                  Elige zona a iluminar:
                </span>
                {INTERACTIVE_REFLEX_ZONES.map((zone) => {
                  const isSelected = activeReflexZone.id === zone.id;
                  return (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => handleSelectReflexZone(zone)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-teal-400 text-slate-950 border-white font-black'
                          : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      <span>{zone.icon}</span>
                      <span>{zone.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. Planta del Pie */}
                <div className="rounded-xl bg-slate-950 border border-sky-400/40 p-3.5 flex flex-col items-center text-center space-y-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400 text-sky-200 font-black text-[11px] uppercase">
                    1. Planta del Pie
                  </span>
                  <svg viewBox="0 0 200 220" className="w-32 h-36" aria-label="Mapa de la planta del pie">
                    <path
                      d="M78,48 C62,52 55,82 60,122 C64,152 62,188 85,198 C108,206 126,190 128,162 C130,132 142,102 138,68 C134,48 102,42 78,48 Z"
                      fill="rgba(14,116,144,0.22)"
                      stroke="#38bdf8"
                      strokeWidth="3"
                    />
                    <ellipse cx="122" cy="32" rx="12" ry="15" fill="rgba(56,189,248,0.25)" stroke="#38bdf8" strokeWidth="2.5" />
                    <ellipse cx="99" cy="29" rx="8" ry="11" fill="rgba(56,189,248,0.25)" stroke="#38bdf8" strokeWidth="2" />
                    <ellipse cx="81" cy="33" rx="7" ry="10" fill="rgba(56,189,248,0.25)" stroke="#38bdf8" strokeWidth="2" />
                    <ellipse cx="66" cy="40" rx="6" ry="9" fill="rgba(56,189,248,0.25)" stroke="#38bdf8" strokeWidth="2" />
                    <ellipse cx="54" cy="50" rx="5.5" ry="8" fill="rgba(56,189,248,0.25)" stroke="#38bdf8" strokeWidth="2" />
                    <circle
                      cx={activeReflexZone.footPoint.cx}
                      cy={activeReflexZone.footPoint.cy}
                      r="16"
                      fill="rgba(250,204,21,0.3)"
                      className="animate-ping"
                    />
                    <circle
                      cx={activeReflexZone.footPoint.cx}
                      cy={activeReflexZone.footPoint.cy}
                      r="10"
                      fill="#facc15"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                  </svg>
                  <div className="text-xs font-black text-amber-300">
                    {activeReflexZone.footPoint.title}
                  </div>
                  <p className="text-xs text-slate-300">{activeReflexZone.footPoint.howTo}</p>
                </div>

                {/* 2. Oreja bajo el Casco */}
                <div className="rounded-xl bg-slate-950 border border-amber-400/40 p-3.5 flex flex-col items-center text-center space-y-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400 text-amber-200 font-black text-[11px] uppercase">
                    2. Oreja (Bajo el Casco)
                  </span>
                  <svg viewBox="0 0 200 220" className="w-32 h-36" aria-label="Mapa de la oreja">
                    <ellipse
                      cx="100"
                      cy="110"
                      rx="74"
                      ry="92"
                      fill="rgba(251,191,36,0.06)"
                      stroke="rgba(251,191,36,0.45)"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                    />
                    <path
                      d="M72,52 C68,28 118,22 136,52 C152,78 148,128 130,158 C116,180 84,186 74,164 C68,150 74,138 78,128"
                      fill="rgba(251,191,36,0.18)"
                      stroke="#fbbf24"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <path
                      d="M86,68 C106,56 126,74 120,108 C116,128 96,136 86,122"
                      fill="none"
                      stroke="#fcd34d"
                      strokeWidth="2"
                    />
                    <circle
                      cx={activeReflexZone.earPoint.cx}
                      cy={activeReflexZone.earPoint.cy}
                      r="16"
                      fill="rgba(52,211,153,0.35)"
                      className="animate-ping"
                    />
                    <circle
                      cx={activeReflexZone.earPoint.cx}
                      cy={activeReflexZone.earPoint.cy}
                      r="10"
                      fill="#10b981"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                  </svg>
                  <div className="text-xs font-black text-emerald-300">
                    {activeReflexZone.earPoint.title}
                  </div>
                  <p className="text-xs text-slate-300">{activeReflexZone.earPoint.howTo}</p>
                </div>

                {/* 3. Mano en el Cuerpo */}
                <div className="rounded-xl bg-slate-950 border border-emerald-400/40 p-3.5 flex flex-col items-center text-center space-y-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-200 font-black text-[11px] uppercase">
                    3. Mano en el Cuerpo
                  </span>
                  <svg viewBox="0 0 200 220" className="w-32 h-36" aria-label="Mapa del cuerpo">
                    <circle cx="100" cy="30" r="16" fill="rgba(16,185,129,0.22)" stroke="#34d399" strokeWidth="2.5" />
                    <path
                      d="M76,52 L124,52 L142,102 L128,108 L118,74 L118,128 L82,128 L82,74 L72,108 L58,102 Z"
                      fill="rgba(16,185,129,0.2)"
                      stroke="#34d399"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M82,128 L76,202 L94,202 L98,148 L102,148 L106,202 L124,202 L118,128 Z"
                      fill="rgba(16,185,129,0.2)"
                      stroke="#34d399"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                    />
                    <circle
                      cx={activeReflexZone.bodyPoint.cx}
                      cy={activeReflexZone.bodyPoint.cy}
                      r="16"
                      fill="rgba(34,211,238,0.35)"
                      className="animate-ping"
                    />
                    <circle
                      cx={activeReflexZone.bodyPoint.cx}
                      cy={activeReflexZone.bodyPoint.cy}
                      r="10"
                      fill="#22d3ee"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                  </svg>
                  <div className="text-xs font-black text-cyan-300">
                    {activeReflexZone.bodyPoint.title}
                  </div>
                  <p className="text-xs text-slate-300">{activeReflexZone.bodyPoint.howTo}</p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-teal-950/60 border border-teal-400/40 text-xs sm:text-sm text-teal-100">
                🔗 <strong>Conexión de los 3 puntos:</strong> {activeReflexZone.pathwayExplanation}
              </div>
            </div>
          )}
        </section>

        {/* DESPLEGABLE 3: GUÍA DE PREPARACIÓN DEL AMBIENTE (AGUA, AROMA, LUZ Y TAPONES) */}
        <section className="rounded-2xl bg-slate-900/95 border border-amber-500/40 overflow-hidden shadow-lg">
          <button
            type="button"
            onClick={() => toggleAccordion('PREPARACION')}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-slate-800/60 cursor-pointer transition"
          >
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
              <span className="text-sm sm:text-base font-black text-white">
                Guía de Preparación Antes de Iniciar (Agua, Aroma, Poca Luz y Tapones)
              </span>
            </div>
            {openAccordion === 'PREPARACION' ? (
              <ChevronUp className="w-5 h-5 text-amber-300 shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-amber-300 shrink-0" />
            )}
          </button>

          {openAccordion === 'PREPARACION' && (
            <div className="p-4 sm:p-5 border-t border-slate-800 space-y-3 text-xs sm:text-sm">
              <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-400/50 text-emerald-100">
                💡 <strong>Nota importante:</strong> Esta herramienta es una meditación guiada con
                sonidos binaurales para quitar tensión, nervios y rigidez física; acompaña pero nunca
                reemplaza las indicaciones de tu médico.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-sky-500/40 space-y-1">
                  <div className="flex items-center gap-1.5 text-sky-300 font-black">
                    <GlassWater className="w-4 h-4" />
                    <span>1. Vaso de Agua</span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Toma un vaso de agua antes de iniciar. El agua corporal conduce más de 4 veces
                    mejor la vibración acústica que el aire.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-cyan-500/40 space-y-1">
                  <div className="flex items-center gap-1.5 text-cyan-300 font-black">
                    <EyeOff className="w-4 h-4" />
                    <span>2. Baja la Luz</span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Apaga pantallas fuertes y descansa la vista para que tu corteza visual deje de
                    estar en alerta.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-amber-500/40 space-y-1">
                  <div className="flex items-center gap-1.5 text-amber-300 font-black">
                    <Sparkles className="w-4 h-4" />
                    <span>3. Aroma Suave</span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Un aroma suave (lavanda, manzanilla o eucalipto) estimula directamente el sistema
                    límbico hacia el reposo.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-1">
                  <div className="flex items-center gap-1.5 text-emerald-300 font-black">
                    <Magnet className="w-4 h-4" />
                    <span>4. Tapones vs Libre</span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Sin tapones (12%) para calmar nervios y dormir; con tapones bajo el casco (38%)
                    para vía ósea en huesos, músculos y líquidos.
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* DESPLEGABLE 4: AUDITORÍA MATEMÁTICA Y PARÁMETROS DE LABORATORIO */}
        <section className="rounded-2xl bg-slate-900/95 border border-cyan-500/40 overflow-hidden shadow-lg font-mono text-xs">
          <button
            type="button"
            onClick={() => toggleAccordion('AUDITORIA')}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-slate-800/60 cursor-pointer transition"
          >
            <div className="flex items-center gap-2">
              <Code2 className="w-5 h-5 text-cyan-400 shrink-0" />
              <span className="text-xs sm:text-sm font-black text-white">
                Auditoría Matemática LUCT (Portadoras L/R, Desfase Δt de 90° y Ciclo 6+1=7)
              </span>
            </div>
            {openAccordion === 'AUDITORIA' ? (
              <ChevronUp className="w-5 h-5 text-cyan-300 shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-cyan-300 shrink-0" />
            )}
          </button>

          {openAccordion === 'AUDITORIA' && (
            <div className="p-4 sm:p-5 border-t border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDelayDirection(
                      delayDirection === 'RIGHT_CONTAINS_FIRST'
                        ? 'LEFT_CONTAINS_FIRST'
                        : 'RIGHT_CONTAINS_FIRST'
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-slate-950 border border-amber-400 text-amber-300 font-bold cursor-pointer"
                >
                  {delayDirection === 'RIGHT_CONTAINS_FIRST'
                    ? 'Δt Activo: Derecha Contiene (t=0) → Izquierda Suma (+Δt)'
                    : 'Δt Activo: Izquierda Contiene (t=0) → Derecha Suma (+Δt)'}
                </button>

                <button
                  type="button"
                  onClick={handleExportSessionLog}
                  className="px-3 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Descargar JSON</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-cyan-300 font-bold">Portadoras Activas (L / R)</div>
                  <div className="text-sm font-black text-white mt-1">
                    {activeSpec.carrierLeftHz} Hz / {activeSpec.carrierRightHz} Hz (Δf ={' '}
                    {activeSpec.deltaTargetHz} Hz)
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-amber-300 font-bold">Desfase Interaural Δt (90°)</div>
                  <div className="text-sm font-black text-white mt-1">
                    Δt = 1 ÷ (4 × {activeSpec.carrierRightHz}) ={' '}
                    {(quadratureDelaySec * 1000).toFixed(3)} ms
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-emerald-300 font-bold">
                    Pulso Interno (Paso {currentStep1to7} de 7)
                  </div>
                  <div className="text-sm font-black text-white mt-1">
                    {currentStep1to7 === 7
                      ? 'Paso 7: Micro-descanso (8%)'
                      : `Paso ${currentStep1to7}: Amplificación (${Math.round(
                          SEVEN_STEP_ENVELOPE_WEIGHTS[currentStep1to7 - 1] * 100
                        )}%)`}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-purple-300 font-bold">Filtro de Acoplamiento</div>
                  <div className="text-sm font-black text-white mt-1">
                    {couplingMode === 'CON_TAPONES_HUESO_BOBINA'
                      ? `LowPass ${Math.max(90, activeSpec.carrierLeftHz + 18)} Hz (Q=1.8)`
                      : 'LowPass 1200 Hz (Q=0.707)'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
