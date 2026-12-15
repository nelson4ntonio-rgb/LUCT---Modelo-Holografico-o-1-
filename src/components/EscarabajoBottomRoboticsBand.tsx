/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * FRANJA INFERIOR SIEMPRE VISIBLE: TELEMETRÍA COMPLETA, FICHA DE HARDWARE C99 Y TABLA PIN-A-PIN
 * - Fila 1: Estado fisiológico / balance Δ=0 (izquierda) + Retinas 5×3 de las 3 cámaras,
 *   osciloscopio F6/C3/C6, THIDS, ADN20 y frecuencia de pulsos (derecha).
 * - Fila 2: Ficha de Especificaciones de Implementación Robótica del núcleo C99 congelado
 *   (izquierda) + Tabla interactiva Pin-a-Pin ESP32 / RP2040 con PWM en vivo (derecha).
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Cpu, Activity, Radio, Cable, Layers } from 'lucide-react';
import {
  Burrow3D,
  CapacitiveReferenceMode,
  EYE_TEX_HEIGHT,
  EYE_TEX_WIDTH,
  EyeRetinaExtraction,
  GapSelfPerception,
  PerceptionFocusLatchState,
  PriorityWaypointState,
  TactileProbesReading,
} from '../kernel/luct_3d_dotfly_world';
import {
  AGUA_MAX_MASA,
  BasalClockState,
  BitPulsePacemakerResult,
  CaveInvariantTHIDS,
  ESTOMAGO_MAX_MASA,
  LuctPortSnapshot,
  MetabolicMultiplier,
  ThreeCameraPulseRegulator,
  formatAdn20Hex,
  getAccionMotoraNombre,
  getEstadoArmonicoNombre,
} from '../kernel/luct_ports_engine';
import { SixLegsBridgeState } from '../kernel/luct_legs_chip_bridge';
import { OdorCaloricExtraction } from '../kernel/luct_odor_grid';
import { FlightElytraState, WindTurbulenceState } from '../kernel/luct_flight_elytra';
import { CaveEntryScototaxisState, PathRing12State } from '../kernel/luct_path_ring12';
import { LiveCanvasTelemetryData, TelemetrySample } from './EscarabajoDotFlyLeftPanels';
import { BasalClockDialSvg } from './EscarabajoMissionChecklistBar';
import {
  computeCentralGatePwmUs,
  computeElytronServoPwmUs,
  computeLegServoPwmUs,
} from './EscarabajoDorsalServoPanel';

type McuTarget = 'ESP32' | 'RP2040';

export interface EscarabajoBottomRoboticsBandProps {
  liveCanvasRef: React.MutableRefObject<LiveCanvasTelemetryData>;
  canvasVersion: number;
  snapshot: LuctPortSnapshot;
  bitsL: number;
  bitsR: number;
  motorActivo: boolean;
  speedMps: number;
  elevationY: number;
  rollDeg: number;
  dorsalLux: number;
  inShadow: boolean;
  hammingBestLabel: string;
  hammingBestDist: number;
  legsState: SixLegsBridgeState;
  flightState: FlightElytraState | null;
  windState: WindTurbulenceState | null;
  odorEye: OdorCaloricExtraction | null;
  caveState: CaveInvariantTHIDS | null;
  pathRing12: PathRing12State | null;
  caveEntry: CaveEntryScototaxisState | null;
  pulseReg: ThreeCameraPulseRegulator | null;
  pacemakerState?: BitPulsePacemakerResult | null;
  priorityWaypoint?: PriorityWaypointState | null;
  burrow?: Burrow3D | null;
  perceptionFocusLatch?: PerceptionFocusLatchState | null;
  basalClock?: BasalClockState | null;
  gapInfo?: GapSelfPerception | null;
  tactileState?: TactileProbesReading | null;
  capacitiveMode: CapacitiveReferenceMode;
  onChangeCapacitiveMode: (mode: CapacitiveReferenceMode) => void;
  metabolicMultiplier: MetabolicMultiplier;
  onChangeMetabolicMultiplier: (m: MetabolicMultiplier) => void;
}

function drawRetina5x3(
  canvas: HTMLCanvasElement | null,
  eye: EyeRetinaExtraction | null,
  maskDelta: readonly number[],
  accentFill: string
): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#060911';
  ctx.fillRect(0, 0, w, h);

  if (eye) {
    const off = document.createElement('canvas');
    off.width = EYE_TEX_WIDTH;
    off.height = EYE_TEX_HEIGHT;
    const octx = off.getContext('2d');
    if (octx) {
      const img = octx.createImageData(EYE_TEX_WIDTH, EYE_TEX_HEIGHT);
      for (let i = 0; i < eye.grayBuffer30x18.length; i++) {
        const lum = eye.grayBuffer30x18[i];
        const p = i * 4;
        img.data[p] = lum;
        img.data[p + 1] = lum;
        img.data[p + 2] = lum;
        img.data[p + 3] = 255;
      }
      octx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, w, h);
    }
  }

  const cw = w / 5;
  const ch = h / 3;
  ctx.lineWidth = 1;
  for (let u = 0; u < 3; u++) {
    for (let v = 0; v < 5; v++) {
      const active = (maskDelta[u * 5 + v] ?? 0) !== 0;
      if (active) {
        ctx.fillStyle = accentFill;
        ctx.fillRect(v * cw + 1, u * ch + 1, cw - 2, ch - 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      } else {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      }
      ctx.strokeRect(v * cw + 0.5, u * ch + 0.5, cw - 1, ch - 1);
    }
  }
}

function drawNucleo5x3(
  canvas: HTMLCanvasElement | null,
  odor: OdorCaloricExtraction | null
): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#060911';
  ctx.fillRect(0, 0, w, h);

  if (odor) {
    const off = document.createElement('canvas');
    off.width = EYE_TEX_WIDTH;
    off.height = EYE_TEX_HEIGHT;
    const octx = off.getContext('2d');
    if (octx) {
      const img = octx.createImageData(EYE_TEX_WIDTH, EYE_TEX_HEIGHT);
      for (let i = 0; i < odor.grayBuffer30x18.length; i++) {
        const lum = odor.grayBuffer30x18[i];
        const p = i * 4;
        img.data[p] = lum;
        img.data[p + 1] = lum;
        img.data[p + 2] = lum;
        img.data[p + 3] = 255;
      }
      octx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, w, h);
    }
  }

  const cw = w / 5;
  const ch = h / 3;
  ctx.lineWidth = 1.2;
  for (let u = 0; u < 3; u++) {
    for (let v = 0; v < 5; v++) {
      const idx = u * 5 + v;
      const isFood = (odor?.comidaMask5x3[idx] ?? 0) === 1;
      const isWater = (odor?.aguaMask5x3[idx] ?? 0) === 1;
      const isBurrow = (odor?.madrigueraMask5x3?.[idx] ?? 0) === 1;
      if (isFood) {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.36)';
        ctx.fillRect(v * cw + 1, u * ch + 1, cw - 2, ch - 2);
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.95)';
      } else if (isWater) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
        ctx.fillRect(v * cw + 1, u * ch + 1, cw - 2, ch - 2);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.95)';
      } else if (isBurrow) {
        ctx.fillStyle = 'rgba(217, 70, 239, 0.28)';
        ctx.fillRect(v * cw + 1, u * ch + 1, cw - 2, ch - 2);
        ctx.strokeStyle = 'rgba(232, 121, 249, 0.95)';
      } else {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      }
      ctx.strokeRect(v * cw + 0.5, u * ch + 0.5, cw - 1, ch - 1);

      // Subdividir visualmente SOLO la celda principal del Foco de Percepción en 6×6 sub-cuadros
      const pf = odor?.perceptionFocus;
      if (pf?.detected && pf.primaryCellIdx === idx) {
        const sw = cw / 6;
        const sh = ch / 6;
        for (let sy = 0; sy < 6; sy++) {
          for (let sx = 0; sx < 6; sx++) {
            if (pf.subGrid6x6[sy * 6 + sx] === 1) {
              ctx.fillStyle = 'rgba(240, 171, 252, 0.82)';
              ctx.fillRect(v * cw + sx * sw + 0.5, u * ch + sy * sh + 0.5, sw - 0.8, sh - 0.8);
            }
          }
        }
        ctx.strokeStyle = '#F0ABFC';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(v * cw + 0.8, u * ch + 0.8, cw - 1.6, ch - 1.6);
        ctx.lineWidth = 1.2;
      }
    }
  }
}

function drawSynapticScope(
  canvas: HTMLCanvasElement | null,
  history: readonly TelemetrySample[]
): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#060911';
  ctx.fillRect(0, 0, w, h);

  // Grilla de referencia 1px
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.38)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h - 6);
  ctx.lineTo(w, h - 6);
  ctx.moveTo(0, Math.floor(h * 0.5));
  ctx.lineTo(w, Math.floor(h * 0.5));
  ctx.stroke();

  if (history.length < 2) return;
  const stepX = w / Math.max(1, history.length - 1);

  // C3 (cyan)
  ctx.strokeStyle = '#22D3EE';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  history.forEach((s, i) => {
    const y = h - 6 - Math.min(1, s.c3 / 42) * (h - 12);
    if (i === 0) ctx.moveTo(0, y);
    else ctx.lineTo(i * stepX, y);
  });
  ctx.stroke();

  // C6 (amber/orange)
  ctx.strokeStyle = '#FB923C';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  history.forEach((s, i) => {
    const y = h - 6 - Math.min(1, s.c6 / 42) * (h - 12);
    if (i === 0) ctx.moveTo(0, y);
    else ctx.lineTo(i * stepX, y);
  });
  ctx.stroke();

  // F6_C5_OUT (rose)
  ctx.strokeStyle = '#FB7185';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  history.forEach((s, i) => {
    const y = h - 6 - Math.min(1, s.f6 / 63) * (h - 12);
    if (i === 0) ctx.moveTo(0, y);
    else ctx.lineTo(i * stepX, y);
  });
  ctx.stroke();
}

interface PinMappingRow {
  canal: string;
  destino: string;
  esp32Pin: string;
  esp32Periph: string;
  rp2040Pin: string;
  rp2040Periph: string;
  rango: string;
  valorVivo: string;
  estado: 'ACTIVO' | 'REPOSO' | 'CORTE' | 'RECOGIDA' | 'ANCLA' | 'SENSOR';
}

export const EscarabajoBottomRoboticsBand: React.FC<EscarabajoBottomRoboticsBandProps> = ({
  liveCanvasRef,
  canvasVersion,
  snapshot,
  bitsL,
  bitsR,
  motorActivo,
  speedMps,
  elevationY,
  rollDeg,
  dorsalLux,
  inShadow,
  hammingBestLabel,
  hammingBestDist,
  legsState,
  flightState,
  windState,
  odorEye,
  caveState,
  pathRing12,
  caveEntry,
  pulseReg,
  pacemakerState,
  priorityWaypoint,
  burrow,
  perceptionFocusLatch,
  basalClock,
  gapInfo,
  tactileState,
  capacitiveMode,
  onChangeCapacitiveMode,
  metabolicMultiplier,
  onChangeMetabolicMultiplier,
}) => {
  const [mcuTarget, setMcuTarget] = useState<McuTarget>('ESP32');

  const eyeLCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const eyeRCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const nucleoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scopeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const data = liveCanvasRef.current;
    drawRetina5x3(eyeLCanvasRef.current, data.leftEye, data.leftMaskDelta, 'rgba(34, 211, 238, 0.36)');
    drawRetina5x3(eyeRCanvasRef.current, data.rightEye, data.rightMaskDelta, 'rgba(245, 158, 11, 0.36)');
    drawNucleo5x3(nucleoCanvasRef.current, data.odorEye);
    drawSynapticScope(scopeCanvasRef.current, data.history);
  }, [canvasVersion, liveCanvasRef]);

  const sumaMetabolica = snapshot.estomago_masa + snapshot.reserva_masa;
  const deltaMetabolica = sumaMetabolica - ESTOMAGO_MAX_MASA;
  const sumaAgua = snapshot.agua_masa + snapshot.reserva_agua_masa;
  const deltaAgua = sumaAgua - AGUA_MAX_MASA;

  const estomagoPct = Math.max(0, Math.min(100, Math.round((snapshot.estomago_masa * 100) / ESTOMAGO_MAX_MASA)));
  const aguaPct = Math.max(0, Math.min(100, Math.round((snapshot.agua_masa * 100) / AGUA_MAX_MASA)));

  const pinRows = useMemo<PinMappingRow[]>(() => {
    const legMap = new Map<string, SixLegsBridgeState['legs'][number]>();
    legsState.legs.forEach((leg) => legMap.set(leg.id, leg));

    const getLeg = (id: string) => {
      const leg = legMap.get(id);
      if (!leg) {
        return { pwmUs: 1500, torquePct: 0, estado: 'REPOSO' as const };
      }
      return computeLegServoPwmUs({
        sweepRad: leg.sweepRad,
        ductLoad: leg.ductLoad,
        muted: leg.muted,
        anchorLock: leg.anchorLock,
        legsTuckedForFlight: legsState.legsTuckedForFlight,
        motorActivo,
        estomagoMasa: snapshot.estomago_masa,
      });
    };

    const i1 = getLeg('pata_i1');
    const i2 = getLeg('pata_i2');
    const i3 = getLeg('pata_i3');
    const d1 = getLeg('pata_d1');
    const d2 = getLeg('pata_d2');
    const d3 = getLeg('pata_d3');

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
    const centralPwm = computeCentralGatePwmUs(
      snapshot.giro_neto,
      motorActivo,
      snapshot.estomago_masa
    );

    return [
      {
        canal: 'C3 → I1',
        destino: 'Servo Pata Izq Frontal',
        esp32Pin: 'GPIO 13',
        esp32Periph: 'LEDC Ch0 · 50 Hz',
        rp2040Pin: 'GP2',
        rp2040Periph: 'PWM Slice 1A · 50 Hz',
        rango: '1000–2000 µs',
        valorVivo: `${i1.pwmUs} µs (${i1.torquePct}%)`,
        estado: i1.estado,
      },
      {
        canal: 'C3 → I2',
        destino: 'Servo Pata Izq Media',
        esp32Pin: 'GPIO 14',
        esp32Periph: 'LEDC Ch1 · 50 Hz',
        rp2040Pin: 'GP3',
        rp2040Periph: 'PWM Slice 1B · 50 Hz',
        rango: '1000–2000 µs',
        valorVivo: `${i2.pwmUs} µs (${i2.torquePct}%)`,
        estado: i2.estado,
      },
      {
        canal: 'C3 → I3',
        destino: 'Servo Pata Izq Trasera',
        esp32Pin: 'GPIO 27',
        esp32Periph: 'LEDC Ch2 · 50 Hz',
        rp2040Pin: 'GP4',
        rp2040Periph: 'PWM Slice 2A · 50 Hz',
        rango: '1000–2000 µs',
        valorVivo: `${i3.pwmUs} µs (${i3.torquePct}%)`,
        estado: i3.estado,
      },
      {
        canal: 'C6 → D1',
        destino: 'Servo Pata Der Frontal',
        esp32Pin: 'GPIO 26',
        esp32Periph: 'LEDC Ch3 · 50 Hz',
        rp2040Pin: 'GP5',
        rp2040Periph: 'PWM Slice 2B · 50 Hz',
        rango: '1000–2000 µs',
        valorVivo: `${d1.pwmUs} µs (${d1.torquePct}%)`,
        estado: d1.estado,
      },
      {
        canal: 'C6 → D2',
        destino: 'Servo Pata Der Media',
        esp32Pin: 'GPIO 25',
        esp32Periph: 'LEDC Ch4 · 50 Hz',
        rp2040Pin: 'GP6',
        rp2040Periph: 'PWM Slice 3A · 50 Hz',
        rango: '1000–2000 µs',
        valorVivo: `${d2.pwmUs} µs (${d2.torquePct}%)`,
        estado: d2.estado,
      },
      {
        canal: 'C6 → D3',
        destino: 'Servo Pata Der Trasera',
        esp32Pin: 'GPIO 33',
        esp32Periph: 'LEDC Ch5 · 50 Hz',
        rp2040Pin: 'GP7',
        rp2040Periph: 'PWM Slice 3B · 50 Hz',
        rango: '1000–2000 µs',
        valorVivo: `${d3.pwmUs} µs (${d3.torquePct}%)`,
        estado: d3.estado,
      },
      {
        canal: 'C3 → ÉL_I',
        destino: 'Servo Élitro Izquierdo (54 B)',
        esp32Pin: 'GPIO 32',
        esp32Periph: 'LEDC Ch6 · 50 Hz',
        rp2040Pin: 'GP8',
        rp2040Periph: 'PWM Slice 4A · 50 Hz',
        rango: '1000–2000 µs',
        valorVivo: `${elI.pwmUs} µs (${elI.torquePct}%)`,
        estado: elI.estado,
      },
      {
        canal: 'C6 → ÉL_D',
        destino: 'Servo Élitro Derecho (54 B)',
        esp32Pin: 'GPIO 18',
        esp32Periph: 'LEDC Ch7 · 50 Hz',
        rp2040Pin: 'GP9',
        rp2040Periph: 'PWM Slice 4B · 50 Hz',
        rango: '1000–2000 µs',
        valorVivo: `${elD.pwmUs} µs (${elD.torquePct}%)`,
        estado: elD.estado,
      },
      {
        canal: '(F6, C5)',
        destino: 'Bus Dirección / Freno Escape',
        esp32Pin: 'GPIO 19',
        esp32Periph: 'LEDC Ch8 · 50 Hz',
        rp2040Pin: 'GP10',
        rp2040Periph: 'PWM Slice 5A · 50 Hz',
        rango: '1000–2000 µs',
        valorVivo: `${centralPwm} µs (F6=${snapshot.f6})`,
        estado: !motorActivo || snapshot.estomago_masa <= 0 ? 'CORTE' : snapshot.f6 > 0 ? 'ACTIVO' : 'REPOSO',
      },
      {
        canal: 'V_L / V_R / N',
        destino: '3 Retinas 5×3 (ToF / Óptico)',
        esp32Pin: 'GPIO 21 / 22',
        esp32Periph: 'I2C0 SDA / SCL (400 kHz)',
        rp2040Pin: 'GP0 / GP1',
        rp2040Periph: 'I2C0 SDA / SCL (400 kHz)',
        rango: '15 bits × 3',
        valorVivo: `L:${bitsL} · R:${bitsR} · N:${(odorEye?.comidaBitsCount ?? 0) + (odorEye?.aguaBitsCount ?? 0)}`,
        estado: 'SENSOR',
      },
      {
        canal: 'LUX DORSAL',
        destino: 'Fotodiodo Techo / Sombra',
        esp32Pin: 'GPIO 34',
        esp32Periph: 'ADC1_CH6 (12-bit)',
        rp2040Pin: 'GP26',
        rp2040Periph: 'ADC0 (12-bit)',
        rango: '0–100 % lux',
        valorVivo: `${Math.round(dorsalLux * 100)} % ${inShadow ? '(SOMBRA)' : '(LUZ)'}`,
        estado: 'SENSOR',
      },
      {
        canal: 'TÁCTIL AND',
        destino: 'Cuerno Martillo + Patas I/D',
        esp32Pin: 'GPIO 35/36/39',
        esp32Periph: 'GPIO Digital In (O(1) AND)',
        rp2040Pin: 'GP11–GP13',
        rp2040Periph: 'GPIO Digital In (O(1) AND)',
        rango: '3 canales (0/1)',
        valorVivo: `C:${tactileState?.hornBit ?? 0} · Patas I:${tactileState?.legLeftHit ?? 0}/D:${tactileState?.legRightHit ?? 0}`,
        estado: 'SENSOR',
      },
      {
        canal: 'CN4 CUT',
        destino: 'Relé Corte Motor / Emergencia',
        esp32Pin: 'GPIO 16',
        esp32Periph: 'GPIO Digital Out',
        rp2040Pin: 'GP15',
        rp2040Periph: 'GPIO Digital Out',
        rango: 'HIGH / LOW',
        valorVivo: motorActivo ? 'HIGH (ACTIVO)' : 'LOW (CORTE)',
        estado: motorActivo ? 'ACTIVO' : 'CORTE',
      },
    ];
  }, [
    bitsL,
    bitsR,
    dorsalLux,
    flightState?.elitroDerLoad,
    flightState?.elitroIzqLoad,
    flightState?.isAirborne,
    inShadow,
    legsState.muteDuctC3,
    legsState.muteDuctC6,
    legsState.legs,
    legsState.legsTuckedForFlight,
    motorActivo,
    odorEye?.aguaBitsCount,
    odorEye?.comidaBitsCount,
    snapshot.estomago_masa,
    snapshot.f6,
    snapshot.giro_neto,
    tactileState,
  ]);

  const estadoColor = (estado: PinMappingRow['estado']): string => {
    switch (estado) {
      case 'ACTIVO':
        return 'text-emerald-300';
      case 'CORTE':
        return 'text-rose-400';
      case 'RECOGIDA':
        return 'text-sky-300';
      case 'ANCLA':
        return 'text-amber-300';
      case 'SENSOR':
        return 'text-cyan-300';
      default:
        return 'text-slate-500';
    }
  };

  return (
    <section className="rounded-lg border border-slate-800 bg-[#070B13] overflow-hidden font-mono text-xs text-slate-200">
      {/* FILA 1: TELEMETRÍA FISIOLÓGICA (IZQ) + SEÑALES SINÁPTICAS Y 3 RETINAS 5×3 (DER) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 border-b border-slate-800">
        {/* COL 1: ESTADO METABÓLICO, CONSERVACIÓN Δ=0, VUELO CAMPO 15, ANILLO MOD-12 Y REFUGIO */}
        <div className="xl:col-span-5 p-3 border-b xl:border-b-0 xl:border-r border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-200">
              <Activity className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Estado Metabólico, Motor y Campo 15</span>
            </div>
            <span
              className={`text-[10px] font-bold tabular-nums ${
                deltaMetabolica === 0 && snapshot.delta_masa === 0
                  ? 'text-emerald-300'
                  : 'text-rose-400'
              }`}
            >
              Estómago + Reserva = {sumaMetabolica} (Δ = {deltaMetabolica})
            </span>
          </div>

          {/* Barras Estómago / Agua */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 tabular-nums">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Estómago / Reserva</span>
                <span className={snapshot.hambre_gate === 1 ? 'text-amber-300 font-bold' : 'text-emerald-300 font-bold'}>
                  {snapshot.estomago_masa} + {snapshot.reserva_masa} = {sumaMetabolica}
                </span>
              </div>
              <div className="h-2 w-full bg-slate-900 border border-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    snapshot.estomago_masa <= 0
                      ? 'bg-rose-500'
                      : snapshot.hambre_gate === 1
                        ? 'bg-amber-400'
                        : 'bg-emerald-400'
                  }`}
                  style={{ width: `${estomagoPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>
                  hambre_gate:{' '}
                  <strong className={snapshot.hambre_gate === 1 ? 'text-amber-300' : 'text-slate-300'}>
                    {snapshot.hambre_gate}
                  </strong>
                </span>
                <span>masa_red Δ = {snapshot.delta_masa}</span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Agua / Res. Agua</span>
                <span className={snapshot.sed_gate === 1 ? 'text-sky-300 font-bold' : 'text-cyan-300 font-bold'}>
                  {snapshot.agua_masa} + {snapshot.reserva_agua_masa} = {sumaAgua}
                </span>
              </div>
              <div className="h-2 w-full bg-slate-900 border border-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    snapshot.sed_gate === 1 ? 'bg-sky-400' : 'bg-cyan-400'
                  }`}
                  style={{ width: `${aguaPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>
                  sed_gate:{' '}
                  <strong className={snapshot.sed_gate === 1 ? 'text-sky-300' : 'text-slate-300'}>
                    {snapshot.sed_gate}
                  </strong>
                </span>
                <span>Δ agua = {deltaAgua}</span>
              </div>
            </div>
          </div>

          {/* Reloj Interno Basal (desgaste natural por ciclo de tiempo incluso en 0,00 m/s) */}
          <div className="border border-slate-800 bg-[#090E18] px-2.5 py-2 flex items-center justify-between gap-3 tabular-nums text-[10px]">
            <div className="flex items-center gap-2.5 min-w-0">
              <BasalClockDialSvg
                clock={basalClock}
                size={46}
                hambreGate={snapshot.hambre_gate}
              />
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-bold text-slate-200 uppercase tracking-wide flex items-center gap-1.5">
                  <span>Reloj Interno Basal</span>
                  <span
                    className={`text-[9px] px-1 border ${
                      basalClock?.running
                        ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {basalClock?.running ? 'ACTIVO' : 'DETENIDO'}
                  </span>
                </div>
                <div className="text-slate-300">
                  Estómago: <strong>{basalClock?.foodTickInCycle ?? 0}/{basalClock?.foodPeriodTicks ?? 36} t</strong>{' '}
                  (ciclos: <strong className="text-emerald-300">{basalClock?.foodCyclesCompleted ?? 0}</strong>) ·
                  Agua: <strong>{basalClock?.waterTickInCycle ?? 0}/{basalClock?.waterPeriodTicks ?? 48} t</strong>{' '}
                  (ciclos: <strong className="text-sky-300">{basalClock?.waterCyclesCompleted ?? 0}</strong>)
                </div>
                <div className="text-slate-400">
                  Marca {basalClock?.dialSector12 ?? 0}/12 ({basalClock?.handAngleDeg ?? 0}°) ·{' '}
                  Hambre:{' '}
                  <strong className={snapshot.hambre_gate === 1 ? 'text-amber-300' : 'text-emerald-300'}>
                    {snapshot.hambre_gate === 1
                      ? 'ACTIVA'
                      : `${(basalClock?.etaHungerSec ?? 0).toFixed(1)} s (${basalClock?.unitsToHunger ?? 0} u)`}
                  </strong>{' '}
                  · Sed:{' '}
                  <strong className={snapshot.sed_gate === 1 ? 'text-sky-300' : 'text-cyan-300'}>
                    {snapshot.sed_gate === 1
                      ? 'ACTIVA'
                      : `${(basalClock?.etaThirstSec ?? 0).toFixed(1)} s (${basalClock?.unitsToThirst ?? 0} u)`}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Tabla compacta de estado motor, vuelo Campo 15, anillo mod-12 y refugio */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-slate-800 border border-slate-800 tabular-nums text-[10px]">
            <div className="bg-[#090E18] px-2 py-1.5">
              <div className="text-slate-500 uppercase">Acción Motora</div>
              <div className="text-slate-100 font-bold truncate">
                {motorActivo ? getAccionMotoraNombre(snapshot.accion) : 'MOTOR_CORTE'}
              </div>
              <div className="text-slate-400">{getEstadoArmonicoNombre(snapshot.estado)}</div>
            </div>
            <div className="bg-[#090E18] px-2 py-1.5">
              <div className="text-slate-500 uppercase">Cinemática 3D</div>
              <div className="text-cyan-300 font-bold">
                {speedMps.toFixed(2)} m/s · y={elevationY.toFixed(2)} m
              </div>
              <div className="text-slate-400">Alabeo {rollDeg}° · {flightState?.isAirborne ? 'AIRE' : 'SUELO'}</div>
            </div>
            <div className="bg-[#090E18] px-2 py-1.5">
              <div className="text-slate-500 uppercase">Campo 15 / Viento</div>
              <div className="text-emerald-300 font-bold truncate">
                slot {flightState?.campo15Slot ?? 7}/14 · ΔV={flightState?.deltaV ?? 0}
              </div>
              <div className="text-slate-400 truncate">
                {flightState?.campo15Status ?? 'REPOSO'} · {windState?.activeGustLabel ?? 'CALMA'}
              </div>
            </div>
            <div className="bg-[#090E18] px-2 py-1.5">
              <div className="text-slate-500 uppercase">Anillo Mod-12 / Cueva</div>
              <div className="text-indigo-300 font-bold truncate">
                S{pathRing12?.currentSector ?? 0}→S{pathRing12 && pathRing12.returnSector >= 0 ? pathRing12.returnSector : '-'} (Δ={pathRing12?.deltaMasa ?? 0})
              </div>
              <div className="text-slate-400 truncate">
                {caveEntry?.phase ?? 'INACTIVO'} · lux {Math.round(dorsalLux * 100)}%
              </div>
            </div>
          </div>

          {/* Controles rápidos de metabolismo y referencia capacitiva */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px]">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">Ritmo metabólico:</span>
              {([1, 2, 4] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeMetabolicMultiplier(m)}
                  className={`px-2 py-0.5 border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    metabolicMultiplier === m
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                      : 'bg-[#0C1220] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  ×{m}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">Ref. Capacitiva:</span>
              {(
                [
                  ['MEMORIA_CAPACITIVA_ESPEJO', 'C Espejo'],
                  ['CUADRO_ANTERIOR_T1', 'T-1'],
                  ['ESCENA_VACIA_REF', 'Escena Ref'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeCapacitiveMode(mode)}
                  className={`px-2 py-0.5 border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    capacitiveMode === mode
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                      : 'bg-[#0C1220] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* COL 2: SEÑALES SINÁPTICAS, 3 RETINAS 5×3, THIDS, ADN20, C3/C6/F6 Y PULSOS */}
        <div className="xl:col-span-7 p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-200">
              <Radio className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Señales Sinápticas y Puertos E/S (3 Retinas 5×3 · THIDS · ADN20)</span>
            </div>
            <div className="flex items-center gap-3 text-[10px] tabular-nums">
              <span className="text-cyan-300">C3 = {snapshot.c3}</span>
              <span className="text-amber-300">C6 = {snapshot.c6}</span>
              <span className={snapshot.f6 > 0 ? 'text-rose-400 font-bold' : 'text-slate-400'}>
                F6_C5 = {snapshot.f6}
              </span>
              <span className="text-slate-300">giro = {snapshot.giro_neto}</span>
              <span className="text-emerald-300">
                20 Hz · Pulso {pulseReg?.pulseLevel15 ?? 0}/15 ({(pulseReg?.pulseSpeedMps ?? 0).toFixed(2)} m/s)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
            {/* 3 Retinas 5×3 en vivo */}
            <div className="md:col-span-7 grid grid-cols-3 gap-2">
              <div className="border border-slate-800 bg-[#060911] p-1.5 space-y-1">
                <div className="flex items-center justify-between text-[10px] tabular-nums">
                  <span className="text-cyan-300 font-bold">V_L 5×3</span>
                  <span className="text-slate-400">{bitsL}/15 b</span>
                </div>
                <canvas
                  ref={eyeLCanvasRef}
                  width={120}
                  height={72}
                  className="w-full h-auto block border border-slate-800/90"
                />
              </div>

              <div className="border border-slate-800 bg-[#060911] p-1.5 space-y-1">
                <div className="flex items-center justify-between text-[10px] tabular-nums">
                  <span className="text-amber-300 font-bold">V_R 5×3</span>
                  <span className="text-slate-400">{bitsR}/15 b</span>
                </div>
                <canvas
                  ref={eyeRCanvasRef}
                  width={120}
                  height={72}
                  className="w-full h-auto block border border-slate-800/90"
                />
              </div>

              <div className="border border-slate-800 bg-[#060911] p-1.5 space-y-1">
                <div className="flex items-center justify-between text-[10px] tabular-nums">
                  <span className="text-emerald-300 font-bold">Núcleo 5×3</span>
                  <span className="text-slate-400">
                    C:{odorEye?.comidaBitsCount ?? 0} A:{odorEye?.aguaBitsCount ?? 0}
                  </span>
                </div>
                <canvas
                  ref={nucleoCanvasRef}
                  width={120}
                  height={72}
                  className="w-full h-auto block border border-slate-800/90"
                />
              </div>
            </div>

            {/* Osciloscopio C3 / C6 / F6 + THIDS + ADN20 */}
            <div className="md:col-span-5 space-y-2">
              <div className="border border-slate-800 bg-[#060911] p-1.5">
                <div className="flex items-center justify-between text-[9px] text-slate-400 mb-1">
                  <span>Osciloscopio Sináptico</span>
                  <span className="flex items-center gap-2">
                    <span className="text-cyan-300">C3</span>
                    <span className="text-orange-300">C6</span>
                    <span className="text-rose-400">F6</span>
                  </span>
                </div>
                <canvas
                  ref={scopeCanvasRef}
                  width={260}
                  height={56}
                  className="w-full h-14 block"
                />
              </div>

              <div className="grid grid-cols-2 gap-px bg-slate-800 border border-slate-800 text-[10px] tabular-nums">
                <div className="bg-[#090E18] px-2 py-1.5">
                  <div className="text-slate-500">ADN20 / Hamming</div>
                  <div className="text-emerald-300 font-bold">{formatAdn20Hex(snapshot.adn20)}</div>
                  <div className="text-slate-400 truncate">
                    {hammingBestLabel || 'sin firma'} (d={hammingBestDist})
                  </div>
                </div>
                <div className="bg-[#090E18] px-2 py-1.5">
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Cueva THIDS</span>
                    <span className={caveState?.isCave ? 'text-emerald-300 font-bold' : 'text-slate-400'}>
                      {caveState?.word5Bin ?? '00000'}
                    </span>
                  </div>
                  <div className="text-cyan-200 tracking-widest leading-tight mt-0.5 text-[9px]">
                    {(caveState?.binaryRows3 ?? ['00000', '00000', '00000']).join(' / ')}
                  </div>
                </div>
              </div>

              {/* Sensores Táctiles O(1) AND + Marcapasos t_mod7 / flow_mask / M_cuerpo & M_hueco */}
              <div className="grid grid-cols-2 gap-px bg-slate-800 border border-slate-800 text-[10px] tabular-nums">
                <div className="bg-[#090E18] px-2 py-1">
                  <div className="text-slate-500">Cuerno Martillo AND</div>
                  <div className={tactileState?.hornBit === 1 ? 'text-rose-400 font-bold' : 'text-blue-300 font-bold'}>
                    {tactileState?.hornBit ?? 0} · {tactileState?.hornBit === 1 ? 'TOPE' : 'LIBRE'}
                  </div>
                </div>
                <div className="bg-[#090E18] px-2 py-1">
                  <div className="text-slate-500">Patas Tigmotaxis</div>
                  <div className={tactileState?.legLeftHit || tactileState?.legRightHit ? 'text-emerald-300 font-bold' : 'text-slate-300 font-bold'}>
                    I:{(tactileState?.legLeftMask3 ?? 0).toString(2).padStart(3, '0')} · D:{(tactileState?.legRightMask3 ?? 0).toString(2).padStart(3, '0')}
                  </div>
                </div>
                <div className="bg-[#090E18] px-2 py-1">
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Pulso t_mod7</span>
                    <span className={pacemakerState?.fatigueCapped ? 'text-amber-300 font-bold' : 'text-cyan-300'}>
                      M{pacemakerState?.marcha ?? 0}{pacemakerState?.fatigueCapped ? ' FATIGA' : ''}
                    </span>
                  </div>
                  <div className={pacemakerState?.moveMask === 0xff ? 'text-emerald-300 font-bold' : 'text-slate-400 font-bold'}>
                    t={pacemakerState?.tMod7 ?? 0} · flow:{pacemakerState?.flowMask === 0xff ? '0xFF' : '0x00'} · mov:{pacemakerState?.moveMask === 0xff ? '0xFF' : '0x00'}
                  </div>
                </div>
                <div className="bg-[#090E18] px-2 py-1">
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Orto 1:1 (u=0,1)</span>
                    <span className="text-[9px] text-cyan-300">
                      {gapInfo?.overheadArchPass
                        ? 'BAJO ARCO'
                        : gapInfo?.flankedByWalls
                          ? 'TÚNEL C3≈C6'
                          : '0,30×0,18 m'}
                    </span>
                  </div>
                  <div className={(gapInfo?.bodyAndGapMask ?? 0) === 0 ? 'text-emerald-300 font-bold' : 'text-rose-400 font-bold'}>
                    00000 01110 &amp; {(gapInfo?.mHuecoU0Mask5 ?? 0).toString(2).padStart(5, '0')}{' '}
                    {(gapInfo?.mHuecoU1Mask5 ?? gapInfo?.mHuecoMask5 ?? 0).toString(2).padStart(5, '0')} ={' '}
                    {(gapInfo?.bodyAndGapMask ?? 0) === 0 ? '0 CABE' : '!=0 GIRO'}
                  </div>
                </div>
                <div className="bg-[#090E18] px-2 py-1 col-span-2">
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Punto Fijado (Prioridad Dinámica)</span>
                    <span className="text-slate-400">
                      Cambios: {priorityWaypoint?.switchCount ?? 0}
                    </span>
                  </div>
                  <div
                    className={
                      priorityWaypoint?.priority === 'COMIDA'
                        ? 'text-emerald-300 font-bold'
                        : priorityWaypoint?.priority === 'AGUA'
                          ? 'text-sky-300 font-bold'
                          : priorityWaypoint?.priority === 'MADRIGUERA' ||
                              priorityWaypoint?.priority === 'REFUGIO'
                            ? 'text-fuchsia-300 font-bold'
                            : 'text-slate-400 font-bold'
                    }
                  >
                    {priorityWaypoint?.priority ?? 'REPOSO'}
                    {priorityWaypoint?.hasPoint
                      ? ` · (${priorityWaypoint.x.toFixed(1)}, ${priorityWaypoint.y.toFixed(2)}, ${priorityWaypoint.z.toFixed(1)}) m · d=${priorityWaypoint.distHorizM.toFixed(2)} m`
                      : ` · ${priorityWaypoint?.label ?? 'Sin punto fijado'}`}
                  </div>
                </div>
                <div className="bg-[#090E18] px-2 py-1 col-span-2">
                  <div className="flex items-center justify-between text-slate-500">
                    <span>
                      Madriguera (Núcleo Ch3) · Foco de Percepción{' '}
                      <strong className="text-fuchsia-300">
                        {perceptionFocusLatch?.totalSubSquares ?? 0}/36
                      </strong>
                      {perceptionFocusLatch && perceptionFocusLatch.liveSubSquares > 0
                        ? ` (vivo ${perceptionFocusLatch.liveSubSquares})`
                        : ''}
                    </span>
                    <span
                      className={
                        perceptionFocusLatch?.decision === 'VUELO_ATAJO'
                          ? 'text-[9px] font-bold text-amber-300'
                          : perceptionFocusLatch?.decision === 'TIERRA_SOMBRA'
                            ? 'text-[9px] font-bold text-fuchsia-300'
                            : perceptionFocusLatch?.decision === 'EN_MADRIGUERA'
                              ? 'text-[9px] font-bold text-emerald-300'
                              : 'text-[9px] text-slate-400'
                      }
                    >
                      {perceptionFocusLatch?.decision ?? 'INACTIVO'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 mt-1">
                    {/* Sub-grilla 6×6 (36 sub-cuadros) únicamente de la celda inspeccionada */}
                    <div
                      className="grid grid-cols-6 gap-[1px] p-[2px] border border-fuchsia-500/40 bg-[#050811] shrink-0"
                      title="Subdivisión 6×6 (36 sub-cuadros) de la celda detectada por el Foco de Percepción"
                    >
                      {(perceptionFocusLatch?.subGrid6x6 ?? new Array<number>(36).fill(0)).map(
                        (bit, bIdx) => (
                          <span
                            key={bIdx}
                            className={`w-[5px] h-[5px] block ${
                              bit === 1 ? 'bg-fuchsia-400' : 'bg-slate-800/80'
                            }`}
                          />
                        )
                      )}
                    </div>
                    <div className="text-[9.5px] leading-tight text-slate-300 min-w-0">
                      <div className="truncate">
                        Destino:{' '}
                        <span className="text-fuchsia-300 font-semibold">
                          {burrow
                            ? `(${burrow.x.toFixed(1)}, ${burrow.z.toFixed(1)}) m`
                            : '—'}
                        </span>{' '}
                        · Inspecciones: {perceptionFocusLatch?.inspectionCount ?? 0}
                      </div>
                      <div className="text-slate-400 truncate mt-0.5">
                        {priorityWaypoint?.priority === 'MADRIGUERA'
                          ? priorityWaypoint.reason === 'VUELO_ATAJO_MADRIGUERA'
                            ? 'Vuelo de atajo sobre obstáculos (<= 5 cuadros)'
                            : `Sombra retorno: ${
                                priorityWaypoint.shadowCorridorActive
                                  ? `Corredor (${priorityWaypoint.shadowOffsetDeg ?? 0}°)`
                                  : 'Directo (0°)'
                              }`
                          : perceptionFocusLatch?.decision === 'EN_MADRIGUERA'
                            ? 'En reposo dentro de Madriguera (0,00 m/s)'
                            : 'Se activa al regresar saciado (Ch3)'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FILA 2: FICHA DE HARDWARE ROBÓTICO C99 (IZQ) + TABLA PIN-A-PIN ESP32/RP2040 (DER) */}
      <div className="grid grid-cols-1 xl:grid-cols-12">
        {/* FICHA DE ESPECIFICACIONES DE IMPLEMENTACIÓN ROBÓTICA (SIEMPRE VISIBLE) */}
        <div className="xl:col-span-5 p-3 border-b xl:border-b-0 xl:border-r border-slate-800 space-y-2.5 bg-[#060A12]">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-100">
              <Cpu className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Especificaciones de Implementación Robótica (C99)</span>
            </div>
            <span className="text-[10px] text-emerald-300 font-bold">0 FLOAT · 0 MALLOC · Δ=0</span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-slate-800 border border-slate-800 text-[10px] tabular-nums">
            <div className="bg-[#090E18] p-2 space-y-0.5">
              <dt className="text-slate-500 uppercase">RAM Total (C99 Puro)</dt>
              <dd className="text-slate-100 font-bold">6.363 bytes (6,36 KB)</dd>
              <dd className="text-slate-400">
                2.376 + 54 + 3.888 + 45 B · Red: 11 × (12 × 9) = 1.188 celdas enteras · 0 B VRAM
              </dd>
            </div>

            <div className="bg-[#090E18] p-2 space-y-0.5">
              <dt className="text-slate-500 uppercase">Restricciones de Silicio</dt>
              <dd className="text-slate-100 font-bold">ANSI/ISO C99 Estricto</dd>
              <dd className="text-slate-400">
                0 punto flotante (float/double) · 0 memoria dinámica (malloc/free) · 0 saltos condicionales en ruta crítica
              </dd>
            </div>

            <div className="bg-[#090E18] p-2 space-y-0.5">
              <dt className="text-slate-500 uppercase">Procesadores Compatibles</dt>
              <dd className="text-slate-100 font-bold">Sin MMU ni GPU</dd>
              <dd className="text-slate-400">
                RP2040 · ESP32 · ARM Cortex-M0+ / M4 @ 48 MHz (&lt; 1 % CPU) · RISC-V embebido (acceso físico directo, DMA o Flash XIP)
              </dd>
            </div>

            <div className="bg-[#090E18] p-2 space-y-0.5">
              <dt className="text-slate-500 uppercase">Rendimiento CPU Escritorio</dt>
              <dd className="text-cyan-300 font-bold">184.293 pasos/s (1 hilo, gcc -O3)</dd>
              <dd className="text-slate-400">
                9.215× tiempo real a 20 Hz · 28,1× más rápido que su espejo JS/V8 (6.557 pasos/s)
              </dd>
            </div>

            <div className="bg-[#090E18] p-2 space-y-0.5 sm:col-span-2">
              <dt className="text-slate-500 uppercase">Operación y Salida a Servomotores</dt>
              <dd className="text-emerald-300 font-bold">
                Paso base dt = 50 ms (20 Hz) · Conservación exacta Δ = 0 · Escalable a 1.000 Hz (1 ms/trama, &lt; 4 ms disparo)
              </dd>
              <dd className="text-slate-400">
                Emite pulsos PWM estándar de 1000–2000 µs (neutro exacto 1500 µs) directos a servos analógicos/digitales.
              </dd>
            </div>
          </dl>

          {/* Transparencia de capas: C99 congelado vs adaptador externo */}
          <div className="border border-slate-800 bg-[#090E18] p-2 text-[10px] leading-relaxed">
            <div className="flex items-center gap-1.5 text-slate-300 font-bold uppercase mb-1">
              <Layers className="w-3 h-3 text-cyan-400 shrink-0" />
              <span>Transparencia de Capas (Núcleo vs Adaptador)</span>
            </div>
            <p className="text-slate-400">
              <strong className="text-emerald-300">Núcleo C99 congelado:</strong> ductos C3/C6, compuerta F6, firma ADN20,
              controles de parada CN1–CN4 y conservación estricta Δ = 0 sobre 11 contenedores 12×9.{' '}
              <strong className="text-amber-300">Adaptador externo (esta interfaz):</strong> renderizado 3D WebGL,
              extracción de las 3 retinas 5×3 desde cámaras virtuales, física de arena y cinemática visual de pantalla.
            </p>
          </div>
        </div>

        {/* TABLA DE MAPEO PIN-A-PIN HACIA SERVOMOTORES (ESP32 / RP2040) CON PWM EN VIVO */}
        <div className="xl:col-span-7 p-3 space-y-2 bg-[#070B13]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-100">
              <Cable className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Mapeo Pin-a-Pin hacia Servomotores (PWM 50 Hz en vivo)</span>
            </div>
            <div className="flex items-center gap-1">
              {(['ESP32', 'RP2040'] as const).map((mcu) => (
                <button
                  key={mcu}
                  type="button"
                  onClick={() => setMcuTarget(mcu)}
                  className={`px-2.5 py-0.5 border text-[10px] cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    mcuTarget === mcu
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                      : 'bg-[#0C1220] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mcu === 'ESP32' ? 'ESP32 (LEDC)' : 'RP2040 (PWM Slices)'}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-800">
            <table className="w-full text-left border-collapse text-[10px] tabular-nums">
              <thead>
                <tr className="bg-[#0A101D] border-b border-slate-800 text-slate-400 uppercase">
                  <th className="py-1.5 px-2 font-semibold">Canal LUCT</th>
                  <th className="py-1.5 px-2 font-semibold">Destino Físico</th>
                  <th className="py-1.5 px-2 font-semibold">Pin {mcuTarget}</th>
                  <th className="py-1.5 px-2 font-semibold">Periférico / Timer</th>
                  <th className="py-1.5 px-2 font-semibold">Señal en vivo</th>
                  <th className="py-1.5 px-2 font-semibold text-right">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {pinRows.map((row) => (
                  <tr key={row.canal} className="hover:bg-slate-900/50 transition-colors">
                    <td className="py-1 px-2 font-bold text-slate-200 whitespace-nowrap">{row.canal}</td>
                    <td className="py-1 px-2 text-slate-300 whitespace-nowrap">{row.destino}</td>
                    <td className="py-1 px-2 font-bold text-cyan-300 whitespace-nowrap">
                      {mcuTarget === 'ESP32' ? row.esp32Pin : row.rp2040Pin}
                    </td>
                    <td className="py-1 px-2 text-slate-400 whitespace-nowrap">
                      {mcuTarget === 'ESP32' ? row.esp32Periph : row.rp2040Periph}
                    </td>
                    <td className="py-1 px-2 text-slate-100 whitespace-nowrap">{row.valorVivo}</td>
                    <td className={`py-1 px-2 font-bold text-right whitespace-nowrap ${estadoColor(row.estado)}`}>
                      {row.estado}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
