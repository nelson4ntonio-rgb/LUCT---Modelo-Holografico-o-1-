/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * LAB-05: Conservación Estricta (Δ = 0), Circuitos DC/CO2 (Nivel 2)
 * y Oscilador Tanque L-C / Fase Modular 420 (Nivel 3).
 *
 * Mantiene separación epistémica explícita entre:
 * - Sub-módulo 5A (Nivel 2 · ● Aprobada): Kirchhoff/Ohm SWAP Q20/Q16 + CO2 NIST O(1)
 * - Sub-módulo 5B (Nivel 3 · ▲ En prueba): Tanque L-C en 108 B, 54->55->56 y ventana 420
 */

import React, { useMemo, useState } from 'react';
import {
  Code2,
  Download,
  RotateCcw,
  StepForward,
  FastForward,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  C99_LAB05_SILICON_CONTRACT,
  CIRCUIT_CASES,
  CO2_NIST,
  LAB05_I2_NODE_BYTES,
  LAB05_I3_ACTIVE_BYTES,
  LAB05_I3_CONTAINER_BYTES,
  LUCT_POS_LCM_WINDOW,
  buildLab05UnifiedCsv,
  createSub5BState,
  evaluateCircuitCase5A,
  evaluateCo2VanDerWaalsO1,
  evaluateSub5BExternalLcContrast,
  extractSub5BSnapshot,
  runAllCircuitCases5A,
  runLab05AuditSuite,
  runPositionalNegativeControls,
  runSub5BWindowVerification,
  stepPositional108b,
  type CircuitCaseId,
  type CircuitSabotageOptions,
  type CircuitSimulationResult,
  type Positional108bState,
  type PositionalScaleMode,
  type Sub5BContrastPeriodPreset,
  type Sub5BExternalLcContrastResult,
} from '../kernel/luct_lab05_kirchhoff_lc_engine';

type Lab05Tab = 'sub5a' | 'sub5b' | 'bridge';

/* =========================================================================
 * DIAGRAMA SVG INTERACTIVO DE RED RESISTIVA DC (C1–C8)
 * ========================================================================= */

const CircuitTopologySvg: React.FC<{ sim: CircuitSimulationResult }> = ({ sim }) => {
  if (sim.rejected) {
    return (
      <div className="bg-[#0A101D] border border-[#F27474]/60 rounded p-6 text-center space-y-2">
        <div className="text-sm font-mono font-semibold text-[#F27474]">
          ✖ {sim.rejectCode}
        </div>
        <p className="text-xs font-mono text-[#CBD5E1]">{sim.rejectReason}</p>
        <p className="text-xs text-[#9BA8BF]">
          El inicializador entero rechazó la red antes del primer tick para preservar estabilidad Q16 y conservación exacta.
        </p>
      </div>
    );
  }

  const width = 760;
  const height = sim.caseId === 'C8' ? 320 : 250;
  const padX = 48;
  const padY = 36;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const isDense = sim.nodes.length > 16;

  return (
    <div className="bg-[#0A101D] border border-[#21304D] rounded p-3 overflow-x-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#9BA8BF] pb-2 border-b border-[#1A2740]">
        <span>
          Topología {sim.topology.id} · {sim.nodes.length} nodos · {sim.branches.length} ramas (grado máx {sim.maxDegreeObserved} &lt;= 4)
        </span>
        <span className="tabular-nums">
          S = {sim.scaleS.toFixed(3)} mS · g_min = {sim.minGQ16} · ∑g_máx = {sim.maxNodeSumGQ16}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto min-w-[520px]"
        role="img"
        aria-label={`Diagrama del circuito ${sim.topology.name}`}
      >
        {/* Ramas resistivas */}
        {sim.branches.map((br) => {
          const u = sim.nodes[br.from];
          const v = sim.nodes[br.to];
          if (!u || !v) return null;
          const x1 = padX + u.x * innerW;
          const y1 = padY + u.y * innerH;
          const x2 = padX + v.x * innerW;
          const y2 = padY + v.y * innerH;
          const mx = (x1 + x2) * 0.5;
          const my = (y1 + y2) * 0.5;
          const flowAbs = Math.abs(br.iIntMa);
          const stroke =
            flowAbs < 0.01 ? '#475569' : flowAbs > 3.0 ? '#52D19C' : '#7CC4E8';

          return (
            <g key={br.id}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={stroke}
                strokeWidth={isDense ? 1.5 : 2.2}
                strokeOpacity={0.85}
              />
              {!isDense && (
                <g>
                  <rect
                    x={mx - 36}
                    y={my - 11}
                    width={72}
                    height={22}
                    rx={3}
                    fill="#0E1626"
                    stroke="#21304D"
                    strokeWidth={1}
                  />
                  <text
                    x={mx}
                    y={my - 1}
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize="9.5"
                    fontFamily="ui-monospace, monospace"
                  >
                    {br.id} · {br.resistanceKOhm.toFixed(br.resistanceKOhm % 1 === 0 ? 0 : 2)}kΩ
                  </text>
                  <text
                    x={mx}
                    y={my + 8.5}
                    textAnchor="middle"
                    fill="#52D19C"
                    fontSize="8.5"
                    fontFamily="ui-monospace, monospace"
                  >
                    {br.iIntMa.toFixed(3)} mA
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Nodos */}
        {sim.nodes.map((nd) => {
          const cx = padX + nd.x * innerW;
          const cy = padY + nd.y * innerH;
          const fill = nd.isBoundary
            ? nd.vExactLU > 0
              ? '#DFAA5B'
              : '#334155'
            : '#111B2E';
          const stroke = nd.isBoundary
            ? nd.vExactLU > 0
              ? '#F2ECE1'
              : '#94A3B8'
            : '#7CC4E8';
          const r = isDense ? 8 : 16;

          return (
            <g key={nd.id}>
              <circle cx={cx} cy={cy} r={r} fill={fill} stroke={stroke} strokeWidth={1.6} />
              {isDense ? (
                (!nd.isBoundary && (sim.caseId === 'C8' || nd.id === 1 || nd.id === 5 || nd.id === 10 || nd.id === 15 || nd.id === 20)) && (
                  <text
                    x={cx}
                    y={cy - 11}
                    textAnchor="middle"
                    fill="#F2ECE1"
                    fontSize="8.5"
                    fontFamily="ui-monospace, monospace"
                  >
                    {nd.vIntI2.toFixed(2)}V
                  </text>
                )
              ) : (
                <>
                  <text
                    x={cx}
                    y={cy + 3}
                    textAnchor="middle"
                    fill={nd.isBoundary && nd.vExactLU > 0 ? '#0A101D' : '#F2ECE1'}
                    fontSize="9"
                    fontWeight="600"
                    fontFamily="ui-monospace, monospace"
                  >
                    {nd.vIntI2.toFixed(2)}V
                  </text>
                  <text
                    x={cx}
                    y={cy - 21}
                    textAnchor="middle"
                    fill="#9BA8BF"
                    fontSize="9.5"
                    fontFamily="ui-monospace, monospace"
                  >
                    {nd.label}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

/* =========================================================================
 * MONITOR SVG DE SINCRONÍA COPRIMA 20/21 (VENTANA 420) — SUB-MÓDULO 5B
 * ========================================================================= */

const CoprimePhase420Svg: React.FC<{
  clock20: number;
  clock21: number;
  tickCount: number;
  window420Count: number;
  closedNow: boolean;
}> = ({ clock20, clock21, tickCount, window420Count, closedNow }) => {
  const cx = 130;
  const cy = 112;
  const r20 = 76;
  const r21 = 50;

  const angle20 = (clock20 / 20) * Math.PI * 2 - Math.PI / 2;
  const angle21 = (clock21 / 21) * Math.PI * 2 - Math.PI / 2;
  const x20 = cx + Math.cos(angle20) * r20;
  const y20 = cy + Math.sin(angle20) * r20;
  const x21 = cx + Math.cos(angle21) * r21;
  const y21 = cy + Math.sin(angle21) * r21;

  return (
    <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 flex flex-col sm:flex-row items-center gap-4">
      <svg
        viewBox="0 0 260 224"
        className="w-[230px] h-auto shrink-0"
        role="img"
        aria-label="Relojes coprimos mod 20 y mod 21 con cierre en 420 ticks"
      >
        {/* Marca de fase 0 superior */}
        <line x1={cx} y1={cy - r20 - 14} x2={cx} y2={cy - r21 + 8} stroke="#DFAA5B" strokeWidth={1.2} strokeDasharray="3 3" />
        <text x={cx} y={14} textAnchor="middle" fill="#DFAA5B" fontSize="9.5" fontFamily="ui-monospace, monospace">
          Fase 0 (cierre 420)
        </text>

        {/* Anillo mod 20 (60/3) */}
        <circle cx={cx} cy={cy} r={r20} fill="none" stroke="#21304D" strokeWidth={2} />
        {Array.from({ length: 20 }, (_, i) => {
          const a = (i / 20) * Math.PI * 2 - Math.PI / 2;
          return (
            <circle
              key={`t20-${i}`}
              cx={cx + Math.cos(a) * r20}
              cy={cy + Math.sin(a) * r20}
              r={i === 0 ? 3 : 1.6}
              fill={i === clock20 ? '#7CC4E8' : i === 0 ? '#DFAA5B' : '#384D73'}
            />
          );
        })}

        {/* Anillo mod 21 (63/3) */}
        <circle cx={cx} cy={cy} r={r21} fill="none" stroke="#21304D" strokeWidth={2} />
        {Array.from({ length: 21 }, (_, i) => {
          const a = (i / 21) * Math.PI * 2 - Math.PI / 2;
          return (
            <circle
              key={`t21-${i}`}
              cx={cx + Math.cos(a) * r21}
              cy={cy + Math.sin(a) * r21}
              r={i === 0 ? 3 : 1.5}
              fill={i === clock21 ? '#52D19C' : i === 0 ? '#DFAA5B' : '#384D73'}
            />
          );
        })}

        {/* Agujas activas */}
        <line x1={cx} y1={cy} x2={x20} y2={y20} stroke="#7CC4E8" strokeWidth={2} />
        <circle cx={x20} cy={y20} r={5} fill="#7CC4E8" />

        <line x1={cx} y1={cy} x2={x21} y2={y21} stroke="#52D19C" strokeWidth={2} />
        <circle cx={x21} cy={y21} r={4.5} fill="#52D19C" />

        <circle cx={cx} cy={cy} r={18} fill="#0E1626" stroke={closedNow ? '#52D19C' : '#384D73'} strokeWidth={1.5} />
        <text x={cx} y={cy + 3.5} textAnchor="middle" fill={closedNow ? '#52D19C' : '#F2ECE1'} fontSize="10" fontWeight="600" fontFamily="ui-monospace, monospace">
          {tickCount % LUCT_POS_LCM_WINDOW}
        </text>
      </svg>

      <div className="space-y-2.5 text-xs font-mono flex-1 min-w-0">
        <div className="text-[#DFAA5B]">Teorema A.1 / Corolario A.2 · Sincronía Coprima</div>
        <div className="text-[#CBD5E1] leading-relaxed">
          T_ciclo / V_toro = 60 / 63 = 20 / 21 = 1 − 1/21. Como mcd(20, 21) = 1, ambos relojes coinciden en (0, 0) cada mcm(20, 21) = 420 ticks.
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1 tabular-nums">
          <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
            <div className="text-[11px] text-[#9BA8BF]">Reloj 20 (60/3)</div>
            <div className="text-lg font-semibold text-[#7CC4E8]">{clock20} / 20</div>
          </div>
          <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
            <div className="text-[11px] text-[#9BA8BF]">Reloj 21 (63/3)</div>
            <div className="text-lg font-semibold text-[#52D19C]">{clock21} / 21</div>
          </div>
          <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
            <div className="text-[11px] text-[#9BA8BF]">Tick actual</div>
            <div className="text-base font-semibold text-[#F2ECE1]">{tickCount}</div>
          </div>
          <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
            <div className="text-[11px] text-[#9BA8BF]">Ventanas 420 cerradas</div>
            <div className="text-base font-semibold text-[#DFAA5B]">{window420Count}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * GRÁFICA SVG DE CONTRASTE EXTERNO: L-C CONTINUO VS. TANQUE DISCRETO 5B
 * ========================================================================= */

const ExternalLcContrastChartSvg: React.FC<{
  contrast: Sub5BExternalLcContrastResult;
  zoomMode: 'zoom60' | 'full420';
}> = ({ contrast, zoomMode }) => {
  const [hoverTick, setHoverTick] = useState<number | null>(null);

  const visibleSamples = useMemo(
    () => (zoomMode === 'zoom60' ? contrast.samples.slice(0, 61) : contrast.samples),
    [contrast.samples, zoomMode]
  );

  const maxTick = zoomMode === 'zoom60' ? 60 : 420;
  const width = 820;
  const height = 290;
  const padL = 52;
  const padR = 20;
  const padT = 20;
  const mainBottom = 206;
  const subTop = 228;
  const subBottom = 262;
  const plotW = width - padL - padR;
  const mainH = mainBottom - padT;

  // Rango vertical fijo con holgura sobre la amplitud [-10, +1]
  const yMin = -10.5;
  const yMax = 1.0;

  const toX = (tick: number) => padL + (tick / maxTick) * plotW;
  const toY = (val: number) =>
    padT + ((yMax - val) / (yMax - yMin)) * mainH;

  // Ruta escalonada (step-after) para la serie discreta 5B y curva suave para el L-C continuo
  const discreteStepPath = useMemo(() => {
    if (visibleSamples.length === 0) return '';
    const parts: string[] = [];
    for (let i = 0; i < visibleSamples.length; i++) {
      const s = visibleSamples[i];
      const x = toX(s.tick);
      const y = toY(s.deltaHemi5B);
      if (i === 0) {
        parts.push(`M ${x.toFixed(1)} ${y.toFixed(1)}`);
      } else {
        const prevY = toY(visibleSamples[i - 1].deltaHemi5B);
        parts.push(`L ${x.toFixed(1)} ${prevY.toFixed(1)} L ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
    }
    return parts.join(' ');
  }, [visibleSamples, maxTick]);

  const continuousPath = useMemo(() => {
    // Muestrear la cosenoide analítica con alta densidad (4x por tick en zoom60, 1x en full420)
    const steps = zoomMode === 'zoom60' ? 240 : 420;
    const parts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * maxTick;
      const val =
        contrast.qMean +
        contrast.amplitudeA0 * Math.cos((2 * Math.PI * t) / contrast.periodTicks + contrast.phaseRad);
      const x = toX(t);
      const y = toY(val);
      parts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return parts.join(' ');
  }, [contrast, zoomMode, maxTick]);

  const f6Path = useMemo(() => {
    const parts: string[] = [];
    for (let i = 0; i < visibleSamples.length; i++) {
      const s = visibleSamples[i];
      const x = toX(s.tick);
      const y = s.f6Transit > 0 ? subTop + 4 : subBottom - 2;
      if (i === 0) {
        parts.push(`M ${x.toFixed(1)} ${y.toFixed(1)}`);
      } else {
        const prevY = visibleSamples[i - 1].f6Transit > 0 ? subTop + 4 : subBottom - 2;
        parts.push(`L ${x.toFixed(1)} ${prevY.toFixed(1)} L ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
    }
    return parts.join(' ');
  }, [visibleSamples, maxTick]);

  const activeHoverSample =
    hoverTick !== null && hoverTick >= 0 && hoverTick < contrast.samples.length
      ? contrast.samples[hoverTick]
      : null;

  const yTicks = [0, -2, -4, -6, -8, -10];
  const xTicks =
    zoomMode === 'zoom60'
      ? [0, 10, 20, 30, 40, 50, 60]
      : [0, 60, 120, 180, 210, 240, 300, 360, 420];

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    if (relX < padL || relX > width - padR) {
      setHoverTick(null);
      return;
    }
    const rawTick = Math.round(((relX - padL) / plotW) * maxTick);
    setHoverTick(Math.max(0, Math.min(maxTick, rawTick)));
  };

  return (
    <div className="bg-[#0A101D] border border-[#21304D] rounded p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#9BA8BF] pb-2 border-b border-[#1A2740]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#7CC4E8]">
            <span className="inline-block w-3 h-0.5 bg-[#7CC4E8]" />
            <span>Discreto 5B: ΔQ_hemi = Q(F1–F5) − Q(F8–F12)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#52D19C]">
            <span className="inline-block w-3 h-0.5 border-t border-dashed border-[#52D19C]" />
            <span>L-C continuo: Q_medio + A₀·cos(ωt + φ)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#DFAA5B]">
            <span className="inline-block w-3 h-0.5 bg-[#DFAA5B]" />
            <span>F6 tránsito / F7 guarda = 0</span>
          </span>
        </div>
        {activeHoverSample ? (
          <div className="text-[#F2ECE1] tabular-nums">
            t={activeHoverSample.tick} · 5B={activeHoverSample.deltaHemi5B} u · Cont={activeHoverSample.qContIdeal.toFixed(2)} u · res={activeHoverSample.residual.toFixed(2)} · F6={activeHoverSample.f6Transit} · F7={activeHoverSample.f7GuardBytes}
          </div>
        ) : (
          <div className="text-[#9BA8BF]">
            Pasa el cursor sobre la gráfica para inspeccionar cada tick
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[560px] cursor-crosshair select-none"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverTick(null)}
          role="img"
          aria-label="Contraste entre oscilación discreta 5B y oscilador L-C continuo sin pérdidas"
        >
          {/* Rejilla horizontal principal */}
          {yTicks.map((val) => {
            const y = toY(val);
            return (
              <g key={`y-${val}`}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#1A2740"
                  strokeWidth={1}
                />
                <text
                  x={padL - 8}
                  y={y + 3}
                  textAnchor="end"
                  fill="#9BA8BF"
                  fontSize="9.5"
                  fontFamily="ui-monospace, monospace"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Línea de media Q_medio */}
          <line
            x1={padL}
            y1={toY(contrast.qMean)}
            x2={width - padR}
            y2={toY(contrast.qMean)}
            stroke="#384D73"
            strokeWidth={1}
            strokeDasharray="2 4"
          />

          {/* Rejilla vertical y marcas de ticks */}
          {xTicks.map((tk) => {
            const x = toX(tk);
            return (
              <g key={`x-${tk}`}>
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={mainBottom}
                  stroke={tk === 420 ? '#DFAA5B' : '#1A2740'}
                  strokeWidth={tk === 420 ? 1.2 : 1}
                  strokeDasharray={tk === 420 ? '3 3' : undefined}
                />
                <text
                  x={x}
                  y={height - 6}
                  textAnchor="middle"
                  fill={tk === 420 ? '#DFAA5B' : '#9BA8BF'}
                  fontSize="9.5"
                  fontFamily="ui-monospace, monospace"
                >
                  t={tk}
                </text>
              </g>
            );
          })}

          {/* Curva analítica continua (L-C ideal) */}
          <path
            d={continuousPath}
            fill="none"
            stroke={contrast.isCn6Incommensurate ? '#F27474' : '#52D19C'}
            strokeWidth={1.8}
            strokeDasharray="5 3"
          />

          {/* Curva discreta 5B (escalones SWAP) */}
          <path
            d={discreteStepPath}
            fill="none"
            stroke="#7CC4E8"
            strokeWidth={zoomMode === 'zoom60' ? 2.0 : 1.3}
          />

          {/* Pista inferior: F6 tránsito (respiro 55) y F7 guarda 0x00 */}
          <line x1={padL} y1={subTop} x2={width - padR} y2={subTop} stroke="#21304D" strokeWidth={1} />
          <line x1={padL} y1={subBottom} x2={width - padR} y2={subBottom} stroke="#21304D" strokeWidth={1} />
          <text x={padL - 8} y={subTop + 10} textAnchor="end" fill="#DFAA5B" fontSize="8.5" fontFamily="ui-monospace, monospace">
            F6
          </text>
          <text x={padL - 8} y={subBottom - 1} textAnchor="end" fill="#52D19C" fontSize="8.5" fontFamily="ui-monospace, monospace">
            F7=0
          </text>
          <path d={f6Path} fill="none" stroke="#DFAA5B" strokeWidth={1.4} />
          <line x1={padL} y1={subBottom - 1} x2={width - padR} y2={subBottom - 1} stroke="#52D19C" strokeWidth={1.4} />

          {/* Crosshair interactivo */}
          {activeHoverSample && (
            <g>
              <line
                x1={toX(activeHoverSample.tick)}
                y1={padT}
                x2={toX(activeHoverSample.tick)}
                y2={subBottom}
                stroke="#F2ECE1"
                strokeOpacity={0.45}
                strokeWidth={1}
              />
              <circle
                cx={toX(activeHoverSample.tick)}
                cy={toY(activeHoverSample.deltaHemi5B)}
                r={3.5}
                fill="#7CC4E8"
                stroke="#0A101D"
                strokeWidth={1.2}
              />
              <circle
                cx={toX(activeHoverSample.tick)}
                cy={toY(activeHoverSample.qContIdeal)}
                r={3.5}
                fill={contrast.isCn6Incommensurate ? '#F27474' : '#52D19C'}
                stroke="#0A101D"
                strokeWidth={1.2}
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};

/* =========================================================================
 * COMPONENTE PRINCIPAL LAB-05
 * ========================================================================= */

export const KirchhoffLcLabSection: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Lab05Tab>('sub5a');

  /* ---- Estado Sub-módulo 5A: Redes DC Kirchhoff/Ohm ---- */
  const [selectedCaseId, setSelectedCaseId] = useState<CircuitCaseId>('C5');
  const [sabotage5A, setSabotage5A] = useState<CircuitSabotageOptions>({
    breakSwapNC1: false,
    singularityNC2: 'none',
    perturbR2Plus5NC3: false,
    removeLazyMarginNC4: false,
    freezeC9Test: false,
    corruptCell0Test: false,
  });

  const activeSim5A = useMemo(
    () => evaluateCircuitCase5A(selectedCaseId, sabotage5A),
    [selectedCaseId, sabotage5A]
  );

  const allCleanCases5A = useMemo(() => runAllCircuitCases5A(), []);

  /* ---- Estado Sub-módulo 5A: Cámara CO2 Van der Waals NIST ---- */
  const [co2N, setCo2N] = useState<number>(CO2_NIST.CANONICAL_N_MOL);
  const [co2VLiters, setCo2VLiters] = useState<number>(1.0);
  const [co2TempK, setCo2TempK] = useState<number>(CO2_NIST.CANONICAL_T_K);

  const co2Result = useMemo(
    () =>
      evaluateCo2VanDerWaalsO1({
        nMol: co2N,
        volumeM3: co2VLiters / 1000,
        tempK: co2TempK,
      }),
    [co2N, co2VLiters, co2TempK]
  );

  /* ---- Estado Sub-módulo 5B: Oscilador Tanque L-C y Fase 420 ---- */
  const [scaleMode5B, setScaleMode5B] = useState<PositionalScaleMode>('1A');
  const [containerIdx5B, setContainerIdx5B] = useState<number>(0);
  const [state5B, setState5B] = useState<Positional108bState>(() => createSub5BState('1A'));
  const [version5B, setVersion5B] = useState<number>(0);

  const snap5B = useMemo(() => {
    void version5B;
    return extractSub5BSnapshot(state5B, containerIdx5B);
  }, [state5B, containerIdx5B, version5B]);

  const verify1A420 = useMemo(() => runSub5BWindowVerification('1A', 420), []);
  const verify1B4200 = useMemo(() => runSub5BWindowVerification('1B', 4200), []);
  const cn5BReport = useMemo(() => runPositionalNegativeControls(), []);

  /* ---- Estado Contraste Externo 5B (L-C Continuo vs Discreto 5B, 420 ticks) ---- */
  const [contrastPreset, setContrastPreset] =
    useState<Sub5BContrastPeriodPreset>('fundamental');
  const [contrastZoom, setContrastZoom] = useState<'zoom60' | 'full420'>('zoom60');
  const externalContrast = useMemo(
    () => evaluateSub5BExternalLcContrast(contrastPreset),
    [contrastPreset]
  );

  /* ---- Suite de auditoría LAB-05 (6 pruebas: 3 Nivel 2 + 3 Nivel 3) ---- */
  const lab05Audits = useMemo(() => runLab05AuditSuite(), []);
  const lab05AuditsPassed = lab05Audits.filter((a) => a.pass).length;

  const [showC99Code, setShowC99Code] = useState<boolean>(true);

  /* ---- Acciones Sub-módulo 5A ---- */
  const resetSabotage5A = () => {
    setSabotage5A({
      breakSwapNC1: false,
      singularityNC2: 'none',
      perturbR2Plus5NC3: false,
      removeLazyMarginNC4: false,
      freezeC9Test: false,
      corruptCell0Test: false,
    });
  };

  const hasActiveSabotage5A =
    Boolean(sabotage5A.breakSwapNC1) ||
    sabotage5A.singularityNC2 !== 'none' ||
    Boolean(sabotage5A.perturbR2Plus5NC3) ||
    Boolean(sabotage5A.removeLazyMarginNC4);

  /* ---- Acciones Sub-módulo 5B ---- */
  const handleSwitchScale5B = (nextScale: PositionalScaleMode) => {
    setScaleMode5B(nextScale);
    setContainerIdx5B(0);
    setState5B(createSub5BState(nextScale));
    setVersion5B((v) => v + 1);
  };

  const handleStep5B = (ticks: number) => {
    stepPositional108b(state5B, ticks, { keepTrace: false });
    setVersion5B((v) => v + 1);
  };

  const handleJumpToTick5B = (targetTick: 419 | 420 | 4200) => {
    const fresh = createSub5BState(scaleMode5B);
    stepPositional108b(fresh, targetTick, { keepTrace: false });
    setState5B(fresh);
    setVersion5B((v) => v + 1);
  };

  const handleReset5B = () => {
    setState5B(createSub5BState(scaleMode5B));
    setVersion5B((v) => v + 1);
  };

  /* ---- Exportar CSV unificado (lab05_kirchhoff_tanque_lc.csv) ---- */
  const handleExportCsv = () => {
    const csv = buildLab05UnifiedCsv(
      allCleanCases5A,
      co2Result,
      verify1A420,
      verify1B4200,
      cn5BReport
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lab05_kirchhoff_tanque_lc.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 text-[#F2ECE1]">
      {/* CABECERA DUAL Y SELECTOR DE SUB-MÓDULOS CON SEPARACIÓN EPISTÉMICA */}
      <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-[#9BA8BF] pb-3 border-b border-[#21304D]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#DFAA5B]">LAB-05</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#52D19C]">Sub-módulo 5A: Nivel 2 (● Aprobada)</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#DFAA5B]">Sub-módulo 5B: Nivel 3 (▲ En prueba)</span>
          </div>
          <div className="tabular-nums">
            <span className={lab05AuditsPassed === lab05Audits.length ? 'text-[#52D19C]' : 'text-[#F27474]'}>
              Auditoría LAB-05: {lab05AuditsPassed}/{lab05Audits.length}
            </span>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-3xl">
            <h2 className="text-xl sm:text-2xl font-semibold text-[#F2ECE1] [text-wrap:balance]">
              Conservación Estricta (Δ = 0): Circuitos DC / CO₂ y Oscilador Tanque L-C
            </h2>
            <p className="mt-1.5 text-sm text-[#9BA8BF] leading-relaxed">
              Dos niveles de evidencia con auditoría independiente: 5A verifica Kirchhoff/Ohm en enteros Q20/Q16 y Van der Waals de CO₂ frente a soluciones analíticas cerradas (Nivel 2), mientras 5B aísla el oscilador Tanque L-C de 108 B y la sincronía 420 como hipótesis abierta (Nivel 3).
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#F2ECE1] cursor-pointer whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            <Download className="w-3.5 h-3.5 text-[#7CC4E8]" />
            <span>Exportar CSV LAB-05</span>
          </button>
        </div>

        {/* Selector de Sub-módulo */}
        <div
          className="inline-flex flex-wrap bg-[#0A101D] border border-[#384D73] rounded p-1 gap-1"
          role="tablist"
          aria-label="Sub-módulos de LAB-05"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sub5a'}
            onClick={() => setActiveTab('sub5a')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'sub5a'
                ? 'bg-[#52D19C] text-[#0A101D] font-semibold'
                : 'text-[#CBD5E1] hover:bg-[#17243C]'
            }`}
          >
            5A · Kirchhoff DC y CO₂ (Nivel 2 · ● Aprobada)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sub5b'}
            onClick={() => setActiveTab('sub5b')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'sub5b'
                ? 'bg-[#DFAA5B] text-[#0A101D] font-semibold'
                : 'text-[#CBD5E1] hover:bg-[#17243C]'
            }`}
          >
            5B · Tanque L-C y Fase 420 (Nivel 3 · ▲ En prueba)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bridge'}
            onClick={() => setActiveTab('bridge')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'bridge'
                ? 'bg-[#7CC4E8] text-[#0A101D] font-semibold'
                : 'text-[#CBD5E1] hover:bg-[#17243C]'
            }`}
          >
            Ficha de Puente y Contrato C99
          </button>
        </div>
      </section>

      {/* ===================================================================
       * SUB-MÓDULO 5A — NIVEL 2 (VERIFICACIÓN NUMÉRICA CERRADA)
       * =================================================================== */}
      {activeTab === 'sub5a' && (
        <div className="space-y-6">
          {/* Delimitación epistémica Nivel 2 */}
          <div className="bg-[#0E1626] border border-[#52D19C]/40 rounded-md p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-1 max-w-4xl">
              <div className="font-mono font-semibold text-[#52D19C]">
                ● Nivel 2 · Verificación Numérica Cerrada (Ficha de Puente 05)
              </div>
              <p className="text-[#CBD5E1] leading-relaxed">
                Alcance honesto: no reclama nueva física ni ventaja de memoria (emplea {LAB05_I3_ACTIVE_BYTES} de {LAB05_I3_CONTAINER_BYTES} B por nodo = 46,3 %). KVL se cumple por construcción, O(1) aplica solo por actualización de célula (grado &lt;= 4; convergencia global O(n²)), y tanto C9 como Celda 0 permanecen inertes en la física.
              </p>
            </div>
            <div className="font-mono text-[#9BA8BF] tabular-nums shrink-0">
              I0 LU · I1 double · I2 {LAB05_I2_NODE_BYTES} B · I3 {LAB05_I3_CONTAINER_BYTES} B
            </div>
          </div>

          {/* Selector de Casos Analíticos C1–C8 */}
          <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[#F2ECE1]">
                  01. Redes Resistivas DC de Kirchhoff y Ohm (SWAP Q20 / Q16)
                </h3>
                <p className="text-xs text-[#9BA8BF] mt-0.5">
                  {activeSim5A.topology.description} · Referencia esperada: {activeSim5A.topology.expectedSummary}
                </p>
              </div>
              {hasActiveSabotage5A && (
                <button
                  type="button"
                  onClick={resetSabotage5A}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded border border-[#F27474]/60 hover:bg-[#2D1418] text-xs font-mono text-[#F27474] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Desactivar sabotajes</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CIRCUIT_CASES.map((c) => {
                const active = selectedCaseId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCaseId(c.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded text-xs font-mono transition-colors cursor-pointer whitespace-nowrap border ${
                      active
                        ? 'bg-[#17243C] border-[#52D19C] text-[#F2ECE1] font-semibold'
                        : 'bg-[#0A101D] border-[#21304D] text-[#CBD5E1] hover:border-[#384D73]'
                    }`}
                  >
                    {c.shortTitle}
                  </button>
                );
              })}
            </div>

            {/* KPIs principales del caso activo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums">
              <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] text-[#9BA8BF]">Resistencia R_eq (I2 vs I0)</div>
                <div className="mt-1 text-xl font-semibold text-[#F2ECE1]">
                  {Number.isFinite(activeSim5A.reqIntI2KOhm)
                    ? `${activeSim5A.reqIntI2KOhm.toFixed(4)} kΩ`
                    : 'RECHAZO'}
                </div>
                <div className="mt-1 text-[11px] text-[#7CC4E8]">
                  Ref LU: {activeSim5A.reqExactKOhm.toFixed(4)} kΩ (err {activeSim5A.reqErrPct.toFixed(3)} %)
                </div>
              </div>

              <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] text-[#9BA8BF]">Conservación entera Q_tot (A4)</div>
                <div
                  className={`mt-1 text-xl font-semibold ${
                    activeSim5A.qTotConservedAllTicks ? 'text-[#52D19C]' : 'text-[#F27474]'
                  }`}
                >
                  {activeSim5A.rejected
                    ? 'RECHAZO'
                    : activeSim5A.qTotConservedAllTicks
                    ? 'Δ = 0 exacto'
                    : `|ΔQ| = ${activeSim5A.maxAbsDeltaQ.toString()}`}
                </div>
                <div className="mt-1 text-[11px] text-[#9BA8BF]">
                  Q_0 = {activeSim5A.qTotInitial.toString()} · Q_f = {activeSim5A.qTotFinal.toString()}
                </div>
              </div>

              <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] text-[#9BA8BF]">Convergencia (A6)</div>
                <div
                  className={`mt-1 text-xl font-semibold ${
                    activeSim5A.converged ? 'text-[#52D19C]' : 'text-[#F27474]'
                  }`}
                >
                  {activeSim5A.ticksRun} ticks
                </div>
                <div className="mt-1 text-[11px] text-[#9BA8BF]">
                  {activeSim5A.converged ? '● Estacionario (<= 100 000)' : '✖ Sin convergencia'}
                </div>
              </div>

              <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] text-[#9BA8BF]">Paridad I2 (40 B) === I3 (108 B)</div>
                <div
                  className={`mt-1 text-xl font-semibold ${
                    activeSim5A.hashReproducible && !activeSim5A.rejected
                      ? 'text-[#52D19C]'
                      : 'text-[#F27474]'
                  }`}
                >
                  {activeSim5A.rejected
                    ? 'N/A'
                    : activeSim5A.i2EqualsI3BitExact
                    ? 'memcmp = 0'
                    : 'DIVERGE'}
                </div>
                <div className="mt-1 text-[11px] text-[#9BA8BF]">
                  Hash {activeSim5A.stateHashHex} · C9={activeSim5A.c9CounterFinal} · Cel0≠0: {activeSim5A.cell0NonZeroBytesInI3} B
                </div>
              </div>
            </div>

            {/* Consola asimétrica: Controles Negativos + Diagrama y Tablas */}
            <div className="grid grid-cols-1 xl:grid-cols-[310px_minmax(0,1fr)] gap-5 items-start">
              {/* Columna izquierda: Sabotajes NC1–NC4 y Aislamiento T-C9 / T-Cel0 */}
              <div className="bg-[#0E1626] border border-[#21304D] rounded p-4 space-y-3">
                <div className="text-xs font-mono font-semibold text-[#DFAA5B]">
                  Controles Negativos y Aislamiento (5A)
                </div>
                <p className="text-xs text-[#9BA8BF] leading-relaxed">
                  Activa un sabotaje controlado para comprobar en vivo que los criterios A1–A7 detectan la violación o que C9 y Celda 0 son inertes.
                </p>

                <div className="space-y-2 text-xs font-mono">
                  <label className="flex items-start gap-2.5 p-2 rounded bg-[#0A101D] border border-[#21304D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(sabotage5A.breakSwapNC1)}
                      onChange={(e) =>
                        setSabotage5A((s) => ({ ...s, breakSwapNC1: e.target.checked }))
                      }
                      className="mt-0.5 accent-[#F27474]"
                    />
                    <span>
                      <strong className="text-[#F27474]">NC1 · Rotura SWAP</strong>
                      <span className="block text-[11px] text-[#9BA8BF] font-sans">
                        Omite restar f al emisor en rama 0 → Q_tot deriva y A4 falla.
                      </span>
                    </span>
                  </label>

                  <div className="p-2 rounded bg-[#0A101D] border border-[#21304D] space-y-1.5">
                    <div className="font-semibold text-[#F27474]">NC2 · Singularidad de R</div>
                    <select
                      value={sabotage5A.singularityNC2 ?? 'none'}
                      onChange={(e) =>
                        setSabotage5A((s) => ({
                          ...s,
                          singularityNC2: e.target.value as 'none' | 'short_zero' | 'open_inf',
                        }))
                      }
                      aria-label="Seleccionar singularidad NC2"
                      className="w-full min-h-[34px] px-2 rounded bg-[#0E1626] border border-[#384D73] text-xs text-[#F2ECE1]"
                    >
                      <option value="none">Nominal (sin singularidad)</option>
                      <option value="short_zero">Cortocircuito R = 0 (g &gt; 65535)</option>
                      <option value="open_inf">Circuito abierto R = ∞ (g = 0)</option>
                    </select>
                  </div>

                  <label className="flex items-start gap-2.5 p-2 rounded bg-[#0A101D] border border-[#21304D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(sabotage5A.perturbR2Plus5NC3)}
                      onChange={(e) =>
                        setSabotage5A((s) => ({ ...s, perturbR2Plus5NC3: e.target.checked }))
                      }
                      className="mt-0.5 accent-[#F27474]"
                    />
                    <span>
                      <strong className="text-[#F27474]">NC3 · Perturbación +5 % en R2</strong>
                      <span className="block text-[11px] text-[#9BA8BF] font-sans">
                        Altera R2 frente al nominal LU (en C1: ΔV_medio = +1,20 %, ΔI = −3,61 %, ΔR_eq = +3,75 %; rompe cota 1 %).
                      </span>
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 p-2 rounded bg-[#0A101D] border border-[#21304D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(sabotage5A.removeLazyMarginNC4)}
                      onChange={(e) =>
                        setSabotage5A((s) => ({ ...s, removeLazyMarginNC4: e.target.checked }))
                      }
                      className="mt-0.5 accent-[#F27474]"
                    />
                    <span>
                      <strong className="text-[#F27474]">NC4 · Sin holgura perezosa</strong>
                      <span className="block text-[11px] text-[#9BA8BF] font-sans">
                        Duplica g (∑g = 65536 = 1,0); exhibe oscilación y falla A6 (pruebe C4, C5, C6 o C7).
                      </span>
                    </span>
                  </label>

                  <div className="pt-2 border-t border-[#21304D] space-y-2">
                    <div className="text-[11px] text-[#7CC4E8]">Pruebas de aislamiento (debe conservar hash idéntico)</div>
                    <label className="flex items-start gap-2.5 p-2 rounded bg-[#0A101D] border border-[#21304D] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(sabotage5A.freezeC9Test)}
                        onChange={(e) =>
                          setSabotage5A((s) => ({ ...s, freezeC9Test: e.target.checked }))
                        }
                        className="mt-0.5 accent-[#7CC4E8]"
                      />
                      <span>
                        <strong className="text-[#7CC4E8]">T-C9 · Congelar C9 (mod 7)</strong>
                        <span className="block text-[11px] text-[#9BA8BF] font-sans">
                          Estado final en I3 permanece bit a bit idéntico a I2.
                        </span>
                      </span>
                    </label>

                    <label className="flex items-start gap-2.5 p-2 rounded bg-[#0A101D] border border-[#21304D] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(sabotage5A.corruptCell0Test)}
                        onChange={(e) =>
                          setSabotage5A((s) => ({ ...s, corruptCell0Test: e.target.checked }))
                        }
                        className="mt-0.5 accent-[#7CC4E8]"
                      />
                      <span>
                        <strong className="text-[#7CC4E8]">T-Cel0 · Escribir en Celda 0</strong>
                        <span className="block text-[11px] text-[#9BA8BF] font-sans">
                          Inyecta bytes no nulos en offsets 54..71 de I3; la física DC no cambia.
                        </span>
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Columna derecha: Diagrama + A1–A7 + Comparativa I0..I3 */}
              <div className="space-y-4 min-w-0">
                <CircuitTopologySvg sim={activeSim5A} />

                {/* Tabla Criterios A1–A7 */}
                <div className="overflow-x-auto border border-[#21304D] rounded bg-[#0A101D]">
                  <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                    <thead>
                      <tr className="bg-[#0E1626] text-[#9BA8BF] border-b border-[#21304D]">
                        <th className="py-2 px-3">Criterio</th>
                        <th className="py-2 px-3">Medición en {activeSim5A.caseId}</th>
                        <th className="py-2 px-3">Umbral a priori</th>
                        <th className="py-2 px-3 text-right">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeSim5A.criteria.map((cr) => (
                        <tr key={cr.code} className="border-b last:border-b-0 border-[#1A2740]">
                          <td className="py-2 px-3 text-[#F2ECE1]">
                            <span className="text-[#7CC4E8] mr-2">{cr.code}</span>
                            {cr.label}
                          </td>
                          <td className="py-2 px-3 text-[#CBD5E1]">{cr.measured}</td>
                          <td className="py-2 px-3 text-[#9BA8BF]">{cr.threshold}</td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            {cr.pass ? (
                              <span className="text-[#52D19C]">● Pasa</span>
                            ) : (
                              <span className="text-[#F27474]">✖ Falla</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Comparativa Justa I0 / I1 / I2 / I3 */}
                {!activeSim5A.rejected && (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs font-mono tabular-nums">
                    <div className="bg-[#0A101D] border border-[#21304D] rounded p-3">
                      <div className="text-[#9BA8BF]">I0 · Analítico LU (double)</div>
                      <div className="mt-1 text-sm font-semibold text-[#F2ECE1]">
                        R_eq = {activeSim5A.reqExactKOhm.toFixed(4)} kΩ
                      </div>
                      <div className="text-[11px] text-[#9BA8BF]">
                        I_tot = {activeSim5A.iTotalExactMa.toFixed(4)} mA
                      </div>
                    </div>
                    <div className="bg-[#0A101D] border border-[#21304D] rounded p-3">
                      <div className="text-[#9BA8BF]">I1 · Explícito (double)</div>
                      <div className="mt-1 text-sm font-semibold text-[#7CC4E8]">
                        R_eq = {activeSim5A.reqExplicitI1KOhm.toFixed(4)} kΩ
                      </div>
                      <div className="text-[11px] text-[#9BA8BF]">
                        {activeSim5A.ticksRun} ticks · coma flotante
                      </div>
                    </div>
                    <div className="bg-[#0A101D] border border-[#21304D] rounded p-3">
                      <div className="text-[#9BA8BF]">I2 · Entero struct (40 B)</div>
                      <div className="mt-1 text-sm font-semibold text-[#52D19C]">
                        R_eq = {activeSim5A.reqIntI2KOhm.toFixed(4)} kΩ
                      </div>
                      <div className="text-[11px] text-[#9BA8BF]">
                        {activeSim5A.i2TotalBytes} B totales ({LAB05_I2_NODE_BYTES} B/nodo)
                      </div>
                    </div>
                    <div className="bg-[#0A101D] border border-[#21304D] rounded p-3">
                      <div className="text-[#9BA8BF]">I3 · Contenedor (108 B)</div>
                      <div className="mt-1 text-sm font-semibold text-[#52D19C]">
                        R_eq = {activeSim5A.reqIntI3KOhm.toFixed(4)} kΩ
                      </div>
                      <div className="text-[11px] text-[#9BA8BF]">
                        {activeSim5A.i3TotalBytes} B ({activeSim5A.i3ActiveUtilizationPct.toFixed(1)} % útil)
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Batería completa C1–C8 (clic para seleccionar caso) */}
            <div className="space-y-2 pt-2">
              <div className="text-xs font-mono text-[#7CC4E8]">
                Batería completa C1–C8 en ejecución nominal (clic en una fila para inspeccionar)
              </div>
              <div className="overflow-x-auto border border-[#21304D] rounded bg-[#0A101D]">
                <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="bg-[#0E1626] text-[#9BA8BF] border-b border-[#21304D]">
                      <th className="py-2 px-3">Caso</th>
                      <th className="py-2 px-3">Lectura estacionaria (I2/I3)</th>
                      <th className="py-2 px-3 text-right">Ticks</th>
                      <th className="py-2 px-3 text-right">Err V máx</th>
                      <th className="py-2 px-3 text-right">Err R_eq</th>
                      <th className="py-2 px-3 text-right">máx |ΔQ|</th>
                      <th className="py-2 px-3 text-right">A1–A7</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allCleanCases5A.map((row) => (
                      <tr
                        key={row.caseId}
                        onClick={() => {
                          setSelectedCaseId(row.caseId);
                          resetSabotage5A();
                        }}
                        className={`border-b last:border-b-0 border-[#1A2740] cursor-pointer transition-colors ${
                          selectedCaseId === row.caseId && !hasActiveSabotage5A
                            ? 'bg-[#17243C]'
                            : 'hover:bg-[#111B2E]'
                        }`}
                      >
                        <td className="py-2 px-3 text-[#7CC4E8] font-semibold whitespace-nowrap">
                          {row.caseId}
                        </td>
                        <td className="py-2 px-3 text-[#CBD5E1]">{row.probeSummary}</td>
                        <td className="py-2 px-3 text-right text-[#CBD5E1]">{row.ticksRun}</td>
                        <td className="py-2 px-3 text-right text-[#CBD5E1]">
                          {row.maxNodeVoltageErrPct.toFixed(4)} %
                        </td>
                        <td className="py-2 px-3 text-right text-[#CBD5E1]">
                          {row.reqErrPct.toFixed(4)} %
                        </td>
                        <td className="py-2 px-3 text-right text-[#52D19C]">
                          {row.maxAbsDeltaQ.toString()}
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          {row.allCriteriaPass ? (
                            <span className="text-[#52D19C]">● Aprobada</span>
                          ) : (
                            <span className="text-[#F27474]">✖ Falla</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* SECCIÓN 5A-2: ISOMORFISMO TERMODINÁMICO CO2 (VAN DER WAALS O(1)) */}
          <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#21304D]">
              <div>
                <h3 className="text-base font-semibold text-[#F2ECE1]">
                  02. Isomorfismo Termodinámico: Gas Real CO₂ (Van der Waals en O(1))
                </h3>
                <p className="text-xs text-[#9BA8BF] mt-0.5">
                  Constantes oficiales NIST: R = {CO2_NIST.R_J_MOL_K} J/(mol·K) · a = {CO2_NIST.A_PA_M6_MOL2} Pa·m⁶/mol² · b = 4,267×10⁻⁵ m³/mol.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCo2N(1.0);
                    setCo2VLiters(1.0);
                    setCo2TempK(300.0);
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#52D19C] cursor-pointer whitespace-nowrap"
                >
                  NIST Canónico (1 mol, 1 L, 300 K)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCo2N(1.0);
                    setCo2VLiters(0.25);
                    setCo2TempK(320.0);
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#CBD5E1] cursor-pointer whitespace-nowrap"
                >
                  Alta densidad (0,25 L, 320 K)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCo2N(1.0);
                    setCo2VLiters(10.0);
                    setCo2TempK(300.0);
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#CBD5E1] cursor-pointer whitespace-nowrap"
                >
                  Límite diluido (10 L, 300 K)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-5 items-start">
              {/* Controles de cámara CO2 */}
              <div className="bg-[#0E1626] border border-[#21304D] rounded p-4 space-y-3 text-xs font-mono">
                <div>
                  <label className="flex justify-between text-[#9BA8BF] mb-1">
                    <span>Cantidad n (mol)</span>
                    <span className="text-[#F2ECE1] tabular-nums">{co2N.toFixed(2)} mol</span>
                  </label>
                  <input
                    type="range"
                    min={0.2}
                    max={5.0}
                    step={0.1}
                    value={co2N}
                    onChange={(e) => setCo2N(parseFloat(e.target.value))}
                    className="w-full accent-[#52D19C]"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-[#9BA8BF] mb-1">
                    <span>Volumen V (L = 10⁻³ m³)</span>
                    <span className="text-[#F2ECE1] tabular-nums">
                      {co2VLiters.toFixed(3)} L ({(co2VLiters / 1000).toFixed(6)} m³)
                    </span>
                  </label>
                  <input
                    type="range"
                    min={0.03}
                    max={10.0}
                    step={0.01}
                    value={co2VLiters}
                    onChange={(e) => setCo2VLiters(parseFloat(e.target.value))}
                    className="w-full accent-[#7CC4E8]"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-[#9BA8BF] mb-1">
                    <span>Temperatura T (K)</span>
                    <span className="text-[#F2ECE1] tabular-nums">{co2TempK.toFixed(1)} K</span>
                  </label>
                  <input
                    type="range"
                    min={220}
                    max={600}
                    step={1}
                    value={co2TempK}
                    onChange={(e) => setCo2TempK(parseFloat(e.target.value))}
                    className="w-full accent-[#DFAA5B]"
                  />
                </div>
                <div className="pt-2 border-t border-[#21304D] text-[11px] text-[#9BA8BF] leading-relaxed font-sans">
                  Evaluación directa en O(1) sin iteración cúbica: el trabajo térmico W = nRT impulsa el flujo a través del volumen conductor libre V_libre = V − nb, descontando la caída interna P_int = a·n² / V².
                </div>
              </div>

              {/* Desglose de 5 pasos Triángulo de Ohm + KVL */}
              {!co2Result.valid ? (
                <div className="bg-[#0A101D] border border-[#F27474]/60 rounded p-5 text-xs font-mono text-[#F27474]">
                  ✖ {co2Result.errorCode}: {co2Result.errorMessage}
                </div>
              ) : (
                <div className="space-y-3 font-mono tabular-nums">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-[#0A101D] border border-[#52D19C]/50 rounded p-3.5">
                      <div className="text-[11px] text-[#9BA8BF]">Presión útil LUCT (KVL)</div>
                      <div className="mt-1 text-xl font-semibold text-[#52D19C]">
                        {co2Result.pLuctPa.toLocaleString('es-ES', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{' '}
                        Pa
                      </div>
                      <div className="mt-1 text-[11px] text-[#CBD5E1]">
                        {co2Result.pLuctBar.toFixed(4)} bar · Z = {co2Result.compressibilityZ.toFixed(4)}
                      </div>
                    </div>
                    <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
                      <div className="text-[11px] text-[#9BA8BF]">Van der Waals clásica</div>
                      <div className="mt-1 text-xl font-semibold text-[#F2ECE1]">
                        {co2Result.pClassicalVdwPa.toLocaleString('es-ES', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{' '}
                        Pa
                      </div>
                      <div className="mt-1 text-[11px] text-[#52D19C]">
                        Desfase exacto: {co2Result.discrepancyPa.toFixed(2)} Pa
                      </div>
                    </div>
                    <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
                      <div className="text-[11px] text-[#9BA8BF]">Referencia Gas Ideal (nRT/V)</div>
                      <div className="mt-1 text-xl font-semibold text-[#7CC4E8]">
                        {co2Result.pIdealPa.toLocaleString('es-ES', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{' '}
                        Pa
                      </div>
                      <div className="mt-1 text-[11px] text-[#9BA8BF]">
                        Desviación real: {(co2Result.pLuctBar - co2Result.pIdealBar).toFixed(4)} bar
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto border border-[#21304D] rounded bg-[#0A101D]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#0E1626] text-[#9BA8BF] border-b border-[#21304D]">
                          <th className="py-2 px-3">Etapa Ohm / KVL</th>
                          <th className="py-2 px-3">Ecuación O(1)</th>
                          <th className="py-2 px-3 text-right">Valor SI</th>
                          <th className="py-2 px-3 text-right">Equivalente</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-[#1A2740]">
                          <td className="py-2 px-3 text-[#F2ECE1]">1. Energía de la fuente</td>
                          <td className="py-2 px-3 text-[#7CC4E8]">W = n · R · T</td>
                          <td className="py-2 px-3 text-right">{co2Result.workSourceJ.toFixed(4)} J</td>
                          <td className="py-2 px-3 text-right text-[#9BA8BF]">trabajo térmico</td>
                        </tr>
                        <tr className="border-b border-[#1A2740]">
                          <td className="py-2 px-3 text-[#F2ECE1]">2. Espacio libre conductor</td>
                          <td className="py-2 px-3 text-[#7CC4E8]">V_libre = V − n·b</td>
                          <td className="py-2 px-3 text-right">{co2Result.freeVolumeM3.toFixed(8)} m³</td>
                          <td className="py-2 px-3 text-right text-[#9BA8BF]">
                            covolumen {(co2Result.covolumeM3 * 1e6).toFixed(2)} cm³
                          </td>
                        </tr>
                        <tr className="border-b border-[#1A2740]">
                          <td className="py-2 px-3 text-[#F2ECE1]">3. Tensión impulsora (Ohm)</td>
                          <td className="py-2 px-3 text-[#7CC4E8]">P_total = W / V_libre</td>
                          <td className="py-2 px-3 text-right">{co2Result.pTotalPa.toFixed(2)} Pa</td>
                          <td className="py-2 px-3 text-right text-[#9BA8BF]">{co2Result.pTotalBar.toFixed(4)} bar</td>
                        </tr>
                        <tr className="border-b border-[#1A2740]">
                          <td className="py-2 px-3 text-[#F2ECE1]">4. Caída interna (atracción)</td>
                          <td className="py-2 px-3 text-[#7CC4E8]">P_int = a · n² / V²</td>
                          <td className="py-2 px-3 text-right">{co2Result.pInternalPa.toFixed(2)} Pa</td>
                          <td className="py-2 px-3 text-right text-[#9BA8BF]">{co2Result.pInternalBar.toFixed(4)} bar</td>
                        </tr>
                        <tr>
                          <td className="py-2 px-3 text-[#52D19C] font-semibold">5. Tensión útil en bornes</td>
                          <td className="py-2 px-3 text-[#52D19C]">P = P_total − P_int</td>
                          <td className="py-2 px-3 text-right text-[#52D19C] font-semibold">
                            {co2Result.pLuctPa.toFixed(2)} Pa
                          </td>
                          <td className="py-2 px-3 text-right text-[#52D19C]">
                            {co2Result.pLuctBar.toFixed(4)} bar
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================
       * SUB-MÓDULO 5B — NIVEL 3 (OSCILADOR TANQUE L-C Y FASE MODULAR 420)
       * =================================================================== */}
      {activeTab === 'sub5b' && (
        <div className="space-y-6">
          {/* Delimitación epistémica Nivel 3 */}
          <div className="bg-[#0E1626] border border-[#DFAA5B]/45 rounded-md p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-1 max-w-4xl">
              <div className="font-mono font-semibold text-[#DFAA5B]">
                ▲ Nivel 3 · Hipótesis Abierta de Modelado Discreto (En prueba)
              </div>
              <p className="text-[#CBD5E1] leading-relaxed">
                Los invariantes enteros internos (Δ = 0, guarda F7 = 0x00 y cierre coprimo lcm(20, 21) = 420) son verificables con exactitud, pero la equivalencia entre la partición de 108 B y un resonador físico continuo L-C (o su contraste frente a Runge-Kutta / Verlet calibrado) permanece abierta como hipótesis de Nivel 3.
              </p>
            </div>
            <div className="font-mono text-[#DFAA5B] tabular-nums shrink-0">
              12 × 9 = 108 B · Respiro 54 → 55 → 56
            </div>
          </div>

          <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-5 space-y-5">
            {/* KPIs 5B */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums">
              <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] text-[#9BA8BF]">Conservación SWAP (Δ)</div>
                <div
                  className={`mt-1 text-xl font-semibold ${
                    snap5B.conservationDelta === 0 ? 'text-[#52D19C]' : 'text-[#F27474]'
                  }`}
                >
                  Δ = {snap5B.conservationDelta}
                </div>
                <div className="mt-1 text-[11px] text-[#9BA8BF]">
                  Carga {snap5B.currentTotalLoad} / {snap5B.initialTotalLoad} u ({snap5B.containerCount} cont.)
                </div>
              </div>

              <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] text-[#9BA8BF]">Guarda aislante F7 (0x36..0x3E)</div>
                <div
                  className={`mt-1 text-xl font-semibold ${
                    snap5B.f7GuardZeroAllTicks ? 'text-[#52D19C]' : 'text-[#F27474]'
                  }`}
                >
                  {snap5B.maxF7ByteSumObserved === 0 ? '0x00 intacto' : `SUMA ${snap5B.maxF7ByteSumObserved}`}
                </div>
                <div className="mt-1 text-[11px] text-[#9BA8BF]">
                  F6 tránsito: {snap5B.f6TransitBytes} B · F7 guarda: {snap5B.f7GuardBytes} B
                </div>
              </div>

              <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] text-[#9BA8BF]">Respiro temporal 54 → 55 → 56</div>
                <div className="mt-1 text-xl font-semibold text-[#7CC4E8]">
                  Estado {snap5B.lastTransitStatusCode === 0 ? '54' : snap5B.lastTransitStatusCode}
                </div>
                <div className="mt-1 text-[11px] text-[#9BA8BF]">
                  Cruces: {snap5B.crossings54_55_56} · Retardo 1 tick: {snap5B.exact1TickDelayVerified ? 'OK' : 'FAIL'}
                </div>
              </div>

              <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] text-[#9BA8BF]">Sincronía coprima 20/21</div>
                <div
                  className={`mt-1 text-xl font-semibold ${
                    snap5B.lastWindowClosed420 ? 'text-[#52D19C]' : 'text-[#DFAA5B]'
                  }`}
                >
                  ({snap5B.clock20}, {snap5B.clock21})
                </div>
                <div className="mt-1 text-[11px] text-[#9BA8BF]">
                  Tick {snap5B.tickCount} · Ventanas 420: {snap5B.window420Count}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-[310px_minmax(0,1fr)] gap-5 items-start">
              {/* Columna izquierda: Escala 1A/1B, pasos y controles negativos CN1–CN5 */}
              <div className="space-y-4">
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-4 space-y-3 text-xs font-mono">
                  <div className="text-[#DFAA5B] font-semibold">Escala y Control de Ticks</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSwitchScale5B('1A')}
                      className={`min-h-[38px] px-2.5 py-1.5 rounded border cursor-pointer transition-colors ${
                        scaleMode5B === '1A'
                          ? 'bg-[#DFAA5B] border-[#DFAA5B] text-[#0A101D] font-semibold'
                          : 'bg-[#0A101D] border-[#21304D] text-[#CBD5E1] hover:border-[#384D73]'
                      }`}
                    >
                      1A · 432 B
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchScale5B('1B')}
                      className={`min-h-[38px] px-2.5 py-1.5 rounded border cursor-pointer transition-colors ${
                        scaleMode5B === '1B'
                          ? 'bg-[#DFAA5B] border-[#DFAA5B] text-[#0A101D] font-semibold'
                          : 'bg-[#0A101D] border-[#21304D] text-[#CBD5E1] hover:border-[#384D73]'
                      }`}
                    >
                      1B · 3888 B
                    </button>
                  </div>

                  <div className="text-[11px] text-[#9BA8BF] leading-relaxed">
                    {scaleMode5B === '1A'
                      ? '4 contenedores × 108 B = 432 B (360 B inductivos L + 72 B capacitivos C: 36 B F6 + 36 B F7). Carga inicial = 4 × 396 = 1584 u.'
                      : '36 contenedores × 108 B = 3888 B (3240 B inductivos L + 648 B capacitivos C). Carga inicial = 36 × 396 = 14 256 u.'}
                  </div>

                  <div>
                    <label className="flex justify-between text-[#9BA8BF] mb-1">
                      <span>Contenedor inspeccionado</span>
                      <span className="text-[#F2ECE1]">
                        #{containerIdx5B + 1} / {snap5B.containerCount}
                      </span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={snap5B.containerCount - 1}
                      step={1}
                      value={containerIdx5B}
                      onChange={(e) => setContainerIdx5B(parseInt(e.target.value, 10))}
                      className="w-full accent-[#DFAA5B]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleStep5B(1)}
                      className="inline-flex items-center justify-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded bg-[#17243C] hover:bg-[#1E3050] border border-[#384D73] text-[#F2ECE1] cursor-pointer"
                    >
                      <StepForward className="w-3.5 h-3.5" />
                      <span>+1 tick</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStep5B(10)}
                      className="inline-flex items-center justify-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded bg-[#17243C] hover:bg-[#1E3050] border border-[#384D73] text-[#F2ECE1] cursor-pointer"
                    >
                      <FastForward className="w-3.5 h-3.5" />
                      <span>+10 ticks</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleJumpToTick5B(419)}
                      className="min-h-[36px] px-2.5 py-1.5 rounded bg-[#0A101D] hover:bg-[#17243C] border border-[#384D73] text-[#DFAA5B] cursor-pointer"
                    >
                      Tick 419 (CN3)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleJumpToTick5B(420)}
                      className="min-h-[36px] px-2.5 py-1.5 rounded bg-[#0A101D] hover:bg-[#17243C] border border-[#52D19C]/60 text-[#52D19C] cursor-pointer"
                    >
                      Cerrar 420
                    </button>
                    <button
                      type="button"
                      onClick={() => handleJumpToTick5B(4200)}
                      className="min-h-[36px] px-2.5 py-1.5 rounded bg-[#0A101D] hover:bg-[#17243C] border border-[#7CC4E8]/60 text-[#7CC4E8] cursor-pointer"
                    >
                      4200 ticks
                    </button>
                    <button
                      type="button"
                      onClick={handleReset5B}
                      className="inline-flex items-center justify-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded bg-[#0A101D] hover:bg-[#17243C] border border-[#21304D] text-[#9BA8BF] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reiniciar</span>
                    </button>
                  </div>
                </div>

                {/* Tabla compacta de Controles Negativos CN1–CN5 */}
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-4 space-y-2.5 text-xs font-mono">
                  <div className="text-[#F27474] font-semibold">
                    Controles Negativos 5B (CN1–CN5)
                  </div>
                  <div className="space-y-1.5 tabular-nums">
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-[#1A2740]">
                      <span className="text-[#CBD5E1]">CN1 · Rotura SWAP</span>
                      <span className={cn5BReport.cn1SwapBreakDetected ? 'text-[#52D19C]' : 'text-[#F27474]'}>
                        ● Δ = {cn5BReport.cn1DeltaOnBreak}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-[#1A2740]">
                      <span className="text-[#CBD5E1]">CN2 · Zero-Carry 8×9 vs 3×3</span>
                      <span className={cn5BReport.cn2CarryDetected ? 'text-[#52D19C]' : 'text-[#F27474]'}>
                        ● {cn5BReport.cn2ZeroCarry8x9MaxCol} vs {cn5BReport.cn2Carry3x3MaxCol}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-[#1A2740]">
                      <span className="text-[#CBD5E1]">CN3 · Tick 419 vs 420</span>
                      <span className={cn5BReport.cn3MisalignmentDetected ? 'text-[#52D19C]' : 'text-[#F27474]'}>
                        ● ({cn5BReport.cn3Tick419Clock20},{cn5BReport.cn3Tick419Clock21}) → (0,0)
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-[#1A2740]">
                      <span className="text-[#CBD5E1]">CN4 · Violación guarda F7</span>
                      <span className={cn5BReport.cn4GuardViolationDetected ? 'text-[#52D19C]' : 'text-[#F27474]'}>
                        ● F7 = {cn5BReport.cn4F7ByteSumOnBreak} ≠ 0
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1">
                      <span className="text-[#CBD5E1]">CN5 · Bit extra paso 55</span>
                      <span className={cn5BReport.cn5ExtraBitDetected ? 'text-[#52D19C]' : 'text-[#F27474]'}>
                        ● Δ = +{cn5BReport.cn5DeltaOnExtraBit} rech.
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Columna derecha: Mapa L/C de 12 filas (108 B) + Relojes 20/21 */}
              <div className="space-y-4 min-w-0">
                <CoprimePhase420Svg
                  clock20={snap5B.clock20}
                  clock21={snap5B.clock21}
                  tickCount={snap5B.tickCount}
                  window420Count={snap5B.window420Count}
                  closedNow={snap5B.lastWindowClosed420}
                />

                {/* Mapa de las 12 filas del Contenedor 108 B (L vs C) */}
                <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <span className="text-[#F2ECE1] font-semibold">
                      Partición L / C del Contenedor #{containerIdx5B + 1} (12 filas × 9 B = 108 B)
                    </span>
                    <span className="text-[#9BA8BF]">
                      L: F1–F5 / F8–F12 (90 B) · C: F6 tránsito + F7 guarda 0x00 (18 B)
                    </span>
                  </div>

                  <div className="space-y-1.5 font-mono text-xs tabular-nums">
                    {snap5B.rowsActiveContainer.map((row) => {
                      const isF6 = row.rowIndex === 6;
                      const isF7 = row.rowIndex === 7;
                      const roleLabel = isF6
                        ? 'C · F6 Tránsito (55)'
                        : isF7
                        ? 'C · F7 Guarda 0x00'
                        : row.rowIndex <= 5
                        ? 'L · Portante Norte'
                        : 'L · Portante Sur';
                      const pct = Math.min(100, Math.max(0, (row.zLoad / 60) * 100));
                      const barClass = isF7
                        ? 'bg-[#334155]'
                        : isF6
                        ? 'bg-[#DFAA5B]'
                        : 'bg-[#7CC4E8]';
                      const offsetStart = (row.rowIndex - 1) * 9;
                      const offsetEnd = offsetStart + 8;

                      return (
                        <div
                          key={row.rowIndex}
                          className={`grid grid-cols-[54px_150px_minmax(0,1fr)_76px_78px] items-center gap-2 px-2.5 py-1.5 rounded border ${
                            isF7
                              ? 'bg-[#0E1626] border-[#52D19C]/35'
                              : isF6
                              ? 'bg-[#17243C]/70 border-[#DFAA5B]/45'
                              : 'bg-[#0E1626]/60 border-[#1A2740]'
                          }`}
                        >
                          <span className="text-[#F2ECE1] font-semibold">
                            F{row.rowIndex}
                          </span>
                          <span
                            className={
                              isF7
                                ? 'text-[#52D19C]'
                                : isF6
                                ? 'text-[#DFAA5B]'
                                : 'text-[#9BA8BF]'
                            }
                          >
                            {roleLabel}
                          </span>
                          <div className="h-2.5 bg-[#0A101D] border border-[#21304D] rounded-sm overflow-hidden">
                            <div
                              className={`h-full ${barClass}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-right text-[#F2ECE1]">
                            z = {row.zLoad}
                          </span>
                          <span className="text-right text-[11px] text-[#9BA8BF]">
                            [{String(offsetStart).padStart(3, '0')}..{String(offsetEnd).padStart(3, '0')}]
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Resumen de corridas largas verificadas (420 y 4200 ticks) */}
                <div className="overflow-x-auto border border-[#21304D] rounded bg-[#0A101D]">
                  <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                    <thead>
                      <tr className="bg-[#0E1626] text-[#9BA8BF] border-b border-[#21304D]">
                        <th className="py-2 px-3">Corrida de referencia</th>
                        <th className="py-2 px-3 text-right">Memoria</th>
                        <th className="py-2 px-3 text-right">Carga total</th>
                        <th className="py-2 px-3 text-right">máx |Δ|</th>
                        <th className="py-2 px-3 text-right">máx F7</th>
                        <th className="py-2 px-3 text-right">Cierre (c20, c21)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[verify1A420, verify1B4200].map((v) => (
                        <tr key={`${v.scaleMode}-${v.tickCount}`} className="border-b last:border-b-0 border-[#1A2740]">
                          <td className="py-2 px-3 text-[#F2ECE1]">
                            Escala {v.scaleMode} · {v.tickCount} ticks ({v.window420Count}×420)
                          </td>
                          <td className="py-2 px-3 text-right text-[#CBD5E1]">{v.totalBytes} B</td>
                          <td className="py-2 px-3 text-right text-[#CBD5E1]">{v.currentTotalLoad} u</td>
                          <td className="py-2 px-3 text-right text-[#52D19C]">{v.conservationDelta}</td>
                          <td className="py-2 px-3 text-right text-[#52D19C]">{v.maxF7ByteSumObserved}</td>
                          <td className="py-2 px-3 text-right text-[#52D19C]">
                            ({v.clock20}, {v.clock21})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>

          {/* PANEL DE CONTRASTE EXTERNO: OSCILADOR L-C CONTINUO VS. TANQUE DISCRETO 5B */}
          <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#21304D]">
              <div className="max-w-3xl">
                <div className="text-xs font-mono text-[#DFAA5B]">
                  Contraste Externo · Nivel 3 (▲ En prueba) · Regla CV3 sin ajuste posterior
                </div>
                <h3 className="mt-1 text-base font-semibold text-[#F2ECE1]">
                  Oscilador L-C Continuo Ideal vs. Tanque Discreto 5B (Escala 1A · 420 Ticks)
                </h3>
                <p className="mt-1 text-xs text-[#9BA8BF] leading-relaxed">
                  Enfrenta la oscilación neta entre hemisferios ΔQ_hemi(t) = Q(F1–F5) − Q(F8–F12) en 432 B (carga 1584 u, máx F7 = 0) contra la cosenoide analítica sin pérdidas q_cont(t) = Q_medio + A₀·cos(ωt + φ) calibrada solo a la amplitud observada A₀ = {externalContrast.amplitudeA0.toFixed(2)} u y el período seleccionado.
                </p>
              </div>

              <div className="inline-flex bg-[#0A101D] border border-[#384D73] rounded p-1 gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setContrastZoom('zoom60')}
                  className={`min-h-[34px] px-3 py-1 rounded text-xs font-mono cursor-pointer whitespace-nowrap ${
                    contrastZoom === 'zoom60'
                      ? 'bg-[#7CC4E8] text-[#0A101D] font-semibold'
                      : 'text-[#CBD5E1] hover:bg-[#17243C]'
                  }`}
                >
                  Detalle 0..60 ticks
                </button>
                <button
                  type="button"
                  onClick={() => setContrastZoom('full420')}
                  className={`min-h-[34px] px-3 py-1 rounded text-xs font-mono cursor-pointer whitespace-nowrap ${
                    contrastZoom === 'full420'
                      ? 'bg-[#7CC4E8] text-[#0A101D] font-semibold'
                      : 'text-[#CBD5E1] hover:bg-[#17243C]'
                  }`}
                >
                  Ventana completa 0..420
                </button>
              </div>
            </div>

            {/* Selector de períodos armónicos + Control Negativo CN6 */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-mono text-[#9BA8BF] mr-1">Período L-C continuo:</span>
                {(
                  [
                    { id: 'fundamental', label: 'Fundamental T₀ = 10 (42×10 = 420)' },
                    { id: 'p420', label: 'T = 420 ticks' },
                    { id: 'p210', label: 'T = 210 ticks' },
                    { id: 'p60', label: 'T = 60 ticks' },
                    { id: 'p63', label: 'T = 63 ticks' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setContrastPreset(item.id)}
                    className={`min-h-[34px] px-2.5 py-1 rounded text-xs font-mono border transition-colors cursor-pointer whitespace-nowrap ${
                      contrastPreset === item.id
                        ? 'bg-[#17243C] border-[#52D19C] text-[#F2ECE1] font-semibold'
                        : 'bg-[#0A101D] border-[#21304D] text-[#CBD5E1] hover:border-[#384D73]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-mono text-[#F27474] mr-1">
                  Control Negativo CN6 (frecuencia no conmensurable):
                </span>
                {(
                  [
                    { id: 'cn6_419_42', label: 'CN6 · T = 419/42 (≈ 9,976)' },
                    { id: 'cn6_419', label: 'CN6 · T = 419 ticks' },
                    { id: 'cn6_100', label: 'CN6 · T = 100 ticks' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setContrastPreset(item.id)}
                    className={`min-h-[34px] px-2.5 py-1 rounded text-xs font-mono border transition-colors cursor-pointer whitespace-nowrap ${
                      contrastPreset === item.id
                        ? 'bg-[#2D1418] border-[#F27474] text-[#F2ECE1] font-semibold'
                        : 'bg-[#0A101D] border-[#F27474]/35 text-[#F27474] hover:bg-[#2D1418]/60'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Gráfica dual interactiva */}
            <ExternalLcContrastChartSvg contrast={externalContrast} zoomMode={contrastZoom} />

            {/* Tarjetas de métricas CV3 en vivo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums">
              <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] text-[#9BA8BF]">Correlación R² y RMSE</div>
                <div
                  className={`mt-1 text-xl font-semibold ${
                    externalContrast.r2 >= 0.95 ? 'text-[#52D19C]' : 'text-[#DFAA5B]'
                  }`}
                >
                  R² = {externalContrast.r2.toFixed(4)}
                </div>
                <div className="mt-1 text-[11px] text-[#CBD5E1]">
                  RMSE = {externalContrast.rmseUnits.toFixed(3)} u ({externalContrast.rmsePctA0.toFixed(2)} % de A₀)
                </div>
                <div className="text-[11px] text-[#9BA8BF]">
                  Pearson r = {externalContrast.pearsonR.toFixed(4)}
                </div>
              </div>

              <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] text-[#9BA8BF]">Conservación 5B vs L-C Continuo</div>
                <div className="mt-1 text-xl font-semibold text-[#52D19C]">
                  máx |Δ| = {externalContrast.maxAbsDelta5B}
                </div>
                <div className="mt-1 text-[11px] text-[#CBD5E1]">
                  ½CV² + ½LI² deriva = {externalContrast.maxAbsContEnergyDrift.toExponential(1)}
                </div>
                <div className="text-[11px] text-[#9BA8BF]">
                  Guarda máx F7 = {externalContrast.maxF7GuardBytes} (intacta)
                </div>
              </div>

              <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] text-[#9BA8BF]">Cierre en t = 420</div>
                <div
                  className={`mt-1 text-xl font-semibold ${
                    externalContrast.closurePhaseSlipDeg < 0.01 ? 'text-[#52D19C]' : 'text-[#F27474]'
                  }`}
                >
                  {externalContrast.closurePhaseSlipDeg.toFixed(2)}° desfase
                </div>
                <div className="mt-1 text-[11px] text-[#CBD5E1]">
                  Cont: Δq₄₂₀ = {externalContrast.closureAmpDiffUnits.toFixed(3)} u ({externalContrast.cyclesIn420.toFixed(2)} ciclos)
                </div>
                <div className="text-[11px] text-[#9BA8BF]">
                  5B: ({externalContrast.clock20At420},{externalContrast.clock21At420}) · est. {externalContrast.discreteSteadyClosureDiff} u (F6 trans. {externalContrast.discreteTransientOffsetAt420} u)
                </div>
              </div>

              <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] text-[#9BA8BF]">Distorsión armónica (forma 5B)</div>
                <div className="mt-1 text-xl font-semibold text-[#7CC4E8]">
                  A₃/A₁ = {externalContrast.thd3Pct.toFixed(2)} %
                </div>
                <div className="mt-1 text-[11px] text-[#CBD5E1]">
                  T₀ = {externalContrast.fundamentalPeriodTicks.toFixed(1)} ticks (k = {externalContrast.fundamentalHarmonicK})
                </div>
                <div className="text-[11px] text-[#9BA8BF]">
                  A₁ = {externalContrast.fundamentalAmp.toFixed(3)} · A₃ = {externalContrast.thirdHarmonicAmp.toFixed(3)} u
                </div>
              </div>
            </div>

            {/* Veredicto transparente CV3 */}
            <div
              className={`rounded p-4 border text-xs space-y-1.5 ${
                externalContrast.verdictCode === 'CONVERGENCIA_OSCILATORIA'
                  ? 'bg-[#0E1626] border-[#52D19C]/50'
                  : externalContrast.isCn6Incommensurate
                  ? 'bg-[#1D1219] border-[#F27474]/55'
                  : 'bg-[#0E1626] border-[#DFAA5B]/55'
              }`}
            >
              <div
                className={`font-mono font-semibold text-sm ${
                  externalContrast.verdictCode === 'CONVERGENCIA_OSCILATORIA'
                    ? 'text-[#52D19C]'
                    : externalContrast.isCn6Incommensurate
                    ? 'text-[#F27474]'
                    : 'text-[#DFAA5B]'
                }`}
              >
                {externalContrast.verdictLabel}
              </div>
              <p className="text-[#CBD5E1] leading-relaxed">{externalContrast.verdictDetail}</p>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================
       * FICHA DE PUENTE DE 5 CAMPOS, AUDITORÍA LAB-05 Y CONTRATO C99
       * =================================================================== */}
      {activeTab === 'bridge' && (
        <div className="space-y-6">
          <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#21304D]">
              <div>
                <h3 className="text-base font-semibold text-[#F2ECE1]">
                  Ficha de Puente Comparativa de 5 Campos (Separación Nivel 2 vs Nivel 3)
                </h3>
                <p className="text-xs text-[#9BA8BF] mt-0.5">
                  Ningún resultado de Nivel 3 hereda automáticamente la validez de Nivel 2, y ninguna verificación de Nivel 2 queda bloqueada por hipótesis abiertas.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto border border-[#21304D] rounded bg-[#0A101D]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0E1626] text-[#9BA8BF] font-mono border-b border-[#21304D]">
                    <th className="py-2.5 px-3 w-[190px]">Campo de la Ficha</th>
                    <th className="py-2.5 px-3 text-[#52D19C]">
                      Sub-módulo 5A (Nivel 2 — DC / CO₂)
                    </th>
                    <th className="py-2.5 px-3 text-[#DFAA5B]">
                      Sub-módulo 5B (Nivel 3 — Tanque L-C)
                    </th>
                  </tr>
                </thead>
                <tbody className="text-[#CBD5E1]">
                  <tr className="border-b border-[#1A2740]">
                    <td className="py-2.5 px-3 font-mono text-[#F2ECE1]">1. Magnitudes y Escala</td>
                    <td className="py-2.5 px-3">
                      R (kΩ), V (V), I (mA); para CO₂: P (Pa), V (m³), T (K) con constantes oficiales NIST.
                    </td>
                    <td className="py-2.5 px-3">
                      Carga entera por celda (0…63), ticks discretos, escalas 1A (432 B) y 1B (3888 B).
                    </td>
                  </tr>
                  <tr className="border-b border-[#1A2740]">
                    <td className="py-2.5 px-3 font-mono text-[#F2ECE1]">2. Regla de Mapeo</td>
                    <td className="py-2.5 px-3">
                      V en int32 Q20, g en uint16 Q16 (∑g &lt;= 32768), flujo antisimétrico SWAP; CO₂ por Triángulo de Ohm P_total = W / V_libre y KVL.
                    </td>
                    <td className="py-2.5 px-3">
                      Filas F1–F5 y F8–F12 como L, Canal Neutro F6–F7 como C (F7 = 0x00), transición 54 → 55 → 56 y cierre lcm(20, 21) = 420.
                    </td>
                  </tr>
                  <tr className="border-b border-[#1A2740]">
                    <td className="py-2.5 px-3 font-mono text-[#F2ECE1]">3. Hipótesis Nula / Límites</td>
                    <td className="py-2.5 px-3">
                      No reclama nueva física ni ventaja de memoria (usa 50/108 B = 46,3 %); convergencia global O(n²); C9 y Celda 0 son inertes.
                    </td>
                    <td className="py-2.5 px-3">
                      La equivalencia entre partición 108 B y resonancia L-C es un modelo discreto sin contraste físico contra oscilador armónico continuo.
                    </td>
                  </tr>
                  <tr className="border-b border-[#1A2740]">
                    <td className="py-2.5 px-3 font-mono text-[#F2ECE1]">4. Criterios de Fallo</td>
                    <td className="py-2.5 px-3">
                      Fallo si error &gt; 1 % en A1–A3/A5, si Q_tot deriva en cualquier tick (A4), si no converge en T_max o si I2 !== I3.
                    </td>
                    <td className="py-2.5 px-3">
                      Fallo si máx |Δ| ≠ 0, si F7 ≠ 0x00, si (clock20, clock21) ≠ (0, 0) en múltiplo de 420 o si fallan CN1–CN5.
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-mono text-[#F2ECE1]">5. Peso Epistémico</td>
                    <td className="py-2.5 px-3 font-mono text-[#52D19C]">
                      ● Nivel 2 (Verificación numérica cerrada) contra LU exacto y ecuación cúbica NIST.
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#DFAA5B]">
                      ▲ Nivel 3 (Hipótesis abierta) de arquitectura discreta y conservación Δ = 0.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Suite de auditoría determinista LAB-05 */}
            <div className="space-y-2 pt-2">
              <div className="text-xs font-mono text-[#7CC4E8]">
                Suite de auditoría determinista LAB-05 ({lab05AuditsPassed}/{lab05Audits.length} aprobadas)
              </div>
              <div className="overflow-x-auto border border-[#21304D] rounded bg-[#0A101D]">
                <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="bg-[#0E1626] text-[#9BA8BF] border-b border-[#21304D]">
                      <th className="py-2 px-3">Código</th>
                      <th className="py-2 px-3">Nivel</th>
                      <th className="py-2 px-3">Prueba</th>
                      <th className="py-2 px-3">Resultado medido</th>
                      <th className="py-2 px-3 text-right">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lab05Audits.map((chk) => (
                      <tr key={chk.id} className="border-b last:border-b-0 border-[#1A2740]">
                        <td className="py-2 px-3 text-[#7CC4E8] whitespace-nowrap">{chk.id}</td>
                        <td
                          className={`py-2 px-3 whitespace-nowrap ${
                            chk.subModule === '5A' ? 'text-[#52D19C]' : 'text-[#DFAA5B]'
                          }`}
                        >
                          {chk.level}
                        </td>
                        <td className="py-2 px-3 text-[#F2ECE1]">{chk.label}</td>
                        <td className="py-2 px-3 text-[#CBD5E1]">{chk.detail}</td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          {chk.pass ? (
                            <span className="inline-flex items-center gap-1 text-[#52D19C]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Pasa</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#F27474]">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Falla</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Contrato de Verificación en Silicio (C99) */}
            <div className="pt-2 space-y-2">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#7CC4E8]">
                  <Code2 className="w-4 h-4" />
                  <span>Contrato de Verificación en Silicio (C99 · binarios 5A y 5B separados)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowC99Code((v) => !v)}
                  className="min-h-[32px] px-2.5 py-1 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#CBD5E1] cursor-pointer"
                >
                  {showC99Code ? 'Ocultar C99' : 'Mostrar C99'}
                </button>
              </div>
              {showC99Code && (
                <pre className="p-4 rounded bg-[#0A101D] border border-[#21304D] text-[11px] font-mono text-[#CBD5E1] overflow-x-auto leading-relaxed">
                  {C99_LAB05_SILICON_CONTRACT}
                </pre>
              )}
            </div>

            {/* Nota de transparencia en el cierre */}
            <div className="bg-[#0E1626] border border-[#21304D] rounded p-3.5 flex items-start gap-2.5 text-xs text-[#9BA8BF]">
              <AlertTriangle className="w-4 h-4 text-[#DFAA5B] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Trazabilidad en el menú principal: LAB-05 permanece listado con doble etiqueta epistémica (5A en Nivel 2 · Aprobada; 5B en Nivel 3 · En prueba) para evitar asignar por error rango de verificación numérica cerrada al modelo abierto del Tanque L-C.
              </p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
