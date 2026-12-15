/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * CHECKLIST DE MISIÓN EN VIVO (HAMBRE · SED · MADRIGUERA · DESCANSO) + RELOJ VISUAL BASAL
 * - Muestra de un vistazo qué necesidad está pendiente, cuál está persiguiendo ahora el escarabajo,
 *   la causa exacta de la maniobra en curso y el Reloj Interno Basal que desgasta Estómago y Agua
 *   por ciclo de tiempo (Δ = 0) incluso estando estacionado en la Madriguera.
 */

import React from 'react';
import { CheckSquare, Square, Play, AlertTriangle, Sun } from 'lucide-react';
import {
  AGUA_MAX_MASA,
  BasalClockState,
  CaveInvariantTHIDS,
  ESTOMAGO_MAX_MASA,
  LuctPortSnapshot,
  MetabolicMultiplier,
  StructuralTensionValveResult,
} from '../kernel/luct_ports_engine';
import { OdorCaloricExtraction } from '../kernel/luct_odor_grid';
import { FoodGepSyncState } from '../kernel/luct_food_gep_sync';
import { FlightElytraState } from '../kernel/luct_flight_elytra';
import { CaveEntryScototaxisState, PathRing12State } from '../kernel/luct_path_ring12';
import {
  BinocularShadowTriangulation,
  Burrow3D,
  PerceptionFocusLatchState,
  PriorityWaypointState,
} from '../kernel/luct_3d_dotfly_world';

export interface BasalClockDialSvgProps {
  clock: BasalClockState | null | undefined;
  size?: number;
  hambreGate: 0 | 1;
}

/**
 * Reloj visual discreto de 12 marcas (12 × 9 = 108):
 * - Arco exterior: avance del ciclo basal de Estómago (1 vuelta completa = -1 Estómago -> +1 Reserva, Δ = 0).
 * - Arco interior: avance del ciclo basal de Agua (1 vuelta completa = -1 Agua -> +1 Res.Agua, Δ = 0).
 * - Aguja rotatoria acoplada a handAngleDeg (0°..359°).
 */
export const BasalClockDialSvg: React.FC<BasalClockDialSvgProps> = ({
  clock,
  size = 40,
  hambreGate,
}) => {
  const cx = 24;
  const cy = 24;
  const rOuter = 19;
  const rInner = 13.5;
  const cOuter = 2 * Math.PI * rOuter;
  const cInner = 2 * Math.PI * rInner;

  const foodPeriod = Math.max(1, clock?.foodPeriodTicks ?? 36);
  const waterPeriod = Math.max(1, clock?.waterPeriodTicks ?? 48);
  const foodFrac = Math.max(0, Math.min(1, (clock?.foodTickInCycle ?? 0) / foodPeriod));
  const waterFrac = Math.max(0, Math.min(1, (clock?.waterTickInCycle ?? 0) / waterPeriod));
  const angleDeg = clock?.handAngleDeg ?? 0;
  const angleRad = ((angleDeg - 90) * Math.PI) / 180;
  const hx = cx + Math.cos(angleRad) * 14.5;
  const hy = cy + Math.sin(angleRad) * 14.5;
  const pulse = clock?.foodTickPulse === 1;
  const running = Boolean(clock?.running);

  const outerStroke = !running
    ? '#475569'
    : pulse
      ? '#fde047'
      : hambreGate === 1
        ? '#f59e0b'
        : '#34d399';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className="shrink-0 select-none"
      aria-label="Reloj interno metabólico"
    >
      <circle
        cx={cx}
        cy={cy}
        r={22}
        fill="#060A13"
        stroke={pulse ? '#facc15' : running ? '#334155' : '#1e293b'}
        strokeWidth={pulse ? 1.8 : 1.1}
      />

      {/* 12 marcas radiales (reloj de 12 sectores) */}
      {Array.from({ length: 12 }, (_, idx) => {
        const a = ((idx * 30 - 90) * Math.PI) / 180;
        const isCardinal = idx % 3 === 0;
        const r1 = isCardinal ? 16.5 : 17.6;
        const r2 = 20.6;
        const activeMark = clock ? idx === clock.dialSector12 && running : false;
        return (
          <line
            key={idx}
            x1={cx + Math.cos(a) * r1}
            y1={cy + Math.sin(a) * r1}
            x2={cx + Math.cos(a) * r2}
            y2={cy + Math.sin(a) * r2}
            stroke={activeMark ? '#f8fafc' : isCardinal ? '#64748b' : '#334155'}
            strokeWidth={activeMark ? 1.8 : isCardinal ? 1.3 : 0.9}
          />
        );
      })}

      {/* Pistas base */}
      <circle cx={cx} cy={cy} r={rOuter} fill="none" stroke="#111827" strokeWidth={2.4} />
      <circle cx={cx} cy={cy} r={rInner} fill="none" stroke="#0f172a" strokeWidth={1.8} />

      {/* Arco de progreso Estómago (exterior) */}
      <circle
        cx={cx}
        cy={cy}
        r={rOuter}
        fill="none"
        stroke={outerStroke}
        strokeWidth={2.5}
        strokeDasharray={`${(foodFrac * cOuter).toFixed(2)} ${cOuter.toFixed(2)}`}
        transform={`rotate(-90 ${cx} ${cy})`}
        strokeLinecap="butt"
      />

      {/* Arco de progreso Agua (interior) */}
      <circle
        cx={cx}
        cy={cy}
        r={rInner}
        fill="none"
        stroke={running ? '#38bdf8' : '#334155'}
        strokeWidth={1.8}
        strokeDasharray={`${(waterFrac * cInner).toFixed(2)} ${cInner.toFixed(2)}`}
        transform={`rotate(-90 ${cx} ${cy})`}
        strokeLinecap="butt"
      />

      {/* Aguja principal del ciclo basal */}
      <line
        x1={cx}
        y1={cy}
        x2={hx}
        y2={hy}
        stroke={pulse ? '#fef08a' : running ? '#f8fafc' : '#64748b'}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
      <circle cx={cx} cy={cy} r={2.3} fill={pulse ? '#facc15' : running ? '#34d399' : '#475569'} />
    </svg>
  );
};

export interface EscarabajoMissionChecklistBarProps {
  snapshot: LuctPortSnapshot;
  motorActivo: boolean;
  isTouching: boolean;
  inShadow: boolean;
  dorsalLux: number;
  hasRoofedRefuge: boolean;
  odorEye: OdorCaloricExtraction | null;
  foodSync: FoodGepSyncState | null;
  flightState: FlightElytraState | null;
  valve: StructuralTensionValveResult | null;
  caveState: CaveInvariantTHIDS | null;
  caveEntry: CaveEntryScototaxisState | null;
  pathRing12: PathRing12State | null;
  shadowTri: BinocularShadowTriangulation | null;
  burrow?: Burrow3D | null;
  insideBurrow?: boolean;
  perceptionFocusLatch?: PerceptionFocusLatchState | null;
  priorityWaypoint?: PriorityWaypointState | null;
  basalClock?: BasalClockState | null;
  metabolicMultiplier?: MetabolicMultiplier;
  onChangeMetabolicMultiplier?: (m: MetabolicMultiplier) => void;
  onForceHungerSpend: () => void;
  onForceThirstSpend: () => void;
  onExposeLight: () => void;
}

type TaskStatus = 'DONE' | 'ACTIVE' | 'WAITING';

interface ChecklistItem {
  id: string;
  label: string;
  status: TaskStatus;
  detail: string;
  activeAccent: string;
}

export const EscarabajoMissionChecklistBar: React.FC<EscarabajoMissionChecklistBarProps> = ({
  snapshot,
  motorActivo,
  isTouching,
  inShadow,
  dorsalLux,
  hasRoofedRefuge,
  odorEye,
  foodSync,
  flightState,
  valve,
  burrow,
  insideBurrow = false,
  perceptionFocusLatch,
  priorityWaypoint,
  basalClock,
  metabolicMultiplier = 1,
  onChangeMetabolicMultiplier,
  onForceHungerSpend,
  onForceThirstSpend,
  onExposeLight,
}) => {
  const hungerActive = snapshot.hambre_gate === 1;
  const thirstActive = snapshot.sed_gate === 1;
  const satiatedAndHydrated = !hungerActive && !thirstActive;
  const burrowConfirmed = burrow ? insideBurrow : hasRoofedRefuge ? inShadow : inShadow;
  const returningToBurrow = satiatedAndHydrated && !burrowConfirmed;
  const restingNow =
    motorActivo && snapshot.estomago_masa > 0 && satiatedAndHydrated && burrowConfirmed;

  const isEating =
    foodSync?.intakeKind === 'COMIDA' &&
    (foodSync.regime === 'RESPIRO_55' || foodSync.regime === 'ABSORCION_56');
  const isDrinking =
    foodSync?.intakeKind === 'AGUA' &&
    (foodSync.regime === 'RESPIRO_55' || foodSync.regime === 'ABSORCION_56');

  const primaryNeed: 'HAMBRE' | 'SED' | 'MADRIGUERA' | 'DESCANSO' =
    hungerActive && thirstActive
      ? snapshot.estomago_masa <= snapshot.agua_masa
        ? 'HAMBRE'
        : 'SED'
      : hungerActive
        ? 'HAMBRE'
        : thirstActive
          ? 'SED'
          : returningToBurrow
            ? 'MADRIGUERA'
            : 'DESCANSO';

  const hungerDetail = !hungerActive
    ? `Saciado (${snapshot.estomago_masa}/${ESTOMAGO_MAX_MASA})`
    : isEating
      ? `Comiendo (${snapshot.estomago_masa}/${ESTOMAGO_MAX_MASA})`
      : odorEye?.activeTargetSteered === 'COMIDA'
        ? odorEye.targetElevatedAbove
          ? 'Comida en altura (volando)'
          : `Comida a la vista (${odorEye.comidaBitsCount} b)`
        : `Buscando comida (${snapshot.estomago_masa}/${ESTOMAGO_MAX_MASA})`;

  const thirstDetail = !thirstActive
    ? `Hidratado (${snapshot.agua_masa}/${AGUA_MAX_MASA})`
    : isDrinking
      ? `Bebiendo (${snapshot.agua_masa}/${AGUA_MAX_MASA})`
      : odorEye?.activeTargetSteered === 'AGUA'
        ? `Agua a la vista (${odorEye.aguaBitsCount} b)`
        : `Buscando agua (${snapshot.agua_masa}/${AGUA_MAX_MASA})`;

  const burrowDetail = burrowConfirmed
    ? 'Dentro de Madriguera'
    : !satiatedAndHydrated
      ? 'En espera (primero comida/agua)'
      : perceptionFocusLatch?.decision === 'VUELO_ATAJO'
        ? `Atajo aéreo (${perceptionFocusLatch.primarySubSquares}/36 sub)`
        : perceptionFocusLatch?.decision === 'ATERRIZAR_MADRIGUERA'
          ? 'Descendiendo en Madriguera'
          : priorityWaypoint?.shadowCorridorActive
            ? `Sombra ${priorityWaypoint.shadowOffsetDeg ?? 0}° → Madriguera`
            : `Retornando a Madriguera (lux ${Math.round(dorsalLux * 100)}%)`;

  const restDetail = restingNow
    ? basalClock && basalClock.unitsToHunger > 0
      ? `Reposo · hambre en ${basalClock.etaHungerSec.toFixed(0)} s`
      : 'En reposo en Madriguera (0,00 m/s)'
    : !motorActivo
      ? 'Motor apagado (CN4)'
      : snapshot.estomago_masa <= 0
        ? 'Sin energía (Estómago = 0)'
        : 'Pendiente de Madriguera';

  const items: ChecklistItem[] = [
    {
      id: 'hambre',
      label: '1. Hambre',
      status: !hungerActive ? 'DONE' : primaryNeed === 'HAMBRE' ? 'ACTIVE' : 'WAITING',
      detail: hungerDetail,
      activeAccent: 'border-amber-400/80 bg-amber-500/15 text-amber-200',
    },
    {
      id: 'sed',
      label: '2. Sed',
      status: !thirstActive ? 'DONE' : primaryNeed === 'SED' ? 'ACTIVE' : 'WAITING',
      detail: thirstDetail,
      activeAccent: 'border-sky-400/80 bg-sky-500/15 text-sky-200',
    },
    {
      id: 'madriguera',
      label: '3. Madriguera',
      status: burrowConfirmed ? 'DONE' : primaryNeed === 'MADRIGUERA' ? 'ACTIVE' : 'WAITING',
      detail: burrowDetail,
      activeAccent: 'border-fuchsia-400/80 bg-fuchsia-500/15 text-fuchsia-200',
    },
    {
      id: 'descanso',
      label: '4. Descanso',
      status: restingNow ? 'DONE' : 'WAITING',
      detail: restDetail,
      activeAccent: 'border-emerald-400/80 bg-emerald-500/15 text-emerald-200',
    },
  ];

  // Causa exacta en tiempo real de la maniobra actual (lectura directa de puertos)
  let actionTag = 'MARCHA';
  let actionReason = 'Avanzando hacia el objetivo activo';
  let actionColor = 'text-cyan-300';

  if (!motorActivo) {
    actionTag = 'MOTOR EN CORTE';
    actionReason = 'Corte causal CN4 activado: servos detenidos en neutro 1500 µs';
    actionColor = 'text-rose-400';
  } else if (snapshot.estomago_masa <= 0) {
    actionTag = 'SIN ENERGÍA';
    actionReason = 'Estómago en 0/108: inmóvil hasta reanimar desde Reserva';
    actionColor = 'text-rose-400';
  } else if (isTouching || snapshot.f6_tacto > 0) {
    actionTag = 'ESCAPE POR CONTACTO';
    actionReason = `Bumper activo (tacto=${snapshot.f6_tacto}): retrocediendo y girando hacia ${
      (valve?.bestFlankSign ?? 1) > 0 ? 'izquierda (C3)' : 'derecha (C6)'
    }`;
    actionColor = 'text-rose-300';
  } else if (isEating) {
    actionTag = 'COMIENDO';
    actionReason = `Contacto con alimento: absorbiendo energía (${snapshot.estomago_masa}/108)`;
    actionColor = 'text-emerald-300';
  } else if (isDrinking) {
    actionTag = 'BEBIENDO';
    actionReason = `Contacto con pocillo: recargando agua (${snapshot.agua_masa}/108)`;
    actionColor = 'text-sky-300';
  } else if (valve?.gate === 0 || snapshot.f6 > 0) {
    actionTag = 'EVITANDO OBSTÁCULO';
    actionReason = `Frontera bloqueada (F6=${snapshot.f6}): desviando hacia ${
      (valve?.bestFlankSign ?? 1) > 0 ? 'izquierda (C3)' : 'derecha (C6)'
    }`;
    actionColor = 'text-amber-300';
  } else if (restingNow) {
    actionTag = 'EN MADRIGUERA';
    actionReason = basalClock
      ? `Reposo (0,00 m/s): reloj basal activo (-1 u cada ${(basalClock.foodPeriodTicks / 20).toFixed(2)} s · hambre en ${basalClock.etaHungerSec.toFixed(0)} s)`
      : 'En reposo dentro de la Madriguera';
    actionColor = 'text-emerald-300';
  } else if (primaryNeed === 'HAMBRE') {
    if (flightState?.isAirborne && odorEye?.activeTargetSteered === 'COMIDA') {
      actionTag = 'VOLANDO A COMIDA';
      actionReason = `Equilibrador Campo 15 activo (ranura ${flightState.campo15Slot}/14) hacia alimento en altura`;
      actionColor = 'text-amber-300';
    } else if (odorEye?.activeTargetSteered === 'COMIDA') {
      actionTag = 'RUMBO A COMIDA';
      actionReason = `Cámara de núcleo fija alimento (${odorEye.comidaBitsCount} bits, sesgo ${odorEye.targetSteerBias.toFixed(2)})`;
      actionColor = 'text-amber-300';
    } else {
      actionTag = 'BUSCANDO COMIDA';
      actionReason = 'Alimento fuera del campo visual frontal: recorriendo la arena';
      actionColor = 'text-amber-200';
    }
  } else if (primaryNeed === 'SED') {
    if (odorEye?.activeTargetSteered === 'AGUA') {
      actionTag = 'RUMBO A AGUA';
      actionReason = `Cámara de núcleo fija pocillo (${odorEye.aguaBitsCount} bits, sesgo ${odorEye.targetSteerBias.toFixed(2)})`;
      actionColor = 'text-sky-300';
    } else {
      actionTag = 'BUSCANDO AGUA';
      actionReason = 'Pocillo fuera del campo visual frontal: recorriendo la arena';
      actionColor = 'text-sky-200';
    }
  } else if (returningToBurrow) {
    if (perceptionFocusLatch?.decision === 'VUELO_ATAJO' || flightState?.motivo === 'ATAJO_MADRIGUERA') {
      actionTag = 'VUELO ATAJO MADRIGUERA';
      actionReason = `Foco de Percepción (${perceptionFocusLatch?.primarySubSquares ?? 0}/36 sub-cuadros): volando sobre obstáculos`;
      actionColor = 'text-fuchsia-300';
    } else if (perceptionFocusLatch?.decision === 'ATERRIZAR_MADRIGUERA') {
      actionTag = 'ATERRIZANDO EN MADRIGUERA';
      actionReason = 'Descenso controlado frente a la entrada de la Madriguera';
      actionColor = 'text-fuchsia-200';
    } else if (priorityWaypoint?.shadowCorridorActive) {
      actionTag = 'RETORNO POR SOMBRA';
      actionReason = `Sombra guía flanco ${priorityWaypoint.shadowOffsetDeg ?? 0}° rumbo a la Madriguera`;
      actionColor = 'text-indigo-300';
    } else {
      actionTag = 'RETORNO A MADRIGUERA';
      actionReason = 'Saciado e hidratado: avanzando hacia el núcleo Ch3 de la Madriguera';
      actionColor = 'text-fuchsia-200';
    }
  }

  return (
    <div className="rounded-lg border border-slate-800 bg-[#080C15] px-3 py-2 font-mono space-y-2">
      {/* FILA SUPERIOR: 4 CASILLAS DE CHECKLIST + RELOJ VISUAL INTERNO SIEMPRE VISIBLE */}
      <div className="grid grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2 items-stretch">
        {items.map((item) => {
          const isDone = item.status === 'DONE';
          const isActive = item.status === 'ACTIVE';
          const boxCls = isActive
            ? item.activeAccent
            : isDone
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-slate-800 bg-[#0B101C] text-slate-400';

          return (
            <div
              key={item.id}
              className={`border px-2.5 py-1.5 flex items-start gap-2 min-w-0 ${boxCls}`}
            >
              <div className="mt-0.5 shrink-0">
                {isDone ? (
                  <CheckSquare className="w-4 h-4 text-emerald-400" />
                ) : isActive ? (
                  <Play className="w-4 h-4 fill-current" />
                ) : (
                  <Square className="w-4 h-4 text-slate-600" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1 text-[11px] font-bold uppercase tracking-wide">
                  <span className="truncate">{item.label}</span>
                  <span className="text-[9px] shrink-0">
                    {isDone ? 'OK' : isActive ? 'OBJETIVO' : 'ESPERA'}
                  </span>
                </div>
                <div className="text-[10px] opacity-90 truncate tabular-nums">{item.detail}</div>
              </div>
            </div>
          );
        })}

        {/* RELOJ VISUAL INTERNO (DESGASTE BASAL POR CICLO DE TIEMPO · Δ = 0) */}
        <div
          className={`col-span-2 xl:col-span-1 border px-2.5 py-1 flex items-center gap-2.5 bg-[#090E19] tabular-nums ${
            basalClock?.foodTickPulse === 1
              ? 'border-amber-400/80'
              : hungerActive
                ? 'border-amber-500/40'
                : 'border-slate-700/90'
          }`}
          title="Reloj interno basal: cada vuelta completa transfiere 1 unidad Estómago -> Reserva (Δ = 0) incluso en reposo (0,00 m/s)"
        >
          <BasalClockDialSvg
            clock={basalClock}
            size={38}
            hambreGate={snapshot.hambre_gate}
          />
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-200">
              <span>Reloj Basal</span>
              <span className="text-slate-400 font-normal">
                #{basalClock?.foodCyclesCompleted ?? 0}
              </span>
              {onChangeMetabolicMultiplier && (
                <span className="inline-flex items-center gap-0.5 ml-1">
                  {([1, 2, 4] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onChangeMetabolicMultiplier(m)}
                      className={`px-1 py-0 text-[9px] border cursor-pointer ${
                        metabolicMultiplier === m
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 font-bold'
                          : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      ×{m}
                    </button>
                  ))}
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-300 whitespace-nowrap">
              {basalClock?.foodTickInCycle ?? 0}/{basalClock?.foodPeriodTicks ?? 36} t ·{' '}
              {hungerActive ? (
                <span className="text-amber-300 font-bold">HAMBRE ACTIVA</span>
              ) : (
                <span className="text-emerald-300">
                  Hambre en {(basalClock?.etaHungerSec ?? 0).toFixed(0)} s ({basalClock?.unitsToHunger ?? 0} u)
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* FILA INFERIOR: QUÉ ESTÁ HACIENDO AHORA + ACCESOS RÁPIDOS DE PRUEBA */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80 text-[11px]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {(isTouching || snapshot.f6_tacto > 0 || valve?.gate === 0) && (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          )}
          <span className="text-slate-500 uppercase text-[10px] shrink-0">Ahora:</span>
          <span className={`font-bold uppercase shrink-0 ${actionColor}`}>{actionTag}</span>
          <span className="text-slate-300 truncate">{actionReason}</span>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] shrink-0">
          <button
            type="button"
            onClick={onForceHungerSpend}
            className="px-2 py-0.5 border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-semibold cursor-pointer whitespace-nowrap"
            title="Activa la tarea Hambre bajando la masa del Estómago"
          >
            Activar Hambre
          </button>
          <button
            type="button"
            onClick={onForceThirstSpend}
            className="px-2 py-0.5 border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 font-semibold cursor-pointer whitespace-nowrap"
            title="Activa la tarea Sed bajando la reserva de Agua"
          >
            Activar Sed
          </button>
          <button
            type="button"
            onClick={onExposeLight}
            className="px-2 py-0.5 border border-indigo-500/50 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 font-semibold cursor-pointer whitespace-nowrap flex items-center gap-1"
            title="Apunta el foco de luz sobre el escarabajo para variar la sombra en el entorno"
          >
            <Sun className="w-3 h-3" />
            <span>Exponer a Luz</span>
          </button>
        </div>
      </div>
    </div>
  );
};
