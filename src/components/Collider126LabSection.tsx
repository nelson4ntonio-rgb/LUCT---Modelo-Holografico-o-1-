/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Módulo de Laboratorio Interactivo (v2 · LAB-03):
 * Colisionador de Fusión Simétrica — Elemento 126 (Ubh-310), Bus Neutrónico y Cierre DNS.
 *
 *  - Etapa 1 (Nivel 1): Axiomas 1–3, ortogonalidad protónica Z (82 & 44 = 0),
 *    bus neutrónico cohesivo N (126 & 58 = 58) y 3 lectores ortogonales.
 *  - Etapa 2: Funcional unificado LDM + Strutinsky (Δ = +247,80 MeV), barrera Bass,
 *    energía de laboratorio E_lab = 593,47 MeV y tabla de supersedencia histórica.
 *  - Etapa 3 (Nivel 3 · 3er Factor): Formalismo DNS (P_CN, P_surv, σ_ER ≈ 0,061 pb),
 *    desintegración alfa (310Ubh vs 306Ubh) y Checklist Metodológico de 7 Pasos.
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import {
  C99_COLLIDER_126_CODE,
  CLOSURE_COMPARISON_ROWS,
  COLD_FUSION_WINDOW_MEV,
  COLLIDER_PRESETS,
  WARM_FUSION_WINDOW_MEV,
  buildCollider126Csv,
  evaluateCollider126,
  getNonCircularZeroCarryPairs126,
  runCollider126AuditSuite,
  type ChecklistStatus,
  type ColliderPresetId,
  type MassClosureModel,
  type Ru102ExcessMode,
} from '../kernel/luct_collider126_engine';

function checklistStatusClass(status: ChecklistStatus): string {
  if (status === 'OK') return 'text-[#52D19C]';
  if (status === 'ALERTA') return 'text-[#DFAA5B]';
  return 'text-[#F27474]';
}

function checklistStatusLabel(status: ChecklistStatus): string {
  if (status === 'OK') return '● OK';
  if (status === 'ALERTA') return '▲ ALERTA';
  return '✖ RECHAZO';
}

export const Collider126LabSection: React.FC = () => {
  const [presetId, setPresetId] = useState<ColliderPresetId>('mode_b_unified_dns');
  const [z1, setZ1] = useState<number>(82);
  const [a1, setA1] = useState<number>(208);
  const [z2, setZ2] = useState<number>(44);
  const [a2, setA2] = useState<number>(102);
  const [eCmMeV, setECmMeV] = useState<number>(398.2);
  const [ru102Mode, setRu102Mode] = useState<Ru102ExcessMode>('monograph_init');
  const [massClosureModel, setMassClosureModel] = useState<MassClosureModel>('unified_dns');
  const [claimColdFusion, setClaimColdFusion] = useState<boolean>(false);
  const [simulateUnitMismatchMbPb, setSimulateUnitMismatchMbPb] = useState<boolean>(false);

  const [showBridgeCard, setShowBridgeCard] = useState<boolean>(false);
  const [showNonCircularTable, setShowNonCircularTable] = useState<boolean>(false);
  const [showC99Code, setShowC99Code] = useState<boolean>(false);

  const evaluation = useMemo(
    () =>
      evaluateCollider126({
        z1,
        a1,
        z2,
        a2,
        eCmMeV,
        ru102Mode,
        massClosureModel,
        claimColdFusion,
        simulateUnitMismatchMbPb,
      }),
    [z1, a1, z2, a2, eCmMeV, ru102Mode, massClosureModel, claimColdFusion, simulateUnitMismatchMbPb]
  );

  const auditChecks = useMemo(() => runCollider126AuditSuite(), []);
  const auditPassed = auditChecks.filter((c) => c.pass).length;
  const nonCircularPairs = useMemo(() => getNonCircularZeroCarryPairs126(), []);

  const { stage1, stage2, stage3 } = evaluation;
  const { dns } = stage3;
  const isCanonicalPair =
    stage1.z1 === 82 && stage1.a1 === 208 && stage1.z2 === 44 && stage1.a2 === 102;

  const handleSelectPreset = (id: Exclude<ColliderPresetId, 'custom'>) => {
    const p = COLLIDER_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setPresetId(id);
    setZ1(p.z1);
    setA1(p.a1);
    setZ2(p.z2);
    setA2(p.a2);
    setECmMeV(p.eCmMeV);
    setRu102Mode(p.ru102Mode);
    setMassClosureModel(p.massClosureModel);
    setClaimColdFusion(false);
    setSimulateUnitMismatchMbPb(false);
  };

  const handleIntInput = (
    raw: string,
    min: number,
    max: number,
    setter: (v: number) => void
  ) => {
    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed)) return;
    setPresetId('custom');
    setter(Math.max(min, Math.min(max, parsed)));
  };

  const handleDownloadCsv = () => {
    const csv = buildCollider126Csv(evaluation);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'colisionador_126_v2_resultados.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Geometría SVG: rango E* de -120 a +190 MeV (muestra -100,45/-92,25 sub-umbral, fría 10-20, tibia 30-55 y 160,85 revocado)
  const svgW = 640;
  const svgH = 230;
  const pad = { top: 24, right: 24, bottom: 38, left: 56 };
  const plotW = svgW - pad.left - pad.right;
  const plotH = svgH - pad.top - pad.bottom;

  const eStarMinAxis = -120;
  const eStarMaxAxis = 190;
  const sxEStar = (val: number) => {
    const clamped = Math.max(eStarMinAxis, Math.min(eStarMaxAxis, val));
    return pad.left + ((clamped - eStarMinAxis) / (eStarMaxAxis - eStarMinAxis)) * plotW;
  };

  const eStarColor =
    stage3.regime === 'FUSION_FRIA'
      ? '#52D19C'
      : stage3.regime === 'FUSION_TIBIA_4N'
        ? '#7CC4E8'
        : stage3.regime === 'SUB_UMBRAL_PROHIBIDO'
          ? '#F27474'
          : '#DFAA5B';

  const verdictTextClass =
    stage3.overallVerdict === 'CIERRE_DNS_NIVEL_3' ||
    stage3.overallVerdict === 'VENTANA_FRIA_REFERENCIA'
      ? 'text-[#52D19C]'
      : stage3.overallVerdict === 'ESCENARIO_INICIAL_REVOCADO'
        ? 'text-[#DFAA5B]'
        : 'text-[#F27474]';

  // Renderizado visual de fila binaria bit a bit
  const renderBitRow = (
    label: string,
    decVal: number,
    binStr: string,
    mode: 'normal' | 'and_z' | 'xor' | 'mod7' | 'and_n'
  ) => (
    <div className="grid grid-cols-[120px_48px_minmax(0,1fr)] items-center gap-2 py-1.5 border-b last:border-b-0 border-[#1A2740]">
      <span className="text-[11px] font-mono text-[#CBD5E1] truncate">{label}</span>
      <span className="text-xs font-mono tabular-nums text-right text-[#F2ECE1]">{decVal}</span>
      <div className="flex items-center gap-1 justify-end flex-wrap">
        {binStr.split('').map((bit, idx) => {
          const isOne = bit === '1';
          let cellClass = 'bg-[#0E1626] border-[#21304D] text-[#64748B]';
          if (mode === 'and_z' || mode === 'mod7') {
            cellClass = isOne
              ? 'bg-[#3A161B] border-[#F27474] text-[#F27474] font-semibold'
              : 'bg-[#0C241E] border-[#1E5643] text-[#52D19C]';
          } else if (mode === 'and_n') {
            cellClass = isOne
              ? 'bg-[#0C241E] border-[#52D19C] text-[#52D19C] font-semibold'
              : 'bg-[#0E1626] border-[#21304D] text-[#64748B]';
          } else if (mode === 'xor') {
            cellClass = isOne
              ? 'bg-[#2B2212] border-[#DFAA5B] text-[#DFAA5B] font-semibold'
              : 'bg-[#0E1626] border-[#21304D] text-[#64748B]';
          } else if (isOne) {
            cellClass = 'bg-[#12263A] border-[#7CC4E8] text-[#7CC4E8] font-semibold';
          }
          return (
            <span
              key={idx}
              className={`w-6 h-6 inline-flex items-center justify-center rounded border text-xs font-mono tabular-nums ${cellClass}`}
            >
              {bit}
            </span>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Encabezado Principal v2 + Aviso de Supersedencia y Cierre */}
      <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#21304D]">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#9BA8BF]">
              <span className="text-[#52D19C]">Nivel 1 · Ortogonalidad Z + Bus Neutrónico N</span>
              <span aria-hidden="true">+</span>
              <span className="text-[#DFAA5B]">Nivel 3 · Cierre Unificado LDM + Strutinsky + DNS</span>
              <span aria-hidden="true">·</span>
              <span>v2</span>
            </div>
            <h2 className="mt-1.5 text-xl sm:text-2xl font-semibold text-[#F2ECE1] [text-wrap:balance]">
              Colisionador de Fusión Simétrica (v2): Elemento 126, Bus Neutrónico y Cierre DNS
            </h2>
            <p className="mt-1.5 text-sm text-[#9BA8BF] leading-relaxed">
              Integra los tres axiomas de unicidad a priori, la asimetría funcional entre carga protónica (Z₁ &amp; Z₂ = 0) y bus neutrónico (N₁ &amp; N₂ = 58), el funcional unificado de masas LDM + Strutinsky (Δ = +247,80 MeV) y el cierre DNS (P_CN, P_surv y auditoría dimensional exacta en cm², nb y pb).
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#F2ECE1] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#7CC4E8]" />
            <span>Descargar colisionador_126_v2_resultados.csv</span>
          </button>
        </div>

        {/* Aviso de Supersedencia de Masas y Cierre de Auditoría */}
        <div className="bg-[#1D1510] border border-[#6E4D20] rounded p-3.5 text-xs text-[#E5D6BC] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#DFAA5B] shrink-0 mt-0.5" />
          <div className="space-y-1 leading-relaxed">
            <div className="font-mono text-[#DFAA5B] font-semibold">
              Aviso de supersedencia y cierre de auditoría (v2)
            </div>
            <p>
              El exceso preliminar Δ(³¹⁰Ubh) = +122,50 MeV (E* = 160,85 MeV, ~16n) y cualquier canal sub-umbral en E_c.m. ≈ 252 MeV (E* = −92,25 a −100,45 MeV &lt; 0, prohibido por conservación de energía) quedan revocados. Al unificar masas bajo LDM + Strutinsky (+247,80 MeV), la reacción entra en fusión tibia (E* = +45,75 MeV a E_c.m. = 398,20 MeV / E_lab = 593,47 MeV, canales 4n/3n).
            </p>
          </div>
        </div>

        {/* Barra de Estado Global del Canal Activo */}
        <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="space-y-0.5">
            <div className="text-[#7CC4E8] tabular-nums">
              ^{stage1.a1}_{stage1.z1}{evaluation.sym1} (N={stage1.n1}) + ^{stage1.a2}_{stage1.z2}
              {evaluation.sym2} (N={stage1.n2}) → ^{stage1.aTotal}_{stage1.zTotal}
              {evaluation.symCompound} (N={stage1.nTotal}, E_lab={stage2.eLabMeV.toFixed(2)} MeV)
            </div>
            <div className="text-[#9BA8BF] tabular-nums">
              Checklist 7 pasos: {stage3.okCount} OK · {stage3.alertCount} alerta(s) · {stage3.rejectedCount} rechazo(s)
            </div>
          </div>
          <div className={`font-semibold tabular-nums inline-flex items-center gap-1.5 ${verdictTextClass}`}>
            {stage3.overallVerdict === 'CIERRE_DNS_NIVEL_3' ||
            stage3.overallVerdict === 'VENTANA_FRIA_REFERENCIA' ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : stage3.overallVerdict === 'ESCENARIO_INICIAL_REVOCADO' ? (
              <AlertTriangle className="w-4 h-4" />
            ) : (
              <XCircle className="w-4 h-4" />
            )}
            <span>{stage3.overallVerdictLabel}</span>
          </div>
        </div>

        {/* Consola Asimétrica: Panel de Control Izquierdo + 3 Etapas Derecha */}
        <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-6 items-start">
          {/* COLUMNA IZQUIERDA: MODOS v2, MODELO DE MASAS Y PARÁMETROS */}
          <div className="space-y-4">
            {/* 1. Modos Contrastables y Controles Negativos */}
            <div>
              <div className="flex items-center justify-between text-xs font-mono text-[#9BA8BF] mb-1.5">
                <span>1. Modos v2 y controles negativos</span>
                <span className="text-[#7CC4E8]">6 presets</span>
              </div>
              <div className="space-y-1.5">
                {COLLIDER_PRESETS.map((p) => {
                  const active = presetId === p.id;
                  const codeClass =
                    p.category === 'cierre_v2'
                      ? 'text-[#52D19C]'
                      : p.category === 'revocado'
                        ? 'text-[#DFAA5B]'
                        : p.category === 'referencia'
                          ? 'text-[#7CC4E8]'
                          : 'text-[#F27474]';
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectPreset(p.id)}
                      className={`w-full text-left px-3 py-2.5 rounded border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#17243C] border-[#DFAA5B] text-[#F2ECE1]'
                          : 'bg-[#0A101D] border-[#21304D] text-[#CBD5E1] hover:bg-[#17243C]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className={codeClass}>{p.code}</span>
                        <span className="text-[#9BA8BF] tabular-nums">
                          E_cm {p.eCmMeV.toFixed(1)}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs font-semibold">{p.label}</div>
                      <div className="mt-0.5 text-[11px] text-[#9BA8BF] leading-snug">
                        {p.shortDesc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Selector de Funcional de Masas Δ(310Ubh) */}
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 space-y-2">
              <div className="text-xs font-mono text-[#DFAA5B]">
                2. Funcional de masas Δ(³¹⁰Ubh)
              </div>
              <div className="space-y-1.5">
                {(
                  [
                    ['unified_dns', 'Unificado LDM+Strutinsky (+247,80 MeV)', 'text-[#52D19C] border-[#52D19C] bg-[#0C241E]'],
                    ['rectification_bw', 'Rectificación intermedia (+239,60 MeV)', 'text-[#7CC4E8] border-[#7CC4E8] bg-[#12263A]'],
                    ['initial_revoked', 'Inicial revocado (+122,50 MeV)', 'text-[#F27474] border-[#F27474] bg-[#2D1418]'],
                  ] as const
                ).map(([key, label, activeCls]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={massClosureModel === key}
                    onClick={() => {
                      setPresetId('custom');
                      setMassClosureModel(key);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded border text-[11px] font-mono transition-colors cursor-pointer ${
                      massClosureModel === key
                        ? activeCls
                        : 'bg-[#0E1626] border-[#21304D] text-[#CBD5E1] hover:border-[#384D73]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Entradas libres (Z1, A1) + (Z2, A2) */}
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 space-y-2.5">
              <div className="text-xs font-mono text-[#7CC4E8]">
                3. Núcleos (Z₁, A₁) + (Z₂, A₂)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="col-z1" className="block text-[11px] font-mono text-[#9BA8BF] mb-1">
                    Z₁ Blanco ({evaluation.sym1})
                  </label>
                  <input
                    id="col-z1"
                    type="number"
                    min={1}
                    max={120}
                    value={z1}
                    onChange={(e) => handleIntInput(e.target.value, 1, 120, setZ1)}
                    className="w-full min-h-[36px] px-2.5 rounded bg-[#0E1626] border border-[#384D73] text-sm font-mono tabular-nums text-[#F2ECE1]"
                  />
                </div>
                <div>
                  <label htmlFor="col-a1" className="block text-[11px] font-mono text-[#9BA8BF] mb-1">
                    A₁ (N₁={stage1.n1})
                  </label>
                  <input
                    id="col-a1"
                    type="number"
                    min={z1}
                    max={300}
                    value={a1}
                    onChange={(e) => handleIntInput(e.target.value, z1, 300, setA1)}
                    className="w-full min-h-[36px] px-2.5 rounded bg-[#0E1626] border border-[#384D73] text-sm font-mono tabular-nums text-[#F2ECE1]"
                  />
                </div>
                <div>
                  <label htmlFor="col-z2" className="block text-[11px] font-mono text-[#9BA8BF] mb-1">
                    Z₂ Proy. ({evaluation.sym2})
                  </label>
                  <input
                    id="col-z2"
                    type="number"
                    min={1}
                    max={120}
                    value={z2}
                    onChange={(e) => handleIntInput(e.target.value, 1, 120, setZ2)}
                    className="w-full min-h-[36px] px-2.5 rounded bg-[#0E1626] border border-[#384D73] text-sm font-mono tabular-nums text-[#F2ECE1]"
                  />
                </div>
                <div>
                  <label htmlFor="col-a2" className="block text-[11px] font-mono text-[#9BA8BF] mb-1">
                    A₂ (N₂={stage1.n2})
                  </label>
                  <input
                    id="col-a2"
                    type="number"
                    min={z2}
                    max={300}
                    value={a2}
                    onChange={(e) => handleIntInput(e.target.value, z2, 300, setA2)}
                    className="w-full min-h-[36px] px-2.5 rounded bg-[#0E1626] border border-[#384D73] text-sm font-mono tabular-nums text-[#F2ECE1]"
                  />
                </div>
              </div>
            </div>

            {/* 4. Energía en centro de masas E_c.m. y laboratorio E_lab */}
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <label htmlFor="col-ecm-slider" className="text-[#9BA8BF]">
                  4. Energía E_c.m. (MeV)
                </label>
                <span className="text-[#DFAA5B] font-semibold tabular-nums">
                  {eCmMeV.toFixed(2)} MeV
                </span>
              </div>
              <input
                id="col-ecm-slider"
                type="range"
                min={200}
                max={450}
                step={0.2}
                value={eCmMeV}
                onChange={(e) => {
                  setPresetId('custom');
                  setECmMeV(parseFloat(e.target.value));
                }}
                className="w-full accent-[#DFAA5B] cursor-pointer"
              />
              <div className="flex items-center justify-between text-[11px] font-mono text-[#9BA8BF] tabular-nums">
                <span>E_lab = {stage2.eLabMeV.toFixed(2)} MeV</span>
                <span>V_B = {stage2.vBassMeV.toFixed(2)} MeV</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setECmMeV(398.2)}
                  className="px-2 py-1 rounded border border-[#384D73] hover:bg-[#17243C] text-[11px] font-mono text-[#52D19C] cursor-pointer"
                >
                  398,20 (DNS)
                </button>
                <button
                  type="button"
                  onClick={() => setECmMeV(388.2)}
                  className="px-2 py-1 rounded border border-[#384D73] hover:bg-[#17243C] text-[11px] font-mono text-[#7CC4E8] cursor-pointer"
                >
                  388,20 (V_B)
                </button>
                <button
                  type="button"
                  onClick={() => setECmMeV(252.0)}
                  className="px-2 py-1 rounded border border-[#384D73] hover:bg-[#17243C] text-[11px] font-mono text-[#F27474] cursor-pointer"
                >
                  252,0 (CN-N2)
                </button>
              </div>
            </div>

            {/* 5. Conmutador de sensibilidad AME2020 Δ(Ru-102) */}
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 space-y-2">
              <div className="text-xs font-mono text-[#DFAA5B]">
                5. Control de sensibilidad Δ(¹⁰²Ru)
              </div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  aria-pressed={ru102Mode === 'monograph_init'}
                  onClick={() => setRu102Mode('monograph_init')}
                  className={`w-full text-left px-2.5 py-2 rounded border text-xs font-mono transition-colors cursor-pointer ${
                    ru102Mode === 'monograph_init'
                      ? 'bg-[#2B2212] border-[#DFAA5B] text-[#DFAA5B]'
                      : 'bg-[#0E1626] border-[#21304D] text-[#CBD5E1] hover:border-[#384D73]'
                  }`}
                >
                  <div>Monografía base: −82,90 MeV</div>
                  <div className="text-[10px] opacity-80">Modo B → E* = +45,75 MeV (4n)</div>
                </button>
                <button
                  type="button"
                  aria-pressed={ru102Mode === 'ame2020_etapa_a'}
                  onClick={() => setRu102Mode('ame2020_etapa_a')}
                  className={`w-full text-left px-2.5 py-2 rounded border text-xs font-mono transition-colors cursor-pointer ${
                    ru102Mode === 'ame2020_etapa_a'
                      ? 'bg-[#0C241E] border-[#52D19C] text-[#52D19C]'
                      : 'bg-[#0E1626] border-[#21304D] text-[#CBD5E1] hover:border-[#384D73]'
                  }`}
                >
                  <div>AME2020 (101,9043 u): −89,10 MeV</div>
                  <div className="text-[10px] opacity-80">Modo B → E* = +39,55 MeV (3n–4n)</div>
                </button>
              </div>
            </div>

            {/* 6. Pruebas activas de falsación sobre el Checklist */}
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 space-y-2 text-xs">
              <div className="font-mono text-[#7CC4E8]">
                6. Pruebas de falsación del Checklist
              </div>
              <label className="flex items-start gap-2 text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={claimColdFusion}
                  onChange={(e) => setClaimColdFusion(e.target.checked)}
                  className="mt-0.5 accent-[#F27474]"
                />
                <span>
                  Etiquetar canal como «fusión fría» (dispara rechazo Paso 3 si E* &gt; 20 MeV)
                </span>
              </label>
              <label className="flex items-start gap-2 text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={simulateUnitMismatchMbPb}
                  onChange={(e) => setSimulateUnitMismatchMbPb(e.target.checked)}
                  className="mt-0.5 accent-[#F27474]"
                />
                <span>
                  Inyectar confusión dimensional mb ↔ pb (rechazo Paso 4 por factor 10⁹)
                </span>
              </label>
            </div>
          </div>

          {/* COLUMNA DERECHA: LAS 3 ETAPAS ACTUALIZADAS v2 */}
          <div className="space-y-5 min-w-0">
            {/* ===============================================================
             * ETAPA 1: AXIOMAS 1–3, ORTOGONALIDAD Z Y BUS NEUTRÓNICO N
             * =============================================================== */}
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#1A2740]">
                <div>
                  <div className="text-[11px] font-mono text-[#52D19C]">
                    ETAPA 1 · NIVEL 1 VERIFICADO O(1)
                  </div>
                  <h3 className="text-base font-semibold text-[#F2ECE1]">
                    Axiomas de Unicidad (1–3) y Asimetría Funcional Protones (Z) vs. Neutrones (N)
                  </h3>
                </div>
                <span
                  className={`text-xs font-mono font-semibold ${
                    stage1.passesLevel1Filter ? 'text-[#52D19C]' : 'text-[#F27474]'
                  }`}
                >
                  {stage1.passesLevel1Filter
                    ? '● PASA ADUANA Z (AND=0, mod 7=0)'
                    : `✖ RECHAZADO Z (AND=${stage1.andVal}, mod 7=${stage1.zMod7})`}
                </span>
              </div>

              {/* Tira de los 3 Axiomas de Selección A Priori */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-mono">
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
                  <div className={stage1.axiom1TorusClosure ? 'text-[#52D19C]' : 'text-[#F27474]'}>
                    {stage1.axiom1TorusClosure ? '●' : '✖'} Axioma 1 · Cierre Z = 126
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#9BA8BF] tabular-nums">
                    Z={stage1.zTotal} · 63&lt;&lt;1 · mod 7 = {stage1.zMod7}
                  </div>
                </div>
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
                  <div className={stage1.axiom2ChargeOrthogonal ? 'text-[#52D19C]' : 'text-[#F27474]'}>
                    {stage1.axiom2ChargeOrthogonal ? '●' : '✖'} Axioma 2 · Ortogonalidad Z
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#9BA8BF] tabular-nums">
                    Z₁ &amp; Z₂ = {stage1.andVal} (31 pares sin acarreo)
                  </div>
                </div>
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
                  <div className={stage1.axiom3SubstrateStable ? 'text-[#52D19C]' : 'text-[#DFAA5B]'}>
                    {stage1.axiom3SubstrateStable ? '●' : '▲'} Axioma 3 · Sustrato Estable
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#9BA8BF]">
                    {stage1.axiom3SubstrateStable
                      ? 'Único natural T₁/₂ > 10⁹ a (Pb+Ru)'
                      : 'Par distinto al óptimo único (82, 44)'}
                  </div>
                </div>
              </div>

              {/* Comparativa lado a lado: Registro Z (Ortogonal) vs Bus N (Cohesivo) */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-3">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#7CC4E8] pb-1.5 border-b border-[#1A2740]">
                    <span>Registro Z · Ortogonalidad Culombiana</span>
                    <span>{stage1.bitWidthZ} bits</span>
                  </div>
                  {renderBitRow(`Blanco Z₁ (${evaluation.sym1})`, stage1.z1, stage1.z1Bin, 'normal')}
                  {renderBitRow(`Proy. Z₂ (${evaluation.sym2})`, stage1.z2, stage1.z2Bin, 'normal')}
                  {renderBitRow('Acarreo (Z₁ & Z₂)', stage1.andVal, stage1.andBin, 'and_z')}
                  {renderBitRow('Suma (Z₁ ^ Z₂)', stage1.xorVal, stage1.xorBin, 'xor')}
                  {renderBitRow('Reloj (Z % 7)', stage1.zMod7, stage1.mod7Bin, 'mod7')}
                  <div className="mt-2 pt-1.5 border-t border-[#1A2740] text-[11px] text-[#9BA8BF] leading-snug">
                    Protones (+1e): la condición Z₁ &amp; Z₂ = 0 anula colisión de bits de carga activa.
                  </div>
                </div>

                <div className="bg-[#0E1626] border border-[#21304D] rounded p-3 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#52D19C] pb-1.5 border-b border-[#1A2740]">
                      <span>Bus Neutrónico N · Cohesión Fuerte</span>
                      <span>{stage1.bitWidthN} bits</span>
                    </div>
                    {renderBitRow(`Neutrones N₁`, stage1.n1, stage1.n1Bin, 'normal')}
                    {renderBitRow(`Neutrones N₂`, stage1.n2, stage1.n2Bin, 'normal')}
                    {renderBitRow('Bus (N₁ & N₂)', stage1.nAndVal, stage1.nAndBin, 'and_n')}
                  </div>
                  <div className="mt-2 pt-2 border-t border-[#1A2740] space-y-1.5 text-[11px] text-[#CBD5E1] leading-snug">
                    <div className="font-mono text-[#52D19C] tabular-nums">
                      {stage1.nBusFullContainment
                        ? `Cohesión total: ${stage1.n1} & ${stage1.n2} = ${stage1.nAndVal} (todos los neutrones de ${evaluation.sym2} caben en ${evaluation.sym1}).`
                        : `Solapamiento parcial del bus: ${stage1.n1} & ${stage1.n2} = ${stage1.nAndVal}.`}
                    </div>
                    <p className="text-[#9BA8BF]">
                      Fuerza fuerte atractiva (1–2 fm): el solapamiento N₁ &amp; N₂ forma el cuello de soldadura, apantalla los protones y amortigua la entropía térmica.
                    </p>
                  </div>
                </div>
              </div>

              {/* Registro de 9 bits de Masa A y 3 Lectores Ortogonales */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2 text-xs font-mono">
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
                  <div className="text-[10px] text-[#9BA8BF]">Masa A ({stage1.aBitLength} bits)</div>
                  <div className="mt-1 text-sm font-semibold text-[#F2ECE1] tabular-nums">
                    {stage1.aTotal} ({stage1.aBin}₂)
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#9BA8BF] tabular-nums">
                    Peaje {stage1.aPrefixBin}({stage1.aPrefixDec}) · Diodo {stage1.aDiodeBin}({stage1.aDiodeDec}) · H={stage1.aHammingWeight}
                  </div>
                </div>
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
                  <div className="text-[10px] text-[#9BA8BF]">Lector Tiempo (mod 7)</div>
                  <div className="mt-1 text-sm font-semibold text-[#DFAA5B] tabular-nums">
                    A≡{stage1.readerTimeAMod7} · Z≡{stage1.zMod7}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#9BA8BF] leading-tight">
                    {stage1.readerTimeCollarStation}
                  </div>
                </div>
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
                  <div className="text-[10px] text-[#9BA8BF]">Lector Formas (÷ 8)</div>
                  <div className="mt-1 text-sm font-semibold text-[#7CC4E8] tabular-nums">
                    {stage1.readerFormADiv8.toFixed(3)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#9BA8BF]">
                    Resto {stage1.readerFormRemainder8}/8 octante
                  </div>
                </div>
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
                  <div className="text-[10px] text-[#9BA8BF]">Lector Espacio (mod 9)</div>
                  <div className="mt-1 text-sm font-semibold text-[#52D19C] tabular-nums">
                    dr(A)={stage1.readerSpaceDrA} · dr(Z)={stage1.readerSpaceDrZ}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#9BA8BF]">
                    {stage1.spacePreservedByZ
                      ? `${stage1.readerSpaceDrA}+${stage1.readerSpaceDrZ}→${stage1.readerSpaceDrCombined} invariante`
                      : `Suma → ${stage1.readerSpaceDrCombined}`}
                  </div>
                </div>
              </div>
            </div>

            {/* ===============================================================
             * ETAPA 2: UNIFICACIÓN LDM + STRUTINSKY Y TABLA DE SUPERSEDENCIA
             * =============================================================== */}
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#1A2740]">
                <div>
                  <div className="text-[11px] font-mono text-[#7CC4E8]">
                    ETAPA 2 · UNIFICACIÓN LDM + STRUTINSKY Y BARRERA DE BASS
                  </div>
                  <h3 className="text-base font-semibold text-[#F2ECE1]">
                    Balance Cinemático (Q, E_c.m., E_lab, E*) y Trazabilidad de Masas
                  </h3>
                </div>
                <span className="text-xs font-mono text-[#DFAA5B] tabular-nums">
                  Δ(comp) = {stage2.deltaCompoundMeV >= 0 ? '+' : ''}
                  {stage2.deltaCompoundMeV.toFixed(2)} MeV
                </span>
              </div>

              {/* 4 KPIs Cinemáticos */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-3">
                  <div className="text-[11px] font-mono text-[#9BA8BF]">Barrera V_B (Bass)</div>
                  <div className="mt-1 text-lg font-mono font-semibold text-[#7CC4E8] tabular-nums">
                    {stage2.vBassMeV.toFixed(2)} <span className="text-xs font-normal text-[#9BA8BF]">MeV</span>
                  </div>
                  <div className="mt-0.5 text-[10px] font-mono text-[#9BA8BF] tabular-nums">
                    R_int = {stage2.rIntFm.toFixed(2)} fm · V_C = {stage2.vCoulombMeV.toFixed(1)}
                  </div>
                </div>
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-3">
                  <div className="text-[11px] font-mono text-[#9BA8BF]">Balance Q</div>
                  <div className="mt-1 text-lg font-mono font-semibold text-[#DFAA5B] tabular-nums">
                    {stage2.qValueMeV.toFixed(2)} <span className="text-xs font-normal text-[#9BA8BF]">MeV</span>
                  </div>
                  <div className="mt-0.5 text-[10px] font-mono text-[#9BA8BF] tabular-nums">
                    Δ₁({stage2.delta1MeV.toFixed(2)}) + Δ₂({stage2.delta2MeV.toFixed(2)}) − Δ_c
                  </div>
                </div>
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-3">
                  <div className="text-[11px] font-mono text-[#9BA8BF]">Haz E_lab (A₁ reposo)</div>
                  <div className="mt-1 text-lg font-mono font-semibold text-[#F2ECE1] tabular-nums">
                    {stage2.eLabMeV.toFixed(2)} <span className="text-xs font-normal text-[#9BA8BF]">MeV</span>
                  </div>
                  <div className="mt-0.5 text-[10px] font-mono text-[#9BA8BF] tabular-nums">
                    E_cm {stage2.eCmMeV.toFixed(2)} × {stage1.aTotal}/{stage1.a1}
                  </div>
                </div>
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-3">
                  <div className="text-[11px] font-mono text-[#9BA8BF]">Excitación E* = E_cm + Q</div>
                  <div
                    className={`mt-1 text-lg font-mono font-semibold tabular-nums ${
                      stage3.regime === 'FUSION_FRIA'
                        ? 'text-[#52D19C]'
                        : stage3.regime === 'FUSION_TIBIA_4N'
                          ? 'text-[#7CC4E8]'
                          : 'text-[#F27474]'
                    }`}
                  >
                    {stage2.eStarMeV >= 0 ? '+' : ''}
                    {stage2.eStarMeV.toFixed(2)} <span className="text-xs font-normal text-[#9BA8BF]">MeV</span>
                  </div>
                  <div className="mt-0.5 text-[10px] font-mono text-[#9BA8BF] truncate">
                    {dns.evaporationChannelLabel}
                  </div>
                </div>
              </div>

              {/* Diagrama SVG de Regímenes Térmicos (-120 a +190 MeV) */}
              <div className="bg-[#0E1626] border border-[#21304D] rounded p-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-[#7CC4E8]">
                    Mapa de Excitación E* (MeV): Sub-umbral prohibido (&lt; 0) · Fría [10–20] · Tibia 3n–4n [30–55] · Revocado (160,85)
                  </span>
                </div>
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full h-[215px] block select-none"
                  role="img"
                  aria-label="Mapa de energía de excitación E* comparando cierre unificado DNS, ventana fría y escenarios revocados"
                >
                  {/* Bandas de régimen */}
                  <rect
                    x={sxEStar(-120)}
                    y={pad.top}
                    width={sxEStar(0) - sxEStar(-120)}
                    height={plotH}
                    fill="#271419"
                  />
                  <rect
                    x={sxEStar(COLD_FUSION_WINDOW_MEV.min)}
                    y={pad.top}
                    width={sxEStar(COLD_FUSION_WINDOW_MEV.max) - sxEStar(COLD_FUSION_WINDOW_MEV.min)}
                    height={plotH}
                    fill="#12382B"
                  />
                  <rect
                    x={sxEStar(WARM_FUSION_WINDOW_MEV.min)}
                    y={pad.top}
                    width={sxEStar(WARM_FUSION_WINDOW_MEV.max) - sxEStar(WARM_FUSION_WINDOW_MEV.min)}
                    height={plotH}
                    fill="#122B45"
                  />
                  <rect
                    x={sxEStar(55)}
                    y={pad.top}
                    width={sxEStar(190) - sxEStar(55)}
                    height={plotH}
                    fill="#251A12"
                  />

                  {/* Etiquetas de zona */}
                  <text
                    x={(sxEStar(-120) + sxEStar(0)) / 2}
                    y={pad.top + 16}
                    textAnchor="middle"
                    fill="#F27474"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    Prohibido E* &lt; 0 (252 MeV)
                  </text>
                  <text
                    x={(sxEStar(10) + sxEStar(20)) / 2}
                    y={pad.top + 16}
                    textAnchor="middle"
                    fill="#52D19C"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    Fría
                  </text>
                  <text
                    x={(sxEStar(30) + sxEStar(55)) / 2}
                    y={pad.top + 16}
                    textAnchor="middle"
                    fill="#7CC4E8"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    Tibia 3n–4n
                  </text>
                  <text
                    x={(sxEStar(55) + sxEStar(190)) / 2}
                    y={pad.top + 16}
                    textAnchor="middle"
                    fill="#DFAA5B"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    Alta Excitación / Fisión (&gt; 55 MeV)
                  </text>

                  {/* Cuadrícula vertical */}
                  {[-100, -50, 0, 45, 100, 160].map((mark) => {
                    const x = sxEStar(mark);
                    return (
                      <g key={mark}>
                        <line
                          x1={x}
                          y1={pad.top}
                          x2={x}
                          y2={pad.top + plotH}
                          stroke={mark === 0 ? '#4C648F' : '#21304D'}
                          strokeWidth={mark === 0 ? '1.4' : '1'}
                        />
                        <text
                          x={x}
                          y={svgH - 14}
                          textAnchor="middle"
                          fill="#94A3B8"
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {mark} MeV
                        </text>
                      </g>
                    );
                  })}

                  {/* Marcadores de referencia v2 */}
                  <line
                    x1={sxEStar(45.75)}
                    y1={pad.top + 32}
                    x2={sxEStar(45.75)}
                    y2={pad.top + plotH}
                    stroke="#52D19C"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={sxEStar(45.75) + 4}
                    y={pad.top + 44}
                    textAnchor="start"
                    fill="#52D19C"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    DNS 45,75
                  </text>

                  <line
                    x1={sxEStar(160.85)}
                    y1={pad.top + 32}
                    x2={sxEStar(160.85)}
                    y2={pad.top + plotH}
                    stroke="#DFAA5B"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={sxEStar(160.85) - 4}
                    y={pad.top + 44}
                    textAnchor="end"
                    fill="#DFAA5B"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    Revocado 160,85
                  </text>

                  {/* Barra desde E*=0 hasta el E* activo */}
                  <line
                    x1={sxEStar(0)}
                    y1={pad.top + plotH * 0.66}
                    x2={sxEStar(stage2.eStarMeV)}
                    y2={pad.top + plotH * 0.66}
                    stroke={eStarColor}
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={sxEStar(stage2.eStarMeV)}
                    cy={pad.top + plotH * 0.66}
                    r="6.5"
                    fill={eStarColor}
                    stroke="#0A101D"
                    strokeWidth="2"
                  />
                  <text
                    x={sxEStar(stage2.eStarMeV)}
                    y={pad.top + plotH * 0.66 - 14}
                    textAnchor={
                      stage2.eStarMeV > 130 ? 'end' : stage2.eStarMeV < -70 ? 'start' : 'middle'
                    }
                    fill="#F2ECE1"
                    fontSize="11"
                    fontWeight="600"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    E* = {stage2.eStarMeV >= 0 ? '+' : ''}
                    {stage2.eStarMeV.toFixed(2)} MeV
                  </text>

                  <rect
                    x={pad.left}
                    y={pad.top}
                    width={plotW}
                    height={plotH}
                    fill="none"
                    stroke="#384D73"
                    strokeWidth="1.2"
                  />
                </svg>
              </div>

              {/* Desglose LDM + Strutinsky y Tabla Comparativa de Supersedencia */}
              <div className="bg-[#0E1626] border border-[#21304D] rounded p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-[#DFAA5B]">{stage2.ldm.modelLabel}</span>
                  <span className="text-[#CBD5E1] tabular-nums">
                    Nucleones libres {stage2.ldm.freeNucleonsMeV.toFixed(3)} − (B_macro{' '}
                    {stage2.ldm.bMacroMeV.toFixed(2)} + δU {stage2.ldm.deltaUShellMeV.toFixed(2)}) = +
                    {(stage2.ldm.freeNucleonsMeV - stage2.ldm.bTotalMeV).toFixed(2)} MeV
                  </span>
                </div>

                <div className="overflow-x-auto border border-[#1A2740] rounded bg-[#0A101D]">
                  <table className="w-full text-left border-collapse text-[11px] font-mono tabular-nums">
                    <thead>
                      <tr className="bg-[#0E1626] text-[#9BA8BF] border-b border-[#21304D]">
                        <th className="py-1.5 px-2.5">Parámetro</th>
                        <th className="py-1.5 px-2.5 text-[#F27474]">Inicial (Revocado)</th>
                        <th className="py-1.5 px-2.5 text-[#7CC4E8]">Rectificación (BW)</th>
                        <th className="py-1.5 px-2.5 text-[#52D19C]">Cierre Unificado (DNS)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {CLOSURE_COMPARISON_ROWS.map((row) => (
                        <tr key={row.param} className="border-b last:border-b-0 border-[#1A2740]">
                          <td className="py-1.5 px-2.5 text-[#F2ECE1]">{row.param}</td>
                          <td className="py-1.5 px-2.5 text-[#9BA8BF]">{row.initialRevoked}</td>
                          <td className="py-1.5 px-2.5 text-[#CBD5E1]">{row.rectificationBw}</td>
                          <td className="py-1.5 px-2.5 text-[#52D19C] font-semibold">
                            {row.unifiedDns}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* ===============================================================
             * ETAPA 3: FORMALISMO DNS, SUPERVIVENCIA 4n, ALFA Y 7 PASOS
             * =============================================================== */}
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#1A2740]">
                <div>
                  <div className="text-[11px] font-mono text-[#DFAA5B]">
                    ETAPA 3 · EL 3ER FACTOR: SISTEMA DINUCLEAR (DNS) Y DESINTEGRACIÓN ALFA
                  </div>
                  <h3 className="text-base font-semibold text-[#F2ECE1]">
                    σ_ER = σ_cap · P_CN · P_surv y Checklist Metodológico de 7 Pasos
                  </h3>
                </div>
                <span className="text-xs font-mono text-[#52D19C] tabular-nums">
                  σ_ER {stage3.sigmaErDisplay}
                </span>
              </div>

              {/* Panel de Telemetría DNS + Desintegración Alfa */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono tabular-nums">
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
                  <div className="text-[10px] text-[#9BA8BF]">Umbral Cuasifisión</div>
                  <div className="mt-1 text-base font-semibold text-[#DFAA5B]">
                    Z₁Z₂ = {dns.z1z2Product}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#9BA8BF]">
                    η = {dns.massAsymmetryEta.toFixed(3)} · {dns.exceedsQuasifission1600 ? '> 1600 (DNS)' : '≤ 1600'}
                  </div>
                </div>
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
                  <div className="text-[10px] text-[#9BA8BF]">Temperatura Nuclear T</div>
                  <div className="mt-1 text-base font-semibold text-[#7CC4E8]">
                    {dns.nuclearTempTMeV.toFixed(3)} MeV
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#9BA8BF]">
                    a = A/10 = {dns.levelDensityAMeVInv.toFixed(1)} MeV⁻¹
                  </div>
                </div>
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
                  <div className="text-[10px] text-[#9BA8BF]">Formación P_CN (DNS)</div>
                  <div className="mt-1 text-base font-semibold text-[#F2ECE1]">
                    {dns.pCn > 0 ? dns.pCn.toExponential(2) : '0'}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#9BA8BF]">
                    exp(−{dns.bFusStarMeV.toFixed(2)} / T)
                  </div>
                </div>
                <div className="bg-[#0E1626] border border-[#21304D] rounded p-2.5">
                  <div className="text-[10px] text-[#9BA8BF]">Residuo σ_ER (Lectura A)</div>
                  <div className="mt-1 text-base font-semibold text-[#52D19C]">
                    {dns.sigmaErNb > 0 ? `${dns.sigmaErNb.toFixed(4)} nb` : '0 nb'}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#9BA8BF]">
                    {dns.sigmaErPb > 0 ? `${dns.sigmaErPb.toFixed(1)} pb · ` : ''}σ_cap {dns.sigmaCapMb.toFixed(1)} mb · P_surv {dns.pSurv4n.toExponential(2)}
                  </div>
                </div>
              </div>

              {/* Comparativa Desintegración Alfa: Núcleo Padre 310Ubh vs Residuo 4n 306Ubh */}
              {dns.qAlphaParentMeV !== null && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                  <div className="bg-[#0E1626] border border-[#21304D] rounded p-3 space-y-1">
                    <div className="text-[#52D19C]">
                      Desintegración Alfa · Padre doblemente mágico ³¹⁰₁₂₆Ubh (N=184)
                    </div>
                    <div className="text-[#F2ECE1] tabular-nums">
                      ³¹⁰Ubh → ³⁰⁶Ch + α · Q_α = {dns.qAlphaParentMeV.toFixed(3)} MeV (E_α ≈{' '}
                      {dns.eAlphaParentMeV?.toFixed(2)} MeV)
                    </div>
                    <div className="text-[#9BA8BF] text-[11px]">
                      Viola-Seaborg-Sobiczewski: T₁/₂^α {dns.tHalfAlphaParentLabel}
                    </div>
                  </div>
                  <div className="bg-[#0E1626] border border-[#21304D] rounded p-3 space-y-1">
                    <div className="text-[#7CC4E8]">
                      Desintegración Alfa · Residuo evaporado 4n ³⁰⁶₁₂₆Ubh (N=180)
                    </div>
                    <div className="text-[#F2ECE1] tabular-nums">
                      Q_α = {dns.qAlphaResidue4nLabel}
                    </div>
                    <div className="text-[#9BA8BF] text-[11px]">
                      Vida media estimada: T_α = {dns.tHalfAlphaResidue4nLabel}
                    </div>
                  </div>
                </div>
              )}

              {/* Defensa Determinista (Geometría + Enfriamiento Secuencial) vs. Abogado del Diablo (Paso 6) */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                <div className="bg-[#0C221D] border border-[#1E5643] rounded p-3.5 text-xs text-[#D4F1E5] flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#52D19C] shrink-0 mt-0.5" />
                  <div className="space-y-1 leading-relaxed">
                    <div className="font-mono text-[#52D19C] font-semibold">
                      Predicción determinista por geometría y enfriamiento secuencial
                    </div>
                    <p>{stage3.deterministicDefenseNote}</p>
                  </div>
                </div>
                <div className="bg-[#231419] border border-[#7A303B] rounded p-3.5 text-xs text-[#F3D2D7] flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-[#F27474] shrink-0 mt-0.5" />
                  <div className="space-y-1 leading-relaxed">
                    <div className="font-mono text-[#F27474] font-semibold">
                      Abogado del Diablo · {stage3.regimeLabel}
                    </div>
                    <p>{stage3.devilsAdvocateObjection}</p>
                  </div>
                </div>
              </div>

              {/* Tabla Viva del Checklist Metodológico de 7 Pasos */}
              <div className="overflow-x-auto border border-[#21304D] rounded bg-[#0E1626]">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="bg-[#0A101D] text-[#9BA8BF] border-b border-[#21304D]">
                      <th className="py-2 px-3 w-12">Paso</th>
                      <th className="py-2 px-3">Filtro Metodológico</th>
                      <th className="py-2 px-3">Evaluación en Vivo (v2)</th>
                      <th className="py-2 px-3 text-right whitespace-nowrap">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stage3.checklist.map((item) => (
                      <tr key={item.step} className="border-b last:border-b-0 border-[#1A2740]">
                        <td className="py-2 px-3 text-[#7CC4E8] tabular-nums">{item.step}</td>
                        <td className="py-2 px-3 text-[#F2ECE1] whitespace-nowrap">{item.title}</td>
                        <td className="py-2 px-3 text-[#CBD5E1] font-sans text-xs leading-snug">
                          {item.detail}
                        </td>
                        <td
                          className={`py-2 px-3 text-right whitespace-nowrap font-semibold ${checklistStatusClass(
                            item.status
                          )}`}
                        >
                          {checklistStatusLabel(item.status)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bloques Desplegables: Ficha de Puente v2 + Axioma 3 (31 pares) + C99 v2 + Autopruebas 5/5 */}
      <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBridgeCard((v) => !v)}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#F2ECE1] cursor-pointer"
          >
            {showBridgeCard ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>Ficha de Puente v2 (5 campos)</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNonCircularTable((v) => !v)}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#F2ECE1] cursor-pointer"
          >
            {showNonCircularTable ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>Paso 5 · Axiomas 1–3 sobre los 31 pares AND=0</span>
          </button>
          <button
            type="button"
            onClick={() => setShowC99Code((v) => !v)}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#F2ECE1] cursor-pointer"
          >
            {showC99Code ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>Referencia C99 v2 (Z_AND + Bus N)</span>
          </button>
        </div>

        {/* Ficha de Puente v2 de 5 Campos */}
        {showBridgeCard && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 space-y-1">
              <div className="text-xs font-mono text-[#DFAA5B]">1. Magnitudes y Escala</div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Cargas Z₁, Z₂ y neutrones N₁, N₂ en registros binarios de 7–9 bits; masas A; energías en MeV; longitudes en fm; σ_ER en nb y pb (1 nb = 1000 pb); T₁/₂^α en s y ms.
              </p>
            </div>
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 space-y-1">
              <div className="text-xs font-mono text-[#DFAA5B]">2. Regla de Mapeo</div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Nivel 1: Axiomas 1–3, Z₁ &amp; Z₂ = 0, N₁ &amp; N₂ = 58, mod 7, ÷ 8, mod 9. Nivel 3: funcional LDM + Strutinsky, barrera Bass, DNS (P_CN), Vandenbosch-Huizenga (P_surv) y Viola-Seaborg.
              </p>
            </div>
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 space-y-1">
              <div className="text-xs font-mono text-[#7CC4E8]">3. Hipótesis Nula y Límites</div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                La selección geométrica O(1) (82 &amp; 44 = 0, 126 &amp; 58 = 58) y el enfriamiento 4n predicen 0,0604 nb (60,4 pb) frente a ~0,05 pb de choques no ortogonales; queda abierta la verificación experimental y la revisión AME2020 de ¹⁰²Ru.
              </p>
            </div>
            <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 space-y-1">
              <div className="text-xs font-mono text-[#F27474]">4. Criterios de Fallo (Lectura A)</div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Rechazo en Paso 1 si Z₁ &amp; Z₂ ≠ 0; Paso 2 si E_c.m. &lt; V_B o E* &lt; 0; Paso 3 si E* &gt; 20 MeV se etiqueta fría; en Paso 7, ausencia de eventos en ~60,4 pb (0,0604 nb) a E_lab ≈ 593,5 MeV señala una atenuación adicional de 10⁻³ en P_surv(4n).
              </p>
            </div>
            <div className="md:col-span-2 bg-[#0A101D] border border-[#21304D] rounded p-3.5 space-y-1">
              <div className="text-xs font-mono text-[#52D19C]">5. Peso Epistémico</div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Aritmética binaria y bus neutrónico demostrados en Nivel 1; funcional LDM + Strutinsky + DNS y síntesis de ³¹⁰₁₂₆Ubh estrictamente en Nivel 3 (hipótesis abierta sujeta a prueba experimental).
              </p>
            </div>
          </div>
        )}

        {/* Tabla Paso 5: Axiomas 1–3 sobre pares AND=0 */}
        {showNonCircularTable && (
          <div className="overflow-x-auto border border-[#21304D] rounded bg-[#0A101D]">
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead>
                <tr className="bg-[#0E1626] text-[#9BA8BF] border-b border-[#21304D]">
                  <th className="py-2 px-3">Par (Z₁ + Z₂)</th>
                  <th className="py-2 px-3">Z₁ / Z₂ bin</th>
                  <th className="py-2 px-3">AND / XOR</th>
                  <th className="py-2 px-3">Filtro Axioma 3 (Estabilidad natural)</th>
                  <th className="py-2 px-3 text-right">Probar</th>
                </tr>
              </thead>
              <tbody>
                {nonCircularPairs.map((pair) => (
                  <tr key={`${pair.z1}-${pair.z2}`} className="border-b last:border-b-0 border-[#1A2740]">
                    <td className="py-2 px-3 text-[#F2ECE1] whitespace-nowrap">
                      {pair.z1} ({pair.sym1}) + {pair.z2} ({pair.sym2})
                    </td>
                    <td className="py-2 px-3 text-[#7CC4E8] whitespace-nowrap">
                      {pair.z1Bin} / {pair.z2Bin}
                    </td>
                    <td className="py-2 px-3 text-[#52D19C] whitespace-nowrap">
                      {pair.andVal} / {pair.xorVal}
                    </td>
                    <td className="py-2 px-3 text-[#CBD5E1] font-sans text-xs">
                      {pair.axiom3Status}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setPresetId('custom');
                          setZ1(pair.z1);
                          setA1(pair.z1 === 82 ? 208 : Math.round(pair.z1 * 2.48));
                          setZ2(pair.z2);
                          setA2(pair.z2 === 44 ? 102 : 310 - Math.round(pair.z1 * 2.48));
                        }}
                        className="px-2 py-0.5 rounded border border-[#384D73] hover:bg-[#17243C] text-[#DFAA5B] cursor-pointer"
                      >
                        Cargar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Código C99 de referencia v2 */}
        {showC99Code && (
          <pre className="p-4 rounded bg-[#0A101D] border border-[#21304D] text-xs font-mono text-[#CBD5E1] overflow-x-auto leading-relaxed">
            {C99_COLLIDER_126_CODE}
          </pre>
        )}

        {/* Suite de Autoverificación Determinista v2 (5/5) */}
        <div className="space-y-2 pt-2 border-t border-[#21304D]">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-[#7CC4E8]">
              Verificación determinista del Colisionador 126 v2 ({auditPassed}/{auditChecks.length} aprobadas)
            </span>
            <span className={auditPassed === auditChecks.length ? 'text-[#52D19C]' : 'text-[#F27474]'}>
              {auditPassed === auditChecks.length ? '● Suite íntegra' : '✖ Revisar fallos'}
            </span>
          </div>
          <div className="overflow-x-auto border border-[#21304D] rounded bg-[#0A101D]">
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead>
                <tr className="bg-[#0E1626] text-[#9BA8BF] border-b border-[#21304D]">
                  <th className="py-2 px-3">Código</th>
                  <th className="py-2 px-3">Prueba</th>
                  <th className="py-2 px-3">Resultado medido</th>
                  <th className="py-2 px-3 text-right">Estado</th>
                </tr>
              </thead>
              <tbody>
                {auditChecks.map((chk) => (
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
        </div>
      </section>
    </div>
  );
};
