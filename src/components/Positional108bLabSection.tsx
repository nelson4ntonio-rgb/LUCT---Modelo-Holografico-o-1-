/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * UI Unificada para Motor LUCT 9 B / 108 B / 432 B (Telar v3 + Modelo 6+2+1):
 * - Incluye Tablero 2D de 3 Paneles (Cruz ADN 20 B + Osciloscopio + Balanza) y Escena 3D Transparente
 *   con planos 4/3 abiertos, flujo interno en tiempo real y partículas-bit en espín.
 * - Conserva Aduana IF 504, Respiro 54->55->56, guarda F7=0x00, Espejo Posicional del 9 y 6k+-1.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Download,
  RotateCcw,
  StepForward,
  FastForward,
  Play,
  Pause,
  ShieldAlert,
  TrendingUp,
  Box,
} from 'lucide-react';
import {
  HEX_432_CONTAINERS,
  HEX_C3_GATE_BIT,
  HEX_C3_SAT_BIT,
  HEX_C9_CLK_MASK,
  HEX_C9_PARITY_BIT,
  HEX_PAYLOAD_MASK,
  HEX_ROWS,
  HEX_ROW_F1,
  HEX_ROW_F5,
  HEX_ROW_F6,
  HEX_ROW_F7,
  HEX_ROW_F8,
  HEX_SECTOR_BYTE_OFF,
  Hex432State,
  HexExecMode,
  Z7_POWERS,
  computeF7GuardSum,
  computeHex432Charge,
  createHex432State,
  evaluateEntryGate504,
  exportHex432Csv,
  hexByteOff,
  injectHexF1Load,
  runHexagonal9b108bAudit,
  stepHex432Mode,
} from '../kernel/luct_hexagonal_9b_108b_engine';
import {
  TELAR_ACTIVE_BYTES_BY_LEVEL,
  TELAR_CENTER_COL,
  TELAR_COLS,
  TELAR_DUCT_L_COL,
  TELAR_DUCT_R_COL,
  TELAR_NUCLEO_F6,
  TELAR_ROWS,
  TELAR_ROW_F11,
  TELAR_TECHO_F6,
  TELAR_UMBRAL_POLO,
  TELAR_UMBRAL_REPOSO,
  Telar432GridState,
  Telar432PresetId,
  TelarExecMode,
  TelarOscilloscopeSample,
  TelarToroidalState,
  computeTelar432ActiveBytes,
  computeTelar432Mass,
  createTelar432GridState,
  exportTelar432Csv,
  getTelarRowWaveMask,
  injectTelar432Pulse,
  isTelarCellActive,
  isTelarRowActive,
  rowSumGrid,
  runTelarToroidal108bAudit,
  stepTelar432Grid,
} from '../kernel/luct_telar_toroidal_108b_engine';
import telarToroidal108C from '../../luct-core-c99/src/telar_toroidal_108b.c?raw';
import telarToroidalTs from '../kernel/luct_telar_toroidal_108b_engine.ts?raw';
import {
  MIRROR_9_TABLE,
  computeMod6SieveTrajectory,
} from '../kernel/luct_positional_108b_engine';
import { GridFlowModel, Hex3DViewMode, Hexagonal108bVolume3D } from './Hexagonal108bVolume3D';
import { TelarCruz20bCircuitBoard2D } from './TelarCruz20bCircuitBoard2D';

type ScenarioPresetId = 'quad_70b' | 'saturated_gt63' | 'small_2b';

function buildHexScenario(preset: ScenarioPresetId): Hex432State {
  const st = createHex432State();
  if (preset === 'quad_70b') {
    injectHexF1Load(st, 0, 11);
    injectHexF1Load(st, 1, 17);
    injectHexF1Load(st, 2, 23);
    injectHexF1Load(st, 3, 19);
  } else if (preset === 'saturated_gt63') {
    // Saturación controlada en F6 / F8 > 63 (40 + 30 = 70 > 63 -> GATE=0, rebote 2 ticks sin perder masa)
    st.buf[hexByteOff(0, HEX_ROW_F6, 0)] = 40;
    st.buf[hexByteOff(0, HEX_ROW_F8, 4)] = 30;
    st.respiroState[0] = 55;
    injectHexF1Load(st, 2, 18);
    st.initialCharge = computeHex432Charge(st.buf);
  } else {
    injectHexF1Load(st, 0, 2);
  }
  return st;
}

type TelarVisualLayout = 'board_2d' | 'scene_3d';

function makeOscSample(cont: TelarToroidalState): TelarOscilloscopeSample {
  return {
    tick: cont.tick,
    f4PlusF5: rowSumGrid(cont.grid, 3) + rowSumGrid(cont.grid, 4),
    f6: rowSumGrid(cont.grid, 5),
    f11: cont.grid[TELAR_ROW_F11 * TELAR_COLS + TELAR_CENTER_COL],
    outC5: cont.outC5,
    mode: cont.lastModeB === 1 ? 'B' : 'A',
    fluxC3: cont.fluxC3,
    fluxC6: cont.fluxC6,
  };
}

function initOscHistory(st: Telar432GridState): TelarOscilloscopeSample[][] {
  return st.containers.map((cont) => [makeOscSample(cont)]);
}

const MAX_OSC_SAMPLES = 72;

export const Positional108bLabSection: React.FC = () => {
  const [gridFlowModel, setGridFlowModel] = useState<GridFlowModel>('telar_updated');
  const [vizLayout, setVizLayout] = useState<TelarVisualLayout>('scene_3d');

  // Estado modelo actualizado: Kernel Unificado v3 (Cruz ADN 20 B -> 4x108 B = 432 B)
  const [telarPreset, setTelarPreset] = useState<Telar432PresetId>('cruz_20b_80b');
  const [telarExecMode, setTelarExecMode] = useState<TelarExecMode>('branchless');
  const [coupleViaC5, setCoupleViaC5] = useState<boolean>(true);
  const telarSimRef = useRef<Telar432GridState>(
    createTelar432GridState('cruz_20b_80b', true)
  );
  const oscHistoryRef = useRef<TelarOscilloscopeSample[][]>(
    initOscHistory(telarSimRef.current)
  );
  const telarAudit = useMemo(() => runTelarToroidal108bAudit(), []);

  // Estado modelo previo: HexCell9B con guarda F7 = 0x00
  const [preset, setPreset] = useState<ScenarioPresetId>('quad_70b');
  const [execMode, setExecMode] = useState<HexExecMode>('masked');
  const simRef = useRef<Hex432State>(buildHexScenario('quad_70b'));
  const hexAudit = useMemo(() => runHexagonal9b108bAudit(), []);

  const [viewMode3D, setViewMode3D] = useState<Hex3DViewMode>('grid_432b');
  const [selectedContainer, setSelectedContainer] = useState<number>(0);
  const [selectedRow, setSelectedRow] = useState<number>(HEX_ROW_F6);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [ticksPerBurst, setTicksPerBurst] = useState<number>(1);
  const [maxK, setMaxK] = useState<number>(24);
  const [renderVersion, setRenderVersion] = useState<number>(0);

  const sieveSteps = useMemo(() => computeMod6SieveTrajectory(maxK), [maxK]);

  const appendOscSamples = (st: Telar432GridState) => {
    for (let c = 0; c < 4; c++) {
      const buf = oscHistoryRef.current[c];
      buf.push(makeOscSample(st.containers[c]));
      if (buf.length > MAX_OSC_SAMPLES) {
        buf.splice(0, buf.length - MAX_OSC_SAMPLES);
      }
    }
  };

  // Loop de animación rítmico para ver el tránsito por Cruz 20 B, ductos C3/C6 y alas
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = gridFlowModel === 'telar_updated' ? 320 : 150;
    const id = window.setInterval(() => {
      if (gridFlowModel === 'telar_updated') {
        telarSimRef.current.coupleViaC5 = coupleViaC5;
        for (let i = 0; i < ticksPerBurst; i++) {
          stepTelar432Grid(telarSimRef.current, telarExecMode);
          appendOscSamples(telarSimRef.current);
        }
      } else {
        for (let i = 0; i < ticksPerBurst; i++) {
          stepHex432Mode(simRef.current, execMode, false);
        }
      }
      setRenderVersion((v) => v + 1);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [isPlaying, ticksPerBurst, execMode, telarExecMode, gridFlowModel, coupleViaC5]);

  const handleReset = (nextPreset: ScenarioPresetId = preset) => {
    setPreset(nextPreset);
    simRef.current = buildHexScenario(nextPreset);
    setRenderVersion((v) => v + 1);
  };

  const handleResetTelar = (
    nextPreset: Telar432PresetId = telarPreset,
    nextCouple: boolean = coupleViaC5
  ) => {
    setTelarPreset(nextPreset);
    setCoupleViaC5(nextCouple);
    telarSimRef.current = createTelar432GridState(nextPreset, nextCouple);
    oscHistoryRef.current = initOscHistory(telarSimRef.current);
    setRenderVersion((v) => v + 1);
  };

  const handleStep = (ticks: number) => {
    if (gridFlowModel === 'telar_updated') {
      telarSimRef.current.coupleViaC5 = coupleViaC5;
      const sampleEvery = Math.max(1, Math.floor(ticks / 40));
      for (let i = 0; i < ticks; i++) {
        stepTelar432Grid(telarSimRef.current, telarExecMode);
        if (i % sampleEvery === 0 || i === ticks - 1) {
          appendOscSamples(telarSimRef.current);
        }
      }
    } else {
      for (let i = 0; i < ticks; i++) {
        stepHex432Mode(simRef.current, execMode, false);
      }
    }
    setRenderVersion((v) => v + 1);
  };

  const handleInjectTelarPulse = () => {
    injectTelar432Pulse(telarSimRef.current, activeC, 20);
    appendOscSamples(telarSimRef.current);
    setRenderVersion((v) => v + 1);
  };

  const triggerTextFileDownload = (filename: string, content: string, mime = 'text/plain;charset=utf-8;') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsv = () => {
    if (gridFlowModel === 'telar_updated') {
      const { csv } = exportTelar432Csv(420, telarPreset, telarExecMode);
      triggerTextFileDownload(`telar_432b_${telarPreset}_${telarExecMode}.csv`, csv, 'text/csv;charset=utf-8;');
      return;
    }
    const { csv } = exportHex432Csv(4032, execMode);
    triggerTextFileDownload(`hexagonal_108b_432_${execMode}.csv`, csv, 'text/csv;charset=utf-8;');
  };

  const isTelarMode = gridFlowModel === 'telar_updated';
  const activeC = Math.max(0, Math.min(HEX_432_CONTAINERS - 1, selectedContainer));
  const activeR = Math.max(0, Math.min(HEX_ROWS - 1, selectedRow));

  // Lecturas del modelo unificado v3 Telar 12x9 (80 B -> 432 B)
  const telarSt = telarSimRef.current;
  const telarTotalMass = computeTelar432Mass(telarSt);
  const telarActiveBytes = computeTelar432ActiveBytes(telarSt);
  const telarDelta = telarTotalMass - telarSt.initialMass;
  const telarConserved = telarDelta === 0;
  const activeTelarCont = telarSt.containers[activeC];
  const activeTelarActiveB = TELAR_ACTIVE_BYTES_BY_LEVEL[activeTelarCont.nivel] ?? 108;
  const activeTelarF4 = rowSumGrid(activeTelarCont.grid, 3);
  const activeTelarF5 = rowSumGrid(activeTelarCont.grid, 4);
  const activeTelarF6 = rowSumGrid(activeTelarCont.grid, 5);
  const activeTelarF7 = rowSumGrid(activeTelarCont.grid, 6);
  const activeTelarF11 = activeTelarCont.grid[TELAR_ROW_F11 * TELAR_COLS + TELAR_CENTER_COL];
  const activeOscHistory = oscHistoryRef.current[activeC] ?? [];

  // Lecturas del modelo previo Hex432State (Guarda F7 = 0x00)
  const st = simRef.current;
  const currentTotalCharge = computeHex432Charge(st.buf);
  const deltaTotal = currentTotalCharge - st.initialCharge;
  const conserved = deltaTotal === 0;
  const f7Sum = computeF7GuardSum(st.buf);

  const c3F6Byte = st.buf[hexByteOff(activeC, HEX_ROW_F6, 2)];
  const f6GateOpen = (c3F6Byte & HEX_C3_GATE_BIT) !== 0;
  const f6Saturated = (c3F6Byte & HEX_C3_SAT_BIT) !== 0;
  const c9WallByte = st.buf[hexByteOff(activeC, HEX_ROW_F1, 8)];
  const c9ClockMod7 = c9WallByte & HEX_C9_CLK_MASK;
  const c9ParityBit = (c9WallByte & HEX_C9_PARITY_BIT) >> 3;

  // Espejo Posicional del 9 asociado al tick mod 10
  const activeMirrorK = ((isTelarMode ? telarSt.tick : st.tick) % 10) + 1;
  // Aduana 504 evaluada sobre el estado de carga de la fila seleccionada
  const rowSectorSum = Array.from(HEX_SECTOR_BYTE_OFF).reduce(
    (acc, off) => acc + (st.buf[hexByteOff(activeC, activeR, off)] & HEX_PAYLOAD_MASK),
    0
  );
  const gateSnapshot = evaluateEntryGate504({
    n: currentTotalCharge,
    sectorLoad: Math.min(63, rowSectorSum),
    occA:
      (st.buf[hexByteOff(activeC, HEX_ROW_F6, 0)] & HEX_PAYLOAD_MASK) +
      (st.buf[hexByteOff(activeC, HEX_ROW_F6, 1)] & HEX_PAYLOAD_MASK) +
      (st.buf[hexByteOff(activeC, HEX_ROW_F6, 3)] & HEX_PAYLOAD_MASK),
    occB:
      (st.buf[hexByteOff(activeC, HEX_ROW_F8, 4)] & HEX_PAYLOAD_MASK) +
      (st.buf[hexByteOff(activeC, HEX_ROW_F8, 6)] & HEX_PAYLOAD_MASK) +
      (st.buf[hexByteOff(activeC, HEX_ROW_F8, 7)] & HEX_PAYLOAD_MASK),
    writesF7: false,
    requiresActiveFlow: true,
    pivotMode: 'strict',
  });

  // Coordenadas SVG para gráfica 6k +- 1
  const svgW = 540;
  const svgH = 240;
  const padL = 44;
  const padR = 18;
  const padT = 16;
  const padB = 32;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxAxis = Math.max(6, maxK);

  const naivePolyline = [
    `${padL.toFixed(1)},${(padT + plotH).toFixed(1)}`,
    ...sieveSteps.map((s) => {
      const px = padL + (s.naiveX / maxAxis) * plotW;
      const py = padT + plotH - (s.naiveY / maxAxis) * plotH;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    }),
  ].join(' ');

  const sievePolyline = [
    `${padL.toFixed(1)},${(padT + plotH).toFixed(1)}`,
    ...sieveSteps.map((s) => {
      const px = padL + (s.sieveX / maxAxis) * plotW;
      const py = padT + plotH - (s.sieveY / maxAxis) * plotH;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    }),
  ].join(' ');

  const k4Step = sieveSteps.find((s) => s.k === 4);
  const k4X = k4Step ? padL + (k4Step.sieveX / maxAxis) * plotW : 0;
  const k4Y = k4Step ? padT + plotH - (k4Step.sieveY / maxAxis) * plotH : 0;
  const lastStep = sieveSteps[sieveSteps.length - 1];

  return (
    <div className="space-y-4" data-version={renderVersion}>
      {/* Cabecera instrumental del modelo unificado 9 B / 108 B / 432 B */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <span className="text-emerald-300 font-semibold">
              {isTelarMode ? 'Kernel Unificado v3 · Cruz ADN 20 B + C3/C6' : 'Modelo Previo · HexCell9B'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isTelarMode
                ? 'Cruz (C5 ∪ F6) → Ductos C3/C6 → Alas {C2,C4}/{C7,C8} · Partición 4/3'
                : 'HexCell9B (6 + 2 + 1) → 108 B (54 + 54) → 432 B'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Z7* = &#123;{Array.from(Z7_POWERS).join(', ')}&#125;</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Box className="w-5 h-5 text-cyan-400 shrink-0" />
            <span>
              {isTelarMode
                ? 'Telar 12 × 9 · Planos 3D Transparentes, Flujos C3/C6 y Tablero 2D (108 B / 432 B)'
                : 'Planos 3D Transparentes · Flujo Hexagonal 6+2+1 y Partícula-Bit (108 B / 432 B)'}
            </span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              isPlaying
                ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pausar Flujo' : 'Reproducir'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              handleStep(1);
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <StepForward className="w-3.5 h-3.5" />
            <span>+1 Tick</span>
          </button>
          {isTelarMode && (
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                handleStep(9);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>+9 (C5)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              handleStep(420);
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>+420</span>
          </button>
          {!isTelarMode && (
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                handleStep(4032);
              }}
              className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>+4,032</span>
            </button>
          )}
          {isTelarMode && (
            <button
              type="button"
              onClick={handleInjectTelarPulse}
              className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-mono font-bold cursor-pointer"
            >
              +20 Pulso F6 (Q{activeC})
            </button>
          )}
          <button
            type="button"
            onClick={() => (isTelarMode ? handleResetTelar(telarPreset, coupleViaC5) : handleReset(preset))}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-mono flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reiniciar</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/50 text-cyan-300 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV 432 B</span>
          </button>
          {isTelarMode && (
            <>
              <button
                type="button"
                onClick={() => triggerTextFileDownload('telar_toroidal_108b.c', telarToroidal108C)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-500/50 text-emerald-300 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Kernel C99</span>
              </button>
              <button
                type="button"
                onClick={() => triggerTextFileDownload('luct_telar_toroidal_108b_engine.ts', telarToroidalTs)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-purple-500/50 text-purple-300 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Kernel TS</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Selector de arquitectura de grilla + escenario + núcleo + velocidad */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3 space-y-2.5 text-xs font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400 mr-1">Flujo de Grilla:</span>
            <button
              type="button"
              onClick={() => setGridFlowModel('telar_updated')}
              className={`px-2.5 py-1 rounded border cursor-pointer ${
                isTelarMode
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              Telar v3 Unificado (Cruz 20 B · Ductos C3/C6 · 4/3)
            </button>
            <button
              type="button"
              onClick={() => setGridFlowModel('hex_guard_f7')}
              className={`px-2.5 py-1 rounded border cursor-pointer ${
                !isTelarMode
                  ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              Hex 6+2+1 Previo (Guarda F7=0x00)
            </button>
          </div>

          {isTelarMode && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setVizLayout('board_2d')}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  vizLayout === 'board_2d'
                    ? 'bg-emerald-400 text-slate-950 border-emerald-300 font-bold'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                Tablero 2D Cruz ADN (3 Paneles)
              </button>
              <button
                type="button"
                onClick={() => setVizLayout('scene_3d')}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  vizLayout === 'scene_3d'
                    ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-bold'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                Escena 3D · Flujos y Partícula-Bit
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !coupleViaC5;
                  setCoupleViaC5(next);
                  telarSimRef.current.coupleViaC5 = next;
                  setRenderVersion((v) => v + 1);
                }}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  coupleViaC5
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                Acople (F6, C5): {coupleViaC5 ? 'ACTIVO Q→Q+1' : 'AISLADO (OUT local)'}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {isTelarMode ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-400 mr-1">Escenario Telar v3:</span>
              <button
                type="button"
                onClick={() => handleResetTelar('cruz_20b_80b', coupleViaC5)}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  telarPreset === 'cruz_20b_80b'
                    ? 'bg-purple-500/25 border-purple-400 text-purple-200 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Cruz ADN 20 B (80 B → 432 B)
              </button>
              <button
                type="button"
                onClick={() => handleResetTelar('quad_405_coupled', coupleViaC5)}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  telarPreset === 'quad_405_coupled'
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                4×108 B Acoplado (Q0=405 → C3/C6)
              </button>
              <button
                type="button"
                onClick={() => handleResetTelar('clean_le36', coupleViaC5)}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  telarPreset === 'clean_le36'
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Régimen Limpio ≤ 36 (F6=0)
              </button>
              <button
                type="button"
                onClick={() => handleResetTelar('overpressure_4x54', coupleViaC5)}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  telarPreset === 'overpressure_4x54'
                    ? 'bg-rose-500/20 border-rose-400 text-rose-200 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Sobrepresión 4×54 (C3/C6 + Modo A/B)
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-400 mr-1">Escenario:</span>
              <button
                type="button"
                onClick={() => handleReset('quad_70b')}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  preset === 'quad_70b'
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                4 Flujos Paridad Alterna (70 B)
              </button>
              <button
                type="button"
                onClick={() => handleReset('saturated_gt63')}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  preset === 'saturated_gt63'
                    ? 'bg-rose-500/20 border-rose-400 text-rose-200 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Válvula Saturada &gt;63 (40+30 B)
              </button>
              <button
                type="button"
                onClick={() => handleReset('small_2b')}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  preset === 'small_2b'
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Carga Menor &lt;3 B (2 B)
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {isTelarMode ? (
              <div className="flex items-center gap-1">
                <span className="text-slate-400">Núcleo:</span>
                <button
                  type="button"
                  onClick={() => setTelarExecMode('branchless')}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    telarExecMode === 'branchless'
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-300'
                  }`}
                >
                  Branchless (0 saltos)
                </button>
                <button
                  type="button"
                  onClick={() => setTelarExecMode('scalar')}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    telarExecMode === 'scalar'
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-300'
                  }`}
                >
                  Escalar IF
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1">
                <span className="text-slate-400">Núcleo:</span>
                <button
                  type="button"
                  onClick={() => setExecMode('masked')}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    execMode === 'masked' ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-slate-900 text-slate-300'
                  }`}
                >
                  Masked
                </button>
                <button
                  type="button"
                  onClick={() => setExecMode('branchless')}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    execMode === 'branchless' ? 'bg-amber-400 text-slate-950 font-bold' : 'bg-slate-900 text-slate-300'
                  }`}
                >
                  Branchless (0 saltos)
                </button>
              </div>
            )}

            <label className="flex items-center gap-2 text-slate-300">
              <span>Paso: {ticksPerBurst}t</span>
              <input
                type="range"
                min={1}
                max={8}
                value={ticksPerBurst}
                onChange={(e) => setTicksPerBurst(Number(e.target.value))}
                className="w-20 accent-cyan-400 cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Telemetría principal en 4 tarjetas */}
      {isTelarMode ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
            <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
              Conservación &amp; Huella Activa ({telarActiveBytes}/432 B)
            </div>
            <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-2xl font-bold text-white">{telarTotalMass}</span>
              <span className="text-xs text-slate-400">/ {telarSt.initialMass} u · {telarActiveBytes} B</span>
            </div>
            <div
              className={`mt-1 text-xs font-mono tabular-nums flex items-center gap-1.5 ${
                telarConserved ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {telarConserved ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                Δ = {telarDelta} · Niveles [{telarSt.containers.map((c) => c.nivel).join(',')}]
              </span>
            </div>
          </div>

          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
            <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
              Control F11 (mod 9) &amp; Nivel Q{activeC}
            </div>
            <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-2xl font-bold text-purple-300">
                N{activeTelarCont.nivel}/6 ({activeTelarActiveB} B)
              </span>
              <span className="text-xs text-slate-400">
                F11={activeTelarF11} · mod9={activeTelarCont.f11Mod9}
              </span>
            </div>
            <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums truncate">
              {activeTelarCont.lastExpansionEvent}
            </div>
          </div>

          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
            <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
              Válvula F6 · Pedaleo F5↔F7 · C5
            </div>
            <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-2xl font-bold text-emerald-300">F6 = {activeTelarF6}</span>
              <span className="text-xs text-slate-400">
                Modo {activeTelarCont.lastModeB === 1 ? 'B (Retorna)' : 'A (Retiene)'} · t={telarSt.tick}
              </span>
            </div>
            <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums truncate">
              F5={activeTelarF5} · F7={activeTelarF7} · F4+F5={activeTelarF4 + activeTelarF5} ({'>'}{TELAR_UMBRAL_REPOSO}→A) · OUT={activeTelarCont.outC5}
            </div>
          </div>

          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
            <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
              Ductos C3/C6 &amp; Antirretorno C5
            </div>
            <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-2xl font-bold text-cyan-300">
                {activeTelarCont.fluxC3} / {activeTelarCont.fluxC6}
              </span>
              <span className="text-xs text-slate-400">
                (+{activeTelarCont.lastFluxC3}/+{activeTelarCont.lastFluxC6} tick)
              </span>
            </div>
            <div className="mt-1 text-xs font-mono text-emerald-300 tabular-nums truncate">
              Antirretorno C5: {activeTelarCont.antiReturnViolations} viol · Puentes: {telarSt.totalInterQuadrantTransfers}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
            <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
              Conservación SWAP (432 B)
            </div>
            <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-2xl font-bold text-white">{currentTotalCharge} B</span>
              <span className="text-xs text-slate-400">/ {st.initialCharge} B</span>
            </div>
            <div
              className={`mt-1 text-xs font-mono tabular-nums flex items-center gap-1.5 ${
                conserved ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {conserved ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
              <span>
                Δ = {deltaTotal} · Cruces: {st.totalCrossings} · Rebotes: {st.totalBounces}
              </span>
            </div>
          </div>

          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
            <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
              Respiro 54→55→56 &amp; Guarda F7
            </div>
            <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-2xl font-bold text-emerald-300">Estado {st.respiroState[activeC]}</span>
              <span className="text-xs text-slate-400">carril k={st.laneK[activeC]}</span>
            </div>
            <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums">
              Guarda F7 = {f7Sum} ({f7Sum === 0 ? '0x00 OK' : 'VIOLADA'}) ·{' '}
              {f6Saturated ? 'F6 SATURADO' : f6GateOpen ? 'F6 GATE=1' : 'F6 LISTO'}
            </div>
          </div>

          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
            <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
              Relojes &amp; Paridad Aislada C9
            </div>
            <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-2xl font-bold text-cyan-300">{st.tick.toLocaleString()}</span>
              <span className="text-xs text-slate-400">
                C9={c9ClockMod7} mod 7 · par={c9ParityBit}
              </span>
            </div>
            <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums truncate">
              420: ({st.clock20},{st.clock21}) · 4032: ({st.clock56},{st.clock64},{st.clock63})
            </div>
          </div>

          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
            <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
              Aduana IF 504 &amp; Compactación L1
            </div>
            <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-2xl font-bold text-amber-300">9 B/cel</span>
              <span className="text-xs text-slate-400">85.94 % vs 64 B</span>
            </div>
            <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums truncate">
              {gateSnapshot.decision} · mod504={gateSnapshot.state504}
            </div>
          </div>
        </div>
      )}

      {/* ZONA PRINCIPAL: TABLERO 2D (3 PANELES CRUZ ADN 20 B) O ESCENA 3D VOLUMÉTRICA */}
      {isTelarMode && vizLayout === 'board_2d' ? (
        <TelarCruz20bCircuitBoard2D
          telarState={telarSt}
          oscHistory={activeOscHistory}
          selectedContainer={activeC}
          selectedRow={activeR}
          onSelectContainer={setSelectedContainer}
          onSelectRow={setSelectedRow}
          renderVersion={renderVersion}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-7 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Escena 3D Transparente · Flujos Internos y Partícula-Bit (432 B)
                </h3>
                <p className="text-[11px] text-slate-400 font-mono">
                  {isTelarMode
                    ? 'Planos 4/3 translúcidos: Cruz ADN (C5∪F6), ductos C3/C6, pedaleo F5↔F7, puentes Q→Q+1 y bits girando por celda.'
                    : 'Planos 4/3 translúcidos 6+2+1: trayectorias Z7* sin cruzar F7=0x00, respiro F6 y satélites-bit en espín.'}
                </p>
              </div>
              <div className="flex items-center gap-1 text-xs font-mono">
                {[0, 1, 2, 3].map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedContainer(idx)}
                    className={`px-2 py-1 rounded cursor-pointer ${
                      activeC === idx
                        ? 'bg-cyan-500 text-slate-950 font-bold'
                        : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    Q{idx}
                  </button>
                ))}
              </div>
            </div>

            <Hexagonal108bVolume3D
              simState={st}
              telarState={telarSt}
              gridFlowModel={gridFlowModel}
              renderVersion={renderVersion}
              viewMode={viewMode3D}
              selectedContainer={activeC}
              selectedRow={activeR}
              isPlaying={isPlaying}
              onSelectContainer={setSelectedContainer}
              onSelectRow={setSelectedRow}
              onChangeViewMode={setViewMode3D}
            />
          </div>

          {/* Mapa de Bytes 12 x 9 = 108 B del contenedor Q seleccionado */}
          <div className="xl:col-span-5 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  {isTelarMode
                    ? `Telar 12 × 9 · Estación Q${activeC} (108 B)`
                    : `Matriz Hexagonal Q${activeC} (12 × 9 = 108 B · Plegado 54+54)`}
                </h3>
                <p className="text-[11px] text-slate-400 font-mono">
                  {isTelarMode
                    ? `C1/C9 confinan · C3/C6 ductos · {C2,C4}/{C7,C8} alas · C5 válv (umbral ${TELAR_UMBRAL_POLO}, F6=${TELAR_TECHO_F6}).`
                    : '6 sectores Z7* (C1,C2,C4,C5,C7,C8) · 2 surcos (C3,C6) · 1 reloj (C9). Clic en fila para fijar en 3D.'}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              {isTelarMode ? (
                <table className="w-full text-left text-[11px] font-mono tabular-nums border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-1.5 pr-1.5">Fila</th>
                      <th className="py-1.5 px-1 text-slate-500">C1</th>
                      <th className="py-1.5 px-1 text-cyan-300">C2</th>
                      <th className="py-1.5 px-1 text-cyan-400">C3*</th>
                      <th className="py-1.5 px-1 text-cyan-300">C4</th>
                      <th className="py-1.5 px-1 text-emerald-300">C5</th>
                      <th className="py-1.5 px-1 text-emerald-400">C6*</th>
                      <th className="py-1.5 px-1 text-amber-300">C7</th>
                      <th className="py-1.5 px-1 text-amber-300">C8</th>
                      <th className="py-1.5 px-1 text-slate-500">C9</th>
                      <th className="py-1.5 pl-1 text-slate-300">Mask</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {Array.from({ length: TELAR_ROWS }).map((_, r) => {
                      const isSel = r === activeR;
                      const rowActive = isTelarRowActive(activeTelarCont.nivel, r);
                      const isF6 = r === HEX_ROW_F6;
                      const isF11 = r === TELAR_ROW_F11;
                      const isPed = r === HEX_ROW_F5 || r === HEX_ROW_F7;
                      const isZPlus = r === HEX_ROW_F1 || r === 11;
                      const rowVals = Array.from({ length: TELAR_COLS }).map(
                        (__, col) => activeTelarCont.grid[r * TELAR_COLS + col]
                      );
                      const mask = getTelarRowWaveMask(activeTelarCont.grid, r);
                      const roleTag = isF6
                        ? 'F6 ADN'
                        : isF11
                        ? 'F11 m9'
                        : isZPlus
                        ? `F${r + 1} Z+`
                        : isPed
                        ? `F${r + 1} PED`
                        : `F${r + 1}`;
                      return (
                        <tr
                          key={r}
                          onClick={() => setSelectedRow(r)}
                          className={`cursor-pointer transition-colors ${
                            !rowActive && !isF6
                              ? 'bg-slate-950/60'
                              : isSel
                              ? 'bg-cyan-500/15 ring-1 ring-inset ring-cyan-400/60'
                              : isF6
                              ? 'bg-emerald-500/10'
                              : isF11
                              ? 'bg-purple-500/10'
                              : isPed
                              ? 'bg-amber-500/10'
                              : 'hover:bg-slate-900/60'
                          }`}
                        >
                          <td className="py-1 pr-1.5 font-bold text-white whitespace-nowrap">
                            {roleTag} {!rowActive ? '· C5' : ''}
                          </td>
                          {rowVals.map((val, col) => {
                            const cellAct = isTelarCellActive(activeTelarCont.nivel, r, col);
                            const isWallCol = col === 0 || col === 8;
                            const isCenter = col === TELAR_CENTER_COL;
                            const isDuctCol = col === TELAR_DUCT_L_COL || col === TELAR_DUCT_R_COL;
                            return (
                              <td
                                key={col}
                                className={`py-1 px-1 ${
                                  !cellAct
                                    ? 'text-slate-700'
                                    : isCenter
                                    ? isF6
                                      ? val >= TELAR_TECHO_F6
                                        ? 'text-rose-300 font-bold'
                                        : 'text-emerald-300 font-bold'
                                      : isPed
                                      ? 'text-amber-300 font-bold'
                                      : 'text-white font-bold'
                                    : isDuctCol
                                    ? 'text-cyan-400'
                                    : isWallCol
                                    ? 'text-slate-500'
                                    : val > 0
                                    ? col < 4
                                      ? 'text-cyan-300'
                                      : 'text-amber-300'
                                    : 'text-slate-600'
                                }`}
                              >
                                {val}
                              </td>
                            );
                          })}
                          <td className="py-1 pl-1 text-slate-300">{mask}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left text-[11px] font-mono tabular-nums border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-1.5 pr-1.5">Fila</th>
                      <th className="py-1.5 px-1 text-cyan-300">C1</th>
                      <th className="py-1.5 px-1 text-cyan-300">C2</th>
                      <th className="py-1.5 px-1 text-slate-400">C3</th>
                      <th className="py-1.5 px-1 text-cyan-300">C4</th>
                      <th className="py-1.5 px-1 text-amber-300">C5</th>
                      <th className="py-1.5 px-1 text-slate-400">C6</th>
                      <th className="py-1.5 px-1 text-amber-300">C7</th>
                      <th className="py-1.5 px-1 text-amber-300">C8</th>
                      <th className="py-1.5 pl-1 text-purple-300">C9</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {Array.from({ length: HEX_ROWS }).map((_, r) => {
                      const isSel = r === activeR;
                      const isF6 = r === HEX_ROW_F6;
                      const isF7 = r === HEX_ROW_F7;
                      const rowVals = Array.from({ length: 9 }).map((__, col) => st.buf[hexByteOff(activeC, r, col)]);
                      const roleTag =
                        r === HEX_ROW_F1 || r === 11
                          ? `F${r + 1} Z+`
                          : r === HEX_ROW_F5
                          ? `F${r + 1} Z-`
                          : isF6
                          ? 'F6 EQ'
                          : isF7
                          ? 'F7 0x00'
                          : `F${r + 1}`;
                      return (
                        <tr
                          key={r}
                          onClick={() => setSelectedRow(r)}
                          className={`cursor-pointer transition-colors ${
                            isSel
                              ? 'bg-cyan-500/15 ring-1 ring-inset ring-cyan-400/60'
                              : isF6
                              ? 'bg-emerald-500/10'
                              : isF7
                              ? 'bg-slate-950/90 text-slate-500'
                              : 'hover:bg-slate-900/60'
                          }`}
                        >
                          <td className="py-1 pr-1.5 font-bold text-white whitespace-nowrap">{roleTag}</td>
                          {rowVals.map((raw, col) => {
                            const isClk = col === 8;
                            const isGroove = col === 2 || col === 5;
                            const val = isClk ? raw & HEX_C9_CLK_MASK : raw & HEX_PAYLOAD_MASK;
                            return (
                              <td
                                key={col}
                                className={`py-1 px-1 ${
                                  isF7
                                    ? 'text-slate-500'
                                    : isClk
                                    ? 'text-purple-300'
                                    : isGroove
                                    ? 'text-slate-400'
                                    : val > 0
                                    ? col < 4
                                      ? 'text-cyan-300 font-bold'
                                      : 'text-amber-300 font-bold'
                                    : 'text-slate-600'
                                }`}
                              >
                                {val}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Auditoría rápida del modelo seleccionado */}
            {isTelarMode ? (
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="flex items-center gap-1.5 font-semibold text-white">
                    <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Suite Telar v3 (5/5 · Cruz 20 B + C3/C6)</span>
                  </span>
                  <span className={telarAudit.allPassed ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                    {telarAudit.tests.filter((t) => t.pass).length}/5 PASS · diffs={telarAudit.branchlessVsScalarDiffs}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-1.5 text-[11px] font-mono tabular-nums">
                  {telarAudit.tests.map((t) => (
                    <div
                      key={t.id}
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                    >
                      <span className="text-slate-300 truncate">{t.id}</span>
                      <span className={t.pass ? 'text-emerald-400 font-bold shrink-0' : 'text-rose-400 font-bold shrink-0'}>
                        {t.pass ? 'OK' : 'FAIL'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="flex items-center gap-1.5 font-semibold text-white">
                    <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Suite Unificada 10/10 (T_HEX_ROT .. CN5)</span>
                  </span>
                  <span className={hexAudit.allPass ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                    {hexAudit.tests.filter((t) => t.pass).length}/10 PASS · diffs={hexAudit.maskedVsBranchlessDiffs}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono tabular-nums">
                  {hexAudit.tests.map((t) => (
                    <div
                      key={t.id}
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-1"
                    >
                      <span className="text-slate-300 truncate">{t.id}</span>
                      <span className={t.pass ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                        {t.pass ? 'OK' : 'FAIL'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Espejo Posicional del 9 (AB <-> BA) + Trayectoria 6k +- 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Espejo Posicional del 9 (AB ↔ BA, k = 1..10)
            </h3>
            <p className="text-[11px] text-slate-400">
              Inversión de hemisferio 45 ↔ 54 sincronizada con Respiro F6 (54 → 55 → 56) sin multiplicación en paso.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-1.5 pr-2">k</th>
                  <th className="py-1.5 pr-2">9×k (AB)</th>
                  <th className="py-1.5 pr-2">Espejo (BA)</th>
                  <th className="py-1.5 pr-2">Ext / Int</th>
                  <th className="py-1.5">BA − AB</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {MIRROR_9_TABLE.map((entry) => {
                  const isActive = entry.k === activeMirrorK;
                  return (
                    <tr
                      key={entry.k}
                      className={
                        isActive
                          ? 'bg-cyan-500/15 text-cyan-200 font-bold'
                          : entry.isPivotInversion
                          ? 'bg-amber-500/10 text-amber-200'
                          : 'text-slate-300'
                      }
                    >
                      <td className="py-1 pr-2">
                        {entry.k}
                        {entry.isPivotInversion ? ' ★' : ''}
                      </td>
                      <td className="py-1 pr-2">{entry.leftPair}</td>
                      <td className="py-1 pr-2">{entry.rightPair}</td>
                      <td className="py-1 pr-2">
                        {entry.extremesSum} / {entry.innerSum}
                      </td>
                      <td className={`py-1 ${entry.signedDiff > 0 ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {entry.signedDiff > 0 ? `+${entry.signedDiff}` : entry.signedDiff}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-semibold text-white">
                  Trayectoria 6k ± 1 con Criba Real (Quiebre en k = 4)
                </h3>
              </div>
              <p className="text-[11px] text-slate-400">
                +1X si 6k−1 es primo, +1Y si 6k+1 es primo. Quiebre en k = 4: 23 primo, 25 = 5×5 compuesto → (4, 3).
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
              <span className="text-slate-400">maxK: {maxK}</span>
              <input
                type="range"
                min={6}
                max={60}
                step={1}
                value={maxK}
                onChange={(e) => setMaxK(Number(e.target.value))}
                className="w-28 accent-cyan-400 cursor-pointer"
              />
            </div>
          </div>

          <div className="bg-[#07090e] border border-slate-800 rounded-lg p-2">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto block"
              role="img"
              aria-label="Trayectoria comparativa 6k +- 1 recta sin criba vs curva con criba"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const gx = padL + frac * plotW;
                const gy = padT + plotH - frac * plotH;
                const label = Math.round(frac * maxAxis);
                return (
                  <g key={frac}>
                    <line x1={gx} y1={padT} x2={gx} y2={padT + plotH} stroke="#1e293b" strokeDasharray="2 3" />
                    <line x1={padL} y1={gy} x2={padL + plotW} y2={gy} stroke="#1e293b" strokeDasharray="2 3" />
                    <text x={gx} y={svgH - 10} textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                      {label}
                    </text>
                    <text x={padL - 8} y={gy + 3} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                      {label}
                    </text>
                  </g>
                );
              })}

              <polyline fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5 4" points={naivePolyline} />
              <polyline fill="none" stroke="#22d3ee" strokeWidth="2.5" points={sievePolyline} />

              {k4Step && (
                <g>
                  <circle cx={k4X} cy={k4Y} r="5" fill="#10b981" stroke="#07090e" strokeWidth="1.5" />
                  <text
                    x={Math.min(svgW - 140, k4X + 8)}
                    y={Math.max(24, k4Y + 14)}
                    fill="#34d399"
                    fontSize="10"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    k=4 (4,3): 23 P / 25=5×5
                  </text>
                </g>
              )}

              <text x={padL + plotW / 2} y={svgH - 1} textAnchor="middle" fill="#cbd5e1" fontSize="10" fontFamily="monospace">
                Eje X (primos 6k - 1)
              </text>
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-slate-300">
            <span className="text-amber-300">
              --- Recta sin criba en k={maxK}: ({lastStep?.naiveX ?? 0}, {lastStep?.naiveY ?? 0})
            </span>
            <span className="text-cyan-300">
              — Curva real con criba en k={maxK}: ({lastStep?.sieveX ?? 0}, {lastStep?.sieveY ?? 0})
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
