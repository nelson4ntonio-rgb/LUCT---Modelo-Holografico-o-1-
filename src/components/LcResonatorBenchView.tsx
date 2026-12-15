/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * BANCO INTERACTIVO DE PRUEBAS: RESONADOR TANQUE LC CONSERVATIVO (Δ = 0)
 * Inductancia L (3 × 5 = 15) >> Motor 12 × 9 (108 B) >> Capacitancia C (4 × 5 = 20)
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  StepForward,
  RotateCcw,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  AlertTriangle,
  Activity,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  LC_BISAGRA_5_BIN,
  LC_C_COLS,
  LC_C_ROWS,
  LC_L_COLS,
  LC_L_ROWS,
  LC_MOTOR_BYTES,
  LC_POLO_BYTES,
  LC_UNIT_PER_CELL,
  LcBenchAuditReport,
  LcResonatorBenchState,
  applyExternalClosureRow4,
  cloneLcResonatorBenchState,
  createLcResonatorBenchState,
  injectNonConservativeBreakCN1,
  injectPatternIntoL,
  runLcResonatorBenchAuditSuite,
  stepLcResonatorBench,
  toggleCellInL,
} from '../kernel/luct_lc_resonator_bench';
import { LUCT_COLS, LUCT_FILAS } from '../kernel/luct_c99_red_mirror';
import { LUCT_VALVE_CEILING } from '../kernel/luct_ports_engine';

const SYNC_ROWS = new Set([2, 5, 8, 11]); // F3, F6, F9, F12 (0-indexed)

function getRegimeLabel(regime: LcResonatorBenchState['lastTelemetry']['regime']): {
  title: string;
  toneClass: string;
  symbol: string;
} {
  if (regime === 'CIERRE_EXACTO_EQUILIBRIO') {
    return {
      title: 'Cierre exacto (ΔV = 0 · Reposo)',
      toneClass: 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300',
      symbol: '■',
    };
  }
  if (regime === 'TECHO_SATURADO_INVERSION') {
    return {
      title: 'Techo superado (> 63 · Inversión 2 ticks)',
      toneClass: 'border-rose-500/40 bg-rose-950/30 text-rose-300',
      symbol: '▲',
    };
  }
  return {
    title: '4.ª Fila abierta (Succión F6 activa)',
    toneClass: 'border-cyan-500/40 bg-cyan-950/30 text-cyan-300',
    symbol: '▶',
  };
}

export const LcResonatorBenchView: React.FC = () => {
  const [bench, setBench] = useState<LcResonatorBenchState>(() =>
    createLcResonatorBenchState({ initialLoadL: 'CAMPO_15', wearEnabled: true, wearCadenceTicks: 6 })
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [ticksPerSec, setTicksPerSec] = useState<1 | 4 | 10>(4);
  const [showMirrorPairs, setShowMirrorPairs] = useState<boolean>(false);
  const [auditReport, setAuditReport] = useState<LcBenchAuditReport>(() =>
    runLcResonatorBenchAuditSuite()
  );

  useEffect(() => {
    if (!isPlaying) return;
    const ms = Math.round(1000 / ticksPerSec);
    const id = window.setInterval(() => {
      setBench((prev) => {
        const next = cloneLcResonatorBenchState(prev);
        return stepLcResonatorBench(next);
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [isPlaying, ticksPerSec]);

  const tel = bench.lastTelemetry;
  const regimeInfo = useMemo(() => getRegimeLabel(tel.regime), [tel.regime]);

  const handleStep = () => {
    setIsPlaying(false);
    setBench((prev) => stepLcResonatorBench(cloneLcResonatorBenchState(prev)));
  };

  const handleReset = () => {
    setIsPlaying(false);
    setBench(
      createLcResonatorBenchState({
        initialLoadL: 'CAMPO_15',
        wearEnabled: bench.wearEnabled,
        wearCadenceTicks: bench.wearCadenceTicks,
      })
    );
  };

  const handleInject = (pattern: 'CAMPO_15' | 'FLANCO_IZQ' | 'FLANCO_DER' | 'SOBREPRESION_63') => {
    setBench((prev) => {
      const next = cloneLcResonatorBenchState(prev);
      injectPatternIntoL(next, pattern);
      return next;
    });
  };

  const handleToggleCellL = (r: number, c: number) => {
    setBench((prev) => {
      const next = cloneLcResonatorBenchState(prev);
      toggleCellInL(next, r, c);
      return next;
    });
  };

  const handleExternalRow4 = (mode: 'CERRAR_FILA_4' | 'VACIAR_FILA_4') => {
    setBench((prev) => {
      const next = cloneLcResonatorBenchState(prev);
      applyExternalClosureRow4(next, mode);
      return next;
    });
  };

  const handleToggleWear = () => {
    setBench((prev) => {
      const next = cloneLcResonatorBenchState(prev);
      next.wearEnabled = !prev.wearEnabled;
      return next;
    });
  };

  const handleCn1Break = () => {
    setIsPlaying(false);
    setBench((prev) => {
      const next = cloneLcResonatorBenchState(prev);
      injectNonConservativeBreakCN1(next, 11);
      return next;
    });
  };

  const handleRunAudit = () => {
    setAuditReport(runLcResonatorBenchAuditSuite());
  };

  const maxMotorCell = useMemo(() => {
    let m = 1;
    for (let r = 0; r < LUCT_FILAS; r++) {
      for (let c = 0; c < LUCT_COLS; c++) {
        if (bench.motor.m[r][c] > m) m = bench.motor.m[r][c];
      }
    }
    return m;
  }, [bench.motor]);

  const conservationOk = tel.conservationDelta === 0;

  return (
    <div className="space-y-4 text-slate-200">
      {/* Banda Superior de Telemetría y Controles */}
      <div className="rounded-xl border border-slate-800 bg-[#0B0E17] p-4 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
              <span className="text-cyan-300 font-semibold">
                Banco LC Conservativo
              </span>
              <span aria-hidden="true">·</span>
              <span>Inductancia L (3×5 = 15)</span>
              <span aria-hidden="true">→</span>
              <span>Motor 12×9 ({LC_MOTOR_BYTES} B)</span>
              <span aria-hidden="true">→</span>
              <span>Capacitancia C (4×5 = 20)</span>
            </div>
            <h3 className="text-lg font-semibold text-white tracking-tight">
              Necesidad Negativa por Geometría (4×5 − 3×5 = 5 vacantes · Δ = 0)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <button
              type="button"
              onClick={() => setIsPlaying((v) => !v)}
              className={`px-3.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                isPlaying
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
              }`}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pausa' : 'Ejecutar'}</span>
            </button>

            <button
              type="button"
              onClick={handleStep}
              className="px-3 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-slate-100 flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <StepForward className="w-3.5 h-3.5" />
              <span>1 Paso</span>
            </button>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800">
              {([1, 4, 10] as const).map((hz) => (
                <button
                  key={hz}
                  type="button"
                  onClick={() => setTicksPerSec(hz)}
                  className={`px-2 py-1 rounded cursor-pointer transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                    ticksPerSec === hz
                      ? 'bg-slate-700 text-white font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {hz} Hz
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleToggleWear}
              className={`px-3 py-2 rounded-lg border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                bench.wearEnabled
                  ? 'bg-cyan-950/40 border-cyan-500/40 text-cyan-200'
                  : 'bg-[#111827] border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              Desgaste cíclico: {bench.wearEnabled ? 'Activo' : 'Fijo'}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar</span>
            </button>
          </div>
        </div>

        {/* Línea de métricas cuantitativas tabulares */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5 pt-2 border-t border-slate-800/80">
          <div className="rounded-lg border border-slate-800 bg-[#111827] px-3 py-2">
            <div className="text-[11px] font-mono text-slate-400">Tick / Ciclo</div>
            <div className="text-lg font-mono font-semibold text-white tabular-nums">
              {tel.tick}
            </div>
          </div>

          <div className={`rounded-lg border px-3 py-2 ${regimeInfo.toneClass}`}>
            <div className="text-[11px] font-mono opacity-80">Régimen Geométrico</div>
            <div className="text-xs font-mono font-semibold mt-0.5 truncate" title={regimeInfo.title}>
              {regimeInfo.symbol} {regimeInfo.title}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#111827] px-3 py-2">
            <div className="text-[11px] font-mono text-slate-400">4.ª Fila Abierta (ΔV)</div>
            <div className="text-lg font-mono font-semibold text-amber-300 tabular-nums">
              {tel.cRow4OpenCells} / 5 <span className="text-xs text-slate-400">celdas</span>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#111827] px-3 py-2">
            <div className="text-[11px] font-mono text-slate-400">Aduana occA + occB</div>
            <div
              className={`text-lg font-mono font-semibold tabular-nums ${
                tel.occSum > LUCT_VALVE_CEILING ? 'text-rose-300' : 'text-cyan-300'
              }`}
            >
              {tel.occSum} / {LUCT_VALVE_CEILING}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#111827] px-3 py-2">
            <div className="text-[11px] font-mono text-slate-400">Dirección / Patas</div>
            <div className="text-sm font-mono font-semibold text-white tabular-nums mt-0.5 flex items-center gap-1.5">
              {tel.steerDirection === 'IZQUIERDA' && <ArrowLeft className="w-3.5 h-3.5 text-cyan-300" />}
              {tel.steerDirection === 'DERECHA' && <ArrowRight className="w-3.5 h-3.5 text-amber-300" />}
              <span>{tel.steerDirection}</span>
              <span className="text-slate-400">·</span>
              <span>v={tel.legSpeedUnits}</span>
            </div>
          </div>

          <div
            className={`rounded-lg border px-3 py-2 ${
              conservationOk
                ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-300'
                : 'border-rose-500/60 bg-rose-950/40 text-rose-300'
            }`}
          >
            <div className="text-[11px] font-mono opacity-80">Conservación SWAP</div>
            <div className="text-lg font-mono font-semibold tabular-nums">
              Δ = {tel.conservationDelta}
              <span className="text-xs opacity-75 ml-1.5">
                ({tel.totalAccountedMass}/{tel.totalSeededMass})
              </span>
            </div>
          </div>
        </div>

        {/* Explicación causal del tick actual (sin metáfora) */}
        <div className="text-xs font-mono text-slate-300 bg-[#111827] border border-slate-800 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <span>{tel.reasonText}</span>
          <span className="text-slate-400 tabular-nums">
            Depósito entrada={tel.massPoolIn} · L={tel.massL} · Motor={tel.massMotor} · C={tel.massC} · Salida={tel.massPoolOut}
          </span>
        </div>
      </div>

      {/* Circuito Acoplado de 3 Etapas: L (3×5) >> Motor (12×9) >> C (4×5) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* ETAPA 1: Inductancia L (3 x 5 = 15) */}
        <div className="xl:col-span-3 rounded-xl border border-slate-800 bg-[#0B0E17] p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-mono text-cyan-300 font-semibold">
                  1. Entrada · Inductancia L
                </div>
                <h4 className="text-base font-semibold text-white">
                  Campo 15 (3 × 5 = 15)
                </h4>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-sm font-semibold text-white">{tel.lActiveCells} / 15</div>
                <div className="text-[11px] text-slate-400">masa {tel.massL}</div>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Acumula el impulso entrante sin decidir. Haz clic en cualquier celda para inyectar o retirar {LC_UNIT_PER_CELL} unidades por SWAP (Δ = 0).
            </p>

            {/* Grilla interactiva 3x5 */}
            <div className="rounded-lg border border-slate-800 bg-[#111827] p-3 space-y-2">
              <div className="grid grid-cols-5 gap-1 text-[10px] font-mono text-center text-slate-400">
                <span>Izq 1</span>
                <span>Izq 2</span>
                <span className="text-cyan-300 font-semibold">Eje 3</span>
                <span>Der 4</span>
                <span>Der 5</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {bench.L.map((rowVals, r) =>
                  rowVals.map((val, c) => {
                    const active = val > 0;
                    const over = val > LC_UNIT_PER_CELL;
                    return (
                      <button
                        key={`L-${r}-${c}`}
                        type="button"
                        onClick={() => handleToggleCellL(r, c)}
                        className={`h-11 rounded-md border font-mono text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                          over
                            ? 'bg-rose-500/30 border-rose-400 text-rose-100'
                            : active
                            ? 'bg-cyan-500/25 border-cyan-400/70 text-cyan-100 hover:bg-cyan-500/35'
                            : 'bg-[#0B0E17] border-slate-800 text-slate-500 hover:border-slate-600'
                        }`}
                        title={`L[F${r + 1}, C${c + 1}] = ${val}`}
                      >
                        {val}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-[11px] font-mono text-slate-400">Inyección de impulso L</div>
            <div className="grid grid-cols-2 gap-1.5 font-mono text-xs">
              <button
                type="button"
                onClick={() => handleInject('CAMPO_15')}
                className="px-2.5 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-cyan-200 cursor-pointer transition-colors whitespace-nowrap"
              >
                Campo 15 (3×5)
              </button>
              <button
                type="button"
                onClick={() => handleInject('SOBREPRESION_63')}
                className="px-2.5 py-2 rounded-lg bg-rose-950/30 hover:bg-rose-950/50 border border-rose-500/40 text-rose-200 cursor-pointer transition-colors whitespace-nowrap"
              >
                Sobrepresión &gt; 63
              </button>
              <button
                type="button"
                onClick={() => handleInject('FLANCO_IZQ')}
                className="px-2.5 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer transition-colors whitespace-nowrap"
              >
                Flanco Izquierdo
              </button>
              <button
                type="button"
                onClick={() => handleInject('FLANCO_DER')}
                className="px-2.5 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer transition-colors whitespace-nowrap"
              >
                Flanco Derecho
              </button>
            </div>
          </div>
        </div>

        {/* ETAPA 2: Motor 12 x 9 (108 B) */}
        <div className="xl:col-span-5 rounded-xl border border-slate-800 bg-[#0B0E17] p-4 flex flex-col justify-between space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-xs font-mono text-amber-300 font-semibold">
                2. Centro · Motor C99 (12 × 9 = {LC_MOTOR_BYTES} B)
              </div>
              <h4 className="text-base font-semibold text-white">
                4 Estaciones (F3/F6/F9/F12) · Polos 54/54 · Bisagra 5 ({LC_BISAGRA_5_BIN})
              </h4>
            </div>
            <div className="text-right font-mono tabular-nums text-xs">
              <div className="text-white font-semibold">
                Norte {tel.poloNorteMass} · Sur {tel.poloSurMass}
              </div>
              <div className="text-slate-400">
                Celda 0 (F6–F7): {tel.celda0Mass} · Respiro {tel.breatherCode}
              </div>
            </div>
          </div>

          {/* Matriz 12x9 agrupada en 4 estaciones de 3 filas */}
          <div className="rounded-lg border border-slate-800 bg-[#111827] p-3 space-y-2">
            <div className="grid grid-cols-[44px_repeat(9,minmax(0,1fr))] gap-1 text-[10px] font-mono text-center text-slate-400">
              <span>Fila</span>
              <span>C1</span>
              <span>C2</span>
              <span className={tel.valveOpenC3C6 ? 'text-cyan-300 font-semibold' : 'text-rose-300 font-semibold'}>
                C3
              </span>
              <span>C4</span>
              <span className="text-amber-300 font-semibold">C5</span>
              <span className={tel.valveOpenC3C6 ? 'text-cyan-300 font-semibold' : 'text-rose-300 font-semibold'}>
                C6
              </span>
              <span>C7</span>
              <span>C8</span>
              <span>C9</span>
            </div>

            <div className="space-y-1">
              {bench.motor.m.map((rowVals, r) => {
                const isSync = SYNC_ROWS.has(r);
                const isF6 = r === 5;
                const isF7 = r === 6;
                const stationDivider = r === 3 || r === 6 || r === 9;
                return (
                  <div
                    key={`M-row-${r}`}
                    className={`grid grid-cols-[44px_repeat(9,minmax(0,1fr))] gap-1 items-center ${
                      stationDivider ? 'pt-1.5 border-t border-slate-700/70' : ''
                    }`}
                  >
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        isF6
                          ? 'text-amber-300 font-bold'
                          : isSync
                          ? 'text-cyan-300 font-semibold'
                          : 'text-slate-400'
                      }`}
                    >
                      F{r + 1}
                    </span>
                    {rowVals.map((val, c) => {
                      const isC3C6 = c === 2 || c === 5;
                      const isC5 = c === 4;
                      const isCelda0 = (isF6 || isF7) && isC5;
                      const norm = val > 0 ? Math.min(1, val / maxMotorCell) : 0;
                      let bg = 'bg-[#0B0E17] border-slate-800/80 text-slate-600';
                      if (val > 0) {
                        if (isCelda0) {
                          bg = 'bg-amber-400/35 border-amber-400 text-amber-100 font-semibold';
                        } else if (isF6) {
                          bg = 'bg-cyan-400/30 border-cyan-400/70 text-cyan-100 font-semibold';
                        } else if (norm > 0.5) {
                          bg = 'bg-cyan-500/25 border-cyan-500/50 text-cyan-100';
                        } else {
                          bg = 'bg-slate-800 border-slate-600 text-slate-200';
                        }
                      } else if (isCelda0) {
                        bg = 'bg-amber-950/20 border-amber-500/40 text-amber-400/60';
                      } else if (isC3C6) {
                        bg = tel.valveOpenC3C6
                          ? 'bg-[#0B0E17] border-cyan-900/60 text-slate-600'
                          : 'bg-rose-950/25 border-rose-500/40 text-rose-400/70';
                      }
                      return (
                        <div
                          key={`M-${r}-${c}`}
                          className={`h-6 rounded border text-[10px] font-mono tabular-nums flex items-center justify-center ${bg}`}
                          title={`Motor[F${r + 1}, C${c + 1}] = ${val}`}
                        >
                          {val}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Telemetría de Válvulas y Polos del Motor */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs tabular-nums">
            <div className="rounded-lg border border-slate-800 bg-[#111827] px-2.5 py-2">
              <div className="text-[10px] text-slate-400">Válvula &#123;C3, C6&#125;</div>
              <div className={tel.valveOpenC3C6 ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                {tel.valveOpenC3C6 ? 'ABIERTA (1)' : `CERRADA (0) · ${tel.reflectionTicksLeft}t`}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#111827] px-2.5 py-2">
              <div className="text-[10px] text-slate-400">Alas Izq ↔ Der</div>
              <div className="text-white font-semibold">
                {tel.alaIzqMotorMass} ↔ {tel.alaDerMotorMass}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#111827] px-2.5 py-2">
              <div className="text-[10px] text-slate-400">Nodos F3 / F6 / F9 / F12</div>
              <div className="text-cyan-200 font-semibold truncate">
                {tel.stations.map((s) => s.syncNodeMass).join(' / ')}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#111827] px-2.5 py-2">
              <div className="text-[10px] text-slate-400">Polo N / S (cap. {LC_POLO_BYTES})</div>
              <div className="text-white font-semibold">
                {tel.poloNorteMass} / {tel.poloSurMass}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-400">
              ADN20 Cruz: 0x{tel.adn20Mask.toString(16).toUpperCase().padStart(5, '0')} · Aduana: {tel.aduanaTicket.estado}
            </span>
            <button
              type="button"
              onClick={() => setShowMirrorPairs((v) => !v)}
              className="text-cyan-300 hover:text-cyan-200 underline cursor-pointer whitespace-nowrap"
            >
              {showMirrorPairs ? 'Ocultar pares espejo' : 'Ver pares espejo N/S'}
            </button>
          </div>

          {showMirrorPairs && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pt-1 border-t border-slate-800 font-mono text-[11px] tabular-nums">
              {tel.mirrorPairs.map((p) => (
                <div
                  key={`pair-${p.northRow1Based}`}
                  className="rounded border border-slate-800 bg-[#111827] px-2 py-1 text-center"
                >
                  <div className="text-slate-400">
                    F{p.northRow1Based}+F{p.southRow1Based}
                  </div>
                  <div className="text-white font-semibold">
                    {p.northMass}+{p.southMass}={p.pairSum}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ETAPA 3: Capacitancia C (4 x 5 = 20) */}
        <div className="xl:col-span-4 rounded-xl border border-slate-800 bg-[#0B0E17] p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-mono text-emerald-300 font-semibold">
                  3. Salida · Capacitancia C (Inversa)
                </div>
                <h4 className="text-base font-semibold text-white">
                  Espejo 4 × 5 = 20 (3 filas + 1 abierta)
                </h4>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-sm font-semibold text-white">{tel.cActiveCells} / 20</div>
                <div className="text-[11px] text-slate-400">masa {tel.massC}</div>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Las filas 1–3 (15 celdas) equilibran a L (3×5). La 4.ª fila (5 celdas) mantiene necesidad negativa abierta (ΔV ≠ 0) hasta recibir cierre externo.
            </p>

            {/* Grilla 4x5 separando Filas 1-3 vs Fila 4 abierta */}
            <div className="rounded-lg border border-slate-800 bg-[#111827] p-3 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span>Núcleo compensado L ↔ C (3×5 = 15)</span>
                <span className="text-cyan-300 tabular-nums">{tel.cCoreActiveCells} / 15</span>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {bench.C.slice(0, 3).map((rowVals, r) =>
                  rowVals.map((val, c) => {
                    const active = val > 0;
                    return (
                      <div
                        key={`C-core-${r}-${c}`}
                        className={`h-10 rounded-md border font-mono text-xs font-semibold tabular-nums flex items-center justify-center ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                            : 'bg-[#0B0E17] border-slate-800 text-slate-500'
                        }`}
                        title={`C[F${r + 1}, C${c + 1}] = ${val}`}
                      >
                        {val}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-2 border-t border-dashed border-amber-500/40 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-amber-300 font-semibold">
                    4.ª Fila Abierta (Necesidad Negativa = 5)
                  </span>
                  <span className="text-amber-200 tabular-nums">
                    {tel.cRow4OpenCells} vacantes
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {bench.C[3].map((val, c) => {
                    const filled = val > 0;
                    return (
                      <div
                        key={`C-row4-${c}`}
                        className={`h-11 rounded-md border font-mono text-xs font-semibold tabular-nums flex items-center justify-center ${
                          filled
                            ? 'bg-emerald-400/30 border-emerald-400 text-emerald-100'
                            : 'bg-amber-950/30 border-amber-500/60 text-amber-300'
                        }`}
                        title={`C[F4, C${c + 1}] = ${val}`}
                      >
                        {filled ? val : 'ΔV'}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-[11px] font-mono text-slate-400">
              Cierre externo &amp; control negativo (SWAP Δ = 0)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-xs">
              <button
                type="button"
                onClick={() => handleExternalRow4('CERRAR_FILA_4')}
                className="px-3 py-2 rounded-lg bg-emerald-950/30 hover:bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 cursor-pointer transition-colors whitespace-nowrap"
              >
                Cerrar 4.ª Fila (20/20 → ΔV=0)
              </button>
              <button
                type="button"
                onClick={() => handleExternalRow4('VACIAR_FILA_4')}
                className="px-3 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-amber-200 cursor-pointer transition-colors whitespace-nowrap"
              >
                Reabrir 4.ª Fila (ΔV ≠ 0)
              </button>
            </div>
            <button
              type="button"
              onClick={handleCn1Break}
              className="w-full px-3 py-2 rounded-lg bg-[#111827] hover:bg-rose-950/40 border border-slate-700 hover:border-rose-500/50 text-slate-300 hover:text-rose-200 font-mono text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Control Negativo CN1: Inyectar ruptura Δ = +11</span>
            </button>
          </div>
        </div>
      </div>

      {/* Auditoría Determinista LC (7 Pruebas) + Bitácora de Ticks */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 rounded-xl border border-slate-800 bg-[#0B0E17] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-cyan-300" />
              <h4 className="text-sm font-semibold text-white">
                Suite de Verificación del Tanque LC ({auditReport.passed}/{auditReport.total})
              </h4>
            </div>
            <button
              type="button"
              onClick={handleRunAudit}
              className="px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-cyan-200 font-mono text-xs cursor-pointer transition-colors whitespace-nowrap"
            >
              Re-ejecutar 7 Pruebas
            </button>
          </div>

          <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-lg bg-[#111827]">
            {auditReport.results.map((r) => (
              <div
                key={r.id}
                className="px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs font-mono"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {r.pass ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span className="text-slate-100 truncate">{r.titulo}</span>
                </div>
                <span className="text-slate-400 tabular-nums shrink-0">{r.medido}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-5 rounded-xl border border-slate-800 bg-[#0B0E17] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-300" />
              <h4 className="text-sm font-semibold text-white">
                Bitácora Reciente del Circuito
              </h4>
            </div>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              Últimos {Math.min(8, bench.history.length)} ticks
            </span>
          </div>

          <div className="border border-slate-800 rounded-lg bg-[#111827] overflow-x-auto">
            <table className="w-full text-left font-mono text-xs tabular-nums">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="px-2.5 py-2 font-medium">Tick</th>
                  <th className="px-2.5 py-2 font-medium">Fila 4</th>
                  <th className="px-2.5 py-2 font-medium">occ</th>
                  <th className="px-2.5 py-2 font-medium">C3/C6</th>
                  <th className="px-2.5 py-2 font-medium">Dir.</th>
                  <th className="px-2.5 py-2 font-medium">Δ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {bench.history.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                      Pulsa Ejecutar o 1 Paso para registrar la circulación L → Motor → C.
                    </td>
                  </tr>
                ) : (
                  bench.history
                    .slice(-8)
                    .reverse()
                    .map((ev) => (
                      <tr key={`ev-${ev.tick}`} className="text-slate-200">
                        <td className="px-2.5 py-1.5 text-slate-400">{ev.tick}</td>
                        <td className="px-2.5 py-1.5">{ev.cRow4OpenCells}/5</td>
                        <td className="px-2.5 py-1.5">{ev.occSum}</td>
                        <td
                          className={`px-2.5 py-1.5 ${
                            ev.valveOpenC3C6 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {ev.valveOpenC3C6 ? '1' : `0 (${ev.reflectionTicksLeft}t)`}
                        </td>
                        <td className="px-2.5 py-1.5">{ev.steerDirection}</td>
                        <td
                          className={`px-2.5 py-1.5 ${
                            ev.conservationDelta === 0 ? 'text-emerald-300' : 'text-rose-400'
                          }`}
                        >
                          {ev.conservationDelta}
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
