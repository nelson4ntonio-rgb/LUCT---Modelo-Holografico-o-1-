/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Vista interactiva del Módulo Termodinámico Discreto: Grafito, Diamante y Corindón
 * (Nivel 2.3 Verificado en Silicio / Datos NIST vs Nivel 3 Hipótesis Abierta Eje 6).
 *
 * CERO llamadas a Math.exp() en el renderizado: todas las evaluaciones invocan la LUT
 * de 3972 bytes en punto fijo Q16 (`evalEinstein1ThresholdQ16` / `evalGraphiteAnisotropic2UQ16`).
 */

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Download,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  BOND_STIFFNESS_PREDICTIONS,
  DULONG_PETIT_3R,
  THERMO_CRITERIA,
  THERMO_MATERIALS,
  buildThermoAuditCsv,
  evalEinstein1ThresholdQ16,
  evalGraphiteAnisotropic2UQ16,
  evaluateMaterialAgainstNist,
  evaluateNegativeControlZ6OnGraphite,
  getLutByteFootprint,
  runThermoEinsteinAuditSuite,
  type GraphiteMode,
  type ThermoMaterialId,
} from '../kernel/luct_thermo_einstein_lut';

export const ThermoEinsteinLabSection: React.FC = () => {
  const [materialId, setMaterialId] = useState<ThermoMaterialId>('grafito');
  const [tempK, setTempK] = useState<number>(298.15);
  const [graphiteMode, setGraphiteMode] = useState<GraphiteMode>('anisotropic_2u');
  const [showIsoRefOnGraphite, setShowIsoRefOnGraphite] = useState<boolean>(true);
  const [showC99Code, setShowC99Code] = useState<boolean>(false);
  const [showPointsTable, setShowPointsTable] = useState<boolean>(false);

  const spec = THERMO_MATERIALS[materialId];
  const lutFootprint = useMemo(() => getLutByteFootprint(), []);
  const auditSuite = useMemo(() => runThermoEinsteinAuditSuite(), []);
  const auditPassCount = auditSuite.filter((c) => c.pass).length;
  const negControlZ6 = useMemo(() => evaluateNegativeControlZ6OnGraphite(), []);

  const evalSummary = useMemo(
    () => evaluateMaterialAgainstNist(materialId, graphiteMode),
    [materialId, graphiteMode]
  );

  const graphiteIsoSummary = useMemo(
    () => evaluateMaterialAgainstNist('grafito', 'isotropic_1u'),
    []
  );
  const graphiteAnisoSummary = useMemo(
    () => evaluateMaterialAgainstNist('grafito', 'anisotropic_2u'),
    []
  );

  // Evaluación instantánea en la temperatura del deslizador (solo LUT Q16, 0 Math.exp)
  const cursorEval = useMemo(() => {
    if (materialId === 'grafito' && graphiteMode === 'anisotropic_2u') {
      const aniso = evalGraphiteAnisotropic2UQ16(
        tempK,
        spec.thetaPlanarK ?? 1710,
        spec.thetaAxisZK ?? 480
      );
      return {
        cvJ: aniso.cvJ,
        cvMilliJ: aniso.cvMilliJ,
        fQ16: aniso.fCombinedQ16,
        xLabel: `x_p=${aniso.planar.xReal.toFixed(2)} · x_z=${aniso.axisZ.xReal.toFixed(2)}`,
        idxLabel: `idx_p=${aniso.planar.lutIdx} · idx_z=${aniso.axisZ.lutIdx}`,
      };
    }
    const iso = evalEinstein1ThresholdQ16(spec.thetaIsoK, tempK);
    return {
      cvJ: iso.cvJ,
      cvMilliJ: iso.cvMilliJ,
      fQ16: iso.fQ16,
      xLabel: `x=${iso.xReal.toFixed(3)} (Q16=${iso.xQ16})`,
      idxLabel: `idx=${iso.lutIdx} / 992`,
    };
  }, [materialId, graphiteMode, tempK, spec]);

  // Precomputar curvas de graficación en pasos de 10 K (100..1200 K) usando solo LUT Q16
  const curveSamples = useMemo(() => {
    const out: { t: number; cvMain: number; cvIsoRef: number }[] = [];
    for (let t = 100; t <= 1200; t += 10) {
      const cvIso = evalEinstein1ThresholdQ16(spec.thetaIsoK, t).cvJ;
      const cvMain =
        materialId === 'grafito' && graphiteMode === 'anisotropic_2u'
          ? evalGraphiteAnisotropic2UQ16(t, spec.thetaPlanarK ?? 1710, spec.thetaAxisZK ?? 480).cvJ
          : cvIso;
      out.push({ t, cvMain, cvIsoRef: cvIso });
    }
    return out;
  }, [materialId, graphiteMode, spec]);

  const dropVs3RPct = ((cursorEval.cvJ - DULONG_PETIT_3R) / DULONG_PETIT_3R) * 100;

  // Geometría SVG del gráfico comparativo
  const svgW = 640;
  const svgH = 330;
  const pad = { top: 24, right: 24, bottom: 42, left: 60 };
  const plotW = svgW - pad.left - pad.right;
  const plotH = svgH - pad.top - pad.bottom;
  const tMinAxis = 100;
  const tMaxAxis = 1200;
  const yMaxAxis = 28;

  const sx = (t: number) => pad.left + ((t - tMinAxis) / (tMaxAxis - tMinAxis)) * plotW;
  const sy = (cv: number) => pad.top + (1 - Math.max(0, Math.min(yMaxAxis, cv)) / yMaxAxis) * plotH;

  const mainCurvePath = curveSamples
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${sx(p.t).toFixed(1)} ${sy(p.cvMain).toFixed(1)}`)
    .join(' ');
  const isoRefPath = curveSamples
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${sx(p.t).toFixed(1)} ${sy(p.cvIsoRef).toFixed(1)}`)
    .join(' ');

  const mainStrokeColor =
    materialId === 'grafito'
      ? graphiteMode === 'anisotropic_2u'
        ? '#52D19C'
        : '#F27474'
      : materialId === 'corindon'
        ? '#DFAA5B'
        : '#7CC4E8';

  const mainLegendTextClass =
    materialId === 'grafito'
      ? graphiteMode === 'anisotropic_2u'
        ? 'text-[#52D19C]'
        : 'text-[#F27474]'
      : materialId === 'corindon'
        ? 'text-[#DFAA5B]'
        : 'text-[#7CC4E8]';

  const mainLegendBgClass =
    materialId === 'grafito'
      ? graphiteMode === 'anisotropic_2u'
        ? 'bg-[#52D19C]'
        : 'bg-[#F27474]'
      : materialId === 'corindon'
        ? 'bg-[#DFAA5B]'
        : 'bg-[#7CC4E8]';

  const handleSvgClickOrMove = (e: React.MouseEvent<SVGSVGElement>, force: boolean) => {
    if (!force && e.buttons !== 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * svgW;
    const frac = Math.max(0, Math.min(1, (relX - pad.left) / plotW));
    const rawT = tMinAxis + frac * (tMaxAxis - tMinAxis);
    const snapped = Math.round(rawT / 10) * 10;
    setTempK(Math.max(100, Math.min(1200, snapped)));
  };

  const handleDownloadCsv = () => {
    const csv = buildThermoAuditCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'curvas_einstein_lut.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Encabezado del Módulo Termodinámico + Delimitación Epistémica */}
      <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#21304D]">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#9BA8BF]">
              <span className="text-[#52D19C]">Nivel 2.3 · Verificado en Silicio y Datos NIST</span>
              <span aria-hidden="true">·</span>
              <span>LUT Einstein {lutFootprint.totalBytes} bytes (Q16)</span>
              <span aria-hidden="true">·</span>
              <span>Cero exp() en ruta caliente</span>
            </div>
            <h2 className="mt-1.5 text-xl sm:text-2xl font-semibold text-[#F2ECE1] [text-wrap:balance]">
              Termodinámica Discreta: Corindón, Grafito y Diamante
            </h2>
            <p className="mt-1.5 text-sm text-[#9BA8BF] leading-relaxed">
              Contraste en tiempo real de una tabla entera Q16 de 3972 bytes frente a mediciones oficiales NIST SRM 720, NIST-JANAF y CODATA, mostrando cómo la geometría de la red cristalina gobierna la capacidad calorífica por encima del número atómico aislado.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#F2ECE1] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#7CC4E8]" />
            <span>Descargar curvas_einstein_lut.csv</span>
          </button>
        </div>

        {/* Criterio de Acierto y Refutación Declarado ANTES de la Prueba */}
        <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="space-y-0.5">
            <div className="text-[#7CC4E8]">
              Criterio de acierto y refutación fijado a priori (Ficha de Puente)
            </div>
            <div className="text-[#CBD5E1] tabular-nums">
              Conforme si RMS &le; {THERMO_CRITERIA.maxCurveRmsPct.toFixed(1)}% frente a NIST · Error máx. tabla F(x) &le; 5,0×10⁻⁴ · θ, θ_p y θ_z son parámetros físicos calibrados de la red
            </div>
          </div>
          <div className="font-semibold tabular-nums">
            {evalSummary.passesCriteria ? (
              <span className="inline-flex items-center gap-1.5 text-[#52D19C]">
                <CheckCircle2 className="w-4 h-4" />
                <span>CONFORME · RMS {evalSummary.rmsPct.toFixed(2)}%</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[#F27474]">
                <XCircle className="w-4 h-4" />
                <span>FALLA / REFUTADO · RMS {evalSummary.rmsPct.toFixed(2)}%</span>
              </span>
            )}
          </div>
        </div>

        {/* Consola Asimétrica: Panel de Control + Gráfico NIST Comparativo */}
        <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-6 items-start">
          {/* Columna Izquierda: Controles del Experimento */}
          <div className="space-y-4">
            {/* 1. Selector de Material */}
            <div>
              <div className="flex items-center justify-between text-xs font-mono text-[#9BA8BF] mb-1.5">
                <span>1. Selector de material</span>
                <span className="text-[#7CC4E8]">{spec.formula}</span>
              </div>
              <div className="space-y-1.5">
                {(['corindon', 'grafito', 'diamante'] as ThermoMaterialId[]).map((id) => {
                  const m = THERMO_MATERIALS[id];
                  const active = materialId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setMaterialId(id);
                        if (id === 'diamante') setTempK(298.15);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#17243C] border-[#DFAA5B] text-[#F2ECE1]'
                          : 'bg-[#0A101D] border-[#21304D] text-[#CBD5E1] hover:bg-[#17243C]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="font-semibold">{m.name}</span>
                        <span className={active ? 'text-[#DFAA5B]' : 'text-[#9BA8BF]'}>
                          {m.formula}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[#9BA8BF] mt-0.5">{m.source}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Interruptor de Geometría para Grafito (Golpe Visual) */}
            {materialId === 'grafito' && (
              <div className="bg-[#0A101D] border border-[#384D73] rounded p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[#DFAA5B]">Geometría del Grafito (sp²)</span>
                  <span className="text-[#9BA8BF]">2/3 vs 1/3</span>
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  <button
                    type="button"
                    aria-pressed={graphiteMode === 'isotropic_1u'}
                    onClick={() => setGraphiteMode('isotropic_1u')}
                    className={`w-full text-left px-3 py-2 rounded border text-xs font-mono cursor-pointer transition-colors ${
                      graphiteMode === 'isotropic_1u'
                        ? 'bg-[#2D1418] border-[#F27474] text-[#F27474] font-semibold'
                        : 'bg-[#0E1626] border-[#21304D] text-[#CBD5E1] hover:bg-[#17243C]'
                    }`}
                  >
                    <div>Modo 1 · 1 Umbral Isótropo (θ = 1081 K)</div>
                    <div className="text-[11px] opacity-85 mt-0.5 tabular-nums">
                      RMS = {graphiteIsoSummary.rmsPct.toFixed(2)}% → Falla / Refutado
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-pressed={graphiteMode === 'anisotropic_2u'}
                    onClick={() => setGraphiteMode('anisotropic_2u')}
                    className={`w-full text-left px-3 py-2 rounded border text-xs font-mono cursor-pointer transition-colors ${
                      graphiteMode === 'anisotropic_2u'
                        ? 'bg-[#0F2A24] border-[#52D19C] text-[#52D19C] font-semibold'
                        : 'bg-[#0E1626] border-[#21304D] text-[#CBD5E1] hover:bg-[#17243C]'
                    }`}
                  >
                    <div>Modo 2 · 2 Umbrales (2/3 θ_p=1710 K + 1/3 θ_z=480 K)</div>
                    <div className="text-[11px] opacity-85 mt-0.5 tabular-nums">
                      RMS = {graphiteAnisoSummary.rmsPct.toFixed(2)}% → Conforme
                    </div>
                  </button>
                </div>

                {graphiteMode === 'anisotropic_2u' && (
                  <label className="flex items-center gap-2 text-[11px] font-mono text-[#9BA8BF] cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={showIsoRefOnGraphite}
                      onChange={(e) => setShowIsoRefOnGraphite(e.target.checked)}
                      className="accent-[#F27474] cursor-pointer"
                    />
                    <span>Superponer curva fallida de 1 umbral (referencia roja)</span>
                  </label>
                )}
              </div>
            )}

            {/* 3. Deslizador de Temperatura (100–1200 K, paso 10 K) */}
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono">
                <label htmlFor="thermo-temp-slider" className="text-[#9BA8BF]">
                  Temperatura absoluta (T)
                </label>
                <span className="text-[#DFAA5B] font-semibold tabular-nums">
                  {tempK.toFixed(tempK === 298.15 ? 2 : 0)} K
                </span>
              </div>
              <input
                id="thermo-temp-slider"
                type="range"
                min={100}
                max={1200}
                step={10}
                value={Math.round(tempK / 10) * 10}
                onChange={(e) => setTempK(Number(e.target.value))}
                className="w-full accent-[#DFAA5B] cursor-pointer"
              />
              <div className="flex flex-wrap gap-1.5">
                {[100, 298.15, 500, 800, 1000, 1200].map((presetT) => (
                  <button
                    key={presetT}
                    type="button"
                    onClick={() => setTempK(presetT)}
                    className={`min-h-[30px] px-2 py-0.5 rounded border text-[11px] font-mono tabular-nums cursor-pointer ${
                      Math.abs(tempK - presetT) < 0.5
                        ? 'bg-[#17243C] border-[#DFAA5B] text-[#DFAA5B]'
                        : 'bg-[#0E1626] border-[#21304D] text-[#9BA8BF] hover:text-[#F2ECE1]'
                    }`}
                  >
                    {presetT === 298.15 ? '298,15 K' : `${presetT} K`}
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Registro de Ruta Caliente Q16 (Sin exp() ni coma flotante) */}
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 font-mono text-xs space-y-1 tabular-nums">
              <div className="text-[#7CC4E8] text-[11px]">
                Lectura LUT Q16 en vivo (O(1) branchless)
              </div>
              <div className="text-[#F2ECE1]">
                ein_cv_mJ = <span className="text-[#DFAA5B]">{cursorEval.cvMilliJ}</span> mJ/(mol·K)
              </div>
              <div className="text-[#CBD5E1]">{cursorEval.xLabel}</div>
              <div className="text-[#CBD5E1]">
                {cursorEval.idxLabel} · F_q16 = {cursorEval.fQ16} / 65535
              </div>
              <div className="text-[#9BA8BF]">
                Brecha frente a 3R: {dropVs3RPct.toFixed(1)}%
              </div>
            </div>

            {/* Aviso explícito de parámetros calibrados */}
            <div className="bg-[#0E1626] border border-[#21304D] rounded p-3 text-[11px] text-[#9BA8BF] leading-relaxed">
              <strong className="text-[#CBD5E1] font-mono block mb-1">
                Declaración de calibración física
              </strong>
              Los umbrales θ ({spec.thetaIsoK} K
              {spec.thetaPlanarK ? `, θ_p = ${spec.thetaPlanarK} K, θ_z = ${spec.thetaAxisZK} K` : ''})
              son parámetros físicos calibrados según la rigidez elástica de cada red cristalina, no constantes derivadas sin calibración.
            </div>
          </div>

          {/* Escenario Principal: 4 KPIs + Gráfico SVG + Anomalía Diamante */}
          <div className="space-y-4 min-w-0">
            {/* 4 KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              <div className="bg-[#0E1626] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] font-mono text-[#9BA8BF]">Cv(T) · LUT 3972B</div>
                <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#DFAA5B]">
                  {cursorEval.cvJ.toFixed(3)}{' '}
                  <span className="text-xs font-normal text-[#9BA8BF]">J/(mol·K)</span>
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-[#9BA8BF]">
                  Entero: {cursorEval.cvMilliJ} mJ/(mol·K)
                </div>
              </div>

              <div className="bg-[#0E1626] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] font-mono text-[#9BA8BF]">Techo Dulong–Petit (3R)</div>
                <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#7CC4E8]">
                  {DULONG_PETIT_3R.toFixed(4)}{' '}
                  <span className="text-xs font-normal text-[#9BA8BF]">J/(mol·K)</span>
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-[#9BA8BF]">
                  Caída actual: {dropVs3RPct.toFixed(1)}%
                </div>
              </div>

              <div className="bg-[#0E1626] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] font-mono text-[#9BA8BF]">Error RMS vs NIST</div>
                <div
                  className={`mt-1 text-xl font-mono font-semibold tabular-nums ${
                    evalSummary.passesCriteria ? 'text-[#52D19C]' : 'text-[#F27474]'
                  }`}
                >
                  {evalSummary.rmsPct.toFixed(2)}%
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-[#9BA8BF]">
                  {spec.debyeRefRmsPct !== undefined
                    ? `Debye clásico: ${spec.debyeRefRmsPct.toFixed(1)}%`
                    : 'Umbral máx: 5,00%'}
                </div>
              </div>

              <div className="bg-[#0E1626] border border-[#21304D] rounded p-3.5">
                <div className="text-[11px] font-mono text-[#9BA8BF]">Huella LUT en Silicio</div>
                <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#F2ECE1]">
                  {lutFootprint.totalBytes}{' '}
                  <span className="text-xs font-normal text-[#9BA8BF]">bytes</span>
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-[#9BA8BF]">
                  1986 B base + 1986 B pend.
                </div>
              </div>
            </div>

            {/* Gráfico Científico Interactivo SVG */}
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-[#7CC4E8]">
                  Capacidad calorífica molar Cv(T) · {spec.name} ({evalSummary.modeLabel})
                </span>
                <span className="text-[#9BA8BF] tabular-nums">
                  Haz clic o arrastra sobre el gráfico para mover T
                </span>
              </div>

              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                onClick={(e) => handleSvgClickOrMove(e, true)}
                onMouseMove={(e) => handleSvgClickOrMove(e, false)}
                className="w-full h-[320px] block cursor-crosshair select-none"
                role="img"
                aria-label={`Curva térmica LUT 3972B comparada contra datos NIST para ${spec.name}`}
              >
                {/* Cuadrícula horizontal */}
                {[0, 5, 10, 15, 20, 25].map((v) => {
                  const y = sy(v);
                  return (
                    <g key={v}>
                      <line
                        x1={pad.left}
                        y1={y}
                        x2={svgW - pad.right}
                        y2={y}
                        stroke="#1A2740"
                        strokeWidth="1"
                      />
                      <text
                        x={pad.left - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        fill="#94A3B8"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {v}
                      </text>
                    </g>
                  );
                })}

                {/* Cuadrícula vertical */}
                {[100, 300, 500, 700, 900, 1100, 1200].map((tMark) => {
                  const x = sx(tMark);
                  return (
                    <g key={tMark}>
                      <line
                        x1={x}
                        y1={pad.top}
                        x2={x}
                        y2={pad.top + plotH}
                        stroke="#142034"
                        strokeWidth="1"
                      />
                      <text
                        x={x}
                        y={svgH - 16}
                        textAnchor="middle"
                        fill="#94A3B8"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {tMark} K
                      </text>
                    </g>
                  );
                })}

                {/* Ejes */}
                <line
                  x1={pad.left}
                  y1={pad.top}
                  x2={pad.left}
                  y2={pad.top + plotH}
                  stroke="#384D73"
                  strokeWidth="1.2"
                />
                <line
                  x1={pad.left}
                  y1={pad.top + plotH}
                  x2={svgW - pad.right}
                  y2={pad.top + plotH}
                  stroke="#384D73"
                  strokeWidth="1.2"
                />

                {/* Etiqueta eje Y */}
                <text
                  x={15}
                  y={pad.top + plotH / 2}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  transform={`rotate(-90 15 ${pad.top + plotH / 2})`}
                >
                  Cv [J/(mol·K)]
                </text>

                {/* Línea horizontal clásica Dulong–Petit 3R = 24,9434 */}
                <line
                  x1={pad.left}
                  y1={sy(DULONG_PETIT_3R)}
                  x2={svgW - pad.right}
                  y2={sy(DULONG_PETIT_3R)}
                  stroke="#7CC4E8"
                  strokeWidth="1.3"
                  strokeDasharray="6 4"
                />
                <text
                  x={svgW - pad.right - 4}
                  y={sy(DULONG_PETIT_3R) - 6}
                  textAnchor="end"
                  fill="#7CC4E8"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  Dulong–Petit 3R = 24,9434 J/(mol·K)
                </text>

                {/* Superposición opcional de curva roja fallida (Grafito 1 umbral) */}
                {materialId === 'grafito' &&
                  graphiteMode === 'anisotropic_2u' &&
                  showIsoRefOnGraphite && (
                    <path
                      d={isoRefPath}
                      fill="none"
                      stroke="#F27474"
                      strokeWidth="1.6"
                      strokeDasharray="5 4"
                      opacity="0.72"
                    />
                  )}

                {/* Curva principal LUT Q16 */}
                <path
                  d={mainCurvePath}
                  fill="none"
                  stroke={mainStrokeColor}
                  strokeWidth="2.6"
                  strokeDasharray={
                    materialId === 'grafito' && graphiteMode === 'isotropic_1u' ? '6 4' : undefined
                  }
                />

                {/* Puntos experimentales NIST / CODATA */}
                {spec.points.map((pt) => (
                  <g key={pt.tempK}>
                    <circle
                      cx={sx(pt.tempK)}
                      cy={sy(pt.cpExp)}
                      r={materialId === 'diamante' ? 5.5 : 4}
                      fill="#0A101D"
                      stroke="#F2ECE1"
                      strokeWidth="2"
                    />
                  </g>
                ))}

                {/* Anotación especial del punto singular del Diamante (298,15 K · -75,5%) */}
                {materialId === 'diamante' && (
                  <g>
                    <line
                      x1={sx(298.15)}
                      y1={sy(DULONG_PETIT_3R)}
                      x2={sx(298.15)}
                      y2={sy(6.115)}
                      stroke="#DFAA5B"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={sx(298.15) + 10}
                      y={sy(14.5)}
                      fill="#DFAA5B"
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      −75,5% vs 3R (CODATA 298 K: 6,115)
                    </text>
                  </g>
                )}

                {/* Cursor vertical de temperatura activa */}
                <line
                  x1={sx(tempK)}
                  y1={pad.top}
                  x2={sx(tempK)}
                  y2={pad.top + plotH}
                  stroke="#DFAA5B"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                <circle cx={sx(tempK)} cy={sy(cursorEval.cvJ)} r="5" fill="#DFAA5B" />
              </svg>

              {/* Leyenda limpia */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#9BA8BF] pt-1 border-t border-[#1A2740]">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 text-[#F2ECE1]">
                    <span className="inline-block w-2.5 h-2.5 rounded-full border-2 border-[#F2ECE1]" />
                    Datos NIST / CODATA ({spec.points.length} pts)
                  </span>
                  <span className={`inline-flex items-center gap-1.5 ${mainLegendTextClass}`}>
                    <span className={`inline-block w-4 h-0.5 ${mainLegendBgClass}`} />
                    Curva LUT 3972B activa
                  </span>
                  {materialId === 'grafito' &&
                    graphiteMode === 'anisotropic_2u' &&
                    showIsoRefOnGraphite && (
                      <span className="inline-flex items-center gap-1.5 text-[#F27474]">
                        <span className="inline-block w-4 border-t-2 border-dashed border-[#F27474]" />
                        1 umbral isótropo (fallo {graphiteIsoSummary.rmsPct.toFixed(1)}%)
                      </span>
                    )}
                </div>
                <span className="text-[#DFAA5B] tabular-nums">
                  Cursor: T={tempK.toFixed(tempK === 298.15 ? 2 : 0)} K → {cursorEval.cvJ.toFixed(3)} J/(mol·K)
                </span>
              </div>
            </div>

            {/* Nota de límite declarado del material activo */}
            <div className="bg-[#0E1626] border border-[#21304D] rounded p-3.5 text-xs text-[#CBD5E1] flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#DFAA5B] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-mono text-[#DFAA5B]">
                  Alcance y límites declarados ({spec.name})
                </div>
                <p className="text-[#9BA8BF] leading-relaxed">{spec.declaredLimitNote}</p>
              </div>
            </div>

            {/* Bloque especial para Diamante: Anomalía Z=6 y Predicción Si → C / Ge */}
            {materialId === 'diamante' && (
              <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-[#7CC4E8]">
                    Predicción por rigidez de enlace θ ∝ √(E_enlace / (m · r²)) calibrada solo con Silicio
                  </span>
                  <span className="text-[#9BA8BF]">
                    Control negativo Z=6 en Grafito: RMS {negControlZ6.rmsPct.toFixed(1)}% (refutado)
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                    <thead>
                      <tr className="border-b border-[#21304D] text-[#9BA8BF]">
                        <th className="py-2 pr-3">Material</th>
                        <th className="py-2 px-3">Rol</th>
                        <th className="py-2 px-3 text-right">θ_pred (K)</th>
                        <th className="py-2 px-3 text-right">Cp pred. 298 K</th>
                        <th className="py-2 px-3 text-right">Cp obs. 298 K</th>
                        <th className="py-2 pl-3 text-right">Error %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {BOND_STIFFNESS_PREDICTIONS.map((row) => (
                        <tr key={row.material} className="border-b last:border-b-0 border-[#1A2740]">
                          <td className="py-2 pr-3 text-[#F2ECE1]">{row.material}</td>
                          <td className="py-2 px-3 text-[#9BA8BF]">{row.role}</td>
                          <td className="py-2 px-3 text-right text-[#7CC4E8]">{row.thetaPredK}</td>
                          <td className="py-2 px-3 text-right text-[#DFAA5B]">
                            {row.cp298Pred.toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right text-[#CBD5E1]">
                            {row.cp298Obs.toFixed(3)}
                          </td>
                          <td className="py-2 pl-3 text-right text-[#52D19C]">
                            +{row.errorPct.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] text-[#9BA8BF] leading-relaxed">
                  <strong>Separación Nivel 2.3 vs Nivel 3:</strong> en física estándar la caída de −75,5% del Diamante responde a enlaces covalentes tetraédricos sp³ cortos (154 pm, θ = 1309 K); la lectura del «Eje 6» queda acotada como hipótesis abierta de Nivel 3 sin postular impedancias infinitas ni sustituir la cuantización de fonones.
                </p>
              </div>
            )}

            {/* Desplegable: Tabla punto por punto NIST vs LUT */}
            <div className="bg-[#0E1626] border border-[#21304D] rounded">
              <button
                type="button"
                onClick={() => setShowPointsTable((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-mono text-[#7CC4E8] cursor-pointer"
              >
                <span>
                  Ver tabla completa de contraste punto a punto ({spec.points.length} puntos {spec.source})
                </span>
                {showPointsTable ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showPointsTable && (
                <div className="px-4 pb-4 overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                    <thead>
                      <tr className="border-b border-[#21304D] text-[#9BA8BF]">
                        <th className="py-2 pr-3">T (K)</th>
                        <th className="py-2 px-3 text-right">Cp NIST/CODATA</th>
                        <th className="py-2 px-3 text-right">Cv LUT Q16</th>
                        <th className="py-2 pl-3 text-right">Error rel. %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {evalSummary.pointComparisons.map((pt) => (
                        <tr
                          key={pt.tempK}
                          onClick={() => setTempK(pt.tempK)}
                          className="border-b last:border-b-0 border-[#1A2740] hover:bg-[#17243C]/60 cursor-pointer"
                        >
                          <td className="py-1.5 pr-3 text-[#F2ECE1]">{pt.tempK.toFixed(2)}</td>
                          <td className="py-1.5 px-3 text-right text-[#7CC4E8]">
                            {pt.cpExp.toFixed(3)}
                          </td>
                          <td className="py-1.5 px-3 text-right text-[#DFAA5B]">
                            {pt.cvCalc.toFixed(3)}
                          </td>
                          <td
                            className={`py-1.5 pl-3 text-right ${
                              Math.abs(pt.relErrPct) <= 5.0 ? 'text-[#52D19C]' : 'text-[#F27474]'
                            }`}
                          >
                            {pt.relErrPct >= 0 ? '+' : ''}
                            {pt.relErrPct.toFixed(2)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Desplegable: Código C99 de Referencia */}
            <div className="bg-[#0E1626] border border-[#21304D] rounded">
              <button
                type="button"
                onClick={() => setShowC99Code((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-mono text-[#7CC4E8] cursor-pointer"
              >
                <span>Inspeccionar núcleo C99 `luct_einstein_F_q16` (3972 bytes, branchless O(1))</span>
                {showC99Code ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showC99Code && (
                <pre className="px-4 pb-4 text-[11px] font-mono text-[#CBD5E1] overflow-x-auto leading-relaxed">
                  {`static uint16_t EINSTEIN_LUT_BASE[993];   /* 1986 bytes */
static int16_t  EINSTEIN_LUT_SLOPE[993];  /* 1986 bytes -> total = 3972 bytes */

static inline uint16_t luct_einstein_F_q16(uint32_t x_q16) {
    uint32_t scaled   = (uint32_t)(((uint64_t)x_q16 * 992u) >> 4);
    uint32_t idx      = scaled >> 16;
    uint32_t frac     = scaled & 0xFFFFu;
    uint32_t oob      = (uint32_t)(idx >= 992u);
    uint32_t safe_idx = idx * (1u - oob) + 992u * oob;
    int32_t  interp   = (int32_t)EINSTEIN_LUT_BASE[safe_idx]
                      + (((int32_t)EINSTEIN_LUT_SLOPE[safe_idx] * (int32_t)frac) >> 16);
    return (uint16_t)((uint32_t)interp * (1u - oob));
}`}
                </pre>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Panel de Auditoría: Ficha de Puente de 5 Campos + Autopruebas 5/5 */}
      <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#21304D]">
          <h3 className="text-base font-semibold text-[#F2ECE1]">
            Auditoría en Silicio y Ficha de Puente (Nivel 2.3)
          </h3>
          <span
            className={`text-xs font-mono tabular-nums ${
              auditPassCount === auditSuite.length ? 'text-[#52D19C]' : 'text-[#F27474]'
            }`}
          >
            Controles verificados: {auditPassCount}/{auditSuite.length}
          </span>
        </div>

        <div className="overflow-x-auto border border-[#21304D] rounded bg-[#0A101D]">
          <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
            <thead>
              <tr className="bg-[#0E1626] text-[#9BA8BF] border-b border-[#21304D]">
                <th className="py-2 px-3">Código</th>
                <th className="py-2 px-3">Control verificado</th>
                <th className="py-2 px-3">Resultado medido</th>
                <th className="py-2 px-3 text-right">Estado</th>
              </tr>
            </thead>
            <tbody>
              {auditSuite.map((chk) => (
                <tr key={chk.id} className="border-b last:border-b-0 border-[#1A2740]">
                  <td className="py-2 px-3 text-[#7CC4E8] whitespace-nowrap">{chk.id}</td>
                  <td className="py-2 px-3 text-[#F2ECE1]">{chk.label}</td>
                  <td className="py-2 px-3 text-[#CBD5E1]">{chk.detail}</td>
                  <td className="py-2 px-3 text-right whitespace-nowrap">
                    {chk.pass ? (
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
      </section>
    </div>
  );
};
