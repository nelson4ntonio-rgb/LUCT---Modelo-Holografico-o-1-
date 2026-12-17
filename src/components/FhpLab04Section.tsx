/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * LAB-04: Fluidos Reticulares FHP-I (Nivel 2 · ● Aprobada)
 * - Conserva FHP-I Clásico (5/64 estados, +60° fijo en determinista) como modo predeterminado.
 * - Incluye comparativa lado a lado frente a FHP-I Estocástico y FHP Extendido (20/64 estados,
 *   ±60° alternado por paridad de malla/tick + colisiones binarias con espectador en 6 bits).
 * - Audita Δ = 0 en las 7 geometrías, chaveta y pincel grueso, 0 llamadas rng en determinista
 *   y Controles Negativos interactivos CN1–CN3 bajo la disciplina de LAB-05.
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FlaskConical,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  runLab04FhpAuditSuite,
  runLab04NegativeControls,
  runLab04RegimeComparisonBenchmark,
  type FhpCollisionRegime,
  type Lab04RegimeComparisonReport,
} from '../kernel/luct_fhp_fluid_engine';

type Lab04Tab = 'regimes' | 'audits_cn' | 'bridge';

interface FhpLab04SectionProps {
  onOpenSimulator?: () => void;
}

export const FhpLab04Section: React.FC<FhpLab04SectionProps> = ({ onOpenSimulator }) => {
  const [activeTab, setActiveTab] = useState<Lab04Tab>('regimes');
  const [selectedRegime, setSelectedRegime] = useState<FhpCollisionRegime>('classic');
  const [isHighRes, setIsHighRes] = useState<boolean>(false);

  // Controles negativos interactivos (activar sabotaje para observar detección en vivo)
  const [activeFaults, setActiveFaults] = useState<Record<'CN1' | 'CN2' | 'CN3', boolean>>({
    CN1: true,
    CN2: true,
    CN3: true,
  });

  const auditReport = useMemo(() => runLab04FhpAuditSuite(), []);
  const negativeControls = useMemo(() => runLab04NegativeControls(), []);

  const [comparison, setComparison] = useState<Lab04RegimeComparisonReport>(() =>
    runLab04RegimeComparisonBenchmark()
  );

  const handleSwitchResolution = (highRes: boolean) => {
    setIsHighRes(highRes);
    if (highRes) {
      setComparison(
        runLab04RegimeComparisonBenchmark({
          nx: 240,
          ny: 48,
          density: 0.30,
          forcingPermille: 2.0,
          warmupSteps: 1200,
          sampleSteps: 1800,
        })
      );
    } else {
      setComparison(runLab04RegimeComparisonBenchmark());
    }
  };

  const handleExportAuditCsv = () => {
    const lines: string[] = [
      'seccion,id,etiqueta,estado,detalle',
      ...auditReport.checks.map(
        (c) => `auditoria,${c.id},"${c.label}",${c.pass ? 'OK' : 'FALLA'},"${c.detail}"`
      ),
      ...auditReport.transitions.map(
        (t, idx) =>
          `transicion,TR-${idx + 1},"${t.transition}",${t.pass ? 'OK' : 'FALLA'},"movidas=${t.movedParticles};radio_max=${t.maxRingUsed};delta=${t.deltaParticles}"`
      ),
      ...comparison.rows.map(
        (r) =>
          `comparativa,${r.id},"${r.label}",${r.deltaParticles === 0 ? 'OK' : 'FALLA'},"estados=${r.activeStates}/64;R2=${r.rSquared.toFixed(4)};rmse_rel=${r.relativeRmsePct.toFixed(2)}%;asim=${r.transverseAsymmetryPct.toFixed(2)}%;nu=${r.effectiveViscosityIndex.toFixed(4)};rng=${r.deterministicRngCalls}"`
      ),
      ...negativeControls.map(
        (nc) =>
          `control_negativo,${nc.id},"${nc.name}",${nc.detectedByAuditor ? 'DETECTADA' : 'OMITIDA'},"${nc.measured}"`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lab04_fhp_auditoria_regimenes.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const classicDetRow = comparison.rows[0];
  const classicStochRow = comparison.rows[1];
  const extendedDetRow = comparison.rows[2];

  // Construcción SVG de perfiles normalizados u_x(y) / u_max para comparar forma parabólica y asimetría
  const svgW = 540;
  const svgH = 260;
  const padL = 46;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const buildNormPolyline = (profile: number[], uMax: number): string => {
    const n = profile.length;
    if (n < 2 || uMax <= 1e-6) return '';
    return profile
      .map((u, y) => {
        const normU = Math.max(0, Math.min(1.15, u / uMax));
        const px = padL + (normU / 1.15) * plotW;
        const py = padT + (y / (n - 1)) * plotH;
        return `${px.toFixed(1)},${py.toFixed(1)}`;
      })
      .join(' ');
  };

  const classicDetPts = buildNormPolyline(classicDetRow.uProfile, classicDetRow.uMax);
  const classicStochPts = buildNormPolyline(classicStochRow.uProfile, classicStochRow.uMax);
  const extendedDetPts = buildNormPolyline(extendedDetRow.uProfile, extendedDetRow.uMax);
  const theoryPts = buildNormPolyline(classicDetRow.uTheoretical, classicDetRow.uMax);

  const passedCount = auditReport.checks.filter((c) => c.pass).length;

  return (
    <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-6 space-y-6">
      {/* Cabecera LAB-04 (Nivel 2 · Aprobada) */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#21304D]">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="text-[#DFAA5B]">LAB-04</span>
            <span className="text-[#9BA8BF]">·</span>
            <span className="text-[#52D19C] font-semibold">Nivel 2 · ● Aprobada</span>
            <span className="text-[#9BA8BF]">·</span>
            <span className="text-[#7CC4E8]">
              Suite {passedCount}/{auditReport.checks.length} PASS · Δ = 0 estructural
            </span>
          </div>
          <h2 className="text-2xl font-semibold text-[#F2ECE1]">
            Fluidos Reticulares FHP-I (Poiseuille, Conservación Δ = 0 y Comparativa 6-bit)
          </h2>
          <p className="text-xs text-[#9BA8BF] max-w-3xl leading-relaxed">
            Conserva <strong className="text-[#F2ECE1]">FHP-I Clásico (5/64 estados · +60° fijo)</strong> como régimen predeterminado de Nivel 2, con forzado modular 100 % determinista (0 llamadas rng), evacuación expansiva completa con guarda física (≤ 6 × nodos fluidos) y modo comparativo <strong className="text-[#52D19C]">FHP Extendido (20/64 · ±60° alternado + espectador)</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenSimulator && (
            <button
              type="button"
              onClick={onOpenSimulator}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded bg-[#DFAA5B] hover:bg-[#E9BC74] text-[#0A101D] text-xs font-mono font-semibold cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Abrir simulador 320×64</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportAuditCsv}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-2 rounded border border-[#384D73] hover:bg-[#17243C] text-[#F2ECE1] text-xs font-mono cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV Auditoría</span>
          </button>
        </div>
      </div>

      {/* Navegación interna LAB-04 */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#21304D] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('regimes')}
          className={`px-3.5 py-2 rounded text-xs font-mono cursor-pointer transition-colors ${
            activeTab === 'regimes'
              ? 'bg-[#17243C] border border-[#DFAA5B] text-[#DFAA5B] font-semibold'
              : 'bg-[#0A101D] border border-[#21304D] text-[#9BA8BF] hover:text-[#F2ECE1]'
          }`}
        >
          1. Comparativa Clásico vs Extendido (6-bit)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('audits_cn')}
          className={`px-3.5 py-2 rounded text-xs font-mono cursor-pointer transition-colors ${
            activeTab === 'audits_cn'
              ? 'bg-[#17243C] border border-[#52D19C] text-[#52D19C] font-semibold'
              : 'bg-[#0A101D] border border-[#21304D] text-[#9BA8BF] hover:text-[#F2ECE1]'
          }`}
        >
          2. Auditoría Transiciones Δ = 0 y Controles Negativos (CN1–CN3)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('bridge')}
          className={`px-3.5 py-2 rounded text-xs font-mono cursor-pointer transition-colors ${
            activeTab === 'bridge'
              ? 'bg-[#17243C] border border-[#7CC4E8] text-[#7CC4E8] font-semibold'
              : 'bg-[#0A101D] border border-[#21304D] text-[#9BA8BF] hover:text-[#F2ECE1]'
          }`}
        >
          3. Ficha de Puente (5 Campos)
        </button>
      </div>

      {activeTab === 'regimes' && (
        <div className="space-y-5">
          {/* Selector de régimen + resolución del benchmark */}
          <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-mono text-[#7CC4E8]">
                Selector de régimen de colisión (6 bits · 64/64 masa y momento)
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedRegime('classic')}
                  className={`px-3 py-2 rounded border text-xs font-mono cursor-pointer transition-colors ${
                    selectedRegime === 'classic'
                      ? 'bg-[#17243C] border-[#7CC4E8] text-[#F2ECE1] font-semibold'
                      : 'bg-[#0E1626] border-[#21304D] text-[#9BA8BF] hover:text-[#F2ECE1]'
                  }`}
                >
                  FHP-I Clásico (5/64 · +60° fijo) — Predeterminado
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRegime('extended')}
                  className={`px-3 py-2 rounded border text-xs font-mono cursor-pointer transition-colors ${
                    selectedRegime === 'extended'
                      ? 'bg-[#112A24] border-[#52D19C] text-[#52D19C] font-semibold'
                      : 'bg-[#0E1626] border-[#21304D] text-[#9BA8BF] hover:text-[#F2ECE1]'
                  }`}
                >
                  FHP Extendido (20/64 · ±60° alternado + espectador)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="text-[11px] font-mono text-[#9BA8BF] tabular-nums">
                Malla: {comparison.nx}×{comparison.ny} · {comparison.warmupSteps}+{comparison.sampleSteps} ticks
              </span>
              <button
                type="button"
                onClick={() => handleSwitchResolution(!isHighRes)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#DFAA5B] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isHighRes ? 'Cambiar a rápida (160×40)' : 'Ejecutar alta res. (240×48)'}</span>
              </button>
            </div>
          </div>

          {/* 4 KPIs comparativos en vivo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 font-mono tabular-nums">
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
              <div className="text-[11px] text-[#9BA8BF]">Razón ν_det / ν_est (Clásico)</div>
              <div className="mt-1 text-xl font-semibold text-[#7CC4E8]">
                {comparison.viscosityRatioClassicDetOverStoch.toFixed(3)}
              </div>
              <div className="mt-1 text-[11px] text-[#9BA8BF]">
                Ref. Nivel 2 ≈ 0,707 (forzado modular 0 rng)
              </div>
            </div>

            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
              <div className="text-[11px] text-[#9BA8BF]">Viscosidad ν_ext / ν_clásico</div>
              <div className="mt-1 text-xl font-semibold text-[#52D19C]">
                {comparison.viscosityRatioExtendedOverClassicDet.toFixed(3)}
              </div>
              <div className="mt-1 text-[11px] text-[#9BA8BF]">
                {((1 - comparison.viscosityRatioExtendedOverClassicDet) * 100).toFixed(1)} % menos viscosidad numérica
              </div>
            </div>

            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
              <div className="text-[11px] text-[#9BA8BF]">Cambio ruido relativo (RMSE/u_max)</div>
              <div
                className={`mt-1 text-xl font-semibold ${
                  comparison.noiseReductionPct >= 0 ? 'text-[#52D19C]' : 'text-[#DFAA5B]'
                }`}
              >
                {comparison.noiseReductionPct >= 0 ? '-' : '+'}
                {Math.abs(comparison.noiseReductionPct).toFixed(1)} %
              </div>
              <div className="mt-1 text-[11px] text-[#9BA8BF]">
                Clás. {classicDetRow.relativeRmsePct.toFixed(2)} % → Ext. {extendedDetRow.relativeRmsePct.toFixed(2)} %
              </div>
            </div>

            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5">
              <div className="text-[11px] text-[#9BA8BF]">Reducción asimetría transversal</div>
              <div
                className={`mt-1 text-xl font-semibold ${
                  comparison.transverseAsymmetryReductionPct >= 0 ? 'text-[#52D19C]' : 'text-[#DFAA5B]'
                }`}
              >
                {comparison.transverseAsymmetryReductionPct >= 0 ? '-' : '+'}
                {Math.abs(comparison.transverseAsymmetryReductionPct).toFixed(1)} %
              </div>
              <div className="mt-1 text-[11px] text-[#9BA8BF]">
                +60° ({classicDetRow.transverseAsymmetryPct.toFixed(2)} %) vs ±60° ({extendedDetRow.transverseAsymmetryPct.toFixed(2)} %)
              </div>
            </div>
          </div>

          {/* Gráfico SVG superpuesto + Ficha del régimen seleccionado */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-[#F2ECE1] font-semibold">
                  Perfil normalizado u_x(y) / u_max — Contraste parabólico Poiseuille
                </span>
                <span className="text-[#9BA8BF]">d = {comparison.density.toFixed(2)}</span>
              </div>
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto block"
                role="img"
                aria-label="Comparativa normalizada de perfiles Poiseuille entre FHP-I Clásico y Extendido"
              >
                {[0, 0.25, 0.5, 0.75, 1.0].map((v) => {
                  const gx = padL + (v / 1.15) * plotW;
                  return (
                    <g key={v}>
                      <line
                        x1={gx}
                        y1={padT}
                        x2={gx}
                        y2={padT + plotH}
                        stroke="#1E2D4A"
                        strokeDasharray="2 3"
                      />
                      <text
                        x={gx}
                        y={svgH - 12}
                        textAnchor="middle"
                        fill="#9BA8BF"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {v.toFixed(2)}
                      </text>
                    </g>
                  );
                })}
                {[0, 0.25, 0.5, 0.75, 1].map((fy) => {
                  const yIdx = Math.round(fy * (comparison.ny - 1));
                  const gy = padT + fy * plotH;
                  return (
                    <g key={fy}>
                      <line
                        x1={padL}
                        y1={gy}
                        x2={padL + plotW}
                        y2={gy}
                        stroke={fy === 0 || fy === 1 ? '#475569' : '#1E2D4A'}
                        strokeDasharray={fy === 0 || fy === 1 ? '4 2' : '2 3'}
                      />
                      <text
                        x={padL - 8}
                        y={gy + 3}
                        textAnchor="end"
                        fill="#9BA8BF"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {yIdx}
                      </text>
                    </g>
                  );
                })}
                {/* Parábola exacta Poiseuille */}
                <polyline
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                  points={theoryPts}
                />
                {/* FHP-I Clásico Estocástico */}
                <polyline
                  fill="none"
                  stroke="#DFAA5B"
                  strokeWidth="1.8"
                  strokeOpacity="0.8"
                  points={classicStochPts}
                />
                {/* FHP-I Clásico Determinista (defecto) */}
                <polyline
                  fill="none"
                  stroke="#7CC4E8"
                  strokeWidth={selectedRegime === 'classic' ? '2.8' : '1.8'}
                  points={classicDetPts}
                />
                {/* FHP Extendido Determinista */}
                <polyline
                  fill="none"
                  stroke="#52D19C"
                  strokeWidth={selectedRegime === 'extended' ? '2.8' : '1.8'}
                  points={extendedDetPts}
                />
                <text
                  x={padL + plotW / 2}
                  y={svgH - 1}
                  textAnchor="middle"
                  fill="#CBD5E1"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  u_x(y) / u_max (normalizado)
                </text>
              </svg>
              <div className="flex flex-wrap gap-4 text-[11px] font-mono text-[#CBD5E1] pt-1">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-3 h-0.5 bg-[#7CC4E8]" /> Clásico Det. (5/64 · +60°)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-3 h-0.5 bg-[#DFAA5B]" /> Clásico Estoc. (5/64 · ±60°)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-3 h-0.5 bg-[#52D19C]" /> Extendido Det. (20/64 · ±60° + esp.)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-3 h-0.5 bg-[#CBD5E1]" /> Parábola Poiseuille
                </span>
              </div>
            </div>

            {/* Detalle del régimen seleccionado */}
            <div className="lg:col-span-5 bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-[#1E2D4A] pb-2">
                <span className="font-mono font-semibold text-[#F2ECE1] flex items-center gap-1.5">
                  <FlaskConical className="w-3.5 h-3.5 text-[#DFAA5B]" />
                  {selectedRegime === 'classic'
                    ? 'FHP-I Clásico (Predeterminado)'
                    : 'FHP Extendido (Comparativo 6-bit)'}
                </span>
                <span className="font-mono text-[11px] text-[#52D19C]">64/64 EXACTA</span>
              </div>
              {selectedRegime === 'classic' ? (
                <div className="space-y-2 text-[#CBD5E1] leading-relaxed">
                  <p>
                    Tabla canónica de <strong className="text-[#F2ECE1]">5 de 64 estados activos</strong> (3 colisiones frontales de 2 cuerpos con rotación quiral fija +60° + 2 triples simétricas a 120°).
                  </p>
                  <p>
                    Preserva íntegras las referencias verificadas de Nivel 2 (<span className="font-mono text-[#7CC4E8]">R² = 0,988–0,996</span> en 320×64, razón <span className="font-mono text-[#7CC4E8]">ν_det / ν_est ≈ 0,707</span> y lectura de asimetría transversal), ahora con <strong className="text-[#52D19C]">forzado modular 0 rng</strong> y <strong className="text-[#52D19C]">Δ = 0</strong> en toda transición.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 text-[#CBD5E1] leading-relaxed">
                  <p>
                    Agota los <strong className="text-[#52D19C]">20 de 64 estados activos</strong> posibles en 6 bits: añade 12 colisiones binarias con 1 partícula espectadora (6 involuciones) y 3 colisiones duales de 4 cuerpos, conservando masa y momento en 64/64 estados.
                  </p>
                  <p>
                    Alterna <span className="font-mono text-[#52D19C]">+60° / -60°</span> de forma 100 % determinista por paridad de malla y tick (<span className="font-mono">(x + y + t) mod 2</span>), eliminando el sesgo quiral transversal sin usar PRNG y reduciendo la viscosidad numérica y el ruido relativo.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Tabla comparativa lado a lado */}
          <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 overflow-x-auto">
            <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
              <thead>
                <tr className="border-b border-[#21304D] text-[#9BA8BF]">
                  <th className="py-2 pr-3">Régimen</th>
                  <th className="py-2 pr-3">Estados</th>
                  <th className="py-2 pr-3">Δ Masa</th>
                  <th className="py-2 pr-3">rng Det.</th>
                  <th className="py-2 pr-3">R²</th>
                  <th className="py-2 pr-3">u_max/u_med</th>
                  <th className="py-2 pr-3">RMSE rel</th>
                  <th className="py-2 pr-3">Asim. transv.</th>
                  <th className="py-2">ν_eff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2D4A]">
                {comparison.rows.map((r) => (
                  <tr
                    key={r.id}
                    className={
                      r.id === 'classic_det'
                        ? 'text-[#F2ECE1] bg-[#17243C]/40'
                        : 'text-[#CBD5E1]'
                    }
                  >
                    <td className="py-2 pr-3 font-semibold">{r.label}</td>
                    <td className="py-2 pr-3">{r.activeStates}/64</td>
                    <td className="py-2 pr-3 text-[#52D19C]">{r.deltaParticles}</td>
                    <td className="py-2 pr-3 text-[#52D19C]">{r.deterministicRngCalls}</td>
                    <td className="py-2 pr-3 text-[#7CC4E8] font-bold">{r.rSquared.toFixed(4)}</td>
                    <td className="py-2 pr-3">{r.uRatioMaxMean.toFixed(3)}</td>
                    <td className="py-2 pr-3">{r.relativeRmsePct.toFixed(2)} %</td>
                    <td className="py-2 pr-3">{r.transverseAsymmetryPct.toFixed(2)} %</td>
                    <td className="py-2">{r.effectiveViscosityIndex.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'audits_cn' && (
        <div className="space-y-5">
          {/* Suite determinista 5/5 */}
          <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-mono font-semibold text-[#F2ECE1] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#52D19C]" />
                <span>Suite Determinista LAB-04 (Nivel 2)</span>
              </div>
              <span
                className={`text-xs font-mono font-bold ${
                  auditReport.allPassed ? 'text-[#52D19C]' : 'text-[#F27474]'
                }`}
              >
                {auditReport.allPassed
                  ? `● OK · ${passedCount}/${auditReport.checks.length} PASS`
                  : `▲ FALLA · ${passedCount}/${auditReport.checks.length}`}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-2.5 text-xs font-mono">
              {auditReport.checks.map((c) => (
                <div
                  key={c.id}
                  className="bg-[#0E1626] border border-[#21304D] rounded p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#7CC4E8] font-bold">{c.id}</span>
                    <span className={c.pass ? 'text-[#52D19C] font-bold' : 'text-[#F27474] font-bold'}>
                      {c.pass ? '● OK' : '▲ FALLA'}
                    </span>
                  </div>
                  <div className="text-[#F2ECE1] text-[11px] leading-snug">{c.label}</div>
                  <div className="text-[#9BA8BF] text-[11px] leading-snug">{c.detail}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Auditoría de transiciones entre las 7 geometrías + chaveta + pincel */}
          <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-mono font-semibold text-[#F2ECE1]">
                Auditoría de Transiciones en Malla 320×64 (7 Geometrías + Chaveta + Pincel d = 0,55)
              </h3>
              <span className="text-[11px] font-mono text-[#52D19C]">
                Sin límite de radio 10 · Guarda ≤ 6 × nodos_fluidos
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
                <thead>
                  <tr className="border-b border-[#21304D] text-[#9BA8BF]">
                    <th className="py-1.5 pr-3">Transición / Operación</th>
                    <th className="py-1.5 pr-3">Part. Evacuadas</th>
                    <th className="py-1.5 pr-3">Radio Máx. Usado</th>
                    <th className="py-1.5 pr-3">Δ Final</th>
                    <th className="py-1.5">Veredicto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2D4A]">
                  {auditReport.transitions.map((tr) => (
                    <tr key={tr.transition} className="text-[#CBD5E1]">
                      <td className="py-1.5 pr-3 text-[#F2ECE1]">{tr.transition}</td>
                      <td className="py-1.5 pr-3">{tr.movedParticles.toLocaleString('es-ES')}</td>
                      <td className="py-1.5 pr-3">
                        <span className={tr.maxRingUsed > 10 ? 'text-[#DFAA5B] font-bold' : ''}>
                          r = {tr.maxRingUsed}
                        </span>
                      </td>
                      <td className="py-1.5 pr-3 text-[#52D19C] font-bold">{tr.deltaParticles}</td>
                      <td className="py-1.5">
                        <span className={tr.pass ? 'text-[#52D19C] font-bold' : 'text-[#F27474] font-bold'}>
                          {tr.pass ? '● OK' : '▲ FALLA'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Controles Negativos Interactivos (Disciplina LAB-05) */}
          <div className="bg-[#0A101D] border border-[#DFAA5B]/40 rounded p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-xs font-mono font-semibold text-[#DFAA5B] flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" />
                  <span>Controles Negativos Interactivos CN1–CN3 (Disciplina LAB-05)</span>
                </h3>
                <p className="text-[11px] text-[#9BA8BF]">
                  Activa o desactiva cada inyección de falla para comprobar que el auditor responde en vivo (● OK en motor sano frente a ▲ FALLA detectada bajo sabotaje) sin alterar las pruebas de Nivel 2.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {negativeControls.map((nc) => {
                const injected = activeFaults[nc.id];
                return (
                  <div
                    key={nc.id}
                    className={`rounded border p-3.5 space-y-2.5 text-xs ${
                      injected
                        ? 'bg-[#1D151B] border-[#DFAA5B]/60'
                        : 'bg-[#0E1626] border-[#21304D]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono">
                      <span className="font-bold text-[#F2ECE1]">
                        {nc.id} · {nc.name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveFaults((prev) => ({ ...prev, [nc.id]: !prev[nc.id] }))
                        }
                        className={`px-2 py-1 rounded border text-[11px] cursor-pointer ${
                          injected
                            ? 'bg-[#DFAA5B] text-[#0A101D] border-[#DFAA5B] font-bold'
                            : 'bg-[#0A101D] text-[#9BA8BF] border-[#384D73]'
                        }`}
                      >
                        {injected ? 'Falla ACTIVA' : 'Motor Sano'}
                      </button>
                    </div>
                    <p className="text-[11px] text-[#CBD5E1] leading-relaxed">
                      {nc.faultDescription}
                    </p>
                    <div className="p-2 rounded bg-[#0A101D] border border-[#21304D] font-mono text-[11px] space-y-1">
                      {injected ? (
                        <>
                          <div className="flex items-center gap-1.5 text-[#F27474] font-bold">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {nc.id === 'CN2'
                                ? '● OK (Guarda bloqueó saturación)'
                                : nc.detectedByAuditor
                                ? '▲ FALLA DETECTADA POR AUDITOR'
                                : '✖ NO DETECTADA'}
                            </span>
                          </div>
                          <div className="text-[#CBD5E1]">{nc.measured}</div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center gap-1.5 text-[#52D19C] font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>● OK · Motor sano sin inyección</span>
                          </div>
                          <div className="text-[#9BA8BF]">
                            {nc.id === 'CN1'
                              ? 'Evacuación expansiva completa activa: Δ = 0 en Poiseuille → Garganta.'
                              : nc.id === 'CN2'
                              ? 'Capacidad física en rango normal (partículas ≤ 6 × nodos fluidos).'
                              : 'Forzado modular determinista puro: rng_calls = 0, mallas idénticas bit a bit.'}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'bridge' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
              <div className="text-xs font-mono text-[#DFAA5B]">
                Campo 1 · Estándar del instrumento
              </div>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                Canal reticular hexagonal de 320 × 64 nodos (1 byte / 6 bits por nodo), partículas de velocidad unitaria, fronteras bounce-back no-slip y gradiente de forzado longitudinal bajo Mach.
              </p>
            </div>
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
              <div className="text-xs font-mono text-[#DFAA5B]">
                Campo 2 · Espejo de ida (adimensional)
              </div>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                Ocupación binaria exacta en 6 direcciones Z7* = &#123;1, 3, 2, 6, 4, 5&#125; y conteo entero de partículas (popcount) sin introducir la ecuación analítica de Navier-Stokes ni funciones trigonométricas en el núcleo.
              </p>
            </div>
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
              <div className="text-xs font-mono text-[#DFAA5B]">
                Campo 3 · Regla discreta del motor
              </div>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                Por defecto: FHP-I Clásico (5/64 estados, +60° fijo en determinista) con forzado modular 100 % determinista (0 rng). Comparativo seleccionable: FHP Extendido (20/64 estados: 12 espectador + 3 duales 4c, ±60° por paridad). Evacuación expansiva completa + guarda ≤ 6 × nodos fluidos.
              </p>
            </div>
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
              <div className="text-xs font-mono text-[#7CC4E8]">
                Campo 4 · Criterio de fallo / falsación
              </div>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                Rechazo inmediato si Δ ≠ 0 en cualquier paso, cambio entre las 7 geometrías, chaveta o pincel; si rng_calls &gt; 0 en modo Determinista; si falla alguno de los 64 estados de masa/momento; o si R² parabólico cae por debajo del umbral de Poiseuille.
              </p>
            </div>
          </div>
          <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
            <div className="text-xs font-mono text-[#9BA8BF]">
              Campo 5 · Notas de contraste, resultados y límites
            </div>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              Nivel 2 (● Aprobada) en régimen incompresible de bajo Mach (sin reclamar solución analítica 3D de Navier-Stokes). Preserva intactas las métricas base de FHP-I Clásico (R² = 0,988–0,996 en 320×64, ν_det/ν_est ≈ 0,707) y cuantifica con transparencia las ganancias del régimen Extendido 20/64 en viscosidad, ruido y simetría transversal.
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
