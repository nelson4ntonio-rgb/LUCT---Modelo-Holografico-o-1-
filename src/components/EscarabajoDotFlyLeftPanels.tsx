/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Power, AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react';
import {
  BEETLE_WIDTH_M,
  BeetleBodyBitCols,
  BinocularShadowTriangulation,
  CapacitiveNavContext,
  CapacitiveReferenceMode,
  EYE_TEX_HEIGHT,
  EYE_TEX_WIDTH,
  EyeRetinaExtraction,
  GapSelfPerception,
  OlfactoryReading,
} from '../kernel/luct_3d_dotfly_world';
import { LUCT_COLS, LUCT_FILAS, LuctRed } from '../kernel/luct_c99_red_mirror';
import {
  CaveInvariantTHIDS,
  ESTADO_ARMONICO,
  ESTADO_INARMONICO,
  FirmaCruzada3D,
  Foco3DState,
  LuctPortSnapshot,
  MetabolicMultiplier,
  StructuralTensionValveResult,
  ThreeCameraPulseRegulator,
  formatAdn20Hex,
  getAccionMotoraNombre,
  getEstadoArmonicoNombre,
} from '../kernel/luct_ports_engine';
import { SixLegsBridgeState } from '../kernel/luct_legs_chip_bridge';
import { OdorCaloricExtraction } from '../kernel/luct_odor_grid';
import { FoodGep5x3, FoodGepSyncState } from '../kernel/luct_food_gep_sync';
import { HeadConditionSolverState } from '../kernel/luct_head_condition_solver';
import { FlightElytraState, WindTurbulenceState } from '../kernel/luct_flight_elytra';
import { CaveEntryScototaxisState, PathRing12State } from '../kernel/luct_path_ring12';

export interface TelemetrySample {
  f6: number;
  c3: number;
  c6: number;
  dispL: number;
  dispR: number;
}

export interface LiveCanvasTelemetryData {
  leftEye: EyeRetinaExtraction | null;
  rightEye: EyeRetinaExtraction | null;
  odorEye: OdorCaloricExtraction | null;
  leftMaskDelta: readonly number[];
  rightMaskDelta: readonly number[];
  snapshot: LuctPortSnapshot;
  history: readonly TelemetrySample[];
}

interface EscarabajoDotFlyLeftPanelsProps {
  liveCanvasRef: React.MutableRefObject<LiveCanvasTelemetryData>;
  canvasVersion: number;
  leftEye: EyeRetinaExtraction | null;
  rightEye: EyeRetinaExtraction | null;
  bitsL: number;
  bitsR: number;
  pesoPorBit: number;
  capacitiveMode: CapacitiveReferenceMode;
  onChangeCapacitiveMode: (mode: CapacitiveReferenceMode) => void;
  red: LuctRed;
  snapshot: LuctPortSnapshot;
  cadenciaTasaPct: number;
  cadenciaBin: string;
  motorActivo: boolean;
  onToggleMotor: () => void;
  hammingBestLabel: string;
  hammingBestDist: number;
  speedMps: number;
  gapInfo: GapSelfPerception | null;
  isTouching: boolean;
  cWindowL: readonly number[];
  cWindowR: readonly number[];
  capContext: CapacitiveNavContext | null;
  baseMinima45: 4 | 5;
  elevationY?: number;
  legsState: SixLegsBridgeState;
  onToggleLegMute: (legIdx: number) => void;
  onToggleDuctMute: (duct: 'C3' | 'C6') => void;
  onForceHungerSpend: () => void;
  onForceThirstSpend?: () => void;
  onReanimate?: () => void;
  odorFootprint?: { comidaBits: number; aguaBits: number };
  olfReading?: OlfactoryReading | null;
  odorEye?: OdorCaloricExtraction | null;
  foodSync?: FoodGepSyncState | null;
  activeFoodGep?: { label: string; gep: FoodGep5x3 } | null;
  metabolicMultiplier: MetabolicMultiplier;
  onChangeMetabolicMultiplier: (m: MetabolicMultiplier) => void;
  dorsalLux: number;
  inShadow: boolean;
  valve?: StructuralTensionValveResult | null;
  bodyBitCols?: BeetleBodyBitCols;
  onChangeBodyBitCols?: (cols: BeetleBodyBitCols) => void;
  headState?: HeadConditionSolverState | null;
  foco3D?: Foco3DState | null;
  firmaCruzada?: FirmaCruzada3D | null;
  flightState?: FlightElytraState | null;
  windState?: WindTurbulenceState | null;
  verticalSpeedMps?: number;
  rollDeg?: number;
  shadowTri?: BinocularShadowTriangulation | null;
  caveState?: CaveInvariantTHIDS | null;
  pathRing12?: PathRing12State | null;
  caveEntry?: CaveEntryScototaxisState | null;
  pulseReg?: ThreeCameraPulseRegulator | null;
}

function drawOdorCaloricCanvas(
  canvas: HTMLCanvasElement | null,
  odor: OdorCaloricExtraction | null | undefined
): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, w, h);

  if (!odor) return;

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

  const cw = w / 5;
  const ch = h / 3;
  ctx.lineWidth = 1.2;
  for (let u = 0; u < 3; u++) {
    for (let v = 0; v < 5; v++) {
      const idx = u * 5 + v;
      const isComida = (odor.comidaMask5x3[idx] ?? 0) === 1;
      const isAgua = (odor.aguaMask5x3[idx] ?? 0) === 1;
      if (isComida) {
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.92)';
      } else if (isAgua) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
      } else {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
      }
      ctx.strokeRect(v * cw + 0.5, u * ch + 0.5, cw - 1, ch - 1);
    }
  }
}

function drawEyeRetinaCanvas(
  canvas: HTMLCanvasElement | null,
  eye: EyeRetinaExtraction | null,
  maskDelta: readonly number[],
  accentRgb: string
): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(0, 0, w, h);

  if (!eye) return;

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

  const cw = w / 5;
  const ch = h / 3;
  ctx.lineWidth = 1;
  for (let u = 0; u < 3; u++) {
    for (let v = 0; v < 5; v++) {
      const active = (maskDelta[u * 5 + v] ?? 0) !== 0;
      if (active) {
        ctx.fillStyle = accentRgb;
        ctx.fillRect(v * cw + 1, u * ch + 1, cw - 2, ch - 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.strokeRect(v * cw + 0.5, u * ch + 0.5, cw - 1, ch - 1);
      } else {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.strokeRect(v * cw + 0.5, u * ch + 0.5, cw - 1, ch - 1);
      }
    }
  }
}

function drawBrain1188Canvas(
  canvas: HTMLCanvasElement | null,
  red: LuctRed,
  snapshot: LuctPortSnapshot
): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#05070D';
  ctx.fillRect(0, 0, w, h);

  const nodos = red.nodos;
  if (nodos.length < 11) return;

  const drawContenedor = (
    nodoIdx: number,
    ox: number,
    oy: number,
    cellW: number,
    cellH: number,
    label: string,
    accent: string,
    highlightCruz: boolean
  ) => {
    const cont = nodos[nodoIdx];
    const boxW = LUCT_COLS * cellW;
    const boxH = LUCT_FILAS * cellH;

    ctx.strokeStyle = 'rgba(51, 65, 85, 0.72)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox - 2, oy - 2, boxW + 4, boxH + 4);

    for (let f = 0; f < LUCT_FILAS; f++) {
      for (let c = 0; c < LUCT_COLS; c++) {
        const val = cont.m[f][c];
        const px = ox + c * cellW;
        const py = oy + f * cellH;

        const isCruz = c === 4 || f === 5;
        if (val > 0) {
          const norm = Math.min(1, val / 32);
          const r = Math.round(180 + norm * 75);
          const g = Math.round(65 + norm * 165);
          const b = Math.round(20 + (highlightCruz && isCruz ? 110 : 0));
          ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
          ctx.fillRect(px + 0.5, py + 0.5, cellW - 1, cellH - 1);
        } else {
          ctx.fillStyle =
            highlightCruz && isCruz ? 'rgba(34, 211, 238, 0.14)' : 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(px + 0.5, py + 0.5, cellW - 1, cellH - 1);
        }
      }
    }

    ctx.fillStyle = accent;
    ctx.font = 'bold 8px monospace';
    ctx.fillText(label, ox, oy - 4);
  };

  const sW = 6;
  const sH = 4.2;
  const col1X = 8;
  const col2X = 84;
  const row1Y = 14;
  const row2Y = 80;
  const row3Y = 146;
  const row4Y = 212;

  const cerX = 196;
  const cerY = 24;
  const cerCW = 10.5;
  const cerCH = 8.2;
  const cerInX = cerX;
  const cerInY = cerY + 5.5 * cerCH;
  const cerC3Y = cerY + 0.9 * cerCH;
  const cerC6Y = cerY + 10.1 * cerCH;

  const estX = 176;
  const resX = 264;
  const metY = 192;

  const leftActive = snapshot.disparos_ojo_izq > 0;
  const rightActive = snapshot.disparos_ojo_der > 0;
  const tactoActive = snapshot.f6_tacto > 0;
  const brechaActive = snapshot.f6_brecha > 0;
  const capIzqActive = snapshot.disparos_cap_izq > 0;
  const capDerActive = snapshot.disparos_cap_der > 0;
  const olfIzqActive = snapshot.disparos_olfato_izq > 0;
  const olfDerActive = snapshot.disparos_olfato_der > 0;

  ctx.lineWidth = leftActive ? 2.1 : 1;
  ctx.strokeStyle = leftActive ? '#22D3EE' : 'rgba(34, 211, 238, 0.22)';
  ctx.beginPath();
  ctx.moveTo(col1X + LUCT_COLS * sW, row1Y + 5.5 * sH);
  ctx.bezierCurveTo(78, row1Y + 32, 165, cerInY - 20, cerInX, cerInY);
  ctx.stroke();

  ctx.lineWidth = rightActive ? 2.1 : 1;
  ctx.strokeStyle = rightActive ? '#F59E0B' : 'rgba(245, 158, 11, 0.22)';
  ctx.beginPath();
  ctx.moveTo(col1X + LUCT_COLS * sW, row2Y + 5.5 * sH);
  ctx.bezierCurveTo(78, row2Y + 18, 165, cerInY + 6, cerInX, cerInY);
  ctx.stroke();

  ctx.lineWidth = tactoActive ? 2.3 : 1;
  ctx.strokeStyle = tactoActive ? '#FB7185' : 'rgba(251, 113, 133, 0.22)';
  ctx.beginPath();
  ctx.moveTo(col1X + LUCT_COLS * sW, row3Y + 5.5 * sH);
  ctx.bezierCurveTo(80, row3Y + 16, 175, cerInY + 24, cerInX, cerInY);
  ctx.stroke();

  ctx.lineWidth = brechaActive ? 2.3 : 1;
  ctx.strokeStyle = brechaActive ? '#C084FC' : 'rgba(192, 132, 252, 0.22)';
  ctx.beginPath();
  ctx.moveTo(col2X + LUCT_COLS * sW, row3Y + 5.5 * sH);
  ctx.bezierCurveTo(165, row3Y + 10, 178, cerInY + 18, cerInX, cerInY);
  ctx.stroke();

  ctx.lineWidth = capIzqActive ? 2.2 : 1;
  ctx.strokeStyle = capIzqActive ? '#38BDF8' : 'rgba(56, 189, 248, 0.24)';
  ctx.beginPath();
  ctx.moveTo(col2X + LUCT_COLS * sW, row1Y + 5.5 * sH);
  ctx.bezierCurveTo(164, row1Y + 18, 174, cerC3Y, cerInX, cerC3Y);
  ctx.stroke();

  ctx.lineWidth = capDerActive ? 2.2 : 1;
  ctx.strokeStyle = capDerActive ? '#FBBF24' : 'rgba(251, 191, 36, 0.24)';
  ctx.beginPath();
  ctx.moveTo(col2X + LUCT_COLS * sW, row2Y + 5.5 * sH);
  ctx.bezierCurveTo(164, row2Y + 18, 174, cerC6Y, cerInX, cerC6Y);
  ctx.stroke();

  ctx.lineWidth = olfIzqActive ? 2.2 : 1;
  ctx.strokeStyle = olfIzqActive ? '#34D399' : 'rgba(52, 211, 153, 0.22)';
  ctx.beginPath();
  ctx.moveTo(col1X + LUCT_COLS * sW, row4Y + 5.5 * sH);
  ctx.bezierCurveTo(125, row4Y - 12, 162, cerC3Y + 14, cerInX, cerC3Y);
  ctx.stroke();

  ctx.lineWidth = olfDerActive ? 2.2 : 1;
  ctx.strokeStyle = olfDerActive ? '#10B981' : 'rgba(16, 185, 129, 0.22)';
  ctx.beginPath();
  ctx.moveTo(col2X + LUCT_COLS * sW, row4Y + 5.5 * sH);
  ctx.bezierCurveTo(162, row4Y - 18, 172, cerC6Y + 12, cerInX, cerC6Y);
  ctx.stroke();

  drawContenedor(0, col1X, row1Y, sW, sH, 'OJO_IZQ', '#67E8F9', false);
  drawContenedor(1, col1X, row2Y, sW, sH, 'OJO_DER', '#FCD34D', false);
  drawContenedor(3, col1X, row3Y, sW, sH, 'TACTO', '#FDA4AF', false);
  drawContenedor(9, col1X, row4Y, sW, sH, 'OLF→C3', '#6EE7B7', false);

  drawContenedor(5, col2X, row1Y, sW, sH, 'CAP→C3', '#38BDF8', false);
  drawContenedor(6, col2X, row2Y, sW, sH, 'CAP→C6', '#FBBF24', false);
  drawContenedor(4, col2X, row3Y, sW, sH, 'BRECHA', '#D8B4FE', false);
  drawContenedor(10, col2X, row4Y, sW, sH, 'OLF→C6', '#34D399', false);

  drawContenedor(
    2,
    cerX,
    cerY,
    cerCW,
    cerCH,
    `CEREBRO · ${formatAdn20Hex(snapshot.adn20)}`,
    '#34D399',
    true
  );

  drawContenedor(
    7,
    estX,
    metY,
    sW,
    sH,
    snapshot.hambre_gate === 1 ? 'ESTÓMAGO*' : 'ESTÓMAGO',
    snapshot.hambre_gate === 1 ? '#FBBF24' : '#34D399',
    false
  );
  drawContenedor(8, resX, metY, sW, sH, 'RESERVA', '#94A3B8', false);

  ctx.strokeStyle = snapshot.hambre_gate === 1 ? '#FBBF24' : '#34D399';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(estX + LUCT_COLS * sW + 4, metY + 5 * sH);
  ctx.lineTo(resX - 4, metY + 5 * sH);
  ctx.stroke();

  const portY = cerY + LUCT_FILAS * cerCH + 13;
  ctx.fillStyle = '#94A3B8';
  ctx.font = '9px monospace';
  ctx.fillText(`C3=${snapshot.c3}`, cerX, portY);
  ctx.fillText(`C6=${snapshot.c6}`, cerX + 36, portY);
  ctx.fillStyle = snapshot.f6 > 0 ? '#FB7185' : '#94A3B8';
  ctx.fillText(`F6=${snapshot.f6}`, cerX + 72, portY);

  ctx.fillStyle = snapshot.hambre_gate === 1 ? '#FBBF24' : '#34D399';
  ctx.fillText(`est=${snapshot.estomago_masa}`, estX, metY + LUCT_FILAS * sH + 11);
  ctx.fillStyle = '#94A3B8';
  ctx.fillText(`res=${snapshot.reserva_masa} (Δ=0)`, resX, metY + LUCT_FILAS * sH + 11);
}

function drawWaveformCanvas(
  canvas: HTMLCanvasElement | null,
  history: readonly TelemetrySample[],
  mode: 'f6' | 'c3c6'
): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#070A12';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h - 6);
  ctx.lineTo(w, h - 6);
  ctx.stroke();

  if (history.length < 2) return;
  const stepX = w / Math.max(1, history.length - 1);

  if (mode === 'f6') {
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    history.forEach((s, i) => {
      const y = h - 6 - Math.min(1, s.f6 / 63) * (h - 12);
      if (i === 0) ctx.moveTo(0, y);
      else ctx.lineTo(i * stepX, y);
    });
    ctx.stroke();

    history.forEach((s, i) => {
      if (s.dispL > 0 || s.dispR > 0) {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.45)';
        ctx.fillRect(i * stepX, h - 10, 2, 4);
      }
    });
  } else {
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    history.forEach((s, i) => {
      const y = h - 6 - Math.min(1, s.c3 / 40) * (h - 12);
      if (i === 0) ctx.moveTo(0, y);
      else ctx.lineTo(i * stepX, y);
    });
    ctx.stroke();

    ctx.strokeStyle = '#FB923C';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    history.forEach((s, i) => {
      const y = h - 6 - Math.min(1, s.c6 / 40) * (h - 12);
      if (i === 0) ctx.moveTo(0, y);
      else ctx.lineTo(i * stepX, y);
    });
    ctx.stroke();
  }
}

export const EscarabajoDotFlyLeftPanels: React.FC<EscarabajoDotFlyLeftPanelsProps> = ({
  liveCanvasRef,
  canvasVersion,
  bitsL,
  bitsR,
  pesoPorBit,
  capacitiveMode,
  onChangeCapacitiveMode,
  red,
  snapshot,
  cadenciaTasaPct,
  cadenciaBin,
  motorActivo,
  onToggleMotor,
  hammingBestLabel,
  hammingBestDist,
  speedMps,
  gapInfo,
  isTouching,
  cWindowL,
  cWindowR,
  capContext,
  baseMinima45,
  elevationY = 0,
  legsState,
  onToggleLegMute,
  onToggleDuctMute,
  onForceHungerSpend,
  onForceThirstSpend,
  onReanimate,
  olfReading,
  odorEye,
  foodSync,
  activeFoodGep,
  metabolicMultiplier,
  onChangeMetabolicMultiplier,
  dorsalLux,
  inShadow,
  valve,
  bodyBitCols = 3,
  onChangeBodyBitCols,
  headState,
  foco3D,
  firmaCruzada,
  flightState,
  windState,
  verticalSpeedMps = 0,
  rollDeg = 0,
  shadowTri,
  pulseReg,
  caveState = null,
  pathRing12 = null,
  caveEntry = null,
}) => {
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);

  const eyeLeftCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const eyeRightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const odorCamCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const brainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const waveF6Ref = useRef<HTMLCanvasElement | null>(null);
  const waveC3C6Ref = useRef<HTMLCanvasElement | null>(null);

  // Dibujo fluido de los 6 lienzos a 20 Hz sin disparar parpadeo en los textos DOM
  useEffect(() => {
    const live = liveCanvasRef.current;
    drawEyeRetinaCanvas(
      eyeLeftCanvasRef.current,
      live.leftEye,
      live.leftMaskDelta,
      'rgba(34, 211, 238, 0.36)'
    );
    drawEyeRetinaCanvas(
      eyeRightCanvasRef.current,
      live.rightEye,
      live.rightMaskDelta,
      'rgba(245, 158, 11, 0.36)'
    );
    drawOdorCaloricCanvas(odorCamCanvasRef.current, live.odorEye);
    drawBrain1188Canvas(brainCanvasRef.current, red, live.snapshot);
    drawWaveformCanvas(waveF6Ref.current, live.history, 'f6');
    drawWaveformCanvas(waveC3C6Ref.current, live.history, 'c3c6');
  }, [canvasVersion, liveCanvasRef, red]);

  const maxCargaPolo = 15 * pesoPorBit;
  const cargaL = bitsL * pesoPorBit;
  const cargaR = bitsR * pesoPorBit;
  const giroNorm = Math.max(-1, Math.min(1, snapshot.giro_neto / 54));
  const speedNorm = Math.min(1, speedMps / 1.8);

  const leftSignalOn = bitsL > 0 || snapshot.disparos_ojo_izq > 0;
  const rightSignalOn = bitsR > 0 || snapshot.disparos_ojo_der > 0;
  const coreSignalOn =
    (odorEye?.comidaBitsCount ?? 0) > 0 || (odorEye?.aguaBitsCount ?? 0) > 0;

  return (
    <div className="flex flex-col gap-2.5 font-mono text-[11px] text-slate-200 tabular-nums">
      {/* 1. CONEXIÓN DIRECTA: RETINAS 5×3 + 3.ª CÁMARA -> RED CEREBRAL 11×108 (1.188 CELDAS) */}
      <div className="rounded-xl border border-slate-800 bg-[#0A0E17] p-3 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[10.5px]">
          <span className="text-slate-200 font-semibold whitespace-nowrap">
            Ojos 5×3 → Cerebro 11×108
          </span>
          <span className="text-emerald-400 whitespace-nowrap">
            1.188 celdas · Δ={snapshot.delta_masa}
          </span>
        </div>

        {/* 3 Cámaras Sensoriales */}
        <div className="grid grid-cols-3 gap-1.5">
          <div className="relative rounded border border-cyan-500/40 bg-[#070A12] overflow-hidden">
            <span className="absolute top-1 left-1 z-10 px-1 rounded bg-slate-950/85 text-[9px] font-bold text-cyan-300">
              OJO L · {bitsL}b
            </span>
            <canvas
              ref={eyeLeftCanvasRef}
              width={120}
              height={72}
              className="w-full h-auto block"
            />
          </div>

          <div className="relative rounded border border-amber-500/40 bg-[#070A12] overflow-hidden">
            <span className="absolute top-1 left-1 z-10 px-1 rounded bg-slate-950/85 text-[9px] font-bold text-amber-300">
              OJO R · {bitsR}b
            </span>
            <canvas
              ref={eyeRightCanvasRef}
              width={120}
              height={72}
              className="w-full h-auto block"
            />
          </div>

          <div
            className="relative rounded border border-emerald-500/45 bg-[#F8FAFC] overflow-hidden"
            title="3.ª Cámara de Núcleos (30×18): Comida compacta + Agua anillo hueco"
          >
            <span className="absolute top-1 left-1 z-10 px-1 rounded bg-slate-950/85 text-[9px] font-bold text-emerald-300">
              NÚCLEO
            </span>
            <canvas
              ref={odorCamCanvasRef}
              width={120}
              height={72}
              className="w-full h-auto block"
            />
          </div>
        </div>

        {/* Bus visual de conexión entre las 3 grillas de entrada y la red cerebral */}
        <svg
          viewBox="0 0 340 20"
          className="w-full h-5 block -my-1"
          aria-hidden="true"
        >
          <path
            d="M 56 0 C 56 12, 34 10, 34 20"
            fill="none"
            stroke={leftSignalOn ? '#22D3EE' : 'rgba(34, 211, 238, 0.28)'}
            strokeWidth={leftSignalOn ? 2 : 1.1}
          />
          <path
            d="M 170 0 C 170 11, 110 10, 110 20"
            fill="none"
            stroke={rightSignalOn ? '#F59E0B' : 'rgba(245, 158, 11, 0.28)'}
            strokeWidth={rightSignalOn ? 2 : 1.1}
          />
          <path
            d="M 284 0 C 284 12, 240 10, 240 20"
            fill="none"
            stroke={coreSignalOn ? '#34D399' : 'rgba(52, 211, 153, 0.28)'}
            strokeWidth={coreSignalOn ? 2 : 1.1}
          />
          <circle cx="34" cy="18" r="2.2" fill={leftSignalOn ? '#22D3EE' : '#334155'} />
          <circle cx="110" cy="18" r="2.2" fill={rightSignalOn ? '#F59E0B' : '#334155'} />
          <circle cx="240" cy="18" r="2.2" fill={coreSignalOn ? '#34D399' : '#334155'} />
        </svg>

        {/* Red Cerebral 11 × 108 = 1.188 celdas en vivo */}
        <div className="rounded-lg border border-slate-800 bg-[#05070D] overflow-hidden">
          <canvas
            ref={brainCanvasRef}
            width={340}
            height={280}
            className="w-full h-auto block"
          />
        </div>

        {/* Barra compacta de carga ocular y firma ADN20 */}
        <div className="grid grid-cols-3 gap-2 text-[10px] pt-0.5">
          <div>
            <div className="flex justify-between text-cyan-300">
              <span>L</span>
              <span>{cargaL}</span>
            </div>
            <div className="h-1 rounded bg-[#111827] overflow-hidden mt-0.5">
              <div
                className="h-full bg-cyan-400"
                style={{ width: `${Math.min(100, (cargaL / maxCargaPolo) * 100)}%` }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-amber-300">
              <span>R</span>
              <span>{cargaR}</span>
            </div>
            <div className="h-1 rounded bg-[#111827] overflow-hidden mt-0.5">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.min(100, (cargaR / maxCargaPolo) * 100)}%` }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-rose-300">
              <span>F6</span>
              <span>{snapshot.f6}/63</span>
            </div>
            <div className="h-1 rounded bg-[#111827] overflow-hidden mt-0.5">
              <div
                className="h-full bg-rose-400"
                style={{ width: `${Math.min(100, (snapshot.f6 / 63) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. OSCILOSCOPIO Y DECODIFICADOR ENTERO (ESTABLE SIN PARPADEO) */}
      <div className="rounded-xl border border-slate-800 bg-[#0A0E17] p-3 grid grid-cols-12 gap-3">
        <div className="col-span-6 space-y-2">
          <div>
            <div className="flex justify-between text-[10px] text-slate-300 mb-0.5">
              <span>escape F6</span>
              <span className="text-amber-300">{String(snapshot.f6).padStart(2, '0')}</span>
            </div>
            <canvas
              ref={waveF6Ref}
              width={160}
              height={42}
              className="w-full h-[42px] rounded border border-slate-800 block"
            />
          </div>

          <div>
            <div className="flex justify-between text-[10px] text-slate-300 mb-0.5">
              <span>flujo C3 / C6</span>
              <span className="text-cyan-300">
                {snapshot.c3}/{snapshot.c6}
              </span>
            </div>
            <canvas
              ref={waveC3C6Ref}
              width={160}
              height={42}
              className="w-full h-[42px] rounded border border-slate-800 block"
            />
          </div>

          <div className="text-[10px] text-slate-400 truncate" title={hammingBestLabel}>
            ADN20 <strong className="text-emerald-300">{formatAdn20Hex(snapshot.adn20)}</strong> ·
            dH={hammingBestDist}
          </div>
        </div>

        <div className="col-span-6 flex flex-col justify-between gap-1.5">
          <div className="space-y-1.5 text-[10px]">
            <div>
              <div className="flex justify-between">
                <span className="text-slate-400">giro neto</span>
                <span className="text-white font-bold">
                  {snapshot.giro_neto > 0 ? `+${snapshot.giro_neto}` : snapshot.giro_neto}
                </span>
              </div>
              <div className="h-1.5 rounded bg-[#111827] relative overflow-hidden mt-0.5">
                <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-600" />
                <div
                  className={`absolute top-0 bottom-0 ${
                    giroNorm >= 0 ? 'bg-amber-400' : 'bg-cyan-400'
                  }`}
                  style={{
                    left: giroNorm >= 0 ? '50%' : `${50 + giroNorm * 50}%`,
                    width: `${Math.abs(giroNorm) * 50}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between">
                <span className="text-slate-400">velocidad</span>
                <span className="text-emerald-300">{speedMps.toFixed(2)} m/s</span>
              </div>
              <div className="h-1.5 rounded bg-[#111827] overflow-hidden mt-0.5">
                <div
                  className="h-full bg-emerald-400"
                  style={{ width: `${speedNorm * 100}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-1 pt-0.5">
              <span className="text-slate-400 shrink-0">acción</span>
              <span className="text-cyan-300 font-bold truncate">
                {getAccionMotoraNombre(snapshot.accion)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-1">
              <span className="text-slate-400 shrink-0">régimen</span>
              <span
                className={`font-bold truncate ${
                  foco3D?.enFoco ? 'text-emerald-300' : 'text-slate-200'
                }`}
              >
                {foco3D?.enFoco ? `FOCO 3D (${foco3D.activosConjuntos}b)` : '2D GLOBAL'}
              </span>
            </div>

            {pulseReg && (
              <div className="flex items-center justify-between gap-1">
                <span className="text-slate-400 shrink-0">pulso C15</span>
                <span
                  className={`font-bold truncate ${
                    pulseReg.u2TargetBrakeActive
                      ? 'text-emerald-300'
                      : pulseReg.overlapPct >= 25
                        ? 'text-amber-300'
                        : 'text-cyan-300'
                  }`}
                >
                  {pulseReg.pulseLevel15}/{pulseReg.ceiling15} · {pulseReg.overlapPct}% · Ts={pulseReg.triTensionTs}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-1">
              <span className="text-slate-400 shrink-0">dorsal</span>
              <span
                className={`font-bold truncate ${
                  inShadow ? 'text-cyan-300' : 'text-amber-300'
                }`}
              >
                {inShadow ? 'SOMBRA' : 'LUZ'} ({dorsalLux})
              </span>
            </div>

            {((shadowTri && shadowTri.detected) ||
              (snapshot.hambre_gate === 0 && snapshot.sed_gate === 0 && !inShadow)) && (
              <div className="flex items-center justify-between gap-1">
                <span className="text-slate-400 shrink-0">sombra L/R</span>
                <span
                  className={`font-bold truncate ${
                    shadowTri?.detected ? 'text-cyan-300' : 'text-amber-300'
                  }`}
                >
                  {shadowTri?.detected
                    ? `cx ${shadowTri.cxL}/${shadowTri.cxR} · d≈${shadowTri.triangulatedDistM != null ? `${shadowTri.triangulatedDistM.toFixed(1)}m` : '--'} · ${shadowTri.steerBias > 0.08 ? '←' : shadowTri.steerBias < -0.08 ? '→' : '↑'}`
                    : 'BARRIENDO VISTA'}
                </span>
              </div>
            )}

            {caveState && (
              <div className="rounded border border-slate-800 bg-[#070B14] px-1.5 py-1 space-y-0.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-slate-400 shrink-0">cueva THIDS</span>
                  <span
                    className={`font-bold truncate ${
                      caveState.isCave
                        ? 'text-emerald-300'
                        : caveState.kind === 'SOMBRA_ABIERTA'
                          ? 'text-cyan-300'
                          : caveState.kind === 'PASILLO_ILUMINADO'
                            ? 'text-amber-300'
                            : 'text-slate-400'
                    }`}
                  >
                    {caveState.word5Bin} ·{' '}
                    {caveState.isCave
                      ? 'CUEVA'
                      : caveState.kind === 'SOMBRA_ABIERTA'
                        ? 'SOMBRA'
                        : caveState.kind === 'PASILLO_ILUMINADO'
                          ? 'SIN LUZ=0'
                          : caveState.kind === 'MURO_SOLIDO'
                            ? 'MURO'
                            : 'LIBRE'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 text-[9px] text-slate-400">
                  <span>5×3 bin</span>
                  <span className="text-slate-200 tracking-wider">
                    {caveState.binaryRows3[0]} / {caveState.binaryRows3[1]} / {caveState.binaryRows3[2]}
                  </span>
                </div>
                {pathRing12 && (
                  <div className="flex items-center justify-between gap-1 text-[9px] text-slate-400">
                    <span>anillo mod12</span>
                    <span
                      className={`font-semibold truncate ${
                        pathRing12.homeRegistered ? 'text-sky-300' : 'text-slate-500'
                      }`}
                    >
                      {pathRing12.homeRegistered
                        ? `S${pathRing12.currentSector}→${pathRing12.returnSector >= 0 ? `S${pathRing12.returnSector}` : '0'} · Δ=${pathRing12.deltaMasa} · ${pathRing12.netDisplacement}/54`
                        : `SIN ANCLAJE · Δ=${pathRing12.deltaMasa}`}
                    </span>
                  </div>
                )}
                {caveEntry && caveEntry.phase !== 'INACTIVO' && (
                  <div className="flex items-center justify-between gap-1 text-[9px] text-slate-400">
                    <span>umbral</span>
                    <span
                      className={`font-semibold truncate ${
                        caveEntry.phase === 'REFUGIO_BAJO_TECHO'
                          ? 'text-emerald-300'
                          : caveEntry.phase === 'ESCOTOTAXIS_UMBRAL' ||
                              caveEntry.phase === 'CRUZANDO_UMBRAL'
                            ? 'text-cyan-300'
                            : 'text-slate-300'
                      }`}
                    >
                      {caveEntry.phase}
                    </span>
                  </div>
                )}
              </div>
            )}

            {flightState && (
              <div className="flex items-center justify-between gap-1">
                <span className="text-slate-400 shrink-0">vuelo 180°</span>
                <span
                  className={`font-bold truncate ${
                    flightState.motivo === 'CORTE_ALAS'
                      ? 'text-rose-300'
                      : flightState.isLandingDescent
                        ? 'text-amber-300'
                        : flightState.isAirborne
                          ? 'text-sky-300'
                          : flightState.gazeUpActive
                            ? 'text-emerald-300'
                            : 'text-slate-300'
                  }`}
                >
                  {flightState.motivo === 'CORTE_ALAS'
                    ? `CAÍDA ${elevationY.toFixed(2)}m · vy ${verticalSpeedMps.toFixed(2)}`
                    : flightState.isLandingDescent
                      ? `ATERRIZA ${elevationY.toFixed(2)}m · vy ${verticalSpeedMps.toFixed(2)}`
                      : flightState.isAirborne
                        ? `AIRE ${elevationY.toFixed(2)}m · vy ${verticalSpeedMps >= 0 ? `+${verticalSpeedMps.toFixed(2)}` : verticalSpeedMps.toFixed(2)}`
                        : flightState.gazeUpActive
                          ? 'MIRADA ↑ (u=0)'
                          : flightState.motivo === 'SIN_NECESIDAD'
                            ? 'SIN NECESIDAD'
                            : `TIERRA · Z_e=${flightState.zEspejo}`}
                </span>
              </div>
            )}

            {flightState && (flightState.isAirborne || (windState && windState.activeGustLabel !== 'CALMA')) && (
              <div className="flex items-center justify-between gap-1">
                <span className="text-slate-400 shrink-0">Campo 15</span>
                <span
                  className={`font-bold truncate ${
                    flightState.motivo === 'CORTE_ALAS' || flightState.campo15Status === 'BYPASS_OFF'
                      ? 'text-rose-300'
                      : flightState.campo15Status === 'RESCATE_C15'
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                  }`}
                >
                  {flightState.motivo === 'CORTE_ALAS'
                    ? 'ALAS OFF (0/0 · 53/54)'
                    : flightState.campo15Status === 'BYPASS_OFF'
                      ? `OFF (CN) · roll ${rollDeg}°`
                      : `ranura ${flightState.campo15Slot}/14 (${flightState.campo15Balance >= 0 ? `+${flightState.campo15Balance}` : flightState.campo15Balance}) · bank ${rollDeg}°`}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleMotor}
            className={`w-full py-1.5 px-2 rounded-lg border font-bold text-[10.5px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              motorActivo
                ? 'bg-emerald-500/15 border-emerald-500/70 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-rose-500/20 border-rose-400 text-rose-200 hover:bg-rose-500/30'
            }`}
            title="Interruptor causal CN4: apaga el núcleo LUCT para comprobar su efecto directo en el movimiento"
          >
            {motorActivo ? (
              <Power className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>Motor LUCT: {motorActivo ? 'ON' : 'OFF (CN4)'}</span>
          </button>
        </div>
      </div>

      {/* 3. HOMEOSTASIS CONSERVADA (ESTÓMAGO + AGUA, Δ = 0) */}
      <div className="rounded-xl border border-slate-800 bg-[#0A0E17] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[10.5px]">
          <span className="text-slate-200 font-semibold">Homeostasis (Δ = 0)</span>
          <span className="text-slate-400">
            <strong className={snapshot.hambre_gate === 1 ? 'text-amber-300' : 'text-emerald-300'}>
              {snapshot.hambre_gate === 1 ? 'HAMBRE' : 'SACIADO'}
            </strong>
            {' · '}
            <strong className={snapshot.sed_gate === 1 ? 'text-sky-300' : 'text-slate-300'}>
              {snapshot.sed_gate === 1 ? 'SED' : 'HIDRATADO'}
            </strong>
          </span>
        </div>

        {snapshot.estomago_masa <= 0 && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/60 bg-rose-950/35 px-2.5 py-1.5 text-[10px]">
            <span className="text-rose-200 font-semibold">
              Letargo CN1 (0,00 m/s) · Reserva {snapshot.reserva_masa}
            </span>
            {onReanimate && (
              <button
                type="button"
                onClick={onReanimate}
                className="px-2 py-0.5 rounded bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400 text-emerald-200 font-bold cursor-pointer shrink-0"
              >
                Reanimar (+54)
              </button>
            )}
          </div>
        )}

        <div className="space-y-1 text-[10px]">
          <div className="flex justify-between">
            <span className="text-slate-400">
              Estómago <strong className="text-white">{snapshot.estomago_masa}</strong>/108 · Res{' '}
              {snapshot.reserva_masa}
            </span>
            <span className="text-emerald-300 whitespace-nowrap">
              {olfReading?.nearestFoodDistM != null
                ? `comida ${olfReading.nearestFoodDistM.toFixed(1)} m`
                : 'reubicando'}
            </span>
          </div>
          <div className="h-1.5 rounded bg-[#111827] overflow-hidden relative">
            <div
              className={snapshot.hambre_gate === 1 ? 'h-full bg-amber-400' : 'h-full bg-emerald-400'}
              style={{ width: `${Math.min(100, (snapshot.estomago_masa / 108) * 100)}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-px bg-rose-400/80"
              style={{ left: `${(48 / 108) * 100}%` }}
            />
          </div>
        </div>

        <div className="space-y-1 text-[10px]">
          <div className="flex justify-between">
            <span className="text-slate-400">
              Agua <strong className="text-sky-300">{snapshot.agua_masa}</strong>/108 · Res{' '}
              {snapshot.reserva_agua_masa}
            </span>
            <span className="text-sky-300 whitespace-nowrap">
              {olfReading?.nearestWaterDistM != null
                ? `pocillo ${olfReading.nearestWaterDistM.toFixed(1)} m`
                : 'pocillo --'}
            </span>
          </div>
          <div className="h-1.5 rounded bg-[#111827] overflow-hidden relative">
            <div
              className={snapshot.sed_gate === 1 ? 'h-full bg-sky-400' : 'h-full bg-cyan-500/75'}
              style={{ width: `${Math.min(100, (snapshot.agua_masa / 108) * 100)}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-px bg-sky-200/80"
              style={{ left: `${(48 / 108) * 100}%` }}
            />
          </div>
        </div>

        {/* Controles interactivos de prueba para el visitante */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 text-[10px]">
          <div className="flex items-center gap-1">
            {([1, 2, 4] as const).map((mult) => (
              <button
                key={mult}
                type="button"
                onClick={() => onChangeMetabolicMultiplier(mult)}
                className={`px-1.5 py-0.5 rounded border cursor-pointer font-bold ${
                  metabolicMultiplier === mult
                    ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                    : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
                title="Velocidad metabólica (Δ = 0)"
              >
                ×{mult}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onForceHungerSpend}
              className="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/60 text-amber-200 font-semibold cursor-pointer whitespace-nowrap"
            >
              Hambre
            </button>
            {onForceThirstSpend && (
              <button
                type="button"
                onClick={onForceThirstSpend}
                className="px-2 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/60 text-sky-200 font-semibold cursor-pointer whitespace-nowrap"
              >
                Sed
              </button>
            )}
            {onReanimate && (
              <button
                type="button"
                onClick={onReanimate}
                disabled={snapshot.estomago_masa > 0 || snapshot.reserva_masa <= 0}
                className={`px-2 py-0.5 rounded border font-semibold whitespace-nowrap ${
                  snapshot.estomago_masa <= 0 && snapshot.reserva_masa > 0
                    ? 'bg-emerald-500/25 hover:bg-emerald-500/35 border-emerald-400 text-emerald-200 cursor-pointer'
                    : 'bg-[#111827] border-slate-800 text-slate-600 cursor-not-allowed'
                }`}
              >
                Reanimar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4. ACORDEÓN PLEGABLE DE INGENIERÍA AVANZADA (OCULTO POR DEFECTO PARA LIMPIEZA) */}
      <div className="rounded-xl border border-slate-800 bg-[#0A0E17] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="w-full px-3 py-2 flex items-center justify-between text-[10.5px] text-slate-300 hover:text-white hover:bg-slate-900/60 cursor-pointer transition-colors"
        >
          <span className="font-semibold">
            Telemetría de Ingeniería (6 Patas · GEP 20:21 · Válvula T/S · Espejo C)
          </span>
          {showAdvanced ? (
            <ChevronDown className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          )}
        </button>

        {showAdvanced && (
          <div className="px-3 pb-3 pt-2 border-t border-slate-800/80 space-y-3 text-[10px]">
            {/* Diagnóstico compacto */}
            <div className="space-y-1 text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">estado / cadencia F6</span>
                <span>
                  <strong
                    className={
                      snapshot.estado === ESTADO_ARMONICO
                        ? 'text-emerald-300'
                        : snapshot.estado === ESTADO_INARMONICO
                          ? 'text-amber-300'
                          : 'text-slate-400'
                    }
                  >
                    {getEstadoArmonicoNombre(snapshot.estado)}
                  </strong>{' '}
                  · {cadenciaTasaPct}% ({cadenciaBin})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">
                  brecha ({bodyBitCols}b · {BEETLE_WIDTH_M.toFixed(2)} m)
                </span>
                <span className={!gapInfo || gapInfo.cabe ? 'text-emerald-300' : 'text-purple-300'}>
                  {gapInfo
                    ? `${gapInfo.maxFreeBins}b (${gapInfo.estimatedGapM.toFixed(2)} m) · ${
                        gapInfo.cabe ? 'CABE' : 'NO CABE'
                      }`
                    : '5b · CABE'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">cabeza / escala</span>
                <span>
                  {headState ? `${Math.round((headState.headYaw * 180) / Math.PI)}°` : '0°'} · y=
                  {elevationY.toFixed(2)} m · tacto {isTouching ? 'ON' : '0'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">válvula T/S · Campo 15</span>
                <span>
                  {valve
                    ? `T=${valve.tFree} S=${valve.sOcc} g=${valve.gate} · Ts=${valve.depthTensionTs}`
                    : 'T=31 S=0'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">cruce ADN_v×ADN_n</span>
                <span>
                  {formatAdn20Hex(firmaCruzada?.adnVista ?? 0)}×
                  {formatAdn20Hex(firmaCruzada?.adnNucleo ?? 0)} ·{' '}
                  {firmaCruzada?.objetoCruzado ?? 'NINGUNO'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">carril C (C3/C6)</span>
                <span>
                  {capContext
                    ? `${capContext.cargaFlancoIzq}/${capContext.cargaFlancoDer}`
                    : '4/4'}{' '}
                  · base {baseMinima45}
                </span>
              </div>
              {shadowTri && (
                <div className="flex justify-between">
                  <span className="text-slate-400">triangulación sombra</span>
                  <span className={shadowTri.detected ? 'text-cyan-300' : 'text-slate-400'}>
                    {shadowTri.detected
                      ? `cxL=${shadowTri.cxL} cxR=${shadowTri.cxR} disp=${shadowTri.disparityLR} · d≈${shadowTri.triangulatedDistM != null ? `${shadowTri.triangulatedDistM.toFixed(2)}m` : '--'} · sesgo=${shadowTri.steerBias >= 0 ? `+${shadowTri.steerBias.toFixed(2)}` : shadowTri.steerBias.toFixed(2)} (${shadowTri.guideIzqBits}b/${shadowTri.guideDerBits}b)`
                      : `sin sombra en u=2 (osc ${shadowTri.totalDark})`}
                  </span>
                </div>
              )}
              {pulseReg && (
                <div className="flex justify-between">
                  <span className="text-slate-400">cruce 3-cám · pulso C15</span>
                  <span className={pulseReg.crossMatchesNeed ? 'text-emerald-300' : 'text-slate-300'}>
                    {pulseReg.crossTopologyKind} (C={pulseReg.crossBits}b, bin={pulseReg.crossBinocularBits}b, centro=
                    {pulseReg.centerSolid ?? '-'}) · {pulseReg.overlapRegime} · {pulseReg.pulseLevel15}/15 (
                    {pulseReg.pulseSpeedMps.toFixed(2)} m/s)
                  </span>
                </div>
              )}
              {flightState && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400">élitros 54+54 B (108 B)</span>
                    <span className="text-sky-300">
                      I:{flightState.elitroIzqLoad}/63 D:{flightState.elitroDerLoad}/63 · 3/2=
                      {flightState.salto32Empuje}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">muro suelo 180° Z7*</span>
                    <span>
                      a={flightState.estratoZ7} (7−a)={flightState.rebote180Z7} · Vab=
                      {flightState.vAbajo} Var={flightState.vArriba} ΔV={flightState.deltaV}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">u0/u2 · Espejo Z (Σ=10)</span>
                    <span>
                      u0={flightState.cargaU0} u2={flightState.cargaU2} (bal=
                      {flightState.pitchBalanceInt}) · Z={flightState.zDirecto}+{flightState.zEspejo}
                      {flightState.obstaculoDebajo ? ' · OBS_BAJO' : ''}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Campo 15 (15 ranuras · 53/54)</span>
                    <span
                      className={
                        flightState.motivo === 'CORTE_ALAS' || flightState.campo15Status === 'BYPASS_OFF'
                          ? 'text-rose-300'
                          : flightState.campo15Status === 'RESCATE_C15'
                            ? 'text-amber-300'
                            : 'text-emerald-300'
                      }
                    >
                      ranura {flightState.campo15Slot}/14 (bal{' '}
                      {flightState.campo15Balance >= 0
                        ? `+${flightState.campo15Balance}`
                        : flightState.campo15Balance}
                      ) · swap I↔D={flightState.campo15RollSwap} · lift=
                      {flightState.liftAccelMps2.toFixed(2)} m/s²
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">alabeo (roll→yaw) / ráfaga</span>
                    <span>
                      roll={rollDeg}° (obj {Math.round((flightState.desiredBankRad * 180) / Math.PI)}°) · vy=
                      {verticalSpeedMps.toFixed(2)} m/s · {windState?.activeGustLabel ?? 'CALMA'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">condición / mirada núcleo</span>
                    <span className={flightState.gazeUpActive ? 'text-emerald-300' : 'text-slate-300'}>
                      {flightState.motivo} · pitch {Math.round((flightState.targetHeadPitchRad * 180) / Math.PI)}°
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Selector de referencia C y patrón corporal */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/70">
              <div className="flex items-center gap-1">
                {(
                  [
                    ['MEMORIA_CAPACITIVA_ESPEJO', 'Espejo C'],
                    ['ESCENA_VACIA_REF', 'Vacía'],
                    ['CUADRO_ANTERIOR_T1', 't−1'],
                  ] as const
                ).map(([mId, lbl]) => (
                  <button
                    key={mId}
                    type="button"
                    onClick={() => onChangeCapacitiveMode(mId)}
                    className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                      capacitiveMode === mId
                        ? 'bg-purple-500/25 border-purple-400 text-purple-200 font-bold'
                        : 'bg-[#111827] border-slate-800 text-slate-400'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              {onChangeBodyBitCols && (
                <div className="flex items-center gap-1">
                  <span className="text-slate-500">ancho:</span>
                  {([2, 3, 4] as const).map((cols) => (
                    <button
                      key={cols}
                      type="button"
                      onClick={() => onChangeBodyBitCols(cols)}
                      className={`px-1.5 py-0.5 rounded border cursor-pointer font-bold ${
                        bodyBitCols === cols
                          ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                          : 'bg-[#111827] border-slate-800 text-slate-400'
                      }`}
                    >
                      {cols}b
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Espejo Capacitivo 5×3 */}
            {capacitiveMode === 'MEMORIA_CAPACITIVA_ESPEJO' && (
              <div className="grid grid-cols-2 gap-1.5 text-[8.5px]">
                {[
                  { tag: 'C_L', vals: cWindowL },
                  { tag: 'C_R', vals: cWindowR },
                ].map((cw) => (
                  <div
                    key={cw.tag}
                    className="rounded border border-purple-500/30 bg-[#070A12] p-1"
                  >
                    <div className="flex justify-between text-purple-300 mb-0.5">
                      <span>{cw.tag} (0..63)</span>
                      <span>base {baseMinima45}</span>
                    </div>
                    <div className="grid grid-cols-5 gap-0.5">
                      {Array.from({ length: 15 }, (_, idx) => {
                        const v = cw.vals[idx] ?? baseMinima45;
                        return (
                          <div
                            key={idx}
                            className={`h-3 flex items-center justify-center rounded-[2px] ${
                              v >= 20
                                ? 'bg-rose-500/45 text-white font-bold'
                                : 'bg-purple-950/40 text-purple-300/75'
                            }`}
                          >
                            {v}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Sincronía GEP 5×3 */}
            <div className="rounded border border-slate-800/80 bg-[#070A12] p-2 space-y-1.5 text-[9.5px]">
              <div className="flex items-center justify-between text-cyan-300">
                <span>
                  reloj 20:21 · φ420={foodSync?.phase420 ?? 0} · F6:{foodSync?.breatherState ?? 54}
                </span>
                <span className="text-slate-300 font-bold">{foodSync?.regime ?? 'MARCHA'}</span>
              </div>
              {activeFoodGep && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 truncate">
                    GEP 5×3 ({activeFoodGep.gep.activeBits}/15b)
                  </span>
                  <div className="grid grid-cols-5 gap-0.5 shrink-0">
                    {activeFoodGep.gep.gepL.map((bit, i) => (
                      <span
                        key={i}
                        className={`w-2.5 h-2 rounded-[1px] ${
                          bit === 1 ? 'bg-emerald-400' : 'bg-slate-800 border border-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Puente de 6 Patas Celula9B */}
            <div className="space-y-1.5 pt-2 border-t border-slate-800/70">
              <div className="flex items-center justify-between">
                <span className="text-slate-300 font-semibold">
                  6 Patas Celula9B (54 B) · Izq {(legsState.effectiveThrustIzq * 100).toFixed(0)}% /
                  Der {(legsState.effectiveThrustDer * 100).toFixed(0)}%
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onToggleDuctMute('C3')}
                    className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                      legsState.muteDuctC3
                        ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                        : 'bg-[#111827] border-cyan-500/50 text-cyan-300'
                    }`}
                  >
                    C3 {legsState.muteDuctC3 ? 'OFF' : 'ON'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleDuctMute('C6')}
                    className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                      legsState.muteDuctC6
                        ? 'bg-rose-500/25 border-rose-400 text-amber-200'
                        : 'bg-[#111827] border-amber-500/50 text-amber-300'
                    }`}
                  >
                    C6 {legsState.muteDuctC6 ? 'OFF' : 'ON'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[9.5px]">
                {legsState.legs.map((leg, idx) => (
                  <button
                    key={leg.id}
                    type="button"
                    onClick={() => onToggleLegMute(idx)}
                    title="Clic para silenciar o reactivar esta pata Celula9B"
                    className={`rounded border px-1.5 py-1 text-left cursor-pointer transition-colors ${
                      leg.muted
                        ? 'bg-rose-950/50 border-rose-400/70 text-rose-200'
                        : leg.anchorLock
                          ? 'bg-sky-950/40 border-sky-400/60 text-sky-200'
                          : 'bg-[#111827] border-slate-800 text-slate-200 hover:border-cyan-400'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>{leg.etiqueta}</span>
                      <span>{leg.muted ? 'OFF' : leg.anchorLock ? 'ANCLA' : 'PASO'}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
