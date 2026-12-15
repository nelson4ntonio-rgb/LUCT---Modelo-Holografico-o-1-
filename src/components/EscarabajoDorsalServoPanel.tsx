/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PANEL IZQUIERDO (~38%): MAPA DORSAL INTERACTIVO DEL ESCARABAJO Y TRAZADO VIVO A SERVOMOTORES
 * - Muestra en tiempo real Ojo Izq (V_L), Ojo Der (V_R), Cámara de Núcleo (N),
 *   Cerebro 12×9 (108 B), Estómago (108), 6 patas Celula9B (I1..I3 / D1..D3) y 2 élitros (54+54 B).
 * - Pulso viajero animado por cada enlace activo o seleccionado por clic hasta el servo destino.
 * - Salida PWM estándar (1000–2000 µs, neutro 1500 µs), par (%) y cortes causales en vivo.
 */

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Power, Volume2, VolumeX } from 'lucide-react';
import { LuctPortSnapshot } from '../kernel/luct_ports_engine';
import { SixLegsBridgeState } from '../kernel/luct_legs_chip_bridge';
import { FlightElytraState } from '../kernel/luct_flight_elytra';
import { OdorCaloricExtraction } from '../kernel/luct_odor_grid';
import { TactileProbesReading } from '../kernel/luct_3d_dotfly_world';

export type DorsalNodeId =
  | 'CUERNO'
  | 'OJO_IZQ'
  | 'OJO_DER'
  | 'NUCLEO'
  | 'F6_C5'
  | 'DUCTO_C3'
  | 'DUCTO_C6'
  | 'ESTOMAGO'
  | 'ELITRO_I'
  | 'ELITRO_D'
  | 'pata_i1'
  | 'pata_i2'
  | 'pata_i3'
  | 'pata_d1'
  | 'pata_d2'
  | 'pata_d3';

export interface ServoChannelTelemetry {
  id: DorsalNodeId;
  etiqueta: string;
  ducto: 'C3' | 'C6' | 'F6_C5';
  pwmUs: number;
  torquePct: number;
  estado: 'ACTIVO' | 'REPOSO' | 'CORTE' | 'RECOGIDA' | 'ANCLA';
  muted: boolean;
  legIdx?: number;
}

/**
 * Convierte la cinemática entera de una pata Celula9B a ancho de pulso PWM estándar
 * (1000–2000 µs, neutro exacto = 1500 µs).
 */
export function computeLegServoPwmUs(params: {
  sweepRad: number;
  ductLoad: number;
  muted: boolean;
  anchorLock: boolean;
  legsTuckedForFlight: boolean;
  motorActivo: boolean;
  estomagoMasa: number;
}): { pwmUs: number; torquePct: number; estado: ServoChannelTelemetry['estado'] } {
  const { sweepRad, ductLoad, muted, anchorLock, legsTuckedForFlight, motorActivo, estomagoMasa } =
    params;

  if (!motorActivo || muted || estomagoMasa <= 0) {
    return { pwmUs: 1500, torquePct: 0, estado: 'CORTE' };
  }
  if (legsTuckedForFlight) {
    return { pwmUs: 1120, torquePct: 12, estado: 'RECOGIDA' };
  }
  const torquePct = Math.min(100, Math.max(0, Math.round((Math.min(63, ductLoad) * 100) / 63)));
  if (anchorLock) {
    return { pwmUs: 1500, torquePct, estado: 'ANCLA' };
  }
  const clampedNorm = Math.max(-1, Math.min(1, sweepRad / 0.45));
  const pwmUs = Math.max(1000, Math.min(2000, Math.round(1500 + clampedNorm * 460)));
  const estado: ServoChannelTelemetry['estado'] =
    Math.abs(pwmUs - 1500) >= 18 || ductLoad > 0 ? 'ACTIVO' : 'REPOSO';
  return { pwmUs, torquePct, estado };
}

/**
 * Convierte la carga de un élitro (0..63, 54 B por flanco) a PWM estándar (1000–2000 µs, neutro 1500 µs).
 */
export function computeElytronServoPwmUs(params: {
  load: number;
  isAirborne: boolean;
  mutedDuct: boolean;
  motorActivo: boolean;
  estomagoMasa: number;
}): { pwmUs: number; torquePct: number; estado: ServoChannelTelemetry['estado'] } {
  const { load, isAirborne, mutedDuct, motorActivo, estomagoMasa } = params;
  if (!motorActivo || mutedDuct || estomagoMasa <= 0) {
    return { pwmUs: 1500, torquePct: 0, estado: 'CORTE' };
  }
  const torquePct = Math.min(100, Math.max(0, Math.round((Math.min(63, load) * 100) / 63)));
  if (!isAirborne || load <= 0) {
    return { pwmUs: 1500, torquePct: 0, estado: 'REPOSO' };
  }
  const pwmUs = Math.max(1000, Math.min(2000, Math.round(1500 + (Math.min(63, load) * 500) / 63)));
  return { pwmUs, torquePct, estado: 'ACTIVO' };
}

/**
 * Convierte el comando central de giro/escape (F6, C5) a PWM estándar (1000–2000 µs, neutro 1500 µs).
 */
export function computeCentralGatePwmUs(
  giroNeto: number,
  motorActivo: boolean,
  estomagoMasa: number
): number {
  if (!motorActivo || estomagoMasa <= 0) return 1500;
  const clamped = Math.max(-54, Math.min(54, giroNeto));
  return Math.max(1000, Math.min(2000, Math.round(1500 + (clamped * 500) / 54)));
}

export interface EscarabajoDorsalServoPanelProps {
  snapshot: LuctPortSnapshot;
  bitsL: number;
  bitsR: number;
  odorEye: OdorCaloricExtraction | null;
  legsState: SixLegsBridgeState;
  flightState: FlightElytraState | null;
  tactileState?: TactileProbesReading | null;
  motorActivo: boolean;
  onToggleMotor: () => void;
  onToggleLegMute: (legIdx: number) => void;
  onToggleDuctMute: (duct: 'C3' | 'C6') => void;
  onForceHungerSpend?: () => void;
  onForceThirstSpend?: () => void;
  onReanimate?: () => void;
}

interface CableRoute {
  id: string;
  from: DorsalNodeId;
  to: DorsalNodeId;
  path: string;
  color: string;
  active: boolean;
  muted: boolean;
  speedSec: number;
}

export const EscarabajoDorsalServoPanel: React.FC<EscarabajoDorsalServoPanelProps> = ({
  snapshot,
  bitsL,
  bitsR,
  odorEye,
  legsState,
  flightState,
  tactileState,
  motorActivo,
  onToggleMotor,
  onToggleLegMute,
  onToggleDuctMute,
  onForceHungerSpend,
  onForceThirstSpend,
  onReanimate,
}) => {
  const [selectedNode, setSelectedNode] = useState<DorsalNodeId>('F6_C5');

  const legsById = useMemo(() => {
    const map = new Map<string, { idx: number; leg: SixLegsBridgeState['legs'][number] }>();
    legsState.legs.forEach((leg, idx) => {
      map.set(leg.id, { idx, leg });
    });
    return map;
  }, [legsState.legs]);

  const servoChannels = useMemo<Record<string, ServoChannelTelemetry>>(() => {
    const out: Record<string, ServoChannelTelemetry> = {};
    legsState.legs.forEach((leg, idx) => {
      const pwm = computeLegServoPwmUs({
        sweepRad: leg.sweepRad,
        ductLoad: leg.ductLoad,
        muted: leg.muted,
        anchorLock: leg.anchorLock,
        legsTuckedForFlight: legsState.legsTuckedForFlight,
        motorActivo,
        estomagoMasa: snapshot.estomago_masa,
      });
      out[leg.id] = {
        id: leg.id as DorsalNodeId,
        etiqueta: leg.etiqueta,
        ducto: leg.flank === 'IZQ' ? 'C3' : 'C6',
        pwmUs: pwm.pwmUs,
        torquePct: pwm.torquePct,
        estado: pwm.estado,
        muted: leg.muted || (leg.flank === 'IZQ' ? legsState.muteDuctC3 : legsState.muteDuctC6),
        legIdx: idx,
      };
    });

    const elI = computeElytronServoPwmUs({
      load: flightState?.elitroIzqLoad ?? 0,
      isAirborne: Boolean(flightState?.isAirborne),
      mutedDuct: legsState.muteDuctC3,
      motorActivo,
      estomagoMasa: snapshot.estomago_masa,
    });
    const elD = computeElytronServoPwmUs({
      load: flightState?.elitroDerLoad ?? 0,
      isAirborne: Boolean(flightState?.isAirborne),
      mutedDuct: legsState.muteDuctC6,
      motorActivo,
      estomagoMasa: snapshot.estomago_masa,
    });

    out.ELITRO_I = {
      id: 'ELITRO_I',
      etiqueta: 'ÉL_I',
      ducto: 'C3',
      pwmUs: elI.pwmUs,
      torquePct: elI.torquePct,
      estado: elI.estado,
      muted: legsState.muteDuctC3,
    };
    out.ELITRO_D = {
      id: 'ELITRO_D',
      etiqueta: 'ÉL_D',
      ducto: 'C6',
      pwmUs: elD.pwmUs,
      torquePct: elD.torquePct,
      estado: elD.estado,
      muted: legsState.muteDuctC6,
    };
    return out;
  }, [flightState, legsState, motorActivo, snapshot.estomago_masa]);

  const centralPwmUs = computeCentralGatePwmUs(
    snapshot.giro_neto,
    motorActivo,
    snapshot.estomago_masa
  );

  const nucleusBits = (odorEye?.comidaBitsCount ?? 0) + (odorEye?.aguaBitsCount ?? 0);
  const c3Live = motorActivo && !legsState.muteDuctC3 && snapshot.c3 > 0;
  const c6Live = motorActivo && !legsState.muteDuctC6 && snapshot.c6 > 0;
  const f6Live = motorActivo && (snapshot.f6 > 0 || snapshot.f6_tacto > 0 || snapshot.f6_brecha > 0);
  const airLive = Boolean(motorActivo && flightState?.isAirborne);

  const hornActive = (tactileState?.hornBit ?? 0) === 1;
  const legLeftMask3 = tactileState?.legLeftMask3 ?? 0;
  const legRightMask3 = tactileState?.legRightMask3 ?? 0;

  const isLegTactileHit = (id: DorsalNodeId): boolean => {
    if (id === 'pata_i1') return (legLeftMask3 & 1) !== 0;
    if (id === 'pata_i2') return (legLeftMask3 & 2) !== 0;
    if (id === 'pata_i3') return (legLeftMask3 & 4) !== 0;
    if (id === 'pata_d1') return (legRightMask3 & 1) !== 0;
    if (id === 'pata_d2') return (legRightMask3 & 2) !== 0;
    if (id === 'pata_d3') return (legRightMask3 & 4) !== 0;
    return false;
  };

  const cableRoutes = useMemo<CableRoute[]>(() => {
    const legActive = (id: DorsalNodeId, ductLive: boolean) => {
      const ch = servoChannels[id];
      return Boolean(motorActivo && ch && !ch.muted && (ch.estado === 'ACTIVO' || ductLive));
    };

    return [
      // Sensor táctil frontal O(1) AND: Cuerno martillo
      {
        id: 'cuerno_cerebro',
        from: 'CUERNO',
        to: 'F6_C5',
        path: 'M 200 28 L 200 138',
        color: '#FB7185',
        active: motorActivo && hornActive,
        muted: !motorActivo,
        speedSec: 0.75,
      },
      // Sensores cefálicos -> Cerebro 12×9
      {
        id: 'ojoL_cerebro',
        from: 'OJO_IZQ',
        to: 'F6_C5',
        path: 'M 115 86 Q 146 108 174 138',
        color: '#38BDF8',
        active: motorActivo && bitsL > 0,
        muted: !motorActivo,
        speedSec: 1.05,
      },
      {
        id: 'ojoR_cerebro',
        from: 'OJO_DER',
        to: 'F6_C5',
        path: 'M 285 86 Q 254 108 226 138',
        color: '#F59E0B',
        active: motorActivo && bitsR > 0,
        muted: !motorActivo,
        speedSec: 1.05,
      },
      {
        id: 'nucleo_cerebro',
        from: 'NUCLEO',
        to: 'F6_C5',
        path: 'M 200 66 L 200 138',
        color: '#34D399',
        active: motorActivo && nucleusBits > 0,
        muted: !motorActivo,
        speedSec: 0.95,
      },
      // Eje central (F6, C5) -> Estómago 108
      {
        id: 'f6_estomago',
        from: 'F6_C5',
        to: 'ESTOMAGO',
        path: 'M 200 202 L 200 286',
        color: '#FBBF24',
        active: f6Live || snapshot.hambre_gate === 1,
        muted: !motorActivo,
        speedSec: 1.2,
      },
      // Ducto C3 (Izq) -> I1, I2, I3 y Élitro Izq
      {
        id: 'c3_i1',
        from: 'DUCTO_C3',
        to: 'pata_i1',
        path: 'M 148 156 Q 112 146 78 134',
        color: '#22D3EE',
        active: legActive('pata_i1', c3Live),
        muted: !motorActivo || Boolean(servoChannels.pata_i1?.muted),
        speedSec: 0.85,
      },
      {
        id: 'c3_i2',
        from: 'DUCTO_C3',
        to: 'pata_i2',
        path: 'M 148 172 Q 112 184 78 196',
        color: '#22D3EE',
        active: legActive('pata_i2', c3Live),
        muted: !motorActivo || Boolean(servoChannels.pata_i2?.muted),
        speedSec: 0.92,
      },
      {
        id: 'c3_i3',
        from: 'DUCTO_C3',
        to: 'pata_i3',
        path: 'M 150 186 Q 116 226 78 258',
        color: '#22D3EE',
        active: legActive('pata_i3', c3Live),
        muted: !motorActivo || Boolean(servoChannels.pata_i3?.muted),
        speedSec: 0.98,
      },
      {
        id: 'c3_elitroI',
        from: 'DUCTO_C3',
        to: 'ELITRO_I',
        path: 'M 156 196 Q 138 262 124 320',
        color: '#A78BFA',
        active: airLive && !legsState.muteDuctC3 && (flightState?.elitroIzqLoad ?? 0) > 0,
        muted: !motorActivo || legsState.muteDuctC3,
        speedSec: 0.8,
      },
      // Ducto C6 (Der) -> D1, D2, D3 y Élitro Der
      {
        id: 'c6_d1',
        from: 'DUCTO_C6',
        to: 'pata_d1',
        path: 'M 252 156 Q 288 146 322 134',
        color: '#2DD4BF',
        active: legActive('pata_d1', c6Live),
        muted: !motorActivo || Boolean(servoChannels.pata_d1?.muted),
        speedSec: 0.85,
      },
      {
        id: 'c6_d2',
        from: 'DUCTO_C6',
        to: 'pata_d2',
        path: 'M 252 172 Q 288 184 322 196',
        color: '#2DD4BF',
        active: legActive('pata_d2', c6Live),
        muted: !motorActivo || Boolean(servoChannels.pata_d2?.muted),
        speedSec: 0.92,
      },
      {
        id: 'c6_d3',
        from: 'DUCTO_C6',
        to: 'pata_d3',
        path: 'M 250 186 Q 284 226 322 258',
        color: '#2DD4BF',
        active: legActive('pata_d3', c6Live),
        muted: !motorActivo || Boolean(servoChannels.pata_d3?.muted),
        speedSec: 0.98,
      },
      {
        id: 'c6_elitroD',
        from: 'DUCTO_C6',
        to: 'ELITRO_D',
        path: 'M 244 196 Q 262 262 276 320',
        color: '#A78BFA',
        active: airLive && !legsState.muteDuctC6 && (flightState?.elitroDerLoad ?? 0) > 0,
        muted: !motorActivo || legsState.muteDuctC6,
        speedSec: 0.8,
      },
    ];
  }, [
    airLive,
    bitsL,
    bitsR,
    c3Live,
    c6Live,
    f6Live,
    flightState,
    hornActive,
    legsState.muteDuctC3,
    legsState.muteDuctC6,
    motorActivo,
    nucleusBits,
    servoChannels,
    snapshot.hambre_gate,
  ]);

  const isRouteHighlighted = (route: CableRoute): boolean => {
    if (selectedNode === 'F6_C5') {
      return route.from === 'F6_C5' || route.to === 'F6_C5';
    }
    return route.from === selectedNode || route.to === selectedNode;
  };

  // Resumen en vivo para el punto cerebral / extremidad seleccionada
  const selectedInspector = useMemo(() => {
    if (selectedNode in servoChannels) {
      const ch = servoChannels[selectedNode];
      return {
        titulo: `Servo ${ch.etiqueta} (Bus ${ch.ducto})`,
        pwmText: `${ch.pwmUs} µs`,
        parText: `Par ${ch.torquePct}%`,
        estadoText: ch.estado,
        detalle:
          ch.estado === 'CORTE'
            ? 'Cable cortado: señal neutralizada en 1500 µs.'
            : `Neutro 1500 µs · señal directa desde ducto ${ch.ducto}.`,
      };
    }
    if (selectedNode === 'DUCTO_C3') {
      return {
        titulo: 'Ducto C3 · Flanco Izquierdo (I1, I2, I3, ÉL_I)',
        pwmText: `${servoChannels.pata_i1?.pwmUs ?? 1500} / ${servoChannels.pata_i2?.pwmUs ?? 1500} / ${servoChannels.pata_i3?.pwmUs ?? 1500} µs`,
        parText: `Carga ${snapshot.c3} u`,
        estadoText: legsState.muteDuctC3 || !motorActivo ? 'CORTE' : c3Live ? 'ACTIVO' : 'REPOSO',
        detalle: 'Bus paralelo C3 hacia las 3 patas izquierdas (Celula9B) y élitro izquierdo.',
      };
    }
    if (selectedNode === 'DUCTO_C6') {
      return {
        titulo: 'Ducto C6 · Flanco Derecho (D1, D2, D3, ÉL_D)',
        pwmText: `${servoChannels.pata_d1?.pwmUs ?? 1500} / ${servoChannels.pata_d2?.pwmUs ?? 1500} / ${servoChannels.pata_d3?.pwmUs ?? 1500} µs`,
        parText: `Carga ${snapshot.c6} u`,
        estadoText: legsState.muteDuctC6 || !motorActivo ? 'CORTE' : c6Live ? 'ACTIVO' : 'REPOSO',
        detalle: 'Bus paralelo C6 hacia las 3 patas derechas (Celula9B) y élitro derecho.',
      };
    }
    if (selectedNode === 'OJO_IZQ' || selectedNode === 'OJO_DER' || selectedNode === 'NUCLEO') {
      const b = selectedNode === 'OJO_IZQ' ? bitsL : selectedNode === 'OJO_DER' ? bitsR : nucleusBits;
      return {
        titulo:
          selectedNode === 'OJO_IZQ'
            ? 'Retina Ojo Izq (V_L · 5×3)'
            : selectedNode === 'OJO_DER'
              ? 'Retina Ojo Der (V_R · 5×3)'
              : 'Cámara de Núcleo (N · 5×3)',
        pwmText: `${centralPwmUs} µs`,
        parText: `${b}/15 bits`,
        estadoText: b > 0 && motorActivo ? 'ACTIVO' : 'REPOSO',
        detalle: 'Inyecta carga discreta al contenedor central 12×9 antes de emitir a C3/C6.',
      };
    }
    if (selectedNode === 'ESTOMAGO') {
      return {
        titulo: 'Estómago + Reserva (Conservación Δ = 0)',
        pwmText: `Gate H=${snapshot.hambre_gate} · S=${snapshot.sed_gate}`,
        parText: `${snapshot.estomago_masa} + ${snapshot.reserva_masa} = ${snapshot.estomago_masa + snapshot.reserva_masa}`,
        estadoText: snapshot.estomago_masa <= 0 ? 'CORTE' : 'ACTIVO',
        detalle: 'Sin energía (0) detiene todos los servos en 1500 µs (control negativo CN1).',
      };
    }
    if (selectedNode === 'CUERNO') {
      return {
        titulo: 'Cuerno Táctil Martillo · Detección O(1) AND',
        pwmText: `${centralPwmUs} µs`,
        parText: `AND=${tactileState?.hornBit ?? 0} · ${tactileState?.hornHitLabel ?? 'LIBRE'}`,
        estadoText: !motorActivo ? 'CORTE' : hornActive ? 'ACTIVO' : 'REPOSO',
        detalle: 'Tope frontal adelantado (0.29 m) que frena antes de que el chasis (0.15 m) choque contra muros.',
      };
    }
    return {
      titulo: 'Compuerta Central (F6, C5) · Cerebro 12×9',
      pwmText: `${centralPwmUs} µs`,
      parText: `F6=${snapshot.f6} · Giro=${snapshot.giro_neto >= 0 ? `+${snapshot.giro_neto}` : snapshot.giro_neto}`,
      estadoText: !motorActivo ? 'CORTE' : f6Live ? 'ACTIVO' : 'REPOSO',
      detalle: 'Salida principal F6_C5_OUT y distribución diferencial entre C3 (Izq) y C6 (Der).',
    };
  }, [
    bitsL,
    bitsR,
    c3Live,
    c6Live,
    centralPwmUs,
    f6Live,
    hornActive,
    legsState.muteDuctC3,
    legsState.muteDuctC6,
    motorActivo,
    nucleusBits,
    selectedNode,
    servoChannels,
    snapshot,
    tactileState,
  ]);

  const leftLegOrder: readonly DorsalNodeId[] = ['pata_i1', 'pata_i2', 'pata_i3'];
  const rightLegOrder: readonly DorsalNodeId[] = ['pata_d1', 'pata_d2', 'pata_d3'];

  const renderLegStrip = (id: DorsalNodeId, align: 'left' | 'right') => {
    const entry = legsById.get(id);
    const ch = servoChannels[id];
    if (!entry || !ch) return null;
    const isSel = selectedNode === id;
    const isMuted = entry.leg.muted;
    const isTactile = isLegTactileHit(id);
    return (
      <div
        key={id}
        onClick={() => setSelectedNode(id)}
        className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded border text-[10px] font-mono tabular-nums cursor-pointer transition-colors ${
          isSel
            ? 'border-cyan-400 bg-cyan-950/30 text-slate-100'
            : isTactile
              ? 'border-emerald-400 bg-emerald-950/30 text-emerald-100'
              : ch.estado === 'CORTE'
                ? 'border-rose-500/45 bg-rose-950/20 text-rose-200'
                : ch.estado === 'ACTIVO'
                  ? 'border-slate-700 bg-[#0D1322] text-slate-200 hover:border-slate-500'
                  : 'border-slate-800 bg-[#090D16] text-slate-400 hover:border-slate-700'
        }`}
      >
        <div className={`flex items-center gap-1.5 min-w-0 ${align === 'right' ? 'flex-row-reverse' : ''}`}>
          <span className="font-bold text-slate-100">
            {ch.etiqueta}
            {isTactile ? '·T' : ''}
          </span>
          <span
            className={
              ch.estado === 'CORTE'
                ? 'text-rose-300'
                : ch.estado === 'ACTIVO'
                  ? align === 'left'
                    ? 'text-cyan-300 font-semibold'
                    : 'text-teal-300 font-semibold'
                  : 'text-slate-400'
            }
          >
            {ch.pwmUs} µs
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[9px] text-slate-400">{ch.torquePct}%</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLegMute(entry.idx);
            }}
            className={`p-0.5 rounded border cursor-pointer transition-colors ${
              isMuted
                ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-400'
            }`}
            title={isMuted ? `Reactivar pata ${ch.etiqueta}` : `Cortar cable a servo ${ch.etiqueta}`}
            aria-label={isMuted ? `Reactivar pata ${ch.etiqueta}` : `Cortar pata ${ch.etiqueta}`}
          >
            {isMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
          </button>
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label="Diagrama cerebral y trazado vivo a servomotores"
      className="h-full flex flex-col justify-between gap-2.5 rounded-lg border border-slate-800 bg-[#090D16] p-3 font-mono"
    >
      {/* Encabezado limpio sin píldoras */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/90 pb-2">
        <div className="min-w-0">
          <h2 className="text-xs font-semibold text-slate-100 tracking-tight truncate">
            Diagrama Cerebral y Trazado a Servomotores
          </h2>
          <p className="text-[10px] text-slate-400 truncate">
            Clic en cualquier nodo para seguir el pulso · PWM 1000–2000 µs (neutro 1500)
          </p>
        </div>
        <span
          className={`text-[10px] font-bold shrink-0 ${
            motorActivo ? 'text-emerald-300' : 'text-rose-300'
          }`}
        >
          {motorActivo ? 'NÚCLEO ON' : 'CORTE CN4'}
        </span>
      </div>

      {/* Mapa Dorsal SVG interactivo con pulsos viajeros en vivo */}
      <div className="relative rounded border border-slate-800 bg-[#060911] px-1 py-1.5 flex-1 min-h-[275px] flex items-center justify-center overflow-hidden">
        <svg
          viewBox="0 0 400 358"
          className="w-full h-full max-h-[345px] select-none"
          role="img"
          aria-label="Mapa dorsal interactivo del escarabajo con cerebro 12 por 9 y cables a servomotores"
        >
          {/* Retícula geométrica sutil */}
          <line x1="200" y1="8" x2="200" y2="350" stroke="#1E293B" strokeWidth="0.8" strokeDasharray="3 3" />
          <line x1="16" y1="168" x2="384" y2="168" stroke="#1E293B" strokeWidth="0.8" strokeDasharray="3 3" />

          {/* Silueta dorsal: Cabeza, Tórax y Abdomen */}
          <ellipse cx="200" cy="64" rx="74" ry="30" fill="#0B1220" stroke="#334155" strokeWidth="1.2" />
          <path
            d="M 134 114 C 134 98, 266 98, 266 114 L 274 214 C 274 226, 126 226, 126 214 Z"
            fill="#0D1424"
            stroke="#475569"
            strokeWidth="1.3"
          />
          <ellipse cx="200" cy="284" rx="74" ry="58" fill="#0A101B" stroke="#334155" strokeWidth="1.2" />

          {/* Contorno de élitros (izquierdo y derecho) */}
          <path
            d="M 132 224 C 102 246, 100 308, 196 338 L 198 228 Z"
            fill={airLive ? '#4C1D95' : '#1E1B4B'}
            fillOpacity={airLive ? 0.28 : 0.14}
            stroke="#7C3AED"
            strokeOpacity={airLive ? 0.75 : 0.35}
            strokeWidth="1.1"
          />
          <path
            d="M 268 224 C 298 246, 300 308, 204 338 L 202 228 Z"
            fill={airLive ? '#4C1D95' : '#1E1B4B'}
            fillOpacity={airLive ? 0.28 : 0.14}
            stroke="#7C3AED"
            strokeOpacity={airLive ? 0.75 : 0.35}
            strokeWidth="1.1"
          />

          {/* Cables de señal y pulsos viajeros animados */}
          {cableRoutes.map((route) => {
            const highlighted = isRouteHighlighted(route);
            const showPulse = !route.muted && (route.active || highlighted);
            const strokeColor = route.muted ? '#475569' : route.color;
            return (
              <g key={route.id}>
                <path
                  d={route.path}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={highlighted ? 2.6 : route.active ? 1.9 : 1.1}
                  strokeOpacity={route.muted ? 0.35 : highlighted ? 0.95 : route.active ? 0.78 : 0.3}
                  strokeDasharray={route.muted ? '4 4' : undefined}
                />
                {showPulse && (
                  <circle r={highlighted ? 4.2 : 3.2} fill={route.color}>
                    <animateMotion
                      dur={`${highlighted ? Math.max(0.55, route.speedSec * 0.72) : route.speedSec}s`}
                      repeatCount="indefinite"
                      path={route.path}
                    />
                  </circle>
                )}
              </g>
            );
          })}

          {/* Sensor táctil frontal O(1) AND: Cuerno Martillo */}
          <g onClick={() => setSelectedNode('CUERNO')} className="cursor-pointer">
            <rect
              x="156"
              y="4"
              width="88"
              height="24"
              rx="4"
              fill={hornActive ? '#3B0A16' : '#0B162C'}
              stroke={selectedNode === 'CUERNO' ? '#60A5FA' : hornActive ? '#F43F5E' : '#3B82F6'}
              strokeWidth={selectedNode === 'CUERNO' ? 2 : 1.2}
            />
            <text x="200" y="14" textAnchor="middle" fill={hornActive ? '#FDA4AF' : '#93C5FD'} fontSize="8" fontWeight="700">
              CUERNO AND={tactileState?.hornBit ?? 0}
            </text>
            <text x="200" y="24" textAnchor="middle" fill="#94A3B8" fontSize="7.2">
              {hornActive ? 'CONTACTO' : 'MARTILLO 0.29m'}
            </text>
          </g>

          {/* Nodos sensores cefálicos: Ojo Izq, Núcleo, Ojo Der */}
          <g
            onClick={() => setSelectedNode('OJO_IZQ')}
            className="cursor-pointer"
          >
            <rect
              x="82"
              y="54"
              width="66"
              height="32"
              rx="5"
              fill="#0B1626"
              stroke={selectedNode === 'OJO_IZQ' ? '#38BDF8' : bitsL > 0 ? '#0284C7' : '#334155'}
              strokeWidth={selectedNode === 'OJO_IZQ' ? 2 : 1.2}
            />
            <text x="115" y="67" textAnchor="middle" fill="#7DD3FC" fontSize="9" fontWeight="700">
              OJO L (V_L)
            </text>
            <text x="115" y="80" textAnchor="middle" fill="#E2E8F0" fontSize="9">
              {bitsL}/15 b
            </text>
          </g>

          <g
            onClick={() => setSelectedNode('NUCLEO')}
            className="cursor-pointer"
          >
            <rect
              x="164"
              y="36"
              width="72"
              height="30"
              rx="5"
              fill="#0A1B18"
              stroke={selectedNode === 'NUCLEO' ? '#34D399' : nucleusBits > 0 ? '#10B981' : '#334155'}
              strokeWidth={selectedNode === 'NUCLEO' ? 2 : 1.2}
            />
            <text x="200" y="49" textAnchor="middle" fill="#6EE7B7" fontSize="9" fontWeight="700">
              NÚCLEO N
            </text>
            <text x="200" y="61" textAnchor="middle" fill="#E2E8F0" fontSize="8.5">
              {nucleusBits}/15 b
            </text>
          </g>

          <g
            onClick={() => setSelectedNode('OJO_DER')}
            className="cursor-pointer"
          >
            <rect
              x="252"
              y="54"
              width="66"
              height="32"
              rx="5"
              fill="#1C160C"
              stroke={selectedNode === 'OJO_DER' ? '#FBBF24' : bitsR > 0 ? '#D97706' : '#334155'}
              strokeWidth={selectedNode === 'OJO_DER' ? 2 : 1.2}
            />
            <text x="285" y="67" textAnchor="middle" fill="#FCD34D" fontSize="9" fontWeight="700">
              OJO R (V_R)
            </text>
            <text x="285" y="80" textAnchor="middle" fill="#E2E8F0" fontSize="9">
              {bitsR}/15 b
            </text>
          </g>

          {/* Cerebro Mayor 12 × 9 (108 B) con zonas clicables: C3, (F6,C5), C6 */}
          <rect
            x="140"
            y="122"
            width="120"
            height="84"
            rx="7"
            fill="#0F172A"
            stroke="#64748B"
            strokeWidth="1.2"
          />
          <text x="200" y="135" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontWeight="700">
            CEREBRO 12×9 (108 B)
          </text>

          {/* Ducto C3 Izquierdo */}
          <g onClick={() => setSelectedNode('DUCTO_C3')} className="cursor-pointer">
            <rect
              x="145"
              y="141"
              width="32"
              height="58"
              rx="4"
              fill={legsState.muteDuctC3 ? '#2B0D14' : '#082F49'}
              stroke={
                selectedNode === 'DUCTO_C3'
                  ? '#22D3EE'
                  : legsState.muteDuctC3
                    ? '#F43F5E'
                    : '#0891B2'
              }
              strokeWidth={selectedNode === 'DUCTO_C3' ? 2 : 1.1}
            />
            <text x="161" y="160" textAnchor="middle" fill="#67E8F9" fontSize="9.5" fontWeight="700">
              C3
            </text>
            <text x="161" y="174" textAnchor="middle" fill="#E2E8F0" fontSize="9">
              {legsState.muteDuctC3 ? 'OFF' : snapshot.c3}
            </text>
            <text x="161" y="189" textAnchor="middle" fill="#94A3B8" fontSize="7.5">
              IZQ
            </text>
          </g>

          {/* Compuerta Central (F6, C5) */}
          <g onClick={() => setSelectedNode('F6_C5')} className="cursor-pointer">
            <rect
              x="181"
              y="141"
              width="38"
              height="58"
              rx="4"
              fill={f6Live ? '#451A03' : '#1E1B12'}
              stroke={selectedNode === 'F6_C5' ? '#FBBF24' : f6Live ? '#F59E0B' : '#78350F'}
              strokeWidth={selectedNode === 'F6_C5' ? 2 : 1.1}
            />
            <text x="200" y="158" textAnchor="middle" fill="#FDE68A" fontSize="8.5" fontWeight="700">
              (F6,C5)
            </text>
            <text x="200" y="173" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">
              {snapshot.f6}
            </text>
            <text x="200" y="189" textAnchor="middle" fill="#FCD34D" fontSize="7.5">
              {centralPwmUs}µs
            </text>
          </g>

          {/* Ducto C6 Derecho */}
          <g onClick={() => setSelectedNode('DUCTO_C6')} className="cursor-pointer">
            <rect
              x="223"
              y="141"
              width="32"
              height="58"
              rx="4"
              fill={legsState.muteDuctC6 ? '#2B0D14' : '#042F2E'}
              stroke={
                selectedNode === 'DUCTO_C6'
                  ? '#2DD4BF'
                  : legsState.muteDuctC6
                    ? '#F43F5E'
                    : '#0D9488'
              }
              strokeWidth={selectedNode === 'DUCTO_C6' ? 2 : 1.1}
            />
            <text x="239" y="160" textAnchor="middle" fill="#5EEAD4" fontSize="9.5" fontWeight="700">
              C6
            </text>
            <text x="239" y="174" textAnchor="middle" fill="#E2E8F0" fontSize="9">
              {legsState.muteDuctC6 ? 'OFF' : snapshot.c6}
            </text>
            <text x="239" y="189" textAnchor="middle" fill="#94A3B8" fontSize="7.5">
              DER
            </text>
          </g>

          {/* Estómago 108 en abdomen */}
          <g onClick={() => setSelectedNode('ESTOMAGO')} className="cursor-pointer">
            <rect
              x="156"
              y="264"
              width="88"
              height="44"
              rx="6"
              fill="#071B16"
              stroke={
                selectedNode === 'ESTOMAGO'
                  ? '#34D399'
                  : snapshot.estomago_masa <= 0
                    ? '#F43F5E'
                    : '#059669'
              }
              strokeWidth={selectedNode === 'ESTOMAGO' ? 2 : 1.2}
            />
            <text x="200" y="280" textAnchor="middle" fill="#6EE7B7" fontSize="8.5" fontWeight="700">
              ESTÓMAGO (Δ=0)
            </text>
            <text x="200" y="295" textAnchor="middle" fill="#F8FAFC" fontSize="10" fontWeight="700">
              {snapshot.estomago_masa}/108 · R:{snapshot.reserva_masa}
            </text>
          </g>

          {/* Élitros Izquierdo y Derecho (54 B + 54 B) */}
          <g onClick={() => setSelectedNode('ELITRO_I')} className="cursor-pointer">
            <rect
              x="76"
              y="314"
              width="68"
              height="32"
              rx="5"
              fill="#17102B"
              stroke={selectedNode === 'ELITRO_I' ? '#C4B5FD' : '#7C3AED'}
              strokeWidth={selectedNode === 'ELITRO_I' ? 2 : 1.1}
            />
            <text x="110" y="327" textAnchor="middle" fill="#DDD6FE" fontSize="8.5" fontWeight="700">
              ÉL_I · 54B
            </text>
            <text x="110" y="340" textAnchor="middle" fill="#E2E8F0" fontSize="9">
              {servoChannels.ELITRO_I?.pwmUs ?? 1500} µs
            </text>
          </g>

          <g onClick={() => setSelectedNode('ELITRO_D')} className="cursor-pointer">
            <rect
              x="256"
              y="314"
              width="68"
              height="32"
              rx="5"
              fill="#17102B"
              stroke={selectedNode === 'ELITRO_D' ? '#C4B5FD' : '#7C3AED'}
              strokeWidth={selectedNode === 'ELITRO_D' ? 2 : 1.1}
            />
            <text x="290" y="327" textAnchor="middle" fill="#DDD6FE" fontSize="8.5" fontWeight="700">
              ÉL_D · 54B
            </text>
            <text x="290" y="340" textAnchor="middle" fill="#E2E8F0" fontSize="9">
              {servoChannels.ELITRO_D?.pwmUs ?? 1500} µs
            </text>
          </g>

          {/* Zócalos de las 6 patas I1..I3 / D1..D3 con PWM en vivo */}
          {(
            [
              ['pata_i1', 42, 134, '#22D3EE'],
              ['pata_i2', 42, 196, '#22D3EE'],
              ['pata_i3', 42, 258, '#22D3EE'],
              ['pata_d1', 358, 134, '#2DD4BF'],
              ['pata_d2', 358, 196, '#2DD4BF'],
              ['pata_d3', 358, 258, '#2DD4BF'],
            ] as const
          ).map(([id, cx, cy, col]) => {
            const ch = servoChannels[id];
            const sel = selectedNode === id;
            const cut = ch?.estado === 'CORTE';
            const legHit = isLegTactileHit(id);
            return (
              <g key={id} onClick={() => setSelectedNode(id)} className="cursor-pointer">
                <rect
                  x={cx - 34}
                  y={cy - 18}
                  width="68"
                  height="36"
                  rx="5"
                  fill={cut ? '#280D14' : legHit ? '#062C22' : '#0B1220'}
                  stroke={sel ? col : cut ? '#F43F5E' : legHit ? '#34D399' : ch?.estado === 'ACTIVO' ? col : '#334155'}
                  strokeWidth={sel || legHit ? 2 : 1.1}
                />
                <text
                  x={cx}
                  y={cy - 4}
                  textAnchor="middle"
                  fill={cut ? '#FDA4AF' : legHit ? '#6EE7B7' : col}
                  fontSize="9.5"
                  fontWeight="700"
                >
                  {ch?.etiqueta}
                  {legHit ? '·T' : ''} · {ch?.estado === 'CORTE' ? 'OFF' : `${ch?.torquePct ?? 0}%`}
                </text>
                <text x={cx} y={cy + 10} textAnchor="middle" fill="#F1F5F9" fontSize="9">
                  {ch?.pwmUs ?? 1500} µs
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Salida PWM y corte causal por extremidad (I1..I3 / D1..D3) */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="space-y-1">
          {leftLegOrder.map((id) => renderLegStrip(id, 'left'))}
        </div>
        <div className="space-y-1">
          {rightLegOrder.map((id) => renderLegStrip(id, 'right'))}
        </div>
      </div>

      {/* Inspector de señal seleccionada para servo físico */}
      <div className="rounded border border-slate-800 bg-[#060911] px-2.5 py-1.5 text-[10px] space-y-0.5 tabular-nums">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-200 font-semibold truncate">{selectedInspector.titulo}</span>
          <span
            className={`font-bold shrink-0 ${
              selectedInspector.estadoText === 'CORTE'
                ? 'text-rose-300'
                : selectedInspector.estadoText === 'ACTIVO'
                  ? 'text-emerald-300'
                  : 'text-slate-400'
            }`}
          >
            {selectedInspector.estadoText}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 text-cyan-300">
          <span>PWM {selectedInspector.pwmText}</span>
          <span className="text-amber-300">{selectedInspector.parText}</span>
        </div>
        <p className="text-[9.5px] text-slate-400 leading-snug">{selectedInspector.detalle}</p>
      </div>

      {/* Controles causales en vivo (MOTOR ON/OFF, Corte C3/C6 y prueba metabólica rápida) */}
      <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
        <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
          <button
            type="button"
            onClick={onToggleMotor}
            className={`py-1.5 px-2 rounded border font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
              motorActivo
                ? 'bg-emerald-500/15 border-emerald-500/70 text-emerald-200 hover:bg-emerald-500/25'
                : 'bg-rose-500/20 border-rose-400 text-rose-200 hover:bg-rose-500/30'
            }`}
            title="Corte causal CN4: detiene el núcleo LUCT y neutraliza los servos en 1500 µs"
          >
            {motorActivo ? (
              <Power className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>Motor {motorActivo ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleDuctMute('C3')}
            className={`py-1.5 px-2 rounded border font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              legsState.muteDuctC3
                ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                : 'bg-[#111827] border-slate-700 text-cyan-200 hover:border-cyan-400'
            }`}
            title="Corta o restaura el bus izquierdo C3 (I1, I2, I3 y élitro izquierdo)"
          >
            {legsState.muteDuctC3 ? 'C3 Cortado' : 'Corte C3'}
          </button>

          <button
            type="button"
            onClick={() => onToggleDuctMute('C6')}
            className={`py-1.5 px-2 rounded border font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              legsState.muteDuctC6
                ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                : 'bg-[#111827] border-slate-700 text-teal-200 hover:border-teal-400'
            }`}
            title="Corta o restaura el bus derecho C6 (D1, D2, D3 y élitro derecho)"
          >
            {legsState.muteDuctC6 ? 'C6 Cortado' : 'Corte C6'}
          </button>
        </div>

        {(onForceHungerSpend || onForceThirstSpend || (snapshot.estomago_masa <= 0 && onReanimate)) && (
          <div className="flex items-center justify-between gap-1.5 text-[10px]">
            {onForceHungerSpend && (
              <button
                type="button"
                onClick={onForceHungerSpend}
                className="flex-1 py-1 px-2 rounded border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 cursor-pointer whitespace-nowrap"
              >
                Gastar −18 Hambre
              </button>
            )}
            {onForceThirstSpend && (
              <button
                type="button"
                onClick={onForceThirstSpend}
                className="flex-1 py-1 px-2 rounded border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 cursor-pointer whitespace-nowrap"
              >
                Gastar −18 Sed
              </button>
            )}
            {snapshot.estomago_masa <= 0 && onReanimate && (
              <button
                type="button"
                onClick={onReanimate}
                className="flex-1 py-1 px-2 rounded border border-emerald-400 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 font-bold cursor-pointer whitespace-nowrap"
              >
                Reanimar (+54)
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
