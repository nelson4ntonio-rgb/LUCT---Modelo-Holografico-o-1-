/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Visualizadores científicos 2D y gráficos SVG sin dependencias externas
 * para el Laboratorio de Hipótesis Nivel 3 (Gravedad 53/54 y Órbitas R·v² = G·M).
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  DropContainerState,
  OrbitRegimeReport,
  OrbitSimState,
  PlanetMirrorMapping,
  UNIT_STANDARDS,
  UnitStandardId,
} from '../kernel/luct_gravity_lab_engine';

export type DropChartMode = 'y' | 'v' | 'a';

/* =========================================================================
 * 1. CÁMARA VISUAL DE CAÍDA LIBRE (LUCT vs NASA + RUEDA ℤ₇* + TANQUE L-C)
 * ========================================================================= */
interface FreeFallChamberCanvasProps {
  dropState: DropContainerState;
  unit: UnitStandardId;
}

export const FreeFallChamberCanvas: React.FC<FreeFallChamberCanvasProps> = ({
  dropState,
  unit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverAltMeters, setHoverAltMeters] = useState<number | null>(null);
  const unitSpec = UNIT_STANDARDS[unit];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 340;
    const h = canvas.clientHeight || 340;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Fondo nocturne científico
    ctx.fillStyle = '#070B14';
    ctx.fillRect(0, 0, w, h);

    const padTop = 32;
    const padBottom = 42;
    const usableH = h - padTop - padBottom;
    const shaftX = Math.round(w * 0.48);
    const last = dropState.history[dropState.history.length - 1];
    const h0 = Math.max(0.5, dropState.heightMeters);

    // Escala vertical graduada (5 niveles)
    ctx.strokeStyle = '#1E2D47';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#94A3B8';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';

    for (let i = 0; i <= 4; i++) {
      const frac = i / 4;
      const py = padTop + frac * usableH;
      const valM = h0 * (1 - frac);
      const valU = valM / unitSpec.toMeters;
      ctx.beginPath();
      ctx.moveTo(shaftX - 52, py);
      ctx.lineTo(w - 20, py);
      ctx.stroke();
      ctx.fillText(`${valU.toFixed(unitSpec.decimals)} ${unitSpec.label}`, shaftX - 58, py + 4);
    }

    // Suelo de referencia
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(shaftX - 52, padTop + usableH);
    ctx.lineTo(w - 20, padTop + usableH);
    ctx.stroke();

    // Carriles LUCT (izquierda) y NASA (derecha)
    const xLuct = shaftX - 18;
    const xClass = shaftX + 36;
    const yLuctPx = padTop + (1 - Math.max(0, Math.min(1, last.yLuctMeters / h0))) * usableH;
    const yClassPx = padTop + (1 - Math.max(0, Math.min(1, last.yClassMeters / h0))) * usableH;

    // Estelas verticales
    ctx.strokeStyle = '#DFAA5B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xLuct, padTop);
    ctx.lineTo(xLuct, yLuctPx);
    ctx.stroke();

    ctx.strokeStyle = '#7CC4E8';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(xClass, padTop);
    ctx.lineTo(xClass, yClassPx);
    ctx.stroke();
    ctx.setLineDash([]);

    // Esfera LUCT (sólida)
    ctx.fillStyle = '#DFAA5B';
    ctx.beginPath();
    ctx.arc(xLuct, yLuctPx, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Marcador NASA (anillo calibrado)
    ctx.strokeStyle = '#7CC4E8';
    ctx.lineWidth = 2.2;
    ctx.fillStyle = '#070B14';
    ctx.beginPath();
    ctx.arc(xClass, yClassPx, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Encabezados de carril
    ctx.textAlign = 'center';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#DFAA5B';
    ctx.fillText('LUCT', xLuct, 18);
    ctx.fillStyle = '#7CC4E8';
    ctx.fillText('NASA', xClass, 18);

    // Rueda modular ℤ₇* en esquina superior derecha
    const cxWheel = w - 52;
    const cyWheel = 68;
    const rWheel = 25;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cxWheel, cyWheel, rWheel, 0, Math.PI * 2);
    ctx.stroke();

    for (let k = 0; k < 7; k++) {
      const ang = -Math.PI / 2 + (k / 7) * Math.PI * 2;
      const px = cxWheel + Math.cos(ang) * rWheel;
      const py = cyWheel + Math.sin(ang) * rWheel;
      ctx.fillStyle = k === dropState.phaseZ7 ? '#DFAA5B' : '#475569';
      ctx.beginPath();
      ctx.arc(px, py, k === dropState.phaseZ7 ? 4.2 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText(`Z7=${dropState.phaseZ7}`, cxWheel, cyWheel + 3.5);

    // Barra inferior de balance tanque L-C (E_pot vs E_cin)
    const eTot = Math.max(1e-6, dropState.initialEnergySpec);
    const potRatio = Math.max(0, Math.min(1, last.ePotSpec / eTot));
    const kinRatio = Math.max(0, Math.min(1, last.eKinSpec / eTot));
    const barX = 16;
    const barY = h - 22;
    const barW = w - 32;
    const barH = 8;

    ctx.fillStyle = '#111827';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = '#7CC4E8';
    ctx.fillRect(barX, barY, barW * potRatio, barH);
    ctx.fillStyle = '#DFAA5B';
    ctx.fillRect(barX + barW * potRatio, barY, barW * kinRatio, barH);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText(
      `Tanque L-C: Ep ${(potRatio * 100).toFixed(0)}% · Ec ${(kinRatio * 100).toFixed(0)}%`,
      barX,
      barY - 5
    );

    ctx.restore();
  }, [dropState, unit, unitSpec]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const padTop = 32;
    const padBottom = 42;
    const usableH = Math.max(1, rect.height - padTop - padBottom);
    const frac = Math.max(0, Math.min(1, (y - padTop) / usableH));
    setHoverAltMeters(dropState.heightMeters * (1 - frac));
  };

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverAltMeters(null)}
        className="w-full h-[340px] block rounded cursor-crosshair border border-slate-800 bg-[#070B14]"
        aria-label="Cámara de caída libre comparando acumulador discreto LUCT frente a referencia NASA"
      />
      {hoverAltMeters !== null && (
        <div className="pointer-events-none absolute top-2 left-2 bg-slate-950/90 border border-slate-700 px-2 py-1 rounded text-[11px] font-mono tabular-nums text-slate-200">
          h = {(hoverAltMeters / unitSpec.toMeters).toFixed(unitSpec.decimals)} {unitSpec.label}
        </div>
      )}
    </div>
  );
};

/* =========================================================================
 * 2. GRÁFICO SVG COMPARATIVO DE CAÍDA LIBRE (y(t), v(t), a(t))
 * ========================================================================= */
interface DropComparisonChartSvgProps {
  dropState: DropContainerState;
  mapping: PlanetMirrorMapping;
  unit: UnitStandardId;
  mode: DropChartMode;
}

export const DropComparisonChartSvg: React.FC<DropComparisonChartSvgProps> = ({
  dropState,
  mapping,
  unit,
  mode,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const unitSpec = UNIT_STANDARDS[unit];

  const hist = dropState.history;
  const stride = Math.max(1, Math.floor(hist.length / 90));
  const points: { t: number; luct: number; nasa: number }[] = [];

  const pickVal = (pt: DropContainerState['history'][number]) => {
    if (mode === 'v') {
      return {
        luct: pt.vLuctMps / unitSpec.toMeters,
        nasa: pt.vClassMps / unitSpec.toMeters,
      };
    }
    if (mode === 'a') {
      return {
        luct: mapping.gLuctSI / unitSpec.toMeters,
        nasa: mapping.gNasaSI / unitSpec.toMeters,
      };
    }
    return {
      luct: pt.yLuctMeters / unitSpec.toMeters,
      nasa: pt.yClassMeters / unitSpec.toMeters,
    };
  };

  for (let i = 0; i < hist.length; i += stride) {
    const v = pickVal(hist[i]);
    points.push({ t: hist[i].tSec, luct: v.luct, nasa: v.nasa });
  }
  const lastSample = hist[hist.length - 1];
  if (points.length === 0 || points[points.length - 1].t !== lastSample.tSec) {
    const v = pickVal(lastSample);
    points.push({ t: lastSample.tSec, luct: v.luct, nasa: v.nasa });
  }

  const width = 520;
  const height = 290;
  const pad = { top: 20, right: 18, bottom: 38, left: 62 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const tMax = Math.max(0.5, points[points.length - 1]?.t ?? 1);
  const yMaxRaw = Math.max(
    1e-4,
    ...points.map((p) => Math.max(p.luct, p.nasa)),
    mode === 'y' ? dropState.heightMeters / unitSpec.toMeters : 0
  );
  const yMax = yMaxRaw * 1.1;

  const sx = (t: number) => pad.left + (t / tMax) * plotW;
  const sy = (val: number) => pad.top + (1 - Math.max(0, val) / yMax) * plotH;

  const luctPath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${sx(p.t).toFixed(1)} ${sy(p.luct).toFixed(1)}`)
    .join(' ');
  const nasaPath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${sx(p.t).toFixed(1)} ${sy(p.nasa).toFixed(1)}`)
    .join(' ');

  const yAxisUnit =
    mode === 'v' ? `${unitSpec.label}/s` : mode === 'a' ? `${unitSpec.label}/s²` : unitSpec.label;
  const dec = unit === 'km' ? 4 : 2;
  const activePt = hoverIdx !== null && points[hoverIdx] ? points[hoverIdx] : null;

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const frac = Math.max(0, Math.min(1, (relX - pad.left) / plotW));
    const targetT = frac * tMax;
    let best = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < points.length; i++) {
      const d = Math.abs(points[i].t - targetT);
      if (d < bestDiff) {
        bestDiff = d;
        best = i;
      }
    }
    setHoverIdx(best);
  };

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        onMouseMove={handlePointerMove}
        onMouseLeave={() => setHoverIdx(null)}
        className="w-full h-[290px] block cursor-crosshair select-none"
        role="img"
        aria-label="Curva comparativa entre motor discreto LUCT y referencia clásica NASA"
      >
        {/* Cuadrícula horizontal */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const y = pad.top + frac * plotH;
          const val = yMax * (1 - frac);
          return (
            <g key={frac}>
              <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#1E2D47" strokeWidth="1" />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="#94A3B8"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {val.toFixed(dec)}
              </text>
            </g>
          );
        })}

        {/* Marcas eje X */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const x = pad.left + frac * plotW;
          const tVal = tMax * frac;
          return (
            <g key={frac}>
              <line x1={x} y1={pad.top} x2={x} y2={pad.top + plotH} stroke="#162238" strokeWidth="1" />
              <text
                x={x}
                y={height - 16}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {tVal.toFixed(2)}s
              </text>
            </g>
          );
        })}

        {/* Ejes */}
        <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke="#334155" strokeWidth="1.2" />
        <line x1={pad.left} y1={pad.top + plotH} x2={width - pad.right} y2={pad.top + plotH} stroke="#334155" strokeWidth="1.2" />

        {/* Etiqueta eje Y */}
        <text
          x={14}
          y={pad.top + plotH / 2}
          textAnchor="middle"
          fill="#94A3B8"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
          transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
        >
          {mode === 'v' ? `Velocidad (${yAxisUnit})` : mode === 'a' ? `Aceleración (${yAxisUnit})` : `Altura (${yAxisUnit})`}
        </text>

        {/* Curvas */}
        {points.length > 1 && (
          <>
            <path d={luctPath} fill="none" stroke="#DFAA5B" strokeWidth="2.4" />
            <path d={nasaPath} fill="none" stroke="#7CC4E8" strokeWidth="2" strokeDasharray="6 4" />
          </>
        )}

        {/* Crosshair activo */}
        {activePt && (
          <g>
            <line
              x1={sx(activePt.t)}
              y1={pad.top}
              x2={sx(activePt.t)}
              y2={pad.top + plotH}
              stroke="#64748B"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <circle cx={sx(activePt.t)} cy={sy(activePt.luct)} r="4" fill="#DFAA5B" />
            <circle cx={sx(activePt.t)} cy={sy(activePt.nasa)} r="3.5" fill="#070B14" stroke="#7CC4E8" strokeWidth="2" />
          </g>
        )}
      </svg>

      {/* Leyenda y HUD de inspección */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1 text-[11px] font-mono tabular-nums text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#DFAA5B]">
            <span className="inline-block w-4 h-0.5 bg-[#DFAA5B]" />
            LUCT 53/54 (discreto)
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#7CC4E8]">
            <span className="inline-block w-4 border-t-2 border-dashed border-[#7CC4E8]" />
            Clásica NASA
          </span>
        </div>
        {activePt ? (
          <span className="text-slate-200">
            t={activePt.t.toFixed(2)}s · LUCT={activePt.luct.toFixed(dec)} · NASA={activePt.nasa.toFixed(dec)} {yAxisUnit}
          </span>
        ) : (
          <span>Mueve el cursor sobre la curva para inspeccionar puntos</span>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 3. PLANO ORBITAL 2D POR IMPEDANCIA (INTEGRACIÓN VELOCITY-VERLET)
 * ========================================================================= */
interface OrbitImpedanceCanvasProps {
  orbitState: OrbitSimState;
  regime: OrbitRegimeReport;
}

export const OrbitImpedanceCanvas: React.FC<OrbitImpedanceCanvasProps> = ({
  orbitState,
  regime,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cursorAU, setCursorAU] = useState<{ x: number; y: number; r: number } | null>(null);

  const maxExtentAU = Math.max(
    2.2,
    orbitState.radiusInitAU * 1.85,
    Math.min(5.2, orbitState.rMax * 1.18)
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 360;
    const h = canvas.clientHeight || 360;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#070B14';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const scale = (Math.min(w, h) * 0.44) / maxExtentAU;

    // Retícula polar
    ctx.strokeStyle = '#18243A';
    ctx.lineWidth = 1;
    for (let ring = 1; ring <= 4; ring++) {
      const rAU = (maxExtentAU / 4) * ring;
      ctx.beginPath();
      ctx.arc(cx, cy, rAU * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ejes cartesianos
    ctx.beginPath();
    ctx.moveTo(cx, 12);
    ctx.lineTo(cx, h - 12);
    ctx.moveTo(12, cy);
    ctx.lineTo(w - 12, cy);
    ctx.stroke();

    // Anillo de referencia R₀
    ctx.strokeStyle = '#384D73';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, orbitState.radiusInitAU * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Radio de captura central
    const rCapture = 0.065 * Math.cbrt(orbitState.massSun);
    ctx.fillStyle = 'rgba(242, 116, 116, 0.22)';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(9, rCapture * scale), 0, Math.PI * 2);
    ctx.fill();

    // Masa central M
    const starR = 6.5 + Math.cbrt(orbitState.massSun) * 4.5;
    ctx.fillStyle = '#DFAA5B';
    ctx.beginPath();
    ctx.arc(cx, cy, starR, 0, Math.PI * 2);
    ctx.fill();

    const trailColor =
      regime.code === 'coupled'
        ? '#52D19C'
        : regime.code === 'decay'
          ? '#F27474'
          : regime.code === 'escape'
            ? '#E07A5F'
            : '#7CC4E8';

    // Traza de órbita
    if (orbitState.trail.length > 1) {
      ctx.strokeStyle = trailColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < orbitState.trail.length; i++) {
        const px = cx + orbitState.trail[i].x * scale;
        const py = cy - orbitState.trail[i].y * scale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Radio vector + cuerpo + vector velocidad
    const bx = cx + orbitState.x * scale;
    const by = cy - orbitState.y * scale;

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(bx, by);
    ctx.stroke();

    if (!orbitState.collapsed) {
      const vScale = 4.0;
      ctx.strokeStyle = '#DFAA5B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + orbitState.vx * vScale, by - orbitState.vy * vScale);
      ctx.stroke();

      ctx.fillStyle = trailColor;
      ctx.beginPath();
      ctx.arc(bx, by, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F2ECE1';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Pie de escala
    ctx.fillStyle = '#94A3B8';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      `R0=${orbitState.radiusInitAU.toFixed(2)} UA · M=${orbitState.massSun.toFixed(2)} M☉`,
      12,
      h - 12
    );

    ctx.restore();
  }, [orbitState, regime, maxExtentAU]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const scale = (Math.min(rect.width, rect.height) * 0.44) / maxExtentAU;
    const xAU = (e.clientX - rect.left - cx) / scale;
    const yAU = -(e.clientY - rect.top - cy) / scale;
    setCursorAU({ x: xAU, y: yAU, r: Math.hypot(xAU, yAU) });
  };

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setCursorAU(null)}
        className="w-full h-[360px] block rounded cursor-crosshair border border-slate-800 bg-[#070B14]"
        aria-label="Plano orbital integrado por Velocity-Verlet para contrastar R·v² = G·M"
      />
      {cursorAU && (
        <div className="pointer-events-none absolute top-2 left-2 bg-slate-950/90 border border-slate-700 px-2 py-1 rounded text-[11px] font-mono tabular-nums text-slate-200">
          x={cursorAU.x.toFixed(2)} · y={cursorAU.y.toFixed(2)} · r={cursorAU.r.toFixed(2)} UA
        </div>
      )}
    </div>
  );
};

/* =========================================================================
 * 4. GRÁFICO SVG DE RADIO r(t) E IMPEDANCIA INSTANTÁNEA Z(t)
 * ========================================================================= */
interface OrbitSeriesChartSvgProps {
  orbitState: OrbitSimState;
  showTollBand: boolean;
}

export const OrbitSeriesChartSvg: React.FC<OrbitSeriesChartSvgProps> = ({
  orbitState,
  showTollBand,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const series = orbitState.series;

  const width = 520;
  const height = 290;
  const pad = { top: 20, right: 18, bottom: 38, left: 54 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const tMin = series[0]?.t ?? 0;
  const tMax = Math.max(tMin + 0.1, series[series.length - 1]?.t ?? 1);
  const yMax = Math.max(
    2.2,
    ...series.map((p) => Math.max(p.r, Math.min(3.5, p.zRatio)))
  ) * 1.08;

  const sx = (t: number) => pad.left + ((t - tMin) / Math.max(1e-6, tMax - tMin)) * plotW;
  const sy = (val: number) => pad.top + (1 - Math.max(0, Math.min(yMax, val)) / yMax) * plotH;

  const rPath = series
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${sx(p.t).toFixed(1)} ${sy(p.r).toFixed(1)}`)
    .join(' ');
  const zPath = series
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${sx(p.t).toFixed(1)} ${sy(p.zRatio).toFixed(1)}`)
    .join(' ');

  const activePt = hoverIdx !== null && series[hoverIdx] ? series[hoverIdx] : null;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (series.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const frac = Math.max(0, Math.min(1, (relX - pad.left) / plotW));
    const idx = Math.round(frac * (series.length - 1));
    setHoverIdx(Math.max(0, Math.min(series.length - 1, idx)));
  };

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
        className="w-full h-[290px] block cursor-crosshair select-none"
        role="img"
        aria-label="Evolución temporal del radio orbital r(t) y la razón de impedancia (r·v²)/(G·M)"
      >
        {/* Cuadrícula Y */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const y = pad.top + frac * plotH;
          const val = yMax * (1 - frac);
          return (
            <g key={frac}>
              <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#1E2D47" strokeWidth="1" />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="#94A3B8"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {val.toFixed(2)}
              </text>
            </g>
          );
        })}

        {/* Línea de acoplamiento exacto Z = 1,00 */}
        <line
          x1={pad.left}
          y1={sy(1.0)}
          x2={width - pad.right}
          y2={sy(1.0)}
          stroke="#52D19C"
          strokeWidth="1"
          strokeDasharray="4 4"
          opacity="0.7"
        />

        {/* Banda visual de peaje 3/1001 alrededor de Z = 1,00 */}
        {showTollBand && (
          <rect
            x={pad.left}
            y={sy(1.03)}
            width={plotW}
            height={Math.max(4, sy(0.97) - sy(1.03))}
            fill="#52D19C"
            opacity="0.09"
          />
        )}

        {/* Marcas eje X */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const x = pad.left + frac * plotW;
          const tVal = tMin + frac * (tMax - tMin);
          return (
            <g key={frac}>
              <line x1={x} y1={pad.top} x2={x} y2={pad.top + plotH} stroke="#162238" strokeWidth="1" />
              <text
                x={x}
                y={height - 16}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {tVal.toFixed(2)}a
              </text>
            </g>
          );
        })}

        {/* Ejes */}
        <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke="#334155" strokeWidth="1.2" />
        <line x1={pad.left} y1={pad.top + plotH} x2={width - pad.right} y2={pad.top + plotH} stroke="#334155" strokeWidth="1.2" />

        {/* Curvas */}
        {series.length > 1 && (
          <>
            <path d={rPath} fill="none" stroke="#7CC4E8" strokeWidth="2.2" />
            <path d={zPath} fill="none" stroke="#DFAA5B" strokeWidth="2.2" />
          </>
        )}

        {/* Crosshair */}
        {activePt && (
          <g>
            <line
              x1={sx(activePt.t)}
              y1={pad.top}
              x2={sx(activePt.t)}
              y2={pad.top + plotH}
              stroke="#64748B"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <circle cx={sx(activePt.t)} cy={sy(activePt.r)} r="3.8" fill="#7CC4E8" />
            <circle cx={sx(activePt.t)} cy={sy(activePt.zRatio)} r="3.8" fill="#DFAA5B" />
          </g>
        )}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1 text-[11px] font-mono tabular-nums text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#7CC4E8]">
            <span className="inline-block w-4 h-0.5 bg-[#7CC4E8]" />
            Radio r(t) [UA]
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#DFAA5B]">
            <span className="inline-block w-4 h-0.5 bg-[#DFAA5B]" />
            Impedancia Z = (r·v²)/(G·M)
          </span>
        </div>
        {activePt ? (
          <span className="text-slate-200">
            t={activePt.t.toFixed(3)}a · r={activePt.r.toFixed(3)} UA · Z={activePt.zRatio.toFixed(4)}
          </span>
        ) : (
          <span>Línea verde: acoplamiento exacto Z = 1,000</span>
        )}
      </div>
    </div>
  );
};
